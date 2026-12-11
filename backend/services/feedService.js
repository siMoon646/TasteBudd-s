// Feed queries (docs/TODO.md → Feed).

import prisma from '../lib/db.js';
import httpError from '../lib/httpError.js';

// Starting values; tune them once there's real traffic to look at.
// Saves count most since they're the strongest "I'll come back to this" signal,
// comments next, then likes. Dislikes count against a post.
const WEIGHTS = { like: 1, comment: 2, save: 3, dislike: -1 };
// Higher = old posts fall off faster. 1.5 is the Hacker News-style default.
const GRAVITY = 1.5;
// Only posts this recent are ranked at all.
const FEED_WINDOW_DAYS = 30;
// Upper bound on how many posts get scored per request.
const MAX_CANDIDATES = 500;

/**
 * Engagement score for ranking the default feed.
 * Weights likes, comments, and saves; dislikes count against it. Decays with
 * post age so the feed doesn't get stuck on old popular posts.
 * "Follows-from-post" isn't counted: the schema doesn't record which post led
 * to a follow, so there's nothing to weigh yet.
 */
function scorePost(post, now = Date.now()) {
  const engagement =
    post.likeCount * WEIGHTS.like +
    post.commentCount * WEIGHTS.comment +
    post.saveCount * WEIGHTS.save +
    post.dislikeCount * WEIGHTS.dislike;
  const ageHours = Math.max(0, (now - post.createdAt.getTime()) / 3_600_000);
  // +1 lets a brand-new post with no engagement still rank above old ones;
  // clamping at 0 keeps heavily disliked posts at the bottom instead of
  // drifting back up as their (negative) score decays toward 0
  return Math.max(engagement + 1, 0) / Math.pow(ageHours + 2, GRAVITY);
}

/**
 * Default feed: recent posts ranked by scorePost, paginated.
 * - Pull a candidate window (last FEED_WINDOW_DAYS days), score, sort, then page.
 * - Pages use an offset cursor: `cursor` is how many posts the client already
 *   has (as a string). Scores shift between requests, so a post can
 *   occasionally repeat or be skipped across pages; fine to start.
 * - If `viewerId` is given, each post gets `viewerReactions`, like getPostById.
 * Returns `{ posts, nextCursor }`.
 */
async function getDefaultFeed({ cursor, limit = 20, viewerId }) {
  if (cursor !== undefined && (typeof cursor !== 'string' || !/^\d+$/.test(cursor))) {
    throw httpError(400, 'cursor must be a non-negative integer');
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw httpError(400, 'limit must be an integer from 1 to 50');
  }
  const offset = cursor ? Number(cursor) : 0;

  const now = Date.now();
  const candidates = await prisma.post.findMany({
    where: { createdAt: { gte: new Date(now - FEED_WINDOW_DAYS * 86_400_000) } },
    include: { user: { select: { id: true, username: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: MAX_CANDIDATES,
  });

  // sort is stable, so equal scores keep the newest-first order from the query
  const ranked = candidates
    .map(post => ({ post, score: scorePost(post, now) }))
    .sort((a, b) => b.score - a.score)
    .map(entry => entry.post);

  const page = ranked.slice(offset, offset + limit);
  const nextCursor = offset + limit < ranked.length ? String(offset + limit) : null;

  // one query for the viewer's reactions on every post in the page
  const reactionsByPost = new Map();
  if (viewerId && page.length > 0) {
    const reactions = await prisma.reaction.findMany({
      where: { userId: viewerId, postId: { in: page.map(p => p.id) } },
      select: { postId: true, type: true },
    });
    for (const { postId, type } of reactions) {
      reactionsByPost.set(postId, [...(reactionsByPost.get(postId) ?? []), type]);
    }
  }

  // blocks for the page only (not every candidate), so cards can show what's
  // in a post ("9 ingredients", "12 min")
  const modulesByPost = new Map();
  if (page.length > 0) {
    const modules = await prisma.postModule.findMany({
      where: { postId: { in: page.map(p => p.id) } },
      select: { postId: true, moduleType: true, data: true, position: true },
      orderBy: { position: 'asc' },
    });
    for (const { postId, ...module } of modules) {
      modulesByPost.set(postId, [...(modulesByPost.get(postId) ?? []), module]);
    }
  }

  const posts = page.map(post => ({
    ...post,
    modules: modulesByPost.get(post.id) ?? [],
    viewerReactions: reactionsByPost.get(post.id) ?? [],
  }));
  return { posts, nextCursor };
}

export { scorePost, getDefaultFeed };
