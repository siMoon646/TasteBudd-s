// HTTP handlers for posts and post reactions.

import * as postService from '../services/postService.js';
import * as reactionService from '../services/reactionService.js';

/**
 * POST /api/posts
 * Body: { caption?, images?, modules: [{ moduleType, position?, data }] }.
 * 201 with the created post.
 */
async function createPost(req, res) {
  const { caption, images, modules } = req.body ?? {};
  const post = await postService.createPost(req.user.id, { caption, images, modules});
  res.status(201).json(post);
}

/**
 * GET /api/posts
 * Query: { userId?, cursor?, limit? }.
 * 200 with { posts, nextCursor }; each post has the signed-in viewer's
 * reactions as `viewerReactions` ([] for anonymous viewers).
 */
async function listPosts(req, res) {
  const { userId, cursor } = req.query ?? {};
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : undefined;
  // optionalAuth: req.user is only set when the viewer is signed in
  const result = await postService.listPosts({ userId, cursor, limit, viewerId: req.user?.id });
  res.status(200).json(result);
}

/**
 * GET /api/posts/:postId
 * 200 with the post (plus viewer's reactions if signed in), 404 if not found.
 */
async function getPost(req, res) {
  // optionalAuth: req.user is only set when the viewer is signed in
  const post = await postService.getPostById(req.params.postId, req.user?.id);
  if (post === null) {
    return res.status(404).json({ error: 'Post not found' });
  }
  res.status(200).json(post);
}

/**
 * PATCH /api/posts/:postId
 * Body: { caption?, images?, modules? }. Author only.
 * 200 with the updated post.
 */
async function updatePost(req, res) {
  const { caption, images, modules } = req.body ?? {};
  // the service throws 404/403 if the post is missing or req.user isn't the author
  const post = await postService.updatePost(req.params.postId, req.user.id, { caption, images, modules });
  res.status(200).json(post);
}

/**
 * DELETE /api/posts/:postId
 * Author only. 204.
 */
async function deletePost(req, res) {
  // the service throws 404/403 if the post is missing or req.user isn't the author
  await postService.deletePost(req.params.postId, req.user.id);
  res.status(204).end();
}

/**
 * PUT /api/posts/:postId/reactions/:type
 * :type is like | dislike | save. 204.
 */
async function addReaction(req, res) {
  // the service rejects any :type other than like | dislike | save with 400
  await reactionService.addPostReaction(req.user.id, req.params.postId, req.params.type);
  res.status(204).end();
}

/**
 * DELETE /api/posts/:postId/reactions/:type
 * 204.
 */
async function removeReaction(req, res) {
  await reactionService.removePostReaction(req.user.id, req.params.postId, req.params.type);
  res.status(204).end();
}

export {
  createPost,
  listPosts,
  getPost,
  updatePost,
  deletePost,
  addReaction,
  removeReaction,
};
