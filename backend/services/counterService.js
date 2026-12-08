// Shared counter-sync helpers (docs/TODO.md → Core API → Cross-cutting).
//
// Every function takes a Prisma transaction client `tx` instead of the global
// client, so callers can compose them into a larger `prisma.$transaction`
// together with the Reaction/Comment row write. See docs/ARCHITECTURE.md →
// Data integrity rules: a counter change must never commit without its source row change.

import httpError from '../lib/httpError.js';

// which counter column each reaction type maps to, per target
const POST_REACTION_FIELDS = { like: 'likeCount', dislike: 'dislikeCount', save: 'saveCount' };
const COMMENT_REACTION_FIELDS = { like: 'likeCount', dislike: 'dislikeCount' };

/**
 * Adjusts one of a post's reaction counters by `delta` (+1 or -1).
 * - `type` is a ReactionType valid on posts: 'like' → likeCount,
 *   'dislike' → dislikeCount, 'save' → saveCount.
 * - Use Prisma's atomic `{ increment: delta }` rather than read-then-write.
 * - Throw for 'follow' (follows have no cached count).
 */
async function adjustPostReactionCount(tx, postId, type, delta) {
  // Object.hasOwn so a type like 'toString' can't match an inherited property
  if (!Object.hasOwn(POST_REACTION_FIELDS, type)) {
    throw httpError(400, `reaction type '${type}' has no post counter`);
  }
  // { increment } compiles to `SET col = col + delta`, so two concurrent
  // reactions can't overwrite each other's update
  await tx.post.update({
    where: { id: postId },
    data: { [POST_REACTION_FIELDS[type]]: { increment: delta } },
  });
}

/**
 * Adjusts one of a comment's reaction counters by `delta` (+1 or -1).
 * - `type` is 'like' → likeCount or 'dislike' → dislikeCount.
 * - Throw for 'save' / 'follow' (not valid on comments).
 */
async function adjustCommentReactionCount(tx, commentId, type, delta) {
  if (!Object.hasOwn(COMMENT_REACTION_FIELDS, type)) {
    throw httpError(400, `reaction type '${type}' has no comment counter`);
  }
  await tx.comment.update({
    where: { id: commentId },
    data: { [COMMENT_REACTION_FIELDS[type]]: { increment: delta } },
  });
}

/**
 * Adjusts a post's commentCount by `delta` (+1 or -1).
 */
async function adjustPostCommentCount(tx, postId, delta) {
  await tx.post.update({
    where: { id: postId },
    data: { commentCount: { increment: delta } },
  });
}

export {
  adjustPostReactionCount,
  adjustCommentReactionCount,
  adjustPostCommentCount,
};
