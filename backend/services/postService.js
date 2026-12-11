// Post data access + business rules.

import * as moduleService from './moduleService.js';
import prisma from '../lib/db.js';
import httpError from '../lib/httpError.js';

// feed cards: just the author. Used in `createPost`, `getPostById`, and `updatePost`
const postPreviewInclude = {
  user: { select: { id: true, username: true } },
};

/**
 * Creates a post with its modules in one nested Prisma create.
 * - Require a non-empty `caption` or at least one entry in `images`
 *   (app-enforced; the DB allows both empty).
 * - Run `modules` through moduleService.prepareModules first.
 * Returns the created post including its modules ordered by position.
 */
async function createPost(userId, { caption, images, modules }) {
  // type checks first, so .trim() below only ever runs on a string
  if (caption !== undefined && typeof caption !== 'string') {
    throw httpError(400, 'caption must be a string');
  }
  // if images were sent, make sure that they are an array, and that array contains only strings
  if (images !== undefined && (!Array.isArray(images) || !images.every(item => typeof item === 'string'))) {
    throw httpError(400, 'images must be an array of strings');
  }
  // app-level check to make sure at least one caption or image is present
  // by this point, we would know that any captions are strings, and any images are arrays containing only strings
  if (!caption?.trim() && !images?.length) {
    throw httpError(400, 'post needs a caption or at least one image');
  }
  const post = await prisma.post.create({
    data: {
      userId : userId,
      caption : caption?.trim() ? caption : undefined,
      images : images ? images : undefined,
      modules: modules ? { create: moduleService.prepareModules(modules) } : undefined,
    },
    include : {
      modules : { orderBy : { position: 'asc'}}
    }
  }); 
  return post;
}

/**
 * Returns one post with its author (id, username) and modules ordered by
 * position, or null if not found.
 * If `viewerId` is given, also include which reactions the viewer has on it
 * (like/dislike/save) so the UI can highlight them.
 */
async function getPostById(postId, viewerId) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    include: {
      ...postPreviewInclude,
      modules: { orderBy: { position: 'asc' } },
      // only the viewer's own reactions; skipped entirely for anonymous viewers
      reactions: viewerId ? { where: { userId: viewerId }, select: { type: true } } : false,
    },
  });
  if (post === null) {
    return null;
  }

  // flatten [{ type: 'like' }, ...] into ['like', ...]; anonymous viewers get []
  // so the response always has the same shape
  const { reactions, ...rest } = post;
  return { ...rest, viewerReactions: reactions ? reactions.map(r => r.type) : [] };
}

/**
 * Lists posts, newest first, with cursor pagination.
 * - Filter by `userId` when given (a profile's posts).
 * - `cursor` is the id of the last post from the previous page; fetch
 *   `limit + 1` rows to know whether there's a next page.
 * - If `viewerId` is given, each post gets `viewerReactions`, like getPostById.
 * Returns `{ posts, nextCursor }` (`nextCursor` null on the last page).
 */
async function listPosts({ userId, cursor, limit = 20, viewerId }) {
  // query params come from the URL, so reject anything that isn't the expected
  // type (e.g. ?userId=a&userId=b arrives as an array)
  if (userId !== undefined && typeof userId !== 'string') {
    throw httpError(400, 'provided userId must be string');
  }
  if (cursor !== undefined && typeof cursor !== 'string') {
    throw httpError(400, 'provided cursor must be string');
  }
  // limit defaults to 20. Must be at least 1: with 0, hasMore can be true
  // while posts is empty, and reading the last post's id below would crash
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw httpError(400, 'limit must be an integer from 1 to 50');
  }

  const query = {
    // a profile page passes userId; the feed leaves it out to get everyone's posts
    where: { userId: userId ? userId : undefined },

    // author info for the feed card; only the fields the UI needs, plus the
    // viewer's own reactions so the client knows what they've liked/saved
    include: {
      user: { select: { id: true, username: true } },
      reactions: viewerId ? { where: { userId: viewerId }, select: { type: true } } : false,
      // blocks, so cards can show what's in a post ("9 ingredients", "12 min")
      modules: { select: { moduleType: true, data: true, position: true }, orderBy: { position: 'asc' } },
    },

    // id breaks ties between posts with the same createdAt, so the order
    // never changes between requests and the cursor can't skip or repeat posts
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],

    // one extra row tells us whether another page exists
    take: limit + 1,
  };

  // after the first page, start at the cursor post (the last one the client
  // already has) and skip it so it isn't sent twice
  if (cursor) {
    query.cursor = { id: cursor };
    query.skip = 1;
  }

  const rows = await prisma.post.findMany(query);

  // getting the extra row back means at least one more post exists after this page
  const hasMore = rows.length > limit;
  // drop the extra row; it will be the first post of the next page
  const page = hasMore ? rows.slice(0, limit) : rows;
  // the client sends this back as `cursor` for the next page; null means last page
  const nextCursor = hasMore ? page[page.length - 1].id : null;
  // flatten [{ type: 'like' }, ...] into ['like', ...]; same shape as getPostById
  const posts = page.map(({ reactions, ...post }) => ({
    ...post,
    viewerReactions: reactions ? reactions.map(r => r.type) : [],
  }));
  return { posts, nextCursor };
}


