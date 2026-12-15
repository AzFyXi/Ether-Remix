// Optional server-side companion to the signed Vela web release.
// Optional Google login is loaded only on explicit request. Never persist OAuth tokens.
(() => {
  'use strict';
  const base = new URL('.', document.currentScript.src).pathname;
  // The accent and private library label are deployment settings. Preserve
  // custom wordmarks set by the owner through Ether's native branding page.
  const label=document.currentScript.dataset.library?.trim();
  const colors=document.currentScript.dataset.theme==='aurora';
  const youtubeClient=document.currentScript.dataset.youtubeClient||'';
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
    box.insertBefore(mark,link);
  }
  // Keep the native links, focus order and overflow menu. Limit this styling
  // to the desktop row beside our wordmark, not Vela's hidden measuring row.
  const desktopNav = `
    @media (min-width: 1000px) {
      nav .remix-home + div:has(> div > div > a[href$="/calendar"]) {
        justify-content: center !important;
      }
      nav .remix-home + div > div:first-child:has(> div > a[href$="/calendar"]) {
        background: rgba(13, 21, 35, .78);
        border-radius: 999px;
        box-shadow: inset 0 0 0 1px rgba(181, 211, 255, .18), 0 4px 18px rgba(0, 0, 0, .14);
        backdrop-filter: blur(14px);
      }
      nav .remix-home + div > div:first-child:has(> div > a[href$="/calendar"]) > div:is(:hover, :focus-within) {
        background: rgba(104, 186, 255, .14);
        border-radius: 999px;
      }
    }
  `;
  const jellyStyle='\
  .remix-home>div[aria-hidden=true]{display:none!important}\
  .remix-sign{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;letter-spacing:-.7px;font:650 19px/1.1 system-ui;color:#f5fbff;position:relative;padding:4px 1px 5px}\
  .remix-sign i{flex-shrink:0}\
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
    'Library views':'Vues de la bibliothèque', 'More info':'Plus d’infos', 'Profile and appearance':'Profil et apparence',
    'Next titles':'Titres suivants', 'Previous titles':'Titres précédents', 'Next featured title':'Sélection suivante',
    'Previous featured title':'Sélection précédente', 'Pause slideshow':'Suspendre le diaporama', 'Resume slideshow':'Relancer le diaporama',
    'Trending now':'Tendances du moment', 'Picked for you':'Pour vous', 'Popular now':'Populaires en ce moment',
    'TRENDING NOW':'TENDANCES DU MOMENT', 'PICKED FOR YOU':'POUR VOUS', 'New releases':'Nouveautés',
    'Trailer previews':'Aperçus des bandes-annonces', "Who's watching?":"Qui regarde ?", 'Manage libraries':'Gérer les bibliothèques',
    'Add a server':'Ajouter un serveur', 'Servers':'Serveurs', 'Server':'Serveur', 'Manage profiles':'Gérer les profils',
    'Streaming quality':'Qualité vidéo', 'On Wi-Fi':'En Wi-Fi', 'On mobile data':'Sur réseau mobile',
    'From the next title':'À partir du prochain titre', 'Autoplay next episode':'Lire automatiquement l’épisode suivant',
    'Are you still watching?':'Toujours là ?', 'After 3 episodes':'Après 3 épisodes', 'After 5 episodes':'Après 5 épisodes',
    'Skip intro':'Passer le générique', 'Skip credits':'Passer le générique de fin', 'Skip recap':'Passer le résumé',
    'Skip preview':'Passer l’aperçu', 'Button':'Bouton', 'Automatic':'Automatique', 'Back step':'Durée du retour rapide',
    'Forward step':'Durée de l’avance rapide','Up Next countdown':'Compte à rebours avant la suite',
    'Show cast when paused':'Afficher la distribution en pause', 'Spoilers':'Divulgâchage',
    'Hide unwatched episode stills':'Masquer les images des épisodes non vus',
    'Hide unwatched episode summaries':'Masquer les résumés des épisodes non vus',
    'Hide unwatched episode names':'Masquer les titres des épisodes non vus',
    'Decade':'Décennie', 'Year range':'Période', 'From year':'Année de début', 'To year':'Année de fin',
    'Search Genre':'Rechercher un genre','Search Year':'Rechercher une année','Search Decade':'Rechercher une décennie',
    'Search Date added':'Rechercher une date d’ajout','Search Resolution':'Rechercher une résolution',
    'Search HDR':'Rechercher un format HDR', 'Search genres':'Rechercher un genre','Search years':'Rechercher une année',
    'Mark show watched':'Marquer la série comme vue', 'Mark show unwatched':'Marquer la série comme non vue',
    'Not interested':'Ça ne m’intéresse pas', 'Thumbs up':'J’aime','Thumbs down':'Je n’aime pas',
    'Mark movie watched':'Marquer le film comme vu','Mark movie unwatched':'Marquer le film comme non vu',
    'Mark episode watched':'Marquer l’épisode comme vu','Mark episode unwatched':'Marquer l’épisode comme non vu',
    'Now Playing':'Lecture en cours', 'Back 10 seconds':'Reculer de 10 secondes','Forward 10 seconds':'Avancer de 10 secondes',
    'Skip backward':'Reculer', 'Skip forward':'Avancer', 'Mute':'Couper le son','Unmute':'Rétablir le son',
    'Audio track':'Piste audio', 'Audio tracks':'Pistes audio', 'Audio and subtitles':'Audio et sous-titres',
    'English subtitles':'Sous-titres anglais','French subtitles':'Sous-titres français','Subtitles off':'Sous-titres désactivés',
    'Select season':'Choisir la saison','Previous episode':'Épisode précédent','Watch next':'Regarder la suite',
    'See more':'Voir plus', 'View all':'Tout voir', 'Related':'Titres similaires', 'Suggestions':'Suggestions',
    'New this week':'Nouveautés de la semaine', 'All movies':'Tous les films', 'All shows':'Toutes les séries',
    'Choose a server':'Choisir un serveur', 'Connect to a server':'Se connecter à un serveur', 'Server address':'Adresse du serveur',
    'Connect':'Connexion', 'Username':'Nom d’utilisateur','Password':'Mot de passe', 'Log in':'Connexion',
    'Remember me':'Se souvenir de moi','Forgot password?':'Mot de passe oublié ?', 'Choose a profile':'Choisir un profil',
    'Remove':'Retirer', 'Edit':'Modifier', 'Add':'Ajouter','Hide':'Masquer', 'Show':'Afficher', 'Select':'Sélectionner',
    'Save changes':'Enregistrer les modifications', 'Select all':'Tout sélectionner', 'Play all':'Tout lire', 'Shuffle':'Lecture aléatoire',
    'Previous month':'Mois précédent','Next month':'Mois suivant','Today':'Aujourd’hui','Yesterday':'Hier','Tomorrow':'Demain',
    'This week':'Cette semaine','This month':'Ce mois-ci','Upcoming':'À venir', 'New episodes':'Nouveaux épisodes',
    'Collections':'Collections', 'All seasons':'Toutes les saisons', 'Specials':'Épisodes spéciaux', 'Recently played':'Lectures récentes',
    'On this device':'Sur cet appareil', 'Back to home':'Retour à l’accueil', 'No items':'Aucun élément',
    'Skip to content':'Aller au contenu', Home:'Accueil', Calendar:'Calendrier',
    Search:'Rechercher', 'Search this library':'Rechercher un titre…',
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
    'Behind the story':'Équipe artistique et technique', Crew:'Équipe technique', 'More like this':'Dans le même genre',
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
    'Vela is loading':'Chargement de Jellyfin','Read full description':'Lire le résumé complet',
    'YOUR LIBRARY':'VOTRE BIBLIOTHÈQUE','New playlist name':'Nom de la liste de lecture','New playlist':'Nouvelle liste de lecture',
    'Manage playlist':'Gérer la liste de lecture','Open Favorites':'Ouvrir les favoris','Library toolbar':'Outils de la bibliothèque',
    'Speed':'Vitesse','Chapters':'Chapitres','Sleep timer':'Minuterie de veille','Picture in picture':'Image dans l’image','Fullscreen':'Plein écran',
    'Release year':'Année de sortie','Most popular':'Les plus populaires', 'Sort order':'Ordre de tri', 'Release Date':'Date de sortie'
  }));
  function pageName(title,name){
    if(!name) return title;
    return title.replace(/^Sign in(?= [–—-] )/,'Connexion').replace(/(^| [–—-] )(Ether|Vela)$/i,(_,separator)=>separator+name);
  }
  function fr(s) {
    if(s==='Pick up where you left off.') return 'Reprends là où tu en étais.';
    if(s==='Sign-in required') return 'Connexion requise';
    if(s.endsWith(' · Signed out')) return s.replace(/ · Signed out$/,' · Déconnecté');
    if(s==='Sign in to') return 'Connexion à';
    if(s==='Use a code') return 'Utiliser un code';
    if(s==='Use a different server') return 'Changer de serveur';
    if(s.startsWith('Sign in to ')) return s.replace(/^Sign in to /,'Connexion à ').replace(', Ether server ·',', Serveur Ether ·');
    if(s.startsWith('Ether server · ')) return s.replace(/^Ether server/,'Serveur Ether');
    if(s==='Featured titles') return 'À la une';
    if(s==='More destinations') return 'Autres rubriques';
    if(s==='Nothing matches these filters') return 'Aucun titre à afficher';
    if(s==='Try another genre or clear a filter.'){
      const view=new URL(location.href).searchParams.get('view');
      if(view==='liked') return 'Utilise le cœur sur une fiche pour retrouver tes favoris ici.';
      if(view==='saved') return 'Utilise le marque-page sur une fiche pour la retrouver ici.';
      return 'Essaie un autre genre ou retire un filtre.';
    }
    if (/^All streams are in use on this server/i.test(s)) return capacityText();
    if (/^Results for /.test(s)) return 'Résultats pour '+s.slice(12);
    if (/^Searching for /.test(s)) return 'Recherche de '+s.slice(14);
    if (/^\d+ results? for /.test(s)) return s.replace(/ result(s?) for /,' résultat$1 pour ');
    if (/^(Genre|Year|Decade|Year range|Resolution|Date added|HDR): /.test(s)) {
      const i=s.indexOf(': ');
      return fr(s.slice(0,i))+' · '+fr(s.slice(i+2));
    }
    if (/^· (Picked for you|Trending now)$/.test(s)) return '· '+fr(s.slice(2));
    if (/^Slide \d+ of \d+: /.test(s)) return s.replace(/^Slide (\d+) of (\d+): /,'Sélection $1 sur $2 · ').replace('Trending now','Tendances du moment').replace('Picked for you','Pour vous');
    if (/^Next episode: /.test(s)) return 'Épisode suivant · '+s.slice(14);
    if (/^Play episode /.test(s)) return 'Lire l’épisode '+s.slice(13);
    if (/^S\d+/i.test(s) && /\bepisodes?\b/.test(s)) return s.replace(/\bepisode/g,'épisode');
    if (labels.has(s)) return labels.get(s);
    if (/^Playback could not be started\b/i.test(s)) return 'Impossible de démarrer la lecture.';
    if (/^Search this library[.‥…]*$/i.test(s)) return 'Rechercher un titre…';
    if (/^Search (for |movies|shows|titles|across |your )/i.test(s)) return 'Rechercher un titre, une personne…';
    if (/^Sort: /.test(s)) return 'Tri · '+s.slice(6).split(', ').map(fr).join(', ');
    let m = s.match(/^(.*?)\s*([↓↑])$/);
    if (m && labels.has(m[1])) return labels.get(m[1])+' '+m[2];
    m = s.match(/^([\d\s.,]+)\s+(titles?|episodes?|seasons?|results?|movies?|shows?)(?:\s*·\s*(.+))?$/i);
    if (m) {
      const n = m[1].trim().replace(/,(?=\d{3})/g,' ');
      const kind = {title:'titre',episode:'épisode',season:'saison',result:'résultat',movie:'film',show:'série'}[m[2].toLowerCase().replace(/s$/,'')];
      return n+' '+kind+(n==='1'?'':'s')+(kind==='titre' && !location.search.includes('view=nas') && document.querySelector('button[aria-label="Afficher la suite"],button[aria-label="Show more"]')?(n==='1'?' chargé':' chargés'):'')+(m[3]?' · '+fr(m[3]):'');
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
    if (!el || !s || s.length>1100 || el.closest('script,style,textarea,[contenteditable=true],.remix-related')) return;
    if(el.closest('h1[aria-label]') && location.pathname!==base+'sign-in') return;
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
  function canWarm(connection){
    return !(connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType));
  }
  // Promote only already-rendered, same-origin art near the viewport. Never
  // synthesize image URLs or use a shared cache for private image grants.
  const warming=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      const img=entry.target;
      warming.unobserve(img);
      if(!img.isConnected || img.complete || document.hidden || !canWarm(navigator.connection)) continue;
      const rect=entry.boundingClientRect;
      const onScreen=rect.top<innerHeight && rect.left<innerWidth && rect.bottom>0 && rect.right>0;
      img.fetchPriority=onScreen && rect.top<innerHeight*.6?'high':onScreen?'auto':'low';
      if(img.loading==='lazy') img.loading='eager';
    }
  },{rootMargin:'160px 320px 260px 60px'});
  // Size the visible layer by the cropped area, not just viewport width.
  function bannerWidth(w,h,dpr,nw,nh,sourceHeight,connection){
    if(!canWarm(connection) || !(w>0 && h>0 && nw>nh && nh>0 && sourceHeight>nh))return 0;
    const ratio=nw/nh, mobile=w<760;
    const pixels=Math.max(w,h*ratio)*Math.max(1,Math.min(dpr||1,3));
    const goal=pixels*(mobile?1.12:1.28);
    const tier=[1280,1600,1920,2560,3840].find(x=>x>=goal)||3840;
    const width=Math.min(tier,mobile?1920:3840,Math.round(sourceHeight*ratio));
    return width>nw*1.08?width:0;
  }
  function bannerURL(src,w,h,dpr,nw,nh,connection){
    let u;
    try{u=new URL(src,location.href);}catch{return;}
    if(u.origin!==location.origin || u.username || u.password || !u.pathname.startsWith(base+'v0/images/') ||
       u.searchParams.get('blur')==='1' || u.searchParams.getAll('w').length!==1 || u.searchParams.getAll('h').length!==1)return;
    const width=bannerWidth(w,h,dpr,nw,nh,Number(u.searchParams.get('h')),connection);
    if(!width || width<=Number(u.searchParams.get('w')))return;
    u.searchParams.set('w',String(width));
    return u.href;
  }
  // Pick a single browser candidate before paint. Vela owns src, its
  // cross-fade and lazy loading. A failed candidate falls back to src once.
  const refined=new WeakMap();
  function posterURL(src,w,dpr,connection){
    if(!canWarm(connection) || !(w>=200 || w*Math.min(3,dpr||1)>=360))return;
    let u;
    try{u=new URL(src,location.href);}catch{return;}
    const q=u.searchParams;
    if(u.origin!==location.origin || u.username || u.password || !u.pathname.startsWith(base+'v0/images/') ||
       !q.has('vb') || q.has('blur') || q.getAll('w').length!==1 || q.getAll('h').length!==1 ||
       !(Number(q.get('w'))>=160 && Number(q.get('w'))<780 && Number(q.get('h'))>=720))return;
    q.set('w','780');q.set('h','1170');
    return u.href;
  }
  function selectArt(img,url,cover){
    const old=refined.get(img);
    if(!url || old?.failed || old?.url===url || (!old && img.srcset))return;
    if(old && Number(new URL(old.url).searchParams.get('w'))>=Number(new URL(url).searchParams.get('w')))return;
    refined.set(img,{src:img.src,url});
    if(cover){
      img.fetchPriority='high';
      // A cached native thumbnail can already be complete on insertion.
      if(!old && img.currentSrc!==url)img.classList.add('remix-pending');
    }
    img.srcset=url+' 1x';
    if(img.complete && img.naturalWidth && img.currentSrc===url)img.classList.remove('remix-pending');
  }
  function settleArt(img,failed){
    const state=refined.get(img);
    if(!state || state.failed || state.src!==img.src || img.srcset!==state.url+' 1x')return;
    if(!failed && img.currentSrc!==state.url)return;
    img.classList.remove('remix-pending');
    if(failed){
      state.failed=true;
      img.removeAttribute('srcset');
    }
  }
  function chooseArt(img){
    const prev=refined.get(img);
    if(prev && prev.src!==img.src){
      if(img.srcset===prev.url+' 1x')img.removeAttribute('srcset');
      img.classList.remove('remix-pending');
      refined.delete(img);
    }
    if(!img.src || img.style.filter || !canWarm(navigator.connection))return;
    if(img.src.includes('vb=')){
      selectArt(img,posterURL(img.src,img.clientWidth,window.devicePixelRatio,navigator.connection),false);
      return;
    }
    if(img.style.objectFit!=='cover' || img.style.position!=='absolute' ||
       img.clientWidth<innerWidth*.62 || img.clientHeight<280)return;
    const sheet=img.closest('section');
    const layers=img.parentElement?.parentElement;
    const hero=layers?.querySelector('img[style*="blur("]') && img.closest('main');
    if(!sheet && !hero)return;
    // Sheets nest their decorative texture several layers below section.
    // Scope it to the active backdrop, preserving the contrast gradients.
    const texture='[aria-hidden="true"][style*="opacity: 0.05"] img[src^="data:image/svg+xml"]';
    const grain=hero?layers.parentElement?.parentElement?.querySelector(':scope > '+texture):
      img.closest('[aria-hidden="true"]')?.parentElement?.parentElement?.querySelector(':scope > '+texture);
    if(grain && !grain.classList.contains('remix-grain'))grain.classList.add('remix-grain');
    selectArt(img,bannerURL(img.src,img.clientWidth,img.clientHeight,window.devicePixelRatio,16,9,navigator.connection),true);
    return hero;
  }
  // Keep only the next authorized backdrop warm within this login.
  function slideURLs(heroes){
    if(!Array.isArray(heroes))return [];
    return heroes.slice(0,12).map(item=>{
      const art=item?.title?.artwork?.find(a=>a.kind==='backdrop');
      const raw=art?.sizes?.find(s=>s.url)?.url;
      if(!raw)return;
      try{
        const u=new URL(raw,location.href);
        if(u.origin===location.origin && !u.username && !u.password && u.pathname.startsWith(base+'v0/images/') &&
           !u.searchParams.has('blur') && Number(u.searchParams.get('h'))>0 && Number(u.searchParams.get('w'))>0)return u;
      }catch{}
    });
  }
  function nextBanner(slides,src,w,h,dpr,connection){
    if(!canWarm(connection) || !(slides?.length>1))return;
    const index=slides.findIndex(u=>u && u.pathname===new URL(src).pathname);
    if(index<0)return;
    const next=slides[(index+1)%slides.length];
    if(!next || next.pathname===slides[index].pathname)return;
    const width=bannerWidth(w,h,dpr,16,9,Number(next.searchParams.get('h')),connection);
    if(!width)return;
    const url=new URL(next.href);
    url.searchParams.set('w',String(width));
    return url.href;
  }
  let bannerTask=null;
  function stopBanner(){
    if(!bannerTask)return;
    clearTimeout(bannerTask.timer);
    bannerTask.image?.removeAttribute('src');
    bannerTask=null;
  }
  function refineBanner(){
    if(document.hidden)return stopBanner();
    let img;
    const backdrop='img[style*="object-fit: cover"]:not([src*="vb="])';
    for(const node of document.querySelectorAll('main '+backdrop+', section '+backdrop)){
      if(chooseArt(node))img=node;
    }
    if(!img || !visit?.slides || ![base,base.slice(0,-1)].includes(location.pathname))return stopBanner();
    const box=img.getBoundingClientRect();
    if(box.bottom<=0 || box.top>=innerHeight)return stopBanner();
    const url=nextBanner(visit.slides,img.src,img.clientWidth,img.clientHeight,window.devicePixelRatio,navigator.connection);
    if(url && bannerTask?.url===url && bannerTask.session===visit)return;
    stopBanner();
    if(!url || !img.complete || !img.naturalWidth)return;
    const task=bannerTask={url,session:visit,src:img.src};
    task.timer=setTimeout(()=>{
      if(task!==bannerTask || visit!==task.session || !img.isConnected || img.src!==task.src ||
         document.hidden || !canWarm(navigator.connection) || img.getBoundingClientRect().bottom<=0)return stopBanner();
      const next=task.image=new Image();
      next.decoding='async';next.fetchPriority='low';next.src=url;
      next.decode().catch(()=>{});
    },450);
  }
  const observedArt=new WeakMap();
  function watchArt(root){
    if(!root || root.nodeType!==1)return;
    const see=img=>{
      chooseArt(img);
      if(!canWarm(navigator.connection))return;
      const path=img.getAttribute('src');
      if(!path || img.complete || observedArt.get(img)===path)return;
      let u;
      try{u=new URL(path,location.href);}catch{return;}
      if(u.origin!==location.origin || !u.pathname.startsWith(base+'v0/images/'))return;
      observedArt.set(img,path);img.decoding='async';warming.observe(img);
    };
    if(root.tagName==='IMG') see(root);
    else root.querySelectorAll('img[src]').forEach(see);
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
    decorateHero();
    refineBanner();
    mineButton();
    libraryCount();
    ytMount();
    renderRelated();
  }
  function schedule() {
    if (!pending) {pending=true; requestAnimationFrame(update);}
  }

  // Only inspect the optional suggestions in successful, same-origin detail
  // responses. No request modification. Never retain a list across profiles.
  let current=null,pendingTech=null,detailSerial=0;
  const titleID=()=>location.pathname.startsWith(base+'title/') ? location.pathname.slice((base+'title/').length).split('/')[0] : '';
  // Bind the banner to the current authenticated bootstrap only.
  let visit=null,visitNumber=0,previewBox=null;
  function localHeaders(args){
    const headers=new Headers(args[1]?.headers || args[0]?.headers);
    for(const key of [...headers.keys()]) if(key!=='authorization' && !key.startsWith('x-vela-')) headers.delete(key);
    headers.set('Content-Type','application/json');
    return headers;
  }
  function previewURL(grant){
    if(grant?.purpose!=='preview' || !grant.sessionId || typeof grant.url!=='string') return '';
    const url=new URL(grant.url,location.origin);
    return url.origin===location.origin && url.pathname.startsWith('/sessions/media/') ? url.href : '';
  }
  function trailerID(items){
    if(!Array.isArray(items))return '';
    for(const entry of items){
      const p=entry?.clientPlayback;
      if(entry?.kind==='trailer' && p?.provider==='youtube' && typeof p.videoId==='string' && /^[a-zA-Z0-9_-]{11}$/.test(p.videoId))return p.videoId;
    }
    return '';
  }
  function closePreview(){
    if(previewBox?.open) previewBox.close();
  }
  async function showTrailer(id,name,active){
    if((active!==visit && active.preview!==false) || previewBox || !active.heroes.has(id)) return;
    const modal=document.createElement('dialog'),close=document.createElement('button'),status=document.createElement('p'),heading=document.createElement('strong');
    previewBox=modal;
    modal.className='remix-trailer';
    heading.textContent=name;
    modal.setAttribute('aria-label','Bande-annonce · '+name);
    close.textContent='Fermer';close.onclick=closePreview;
    status.textContent='Préparation de la bande-annonce…';
    status.setAttribute('role','status');
    modal.append(heading,close,status);document.body.append(modal);
    const headers=active.headers,endpoint=base+'v0/titles/'+id+'/trailer-preview';
    const idem=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    const call=async(path,payload)=>{
      const options={headers,cache:'no-store',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(12000)};
      if(payload){options.method='POST';options.body=JSON.stringify({...payload,idempotencyKey:idem()});}
      const res=await send.call(window,path,options);
      if(!res.ok) throw Error('preview');
      return res.json();
    };
    // Resolve only the authenticated title's own trailers on explicit intent.
    // No third-party resource is loaded until the viewer confirms the provider.
    async function offerClientTrailer(){
      if(!active.clientTrailers || visit!==active)return false;
      for(let attempt=0;attempt<3;attempt++){
        if(!modal.open || visit!==active)return true;
        const data=await call(base+'v0/titles/'+id+'/extras');
        if(!modal.open || visit!==active)return true;
        const key=trailerID(data.items);
        if(key){
          status.textContent='La lecture connectera cet appareil à YouTube.';
          const play=document.createElement('button');
          play.className='remix-client-play';play.textContent='Lire avec YouTube';
          play.onclick=()=>{
            if(!modal.open || visit!==active || !play.isConnected)return;
            const frame=document.createElement('iframe');
            frame.title='Bande-annonce · '+name;frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
            frame.allowFullscreen=true;frame.referrerPolicy='strict-origin';
            frame.src='https://www.youtube-nocookie.com/embed/'+key+'?autoplay=1&rel=0&hl=fr&playsinline=1';
            const link=document.createElement('a');
            link.target='_blank';link.rel='noopener noreferrer';link.textContent='Ouvrir sur YouTube ↗';
            link.href='https://www.youtube.com/watch?v='+key;
            status.remove();play.replaceWith(frame,link);
          };
          modal.append(play);play.focus();
          return true;
        }
        if(!data.pending?.length || attempt===2)return false;
        await new Promise(resolve=>setTimeout(resolve,2000));
      }
      return false;
    }
    let grant,video;
    const stop=()=>{
      if(!grant?.sessionId) return;
      const {sessionId,sourceGeneration,seekGeneration}=grant;
      grant=null;
      if(/^[a-z0-9_-]+$/i.test(sessionId)) call(base+'v0/sessions/'+sessionId+'/commands',{kind:'stop',sourceGeneration,seekGeneration}).catch(()=>{});
    };
    modal.onclose=()=>{
      if(video){video.pause();video.removeAttribute('src');video.load();}
      stop();modal.remove();previewBox=null;
    };
    modal.showModal();
    const unavailable=()=>{
      status.textContent='Bande-annonce indisponible pour le moment.';
      if(!modal.open || modal.querySelector('a')) return;
      const more=document.createElement('a');
      more.href='https://www.youtube.com/results?search_query='+encodeURIComponent(name+' bande annonce officielle VF');
      more.target='_blank';more.rel='noopener noreferrer';more.textContent='Rechercher sur YouTube ↗';modal.append(more);
    };
    try{
      const client={device:{id:headers.get('x-vela-device-id'),platform:'web'},protocolVersions:[0],containers:['mp4'],videoCodecs:['h264'],audioCodecs:['aac'],maxHeight:1080};
      if(await offerClientTrailer().catch(()=>false))return;
      if(!modal.open || (active.clientTrailers && visit!==active))return;
      if(!active.preview || !client.device.id) return unavailable();
      let reply=await call(endpoint,{client});
      const deadline=Date.now()+22000;
      while(reply.state==='preparing' && Date.now()<deadline && modal.open){
        await new Promise(resolve=>setTimeout(resolve,Math.min(5,Math.max(1,Number(reply.retryAfterSeconds)||2))*1000));
        if(!modal.open || visit!==active) return;
        reply=await call(endpoint);
      }
      grant=reply.grant;
      if(!modal.open || visit!==active) return stop();
      const url=previewURL(grant);
      if(!url || reply.state!=='ready'){stop();return unavailable();}
      video=document.createElement('video');video.controls=true;video.playsInline=true;
      video.onended=closePreview;
      video.onerror=()=>{if(modal.open){video.remove();stop();unavailable();}};
      status.textContent='';modal.append(video);video.src=url;video.play().catch(()=>{});
    }catch{stop();unavailable();}
  }
  function decorateHero(){
    if(![base,base.slice(0,-1)].includes(location.pathname)){closePreview();return;}
    const h=document.querySelector('main h1'),box=h?.parentElement?.parentElement?.parentElement;
    const more=box?.querySelector('a[href*="/title/"]');
    if(!more) return;
    const id=new URL(more.href).pathname.split('/').pop();
    if(!/^[0-9a-f]{32}$/i.test(id)) return;
    const bar=more.parentElement.parentElement;
    const meta=visit?.heroes.get(id)||{name:h.textContent.trim().replace(/\s+/g,' ')};
    const tag=(visit?.n||0)+':'+id;
    if(visit && !visit.heroes.has(id)){
      if(visit.heroes.size>=12) visit.heroes.clear();
      visit.heroes.set(id,meta);
      refreshBanner(id,visit,meta);
    }
    const old=bar.querySelector('.remix-preview');
    if(old?.dataset.key===tag && old.dataset.logo===String(!!meta.logo)) return;
    old?.remove();
    const wrap=h.parentElement;
    wrap.querySelector('.remix-wordmark')?.remove();
    wrap.classList.remove('remix-has-logo');
    if(meta.logo && meta.logo.startsWith(base+'v0/images/')){
      const img=document.createElement('img');img.className='remix-wordmark';img.alt='';
      img.onload=()=>{if(img.isConnected && img.naturalWidth>=150) wrap.classList.add('remix-has-logo');};
      img.src=meta.logo;wrap.append(img);
    }
    const button=document.createElement('button');
    button.className='remix-preview';button.dataset.key=tag;button.textContent='▷  Bande-annonce';
    button.dataset.logo=String(!!meta.logo);
    button.onclick=()=>{
      if(visit?.heroes.has(id))showTrailer(id,meta.name,visit);
      else {
        const bare={preview:false,headers:new Headers(),heroes:new Map([[id,meta]])};
        showTrailer(id,meta.name,bare);
      }
    };
    bar.classList.add('remix-hero-bar');bar.append(button);
  }
  let tracking=null;
  function showMine(active){
    if(visit!==active || tracking || !active.mine) return;
    const modal=document.createElement('dialog'),close=document.createElement('button'),title=document.createElement('h2'),status=document.createElement('p'),list=document.createElement('div'),footer=document.createElement('footer');
    tracking=modal;
    modal.className='remix-mine';modal.setAttribute('aria-label','Mes demandes');
    close.textContent='Fermer';close.onclick=()=>modal.close();
    title.textContent='Mes demandes';status.setAttribute('role','status');
    modal.append(close,title,status,list,footer);document.body.append(modal);
    modal.onclose=()=>{modal.remove();tracking=null;};
    modal.showModal();
    const flags={...requestLabels,declined:'Refusée',failed:'Échec',completed:'Terminée',unknown:'À vérifier'};
    let busy=false;
    const page=async offset=>{
      if(busy || visit!==active || !modal.open) return;
      busy=true;status.textContent='Actualisation…';footer.replaceChildren();list.replaceChildren();
      function button(label,next){
        const b=document.createElement('button');b.textContent=label;b.onclick=()=>page(next);footer.append(b);
      }
      try {
        const res=await send.call(window,base+'v0/remix-mine?offset='+offset,{headers:active.headers,cache:'no-store',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(10000)});
        if(!res.ok) throw Error();
        const data=await res.json();
        if(!modal.open || visit!==active) return;
        for(const item of data.items){
          if(!/^[a-f0-9]{32}$/i.test(item.id))continue;
          const link=document.createElement('a'),caption=document.createElement('span'),details=document.createElement('small'),badge=document.createElement('strong');
          caption.textContent=item.name;
          details.textContent=[item.date,item.uhd?'4K':'Standard',...item.seasons.map(n=>'S'+n)].filter(Boolean).join(' · ');
          caption.append(details);badge.textContent=flags[item.state]||flags.unknown;
          link.href=base+'title/'+item.id;link.append(caption,badge);list.append(link);
        }
        status.textContent=(list.childElementCount?'':'Aucune demande à afficher. ')+(data.preview?'Mode test · envoi désactivé':'');
        if(offset)button('Précédentes',offset-20);
        button('Actualiser',offset);
        if(data.more)button('Suivantes',offset+20);
      } catch {
        status.textContent='Suivi momentanément indisponible.';
        button('Réessayer',offset);
      } finally {busy=false;}
    };
    page(0);
  }
  function mineButton(){
    const old=document.querySelector('.remix-requests');
    if(!visit?.mine){old?.remove();if(tracking?.open)tracking.close();return;}
    if(old) return;
    const search=document.querySelector('nav a[href$="/search"]');
    if(!search) return;
    const b=document.createElement('button');
    b.className='remix-requests';b.setAttribute('aria-label','Mes demandes');b.title='Mes demandes';
    const icon=document.createElement('span');icon.textContent='☷';icon.setAttribute('aria-hidden','true');
    const text=document.createElement('span');text.textContent='Mes demandes';b.append(icon,text);
    b.onclick=()=>showMine(visit);
    search.parentElement.before(b);
  }
  async function refreshBanner(id,session,meta){
    try{
      const data=await getVisitInfo(session,id);
      if(visit!==session || !data)return;
      meta.logo=data.logo;
      schedule();
    }catch{}
  }
  async function getVisitInfo(session,id){
    const res=await send.call(window,base+'v0/remix-visit'+(id?'?title='+id:''),{headers:session.headers,cache:'no-store',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(6000)});
    if(!res.ok)return;
    const data=await res.json();
    if(visit===session){
      session.mine=data.mine===true;
      session.preview=data.preview===true;
      session.clientTrailers=data.clientTrailers===true;
      schedule();
    }
    return data;
  }
  function countTarget(url){
    if(!url.pathname.startsWith(base+'library/'))return;
    const id=url.pathname.slice((base+'library/').length);
    const view=url.searchParams.get('view')||'library';
    if(!/^\d+$/.test(id) || !['library','nas','animfilms','animseries','anime'].includes(view))return;
    return {view,endpoint:base+'v0/remix-count/'+id+(view==='library'?'':'?tab='+view)};
  }
  function countText(n){
    return Number.isSafeInteger(n) && n>=0 ? n.toLocaleString('fr-FR') : '';
  }
  // The full tab total is independent of paging, sorting and live search.
  // Cache only within this authenticated visit. Never hold up the poster grid.
  // Vela keeps the original grid mounted while a title sheet is open.
  // Remember its scope only on that exact tab and within the same visit.
  const gridScopes=new WeakMap();
  function libraryCount(){
    const url=new URL(location.href),session=visit;
    // Vela keeps previous routes mounted inside aria-hidden containers.
    const selector='[role="tablist"] [role="tab"][aria-selected="true"]';
    const tab=session && (document.querySelector(selector+':not([aria-hidden="true"] *)') ||
      (url.pathname.startsWith(base+'title/') && [...document.querySelectorAll(selector)].find(t=>gridScopes.get(t)?.visit===session.n)));
    const previous=tab && gridScopes.get(tab);
    let target=countTarget(url);
    if(!target && url.pathname.startsWith(base+'title/') && previous && previous.visit===session.n){
      target=previous.target;
    }
    const labels={nas:/^Sur le NAS$/,animfilms:/^Films TMDB$/,animseries:/^Séries TMDB$/,anime:/^Animés japonais$/,library:/^(Bibliothèque|Library)$/};
    const active=tab && target && labels[target.view].test(tab.getAttribute('aria-label'));
    for(const node of document.querySelectorAll('[data-remix-total]')){
      if(!active || node!==tab || node.dataset.remixScope!==target.endpoint || node.dataset.remixVisit!==String(session.n)){
        delete node.dataset.remixTotal;delete node.dataset.remixScope;delete node.dataset.remixVisit;
        node.removeAttribute('aria-description');
      }
    }
    if(!active)return;
    gridScopes.set(tab,{visit:session.n,target});
    const {endpoint}=target,cache=session.counts;
    let entry=cache.get(endpoint);
    // Let the first authorized grid finish before starting a genre count.
    if(!entry && target.view.startsWith('anim') && !session.animationReady?.has(endpoint))return;
    if(!entry || entry.until<=Date.now()){
      const next={until:Date.now()+32000,text:entry?.valid?entry.text:'…',valid:!!entry?.valid};
      entry=next;
      cache.set(endpoint,next);
      send.call(window,endpoint,{headers:session.headers,cache:'no-store',mode:'same-origin',redirect:'error',signal:AbortSignal.timeout(29000)})
        .then(res=>res.ok?res.json():null).catch(()=>null).then(data=>{
          if(visit!==session || cache.get(endpoint)!==next)return;
          next.text=countText(data?.total)||'—';
          next.valid=next.text!=='—';
          next.until=Date.now()+(next.valid?120000:30000);
          schedule();
        });
    }
    if(entry.text && tab.dataset.remixTotal!==entry.text){
      tab.dataset.remixScope=endpoint;tab.dataset.remixVisit=String(session.n);
      tab.dataset.remixTotal=entry.text;
      const desc=entry.text==='…'?'Calcul du total en cours':entry.text==='—'?'Total indisponible':
        entry.text+(entry.text==='1'?' titre':' titres')+' au total';
      tab.setAttribute('aria-description',desc);
    }
  }
  // YouTube companion. One lifetime per authenticated Vela visit.
  let yt=null;
  function ytNode(tag,text,action){
    const n=document.createElement(tag);
    if(text)n.textContent=text;
    if(action){n.type='button';n.onclick=action;}
    return n;
  }
  function ytClear(){
    const a=yt;yt=null;
    if(!a)return;
    a.stop.abort();clearTimeout(a.timer);clearInterval(a.refresh);
    a.resize?.disconnect();a.dialog?.remove();a.row.remove();a.token='';a.items=[];a.cache?.clear();
  }

  function ytMount(){
    if(yt && yt.visit!==visit)ytClear();
    if(!colors || location.protocol!=='https:' || !visit)return;
    const main=document.querySelector('main');
    if(!main || location.pathname.replace(/\/$/,'')!==base.slice(0,-1) || !document.querySelector('nav a[href$="/search"]')){
      yt?.row.remove();return;
    }
    if(!yt){
      const a=yt={visit,row:ytNode('section'),stop:new AbortController(),items:[]};
      a.row.className='remix-yt';a.row.setAttribute('aria-label','YouTube');
      ytStart(a);
    }
    // Vela mounts the scroll view before its shelves. A direct child of
    // main would become a fixed footer, taking space from the viewport.
    const headings=[...main.querySelectorAll('h2')].filter(h=>!yt.row.contains(h));
    const mine=headings.find(h=>/^(Ma liste|My list|Watchlist)$/i.test(h.textContent.trim()));
    const forYou=headings.find(h=>/^(Pour toi|For you)$/i.test(h.textContent.trim()));
    const h=mine||forYou||headings[0];
    if(!h)return;
    const shelf=h.closest('section')||h.parentElement?.parentElement;
    if(!shelf || shelf===main || shelf.parentElement===main || !main.contains(shelf))return;
    if(mine || !forYou){
      if(shelf.nextElementSibling!==yt.row)shelf.after(yt.row);
    }else if(shelf.previousElementSibling!==yt.row)shelf.before(yt.row);
  }
  function ytStart(a,msg=''){
    const open=ytNode('button','Connecter YouTube',()=>{
      const id=ytNode('input');id.placeholder='ID client Google Web';
      id.setAttribute('aria-label',id.placeholder);id.autocomplete='off';
      try{id.value=localStorage.getItem('remix.yt.client')||'';}catch{}
      const status=ytNode('small');status.setAttribute('role','status');
      const go=ytNode('button','Continuer avec Google',()=>{
        if(yt!==a)return;
        const client_id=youtubeClient||id.value.trim();
        if(!/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(client_id)){
          status.textContent='Collez uniquement l’ID client Web en .apps.googleusercontent.com';return;
        }
        if(!window.google?.accounts?.oauth2){
          const script=ytNode('script');script.src='https://accounts.google.com/gsi/client';
          go.disabled=true;status.textContent='Chargement de Google…';
          script.onload=()=>{go.disabled=false;status.textContent='';go.textContent='Choisir mon compte';};
          script.onerror=()=>{go.disabled=false;status.textContent='Google est inaccessible. Réessayez.';};
          document.head.append(script);return;
        }
        if(!youtubeClient)try{localStorage.setItem('remix.yt.client',client_id);}catch{}
        const scope='https://www.googleapis.com/auth/youtube.readonly';
        const failed=()=>{if(yt===a){go.disabled=false;status.textContent='Connexion annulée ou refusée. Vérifiez le compte de test et l’origine Google.';}};
        go.disabled=true;
        try{window.google.accounts.oauth2.initTokenClient({client_id,scope,include_granted_scopes:false,
          error_callback:failed,callback:r=>{
            if(yt!==a || visit!==a.visit || !go.isConnected)return;
            if(r.error || !r.access_token || !r.scope?.split(' ').includes(scope))return failed();
            a.token=r.access_token;
            a.timer=setTimeout(()=>{if(yt===a){ytClear();schedule();}},Math.max(1,(Number(r.expires_in)||3600)-30)*1000);
            ytFeed(a);
          }}).requestAccessToken({prompt:'select_account'});}catch{failed();}
      });
      if(youtubeClient){
        a.row.replaceChildren(ytNode('h2','YouTube'),go,ytNode('button','Annuler',()=>ytStart(a)),status);
        go.onclick();
      }else a.row.replaceChildren(ytNode('h2','YouTube'),id,go,ytNode('button','Annuler',()=>ytStart(a)),status);
    });
    a.row.replaceChildren(ytNode('h2','YouTube'),open,ytNode('small',msg));
  }
  async function ytGet(a,resource,args){
    if(yt!==a || !a.token)throw Error('session');
    if(++a.calls>350)throw Error('budget');
    const url=new URL('https://www.googleapis.com/youtube/v3/'+resource);
    const params=new URLSearchParams(args);
    if(!params.get('pageToken'))params.delete('pageToken');
    url.search=params;
    const res=await send.call(window,url.href,{headers:{Authorization:'Bearer '+a.token},credentials:'omit',
      redirect:'error',cache:'no-store',signal:AbortSignal.any([a.stop.signal,AbortSignal.timeout(12000)])});
    if(!res.ok)throw Error(String(res.status));
    return res.json();
  }
  function ytLatest(rows){
    return [...new Map(rows.filter(v=>/^[\w-]{11}$/.test(v.id)&&v.snippet&&v.status?.privacyStatus!=='private')
      .map(v=>[v.id,v])).values()].sort((x,y)=>Date.parse(y.snippet.publishedAt)-Date.parse(x.snippet.publishedAt));
  }
  function ytSeconds(duration){
    const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration||'');
    return m?Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0):0;
  }
  async function ytOptions(a){
    try{
      let token='';
      do{
        const r=await ytGet(a,'playlists',{mine:true,part:'snippet',maxResults:50,pageToken:token});
        if(yt!==a)return;
        for(const p of r.items||[])a.source.add(new Option(p.snippet.title,p.id));
        token=r.nextPageToken;
      }while(token && a.source.length<501);
    }catch(e){
      if(yt===a && e.message!=='404')a.picker.title='Playlists momentanément indisponibles';
    }
    if(yt===a && a.source.length>1)ytMenu(a);
  }
  function ytMenu(a){
    const menu=ytNode('div'),trigger=ytNode('button','Mes abonnements',()=>setOpen(menu.hidden));
    menu.className='yt-menu';menu.hidden=true;
    trigger.setAttribute('aria-expanded','false');
    function setOpen(open){
      menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open));
      if(open)menu.children[a.source.selectedIndex]?.focus({preventScroll:true});
    }
    for(const option of a.source.options){
      const item=ytNode('button',option.text,()=>{
        setOpen(false);trigger.focus();
        if(a.busy || option.selected)return;
        a.source.value=option.value;trigger.textContent=option.text;
        a.source.onchange();
      });
      menu.append(item);
    }
    a.picker.replaceChildren(trigger,menu);
    a.picker.onfocusout=e=>{if(!a.picker.contains(e.relatedTarget))setOpen(false);};
    a.picker.onkeydown=e=>{
      if(e.key==='Escape'){setOpen(false);trigger.focus();e.preventDefault();}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();
        if(menu.hidden){setOpen(true);return;}
        const i=Array.from(menu.children).indexOf(e.target);
        menu.children[(i+menu.children.length+(e.key==='ArrowDown'?1:-1))%menu.children.length].focus();
      }
    };
  }
  function ytRail(a){
    const rail=ytNode('div'),list=a.list;
    rail.className='yt-rail';list.className='yt-track';
    function arrow(dir,label){
      const b=ytNode('button',dir<0?'‹':'›',()=>{
        const step=(list.firstElementChild?.offsetWidth||310)+16;
        list.scrollBy({left:dir*step*Math.max(1,Math.floor(list.clientWidth/step)),
          behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      });
      b.className=dir<0?'yt-prev':'yt-next';b.setAttribute('aria-label',label);
      return b;
    }
    const prev=arrow(-1,'Vidéos précédentes'),next=arrow(1,'Vidéos suivantes');
    a.edges=()=>{
      prev.hidden=list.scrollLeft<2;
      next.hidden=list.scrollLeft+list.clientWidth>=list.scrollWidth-2;
    };
    list.onscroll=a.edges;
    list.onkeydown=e=>{
      if(e.key!=='ArrowLeft' && e.key!=='ArrowRight')return;
      const box=e.target.closest('article');
      const dest=e.key==='ArrowLeft'?box?.previousElementSibling:box?.nextElementSibling;
      if(!dest)return;
      e.preventDefault();dest.children[e.target===box.lastElementChild?1:0].focus();
    };
    rail.append(list,prev,next);
    if(typeof ResizeObserver!=='undefined'){a.resize=new ResizeObserver(a.edges);a.resize.observe(list);}
    return rail;
  }
  async function ytLoad(a){
    if(a.busy || yt!==a)return;
    const source=a.source.value;
    const saved=a.cache.get(source);
    if(saved && Date.now()-saved.time<60000){a.items=saved.items;ytDraw(a);return;}
    a.busy=true;a.source.disabled=true;a.status.textContent='Recherche des vidéos…';
    try{
      const ids=new Set();
      if(source){
        const page=await ytGet(a,'playlistItems',{playlistId:source,part:'contentDetails',maxResults:50});
        for(const video of page.items)ids.add(video.contentDetails.videoId);
      }else{
        let token='';
        do{
        const page=await ytGet(a,'subscriptions',{part:'snippet',mine:true,maxResults:50,order:'relevance',pageToken:token});
        token=page.nextPageToken;
        const channels=page.items.map(x=>x.snippet.resourceId.channelId);
        if(!channels.length)break;
        const info=await ytGet(a,'channels',{part:'contentDetails',id:channels.join(','),maxResults:50});
        const queue=info.items.map(c=>c.contentDetails.relatedPlaylists.uploads).filter(Boolean);
        async function worker(){
          while(queue.length && yt===a){
            const r=await ytGet(a,'playlistItems',{playlistId:queue.shift(),part:'contentDetails',maxResults:4});
            for(const item of r.items)ids.add(item.contentDetails.videoId);
          }
        }
        const jobs=await Promise.allSettled(Array.from({length:4},worker));
        const failed=jobs.find(j=>j.status==='rejected');
        if(failed)throw failed.reason;
        }while(token && yt===a);
      }
      const videos=[],pending=[...ids];
      while(pending.length){
        const r=await ytGet(a,'videos',{id:pending.splice(0,50).join(','),part:'snippet,contentDetails,status',maxResults:50});
        videos.push(...r.items);
      }
      if(yt!==a)return;
      a.items=ytLatest(videos);
      if(a.cache.size>=8)a.cache.delete(a.cache.keys().next().value);
      a.cache.set(source,{time:Date.now(),items:a.items});ytDraw(a);
    }catch(e){
      if(yt===a)a.status.textContent=e.message==='budget'?'Limite de 350 requêtes atteinte pour cette session.':e.message==='403'?'Accès refusé ou quota Google épuisé. Vérifiez YouTube Data API v3.':'Chargement impossible. Vérifiez la connexion et réessayez.';
    }finally{a.busy=false;a.source.disabled=false;}
  }
  function ytWatch(v,a){
    if(yt!==a || !/^[\w-]{11}$/.test(v.id))return;
    a.dialog?.remove();
    const d=a.dialog=ytNode('dialog'),link=ytNode('a','Ouvrir sur YouTube ↗');
    link.href='https://www.youtube.com/watch?v='+v.id;link.target='_blank';link.rel='noopener';
    d.className='remix-trailer';d.setAttribute('aria-label',v.snippet.title);
    d.append(ytNode('button','Fermer',()=>d.close()),ytNode('strong',v.snippet.title));
    if(v.status?.embeddable){
      const f=ytNode('iframe');f.title=v.snippet.title;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.referrerPolicy='strict-origin-when-cross-origin';f.allowFullscreen=true;
      f.src='https://www.youtube-nocookie.com/embed/'+v.id+'?playsinline=1&hl=fr&autoplay=1';
      d.append(f,ytNode('p','Si le lecteur est indisponible, ouvrez la vidéo sur YouTube.'));
    }else d.append(ytNode('p','Cette vidéo est disponible uniquement sur YouTube.'));
    d.append(link);document.body.append(d);
    d.onclose=()=>{d.remove();if(a.dialog===d)a.dialog=null;};d.showModal();
  }
  function ytDraw(a){
    if(yt!==a)return;
    const filtered=a.items.filter(v=>(!a.long || ytSeconds(v.contentDetails.duration)>=180) &&
      (!a.only || a.favs.has(v.snippet.channelId)));
    const cards=filtered.slice(0,a.limit);a.more.hidden=filtered.length<=a.limit;
    a.status.textContent=cards.length?'':'Aucune vidéo disponible.';
    a.list.replaceChildren(...cards.map(v=>{
      const s=v.snippet,b=ytNode('button','',()=>ytWatch(v,a)),img=ytNode('img');
      img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
      img.src='https://i.ytimg.com/vi/'+v.id+'/mqdefault.jpg';
      b.append(img,ytNode('strong',s.title),ytNode('small',s.channelTitle+' · '+new Date(s.publishedAt).toLocaleDateString('fr-FR')));
      const box=ytNode('article'),fav=ytNode('button',a.favs.has(s.channelId)?'★ Favori':'☆ Ajouter la chaîne',()=>{
        if(!a.favs.delete(s.channelId))a.favs.add(s.channelId);
        ytDraw(a);
      });
      const secs=ytSeconds(v.contentDetails.duration);
      if(secs)b.append(ytNode('time',Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')));
      fav.setAttribute('aria-pressed',String(a.favs.has(s.channelId)));
      fav.setAttribute('aria-label',(a.favs.has(s.channelId)?'Retirer la chaîne ':'Ajouter la chaîne ')+s.channelTitle);
      box.append(b,fav);return box;
    }));
    requestAnimationFrame(a.edges);
  }
  function ytFeed(a){
    a.list=ytNode('div');a.status=ytNode('small');a.status.setAttribute('role','status');
    a.source=ytNode('select');a.source.setAttribute('aria-label','Sélection YouTube');
    a.source.add(new Option('Mes abonnements',''));a.favs=new Set();a.limit=20;
    a.picker=ytNode('div','Mes abonnements');a.picker.className='yt-picker';
    a.source.onchange=()=>{a.limit=20;a.list.scrollLeft=0;a.list.replaceChildren();a.items=[];ytLoad(a);};
    a.more=ytNode('button','Voir plus',()=>{a.limit+=20;ytDraw(a);});a.more.hidden=true;
    const toggle=(label,key)=>{
      const b=ytNode('button',label,()=>{a[key]=!a[key];b.setAttribute('aria-pressed',String(a[key]));ytDraw(a);});
      b.setAttribute('aria-pressed','false');return b;
    };
    a.calls=0;a.cache=new Map();
    a.refresh=setInterval(()=>{if(yt===a && !document.hidden && a.row.isConnected && a.calls<170)ytLoad(a);},1800000);
    const rail=ytRail(a);
    a.row.replaceChildren(ytNode('h2','YouTube'),a.picker,toggle('Favoris','only'),toggle('3 min et plus','long'),ytNode('button','Actualiser',()=>ytLoad(a)),
      ytNode('button','Déconnecter YouTube',()=>{ytClear();schedule();}),a.status,rail,a.more);
    ytOptions(a);
    ytLoad(a);
  }
  function bindVisit(headers){
    if(!headers.has('authorization') || !headers.has('x-vela-device-id'))return;
    if(visit && headers.get('authorization')===visit.headers.get('authorization') && headers.get('x-vela-device-id')===visit.headers.get('x-vela-device-id'))return;
    closePreview();if(tracking?.open)tracking.close();
    pendingTech=null;
    ytClear();
    visit={n:++visitNumber,headers,heroes:new Map(),counts:new Map(),mine:false,preview:false};
    getVisitInfo(visit,'').catch(()=>{});
    schedule();
  }
  const send=window.fetch;
  window.fetch=function(...args) {
    const path=new URL(args[0]?.url||args[0],location.href);
    const local=path.origin===location.origin && path.pathname.startsWith(base+'v0/');
    if(local && path.pathname.startsWith(base+'v0/auth/')){
      ytClear();visit=null;current=null;pendingTech=null;detailSerial++;
      closePreview();if(tracking?.open)tracking.close();schedule();
    }else if(local && !path.pathname.startsWith(base+'v0/images/')){
      bindVisit(localHeaders(args));
    }
    const active=visit, result=send.apply(this,args);
    result.then(response=>{
      if(!response.url) return;
      if(active && active===visit && local && path.pathname===base+'v0/bootstrap' &&
         response.url===path.href && response.ok && canWarm(navigator.connection)){
        return response.clone().json().then(data=>{
          if(visit!==active)return;
          active.slides=slideURLs(data.heroes);
          schedule();
        });
      }
      const u=new URL(response.url);
      if(active && active===visit && local && response.ok && response.url===path.href &&
         u.pathname.startsWith(base+'v0/libraries/')){
        const grid=u.pathname.slice((base+'v0/libraries/').length).match(/^(\d+)\/items$/);
        const tab=u.searchParams.get('tab');
        if(grid && (tab==='animfilms'||tab==='animseries'||tab==='anime')){
          (active.animationReady??=new Set()).add(base+'v0/remix-count/'+grid[1]+'?tab='+tab);
          schedule();
        }
      }
      if(u.origin===location.origin && u.pathname===base+'v0/playback') return playbackStatus(response);
      if(!response.ok || u.origin!==location.origin || u.pathname!==base+'v0/titles/'+titleID() || !titleID()) return;
      const id=titleID();
      const serial=++detailSerial;
      return response.clone().json().then(data=>{
        if(serial!==detailSerial || titleID()!==id || data.title?.id!==id) return;
        const requests=data.remixRequests?{series:data.remixRequests.series,call:requestClient(id,args)}:null;
        current={id,kind:data.title.kind,local:data.title.remixLocal===true,headers:localHeaders(args),items:Array.isArray(data.remixRelated)?data.remixRelated:[],requests,info:data.remixInfo,title:data.title.name};
        schedule();
      });
    }).catch(()=>{});
    return result;
  };
  // Reuse only the authenticated Vela detail request on this origin.
  // Never send its headers to Seerr or store them in the DOM or storage.
  function requestClient(id,args){
    const headers=new Headers(args[1]?.headers || args[0]?.headers);
    for(const key of [...headers.keys()]) if(key!=='authorization' && !key.startsWith('x-vela-')) headers.delete(key);
    headers.set('Content-Type','application/json');
    const endpoint=base+'v0/titles/'+encodeURIComponent(id)+'/remix-request';
    return async choice=>{
      if(id!==titleID() || !/^[a-f0-9]{32}$/i.test(id)) throw Error('navigation');
      const options={headers,cache:'no-store',mode:'same-origin',redirect:'error'};
      if(choice){
        const idempotencyKey=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
        options.method='POST';
        options.body=JSON.stringify({season:choice.season,uhd:choice.uhd,confirm:true,idempotencyKey});
      }
      const response=await send.call(window,endpoint,options);
      if(!response.ok) throw Error('request');
      return response.json();
    };
  }
  const requestLabels={available:'Disponible',pending:'En attente de validation',processing:'En préparation',partial:'Partiellement disponible',blocked:'Demande indisponible ou déjà traitée',recheck:'Envoi non confirmé. Vérifie le statut et ton quota.',unavailable:'Seerr indisponible. Réessaie plus tard.'};
  function requestActions(row,links){
    if(!links) return;
    const actions=document.createElement('div'),open=document.createElement('button'),status=document.createElement('span');
    actions.className='remix-actions';
    actions.dataset.for=titleID();
    open.type='button';
    open.textContent=links.series?'Demander une saison':'Demander le film';
    status.setAttribute('role','status');
    actions.append(open,status);
    row.append(actions);
    if(links.after && links.after.parentElement===row) row.insertBefore(actions,links.after.nextSibling);
    open.onclick=async()=>{
      open.disabled=true;
      status.textContent='Vérification de la disponibilité…';
      try{
        const data=await links.call();
        if(!actions.isConnected) return;
        if(!data.choices?.length){
          status.textContent=requestLabels[data.state] || 'Aucune demande avec validation possible pour ce profil.';
          open.disabled=false;
          return;
        }
        const select=document.createElement('select'),confirm=document.createElement('button'),cancel=document.createElement('button');
        select.setAttribute('aria-label','Saison et qualité');
        data.choices.forEach((c,n)=>{
          const label=(c.season?'Saison '+c.season+' · ':'')+(c.uhd?'4K':'Standard');
          select.add(new Option(label+(requestLabels[c.state]?' · '+requestLabels[c.state]:''),String(n)));
        });
        select.selectedIndex=Math.max(0,data.choices.findIndex(c=>c.state==='open'));
        confirm.type=cancel.type='button';
        confirm.textContent='Confirmer la demande';
        cancel.textContent='Fermer';
        const close=()=>{open.disabled=false;actions.replaceChildren(open,status);};
        cancel.onclick=()=>{status.textContent='';close();open.focus();};
        select.onchange=()=>{
          const c=data.choices[select.selectedIndex];
          confirm.disabled=!data.enabled || c.state!=='open';
          status.textContent=requestLabels[c.state] || (data.enabled?'Validation par un administrateur':'Mode test · envoi désactivé');
        };
        confirm.onclick=async()=>{
          if(confirm.disabled) return;
          const c=data.choices[select.selectedIndex];
          confirm.disabled=select.disabled=cancel.disabled=true;
          status.textContent='Envoi…';
          try{status.textContent=requestLabels[(await links.call(c)).state] || requestLabels.recheck;}
          catch{status.textContent=requestLabels.recheck;}
          close();
          open.textContent='Vérifier le statut';
        };
        actions.replaceChildren(select,confirm,cancel,status);
        select.onchange();
        select.focus();
      }catch{status.textContent=requestLabels.unavailable;open.disabled=false;}
    };
  }
  // Place the request beside the actual playback control, not a global
  // navigation link or the hidden toolbar of another detail page.
  function actionBar(content){
    const heart=content.querySelector('button[aria-label*="favoris"],button[aria-label*="ma liste"],button[aria-label*="watchlist"],button[aria-label*="favorite"]');
    for(let parent=heart?.parentElement;parent && parent!==content;parent=parent.parentElement){
      const play=parent.querySelector('a[aria-label="Lecture"],a[aria-label^="Lire "],a[aria-label^="Reprendre"],a[aria-label^="Play"],a[aria-label^="Resume"]');
      if(!play) continue;
      parent.classList.add('remix-detail-bar');
      let after=play;
      while(after.parentElement && after.parentElement!==parent) after=after.parentElement;
      return {parent,after};
    }
    return null;
  }
  function showTechnical(content,detail,anchor){
    if(!['movie','show','episode'].includes(detail.kind)) return;
    let strip=content.querySelector('.remix-tech');
    if(strip?.dataset.for===detail.id) return;
    strip?.remove();
    if(!anchor) return;
    strip=document.createElement('div');strip.className='remix-tech';strip.dataset.for=detail.id;
    anchor.before(strip);
    const paint=(text,labels=[])=>{
      strip.replaceChildren();
      for(const value of [text,...labels]){
        const tag=document.createElement('span');tag.textContent=value;strip.append(tag);
      }
    };
    if(detail.kind==='show') return paint(detail.local?'Épisodes sur le NAS':'Disponibilité par épisode');
    if(!detail.local && detail.kind!=='episode') return paint('Catalogue · flux à vérifier');
    paint('Vérification du fichier…');
    send.call(window,base+'v0/titles/'+encodeURIComponent(detail.id)+'/remix-tech',{headers:detail.headers,mode:'same-origin',cache:'no-store',redirect:'error'}).then(res=>res.ok?res.json():null).then(data=>{
      if(!strip.isConnected || titleID()!==detail.id)return;
      if(data?.available) paint('Fichier vérifié · NAS',data.labels||[]);
      else paint('Disponibilité à vérifier');
    }).catch(()=>paint('Vérification indisponible'));
  }
  function renderRelated(){
    const id=titleID();
    if(current && current.id!==id) current=null;
    if(pendingTech && pendingTech.id!==id) pendingTech=null;
    // The title and credits sometimes precede the player controls. Retry
    // on DOM changes without delaying the recommendations or probing twice.
    if(current || pendingTech){
      const heading=document.querySelector('section h1');
      const detail=current||pendingTech;
      const body=heading?.closest('section')?.firstElementChild;
      if(body && heading.textContent.trim()===detail.title?.trim()){
        const anchor=actionBar(body)?.parent;
        if(anchor){
          pendingTech=null;
          showTechnical(body,detail,anchor);
        }else pendingTech=detail;
      }
    }
    let existing=document.querySelector('.remix-related');
    if(existing && existing.dataset.for!==id) {existing.remove();existing=null;}
    let actions=document.querySelector('.remix-actions');
    if(actions && actions.dataset.for!==id){actions.remove();actions=null;}
    if(!current) return;
    if(actions && !current.requests){actions.remove();actions=null;}
    const content=document.querySelector('section h1')?.closest('section')?.firstElementChild;
    if(!content || document.querySelector('section h1')?.textContent.trim()!==current.title?.trim()) return;
    if(current.requests && !actions){
      const anchor=actionBar(content);
      if(!anchor) return;
      requestActions(anchor.parent,{...current.requests,after:anchor.after});
    }else if(actions && current.requests && !actions.querySelector('select,button:disabled')){
      const anchor=actionBar(content);
      if(anchor && !actions.querySelector('[role="status"]')?.textContent){
        actions.remove();
        requestActions(anchor.parent,{...current.requests,after:anchor.after});
      }
    }
    if(!current.items.length && !current.info){current=null;return;}
    const row=document.createElement('div');
    row.className='remix-related';
    row.dataset.for=id;
    row.setAttribute('role','region');
    row.setAttribute('aria-label','Informations et recommandations');
    const info=current.info;
    if(info){
      const facts=document.createElement('dl');
      facts.className='remix-facts';
      for(const [name,value] of [['Saga',info.saga],['Titre original',info.original!==current.title?info.original:null]]){
        if(!value) continue;
        const pair=document.createElement('div'),label=document.createElement('dt'),data=document.createElement('dd');
        label.textContent=name;
        data.textContent=value;
        pair.append(label,data);
        facts.append(pair);
      }
      if(facts.childElementCount) row.append(facts);
    }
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
      img.width=320;
      img.height=480;
      img.style.height='auto';
      img.decoding='async';
      img.src=item.poster;
      label.textContent=item.name;
      a.append(img,label);
      if(item.year || item.reason) {
        const year=document.createElement('small');
        year.textContent=[item.year,item.reason].filter(Boolean).join(' · ');
        a.append(year);
      }
      track.append(a);
    }
    if(track.childElementCount) row.append(heading,track);
    if(!row.childElementCount) return;
    if(existing) existing.replaceWith(row);
    else content.append(row);
    current=null;
  }
  function boot(){
    window.addEventListener('pagehide',ytClear);
    window.addEventListener('pageshow',schedule);
    if(label){
      const syncTitle=()=>{
        const title=pageName(document.title,label);
        if(title!==document.title) document.title=title;
      };
      syncTitle();
      const el=document.head.querySelector('title');
      if(el) new MutationObserver(syncTitle).observe(el,{childList:true,subtree:true,characterData:true});
    }
    document.documentElement.lang='fr';
    const style=document.createElement('style');
    style.textContent='.remix-related{padding:0 6%;min-width:0;color:inherit}.remix-related h2{font:600 clamp(21px,2.1vw,30px)/1.2 system-ui;margin:0 0 16px}.remix-track{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x proximity;padding:4px 2px 12px;scrollbar-width:thin}.remix-track a{flex:0 0 clamp(118px,14vw,176px);scroll-snap-align:start;min-width:0;text-decoration:none;color:inherit;font:500 14px/1.35 system-ui}.remix-track img{display:block;width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:12px;background:#222;margin-bottom:8px}.remix-track a:is(:hover,:focus-visible) img{outline:2px solid currentColor}.remix-track span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.remix-track small{opacity:.68}';
    style.textContent+=`
      .remix-requests,.remix-mine button{cursor:pointer;min-height:40px;padding:0 14px;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:1px solid #ffffff30;color:#f0f7ff;background:#172339;border-radius:26px;font:600 14px system-ui;white-space:nowrap}
      .remix-requests{margin:0 6px}
      .remix-requests span:first-child{font-size:22px;color:#8fdcff}
      .remix-mine{color:#f3f8ff;background:#0f192a;border:1px solid #ffffff23;border-radius:20px;padding:24px;width:min(92vw,650px);box-sizing:border-box;max-height:80vh;font:500 16px/1.5 system-ui}
      .remix-mine h2{margin:4px 0 16px;font-size:23px}
      .remix-mine p,.remix-mine small{display:block;color:#aabed8;font-size:14px}
      .remix-mine::backdrop{background:#020611bf}
      .remix-mine>button{float:right}
      .remix-mine footer,.remix-mine a{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding:16px 0 8px}
      .remix-mine a{color:inherit;text-decoration:none;border-top:1px solid #ffffff1a;padding:14px 0}
      .remix-mine strong{font-size:14px;color:#8fdcff}
      .remix-mine :is(a,button):is(:hover,:focus-visible),.remix-requests:is(:hover,:focus-visible){outline:2px solid #7ad8ff;outline-offset:3px}
      @media(max-width:1300px){.remix-requests{width:40px;padding:0}.remix-requests span+span{display:none}}
      .remix-tech{display:flex;flex-flow:row wrap;gap:6px;max-width:100%;margin-bottom:10px}
      .remix-tech span{padding:5px 9px;border-radius:6px;font:650 13px/1.2 system-ui;background:#1a2e47;color:#c1eaff;border:1px solid #68cafa4d}
      .remix-tech span:first-child{color:#ebecff;background:#181f30dd;border-color:#ffffff30}
      .remix-hero-bar{flex-wrap:wrap!important;align-items:center!important}
      .remix-grain{display:none!important}
      .remix-pending{visibility:hidden!important}
      .remix-detail-bar{align-items:center!important}
      .remix-hero-bar>div:has(>a),.remix-detail-bar>div:has(>a,>button[aria-label]):not(.remix-actions),.remix-preview{
        box-sizing:border-box!important;height:44px!important;min-height:44px!important;max-height:44px!important;padding-block:0!important
      }
      [role=tab][aria-selected=true][data-remix-total]{flex-direction:row!important;align-items:center!important;gap:7px!important}
      [role=tab][aria-selected=true][data-remix-total]::after{content:attr(data-remix-total);white-space:nowrap;display:inline-block;padding:3px 7px;border-radius:20px;background:#0a1934cc;color:#f3f8ff;font:650 12px/1.2 system-ui;font-variant-numeric:tabular-nums}
      .remix-preview,.remix-trailer button{color:#fff;border:1px solid #ffffff50;border-radius:99px;background:#101b2cc9;cursor:pointer;padding:0 16px;min-height:44px;font:600 14px system-ui}
      .remix-preview:hover,.remix-preview:focus-visible,.remix-trailer button:hover{background:#324361;outline:2px solid #65caff}
      .remix-wordmark{display:none;pointer-events:none}
      .remix-has-logo>h1{opacity:0!important;min-height:88px}
      .remix-has-logo>.remix-wordmark{display:block;position:absolute;inset:0;width:95%;height:100%;object-fit:contain;object-position:left center;filter:drop-shadow(0 3px 8px #03071699)}
      .remix-trailer{width:min(90vw,960px);box-sizing:border-box;padding:20px;border:1px solid #ffffff30;border-radius:20px;background:#101827;color:#fff;font:500 16px/1.5 system-ui}
      .remix-trailer::backdrop{background:#040916dc}
      .remix-trailer video{width:100%;max-height:70vh;display:block;margin-top:12px}
      .remix-trailer strong{display:inline-block;max-width:70%;padding-top:8px}
      .remix-trailer button{float:right}
      .remix-trailer .remix-client-play{float:none;background:linear-gradient(115deg,#c785e0,#40c4ff);color:#071322}
      .remix-trailer iframe{display:block;width:100%;aspect-ratio:16/9;border:0;margin:18px auto 10px;border-radius:12px;max-height:65vh}
      .remix-trailer a{color:#7ed7ff}
      @media(max-width:700px){.remix-has-logo>h1{min-height:58px}.remix-preview{font-size:13px;padding:0 12px}}
      .remix-actions{display:flex;flex-flow:row wrap;align-items:center;gap:10px;max-width:100%;font:500 14px/1.35 system-ui}
      .remix-actions [role=status]:empty{display:none}
      .remix-actions:has(select),.remix-actions:has([role=status]:not(:empty)){flex-basis:100%;order:10}
      .remix-actions :is(button,select){min-height:44px;padding:10px 18px;font:600 15px/1.3 system-ui;border-radius:999px;background:#242a39;color:white;border:0;cursor:pointer;max-width:100%}
      .remix-actions button:first-of-type{background:#152640e6;border:1px solid #82c9f58c;color:#c5eaff;font-weight:650}
      .remix-actions:not(:has(select)) button{box-sizing:border-box;height:44px;padding:0 18px;font-size:14px}
      .remix-actions button:first-of-type:enabled:hover{background:#203d60;color:white}
      .remix-actions :disabled{opacity:.6;cursor:default}
      .remix-actions :is(button,select):is(:hover,:focus-visible){outline:2px solid #40c4ff;outline-offset:3px}
      @media(max-width:700px){
        .remix-actions:not(:has(select)) button{min-height:44px;padding-inline:15px;font-size:14px}
        .remix-actions:has([role=status]:empty):not(:has(select)){width:100%}
        .remix-actions:has([role=status]:empty):not(:has(select)) button{flex:1}
      }
    `;
    style.textContent+='.remix-facts{display:flex;flex-wrap:wrap;gap:14px 36px;margin:0 0 24px;font:500 16px/1.35 system-ui}.remix-facts dt{color:#8edbff;font-size:13px;font-weight:600}.remix-facts dd{margin:4px 0 0}.remix-track small{display:block;white-space:normal}.remix-related{padding-bottom:32px}';
    if(colors || label) style.textContent+=jellyStyle;
    if(colors) style.textContent+=desktopNav;
    style.textContent+=`
      .remix-yt{display:flex;align-items:center;gap:12px;flex-wrap:wrap;width:100%;padding:20px 4%;box-sizing:border-box;color:#fff;font:500 14px system-ui}
      .remix-yt h2{font:700 21px system-ui;margin:0 auto 0 0}
      .remix-yt [hidden],.remix-yt>small:empty{display:none!important}
      .remix-yt :is(button,input){box-sizing:border-box;border-radius:99px;border:1px solid #ffffff50;background:#101b2cc9;color:white;padding:0 16px;height:44px;min-height:44px;max-width:100%;cursor:pointer;font:600 14px system-ui}
      .remix-yt input{width:min(420px,100%);cursor:text;min-width:0}
      .remix-yt>small{flex-basis:100%}
      .remix-yt .yt-picker{position:relative;max-width:100%;font:600 14px system-ui;color:#c5d6e8}
      .remix-yt .yt-picker>button{max-width:min(65vw,240px);padding-right:36px;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
      .remix-yt .yt-picker>button:after{content:'⌄';position:absolute;right:14px;top:10px;font-size:17px}
      .remix-yt .yt-menu{position:absolute;z-index:20;right:0;top:calc(100% + 6px);width:min(300px,85vw);max-height:250px;overflow:auto;background:#111e30;border:1px solid #ffffff30;padding:6px;border-radius:16px;box-shadow:0 12px 30px #0008}
      .remix-yt .yt-menu button{display:block;width:100%;text-align:left;border:none;border-radius:10px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
      .remix-yt button:hover{background:#324361}
      .remix-yt small{color:#bcc8d8;font:500 13px/1.5 system-ui}
      .remix-yt .yt-rail{position:relative;width:100%;min-width:0}
      .remix-yt .yt-track{display:flex;gap:16px;overflow-x:auto;scroll-snap-type:x proximity;scrollbar-width:none;padding:5px 0 8px;overscroll-behavior-x:contain}
      .remix-yt .yt-track::-webkit-scrollbar{display:none}
      .remix-yt .yt-rail>button{position:absolute;top:min(21.94vw,87px);transform:translateY(-50%);width:44px;padding:0;font:400 32px/36px system-ui;background:#0a1324ed;box-shadow:0 2px 12px #0008}
      .remix-yt .yt-prev{left:4px}.remix-yt .yt-next{right:4px}
      .remix-yt article{flex:0 0 min(78vw,310px);min-width:0;scroll-snap-align:start;display:flex;flex-direction:column;align-items:flex-start}
      .remix-yt [aria-pressed=true]{background:#8ad6ff;color:#081526}
      .remix-yt article button+button{font-size:13px;margin-top:auto}
      .remix-yt article button:first-child{position:relative;width:100%;border:0;background:none;text-align:left;padding:0 0 12px;height:auto;border-radius:14px}
      .remix-yt article small{display:block;text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
      .remix-yt time{position:absolute;right:8px;top:calc(min(43.875vw,174.375px) - 30px);color:white;background:#060a12df;border-radius:5px;font:600 12px/22px system-ui;padding:0 7px}
      .remix-yt img{width:100%;aspect-ratio:16/9;border-radius:14px;background:#1a2539;display:block;object-fit:cover}
      .remix-yt strong{margin:8px 0 4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font:650 16px/1.35 system-ui;height:2.7em}
      @media(max-width:850px){.remix-yt h2{flex-basis:100%}.remix-yt .yt-menu{right:auto;left:0}.remix-yt{gap:8px}.remix-yt input{width:100%}}
      .remix-yt :is(button,select,input):is(:hover,:focus-visible){outline:2px solid #5ecbff;outline-offset:-2px}
    `;
    document.head.append(style);
    translate(document.body);
    watchArt(document.body);
    new MutationObserver(records=>{
      let changed=false;
      const roots=new Set();
      for(const m of records){
        if(!m.target.isConnected) continue;
        if(m.type==='attributes' && m.attributeName==='src'){
          // watchArt also resets candidates when Vela recycles a node.
          if(m.target.style.objectFit==='cover')changed=true;
          watchArt(m.target);
        }
        else if(m.type==='attributes'){
          if(m.attributeName==='aria-selected' || m.attributeName==='aria-hidden') changed=true;
          else attrs(m.target);
        }
        else if(m.type==='characterData') translateText(m.target);
        else {
          changed=true;
          for(const n of m.removedNodes){
            if(n.nodeType!==1 || n.isConnected)continue;
            const forget=img=>{warming.unobserve(img);observedArt.delete(img);};
            if(n.tagName==='IMG')forget(n);else n.querySelectorAll('img').forEach(forget);
          }
          for(const n of m.addedNodes) if(n.isConnected) roots.add(n);
        }
      }
      for(const n of roots) {
        let p=n.parentNode;
        while(p && !roots.has(p)) p=p.parentNode;
        if(!p){translate(n);watchArt(n);}
      }
      if(changed) schedule();
    }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','placeholder','title','src','aria-selected','aria-hidden']});
    window.addEventListener('popstate',schedule);
    window.navigation?.addEventListener('currententrychange',schedule);
    window.addEventListener('pageshow',schedule);
    window.addEventListener('resize',schedule,{passive:true});
    document.addEventListener('visibilitychange',()=>document.hidden?stopBanner():schedule());
    document.addEventListener('error',e=>settleArt(e.target,true),true);
    document.addEventListener('load',e=>{
      settleArt(e.target,false);
      // Poster completion needs no full page pass, even in a long grid.
      if(e.target?.style?.objectFit==='cover' && !e.target.src?.includes('vb='))schedule();
    },true);
    document.addEventListener('scroll',()=>{if(observed) schedule();},{capture:true,passive:true});
    schedule();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot,{once:true}); else boot();
})();
