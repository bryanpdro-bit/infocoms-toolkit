import {MAX_BYTES,MAX_SOURCES,ToolkitError,parseFeed,selectEntries,exportHtml,exportJson} from "./core.mjs";

const translations = {
  es: {
    skip:"Ir a la herramienta",sourcecode:"Código fuente",demo:"Demo estática",eyebrow:"Herramienta libre para comunidades y medios",headline:"De tus fuentes a tu portal.",lead:"Importa RSS o Atom, organiza los titulares y exporta un sitio web estático. Tus fuentes y datos permanecen en tu navegador.",
    sample:"Cargar datos de ejemplo",sources:"Fuentes",sourceHelp:"Añade hasta 20 feeds autorizados. No se copian artículos completos.",name:"Nombre de la fuente",category:"Categoría",importMethod:"Método de importación",file:"Archivo XML",paste:"Pegar XML",url:"URL HTTPS",selectFile:"Selecciona un archivo RSS o Atom",maxSize:"UTF-8 · Máximo 2 MiB por archivo",xmlContent:"Contenido XML",urlLabel:"URL de la fuente pública",cors:"Solo HTTPS y fuentes que permitan acceso desde el navegador (CORS). Si falla, descarga el XML desde su origen e impórtalo aquí.",add:"Añadir fuente",loading:"Importando…",imported:"Fuentes importadas",clear:"Eliminar todas",preview:"Vista previa",total:"Leídos",duplicates:"Duplicados",excluded:"Fuera de fechas",skipped:"Inválidos",age:"Antigüedad máxima",limit:"Límite de entradas",day1:"1 día",day7:"7 días",day30:"30 días",day90:"90 días",day365:"365 días",all:"Todas",more:"Mostrar más",export:"Exportar tu portal",siteName:"Nombre del portal",siteDescription:"Descripción",html:"Descargar HTML",json:"Descargar JSON",exportHelp:"El HTML es autónomo: puedes abrirlo sin conexión o publicarlo en un alojamiento estático. La exportación incluye todas las entradas filtradas por categoría.",privacyTitle:"Privacidad y uso responsable",privacy:"No hay cuentas, seguimiento ni servidores de procesamiento. Los archivos se procesan localmente. Solo se realiza una solicitud a una fuente externa si eliges el modo URL y pulsas Añadir. Respeta las condiciones de cada fuente y comparte únicamente titulares autorizados.",feedback:"Informar de un error o sugerir mejoras",footer:"Software libre, hecho para compartir.",
    metadata:"Introduce un nombre y una categoría válidos.",noFile:"Selecciona un archivo primero.",noXml:"Pega el contenido XML de la fuente.",tooLarge:"La fuente excede el límite de 2 MiB.",unsafeXml:"El XML contiene declaraciones DTD, entidades o caracteres no permitidos.",encoding:"Solo se admiten feeds XML en UTF-8.",invalidXml:"El XML no es válido. Revisa su estructura.",unsupported:"Formato no compatible. Usa RSS 2.0 o Atom 1.0.",tooManyEntries:"La fuente supera el límite de 5000 entradas.",filters:"Los filtros no son válidos.",duplicateName:"Ya existe una fuente con ese nombre.",maxSources:"Has alcanzado el límite de 20 fuentes.",invalidUrl:"Usa una URL HTTPS pública, sin usuario, contraseña ni dirección local.",network:"No se pudo descargar la fuente. Puede bloquear CORS, redirigir o estar fuera de servicio. Descarga el XML e impórtalo como archivo.",timeout:"Tiempo de espera agotado. Prueba importando un archivo local.",unknown:"No se pudo importar la fuente.",added:"Fuente añadida.",removed:"Fuente eliminada.",cleared:"Fuentes eliminadas.",samplesAdded:"Se añadieron dos fuentes ficticias para demostrar los filtros.",samplesExist:"Las fuentes de ejemplo ya están cargadas.",emptySources:"Aún no has importado fuentes.",emptyPreview:"Importa una fuente o carga los datos de ejemplo para comenzar.",emptyFilter:"No hay titulares que coincidan. Prueba otra categoría o aumenta la antigüedad.",remove:"Eliminar",entryCount:"entradas",invalidCount:"inválidas",available:"disponibles",showing:"Mostrando",of:"de",capped:"excluidas por el límite global",source:"Fuente",htmlReady:"HTML preparado para descargar.",jsonReady:"JSON preparado para descargar.",
    defaultTitle:"Mi portal de noticias",defaultDescription:"Selección de titulares recientes",namePlaceholder:"Boletín de la comunidad",categoryPlaceholder:"Comunidad",
  },
  en: {
    skip:"Skip to tool",sourcecode:"Source code",demo:"Static demo",eyebrow:"Open tool for communities and publishers",headline:"From feeds to your own digest.",lead:"Import RSS or Atom, organize headlines and export a static website. Your feeds and data stay in your browser.",
    sample:"Load sample data",sources:"Sources",sourceHelp:"Add up to 20 authorized feeds. Full articles are not copied.",name:"Source name",category:"Category",importMethod:"Import method",file:"XML file",paste:"Paste XML",url:"HTTPS URL",selectFile:"Select an RSS or Atom file",maxSize:"UTF-8 · Maximum 2 MiB per file",xmlContent:"XML content",urlLabel:"Public feed URL",cors:"HTTPS only; the feed must allow browser access (CORS). If it fails, download its XML from the publisher and import the file.",add:"Add source",loading:"Importing…",imported:"Imported sources",clear:"Remove all",preview:"Preview",total:"Read",duplicates:"Duplicates",excluded:"Outside dates",skipped:"Invalid",age:"Maximum age",limit:"Entry limit",day1:"1 day",day7:"7 days",day30:"30 days",day90:"90 days",day365:"365 days",all:"All",more:"Show more",export:"Export your digest",siteName:"Site name",siteDescription:"Description",html:"Download HTML",json:"Download JSON",exportHelp:"The HTML is self-contained: open it offline or publish it on a static host. The export includes all entries within the selected category filter.",privacyTitle:"Privacy and responsible use",privacy:"No accounts, tracking or processing servers. Files are processed locally. An external feed is requested only when you choose URL mode and click Add. Respect publisher terms and share only authorized headlines.",feedback:"Report a bug or suggest an improvement",footer:"Open-source software, built to be shared.",
    metadata:"Enter a valid source name and category.",noFile:"Select a file first.",noXml:"Paste the feed XML content.",tooLarge:"The feed exceeds the 2 MiB limit.",unsafeXml:"The XML contains prohibited DTDs, entity declarations or characters.",encoding:"Only UTF-8 XML feeds are supported.",invalidXml:"Invalid XML. Check the document structure.",unsupported:"Unsupported format. Use RSS 2.0 or Atom 1.0.",tooManyEntries:"The feed exceeds 5,000 entries.",filters:"Invalid filters.",duplicateName:"A source with that name already exists.",maxSources:"The 20-source limit has been reached.",invalidUrl:"Use a public HTTPS URL without credentials or a local address.",network:"Cannot download the feed. It might block CORS, redirect, or be unavailable. Download the XML and import it as a file.",timeout:"The request timed out. Try importing a local file.",unknown:"Unable to import the feed.",added:"Source added.",removed:"Source removed.",cleared:"Sources removed.",samplesAdded:"Two fictional feeds were added to demonstrate filtering.",samplesExist:"The example feeds are already loaded.",emptySources:"No imported sources yet.",emptyPreview:"Import a feed or load sample data to get started.",emptyFilter:"No matching headlines. Try another category or a larger date range.",remove:"Remove",entryCount:"entries",invalidCount:"invalid",available:"available",showing:"Showing",of:"of",capped:"excluded by the global limit",source:"Source",htmlReady:"HTML ready to download.",jsonReady:"JSON ready to download.",
    defaultTitle:"My news digest",defaultDescription:"A selection of recent headlines",namePlaceholder:"Community bulletin",categoryPlaceholder:"Community",
  }
};

