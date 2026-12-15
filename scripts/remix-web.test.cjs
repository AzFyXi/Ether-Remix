// Run with node --test scripts/remix-web.test.cjs. No browser, accounts or network.
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const script=fs.readFileSync(require.resolve('../internal/webclient/remix-fr.js'),'utf8');
const id='a'.repeat(32);
class Element {
  children=[]; isConnected=true; disabled=false; dataset={}; style={};
  constructor(tag){this.tag=tag;}
  insertBefore(child,next){
    this.children=this.children.filter(c=>c!==child);
    this.children.splice(this.children.indexOf(next),0,child);
  }
  setAttribute(k,v){this[k]=v;}
  append(...args){this.children.push(...args);}
  add(option){this.append(option);}
  focus(){}
  replaceChildren(...args){this.children=args;}
  get childElementCount(){return this.children.length;}
}
function setup(){
  const calls=[],origin='https://test.invalid';
  const location={origin,pathname:'/vela/title/'+id,href:origin+'/vela/title/'+id};
  const document={currentScript:{src:origin+'/vela/remix-fr.js',dataset:{}},readyState:'loading',addEventListener(){},createElement:t=>new Element(t)};
  const window={fetch:async(url,options)=>{
    calls.push({url,options});
    return {ok:true,json:async()=>({state:'pending'})};
  }};
  const scope={window,document,URL,AbortSignal,requestAnimationFrame:()=>{},Headers,location,crypto:require('node:crypto').webcrypto,IntersectionObserver:class{},Option:class{}};
  vm.runInNewContext(script.replace('  function boot(){','  window.api={selectArt,settleArt,posterURL,slideURLs,nextBanner,bannerURL,bannerWidth,libraryCount,session:s=>{visit=s},countTarget,countText,trailerID,document,detail:data=>{current=data},renderRelated,bindVisit,canWarm,previewURL,requestClient,requestActions,fr,pageName};function boot(){'),scope);
  return {...window.api,calls,location};
}

test('Library badges use exact totals for the full selected scope, including zero',()=>{
  const {countTarget,countText}=setup();
  const target=s=>countTarget(new URL('https://test.invalid/vela/library/'+s))?.endpoint;
  assert.equal(target('1?view=library&sort=year'),'/vela/v0/remix-count/1');
  assert.equal(target('2?view=nas'),'/vela/v0/remix-count/2?tab=nas');
  assert.equal(target('5102'),'/vela/v0/remix-count/5102');
  for(const s of ['1?view=recommended','1?view=liked','1/other','1?view=saved'])assert.equal(target(s),undefined);
  assert.equal(countText(0),'0');
  assert.equal(countText(12345),'12\u202f345');
  for(const n of [null,undefined,-1,1.3,'100'])assert.equal(countText(n),'');
});

test('Tab total ignores stale profile responses and reuses the visible total',async()=>{
  const {libraryCount,session,document,location,calls}=setup();
  const tab={dataset:{},getAttribute:()=> 'Bibliothèque',setAttribute(){},removeAttribute(){}};
  document.querySelector=()=>tab;
  document.querySelectorAll=()=>tab.dataset.remixTotal?[tab]:[];
  location.href=location.origin+'/vela/library/1?view=library';
  const active={n:1,counts:new Map(),headers:new Headers()};
  session(active);
  libraryCount();
  libraryCount();
  assert.equal(calls.length,1);
  assert.equal(calls[0].options.mode,'same-origin');
  active.counts.set(calls[0].url,{until:Date.now()+10000,text:'456'});
  libraryCount();
  assert.equal(tab.dataset.remixTotal,'456');
  location.href=location.origin+'/vela/title/'+id+'?library=1';
  libraryCount();
  assert.equal(tab.dataset.remixTotal,'456');
  location.href=location.origin+'/vela/library/1?view=library';
  libraryCount();
  assert.equal(tab.dataset.remixTotal,'456');
  assert.equal(calls.length,1);
  session(null);
  libraryCount();
  assert.equal(tab.dataset.remixTotal,undefined);
});

