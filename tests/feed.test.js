import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {dailyFeed} from '../lib/feed.js';
import handler from '../api/feed.js';

const s='2026-12-29-bay-county', t='2026-12-30-alpena-county';
const edition={slug:s,date:'2026-12-29',title:'Bay & <shore>',html:'hidden body',generationReason:'private reason'};
test('only indexed, dated public headlines enter the feed once',async()=>{
  const body=await dailyFeed({
    lrange:async(k,a,b)=>{assert.deepEqual([k,a,b],['birding:post:index',0,29]);return [s,s,t,'../api','2026-12-28-bay','2026-12-27-kent']},
    mget:async(...keys)=>{
      assert.equal(keys.length,4);
      assert.equal(keys[1],'birding:post:'+t);
      return [JSON.stringify(edition),{slug:t,title:'Alpena',date:'2026-12-30',generatedAt:'2026-12-30T13:00:00Z'},'{bad',edition];
    }
  });
  assert.equal(body.match(/<item>/g).length,2);
  assert.match(body,/Bay &amp; &lt;shore&gt;/);
  assert.ok(body.indexOf('Alpena')<body.indexOf('Bay &amp;'));
  assert.match(body,/Wed, 30 Dec 2026 13:00:00 GMT/);
  assert.doesNotMatch(body,/hidden body|private reason/);
});

test('unavailable storage cannot clear subscriptions with a cached empty feed',async()=>{
  await assert.rejects(dailyFeed({lrange:async()=>[]}));
  const old=process.env.TOOL_STATE_URL;
  try {
    delete process.env.TOOL_STATE_URL;
    const res={setHeader(k,v){this[k]=v},status(n){this.code=n;return this},send(body){this.output=body}};
    await handler({},res);
    assert.equal(res.code,503);
    assert.equal(res['Cache-Control'],'no-store');
    assert.doesNotMatch(res.output,/TOOL_STATE|<rss/);
  } finally { if(old!==undefined) process.env.TOOL_STATE_URL=old; }
});
test('home, archive and post templates share a public subscription',()=>{
  const read=file=>fs.readFileSync(file,'utf8');
  for(const file of ['public/index.html','api/post/[slug].js','api/chris-izworski.js']){
    assert.equal(read(file).split('rel="alternate" type="application/rss+xml"').length,2);
    assert.ok(read(file).includes('https://daily.michiganbirdingreport.com/feed.xml'));
  }
  assert.ok(JSON.parse(read('vercel.json')).rewrites.some(x=>x.source==='/feed.xml'&&x.destination==='/api/feed'));
});
