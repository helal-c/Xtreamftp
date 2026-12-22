(() => {
  'use strict';
  const groups = [
    {key:'tv', label:'Live TV'}, {key:'ftp',label:'FTP & Movies'},
    {key:'bdix',label:'BDIX TV'}, {key:'apps',label:'Apps & Downloads'}
  ];
  const catalog = window.KSB_CATEGORIES || [];
  const nodes = [1,0,2,3].flatMap(i => (catalog[i]?.links || []).map(item=>({...item,category:groups[i].key,typeLabel:groups[i].label})));
  nodes.push({id:'speedtest',name:'XtremeX Speed Test',url:'http://172.19.178.178/speedtest/index.html',category:'tools',typeLabel:'Network tools'});
  const $ = id => document.getElementById(id);
  const escaped = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const initials = name => {const words = name.match(/[\p{L}\p{N}]+/gu)||[];return (words.length>1?words.slice(0,3).map(w=>w[0]).join(''):name.slice(0,3)).toUpperCase()};
  function safeUrl(value){
    if(typeof value!=='string') return '#';
    if(/^https?:\/\//i.test(value)){try{const u=new URL(value);if(!u.username&&!u.password)return u.href;}catch{}}
    if(/^[a-z0-9][a-z0-9._/() -]*$/i.test(value)&&!value.includes('..')&&!value.startsWith('//'))return value;
    return '#';
  }
  function protocol(url){
    if(/^http:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(url))return 'BDIX IP';
    if(/^https:\/\//i.test(url))return 'HTTPS';
    return /^http:\/\//i.test(url)?'HTTP':'APK';
  }
  function host(url){try{return new URL(url).host}catch{return url.split('/').pop()}}
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('xtremex.v7.'+key))??fallback}catch{return fallback}};
  const write=(key,value)=>{try{localStorage.setItem('xtremex.v7.'+key,JSON.stringify(value))}catch{}};
  let favorites=new Set(read('saved',[]).map(String)), activity=read('activity',{}), view='all', layout=read('layout','poster');
  let category='all', query='', limit=12, matches=[], toastTimer, searchTimer;
  const health=n=>window.XtremeLineHealth?.getStatus(n.id)||{state:'unknown'};
  const activityFor=n=>activity[String(n.id)]||{count:0,last:0};
  function theme(value){
    document.documentElement.dataset.theme=value;
    $('themeToggle').setAttribute('aria-pressed',String(value==='dark'));
    $('themeToggle').setAttribute('aria-label',value==='dark'?'Switch to light theme':'Switch to dark theme');
    $('themeToggle').innerHTML=value==='dark'?'☀ <span>Light</span>':'☾ <span>Dark</span>';
    document.querySelector('meta[name=theme-color]').content=value==='dark'?'#101d2b':'#edf4fb';
    write('theme',value);
  }
  theme(read('theme','light')==='dark'?'dark':'light');
  $('themeToggle').addEventListener('click',()=>theme(document.documentElement.dataset.theme==='dark'?'light':'dark'));
  function applyLayout(){
    $('cardsGrid').classList.toggle('compact',layout==='compact');
    $('layoutToggle').setAttribute('aria-pressed',String(layout==='compact'));
    $('layoutToggle').textContent=layout==='compact'?'▧ Posters':'☷ Compact';
  }
  applyLayout();
  $('layoutToggle').addEventListener('click',()=>{layout=layout==='compact'?'poster':'compact';write('layout',layout);applyLayout();paint()});
  const titles={all:'All services',ftp:'FTP & Movies',tv:'Live TV',bdix:'BDIX TV',apps:'Apps & Downloads',tools:'Network tools'};
  const grid=$('cardsGrid');
  // Stable poster assignments keep the same artwork across searches and page reloads.
  // Artwork is category-themed, not a claim about the specific content on a server.
  const posterCounts={ftp:18,tv:9,bdix:9,apps:9,tools:9};
  const posterGroups={ftp:'movie',tv:'tv',bdix:'tv',apps:'tech',tools:'tech'};
  const posterOffsets={ftp:0,tv:0,bdix:4,apps:0,tools:5};
  const posterIndex=new Map(), groupPositions={};
  for(const node of nodes){
    const i=groupPositions[node.category]||0;
    posterIndex.set(String(node.id),(i+posterOffsets[node.category])%posterCounts[node.category]+1);
    groupPositions[node.category]=i+1;
  }
  function posterFor(n){
    return 'assets/posters/v6/'+posterGroups[n.category]+'-'+String(posterIndex.get(String(n.id))).padStart(2,'0')+'.webp';
  }
  function card(n,index){
    const name=escaped(n.name), url=escaped(safeUrl(n.direct_url||n.url)), official=n.official_url?escaped(safeUrl(n.official_url)):'';
    const protocolLabel=protocol(n.url);
    const poster=posterFor(n);
    return '<article class="server-card" data-health-id="'+escaped(n.id)+'" data-url="'+escaped(n.url)+'" data-group="'+n.category+'">'+
      (layout==='compact'?'':'<img class="card-poster" alt="" src="'+poster+'" width="480" height="320" loading="'+(index===0?'eager':'lazy')+'" decoding="async">')+
      '<div class="card-top"><span class="card-type">'+escaped(n.typeLabel)+'</span><span class="card-protocol">'+protocolLabel+'</span><button class="card-save" type="button" data-save="'+escaped(n.id)+'" aria-pressed="'+favorites.has(String(n.id))+'" aria-label="Save '+name+'">'+(favorites.has(String(n.id))?'★':'☆')+'</button>'+((n.category==='tv'||n.category==='bdix')?'<button class="card-preview" type="button" data-preview="'+escaped(n.id)+'" aria-label="Preview '+name+'">▶</button>':'')+'</div>'+
      '<div class="card-details"><h3>'+name+'</h3><span class="host" title="'+url+'">'+escaped(host(n.url))+'</span>'+
      (n.badge?'<p class="entry-badge">'+escaped(n.badge)+'</p>':'')+(official?'<a class="official" href="'+official+'" target="_blank" rel="noopener noreferrer">Official website ↗</a>':'')+'</div>'+
      '<div class="card-bottom"><div class="line-health-card"><span data-health-state="unknown">Unverified</span><span data-health-latency>— ms</span><span data-health-uptime>— uptime</span></div>'+
      '<div class="card-actions"><a class="open-link" data-open="'+escaped(n.id)+'" href="'+url+'" target="_blank" rel="noopener noreferrer" aria-label="'+(n.category==='apps'?'Get ':'Open ')+name+'">'+(n.category==='apps'?'Get app':'Open server')+' <span aria-hidden="true">↗</span></a><button type="button" class="copy" data-copy="'+url+'" aria-label="Copy '+name+' link"><span class="copy-symbol" aria-hidden="true"></span></button></div></div></article>';
  }
  function summary(){
    $('favoriteCount').textContent=favorites.size?'('+favorites.size+')':'';
    $('resultsLabel').textContent='Showing '+Math.min(limit,matches.length)+' of '+matches.length+' services';
    $('loadMore').hidden=matches.length<=limit;
    $('noResults').hidden=matches.length!==0;
  }
  function paint(){
    matches=nodes.filter(n=>(category==='all'||n.category===category)&&(!query||[n.name,n.url,n.direct_url,n.official_url,n.typeLabel,n.badge,initials(n.name),protocol(n.url)].filter(Boolean).join(' ').toLowerCase().includes(query)));
    matches=matches.filter(n=>{
      const state=health(n).state, filter=$('statusFilter').value, clicked=activityFor(n);
      return (view==='all'||(view==='favorites'&&favorites.has(String(n.id)))||((view==='recent'||view==='popular')&&clicked.count>0))&&
        (filter==='all'||(filter==='online'?['online','responded'].includes(state):filter==='unknown'?['unknown','stale','checking'].includes(state):state===filter));
    });
    const sort=$('sortOrder').value;
    if(sort==='fastest')matches.sort((a,b)=>(Number.isFinite(health(a).latencyMs)?health(a).latencyMs:Infinity)-(Number.isFinite(health(b).latencyMs)?health(b).latencyMs:Infinity));
    else if(sort==='uptime')matches.sort((a,b)=>(health(b).uptime??-1)-(health(a).uptime??-1));
    else if(sort==='name')matches.sort((a,b)=>a.name.localeCompare(b.name));
    else if(view==='recent')matches.sort((a,b)=>activityFor(b).last-activityFor(a).last);
    else if(view==='popular')matches.sort((a,b)=>activityFor(b).count-activityFor(a).count);
    grid.innerHTML=matches.slice(0,limit).map(card).join('');
    summary();
    window.XtremeLineHealth?.paintCards();
  }
  function reset(){limit=12;paint()}
  function setCategory(value){
    category=value;$('sectionTitle').textContent=titles[category];
    $('tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cat===category)));
    reset();
  }
  $('tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-cat]');if(b)setCategory(b.dataset.cat)});
  $('searchInput').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{query=$('searchInput').value.toLowerCase().trim();$('clearSearchBtn').hidden=!query;reset()},80)});
  function setView(value){view=value;$('viewFilters').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===value)));reset()}
  $('viewFilters').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)setView(b.dataset.view)});
  $('statusFilter').addEventListener('change',reset);$('sortOrder').addEventListener('change',reset);
  window.addEventListener('xtreme-health-update',()=>{if($('statusFilter').value!=='all'||['fastest','uptime'].includes($('sortOrder').value))paint()});
  function clearSearch(){clearTimeout(searchTimer);$('searchInput').value='';$('clearSearchBtn').hidden=true;query='';reset();$('searchInput').focus()}
  $('clearSearchBtn').addEventListener('click',clearSearch);$('resetSearch').addEventListener('click',()=>{$('statusFilter').value='all';$('sortOrder').value='default';setView('all');setCategory('all');clearSearch()});
  $('loadMore').addEventListener('click',()=>{const old=limit;limit+=12;grid.insertAdjacentHTML('beforeend',matches.slice(old,limit).map(card).join(''));summary();window.XtremeLineHealth?.paintCards()});
  function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3000)}
  function recordOpen(id){
    const old=activity[id]||{count:0,last:0};activity[id]={count:old.count+1,last:Date.now()};write('activity',activity);
  }
  grid.addEventListener('auxclick',e=>{const a=e.target.closest('[data-open]');if(e.button===1&&a)recordOpen(a.dataset.open)});
  grid.addEventListener('click',async e=>{
    const opened=e.target.closest('[data-open]');if(opened){recordOpen(opened.dataset.open);return}
    const saved=e.target.closest('[data-save]');
    if(saved){const id=saved.dataset.save;if(favorites.has(id)){favorites.delete(id);toast('Removed from saved')}else{favorites.add(id);toast('Saved to favorites')}
      write('saved',Array.from(favorites));saved.setAttribute('aria-pressed',String(favorites.has(id)));saved.textContent=favorites.has(id)?'★':'☆';summary();if(view==='favorites')paint();return}
    const preview=e.target.closest('[data-preview]');if(preview){showPreview(nodes.find(n=>String(n.id)===preview.dataset.preview));return}
    const b=e.target.closest('button[data-copy]');if(!b)return;
    const url=new URL(b.dataset.copy,location.href).href;
    try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{
      const t=document.createElement('textarea');t.value=url;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();
      let ok=false;try{ok=document.execCommand('copy')}catch{} t.remove();if(ok)toast('Link copied');else window.prompt('Copy this address:',url)
    }
  });
  const dialog=$('supportDialog');$('supportButton').addEventListener('click',()=>dialog.showModal());$('closeSupport').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  $('movieSearch').addEventListener('click',()=>{$('movieDialog').showModal();$('movieQuery').focus()});
  $('movieForm').addEventListener('submit',e=>{
    e.preventDefault();const query=$('movieQuery').value.trim();if(!query)return;
    const results=$('movieResults');results.replaceChildren();
    const sources=nodes.filter(n=>n.category==='ftp');
    const supported=sources.filter(n=>typeof n.search_url==='string'&&n.search_url.includes('{query}')&&/^https?:\/\//i.test(n.search_url)&&safeUrl(n.search_url.replace('{query}',encodeURIComponent(query)))!=='#');
    const buildLink=(n,url,text)=>{const a=document.createElement('a');a.textContent=text+' · '+n.name;a.href=safeUrl(url);a.target='_blank';a.rel='noopener noreferrer';results.append(a)};
    const description=document.createElement('p');description.textContent=supported.length?supported.length+' configured search sources. Open results on each provider.':'No verified cross-server search endpoints are configured yet. Open a movie server to search its own catalog.';results.append(description);
    for(const n of supported)buildLink(n,n.search_url.replace('{query}',encodeURIComponent(query)),'Search');
    for(const n of sources.filter(n=>!supported.includes(n)))buildLink(n,n.direct_url||n.url,'Open catalog');
  });
  function showPreview(n){
    if(!n)return;
    $('mediaTitle').textContent=n.name;$('mediaDirect').href=safeUrl(n.direct_url||n.url);
    const player=$('mediaPlayer');player.hidden=true;
    const url=safeUrl(n.preview_url);
    if(url!=='#'&&(/^https:\/\//i.test(url)||!/^http:/i.test(url))&&/\.(mp4|webm)(?:\?|$)/i.test(url)){player.src=url;player.hidden=false;$('mediaHelp').textContent='Preview from the configured source. Playback depends on the provider.'}
    else{$('mediaHelp').textContent='This provider does not supply a configured embeddable stream. Open its original website to watch.'}
    $('mediaDialog').showModal();
  }
  $('mediaDialog').addEventListener('close',()=>{const player=$('mediaPlayer');player.pause();player.removeAttribute('src');player.load();player.hidden=true});
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
  let draft=null, editId=null;
  function initDraft(){draft=structuredClone(catalog)}
  function fillDraft(){
    const select=$('catalogEntry');select.replaceChildren();
    for(const c of draft)for(const n of c.links){const o=document.createElement('option');o.value=String(n.id);o.textContent=n.name+' · '+c.name;select.append(o)}
    if(editId!==null&&draft.some(c=>c.links.some(n=>String(n.id)===String(editId))))select.value=String(editId);
    if(select.options.length)loadDraft(select.value);else newDraft();
  }
  function loadDraft(id){
    const ci=draft.findIndex(c=>c.links.some(n=>String(n.id)===String(id)));if(ci<0)return;
    const n=draft[ci].links.find(n=>String(n.id)===String(id));editId=n.id;
    $('draftName').value=n.name;$('draftUrl').value=n.url;$('draftDirect').value=n.direct_url||'';$('draftOfficial').value=n.official_url||'';$('draftBadge').value=n.badge||'';$('draftCategory').value=String(ci);$('draftSearch').value=n.search_url||'';$('draftPreview').value=n.preview_url||'';
  }
  function newDraft(){editId=null;for(const id of ['draftName','draftUrl','draftDirect','draftOfficial','draftBadge','draftSearch','draftPreview'])$(id).value='';$('draftName').focus()}
  $('catalogEditor').addEventListener('click',()=>{if(!draft){initDraft();fillDraft()}$('catalogDialog').showModal()});
  $('catalogEntry').addEventListener('change',()=>loadDraft($('catalogEntry').value));
  $('newEntry').addEventListener('click',newDraft);
  $('catalogForm').addEventListener('submit',e=>{
    e.preventDefault();const name=$('draftName').value.trim(),url=$('draftUrl').value.trim(),direct=$('draftDirect').value.trim()||url,official=$('draftOfficial').value.trim(),badge=$('draftBadge').value.trim(),ci=Number($('draftCategory').value);
    if(!name||safeUrl(url)==='#'||safeUrl(direct)==='#'||(official&&(!/^https?:/i.test(official)||safeUrl(official)==='#'))){$('draftStatus').textContent='Enter valid HTTP(S) or local file URLs.';return}
    const search=$('draftSearch').value.trim(),preview=$('draftPreview').value.trim();
    if(search&&(!search.includes('{query}')||!/^https?:\/\//i.test(search)||safeUrl(search.replace('{query}','test'))==='#')){$('draftStatus').textContent='Enter a provider-supported HTTP(S) search URL with {query}.';return}
    if(preview&&(!/^https:\/\//i.test(preview)||safeUrl(preview)==='#'||!/\.(mp4|webm)(?:\?|$)/i.test(preview))){$('draftStatus').textContent='Preview must be an authorized HTTPS MP4 or WebM URL.';return}
    const original=draft.flatMap(c=>c.links).find(n=>n.id===editId);
    const n={...original,id:editId??Math.max(0,...draft.flatMap(c=>c.links.map(x=>Number(x.id)||0)))+1,name,url,direct_url:direct,icon:original?.icon||draft[ci].icon,badge,is_new:original?.is_new??true};
    if(official)n.official_url=official;else delete n.official_url;if(search)n.search_url=search;else delete n.search_url;if(preview)n.preview_url=preview;else delete n.preview_url;
    const oldCi=draft.findIndex(c=>c.links.some(x=>x.id===editId));
    if(oldCi===ci){const i=draft[ci].links.findIndex(x=>x.id===editId);draft[ci].links[i]=n}else{if(oldCi>=0)draft[oldCi].links=draft[oldCi].links.filter(x=>x.id!==editId);draft[ci].links.push(n)}
    editId=n.id;fillDraft();$('draftStatus').textContent='Draft saved. Live directory is unchanged.';
  });
  $('removeEntry').addEventListener('click',()=>{if(editId===null)return;for(const c of draft)c.links=c.links.filter(n=>n.id!==editId);editId=null;fillDraft();$('draftStatus').textContent='Removed from draft only.'});
  $('resetDraft').addEventListener('click',()=>{initDraft();editId=null;fillDraft();$('draftStatus').textContent='Draft reset to published catalog.'});
  $('exportCatalog').addEventListener('click',()=>{const data='// Single source of truth for portal categories and links.\nwindow.KSB_CATEGORIES = '+JSON.stringify(draft,null,2)+';\n';const url=URL.createObjectURL(new Blob([data],{type:'text/javascript'}));const link=document.createElement('a');link.href=url;link.download='catalog.js';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('draftStatus').textContent='Exported. Review and commit in GitHub to publish.'});
  Object.keys(titles).forEach(k=>{$('count-'+k).textContent=k==='all'?nodes.length:nodes.filter(n=>n.category===k).length});
  $('statTotalNodes').textContent=nodes.length;$('statActivePeers').textContent=nodes.filter(n=>n.category==='tv'||n.category==='bdix').length;
  setCategory('all');
  window.XtremeLineHealth?.init(nodes);
  let installPrompt;const install=$('installAppBtn');
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;install.hidden=false});
  install.addEventListener('click',async()=>{if(!installPrompt)return;try{await installPrompt.prompt()}finally{installPrompt=null;install.hidden=true}});
  window.addEventListener('appinstalled',()=>install.hidden=true);
  if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();

