/* ============================ FILME (Reiter „Filme“, Chris 28.12.2026) ============================
   Eigene Datei, damit index.html schlank bleibt. Daten: filme.json (Chris' IMDb-Exporte, per scripts/filme-csv.mjs gebaut)
   und /api/ranking/filme (Streaming in Deutschland und Rotten Tomatoes, vom Server selten geholt, siehe src/lib/ranking/filme.ts).
   Schon bewertete Titel gelten als gesehen. Fit = Prognose aus den eigenen Noten (siehe personModell), kein Claude-Aufruf. */
(function(){
{const st=document.createElement('style');st.textContent='.nsel{background:var(--panel,#121a2b);color:inherit;border:1px solid var(--line,#2a3550);border-radius:6px;padding:3px 4px;font:inherit;min-width:48px}';document.head.appendChild(st);}
const FS={nf:'Netflix',prime:'Prime',rtl:'RTL+'};
state.filmF=Object.assign({ansicht:'empf',stimmung:'egal',dauer:'egal',versatz:0,wo:'auto',art:'alle',genre:'alle',sort:'score',liste:'alle',n:40},state.filmF||{});
const num=x=>x==null?null:Number(x);
const f1=x=>x==null?'–':x.toFixed(1).replace('.',',');
const mittel=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;

/* Prognose je Person (Chris 28.12.: Fit für ihn, Fit für Ramona, Hype; Horror nicht als Genre abstrafen).
   Qualität: Gerade Note ~ a + b * IMDb aus den eigenen Noten. Genre-Schnitte fließen nur als Abweichung von dieser Geraden ein, ein Genre
   mit vielen schwachen Filmen (Horror) wird also nicht bestraft, solange die Noten zur IMDb-Wertung passen. Dazu Schlagwörter (TMDB),
   Regie, Art. Häufigkeit zählt als Vorliebe („Lust“, 15 von 100 Punkten): wer viel Horror schaut, mag Horror.
   Ramona: bis 15 eigene Noten gilt Chris' Modell, mit breitem Unsicherheitsband (±25, schrumpft mit jeder Note). */
const MIN_EIGEN=15,GEMEINSAM_GEWICHT=0.4;
/* Chris 28.12.: „Sie mag einfach keine Tarantino-Filme“, die 8 für Once Upon a Time in Hollywood ist allein seine Note. Für Regisseure hier zählen Chris' Noten
   nicht in Ramonas Modell, und ihr Fit bekommt einen Abzug (Note −2,5). Weitere nur mit Chris' Aussage ergänzen. */
const RAMONA_NICHT={regie:['Quentin Tarantino']};
const ramonaNicht=f=>!!f.d&&RAMONA_NICHT.regie.some(r=>f.d.includes(r));
/* bew: Einträge { …Film, _v: Note, _w: Gewicht }. Chris: alle seine Noten mit Gewicht 1. Ramona: ihre eigenen mit 1, dazu Chris' Noten für Titel, die sie
   nicht selbst bewertet hat, mit 0,4 (Chris 28.12.: die alten Noten sind meist gemeinsame, etwa 60 zu 40 für ihn). Ihre eigenen verschieben den Wert nach und nach. */
const wm=(a,w)=>{let s=0,t=0;a.forEach((x,i)=>{s+=x*w[i];t+=w[i];});return t?s/t:null;};
function personModell(bew,tags,neg){
  const n=bew.length,nw=bew.reduce((t,f)=>t+f._w,0);
  const xs=bew.filter(f=>f.ri!=null);
  const mv=wm(bew.map(f=>f._v),bew.map(f=>f._w))||6;
  let a=mv,b=0;
  if(xs.length>=10){const w=xs.map(f=>f._w),mx=wm(xs.map(f=>f.ri),w),my=wm(xs.map(f=>f._v),w);let sxx=0,sxy=0;xs.forEach(f=>{sxx+=f._w*(f.ri-mx)**2;sxy+=f._w*(f.ri-mx)*(f._v-my);});
    b=sxx?Math.max(0,Math.min(1.6,sxy/sxx)):0;a=my-b*mx;}
  const lin=f=>f.ri!=null?a+b*f.ri:mv;
  const res=f=>f._v-lin(f);
  /* „Nicht meins“ (Chris 28.12.): jeder Klick zählt wie eine halbe schwache Note (−1,5 unter der Erwartung) für Genre und Regie; einzelne Klicks bewegen kaum etwas, mehrere schon */
  const gruppe=(schl,minN,k,mitNeg)=>{const m={};bew.forEach(f=>schl(f).forEach(x=>{(m[x]=m[x]||[]).push([res(f),f._w]);}));
    if(mitNeg)(neg||[]).forEach(f=>schl(f).forEach(x=>{(m[x]=m[x]||[]).push([-1.5,0.5]);}));
    const out={};Object.entries(m).forEach(([x,r])=>{const t=r.reduce((u,y)=>u+y[1],0);if(t>=minN)out[x]={e:wm(r.map(y=>y[0]),r.map(y=>y[1]))*t/(t+k),n:t};});return out;};
  const genre=gruppe(f=>f.g,4,8,true),regie=gruppe(f=>f.d?f.d.split(',').map(x=>x.trim()):[],2,3,true),art=gruppe(f=>[f.typ],10,6);
  const kw=gruppe(f=>(tags[f.id]||[]).map(String),4,6);
  const anteil={};bew.forEach(f=>f.g.forEach(g=>{anteil[g]=(anteil[g]||0)+f._w;}));
  const lust=f=>f.g.length&&nw?mittel(f.g.map(g=>Math.min(1,(anteil[g]||0)/nw/0.3))):0.3;
  return {n,
    vorher(f,tk){
      /* Genres, die viel geschaut werden (ab 12 % der Titel, bei Chris z. B. Horror, Thriller, Drama), sind Vorliebe und keine Abwertung: ihr Noten-Schnitt fließt nicht in die Note ein */
      const gs=f.g.filter(g=>(anteil[g]||0)/Math.max(1,nw)<0.12).map(g=>genre[g]).filter(Boolean),rs=(f.d?f.d.split(',').map(x=>x.trim()):[]).map(d=>regie[d]).filter(Boolean);
      const ks=(tk||[]).map(i=>({i,k:kw[String(i)]})).filter(x=>x.k).sort((p,q)=>Math.abs(q.k.e)-Math.abs(p.k.e)).slice(0,3);
      const eg=gs.length?mittel(gs.map(x=>x.e)):0,er=rs.length?mittel(rs.map(x=>x.e)):0,ek=Math.max(-1.5,Math.min(1.5,ks.reduce((t,x)=>t+x.k.e,0)));
      const ea=art[f.typ]?art[f.typ].e:0;
      const pred=Math.max(1,Math.min(10,lin(f)+0.5*eg+0.8*er+0.9*ek+0.4*ea));
      return {pred,lust:lust(f),ks};
    }};
}
function modell(liste,tags,namen,neg){
  const eigR=f=>f.ra!=null&&!f.rm;const bewC=liste.filter(f=>f.r!=null),bewR=liste.filter(eigR);
  const C=personModell(bewC.map(f=>Object.assign({},f,{_v:f.r,_w:1})),tags,neg);
  const R=personModell(liste.filter(f=>eigR(f)||(f.r!=null&&!ramonaNicht(f))).map(f=>eigR(f)?Object.assign({},f,{_v:f.ra,_w:1}):Object.assign({},f,{_v:f.r,_w:GEMEINSAM_GEWICHT})),tags);
  const kwName=i=>namen&&namen[String(i)]||null;
  const aus=(P,f,tk,eigen,nEig)=>{
    const v=P.vorher(f,tk),fit=Math.max(0,Math.min(100,Math.round((v.pred-3)/6*85+v.lust*15)));
    const band=eigen?Math.max(4,Math.round(12.5*Math.sqrt(MIN_EIGEN/(nEig+MIN_EIGEN)))):Math.round(10+15*Math.sqrt(MIN_EIGEN/(nEig+MIN_EIGEN)));
    return {fit,pred:v.pred,band,sicher:eigen,
      gruende:v.ks.map(x=>`${kwName(x.i)||'Schlagwort'} ${x.k.e>=0?'+':'−'}${Math.abs(x.k.e).toFixed(1).replace('.',',')}`)};};
  const hype=f=>{const v=f.v||0,sicht=Math.min(1,Math.log10(Math.max(10,v))/6.2);const alter=f.y?Math.max(0,1-(new Date().getFullYear()-f.y)/8):0.3;return Math.round(60*sicht+40*alter);};
  return {gesamt:mittel(bewC.map(f=>f.r))||6,nC:bewC.length,nR:bewR.length,
    chris:(f,tk)=>aus(C,f,tk,true,bewC.length),
    ramona:(f,tk)=>{const c=aus(R,f,tk,bewR.length>=MIN_EIGEN,bewR.length);
      if(!eigR(f)&&ramonaNicht(f)){c.pred=Math.max(1,c.pred-2.5);c.fit=Math.max(0,c.fit-30);c.gruende.unshift('Regie, die sie nicht mag −2,5');}
      return c;},
    hype};
}
/* Empfehlungen (Chris 28.12.): Was ihr noch nicht gesehen habt, nach Stimmung, Zeit und Abo gefiltert; oben drei Vorschläge für heute Abend.
   Gemeinsamer Wert für die Vorschläge = halb Mittel, halb der schwächere von beiden (damit keiner überstimmt wird), dazu etwas Hype.
   Horror nur, wenn er gut ist (IMDb ab 6,3 und Fit ab 55): schlechter Horror ist genau das, was euch enttäuscht. */
const STIMMUNGEN=[['egal','Egal',null],['horror','Horror',['Horror']],['gruselig','Spannend',['Mystery','Thriller','Krimi']],['lustig','Lustig',['Komödie']],['herzlich','Herzlich',['Animation','Familienfilm','Liebesfilm']],['action','Action & Abenteuer',['Action','Abenteuer','Fantasy','Science-Fiction']],['kopf','Kopfkino',['Mystery','Thriller','Science-Fiction','Krimi']]];
const DAUERN=[['egal','Egal'],['100','bis 100 Min.'],['130','bis 130 Min.'],['serie','Serie']];
const fitFarbe=v=>v>=70?'var(--green)':v>=50?'var(--gold)':'var(--red)';
const dgText=d=>!d?'':d.length===4?'ca. '+d:d.slice(8,10)+'.'+d.slice(5,7)+'.'+d.slice(0,4);
const dgZahl=d=>!d?0:Date.parse(d.length===4?d+'-07-01':d)||0;
const heute=()=>new Date().toISOString().slice(0,10);
{const st=document.createElement('style');st.textContent='.fpos{width:46px;height:69px;object-fit:cover;border-radius:4px;float:left;margin-right:10px;background:#1b2438;display:block}.fpos.gross{width:92px;height:138px;margin-right:12px}.filmreiter{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.filmreiter .chip{font-size:15px;padding:8px 14px}.filmreiter .chip small{opacity:.7;margin-left:4px}@media(max-width:700px){.fpos{width:38px;height:57px}.filmreiter .chip{flex:1;text-align:center}}';document.head.appendChild(st);}

/* Score 1 bis 10 (Chris 28.12.): (2·Chris + 2·Ramona + IMDb + Rotten Tomatoes/10) / 6. Fehlt eine Note, steht dort die Prognose;
   fehlt IMDb oder Rotten Tomatoes, wird nur durch die vorhandenen Gewichte geteilt. echt = beide haben wirklich bewertet. */
function scoreVon(f,fit,w){
  /* Wer bewertet hat, zählt mit seiner Note doppelt; wer nicht bewertet hat, fällt einfach raus (Chris 28.12.). Nur wenn noch keiner bewertet hat, stehen die Prognosen beider da. */
  const hatC=f.r!=null,hatR=f.ra!=null,echt=hatC||hatR;
  const c=hatC?f.r:fit(f,'chris').pred,r=hatR?f.ra:fit(f,'ramona').pred;
  const t=[];const fehlt=[];
  if(echt){if(hatC)t.push([f.r,2]);if(hatR)t.push([f.ra,2]);}else t.push([c,2],[r,2]);
  if(f.ri!=null)t.push([f.ri,1]);else fehlt.push('IMDb');
  if(w&&w.rt!=null)t.push([w.rt/10,1]);else fehlt.push('Rotten Tomatoes');
  const g=t.reduce((s,x)=>s+x[1],0);
  return {wert:t.reduce((s,x)=>s+x[0]*x[1],0)/g,echt,hatC,hatR,fehlt,c,r,g};
}
/* Ältere Tipp-Texte wurden mitten im Wort bei 280 Zeichen abgeschnitten: am Wortende kürzen und „…“ anhängen */
function kurzText(t){t=(t||'').trim();if(t.length<279||/[.!?…»"]$/.test(t))return t;const k=t.slice(0,t.length-1),i=k.lastIndexOf(' ');return (i>140?k.slice(0,i):k).replace(/[\s,;:.\-–]+$/,'')+'…';}
function bildHtml(f,gross){const p=((state.filmServer&&state.filmServer.bilder)||{})[f.id]||f.p;return p?`<img class="fpos${gross?' gross':''}" src="https://image.tmdb.org/t/p/${gross?'w185':'w92'}${esc(p)}" loading="lazy" decoding="async" alt="">`:`<div class="fpos${gross?' gross':''}"></div>`;}


/* Export plus eigene Abweichungen/neue Titel (Sammlung filme-eigen), dieselbe Regel wie filmeZusammen() in src/lib/ranking/filme.ts */
function zusammen(basis,eigen){
  const uebernommen=f=>f.r!=null&&!ramonaNicht(f);
  const m=new Map(basis.map(f=>[f.id,Object.assign({},f,{ra:uebernommen(f)?f.r:null,rm:uebernommen(f)?1:0})]));
  Object.values(eigen).forEach(e=>{
    const f=m.get(e.id)||(e.t?{id:e.id,t:e.t,y:e.y??null,typ:e.typ||'f',g:e.g||[],r:null,ra:null,ri:e.ri??null,v:e.v??null,d:e.d||'',min:e.min??null,dg:e.dg}:null);
    if(!f)return;
    if('chris' in e){f.r=e.chris??null;if(f.rm&&!('ramona' in e)){f.ra=f.r;if(f.r==null)f.rm=0;}}
    if('ramona' in e){f.ra=e.ramona??null;f.rm=0;}
    if(e.dg&&(!f.dg||f.dg.length===4))f.dg=e.dg;
    if(e.dgx)f.dg=e.dgx;
    if(e.w!==undefined){if(e.w)f.w=1;else delete f.w;}
    if(e.wf)f.wf=e.wf;
    m.set(e.id,f);
  });
  return [...m.values()];
}
const gesehenIst=f=>f.r!=null||f.ra!=null;
function neuBerechnen(){state.filmListe.filme=zusammen(state.filmBasis,state.filmEigen);const T=(state.filmServer&&state.filmServer.tags)||{};state.filmTags=T.tags||{};const neg=((state.filmServer&&state.filmServer.tipps)||[]).filter(t=>state.filmEigen[t.imdb]&&state.filmEigen[t.imdb].nm).map(t=>({g:t.g||[],d:'',typ:t.typ,ri:t.va}));state.filmModell=modell(state.filmListe.filme,state.filmTags,T.namen||{},neg);state.filmCache=new Map();}
async function filmLaden(){
  state.filmLaedt=true;
  try{
    const [a,b,e]=await Promise.all([
      fetch('/game-ranking/filme.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():null),
      fetch('/api/ranking/filme',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null),
      DB.collection('filme-eigen').limit(5000).get().then(q=>q.docs.map(d=>d.data())).catch(()=>[])]);
    if(!a)throw 0;
    state.filmBasis=a.filme;state.filmEigen=Object.fromEntries(e.map(x=>[x.id,x]));
    state.filmListe={stand:a.stand,filme:[]};state.filmServer=b||{filme:{},stand:null,schluessel:{},ladeFehler:1};neuBerechnen();if(b&&b.laeuft&&state.tab==='filme')filmPoll();
  }catch(e){state.filmListe=null;}
  state.filmLaedt=false;if(state.tab==='filme')render();
}
let filmPollt=false;
/* Ein einziger Abfrage-Lauf, solange der Server holt. Zeichnet nur neu, wenn sich etwas geändert hat und gerade nichts getippt oder gewählt wird (sonst verschwindet der Suchtext). */
async function filmPoll(){
  if(filmPollt)return;filmPollt=true;
  try{
    let letzte='';
    for(let i=0;i<100&&state.tab==='filme';i++){
      await new Promise(r=>setTimeout(r,6000));
      try{
        const r=await fetch('/api/ranking/filme',{credentials:'same-origin'});if(!r.ok)continue;const b=await r.json();
        const sig=JSON.stringify([b.laeuft,b.stand,b.status,Object.keys(b.bilder||{}).length,Object.keys(b.filme||{}).length,(b.tipps||[]).length]);
        if(sig!==letzte){letzte=sig;state.filmServer=b;neuBerechnen();
          const a=document.activeElement;const tippt=a&&a.closest&&a.closest('#main')&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName);
          if(state.tab==='filme'&&!tippt)render();}
        if(!b.laeuft){state.filmServer=b;if(state.tab==='filme'){const a=document.activeElement;if(!(a&&a.closest&&a.closest('#main')&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)))render();}return;}
      }catch(e){}
    }
  }finally{filmPollt=false;}
}
async function filmNeu(){
  if(state.filmNeuBusy)return;state.filmNeuBusy=true;
  try{
    const r=await fetch('/api/ranking/filme',{method:'POST',credentials:'same-origin'});
    if(r.status===401||r.status===403||r.redirected){toast('Sitzung abgelaufen: bitte die Seite neu laden und anmelden.');return;}
    const j=await r.json().catch(()=>null);
    if(!r.ok||!j){toast('Der Server hat nicht geantwortet (Fehler '+r.status+'). Bitte später nochmal versuchen.');return;}
    const t={'kein-schluessel':'Auf dem Server fehlt der TMDB-Schlüssel (TMDB_API_KEY) und der OMDb-Schlüssel (OMDB_API_KEY): es gibt nichts zu holen.',laeuft:'Der Server holt schon Daten (Plakate, Wertungen, Tipps). Die Seite aktualisiert sich selbst.',gestartet:'Der Server holt jetzt Plakate, Wertungen und Tipps. Das dauert einige Minuten, die Seite aktualisiert sich selbst.',frisch:'Alles ist frisch, es gibt nichts Neues zu holen.'}[j.status];
    toast(t||'Fertig');
    if(j.status==='gestartet'||j.status==='laeuft'){state.filmServer=state.filmServer||{};state.filmServer.laeuft=true;render();filmPoll();}
  }catch(e){toast('Keine Verbindung zum Server, bitte nochmal versuchen.');}
  finally{state.filmNeuBusy=false;}
}

function wo(f){
  if(f._w)return f._w;
  const e=(state.filmServer.filme||{})[f.id];
  if(!e)return null;
  return {nf:e.nf,prime:e.prime,rtl:e.rtl,rt:e.rt,imdb:e.imdb,tmdb:e.tmdb};
}
const abo=w=>!!w&&(w.nf||w.prime||w.rtl);
function badges(w){
  if(!w)return '<span class="small" title="Noch nicht geprüft">–</span>';
  const b=Object.entries(FS).filter(([k])=>w[k]).map(([k,t])=>`<span class="tag" style="border-color:var(--green);color:var(--green)">${t}</span>`).join('');
  return b||(w.tmdb==null?'<span class="small" title="TMDB kennt den Titel nicht">unbekannt</span>':'<span class="small" title="Weder Netflix noch Prime noch RTL+ in Deutschland im Abo (Leihen und Kaufen zählt nicht)">nicht im Abo</span>');
}
const nsel=(f,wer,val,rm)=>`<select class="nsel"${rm?' style="font-style:italic;opacity:.75" title="Von Chris übernommen, wird durch eine eigene Note ersetzt"':''} data-act="filmnote" data-id="${esc(f.id)}" data-wer="${wer}"${f._w?` data-tmdb="${f._w.tmdb||''}" data-typ="${f.typ}"`:''} aria-label="Note ${wer==='chris'?'Chris':'Ramona'}"><option value="">–</option>${[10,9,8,7,6,5,4,3,2,1].map(n=>`<option value="${n}"${val===n?' selected':''}>${n}</option>`).join('')}</select>`;
const aktion=f=>f._w?`<button class="btn sm" data-act="filmwl" data-id="${esc(f.id)}" data-tmdb="${f._w.tmdb||''}" data-typ="${f.typ}">+ Merkliste</button> <button class="btn sm" data-act="filmnein" data-id="${esc(f.id)}" title="Dauerhaft ausblenden">Nicht meins</button>`:f.w&&!gesehenIst(f)?`<select class="nsel" data-act="filmliste" data-id="${esc(f.id)}" aria-label="Liste" title="Auf welcher Liste">${[['chris','Chris'],['ramona','Ramona'],['beide','Gemeinsam']].map(([k,t])=>`<option value="${k}"${(f.wf||'chris')===k?' selected':''}>${t}</option>`).join('')}</select> <button class="btn sm" data-act="filmrunter" data-id="${esc(f.id)}" title="Von der Merkliste nehmen">✕</button>`:'';
const rtCell=w=>w&&w.rt!=null?`<b style="color:${w.rt>=75?'var(--green)':w.rt>=60?'var(--gold)':'var(--red)'}">${w.rt} %</b>`:'<span class="small">–</span>';
const noteFarbe=n=>n>=8?'var(--green)':n>=6?'var(--gold)':'var(--red)';

/* Filmrückblick (Chris 28.12.): je Jahr aus dem Gesehen-Datum der Noten (nur echte Daten, Sammel-Nachträge zählen nicht). */
const MONATE=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
const notePaar=f=>f.r!=null&&f.ra!=null?(f.r+f.ra)/2:(f.r!=null?f.r:f.ra);
function rueckJahre(L){const c={};L.filter(gesehenIst).forEach(f=>{if(f.dg&&f.dg.length===10){const j=f.dg.slice(0,4);c[j]=(c[j]||0)+1;}});return Object.keys(c).filter(j=>c[j]>=10).sort().reverse();}
function rueckblick(L,jahr){
  const T=L.filter(f=>gesehenIst(f)&&f.dg&&f.dg.length===10&&f.dg.slice(0,4)===jahr);
  if(!T.length)return '<div class="card mt"><p class="small">Für dieses Jahr gibt es noch keine bewerteten Titel mit Datum.</p></div>';
  const fl=T.filter(f=>f.typ==='f'),se=T.filter(f=>f.typ==='s');
  const min=fl.reduce((t,f)=>t+(f.min||0),0),std=Math.round(min/60);
  const haeufig=(fn,mind)=>{const m={};T.forEach(f=>fn(f).forEach(x=>{m[x]=(m[x]||0)+1;}));return Object.entries(m).filter(e=>e[1]>=mind).sort((a,b)=>b[1]-a[1]);};
  const gen=haeufig(f=>f.g,1).slice(0,5),reg=haeufig(f=>f.d?f.d.split(',').map(x=>x.trim()).filter(Boolean):[],2).slice(0,3);
  const mo=Array(12).fill(0);T.forEach(f=>{mo[Number(f.dg.slice(5,7))-1]++;});const mx=Math.max(...mo),top=mo.indexOf(mx);
  const sortiert=[...T].sort((a,b)=>notePaar(b)-notePaar(a)||(b.ri||0)-(a.ri||0));
  const best=sortiert.slice(0,5),flop=sortiert.filter(f=>notePaar(f)<=5).slice(-3).reverse();
  const mitR=T.filter(f=>f.r!=null&&f.ri!=null);
  const tipp=[...mitR].sort((a,b)=>(b.r-b.ri)-(a.r-a.ri))[0],enttaeuscht=[...mitR].sort((a,b)=>(a.r-a.ri)-(b.r-b.ri))[0];
  const avgC=mittel(T.filter(f=>f.r!=null).map(f=>f.r)),avgI=mittel(mitR.map(f=>f.ri));
  const horror=T.filter(f=>f.g.includes('Horror')).length,zehn=T.filter(f=>f.r===10).length,frisch=T.filter(f=>f.y===Number(jahr)).length;
  const kachel=(z,t,u)=>`<div class="card" style="flex:1;min-width:150px;text-align:center"><div style="font:700 40px/1 var(--disp);color:var(--gold)">${z}</div><div class="small" style="margin-top:4px">${t}</div>${u?`<div class="small" style="opacity:.7">${u}</div>`:''}</div>`;
  const titel=f=>`<a href="https://www.imdb.com/title/${esc(f.id)}/" target="_blank" rel="noopener"><b>${esc(f.t)}</b></a>`;
  const reihe=(l,gross)=>l.map((f,i)=>`<div style="display:flex;gap:10px;align-items:center;margin:8px 0">${bildHtml(f,false)}<div style="min-width:0"><div class="small">${gross?'Platz '+(i+1):''}</div>${titel(f)} <span class="small">${f.y||''}</span><div class="small">Chris ${f.r??'–'} · Ramona ${f.ra??'–'}${f.rm?' (übernommen)':''} · IMDb ${f1(f.ri)}</div></div></div>`).join('');
  return `<div class="card mt"><h2 style="margin:0">Euer Filmjahr ${esc(jahr)}</h2><div class="small">Nach dem Datum, an dem ihr bewertet habt.</div></div>
  <div class="mt" style="display:flex;gap:12px;flex-wrap:wrap">${kachel(fl.length,'Filme',std?`ca. ${std} Stunden Filmzeit`:'')}${kachel(se.length,'Serien','')}${kachel(zehn,'Zehner','volle Punktzahl')}${kachel(f1(avgC),'Chris\' Schnitt',`IMDb bei denselben Titeln ${f1(avgI)}`)}${kachel(frisch,`Aus ${esc(jahr)}`,'im selben Jahr erschienen')}${kachel(horror,'Horror','Titel im Jahr')}</div>
  <div class="mt" style="display:flex;gap:14px;flex-wrap:wrap">
    <div class="card" style="flex:1;min-width:300px"><h3 style="margin:0 0 6px">Die Besten</h3>${reihe(best,true)}</div>
    <div class="card" style="flex:1;min-width:300px"><h3 style="margin:0 0 6px">Die Enttäuschungen</h3>${flop.length?reihe(flop,false):'<p class="small">Keine Note bis 5: ein starkes Jahr.</p>'}
      ${tipp&&tipp.r-tipp.ri>=1?`<h3 style="margin:14px 0 6px">Geheimtipp des Jahres</h3><div class="small">Viel besser als die IMDb-Note:</div>${reihe([tipp],false)}`:''}
      ${enttaeuscht&&enttaeuscht.ri-enttaeuscht.r>=1?`<h3 style="margin:14px 0 6px">Größte Abweichung nach unten</h3><div class="small">Viel schlechter als die IMDb-Note:</div>${reihe([enttaeuscht],false)}`:''}</div>
    <div class="card" style="flex:1;min-width:300px"><h3 style="margin:0 0 6px">Was ihr geschaut habt</h3>
      <div class="small">Lieblingsgenres</div>${gen.map(([g,n])=>`<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="width:110px">${esc(g)}</span><div style="height:10px;border-radius:5px;background:var(--gold);width:${Math.round(n/gen[0][1]*100)}px"></div><span class="small">${n}</span></div>`).join('')}
      ${reg.length?`<div class="small" style="margin-top:10px">Regie, die ihr mehrfach gesehen habt</div>${reg.map(([g,n])=>`<div>${esc(g)} <span class="small">${n}×</span></div>`).join('')}`:''}
      <div class="small" style="margin-top:10px">Monate (stärkster: ${MONATE[top]}, ${mx} Titel)</div>
      <div style="display:flex;gap:4px;align-items:flex-end;height:70px;margin-top:4px">${mo.map((n,i)=>`<div title="${MONATE[i]}: ${n}" style="flex:1;text-align:center"><div style="height:${Math.round(n/mx*54)}px;background:${i===top?'var(--gold)':'var(--blue,#4a8cff)'};border-radius:3px 3px 0 0"></div><div class="small" style="font-size:10px">${MONATE[i][0]}</div></div>`).join('')}</div></div>
  </div>`;
}

window.renderFilme=function(){
  if(!SERVER){$('#main').innerHTML='<div class="card"><h2>Filme</h2><p class="sub">Der Film-Reiter läuft nur unter game-rankings.duckdns.org.</p></div>';return;}
  if(state.filmListe===undefined&&!state.filmLaedt)filmLaden();
  if(!state.filmListe){$('#main').innerHTML=`<div class="card"><h2>Filme</h2><p class="sub">${state.filmLaedt||state.filmListe===undefined?'lädt …':'Konnte nicht geladen werden. <a href="#" data-act="filmladen">Nochmal versuchen</a>'}</p></div>`;return;}
  const F=state.filmF,L=state.filmListe.filme,M=state.filmModell,S=state.filmServer;
  if(S.laeuft&&!filmPollt)setTimeout(filmPoll,0);
  if(!['empf','merk','gesehen','rueck'].includes(F.ansicht))F.ansicht='empf';
  const ans=F.ansicht;
  const gesehen=L.filter(gesehenIst),offen=L.filter(f=>!gesehenIst(f)&&f.w);
  const bekanntIds=new Set(L.map(f=>f.id));
  const tipps=((S.tipps)||[])  .filter(t=>!bekanntIds.has(t.imdb)&&!(state.filmEigen[t.imdb]&&state.filmEigen[t.imdb].nm)).map(t=>({id:t.imdb,t:t.t,y:t.y,typ:t.typ,g:t.g,ri:t.va,v:t.vc,d:'',min:null,r:null,txt:kurzText(t.txt),p:t.p,_w:{nf:t.nf,prime:t.prime,rtl:t.rtl,rt:t.rt,tmdb:t.tmdb},_kw:t.kw||[]}));
  const hatStreaming=Object.values(S.filme||{}).some(e=>e&&e.tmdb!=null)||tipps.length>0;
  const woEff=F.wo==='auto'?(ans==='empf'&&hatStreaming?'abo':'egal'):F.wo;
  const lauf=ans==='empf'||ans==='merk';
  const jahre=rueckJahre(L);if(ans==='rueck'&&!jahre.includes(F.jahr))F.jahr=jahre.includes('2025')?'2025':jahre[0]||'';
  const basis=ans==='merk'?offen:ans==='gesehen'||ans==='rueck'?gesehen:[...offen,...tipps];
  const tk=f=>f._kw||state.filmTags[f.id]||[];
  const fit=(f,wer)=>{const k=wer+f.id;let c=state.filmCache.get(k);if(!c){c=M[wer](f,tk(f));state.filmCache.set(k,c);}return c;};
  const ST=STIMMUNGEN.find(x=>x[0]===F.stimmung)||STIMMUNGEN[0];
  const horrorOk=f=>!f.g.includes('Horror')||((f.ri||0)>=6.3&&Math.min(fit(f,'chris').fit,fit(f,'ramona').fit)>=55);
  const wahr=(w,k)=>k==='egal'?true:k==='abo'?abo(w):!!(w&&w[k]);
  const passt=f=>{const w=wo(f);
    if(F.art!=='alle'&&f.typ!==F.art)return false;
    if(ans==='gesehen')return F.genre==='alle'||f.g.includes(F.genre);
    if(ans==='merk'&&(F.genre!=='alle'&&!f.g.includes(F.genre)||F.liste!=='alle'&&(f.wf||'chris')!==F.liste))return false;
    if(!wahr(w,woEff))return false;
    if(ans==='empf'){
      if(ST[2]&&!f.g.some(g=>ST[2].includes(g)))return false;
      if(F.dauer==='serie'?f.typ!=='s':F.dauer!=='egal'&&(f.typ==='s'||(f.min&&f.min>Number(F.dauer))))return false;
      if(!horrorOk(f))return false;}
    return true;};
  const sorts={score:f=>scoreVon(f,fit,wo(f)).wert,fc:f=>fit(f,'chris').fit,fr:f=>fit(f,'ramona').fit,hype:f=>M.hype(f),imdb:f=>f.ri??-1,rt:f=>{const w=wo(f);return w&&w.rt!=null?w.rt:-1;},jahr:f=>f.y||0,note:f=>f.r??-1,ramona:f=>f.ra??-1,stimmen:f=>f.v||0,zuletzt:f=>dgZahl(f.dg)};
  if(!lauf&&F.sort==='fc'&&false)F.sort='score';
  const sk=sorts[F.sort]?F.sort:'score';
  const gef=basis.filter(passt),sw=new Map(gef.map(f=>[f,sorts[sk](f)]));const list=gef.sort((a,b)=>sw.get(b)-sw.get(a));
  const sicht=list.slice(0,F.n);
  const genres=Object.entries(basis.reduce((m,f)=>{f.g.forEach(g=>m[g]=(m[g]||0)+1);return m;},{})).sort((a,b)=>b[1]-a[1]).slice(0,12);
  const zahl=k=>basis.filter(f=>wahr(wo(f),k)).length;
  const zeit=d=>d?new Date(d).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):null;
  const keine=!S.ladeFehler&&(!S.schluessel||!S.schluessel.tmdb);
  const nBild=Object.values(S.bilder||{}).filter(Boolean).length,nRt=Object.values(S.filme||{}).filter(e=>e&&e.rt!=null).length;
  const stt=S.status||{};
  const statusZeile=S.laeuft?`<b style="color:var(--gold)">Der Server holt gerade Daten …</b>`:stt.stand?`Abruf ${esc(zeit(stt.stand))}, ${stt.n} neu${stt.fehler&&stt.fehler.length?` · <span style="color:var(--red)">Problem: ${esc(stt.fehler.join('; '))}</span>`:''} · Plakate ${nBild}, RT ${nRt}`:'Noch kein Abruf („Streaming & Plakate holen“).';
  const hinweis=S.ladeFehler?`<p class="small" style="color:var(--red);margin:8px 0 0">Die Server-Daten (Streaming, Plakate, Tipps) konnten nicht geladen werden. <a href="#" data-act="filmladen">Nochmal versuchen</a></p>`:keine?`<p class="small" style="color:var(--gold);margin:8px 0 0">Streaming ist noch nicht angeschlossen: Auf dem Server fehlt der kostenlose TMDB-Schlüssel (TMDB_API_KEY). Bis dahin zeigt der Reiter nur deine Listen und IMDb-Noten.</p>`:(S.schluessel.omdb?'':`<p class="small" style="color:var(--gold);margin:8px 0 0">Rotten Tomatoes fehlt noch: Auf dem Server ist kein OMDb-Schlüssel (OMDB_API_KEY) eingetragen.</p>`);
  const BESCHR={empf:'Noch nicht gesehen, nach Score sortiert. Oben drei Vorschläge für heute Abend.',merk:'Eure Watchlist. Neue Titel über die Suche unten eintragen.',gesehen:`${gesehen.length} bewertete Titel. Note oder Datum lässt sich ändern.`,rueck:'Euer Filmjahr: was ihr geschaut und wie ihr bewertet habt (nach dem Datum der Note).'}[ans];
  const fOffen=F.fOffen===undefined?matchMedia('(min-width:900px)').matches:F.fOffen;
  const fKurz=[ans==='empf'&&F.dauer!=='egal'?DAUERN.find(x=>x[0]===F.dauer)[1]:'',lauf?{abo:'Irgendein Abo',nf:'Netflix',prime:'Prime',rtl:'RTL+',egal:'Wo egal'}[woEff]:'',F.art!=='alle'?(F.art==='f'?'Filme':'Serien'):'',F.genre!=='alle'&&ans!=='empf'?F.genre:'','Sortiert nach '+({score:'Score',fc:'Fit Chris',fr:'Fit Ramona',hype:'Hype',imdb:'IMDb',rt:'Rotten Tomatoes',note:'Chris',ramona:'Ramona',zuletzt:'Zuletzt gesehen',jahr:'Jahr',stimmen:'Bekanntheit'}[sk]||sk)].filter(Boolean).join(' · ');
  const kopf=`<div class="card dhead"><div class="big" style="color:var(--green)">${list.length}<small>TITEL</small></div>
    <div><h2>Filme & Serien</h2><div class="small">${esc(BESCHR)}</div>
    <div class="small" style="margin-top:4px">${statusZeile}</div>${hinweis}</div>
    <div class="kopfakt"><button class="btn sm" data-act="filmneu"${tipAttr('Holt fehlende Plakate, Rotten Tomatoes, Streaming und Tipps vom Server (dauert einige Minuten, der Server holt auch nachts von selbst)')}>${S.laeuft?'Läuft …':'Streaming & Plakate holen'}</button> <button class="btn sm" data-act="filmladen" title="Zeigt den aktuellen Stand vom Server, holt nichts Neues von außen">Anzeige aktualisieren</button></div></div>
    <div class="card mt"><div class="filmreiter">${[['empf','Empfehlungen',tipps.length+offen.length],['merk','Merkliste',offen.length],['gesehen','Schon gesehen',gesehen.length],['rueck','Rückblick','']].map(([k,t,n])=>fchip('filmF','fset','ansicht',k,`${t}<small>${n}</small>`,ans===k)).join('')}</div>
    ${ans==='rueck'?`<div class="chips" style="margin-top:10px"><span class="l">Jahr</span>${jahre.map(j=>fchip('filmF','fset','jahr',j,j,F.jahr===j)).join('')}</div></div>`:`${ans==='empf'?`<div class="chips" style="margin-top:10px"><span class="l">Lust auf</span>${STIMMUNGEN.map(([k,t])=>fchip('filmF','fset','stimmung',k,t,F.stimmung===k)).join('')}</div>`:''}
    <div class="acts" style="margin-top:8px"><button class="btn sm" data-act="filmfilter" aria-expanded="${fOffen}">${fOffen?'Weitere Filter ausblenden ▴':'Weitere Filter ▾'}</button><span class="small">${esc(fKurz)}</span></div>
    ${fOffen?`<div>${ans==='empf'?`<div class="chips" style="margin-top:6px"><span class="l">Zeit</span>${DAUERN.map(([k,t])=>fchip('filmF','fset','dauer',k,t,F.dauer===k)).join('')}</div>`:''}
    ${lauf?`<div class="chips" style="margin-top:6px"><span class="l">Wo</span>${[['abo','Irgendein Abo'],['nf','Netflix'],['prime','Prime'],['rtl','RTL+'],['egal','Egal']].map(([k,t])=>fchip('filmF','fset','wo',k,`${t} <span class="small">${zahl(k)}</span>`,woEff===k)).join('')}</div>`:''}
    ${ans==='merk'?`<div class="chips" style="margin-top:6px"><span class="l">Liste</span>${[['alle','Alle'],['chris','Chris'],['ramona','Ramona'],['beide','Gemeinsam']].map(([k,t])=>fchip('filmF','fset','liste',k,`${t} <span class="small">${k==='alle'?offen.length:offen.filter(f=>(f.wf||'chris')===k).length}</span>`,F.liste===k)).join('')}</div>`:''}
    <div class="chips" style="margin-top:6px"><span class="l">Art</span>${[['alle','Alle'],['f','Filme'],['s','Serien']].map(([k,t])=>fchip('filmF','fset','art',k,t,F.art===k)).join('')}</div>
    ${ans!=='empf'?`<div class="chips" style="margin-top:6px"><span class="l">Genre</span>${fchip('filmF','fset','genre','alle','Alle',F.genre==='alle')}${genres.map(([g,n])=>fchip('filmF','fset','genre',g,`${esc(g)} <span class="small">${n}</span>`,F.genre===g)).join('')}</div>`:''}
    <div class="chips" style="margin-top:6px"><span class="l">Sortieren</span>${[['score','Score','(2·Chris + 2·Ramona + IMDb + Rotten Tomatoes/10) / 6'],['fc','Fit Chris','Prognose aus Chris\' Noten'],['fr','Fit Ramona','Prognose aus Ramonas Noten'],['hype','Hype','Bekanntheit (IMDb-Stimmen) und wie neu der Titel ist'],['imdb','IMDb',''],['rt','Rotten Tomatoes',''],...(lauf?[]:[['note','Chris','Chris\' Note'],['ramona','Ramona','Ramonas Note'],['zuletzt','Zuletzt gesehen','Datum der Note']]),['jahr','Jahr',''],['stimmen','Bekanntheit','Zahl der IMDb-Stimmen']].map(([k,t,ti])=>fchip('filmF','fset','sort',k,t,sk===k,ti)).join('')}</div></div>`:''}</div>`}`;
  /* drei Vorschläge für heute Abend */
  const zusammenWert=f=>{const c=fit(f,'chris').fit,r=fit(f,'ramona').fit;return 0.5*(c+r)/2+0.5*Math.min(c,r)+0.1*M.hype(f);};
  let vorschlag='';
  if(ans==='empf'){
    const treffer=[...list].sort((a,b)=>zusammenWert(b)-zusammenWert(a));
    const start=(F.versatz*3)%Math.max(3,treffer.length),wahl=treffer.slice(start,start+3).concat(start+3>treffer.length?treffer.slice(0,start+3-treffer.length):[]).slice(0,3);
    const karte=(f,i)=>{const w=wo(f),c=fit(f,'chris'),r=fit(f,'ramona'),sc=scoreVon(f,fit,w);
      const wo_=Object.entries(FS).filter(([k])=>w&&w[k]).map(([,n])=>n).join(' · ');
      const warum=[...new Set([...c.gruende,...r.gruende])].slice(0,3);
      return `<div class="card" style="flex:1;min-width:280px">${bildHtml(f,true)}<div class="small">Vorschlag ${i+1} · Score <b style="color:var(--gold)">${f1(sc.wert)}</b>${sc.echt?'':' (Prognose)'}</div><h3 style="margin:4px 0"><a href="https://www.imdb.com/title/${esc(f.id)}/" target="_blank" rel="noopener">${esc(f.t)}</a> <span class="small">${f.y||''}${f.typ==='s'?' · Serie':''}</span></h3>
      <div class="small">${esc(f.g.join(', '))}${f.min?' · '+f.min+' min':''}</div>
      ${wo_?`<div class="tags" style="margin:8px 0"><span class="tag" style="border-color:var(--green);color:var(--green)">${esc(wo_)}</span></div>`:''}
      <div class="small">Fit Chris <b style="color:${fitFarbe(c.fit)}">${c.fit}</b> · Fit Ramona <b style="color:${r.sicher?fitFarbe(r.fit):'var(--muted,#8a96ad)'}">${r.fit}</b>${r.sicher?'':' (unsicher)'} · IMDb ${f1(f.ri)}${w&&w.rt!=null?' · Rotten Tomatoes '+w.rt+' %':''}</div>
      ${f.txt?`<p class="small" style="margin:8px 0 0">${esc(f.txt)}</p>`:''}${warum.length?`<p class="small" style="margin:6px 0 0">Passt wegen: ${esc(warum.join(', '))}</p>`:''}<div style="clear:both"></div></div>`;};
    vorschlag=`<div class="acts mt"><b>Heute Abend: drei Vorschläge</b><button class="btn sm" data-act="filmnoch">Noch drei</button><span class="small">${treffer.length} passende Titel</span></div>
      <div class="mt" style="display:flex;gap:14px;flex-wrap:wrap">${wahl.map(karte).join('')||`<div class="card"><p class="small">Nichts gefunden. ${hatStreaming?'Die Filter sind zu eng (oder alles Passende habt ihr schon gesehen).':'Streaming-Daten fehlen noch: oben „Streaming & Plakate holen“. Bis dahin sind nur eure Merkliste und der Filter „Wo: Egal“ da.'}</p></div>`}</div>`;
  }
  const fitZelle=(f,wer)=>{const c=fit(f,wer);const warum=`Prognose Note ${f1(c.pred)} (${wer==='ramona'&&!c.sicher?'noch aus Chris\' Modell, Ramona hat erst '+M.nR+' eigene Noten':'aus '+(wer==='chris'?M.nC:M.nR)+' Noten'})${c.gruende.length?'\nSchlagwörter: '+c.gruende.join(', '):''}`;
    return `<td class="n"${tipAttr(warum)}><b style="font:700 22px/1 var(--disp);color:${c.sicher?fitFarbe(c.fit):'var(--muted,#8a96ad)'}">${c.fit}</b><div class="small">${c.sicher?'±'+c.band:'± '+c.band+' (unsicher)'}</div></td>`;};
  const scoreZelle=f=>{const w=wo(f),s=scoreVon(f,fit,w);
    const tip=`Score = (${s.echt?[s.hatC?`2·Chris ${f1(s.c)}`:'',s.hatR?`2·Ramona ${f1(s.r)}`:''].filter(Boolean).join(' + '):`2·Chris ${f1(s.c)} (Prognose) + 2·Ramona ${f1(s.r)} (Prognose)`} + IMDb ${f1(f.ri)} + Rotten Tomatoes ${w&&w.rt!=null?f1(w.rt/10):'–'}) / ${s.g}${s.fehlt.length?'\nFehlt: '+s.fehlt.join(', ')+' (zählt nicht mit)':''}${s.echt&&!(s.hatC&&s.hatR)?'\nNur '+(s.hatC?'Chris':'Ramona')+' hat bewertet, die andere Stimme fällt weg.':''}${s.echt?'':'\nNoch keiner hat bewertet: der Wert ist eine Prognose.'}`;
    return `<td class="n"${tipAttr(tip)}><b style="font:700 22px/1 var(--disp);color:${s.echt?noteFarbe(s.wert):'var(--muted,#8a96ad)'}">${f1(s.wert)}</b><div class="small">${s.echt?'':'Prognose'}</div></td>`;};
  const zeile=f=>{const w=wo(f);
    return `<tr><td style="min-width:240px">${bildHtml(f)}<a href="https://www.imdb.com/title/${esc(f.id)}/" target="_blank" rel="noopener"><b>${esc(f.t)}</b></a> <span class="small">${f.y||''}${f.typ==='s'?' · Serie':''}</span>
      ${f.txt?`<div class="small" style="max-width:520px">${esc(f.txt)}</div>`:''}<div class="small">${esc(f.g.join(', '))}${f.d?' · '+esc(f.d):''}${f.min?' · '+f.min+' min':''}</div></td>
      ${scoreZelle(f)}${fitZelle(f,'chris')}${fitZelle(f,'ramona')}<td class="n"><b>${M.hype(f)}</b></td>
      <td class="n">${f1(f.ri)}<div class="small">${f.v?Math.round(f.v/1000)+'k':''}</div></td><td class="n">${rtCell(w)}</td>
      ${lauf?`<td>${badges(w)}</td>`:''}<td class="n">${nsel(f,'chris',f.r)}</td><td class="n">${nsel(f,'ramona',f.ra,f.rm)}</td>
      ${lauf?'':`<td class="n">${f.dg&&f.dg.length===4?`<div class="small">${esc(dgText(f.dg))}</div>`:''}<input type="date" class="nsel" data-act="filmdatum" data-id="${esc(f.id)}" value="${f.dg&&f.dg.length===10?esc(f.dg):''}" aria-label="Gesehen am" title="Gesehen am ändern" style="max-width:130px"></td>`}<td>${aktion(f)}</td></tr>`;};
  const spalten=lauf?11:11;
  const tabelle=`<div class="scroll mt"><table><thead><tr><th>Titel</th><th class="n">Score</th><th class="n">Fit Chris</th><th class="n">Fit Ramona</th><th class="n">Hype</th><th class="n">${ans==='empf'?'IMDb/TMDB':'IMDb'}</th><th class="n">Rotten Tomatoes</th>${lauf?'<th>Wo (Deutschland)</th>':''}<th class="n">Chris</th><th class="n">Ramona</th>${lauf?'':'<th class="n">Gesehen</th>'}<th></th></tr></thead><tbody>
    ${sicht.map(zeile).join('')||`<tr><td colspan="${spalten}"><p class="small">${ans==='empf'&&!hatStreaming?'Noch keine Tipps: Sie kommen vom Server (oben „Streaming & Plakate holen“).':'Nichts mit diesen Filtern.'}</p></td></tr>`}</tbody></table></div>
    ${list.length>sicht.length?`<div class="acts mt"><button class="btn sm" data-act="filmmehr">Mehr zeigen (${list.length-sicht.length} weitere)</button></div>`:''}`;
  const such=`<div class="card mt"><div class="acts"><input id="filmQ" type="search" placeholder="Film oder Serie suchen und hinzufügen …" value="${esc(state.filmQ||'')}" style="flex:1;min-width:220px" ${S.schluessel&&S.schluessel.tmdb?'':'disabled'}><button class="btn sm gold" data-act="filmsuche"${S.schluessel&&S.schluessel.tmdb?'':' disabled'}>Suchen</button></div>
    ${S.schluessel&&S.schluessel.tmdb?'':'<p class="small">Die Suche braucht den TMDB-Schlüssel auf dem Server.</p>'}
    ${(state.filmTreffer||[]).map((t,i)=>`<div class="mcard" style="margin-top:8px;padding:8px"><div><b>${esc(t.t)}</b> <span class="small">${t.y||''}${t.typ==='s'?' · Serie':''}</span><div class="small" style="max-width:560px">${esc(t.txt)}</div></div>
      <div class="acts"><button class="btn sm" data-act="filmtreffer" data-i="${i}" data-was="wl">+ Merkliste</button><span class="small">Schon gesehen, Note:</span>
      <select class="nsel" data-act="filmtreffernote" data-i="${i}" data-wer="chris"><option value="">Chris</option>${[10,9,8,7,6,5,4,3,2,1].map(n=>`<option>${n}</option>`).join('')}</select>
      <select class="nsel" data-act="filmtreffernote" data-i="${i}" data-wer="ramona"><option value="">Ramona</option>${[10,9,8,7,6,5,4,3,2,1].map(n=>`<option>${n}</option>`).join('')}</select></div></div>`).join('')}</div>`;
  const quelle=`<p class="small mt">Streaming (Deutschland, nur Abo bei Netflix, Prime, RTL+): JustWatch über TMDB. Rotten Tomatoes: OMDb. Plakate: TMDB.</p>`;
  if(ans==='rueck'){$('#main').innerHTML=kopf+rueckblick(L,F.jahr)+quelle;return;}
  $('#main').innerHTML=kopf+vorschlag+such+tabelle+quelle;
};

async function eigenSetzen(id,patch){
  const alt=state.filmEigen[id]||{id};const neu=Object.assign({},alt,patch,{id});
  state.filmEigen[id]=neu;neuBerechnen();render();
  try{await DB.doc('filme-eigen/'+id).set(neu);}catch(e){state.filmEigen[id]=alt;neuBerechnen();render();toast('Speichern fehlgeschlagen');}
}
async function filmAnlegen(tmdb,typ,extra){
  try{const r=await fetch('/api/ranking/filme-neu',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(Object.assign({tmdb:Number(tmdb),typ},extra))});
    const j=await r.json();if(!r.ok)throw new Error(j.error||r.status);
    state.filmEigen[j.film.id]=j.film;neuBerechnen();toast(`${esc(j.film.t||j.film.id)} gespeichert`);render();
  }catch(e){toast('Hat nicht geklappt: '+esc(e.message||e));}
}
async function filmSuchen(){
  const q=(document.getElementById('filmQ')||{}).value||'';state.filmQ=q;if(q.trim().length<2)return;
  try{const r=await fetch('/api/ranking/filme-suche?q='+encodeURIComponent(q),{credentials:'same-origin'});const j=await r.json();state.filmTreffer=j.treffer||[];if(!r.ok)toast('Suche fehlgeschlagen: '+esc(j.error||r.status));else if(!state.filmTreffer.length)toast('Nichts gefunden');}catch(e){state.filmTreffer=[];toast('Suche fehlgeschlagen');}
  render();
}
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='filmQ'){e.preventDefault();filmSuchen();}});
document.addEventListener('change',e=>{
  const el=e.target;if(!el||!el.dataset)return;
  if(el.dataset.act==='filmnote'){const v=el.value===''?null:Number(el.value);if(el.dataset.tmdb){if(v!=null)filmAnlegen(el.dataset.tmdb,el.dataset.typ,{[el.dataset.wer]:v});return;}{const f=state.filmListe.filme.find(x=>x.id===el.dataset.id);const p={[el.dataset.wer]:v};if(v!=null&&f&&(!f.dg||f.dg.length===4))p.dg=heute();eigenSetzen(el.dataset.id,p);}}
  else if(el.dataset.act==='filmdatum'){eigenSetzen(el.dataset.id,{dgx:el.value||null});}
  else if(el.dataset.act==='filmliste'){eigenSetzen(el.dataset.id,{w:1,wf:el.value});}
  else if(el.dataset.act==='filmtreffernote'&&el.value!==''){const t=state.filmTreffer[Number(el.dataset.i)];if(t){state.filmTreffer=[];filmAnlegen(t.tmdb,t.typ,{[el.dataset.wer]:Number(el.value)});}}
});
document.addEventListener('click',e=>{
  const el=e.target.closest&&e.target.closest('[data-act^="film"]');if(!el)return;
  const a=el.dataset.act;
  if(a==='filmneu'){e.preventDefault();filmNeu();}
  else if(a==='filmladen'){e.preventDefault();state.filmListe=undefined;filmLaden();}
  else if(a==='filmfilter'){state.filmF.fOffen=!(state.filmF.fOffen===undefined?matchMedia('(min-width:900px)').matches:state.filmF.fOffen);render();}
  else if(a==='filmnoch'){state.filmF.versatz++;render();}
  else if(a==='filmmehr'){state.filmF.n+=60;render();}
  else if(a==='filmsuche'){filmSuchen();}
  else if(a==='filmtreffer'){const t=state.filmTreffer[Number(el.dataset.i)];if(t){state.filmTreffer=[];filmAnlegen(t.tmdb,t.typ,{w:1});}}
  else if(a==='filmwl'){const f=state.filmListe.filme.find(x=>x.id===el.dataset.id);if(!f)return;if(el.dataset.tmdb)filmAnlegen(el.dataset.tmdb,el.dataset.typ,{w:1});}
  else if(a==='filmnein'){eigenSetzen(el.dataset.id,{nm:1});toast('Ausgeblendet');}
  else if(a==='filmrunter'){eigenSetzen(el.dataset.id,{w:0});}
});
})();
