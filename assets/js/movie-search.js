// Real title metadata from the public Wikidata Action API.
// Approved FTP availability is a separate operator-maintained catalog.
// Never infer availability from metadata or from a server's homepage.
const API = 'https://www.wikidata.org/w/api.php';
const FILM_TYPES = new Set(['Q11424','Q24869','Q24862','Q29168811','Q202866','Q506240']);
const cache = new Map();
const $ = id => document.getElementById(id);
const normalize = v => String(v??'').normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
function validUrl(value) {
  try {const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null;}catch{return null}
}
function addText(parent,tag,text,className) {
  const el=document.createElement(tag);el.textContent=text;
  if(className)el.className=className;
  parent.append(el);return el;
}
function addLink(parent,label,url) {
  const href=validUrl(url);if(!href)return;
  const a=addText(parent,'a',label,'movie-link');
  a.href=href;a.target='_blank';a.rel='noopener noreferrer';
}
async function json(url,timeout=6500) {
  const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),timeout);
  try {const res=await fetch(url,{signal:ctrl.signal,credentials:'omit',headers:{Accept:'application/json'}});if(!res.ok)throw new Error('HTTP '+res.status);return await res.json()}
  finally{clearTimeout(timer)}
}
function api(params) {
  return API+'?'+new URLSearchParams({format:'json',origin:'*',...params});
}
function filmDescription(text) {
  const s=String(text??'');
  return /\b(?:films?|movies?|documentary|telefilm)\b|চলচ্চিত্র|সিনেমা/i.test(s)&&
    !/\b(?:film|movie)\s+(?:director|actor|producer|character|company|studio|festival|series|franchise|award|song|soundtrack|critic|industry|theater|theatre|school|magazine|genre)\b|\b(?:list of|disambiguation|category|character in|actor in|soundtrack|novel|video game|filmography|production company|distribution company|film studio|film production|film distributor|media company)\b/i.test(s);
}
function matchTitle(entry,query) {
  const terms=normalize(query).split(' ').filter(Boolean);if(!terms.length)return false;
  return [entry.title,...(Array.isArray(entry.aliases)?entry.aliases:[])].some(v=>{const s=normalize(v);return terms.every(t=>s.includes(t))});
}
async function searchMetadata(query) {
  const language=/[\u0980-\u09ff]/u.test(query)?'bn':'en';
  const data=await json(api({action:'wbsearchentities',search:query,language,uselang:language,type:'item',limit:'20'}));
  if(data.error||!Array.isArray(data.search))throw new Error('Invalid search response');
  const found=data.search.filter(x=>/^Q\d+$/.test(x.id)&&typeof x.label==='string');
  if(!found.length)return [];
  // Request detail data only for likely titles. Descriptions and instance types
  // distinguish films from people, books, games, or movie franchises.
  const likely=found.filter(x=>filmDescription(x.description)||matchTitle({title:x.label,aliases:x.aliases},query)).slice(0,12);
  if(!likely.length)return [];
  const info=await json(api({action:'wbgetentities',ids:likely.map(x=>x.id).join('|'),props:'labels|descriptions|claims',languages:'en|bn',languagefallback:'1'}));
  if(info.error||!info.entities)throw new Error('Invalid film details');
  const out=[];
  for(const item of likely) {
    const e=info.entities[item.id];if(!e||e.missing!==undefined)continue;
    const claims=e.claims||{};
    const type=(claims.P31||[]).map(x=>x.mainsnak?.datavalue?.value?.id);
    const desc=e.descriptions?.[language]?.value||e.descriptions?.en?.value||item.description||'';
    if(!type.some(x=>FILM_TYPES.has(x))&&!filmDescription(desc))continue;
    const date=(claims.P577||[]).map(x=>x.mainsnak?.datavalue?.value?.time).filter(x=>typeof x==='string').map(x=>x.match(/^\+(\d{4})-/)?.[1]).filter(Boolean).sort()[0];
    const year=date||desc.match(/\b(?:18|19|20)\d{2}\b/)?.[0]||'';
    out.push({id:item.id,title:e.labels?.[language]?.value||e.labels?.en?.value||item.label,year,description:desc,url:'https://www.wikidata.org/wiki/'+item.id});
  }
  return out;
}
async function approvedMatches(query) {
  const data=await json(new URL('../movies/approved-catalog.json',import.meta.url).href,4000);
  if(data.version!==1||!Array.isArray(data.movies)||!Array.isArray(data.sources))throw new Error('Invalid approved movie catalog');
  const sources=new Map(data.sources.filter(s=>typeof s.id==='string'&&typeof s.name==='string'&&validUrl(s.origin)).map(s=>[s.id,s]));
  const movies=data.movies.filter(m=>{
    if(!m||typeof m.title!=='string'||!sources.has(m.sourceId)||!matchTitle(m,query))return false;
    const url=validUrl(m.detailUrl);if(!url)return false;
    const source=validUrl(sources.get(m.sourceId).origin);
    return new URL(url).origin===new URL(source).origin;
  }).slice(0,20).map(m=>({...m,sourceName:sources.get(m.sourceId).name}));
  return {movies,sourceCount:sources.size};
}
function render(data) {
  const results=$('movieResults'),status=$('movieStatus');
  results.replaceChildren();$('movieAttribution').hidden=!data.metadata.length;
  const count=data.approved.movies.length+data.metadata.length;
  status.textContent=count?count+' title results found.':(data.metaError?'Movie information unavailable. Please retry.':'No matching movie titles found. Try another spelling.');
  const availability=document.createElement('section');availability.className='movie-section';
  addText(availability,'h3','Verified FTP availability','movie-section-title');
  if(data.approvedError)addText(availability,'p','Approved FTP catalog could not be loaded.');
  else if(!data.approved.sourceCount)addText(availability,'p','No approved FTP movie catalog is connected yet. Server availability cannot be confirmed.');
  else if(!data.approved.movies.length)addText(availability,'p','No matches in the connected FTP catalog. This does not mean the movie is unavailable elsewhere.');
  for(const m of data.approved.movies){
    const card=document.createElement('article');card.className='movie-result';
    addText(card,'h4',m.title+(m.year?' ('+m.year+')':''));
    addText(card,'p',m.sourceName+' · Verified catalog match','movie-provider');
    addLink(card,'Open movie page ↗',m.detailUrl);availability.append(card);
  }
  results.append(availability);
  const metadata=document.createElement('section');metadata.className='movie-section';
  addText(metadata,'h3','Movie information','movie-section-title');
  if(data.metaError)addText(metadata,'p','Movie information service did not respond. Please try again.');
  else if(!data.metadata.length)addText(metadata,'p','No matching movie titles found.');
  for(const m of data.metadata){
    const card=document.createElement('article');card.className='movie-result';
    addText(card,'h4',m.title+(m.year?' ('+m.year+')':''));
    if(m.description)addText(card,'p',m.description);
    addText(card,'p','FTP availability not verified','movie-provider');
    addLink(card,'Movie details ↗',m.url);metadata.append(card);
  }
  results.append(metadata);
}
export async function searchMovies(raw) {
  const query=raw.trim().slice(0,100),key=normalize(query);
  if(key.length<2){$('movieStatus').textContent='Enter at least two characters to search.';return}
  const cached=cache.get(key);
  if(cached&&Date.now()-cached.time<300000){render(cached.data);return}
  const [approved,meta]=await Promise.allSettled([approvedMatches(query),searchMetadata(query)]);
  const data={approved:approved.status==='fulfilled'?approved.value:{movies:[],sourceCount:0},approvedError:approved.status==='rejected',metadata:meta.status==='fulfilled'?meta.value:[],metaError:meta.status==='rejected'};
  if(!data.metaError&&!data.approvedError){cache.set(key,{time:Date.now(),data});if(cache.size>25)cache.delete(cache.keys().next().value)}
  render(data);
}
