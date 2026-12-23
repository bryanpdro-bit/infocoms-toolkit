// Browser studio core. Data only: no network requests, storage or DOM insertion.
export const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_ENTRIES = 5000;
export const MAX_SOURCES = 20;
const ATOM = "http://www.w3.org/2005/Atom";
const XML = "http://www.w3.org/XML/1998/namespace";
const TRACKING = new Set(["fbclid", "gclid", "mc_cid", "mc_eid"]);

export class ToolkitError extends Error {
  constructor(code) { super(code); this.name = "ToolkitError"; this.code = code; }
}

export function parseDate(value) {
  const text = String(value ?? "").trim();
  if (!/(?:Z|[+-]\d{2}:?\d{2}|\b(?:GMT|UTC|UT))$/i.test(text)) return null;
  const time = Date.parse(text);
  return Number.isFinite(time) ? time : null;
}

export function cleanUrl(value, base) {
  if (typeof value !== "string" || !value.trim() || /[\u0000-\u0020\\]/.test(value)) return null;
  let url;
  try { url = base ? new URL(value, base) : new URL(value); } catch { return null; }
  if (!["https:", "http:"].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
  url.hash = "";
  const query = url.search.slice(1).split("&").filter(Boolean).filter(part => {
    try {
      const name = decodeURIComponent(part.split("=")[0].replace(/\+/g, " ")).toLowerCase();
      return !name.startsWith("utm_") && !TRACKING.has(name);
    } catch { return true; }
  });
  url.search = query.length ? "?" + query.join("&") : "";
  return url.href;
}

function children(el, name, ns = null) {
  return Array.from(el?.children ?? []).filter(n => n.localName === name && n.namespaceURI === ns);
}
function child(el, name, ns = null) { return children(el, name, ns)[0]; }
function val(node) { return String(node?.textContent ?? "").replace(/\s+/g, " ").trim(); }
function resolveBase(base, node) {
  const value = node?.getAttributeNS(XML, "base");
  if (!value) return base;
  try { return base ? new URL(value, base).href : new URL(value).href; } catch { return base; }
}

export function parseFeed(xml, {name, category, base} = {}, Parser = globalThis.DOMParser) {
  if (typeof xml !== "string" || new TextEncoder().encode(xml).length > MAX_BYTES) throw new ToolkitError("tooLarge");
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml) || xml.includes("\0")) throw new ToolkitError("unsafeXml");
  const encoding = xml.match(/^\uFEFF?\s*<\?xml\s+[^?]*?encoding\s*=\s*(['"])(.*?)\1/i)?.[2];
  if (encoding && !/^utf-?8$/i.test(encoding)) throw new ToolkitError("encoding");
  if (!name?.trim() || name.length > 100 || !category?.trim() || category.length > 70) throw new ToolkitError("metadata");
  const document = new Parser().parseFromString(xml, "application/xml");
  if (document.getElementsByTagName("parsererror").length) throw new ToolkitError("invalidXml");
  const root = document.documentElement;
  let nodes, isAtom = false;
  if (root?.localName === "rss" && root.namespaceURI === null) {
    const channel = child(root, "channel");
    if (!channel) throw new ToolkitError("unsupported");
    nodes = children(channel, "item");
  } else if (root?.localName === "feed" && root.namespaceURI === ATOM) {
    isAtom = true;
    nodes = children(root, "entry", ATOM);
  } else throw new ToolkitError("unsupported");
  if (nodes.length > MAX_ENTRIES) throw new ToolkitError("tooManyEntries");
  const entries = [];
  let skipped = 0;
  for (const item of nodes) {
    const title = val(child(item, "title", isAtom ? ATOM : null));
    let url, date;
    if (isAtom) {
      const link = children(item, "link", ATOM).find(n => (n.getAttribute("rel") || "alternate") === "alternate" && n.hasAttribute("href"));
      const resolved = resolveBase(resolveBase(resolveBase(base, root), item), link);
      url = cleanUrl(link?.getAttribute("href"), resolved);
      date = parseDate(val(child(item, "published", ATOM)) || val(child(item, "updated", ATOM)));
    } else {
      url = cleanUrl(val(child(item, "link")), base);
      date = parseDate(val(child(item, "pubDate")) || val(child(item, "date", "http://purl.org/dc/elements/1.1/")));
    }
    if (!title || title.length > 500 || !url || date === null) { skipped++; continue; }
    entries.push({title, url, published: new Date(date).toISOString(), source: name.trim(), category: category.trim()});
  }
  return {entries, skipped};
}

export function selectEntries(sources, {asOf = Date.now(), maxAge = 7, maxItems = 100} = {}) {
  if (!Number.isFinite(asOf) || !Number.isInteger(maxAge) || maxAge < 1 || maxAge > 365 ||
      !Number.isInteger(maxItems) || maxItems < 1 || maxItems > 1000) throw new ToolkitError("filters");
  const all = sources.flatMap(s => s.entries);
  const cutoff = asOf - maxAge * 86400000;
  const recent = all.filter(e => {
    const date = parseDate(e.published);
    return date !== null && date >= cutoff && date <= asOf;
  }).sort((a,b) => Date.parse(b.published)-Date.parse(a.published) || (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
  const unique = new Map();
  for (const e of recent) if (!unique.has(e.url)) unique.set(e.url, e);
  const entries = [...unique.values()].slice(0,maxItems);
  return {entries, total:all.length, excluded:all.length-recent.length, duplicates:recent.length-unique.size,
    capped:unique.size-entries.length, skipped:sources.reduce((n,s)=>n+s.skipped,0)};
}

export const escapeHtml = value => String(value).replace(/[&<>"']/g, char =>
  ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" })[char]);

export function exportJson(entries, generatedAt = new Date()) {
  return JSON.stringify({schema_version:1,generated_at:generatedAt.toISOString(),entries}, null, 2)+"\n";
}

export function exportHtml(entries, title, description, language = "es") {
  const t = language === "en" ? {news:"Latest headlines",source:"Source",note:"Headlines link to their original sources. Reuse content only with permission.",empty:"No recent entries."} :
    {news:"Últimos titulares",source:"Fuente",note:"Los titulares enlazan a sus fuentes originales. Reutiliza contenidos solo con autorización.",empty:"No hay entradas recientes."};
  const h = escapeHtml;
  const cards = entries.map(e=>{
    const href=cleanUrl(e.url);
    if (!href) return "";
    return `<article><p class="category">${h(e.category)}</p><h2><a href="${h(href)}" rel="noopener noreferrer">${h(e.title)}</a></h2><p class="meta">${h(t.source)}: ${h(e.source)} · <time datetime="${h(e.published)}">${h(e.published.slice(0,10))}</time></p></article>`;
  }).join("");
  return `<!doctype html>
<html lang="${language==="en"?"en":"es"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title><meta name="description" content="${h(description)}"><meta name="referrer" content="no-referrer"><style>
*{box-sizing:border-box}body{margin:0;background:#f4f5f1;color:#192722;font:16px/1.6 system-ui,sans-serif}.wrap{width:min(1050px,92%);margin:auto}header{background:#12483d;color:#fff;padding:3rem 0}h1,h2{font-family:Georgia,serif;line-height:1.25}h1{font-size:clamp(1.8rem,5vw,3rem);margin:0}header p{max-width:65ch}main{padding:2rem 0 3rem}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:1rem}article{background:white;padding:1.2rem;border:1px solid #dbe3dc;border-radius:10px;overflow-wrap:anywhere}h2{font-size:1.25rem}a{color:#125b49;text-underline-offset:3px}a:focus-visible{outline:3px solid #c78c22}.category{font-weight:700;color:#24694e;font-size:.85rem}.meta,footer{color:#516058;font-size:.85rem}footer{padding:2rem 0;border-top:1px solid #dbe3dc}
</style></head><body><header><div class="wrap"><h1>${h(title)}</h1><p>${h(description)}</p></div></header><main class="wrap"><h2>${h(t.news)}</h2><div class="grid">${cards || `<p>${h(t.empty)}</p>`}</div></main><footer><div class="wrap"><p>${h(t.note)}</p><p>InfoComs Toolkit</p></div></footer></body></html>`;
}