test('A pending count follows its grid under a title sheet but never another session',()=>{
  const {libraryCount,session,document,location,calls}=setup();
  const tab={dataset:{},getAttribute:()=> 'Sur le NAS',setAttribute(){},removeAttribute(){}};
  document.querySelector=()=>tab;
  document.querySelectorAll=()=>tab.dataset.remixTotal?[tab]:[];
  location.href=location.origin+'/vela/library/2?view=nas';
  const active={n:1,counts:new Map(),headers:new Headers()};
  session(active);
  libraryCount();
  assert.equal(tab.dataset.remixTotal,'…');
  location.href=location.origin+'/vela/title/'+id+'?library=2';
  active.counts.set(calls[0].url,{until:Date.now()+10000,text:'196'});
  libraryCount();
  assert.equal(tab.dataset.remixTotal,'196');
  session({n:2,counts:new Map(),headers:new Headers()});
  libraryCount();
  assert.equal(tab.dataset.remixTotal,undefined);
  assert.equal(calls.length,1);
});

test('Request stays on the authenticated Vela origin and drops unrelated headers',async()=>{
  const {requestClient,calls,location}=setup();
  const client=requestClient(id,[null,{headers:{Authorization:'Bearer fake','X-Vela-Device-Id':'test','X-Other':'drop'}}]);
  await client();
  await client({season:2,uhd:false});
  assert.equal(calls.length,2);
  assert.equal(calls[0].url,'/vela/v0/titles/'+id+'/remix-request');
  assert.equal(calls[0].options.mode,'same-origin');
  assert.equal(calls[0].options.headers.get('x-other'),null);
  assert.equal(calls[0].options.headers.get('x-vela-device-id'),'test');
  assert.equal(calls[0].options.redirect,'error');
  const data=JSON.parse(calls[1].options.body);
  assert.equal(data.season,2);
  assert.equal(data.confirm,true);
  assert.ok(data.idempotencyKey);
  assert.equal(data.mediaId,undefined);
  location.pathname='/vela/';
  await assert.rejects(client());
  assert.equal(calls.length,2);
});

test('No write in preview or for an existing season. A double click submits once.',async()=>{
  for(const enabled of [false,true]){
    const {requestActions}=setup();
    const row=new Element('div');
    let posts=0;
    requestActions(row,{series:true,call:async c=>{
      if(c){posts++;return {state:'pending'};}
      return {enabled,choices:[{season:1,state:'available'},{season:2,state:'open'}]};
    }});
    const group=row.children[0];
    await group.children[0].onclick();
    const [select,confirm]=group.children;
    assert.equal(select.selectedIndex,1);
    select.selectedIndex=0;
    select.onchange();
    await confirm.onclick();
    assert.equal(posts,0);
    select.selectedIndex=1;
    select.onchange();
    await Promise.all([confirm.onclick(),confirm.onclick()]);
    assert.equal(posts,Number(enabled));
    if(enabled) assert.equal(group.children[1].textContent,'En attente de validation');
  }
});

test('Hero sizing accounts for cover crop and density without upscaling or wasting mobile data',()=>{
  const {bannerWidth}=setup();
  assert.equal(bannerWidth(1405,1018,1,1600,900,2160),2560);
  assert.equal(bannerWidth(1920,994,1,1920,1080,2160),2560);
  assert.equal(bannerWidth(2560,1200,1,2560,1440,2160),3840);
  assert.equal(bannerWidth(3840,1987,1,3840,2160,2160),0);
  assert.equal(bannerWidth(1405,1018,2,1600,900,1080),1920);
  assert.equal(bannerWidth(390,640,1,960,540,2160),1280);
  assert.equal(bannerWidth(390,640,3,960,540,2160),1920);
  for(const c of [{saveData:true},{effectiveType:'3g'},{effectiveType:'2g'}])
    assert.equal(bannerWidth(1920,994,2,1920,1080,2160,c),0);
  assert.equal(bannerWidth(1920,1080,2,480,720,2160),0);
});
test('Hero reuses the same private image grant, varying only its width',()=>{
  const {bannerURL}=setup();
  const url='/vela/v0/images/sample?h=2160&w=1600';
  const hd=s=>bannerURL(s,1405,1018,1,1600,900);
  assert.equal(hd(url),'https://test.invalid/vela/v0/images/sample?h=2160&w=2560');
  for(const s of ['https://other.invalid'+url,'/other'+url,url+'&blur=1',url+'&w=20',url.replace('2160','900'),url.replace('1600','2560')])
    assert.equal(hd(s),undefined);
});