const $ = id => document.getElementById(id);
let language = "es", sources = [], nextId=1, visible=25, busy=false;
let current=[], displayedMessage=null;
const t = key => translations[language][key] ?? key;
const el = (tag, className, text) => {
  const node=document.createElement(tag);
  if(className) node.className=className;
  if(text !== undefined) node.textContent=text;
  return node;
};
function message(key, error=false) {
  displayedMessage=key?{key,error}:null;
  $("message").textContent=key?t(key):"";
  $("message").dataset.error=String(error);
}
function setLanguage(value) {
  const previous=language;
  language=value;
  document.documentElement.lang=value;
  for(const item of document.querySelectorAll("[data-i18n]")) item.textContent=t(item.dataset.i18n);
  $("lang-es").setAttribute("aria-pressed",String(value==="es"));
  $("lang-en").setAttribute("aria-pressed",String(value==="en"));
  $("name").placeholder=t("namePlaceholder");
  $("category").placeholder=t("categoryPlaceholder");
  if($("site-title").value===translations[previous].defaultTitle) $("site-title").value=t("defaultTitle");
  if($("site-description").value===translations[previous].defaultDescription) $("site-description").value=t("defaultDescription");
  if(displayedMessage) message(displayedMessage.key,displayedMessage.error);
  render();
}
function updatePanels() {
  const method=document.querySelector('input[name="method"]:checked').value;
  for(const name of ["file","paste","url"]) $(name+"-panel").hidden=(name!==method);
}
function disableBusy(value) {
  busy=value;
  $("add").disabled=value;
  $("add").textContent=t(value?"loading":"add");
  $("sample").disabled=value;
  $("clear").disabled=value||sources.length===0;
}
function render() {
  $("source-count").textContent=sources.length+" / "+MAX_SOURCES;
  $("clear").disabled=busy||sources.length===0;
  const list=$("sources-list");list.replaceChildren();
  if(!sources.length) list.append(el("li","muted",t("emptySources")));
  for(const s of sources){
    const row=el("li","source-row"), content=el("div");
    content.append(el("strong","",s.name),el("small","",s.category+" · "+s.entries.length+" "+t("entryCount")+" · "+s.skipped+" "+t("invalidCount")));
    const b=el("button","",t("remove"));b.type="button";b.setAttribute("aria-label",t("remove")+" "+s.name);
    b.addEventListener("click",()=>{sources=sources.filter(item=>item.id!==s.id);visible=25;message("removed");render();});
    row.append(content,b);list.append(row);
  }
  const result=selectEntries(sources,{maxAge:Number($("age").value),maxItems:Number($("limit").value)});
  for(const stat of ["total","duplicates","excluded","skipped"]) $(stat).textContent=String(result[stat]);
  const filter=$("category-filter"), previous=filter.value;
  filter.replaceChildren();
  const all=el("option","",t("all"));all.value="";filter.append(all);
  const categories=[...new Set(sources.map(s=>s.category))].sort((a,b)=>a.localeCompare(b,language));
  for(const cat of categories){const option=el("option","",cat);option.value=cat;filter.append(option);}
  filter.value=categories.includes(previous)?previous:"";
  current=result.entries.filter(e=>!filter.value||e.category===filter.value);
  $("visible-count").textContent=current.length+" "+t("available");
  $("result-note").textContent=current.length ? t("showing")+" "+Math.min(visible,current.length)+" "+t("of")+" "+current.length+(result.capped?" · "+result.capped+" "+t("capped"):"") : "";
  const headlines=$("headlines");headlines.replaceChildren();
  if(!current.length){
    const empty=el("div","empty");
    empty.append(el("p","",t(sources.length?"emptyFilter":"emptyPreview")));
    headlines.append(empty);
  }
  for(const item of current.slice(0,visible)){
    const a=el("a","",item.title);a.href=item.url;a.rel="noopener noreferrer";a.target="_blank";
    const h=el("h3");h.append(a);
    const date=new Date(item.published).toLocaleString(language==="en"?"en-US":"es-PE",{year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"UTC"});
    const article=el("article","headline");article.append(el("span","cat",item.category),h,el("p","",t("source")+": "+item.source+" · "+date+" UTC"));
    headlines.append(article);
  }
  $("more").hidden=visible>=current.length;
  $("download-html").disabled=$("download-json").disabled=current.length===0;
  $("add").textContent=t(busy?"loading":"add");
}
function pushSource(name,category,xml,base,sample=false) {
  if(sources.length>=MAX_SOURCES) throw new ToolkitError("maxSources");
  if(sources.some(s=>s.name.toLocaleLowerCase()===name.toLocaleLowerCase())) throw new ToolkitError("duplicateName");
  const parsed=parseFeed(xml,{name,category,base});
  sources.push({id:nextId++,name,category,...parsed,sample});
}
async function readBytes(bytes){
  if(bytes.byteLength>MAX_BYTES) throw new ToolkitError("tooLarge");
  try {return new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
  catch {throw new ToolkitError("encoding");}
}
function publicHttps(value) {
  let url;
  try {url=new URL(value);} catch {throw new ToolkitError("invalidUrl");}
  const host=url.hostname.toLowerCase().replace(/\.$/,"");
  // Disallow literal IPs, localhost, and common local/intranet names. This is not DNS verification.
  if(url.protocol!=="https:"||url.username||url.password||!host.includes(".")||/^[\d.]+$/.test(host)||host.includes(":")||/\.(?:local|localhost|internal|lan|home|test|invalid)$/.test(host)) throw new ToolkitError("invalidUrl");
  return url.href;
}
async function remoteXml(raw) {
  const url=publicHttps(raw);
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetch(url,{signal:controller.signal,mode:"cors",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store",headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml"}});
    if(!response.ok) throw new ToolkitError("network");
    if(Number(response.headers.get("content-length"))>MAX_BYTES) throw new ToolkitError("tooLarge");
    if(!response.body) throw new ToolkitError("network");
    const reader=response.body.getReader(),chunks=[];let total=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>MAX_BYTES){await reader.cancel();throw new ToolkitError("tooLarge");}
      chunks.push(value);
    }
    const bytes=new Uint8Array(total);let offset=0;
    for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    return {xml:await readBytes(bytes),base:url};
  } catch(error) {
    if(error instanceof ToolkitError) throw error;
    throw new ToolkitError(controller.signal.aborted?"timeout":"network");
  } finally { clearTimeout(timer); }
}
$("feed-form").addEventListener("submit",async event=>{
  event.preventDefault();
  if(busy)return;
  const name=$("name").value.trim(),category=$("category").value.trim();
  if(!name||!category||name.length>100||category.length>70){message("metadata",true);return;}
  if(sources.length>=MAX_SOURCES){message("maxSources",true);return;}
  if(sources.some(s=>s.name.toLocaleLowerCase()===name.toLocaleLowerCase())){message("duplicateName",true);return;}
  disableBusy(true);message(null);
  try{
    let xml,base;
    const method=document.querySelector('input[name="method"]:checked').value;
    if(method==="file"){
      const file=$("file").files[0];
      if(!file)throw new ToolkitError("noFile");
      if(file.size>MAX_BYTES)throw new ToolkitError("tooLarge");
      xml=await readBytes(await file.arrayBuffer());
    } else if(method==="paste"){
      xml=$("xml").value;
      if(!xml.trim())throw new ToolkitError("noXml");
    } else ({xml,base}=await remoteXml($("url").value.trim()));
    pushSource(name,category,xml,base);
    $("file").value="";$("xml").value="";$("url").value="";$("name").value="";$("category").value="";
    visible=25;message("added");
  }catch(error){message(error.code||"unknown",true);}
  finally{disableBusy(false);render();}
});
function samples(){
  if(sources.some(s=>s.sample)){message("samplesExist",true);return;}
  if(sources.length>MAX_SOURCES-2){message("maxSources",true);return;}
  const now=Date.now(),date=(days)=>new Date(now-days*86400000).toISOString();
  const root="https://bryanpdro-bit.github.io/infocoms-toolkit/fuentes/";
  const es=language==="es";
  const rssName=es?"Ejemplo ficticio RSS":"Fictional RSS example",atomName=es?"Ejemplo ficticio Atom":"Fictional Atom example";
  const community=es?"Comunidad":"Community",tech=es?"Tecnología":"Technology";
  const rss=`<rss version="2.0"><channel><item><title>${es?"Ejemplo: un laboratorio comunitario abre un taller solar":"Example: a community lab opens a solar workshop"}</title><link>${root}taller.html?utm_source=rss</link><pubDate>${date(2)}</pubDate></item><item><title>${es?"Ejemplo: voluntarios cartografían la accesibilidad":"Example: volunteers map accessibility"}</title><link>${root}mapa.html</link><pubDate>${date(3)}</pubDate></item><item><title>${es?"Entrada antigua ficticia":"Fictional old entry"}</title><link>${root}antigua.html</link><pubDate>${date(15)}</pubDate></item></channel></rss>`;
  const atom=`<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>${es?"Ejemplo: biblioteca inaugura un club de programación gratuito":"Example: library opens a free coding club"}</title><link href="${root}club.html"/><published>${date(1)}</published></entry><entry><title>${es?"Ejemplo duplicado":"Example duplicate"}</title><link href="${root}taller.html#duplicate"/><published>${date(4)}</published></entry></feed>`;
  // Parse both before adding, so an unexpected failure cannot partially add samples.
  try{
    if(sources.some(s=>[rssName,atomName].includes(s.name)))throw new ToolkitError("duplicateName");
    const r=parseFeed(rss,{name:rssName,category:tech}), a=parseFeed(atom,{name:atomName,category:community});
    sources.push({id:nextId++,name:rssName,category:tech,...r,sample:true},{id:nextId++,name:atomName,category:community,...a,sample:true});
    visible=25;message("samplesAdded");render();
  }catch(error){message(error.code||"unknown",true);}
}
function download(content,name,type){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const link=el("a");link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
$("sample").addEventListener("click",samples);
$("clear").addEventListener("click",()=>{sources=[];visible=25;message("cleared");render();});
for(const id of ["age","limit","category-filter"]) $(id).addEventListener("change",()=>{visible=25;render();});
$("more").addEventListener("click",()=>{visible+=25;render();});
$("download-html").addEventListener("click",()=>{
  if(!current.length)return;
  const title=$("site-title").value.trim()||t("defaultTitle"),description=$("site-description").value.trim()||t("defaultDescription");
  download(exportHtml(current,title,description,language),"infocoms-digest.html","text/html;charset=utf-8");message("htmlReady");
});
$("download-json").addEventListener("click",()=>{if(current.length){download(exportJson(current),"infocoms-entries.json","application/json;charset=utf-8");message("jsonReady");}});
for(const radio of document.querySelectorAll('input[name="method"]')) radio.addEventListener("change",updatePanels);
$("lang-es").addEventListener("click",()=>setLanguage("es"));
$("lang-en").addEventListener("click",()=>setLanguage("en"));
setLanguage("es");updatePanels();
