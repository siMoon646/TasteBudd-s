// HTTP handlers for comments and comment reactions.

import * as commentService from '../services/commentService.js';
import * as reactionService from '../services/reactionService.js';

/**
 * POST /api/posts/:postId/comments
 * Body: { text?, image? }. 201 with the created comment.
 */
async function createComment(req, res) {
  const { text, image } = req.body ?? {};
  const comment = await commentService.createComment(req.params.postId, req.user.id, { text, image });
  res.status(201).json(comment);
}

/**
 * GET /api/posts/:postId/comments
 * Query: { cursor?, limit? }. 200 with { comments, nextCursor }.
 */
async function listComments(req, res) {
  const { cursor } = req.query ?? {};
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : undefined;
  const result = await commentService.listCommentsByPost(req.params.postId, { cursor, limit });
  res.status(200).json(result);
}

/**
 * DELETE /api/comments/:commentId
 * Comment author only. 204.
 */
async function deleteComment(req, res) {
  // the service throws 404/403 if the comment is missing or req.user isn't the author
  await commentService.deleteComment(req.params.commentId, req.user.id);
  res.status(204).end();
}

/**
 * PUT /api/comments/:commentId/reactions/:type
 * :type is like | dislike. 204.
 */
async function addReaction(req, res) {
  // the service rejects any :type other than like | dislike with 400
  await reactionService.addCommentReaction(req.user.id, req.params.commentId, req.params.type);
  res.status(204).end();
}

/**
 * DELETE /api/comments/:commentId/reactions/:type
 * 204.
 */
async function removeReaction(req, res) {
  await reactionService.removeCommentReaction(req.user.id, req.params.commentId, req.params.type);
  res.status(204).end();
}

export {
  createComment,
  listComments,
  deleteComment,
  addReaction,
  removeReaction,
};