test('Save data and slow connections keep native lazy loading',()=>{
  const {canWarm}=setup();
  assert.equal(canWarm({effectiveType:'4g'}),true);
  assert.equal(canWarm({effectiveType:'3g'}),false);
  assert.equal(canWarm({saveData:true}),false);
});

test('Bootstrap revalidation needs no JSON clone and only binds one visit per login',()=>{
  const {bindVisit,calls}=setup();
  const h=new Headers({'X-Vela-Device-Id':'test'});
  bindVisit(h);
  assert.equal(calls.length,0);
  h.set('Authorization','Bearer fixture');
  bindVisit(h);bindVisit(h);
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'/vela/v0/remix-visit');
  assert.equal(calls[0].options.mode,'same-origin');
  assert.equal(calls[0].options.cache,'no-store');
});

test('Client trailers only accept a provider ID, never an arbitrary embed URL',()=>{
  const {trailerID}=setup();
  const trailer={kind:'trailer',clientPlayback:{provider:'youtube',videoId:'a_bc-de9876',embedUrl:'https://test.invalid/'}};
  assert.equal(trailerID([null,trailer]),'a_bc-de9876');
  assert.equal(trailerID([{...trailer,kind:'featurette'}]),'');
  trailer.clientPlayback.videoId='../../video';
  assert.equal(trailerID([trailer]),'');
  assert.equal(trailerID(null),'');
});

test('Only same-origin trailer grants may play',()=>{
  const {previewURL}=setup(),g={purpose:'preview',sessionId:'s',url:'/sessions/media/ok'};
  assert.equal(previewURL(g),'https://test.invalid/sessions/media/ok');
  assert.equal(previewURL({...g,purpose:'main'}),'');
  assert.equal(previewURL({...g,url:'//other.invalid/sessions/media/x'}),'');
  assert.equal(previewURL({...g,url:'/sessions/media/../x'}),'');
});

test('Private title suffix and empty lists respect the active view',()=>{
  const {pageName,fr,location}=setup();
  assert.equal(pageName('Films – Ether','Jellyfin'),'Films – Jellyfin');
  assert.equal(pageName('Vela','Jellyfin'),'Jellyfin');
  assert.equal(pageName('Ether – Vela','Jellyfin'),'Ether – Jellyfin');
  assert.equal(pageName('Ether',''),'Ether');
  assert.equal(pageName('Vela – Cinéma','Jellyfin'),'Vela – Cinéma');
  const help='Try another genre or clear a filter.';
  assert.match(fr(help),/filtre/);
  location.href+='?view=saved';
  assert.match(fr(help),/marque-page/);
  location.href=location.href.replace('saved','liked');
  assert.match(fr(help),/cœur/);
});

test('A late playback toolbar gets one technical probe, cancelled by navigation',()=>{
  const {document,detail,renderRelated,calls,location}=setup();
  let ready=false,strip=null;
  const content={querySelector:s=>s==='.remix-tech'?strip:ready?{parentElement:bar}:null};
  const bar={classList:{add:name=>assert.equal(name,'remix-detail-bar')},parentElement:content,before:x=>{strip=x},querySelector:()=>({parentElement:bar})};
  const heading={textContent:'Film',closest:()=>({firstElementChild:content})};
  document.querySelector=s=>s==='section h1'?heading:null;
  const movie={kind:'movie',local:true,id,items:[],title:'Film'};
  detail(movie);
  renderRelated();
  assert.equal(calls.length,0);
  ready=true;
  renderRelated();
  renderRelated();
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,'/vela/v0/titles/'+id+'/remix-tech');
  strip=null;ready=false;
  detail(movie);
  renderRelated();
  location.pathname='/vela/';
  renderRelated();
  location.pathname='/vela/title/'+id;ready=true;
  renderRelated();
  assert.equal(calls.length,1);
});

