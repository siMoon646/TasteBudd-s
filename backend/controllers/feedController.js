// HTTP handlers for feeds.

import * as feedService from '../services/feedService.js';

/**
 * GET /api/feed
 * Query: { cursor?, limit? }. 200 with { posts, nextCursor }.
 */
async function getDefaultFeed(req, res) {
  const { cursor } = req.query ?? {};
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : undefined;
  // optionalAuth: req.user is only set when the viewer is signed in
  const result = await feedService.getDefaultFeed({ cursor, limit, viewerId: req.user?.id });
  res.status(200).json(result);
}

export { getDefaultFeed };
