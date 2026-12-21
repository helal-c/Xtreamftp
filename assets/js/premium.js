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
  let category='all', query='', limit=24, matches=[], toastTimer, searchTimer;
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
  function card(n){
    const name=escaped(n.name), url=escaped(safeUrl(n.direct_url||n.url)), official=n.official_url?escaped(safeUrl(n.official_url)):'';
    const protocolLabel=protocol(n.url);
    const poster=posterFor(n);
    return '<article class="server-card" data-health-id="'+escaped(n.id)+'" data-url="'+escaped(n.url)+'" data-group="'+n.category+'">'+
      '<img class="card-poster" alt="" src="'+poster+'" width="480" height="320" loading="lazy" decoding="async">'+
      '<div class="card-top"><span class="card-type">'+escaped(n.typeLabel)+'</span><span class="card-protocol">'+protocolLabel+'</span></div>'+
      '<div class="card-details"><h3>'+name+'</h3><span class="host" title="'+url+'">'+escaped(host(n.url))+'</span>'+
      (n.badge?'<p class="entry-badge">'+escaped(n.badge)+'</p>':'')+(official?'<a class="official" href="'+official+'" target="_blank" rel="noopener noreferrer">Official website ↗</a>':'')+'</div>'+
      '<div class="card-bottom"><div class="line-health-card"><span data-health-state="unknown">Unverified</span><span data-health-latency>— ms</span><span data-health-uptime>— uptime</span></div>'+
      '<div class="card-actions"><a class="open-link" href="'+url+'" target="_blank" rel="noopener noreferrer" aria-label="'+(n.category==='apps'?'Get ':'Open ')+name+'">'+(n.category==='apps'?'Get app':'Open server')+' <span aria-hidden="true">↗</span></a><button type="button" class="copy" data-copy="'+url+'" aria-label="Copy '+name+' link"><span class="copy-symbol" aria-hidden="true"></span></button></div></div></article>';
  }
  function summary(){
    $('resultsLabel').textContent='Showing '+Math.min(limit,matches.length)+' of '+matches.length+' services';
    $('loadMore').hidden=matches.length<=limit;
    $('noResults').hidden=matches.length!==0;
  }
  function paint(){
    matches=nodes.filter(n=>(category==='all'||n.category===category)&&(!query||[n.name,n.url,n.direct_url,n.official_url,n.typeLabel,n.badge,initials(n.name),protocol(n.url)].filter(Boolean).join(' ').toLowerCase().includes(query)));
    grid.innerHTML=matches.slice(0,limit).map(card).join('');
    summary();
    window.XtremeLineHealth?.paintCards();
  }
  function reset(){limit=24;paint()}
  function setCategory(value){
    category=value;$('sectionTitle').textContent=titles[category];
    $('tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cat===category)));
    reset();
  }
  $('tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-cat]');if(b)setCategory(b.dataset.cat)});
  $('searchInput').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{query=$('searchInput').value.toLowerCase().trim();$('clearSearchBtn').hidden=!query;reset()},80)});
  function clearSearch(){clearTimeout(searchTimer);$('searchInput').value='';$('clearSearchBtn').hidden=true;query='';reset();$('searchInput').focus()}
  $('clearSearchBtn').addEventListener('click',clearSearch);$('resetSearch').addEventListener('click',clearSearch);
  $('loadMore').addEventListener('click',()=>{const old=limit;limit+=24;grid.insertAdjacentHTML('beforeend',matches.slice(old,limit).map(card).join(''));summary();window.XtremeLineHealth?.paintCards()});
  function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3000)}
  grid.addEventListener('click',async e=>{
    const b=e.target.closest('button[data-copy]');if(!b)return;
    const url=new URL(b.dataset.copy,location.href).href;
    try{await navigator.clipboard.writeText(url);toast('Link copied')}catch{
      const t=document.createElement('textarea');t.value=url;t.style.position='fixed';t.style.opacity='0';document.body.append(t);t.select();
      let ok=false;try{ok=document.execCommand('copy')}catch{} t.remove();if(ok)toast('Link copied');else window.prompt('Copy this address:',url)
    }
  });
  const dialog=$('supportDialog');$('supportButton').addEventListener('click',()=>dialog.showModal());$('closeSupport').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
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