test('Posters use the larger bucket only on large cards or dense displays',()=>{
  const {posterURL}=setup(),src='/vela/v0/images/abc?h=750&w=214&vb=7test';
  assert.equal(posterURL(src,112,3),undefined);
  assert.equal(posterURL(src,150,1),undefined);
  for(const [w,dpr] of [[150,3],[203,1]]){
    assert.equal(posterURL(src,w,dpr),'https://test.invalid/vela/v0/images/abc?h=1170&w=780&vb=7test');
    assert.equal(posterURL(src,w,dpr,{saveData:true}),undefined);
    assert.equal(posterURL('https://other.invalid'+src,w,dpr),undefined);
    assert.equal(posterURL(src.split('&vb')[0],w,dpr),undefined);
  }
});
test('Backdrops select one candidate before load, fail once and preserve native sources',()=>{
  const {selectArt,settleArt,bannerURL}=setup(),src='https://test.invalid/vela/v0/images/a?h=2160&w=960';
  const img={src,classList:new Set(),removeAttribute(k){delete this[k]}};
  img.classList.remove=img.classList.delete;
  const url=bannerURL(src,390,734,1,16,9);
  assert.match(url,/w=1600$/);
  selectArt(img,url,true);
  assert.equal(img.srcset,url+' 1x');
  assert.equal(img.classList.size,1);
  img.currentSrc=src;settleArt(img,false);
  assert.equal(img.classList.size,1);
  img.currentSrc=url;settleArt(img,false);
  assert.equal(img.classList.size,0);
  settleArt(img,true);selectArt(img,url,true);
  assert.equal(img.srcset,undefined);
  assert.equal(img.src,src);
  const own={src,srcset:'native 1x'};
  selectArt(own,url,true);
  assert.equal(own.srcset,'native 1x');
});
test('Look ahead by one slide only, retaining the signed path and source bound',()=>{
  const {slideURLs,nextBanner}=setup(),hero=url=>({title:{artwork:[{kind:'backdrop',sizes:[{url}]}]}});
  const a='https://test.invalid/vela/v0/images/a?h=2160&w=3840',b=a.replace('a?h=2160','b?h=1080');
  const slides=slideURLs([hero(a),hero(b)]);
  assert.equal(nextBanner(slides,a,1405,1018,1),b.replace('3840','1920'));
  assert.equal(nextBanner(slides,b,1405,1018,1),a.replace('3840','2560'));
  assert.equal(nextBanner(slides,b,1405,1018,1,{effectiveType:'3g'}),undefined);
  assert.equal(nextBanner(slideURLs([hero(a),hero(b.replace('test.','external.'))]),a,1405,1018,1),undefined);
  assert.equal(nextBanner(slides,b.replace('b?','x?'),1405,1018,1),undefined);
});

test('French sign-in keeps the selected server name and address',()=>{
  const {fr,pageName}=setup();
  assert.equal(fr('Sign in to Ether, Ether server · test.invalid'),'Connexion à Ether, Serveur Ether · test.invalid');
  assert.equal(fr('Cinéma · Signed out'),'Cinéma · Déconnecté');
  assert.equal(fr('Use a code'),'Utiliser un code');
  assert.equal(pageName('Sign in – Vela','Jellyfin'),'Connexion – Jellyfin');
});

test('The request button follows Play in its toolbar',()=>{
  const {requestActions}=setup();
  const bar=new Element('div'),play=new Element('a'),heart=new Element('button');
  bar.append(play,heart);
  play.parentElement=bar;
  play.nextSibling=heart;
  requestActions(bar,{after:play,series:false});
  assert.equal(bar.children.length,3);
  assert.equal(bar.children[1].children[0].textContent,'Demander le film');
  assert.equal(bar.children[2],heart);
});

