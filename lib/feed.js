// Use the same public index as the archive. Publish only headlines and links.
// The date belongs to the edition, not to an individual eBird observation.
const site = 'https://daily.michiganbirdingreport.com';
const safeSlug = s => typeof s==='string' && /^\d{4}-\d\d-\d\d-[a-z0-9-]+$/.test(s);
const xml = s => s.replace(/[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,'')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

export async function dailyFeed(store) {
  const index = await store.lrange('birding:post:index',0,29);
  const slugs = [...new Set(index.filter(safeSlug))];
  if (!slugs.length) throw Error('No editions');
  const rows = await store.mget(...slugs.map(s => 'birding:post:'+s));
  const items = [];
  for (const [i, row] of rows.entries()) {
    let p;
    try { p = typeof row==='string' ? JSON.parse(row) : row; } catch { continue; }
    if (!p || p.slug!==slugs[i] || p.date!==p.slug.slice(0,10) || typeof p.title!=='string') continue;
    const date = new Date(p.date);
    if (!Number.isFinite(+date) || date.toISOString().slice(0,10)!==p.date) continue;
    const title = xml(p.title.trim());
    if (!title) continue;
    const link = site+'/post/'+p.slug;
    const published = new Date(p.generatedAt);
    const time = Number.isFinite(+published) && published.toISOString().startsWith(p.date)
      ? '<pubDate>'+published.toUTCString()+'</pubDate>' : '';
    items.push({date:p.date, body:`    <item>
      <title>${title}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <dc:date>${p.date}</dc:date>${time}
      <dc:creator>Chris Izworski</dc:creator>
    </item>`});
  }
  if (!items.length) throw Error('No readable editions');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Michigan Birding Daily by Chris Izworski</title>
    <link>${site}/</link>
    <description>Michigan birding reports, one county at a time. Check each report for the dates of the sightings.</description>
    <language>en-US</language>
    <atom:link href="${site}/feed.xml" rel="self" type="application/rss+xml"/>
${items.sort((a,b)=>b.date.localeCompare(a.date)).map(e=>e.body).join('\n')}
  </channel>
</rss>
`;
}
