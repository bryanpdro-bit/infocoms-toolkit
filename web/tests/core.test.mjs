import test from "node:test";
import assert from "node:assert/strict";
import {cleanUrl,parseDate,selectEntries,escapeHtml,exportHtml,exportJson,parseFeed,MAX_BYTES} from "../core.mjs";

const now=Date.parse("2026-12-23T00:00:00Z");
const entry=(url,days,title="Example",category="Tech")=>({title,url,category,source:"Example",published:new Date(now-days*86400000).toISOString()});
test("URL cleanup removes tracking and fragment, retains useful params",()=>{
  assert.equal(cleanUrl("https://EXAMPLE.org:443/a?utm_medium=rss&edition=2&q=one%20two#x"),"https://example.org/a?edition=2&q=one%20two");
});
test("URL blocks unsafe schemes and credentials",()=>{
  for(const url of ["javascript:alert(1)","file:///etc/passwd","https://user:pass@example.org","https://example.org/a b","https://example.org\\@evil.org",""]) assert.equal(cleanUrl(url),null);
});
test("relative URL resolves only from explicit base",()=>{
  assert.equal(cleanUrl("story","https://example.org/news/"),"https://example.org/news/story");
  assert.equal(cleanUrl("story"),null);
});
test("dates require timezone",()=>{
  assert.equal(parseDate("2026-12-21T20:00:00-05:00"),Date.parse("2026-12-22T01:00:00Z"));
  assert.equal(parseDate("2026-12-21"),null);
  assert.equal(parseDate("invalid"),null);
  assert.equal(parseDate("Mon, 21 Dec 2026 10:00:00 GMT"),Date.parse("2026-12-21T10:00:00Z"));
});
test("dedupes, sorts, skips future and expired, reports limits",()=>{
  const sources=[{entries:[entry("https://example.org/b",2),entry("https://example.org/a",1,"Newest"),entry("https://example.org/a",3,"Older"),entry("https://example.org/c",8),entry("https://example.org/d",-1)],skipped:2}];
  const result=selectEntries(sources,{asOf:now,maxAge:7,maxItems:1});
  assert.equal(result.entries[0].title,"Newest");
  assert.deepEqual([result.total,result.excluded,result.duplicates,result.capped,result.skipped],[5,2,1,1,2]);
});
test("filter rejects invalid bounds",()=>{
  for(const options of [{maxAge:0},{maxAge:366},{maxItems:1.5},{maxItems:1001},{asOf:NaN}]) assert.throws(()=>selectEntries([],options),{code:"filters"});
});
test("oldest boundary is inclusive",()=>{
  assert.equal(selectEntries([{entries:[entry("https://example.org",7)],skipped:0}],{asOf:now,maxAge:7}).entries.length,1);
});
test("HTML escapes untrusted titles and attributes",()=>{
  const text=exportHtml([entry("https://example.org","1",'<img src=x onerror="alert(1)">')],"<script>x</script>","<b>text</b>");
  assert.match(text,/&lt;img/);
  assert.doesNotMatch(text,/<script>/);
  assert.doesNotMatch(text,/<img src=x/);
  assert.match(text,/lang="es"/);
  assert.equal(escapeHtml("&<>\"'"),"&amp;&lt;&gt;&quot;&#39;");
});
test("HTML does not emit unsafe hrefs",()=>{
  const text=exportHtml([entry("javascript:alert(1)",1)],"Title","Description","en");
  assert.doesNotMatch(text,/javascript:/);
  assert.match(text,/lang="en"/);
});
test("JSON export version and date",()=>{
  const data=JSON.parse(exportJson([entry("https://example.org",1)],new Date(now)));
  assert.equal(data.schema_version,1);assert.equal(data.generated_at,"2026-12-23T00:00:00.000Z");assert.equal(data.entries.length,1);
});
test("XML rejects prohibited DTD or oversized input before parser",()=>{
  const metadata={name:"Example",category:"Test"};
  assert.throws(()=>parseFeed("<!DOCTYPE rss><rss/>",metadata),{code:"unsafeXml"});
  assert.throws(()=>parseFeed("x".repeat(MAX_BYTES+1),metadata),{code:"tooLarge"});
  assert.throws(()=>parseFeed('<?xml version="1.0" encoding="UTF-16"?><rss/>',metadata),{code:"encoding"});
});