test('Missing integration stays hidden and the French labels remain active',()=>{
  const {requestActions,fr}=setup(),row=new Element('div');
  requestActions(row,null);
  assert.equal(row.children.length,0);
  assert.equal(fr('Most popular'),'Les plus populaires');
  assert.equal(fr('Release year'),'Année de sortie');
});
test('YouTube · 15 sessions indépendantes, tri, filtre et purge',async()=>{
  for(let n=0;n<15;n++){
    const calls=[],scope={window:{fetch:async(url,opt)=>{
      calls.push({url,opt});
      return {ok:true,json:async()=>({items:[]})};
    }},document:{currentScript:{src:'https://test.invalid/vela/remix-fr.js',dataset:{}},readyState:'loading',addEventListener(){}},
      URL,URLSearchParams,AbortSignal,clearTimeout,clearInterval,IntersectionObserver:class{}};
    vm.runInNewContext(script.replace('  function boot(){','  window.api={ytSeconds,ytLatest,ytGet,ytClear,attach:x=>yt=x};function boot(){'),scope);
    const api=scope.window.api;
    assert.equal(api.ytSeconds('PT1H2M3S'),3723);
    const item=(id,date)=>({id,snippet:{publishedAt:date}});
    const a=item('a'.repeat(11),'2025-01-01'),b=item('b'.repeat(11),'2026-01-01');
    assert.deepEqual(Array.from(api.ytLatest([a,b,a,item('bad','2026-01-01')]),v=>v.id),[b.id,a.id]);
    const state={stop:new AbortController(),token:'test-'+n,calls:0,row:{remove(){}},cache:new Map([['q',1]])};
    api.attach(state);
    await api.ytGet(state,'subscriptions',{mine:true});
    assert.equal(calls[0].opt.headers.Authorization,'Bearer test-'+n);
    assert.equal(calls[0].url,'https://www.googleapis.com/youtube/v3/subscriptions?mine=true');
    state.calls=350;
    await assert.rejects(api.ytGet(state,'videos',{}),/budget/);
    api.ytClear();
    assert.equal(state.token,'');assert.equal(state.cache.size,0);assert.ok(state.stop.signal.aborted);
    await assert.rejects(api.ytGet(state,'videos',{}),/session/);
    assert.equal(calls.length,1);
  }
});
test('YouTube waits for the Vela scroll shelves, then follows Ma liste only once',()=>{
  const main=new Element('main'),nav=new Element('nav'),headings=[];
  main.querySelectorAll=()=>headings;
  const document={currentScript:{src:'https://test.invalid/vela/remix-fr.js',dataset:{theme:'aurora'}},
    readyState:'loading',addEventListener(){},createElement:t=>Object.assign(new Element(t),{contains:()=>false}),
    querySelector:q=>q==='main'?main:nav};
  const scope={document,window:{},URL,AbortController,location:new URL('https://test.invalid/vela/'),IntersectionObserver:class{}};
  vm.runInNewContext(script.replace('  function boot(){','  visit={};window.mount=ytMount;function boot(){'),scope);
  scope.window.mount();assert.equal(main.children.length,0);
  let count=0;
  const shelf={parentElement:{},after(row){this.nextElementSibling=row;count++}};
  main.contains=x=>x===shelf;
  headings.push({textContent:'Ma liste',closest:()=>null,parentElement:{parentElement:shelf}});
  scope.window.mount();scope.window.mount();
  assert.equal(count,1);assert.equal(shelf.nextElementSibling.className,'remix-yt');
  assert.equal(main.children.length,0);
});
test('Library count ignores the previously mounted hidden library',()=>{
  const {libraryCount,session,document,location}=setup();
  const make=()=>({dataset:{},getAttribute:()=> 'Bibliothèque',setAttribute(){},removeAttribute(){}});
  const hidden=make(),visible=make();
  document.querySelector=q=>q.includes(':not([aria-hidden="true"] *)')?visible:hidden;
  document.querySelectorAll=()=>[hidden,visible];
  location.href=location.origin+'/vela/library/2?view=library';
  session({n:1,counts:new Map(),headers:new Headers()});
  libraryCount();
  assert.equal(visible.dataset.remixTotal,'…');
  assert.equal(hidden.dataset.remixTotal,undefined);
});

test('Animation counters keep the NAS and TMDB views separate',()=>{
  const {countTarget}=setup();
  for(const view of ['animfilms','animseries']){
    const u=new URL('https://test.invalid/vela/library/5102?view='+view);
    assert.equal(countTarget(u).endpoint,'/vela/v0/remix-count/5102?tab='+view);
  }
});
