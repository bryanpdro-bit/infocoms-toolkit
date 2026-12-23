// Integration test against the actual browser. Test-only Playwright dependency.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
import {chromium} from "playwright";

const root=fileURLToPath(new URL("../",import.meta.url));
const files={"html":"text/html; charset=utf-8","css":"text/css; charset=utf-8","mjs":"text/javascript; charset=utf-8"};
const server=createServer(async(req,res)=>{
  const file=(req.url==="/"?"index.html":req.url.slice(1));
  if(!["index.html","styles.css","app.mjs","core.mjs"].includes(file)){res.writeHead(404);return res.end();}
  res.writeHead(200,{"Content-Type":files[path.extname(file).slice(1)]});
  res.end(await readFile(path.join(root,file)));
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
let browser;
try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+server.address().port+"/");
  const $=id=>page.locator("#"+id);
  const count=async expected=>await page.waitForFunction(n=>document.querySelectorAll("#headlines article").length===n,expected);
  await $("sample").click();await count(3);
  assert.equal(await $("duplicates").innerText(),"1");
  assert.equal(await $("excluded").innerText(),"1");
  assert.equal(await $("total").innerText(),"5");
  await $("category-filter").selectOption("Comunidad");await count(1);
  let promise=page.waitForEvent("download");await $("download-json").click();
  let download=await promise;
  const data=JSON.parse(await readFile(await download.path(),"utf8"));
  assert.equal(data.entries.length,1);assert.equal(data.entries[0].category,"Comunidad");
  promise=page.waitForEvent("download");await $("download-html").click();download=await promise;
  let html=await readFile(await download.path(),"utf8");
  assert.match(html,/<article>/);assert.doesNotMatch(html,/<script>/);
  await $("category-filter").selectOption("");await count(3);
  await $("age").selectOption("30");await count(4);
  await $("age").selectOption("7");await count(3);
  await $("clear").click();await count(0);
  assert.equal(await $("download-html").isDisabled(),true);
  await page.getByRole("radio",{name:"Pegar XML",exact:true}).check();
  await $("name").fill("Adversarial example");await $("category").fill("Local");
  const dt=new Date().toISOString();
  const rss=`<rss version="2.0"><channel><item><title>&lt;img src=x onerror=alert(1)&gt;</title><link>https://example.org/safe?utm_source=x</link><pubDate>${dt}</pubDate></item><item><title>Unsafe</title><link>javascript:alert(1)</link><pubDate>${dt}</pubDate></item><item><title>Old</title><link>https://example.org/date</link><pubDate>bad</pubDate></item></channel></rss>`;
  await $("xml").fill(rss);await $("add").click();await count(1);
  assert.equal(await page.locator("#headlines img").count(),0);
  assert.equal(await $("skipped").innerText(),"2");
  assert.equal(await page.locator("#headlines a").getAttribute("href"),"https://example.org/safe");
  promise=page.waitForEvent("download");await $("download-html").click();download=await promise;html=await readFile(await download.path(),"utf8");
  assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img src=x/);
  await $("name").fill("Bad");await $("category").fill("Local");await $("xml").fill('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss/>');await $("add").click();
  assert.match(await $("message").innerText(),/DTD/);await count(1);
  await page.getByRole("radio",{name:"Archivo XML",exact:true}).check();
  await $("name").fill("Atom");await $("category").fill("Local");
  const atom=`<feed xmlns="http://www.w3.org/2005/Atom" xml:base="https://example.org/news/"><entry><title>Atom item</title><link href="item"/><updated>${dt}</updated></entry></feed>`;
  await $("file").setInputFiles({name:"atom.xml",mimeType:"application/xml",buffer:Buffer.from(atom)});await $("add").click();await count(2);
  assert.equal(await page.locator("#headlines a").filter({hasText:"Atom item"}).getAttribute("href"),"https://example.org/news/item");
  await page.getByRole("radio",{name:"URL HTTPS",exact:true}).check();
  await $("name").fill("Local URL");await $("category").fill("Local");await $("url").fill("https://127.0.0.1/test.xml");await $("add").click();
  assert.match(await $("message").innerText(),/URL HTTPS pública/);
  // CORS-compatible response is intercepted, no third-party traffic.
  await page.route("https://example.org/feed.xml",route=>route.fulfill({status:200,headers:{"access-control-allow-origin":"*","content-type":"application/xml"},body:`<rss version="2.0"><channel><item><title>Remote feed fixture</title><link>https://example.org/remote</link><pubDate>${dt}</pubDate></item></channel></rss>`}));
  await $("name").fill("Remote");await $("url").fill("https://example.org/feed.xml");await $("add").click();await count(3);
  await $("lang-en").click();assert.equal(await page.locator("h1").innerText(),"From feeds to your own digest.");
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  console.log("Browser integration passed: samples, filtering, exports, escaping, blocked DTD, file import, URL policy, CORS fixture, language, mobile layout.");
}finally{
  if(browser)await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