/**
 * Updates a post's caption, images, and/or modules.
 * - Throw 404 if the post doesn't exist, 403 if `userId` isn't the author.
 * - Re-check the caption-or-images rule against the merged result.
 * - If `modules` is given, replace them all in one transaction
 *   (deleteMany then createMany) — simpler than diffing.
 * Returns the updated post with modules.
 */
async function updatePost(postId, userId, { caption, images, modules }) {
  // same type checks as createPost; undefined means "leave this field alone"
  if (caption !== undefined && typeof caption !== 'string') {
    throw httpError(400, 'caption must be a string');
  }
  if (images !== undefined && (!Array.isArray(images) || !images.every(item => typeof item === 'string'))) {
    throw httpError(400, 'images must be an array of strings');
  }
  if (modules !== undefined && !Array.isArray(modules)) {
    throw httpError(400, 'modules must be an array');
  }
  // validate modules before opening the transaction, so a bad payload never
  // touches the DB
  const preparedModules = modules !== undefined ? moduleService.prepareModules(modules) : undefined;

  // the ownership check, the module swap, and the post update all happen in one
  // transaction, so a concurrent delete or edit can't slip in between them
  return prisma.$transaction(async (tx) => {
    const existing = await tx.post.findUnique({
      where: { id: postId },
      select: { userId: true, caption: true, images: true },
    });
    if (existing === null) {
      throw httpError(404, 'Post not found');
    }
    if (existing.userId !== userId) {
      throw httpError(403, 'Only the author can edit this post');
    }

    // re-check the caption-or-images rule against what the post will look like
    // after the update, not just against the fields that were sent
    const nextCaption = caption !== undefined ? caption : existing.caption;
    const nextImages = images !== undefined ? images : existing.images;
    if (!nextCaption.trim() && !nextImages.length) {
      throw httpError(400, 'post needs a caption or at least one image');
    }

    // replace all modules rather than diffing old against new
    if (preparedModules !== undefined) {
      await tx.postModule.deleteMany({ where: { postId } });
      await tx.postModule.createMany({
        data: preparedModules.map(module => ({ ...module, postId })),
      });
    }

    return tx.post.update({
      where: { id: postId },
      data: {
        // a blank caption is stored as '' (the column default), like createPost
        caption: caption === undefined ? undefined : (caption.trim() ? caption : ''),
        images,
      },
      include: {
        ...postPreviewInclude,
        modules: { orderBy: { position: 'asc' } },
      },
    });
  });
}

/**
 * Deletes a post.
 * - Throw 404 if not found, 403 if `userId` isn't the author.
 * - Modules, comments, and reactions are removed by onDelete: Cascade; no
 *   counter updates needed since the whole subtree goes away together.
 * - Images in Cloudinary should be cleaned up after the delete commits.
 */
async function deletePost(postId, userId) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { userId: true },
  });
  if (post === null) {
    throw httpError(404, 'Post not found');
  }
  if (post.userId !== userId) {
    throw httpError(403, 'Only the author can delete this post');
  }

  // modules, comments, and every reaction on the post or its comments cascade
  // with it. If the post was already deleted since the check above, Prisma
  // throws P2025, which errorHandler turns into a 404.
  await prisma.post.delete({ where: { id: postId } });

  // TODO: delete the post's images (post.images and body_image modules) from
  // Cloudinary once a Cloudinary client exists in lib/. Select them in the
  // findUnique above, and do the cleanup here, after the delete has committed.
}

export { createPost, getPostById, listPosts, updatePost, deletePost };
