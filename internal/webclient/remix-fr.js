// Optional server-side companion to the signed Vela web release.
// No bundle edits, user storage, credentials, or external dependencies.
(() => {
  'use strict';
  const base = new URL('.', document.currentScript.src).pathname;
  // The accent and private library label are deployment settings. Preserve
  // custom wordmarks set by the owner through Ether's native branding page.
  const label=document.currentScript.dataset.library?.trim();
  const colors=document.currentScript.dataset.theme==='aurora';
  let lastIssue=null;
  function capacityText(){
    if(lastIssue && lastIssue.page===location.pathname && Date.now()-lastIssue.at<120000) return lastIssue.text;
    return 'Le serveur a refusé la lecture. Vérifie les limites de flux et les sources disponibles.';
  }
  function playbackStatus(response){
    lastIssue=null;
    if(response.ok) return;
    const page=location.pathname;
    response.clone().json().then(data=>{
      if (page!==location.pathname) return;
      const code=data?.error?.code;
      let text='';
      if(code==='indexer_budget_exhausted') text='Le quota quotidien de recherche est épuisé.';
      if(code==='indexer_throttled') text='La recherche de sources est temporairement suspendue.';
      if(code==='playback_capacity'||code==='stream_limit') text='La limite de lectures ou de conversions simultanées est atteinte.';
      if(code==='source_unavailable') text='Aucune source lisible pour ce titre.';
      if(code==='source_capacity') text='La source vidéo est temporairement saturée.';
      if(!text) return;
      const delay=Number(response.headers.get('Retry-After')||data?.error?.retry?.afterSeconds);
      if(delay>0 && delay<=86400) text+=' Réessaie vers '+new Date(Date.now()+delay*1000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})+'.';
      lastIssue={at:Date.now(),page,text};
      document.querySelectorAll('[data-remix-capacity]').forEach(n=>{
        if(n.childNodes.length===1 && n.firstChild.nodeType===3 && n.textContent!==text) n.firstChild.nodeValue=text;
      });
    }).catch(()=>{});
  }
  function brand(){
    if(!colors && !label) return;
    const link=document.querySelector('a[aria-label="Vela home"],a[data-remix-home]');
    const box=link?.parentElement;
    if(!box || link.hasAttribute('data-remix-home')) return;
    if(box.querySelector('img[src*="/branding/"]')) return;
    box.classList.add('remix-home');
    link.dataset.remixHome='1';
    link.setAttribute('aria-label',(label||'Vela')+' · Accueil');
    const mark=document.createElement('span');
    mark.className='remix-sign';
    mark.setAttribute('aria-hidden','true');
    const glyph=document.createElement('i');
    mark.append(glyph,document.createTextNode(label||'Vela'));
    if(label && label!=='Vela') {
      const by=document.createElement('small');by.textContent='Vela';mark.append(by);
    }
    box.insertBefore(mark,link);
  }
  const jellyStyle='\
  .remix-home>div[aria-hidden=true]{display:none!important}\
  .remix-sign{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;letter-spacing:-.7px;font:650 19px/1.1 system-ui;color:#f5fbff;position:relative;padding:4px 1px 5px}\
  .remix-sign small{font:650 8px/1 system-ui;color:#91cbff;letter-spacing:1px;text-transform:uppercase;align-self:flex-end;margin-bottom:2px}\
  .remix-sign i{width:26px;height:24px;display:inline-block;background:linear-gradient(120deg,#aa5cc3 10%,#40c4ff 85%);clip-path:polygon(0 5%,32% 5%,53% 54%,75% 5%,100% 5%,58% 98%,46% 98%)}\
  @media(max-width:1050px){.remix-sign small{display:none}.remix-sign{font-size:16px}}\
  @media(max-width:540px){.remix-sign{font-size:0;gap:0}}\
  div[style*="background-color: rgb(9, 11, 14)"]{background-color:#101827!important}\
  div[style*="background-color: rgb(21, 25, 30)"]{background-color:#1b273b!important}\
  div[style*="background-color: rgba(9, 11, 14,"]{background-color:rgba(13,21,35,.90)!important}\
  div[style*="background-color: rgb(220, 185, 152)"],div[style*="background-color: rgb(241, 194, 125)"],div[style*="background-color: rgb(242, 195, 126)"]{background:linear-gradient(115deg,#c785e0,#40c4ff)!important}\
  :is(div,span,h1,h2)[style^="color: rgb(220, 185, 152)"],:is(div,span)[style^="color: rgb(241, 194, 125)"]{color:#56caff!important}\
  [style*="border-color: rgb(220, 185, 152)"]{border-color:#40c4ff!important}\
  div[style*="background-color: rgb(245, 241, 233)"]:has(>a[aria-label^="Lire "],>a[aria-label="Lecture"],>a[aria-label^="Reprendre"]){background:linear-gradient(115deg,#c785e0,#40c4ff)!important;box-shadow:0 0 0 2px #101827,0 0 0 3px #40c4ff!important}\
  .remix-related{color:#f5f8ff}.remix-track a:is(:hover,:focus-visible) img{outline-color:#40c4ff}';
  const labels = new Map(Object.entries({
    'Skip to content':'Aller au contenu', Home:'Accueil', Calendar:'Calendrier',
    Search:'Rechercher', 'Search this library':'Rechercher dans cette bibliothèque',
    'Search movies, shows, and more':'Rechercher un film, une série…',
    'Search for anything':'Rechercher un titre…', 'Search everything':'Rechercher partout',
    'Search for titles, people, and more':'Rechercher des titres, des personnes…',
    'Search this collection':'Rechercher dans cette collection', 'Clear search':'Effacer la recherche',
    'Recent searches':'Recherches récentes', 'Clear recent searches':'Effacer les recherches récentes',
    'Search results':'Résultats de la recherche', 'No results':'Aucun résultat', 'No results found':'Aucun résultat',
    'No matches':'Aucun résultat', 'No titles found':'Aucun titre trouvé', 'Try again':'Réessayer',
    'Show more':'Afficher la suite', 'Load more':'Charger la suite', 'See all':'Tout voir', 'Show all':'Tout afficher',
    More:'Plus', 'More ›':'Lire la suite ›', 'Less ‹':'Réduire ‹', Moreless:'Réduire', 'Show less':'Réduire',
    'Watch now':'Regarder', 'Watch trailer':'Bande-annonce', Trailer:'Bande-annonce',
    Sort:'Tri', 'Sort by':'Trier par', Filters:'Filtres', Filter:'Filtrer', 'Clear filters':'Effacer les filtres',
    'Reset filters':'Réinitialiser les filtres', 'Clear all':'Tout effacer', 'Reset all':'Tout réinitialiser',
    'Recommended order':'Ordre recommandé', Title:'Titre', Titles:'Titres', 'Recently added':'Ajouts récents',
    'Release date':'Date de sortie', 'Date added':'Date d’ajout', Released:'Sortie', 'Recently watched':'Vus récemment',
    Year:'Année', Years:'Années', Rating:'Note', 'Running time':'Durée', Duration:'Durée', 'All years':'Toutes les années',
    Popularity:'Popularité', 'Last watched':'Dernière lecture', Order:'Ordre', Ascending:'Croissant', Descending:'Décroissant',
    Watched:'Déjà vu', Unwatched:'Non vu', Played:'Lu', Unplayed:'Non lu', Favourites:'Favoris', Favorites:'Favoris',
    'In progress':'En cours', 'Not watched':'Non vu', 'Watch status':'Statut de lecture', 'Any genre':'Tous les genres',
    'Any year':'Toutes les années', 'All genres':'Tous les genres', Any:'Tous', All:'Tous', 'All titles':'Tous les titres',
    'Clear':'Effacer', Apply:'Appliquer', Reset:'Réinitialiser', Done:'Terminé', Cancel:'Annuler', Save:'Enregistrer',
    Close:'Fermer', Back:'Retour', Next:'Suivant', Previous:'Précédent', 'Go back':'Retour', Loading:'Chargement',
    'Loading…':'Chargement…', 'Loading...':'Chargement…', Library:'Bibliothèque', 'My library':'Ma bibliothèque',
    Movies:'Films', Shows:'Séries', 'TV shows':'Séries', 'TV Shows':'Séries', 'TV Show':'Série', Series:'Série',
    People:'Personnes', 'Cast & crew':'Distribution et équipe', Featuring:'Distribution', Cast:'Distribution',
    'Behind the story':'Équipe du film', Crew:'Équipe technique', 'More like this':'Dans le même genre',
    'More information':'En savoir plus', 'About':'À propos', Details:'Détails', 'Extras':'Bonus',
    Seasons:'Saisons', Episodes:'Épisodes', Season:'Saison', Play:'Lecture', Resume:'Reprendre', Continue:'Continuer',
    'Continue watching':'Reprendre la lecture', 'Up next':'À suivre', 'Next episode':'Épisode suivant',
    'Start over':'Recommencer', 'Now playing':'Lecture en cours', 'Playback info':'Infos de lecture',
    'Close player':'Fermer le lecteur', 'Playback position':'Position de lecture', 'Playback settings':'Réglages de lecture',
    'Playback speed':'Vitesse de lecture', Subtitles:'Sous-titres', Video:'Vidéo', Quality:'Qualité', Original:'Original',
    Auto:'Auto', Default:'Par défaut', Off:'Désactivé', On:'Activé', None:'Aucun', 'Full screen':'Plein écran',
    'Exit full screen':'Quitter le plein écran', 'No subtitles':'Aucun sous-titre', English:'Anglais', French:'Français',
    'Mark as watched':'Marquer comme vu', 'Mark as unwatched':'Marquer comme non vu',
    'Add to favourites':'Ajouter aux favoris', 'Remove from favourites':'Retirer des favoris',
    'Add to watchlist':'Ajouter à ma liste', 'Remove from watchlist':'Retirer de ma liste', Watchlist:'Ma liste',
    'Add to playlist…':'Ajouter à une liste…', 'My list':'Ma liste', Playlists:'Listes de lecture',
    'Sign in':'Connexion', 'Sign out':'Déconnexion', 'Switch profile':'Changer de profil', Profiles:'Profils',
    'Switch user':'Changer d’utilisateur', Preferences:'Préférences', Settings:'Paramètres', Account:'Compte',
    Appearance:'Apparence', Language:'Langue', Playback:'Lecture', Downloads:'Téléchargements', History:'Historique',
    'Playback could not be started':'Impossible de démarrer la lecture',
    'Playback could not be started.':'Impossible de démarrer la lecture.',
    
    'No playable sources found.':'Aucune source lisible trouvée.', 'Try again later.':'Réessaie plus tard.',
    'YYYY':'AAAA', 'Search by title':'Rechercher par titre', 'Search your library':'Rechercher dans la bibliothèque',
    'Relevance':'Pertinence', 'All libraries':'Toutes les bibliothèques', 'Search by name':'Rechercher par nom',
    'Clear search text':'Effacer la recherche', 'Choose library':'Choisir la bibliothèque', 'Library filter':'Filtrer par bibliothèque',
    "Playback couldn't be started.":"Impossible de démarrer la lecture.", 'Search by title or person':'Rechercher un titre ou une personne',
    'Connection':'Connexion', 'Buffer':'Mémoire tampon', 'Delivery':'Mode de lecture', 'Transcode':'Transcodage', 'Direct play':'Lecture directe',
    'System':'Système','Dropped frames':'Images perdues', 'Resolution':'Résolution','Output':'Sortie', 'Bitrate':'Débit',
    'Close playback info':'Fermer les infos de lecture', 'Watch later':'À voir plus tard', 'No results.':'Aucun résultat.',
    'More options':'Plus d’options', 'Mark watched':'Marquer comme vu', 'Enable subtitles':'Activer les sous-titres',
    'Release year':'Année de sortie','Most popular':'Les plus populaires', 'Sort order':'Ordre de tri', 'Release Date':'Date de sortie'
  }));
  function fr(s) {
    if (/^All streams are in use on this server/i.test(s)) return capacityText();
    if (/^Results for /.test(s)) return 'Résultats pour '+s.slice(12);
    if (/^Searching for /.test(s)) return 'Recherche de '+s.slice(14);
    if (/^\d+ results? for /.test(s)) return s.replace(/ result(s?) for /,' résultat$1 pour ');
    if (labels.has(s)) return labels.get(s);
    if (/^Playback could not be started\b/i.test(s)) return 'Impossible de démarrer la lecture.';
    if (/^Search this library[.‥…]*$/i.test(s)) return 'Rechercher dans cette bibliothèque';
    if (/^Search (for |movies|shows|titles|across |your )/i.test(s)) return 'Rechercher un titre, une personne…';
    if (/^Sort: /.test(s)) return 'Tri · '+s.slice(6).split(', ').map(fr).join(', ');
    let m = s.match(/^(.*?)\s*([↓↑])$/);
    if (m && labels.has(m[1])) return labels.get(m[1])+' '+m[2];
    m = s.match(/^([\d\s.,]+)\s+(titles?|episodes?|seasons?|results?|movies?|shows?)(?:\s*·\s*(.+))?$/i);
    if (m) {
      const n = m[1].trim().replace(/,(?=\d{3})/g,' ');
      const kind = {title:'titre',episode:'épisode',season:'saison',result:'résultat',movie:'film',show:'série'}[m[2].toLowerCase().replace(/s$/,'')];
      return n+' '+kind+(n==='1'?'':'s')+(m[3]?' · '+fr(m[3]):'');
    }
    if (/^See all /.test(s)) return 'Tout voir · '+s.slice(8);
    if (/^Open /.test(s)) return 'Ouvrir '+s.slice(5);
    if (/^Play S\d/.test(s)) return 'Lire '+s.slice(5);
    if (/^Resume S\d/.test(s)) return 'Reprendre '+s.slice(7);
    if (/^Season \d/.test(s)) return 'Saison '+s.slice(7);
    if (/^\d{4}\s*·\s*\d+ episodes?$/.test(s)) return s.replace('episode','épisode');
    if (/\((Director|Producer|Screenplay|Composer|Writer|Novel|Cinematographer)\)/.test(s)) {
      const roles={Director:'Réalisation',Producer:'Production',Screenplay:'Scénario',Composer:'Musique',Writer:'Écriture',Novel:'Roman',Cinematographer:'Photographie'};
      return s.replace(/\((Director|Producer|Screenplay|Composer|Writer|Novel|Cinematographer)\)/g,(_,r)=>'('+roles[r]+')');
    }
    return s;
  }

  // Never translate title cards, descriptions, form values or the name of a person.
  function translateText(node) {
    const raw = node.nodeValue, s=raw.trim(), el=node.parentElement;
    if (!el || !s || s.length>1100 || el.closest('script,style,textarea,[contenteditable=true],.remix-related,h1[aria-label]')) return;
    if (s.length>95 && !s.includes('(Director)') && !s.includes('(Producer)')) return;
    if (el.parentElement?.querySelector(':scope > a[href*="/title/"],:scope > a[href*="/person/"]') && !/^Play S/.test(s)) return;
    if(/^All streams are in use on this server/i.test(s)) el.dataset.remixCapacity='1';
    const value=fr(s);
    if (value!==s) node.nodeValue=raw.replace(s,()=>value);
  }
  function attrs(el) {
    for (const attr of ['aria-label','placeholder','title']) {
      const raw=el.getAttribute(attr);
      if (!raw || raw.length>220) continue;
      const value=fr(raw);
      if (value!==raw) el.setAttribute(attr,value);
    }
  }
  function translate(root) {
    if(root.nodeType===3) return translateText(root);
    if(root.nodeType!==1 || root.closest('.remix-related,script,style')) return;
    attrs(root);
    root.querySelectorAll('[aria-label],[placeholder],[title]').forEach(attrs);
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) translateText(walker.currentNode);
  }

  // Keep the native accessible button as a manual fallback. One request per
  // scroll extent, including when Vela reuses its virtualised footer.
  let observed, lastExtent='', pending=false;
  const nearEnd = new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting && entry.target===observed) loadIfNear();
  },{rootMargin:'0px 0px 620px 0px'});
  function loadIfNear() {
    const b=observed;
    if (!b?.isConnected || !location.pathname.startsWith(base+'library/') || b.disabled ||
        b.getAttribute('aria-disabled')==='true' || document.querySelector('[role=dialog]')) return;
    const rect=b.getBoundingClientRect();
    if (!rect.height || rect.top>innerHeight+620 || rect.bottom<0 || rect.right<0) return;
    let box=b.parentElement;
    while(box && !(box.scrollHeight>box.clientHeight+30 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box=box.parentElement;
    const signature=location.href+'|'+(box||document.documentElement).scrollHeight;
    if (signature===lastExtent) return;
    lastExtent=signature;
    b.click();
  }
  function update() {
    pending=false;
    const b = location.pathname.startsWith(base+'library/') ? document.querySelector('button[aria-label="Afficher la suite"],button[aria-label="Show more"]') : null;
    if (b!==observed) {
      nearEnd.disconnect();
      observed=b;
      if (b) nearEnd.observe(b);
    }
    if (b) loadIfNear();
    brand();
    renderRelated();
  }
  function schedule() {
    if (!pending) {pending=true; requestAnimationFrame(update);}
  }

  // Only inspect the optional suggestions in successful, same-origin detail
  // responses. No request modification. Never retain a list across profiles.
  let current=null;
  const titleID=()=>location.pathname.startsWith(base+'title/') ? location.pathname.slice((base+'title/').length).split('/')[0] : '';
  const send=window.fetch;
  window.fetch=function(...args) {
    const result=send.apply(this,args);
    result.then(response=>{
      if(!response.url) return;
      const u=new URL(response.url);
      if(u.origin===location.origin && u.pathname===base+'v0/playback') return playbackStatus(response);
      if(!response.ok || u.origin!==location.origin || u.pathname!==base+'v0/titles/'+titleID() || !titleID()) return;
      const id=titleID();
      return response.clone().json().then(data=>{
        if(titleID()!==id || data.title?.id!==id || !Array.isArray(data.remixRelated)) return;
        current={id,items:data.remixRelated};
        schedule();
      });
    }).catch(()=>{});
    return result;
  };
  function renderRelated(){
    const id=titleID();
    if(current && current.id!==id) current=null;
    const existing=document.querySelector('.remix-related');
    if(existing && existing.dataset.for!==id) existing.remove();
    if(!current || existing || !current.items.length) return;
    const content=document.querySelector('section h1')?.closest('section')?.firstElementChild;
    if(!content) return;
    const row=document.createElement('div');
    row.className='remix-related';
    row.dataset.for=id;
    row.setAttribute('role','region');
    row.setAttribute('aria-label','Dans le même genre');
    const heading=document.createElement('h2');
    heading.textContent='Dans le même genre';
    const track=document.createElement('div');
    track.className='remix-track';
    const library=new URL(location.href).searchParams.get('library');
    for (const item of current.items.slice(0,12)) {
      if(!/^[a-f0-9]{32}$/i.test(item.id) || !item.poster?.startsWith(base+'v0/images/')) continue;
      const a=document.createElement('a'),img=document.createElement('img'),label=document.createElement('span');
      a.href=base+'title/'+item.id+(/^\d+$/.test(library)?'?library='+library:'');
      img.alt='';
      img.loading='lazy';
      img.decoding='async';
      img.src=item.poster;
      label.textContent=item.name;
      a.append(img,label);
      if(item.year) {const year=document.createElement('small');year.textContent=String(item.year);a.append(year);}
      track.append(a);
    }
    if(!track.childElementCount) return;
    row.append(heading,track);
    content.append(row);
    current=null;
  }
  function boot(){
    document.documentElement.lang='fr';
    const style=document.createElement('style');
    style.textContent='.remix-related{padding:0 6%;min-width:0;color:inherit}.remix-related h2{font:600 clamp(21px,2.1vw,30px)/1.2 system-ui;margin:0 0 16px}.remix-track{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x proximity;padding:4px 2px 12px;scrollbar-width:thin}.remix-track a{flex:0 0 clamp(118px,14vw,176px);scroll-snap-align:start;min-width:0;text-decoration:none;color:inherit;font:500 14px/1.35 system-ui}.remix-track img{display:block;width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:12px;background:#222;margin-bottom:8px}.remix-track a:is(:hover,:focus-visible) img{outline:2px solid currentColor}.remix-track span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.remix-track small{opacity:.68}';
    if(colors || label) style.textContent+=jellyStyle;
    document.head.append(style);
    translate(document.body);
    new MutationObserver(records=>{
      for(const m of records){
        if(m.type==='attributes') attrs(m.target);
        else if(m.type==='characterData') translateText(m.target);
        else for(const n of m.addedNodes) if(n.isConnected) translate(n);
      }
      schedule();
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','placeholder','title']});
    document.addEventListener('scroll',()=>{if(observed) schedule();},{capture:true,passive:true});
    schedule();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot,{once:true}); else boot();
})();
