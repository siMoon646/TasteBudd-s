// Reaction data access + business rules.
//
// Adds and removes are idempotent: adding a reaction that already exists, or
// removing one that doesn't, succeeds without touching counters. Every
// add/remove that actually changes a row updates the matching counter in the
// same `prisma.$transaction` (see counterService).
//
// Open question (docs/DATA_DICTIONARY.md → reactions): a user can currently hold
// both a like and a dislike on the same target. If votes should be mutually
// exclusive, adding one should also remove the other in the same transaction.

import prisma from "../lib/db.js";
import httpError from "../lib/httpError.js";
import { adjustPostReactionCount, adjustCommentReactionCount } from "./counterService.js";

const POST_REACTION_TYPES = ['like', 'dislike', 'save'];
const COMMENT_REACTION_TYPES = ['like', 'dislike'];

function requireType(type, allowed, target) {
  if (!allowed.includes(type)) {
    throw httpError(400, `reaction type must be one of ${allowed.join(', ')} on a ${target}`);
  }
}

/**
 * Adds one reaction row and bumps its counter, in one transaction.
 * `target` is { postId } or { commentId }; `adjust` is the matching counter helper.
 * createMany + skipDuplicates becomes INSERT ... ON CONFLICT DO NOTHING, so an
 * existing reaction gives count 0 instead of a P2002 error. (A unique-violation
 * error inside a Postgres transaction would abort the whole transaction.)
 */
async function addReaction(userId, type, target, targetId, adjust, notFoundMessage) {
  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.reaction.createMany({
        data: [{ userId, type, ...target }],
        skipDuplicates: true,
      });
      if (count > 0) {
        await adjust(tx, targetId, type, +1);
      }
    });
  } catch (err) {
    // P2003: foreign key failed, so the post/comment doesn't exist
    if (err.code === 'P2003') {
      throw httpError(404, notFoundMessage);
    }
    throw err;
  }
}

/** Deletes one reaction row and, if one was deleted, lowers its counter. */
async function removeReaction(userId, type, target, targetId, adjust) {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.reaction.deleteMany({
      where: { userId, type, ...target },
    });
    if (count > 0) {
      await adjust(tx, targetId, type, -1);
    }
  });
}

/**
 * Adds a like/dislike/save to a post.
 * - Reject any other `type` with 400. Throw 404 if the post doesn't exist.
 * - In one transaction: create the Reaction (postId set, commentId and
 *   targetUserId null), then adjustPostReactionCount(tx, postId, type, +1).
 *   Skip the increment if the row already existed.
 */
async function addPostReaction(userId, postId, type) {
  requireType(type, POST_REACTION_TYPES, 'post');
  await addReaction(userId, type, { postId }, postId, adjustPostReactionCount, 'Post not found');
}

/**
 * Removes a like/dislike/save from a post.
 * In one transaction: delete the Reaction, and if a row was deleted,
 * adjustPostReactionCount(tx, postId, type, -1).
 */
async function removePostReaction(userId, postId, type) {
  requireType(type, POST_REACTION_TYPES, 'post');
  // idempotent: removing a reaction that isn't there (or from a missing post) is a no-op
  await removeReaction(userId, type, { postId }, postId, adjustPostReactionCount);
}

/**
 * Adds a like/dislike to a comment. Same pattern as addPostReaction, using
 * commentId and adjustCommentReactionCount. Reject 'save' and 'follow'.
 */
async function addCommentReaction(userId, commentId, type) {
  requireType(type, COMMENT_REACTION_TYPES, 'comment');
  await addReaction(userId, type, { commentId }, commentId, adjustCommentReactionCount, 'Comment not found');
}

/**
 * Removes a like/dislike from a comment. Same pattern as removePostReaction.
 */
async function removeCommentReaction(userId, commentId, type) {
  requireType(type, COMMENT_REACTION_TYPES, 'comment');
  await removeReaction(userId, type, { commentId }, commentId, adjustCommentReactionCount);
}

/**
 * Follows a user: create a Reaction with type 'follow' and targetUserId set.
 * - Reject following yourself with 400. Throw 404 if the target doesn't exist.
 * - No counter to update (follows aren't cached).
 */
async function followUser(userId, targetUserId) {
  if(userId === targetUserId){
    throw httpError(400, 'self-follow not allowed');
  }
  try {
    await prisma.reaction.create({
      data: {
        type: 'follow',
        userId: userId,
        targetUserId: targetUserId,
      },
    });
  } catch (err) {
    if (err.code === 'P2003') {
      throw httpError(404, 'target user nonexistent');
    } else if (err.code === 'P2002') { // P2002 -> unique constraint violation -> treat it as success
      return;
    } else {
      throw err;
    }
  }
}

/**
 * Unfollows a user: delete the matching 'follow' Reaction if it exists.
 */
async function unfollowUser(userId, targetUserId) {
  await prisma.reaction.deleteMany({
    where: {
      type: 'follow',
      userId: userId,
      targetUserId: targetUserId, 
    },
  });
}

export {
  addPostReaction,
  removePostReaction,
  addCommentReaction,
  removeCommentReaction,
  followUser,
  unfollowUser,
};
