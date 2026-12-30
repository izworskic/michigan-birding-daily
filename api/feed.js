import { dailyFeed } from '../lib/feed.js';

export default async function handler(req,res) {
  try {
    if (!process.env.TOOL_STATE_URL) throw Error('Archive unavailable');
    const { ToolState } = await import('../lib/tool-state.cjs');
    const body = await dailyFeed(new ToolState());
    res.setHeader('Content-Type','application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=600');
    return res.status(200).send(body);
  } catch {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Retry-After','600');
    return res.status(503).send('The birding feed is temporarily unavailable.');
  }
}
