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
  vm.runInNewContext(script.replace('  function boot(){','  window.api={trailerID,document,detail:data=>{current=data},renderRelated,bindVisit,canWarm,previewURL,requestClient,requestActions,fr,pageName};function boot(){'),scope);
  return {...window.api,calls,location};
}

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
  const bar={parentElement:content,before:x=>{strip=x},querySelector:()=>({parentElement:bar})};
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
