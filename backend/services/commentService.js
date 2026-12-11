// Comment data access + business rules.

import prisma from '../lib/db.js';
import httpError from '../lib/httpError.js';
import { adjustPostCommentCount } from './counterService.js';

// author info for each comment; only the fields the UI needs
const authorInclude = { user: { select: { id: true, username: true } } };

/**
 * Creates a comment on a post.
 * - Require `text` or `image` (at least one non-null).
 * - Throw 404 if the post doesn't exist.
 * - In one `prisma.$transaction`: create the comment, then
 *   counterService.adjustPostCommentCount(tx, postId, +1).
 * Returns the created comment with its author (id, username).
 */
async function createComment(postId, userId, { text, image }) {
  if (text !== undefined && text !== null && typeof text !== 'string') {
    throw httpError(400, 'text must be a string');
  }
  if (image !== undefined && image !== null && typeof image !== 'string') {
    throw httpError(400, 'image must be a string');
  }
  // blank strings count as missing, and are stored as null
  const cleanText = text?.trim() ? text : null;
  const cleanImage = image?.trim() ? image : null;
  if (cleanText === null && cleanImage === null) {
    throw httpError(400, 'comment needs text or an image');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const comment = await tx.comment.create({
        data: { postId, userId, text: cleanText, image: cleanImage },
        include: authorInclude,
      });
      await adjustPostCommentCount(tx, postId, +1);
      return comment;
    });
  } catch (err) {
    // P2003: foreign key failed, so the post doesn't exist
    if (err.code === 'P2003') {
      throw httpError(404, 'Post not found');
    }
    throw err;
  }
}

/**
 * Lists a post's comments, oldest first, with cursor pagination
 * (same `{ comments, nextCursor }` pattern as postService.listPosts).
 * Include each comment's author (id, username).
 */
async function listCommentsByPost(postId, { cursor, limit = 20 }) {
  // same query-param checks as postService.listPosts
  if (cursor !== undefined && typeof cursor !== 'string') {
    throw httpError(400, 'provided cursor must be string');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw httpError(400, 'limit must be an integer from 1 to 50');
  }

  // 404 rather than an empty list, so a bad post id isn't mistaken for "no comments"
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (post === null) {
    throw httpError(404, 'Post not found');
  }

  const query = {
    where: { postId },
    include: authorInclude,
    // id breaks ties so the order is stable between pages
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    // one extra row tells us whether another page exists
    take: limit + 1,
  };
  if (cursor) {
    query.cursor = { id: cursor };
    query.skip = 1;
  }

  const rows = await prisma.comment.findMany(query);
  const hasMore = rows.length > limit;
  const comments = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? comments[comments.length - 1].id : null;
  return { comments, nextCursor };
}

/**
 * Deletes a comment.
 * - Throw 404 if not found, 403 if `userId` isn't the comment's author.
 * - In one `prisma.$transaction`: delete the comment (its reactions cascade),
 *   then counterService.adjustPostCommentCount(tx, postId, -1).
 */
async function deleteComment(commentId, userId) {
  await prisma.$transaction(async (tx) => {
    const comment = await tx.comment.findUnique({
      where: { id: commentId },
      select: { userId: true, postId: true },
    });
    if (comment === null) {
      throw httpError(404, 'Comment not found');
    }
    if (comment.userId !== userId) {
      throw httpError(403, 'Only the author can delete this comment');
    }
    // if a concurrent request deleted it first, this throws P2025 -> 404,
    // and the transaction rolls back without touching the counter
    await tx.comment.delete({ where: { id: commentId } });
    await adjustPostCommentCount(tx, comment.postId, -1);
  });
}

export { createComment, listCommentsByPost, deleteComment };
