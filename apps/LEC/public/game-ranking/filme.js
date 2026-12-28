/* ============================ FILME (Reiter „Filme“, Chris 28.12.2026) ============================
   Eigene Datei, damit index.html schlank bleibt. Daten: filme.json (Chris' IMDb-Exporte, per scripts/filme-csv.mjs gebaut)
   und /api/ranking/filme (Streaming in Deutschland und Rotten Tomatoes, vom Server selten geholt, siehe src/lib/ranking/filme.ts).
   Schon bewertete Titel gelten als gesehen. Fit = Prognose aus den eigenen Noten (siehe personModell), kein Claude-Aufruf. */
(function(){
{const st=document.createElement('style');st.textContent='.nsel{background:var(--panel,#121a2b);color:inherit;border:1px solid var(--line,#2a3550);border-radius:6px;padding:3px 4px;font:inherit;min-width:48px}';document.head.appendChild(st);}
const FS={nf:'Netflix',prime:'Prime',rtl:'RTL+'};
state.filmF=Object.assign({ansicht:'heute',stimmung:'egal',dauer:'egal',versatz:0,wo:'abo',art:'alle',genre:'alle',sort:'zus',liste:'alle',n:40},state.filmF||{});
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
function personModell(bew,tags){
  const n=bew.length,nw=bew.reduce((t,f)=>t+f._w,0);
  const xs=bew.filter(f=>f.ri!=null);
  const mv=wm(bew.map(f=>f._v),bew.map(f=>f._w))||6;
  let a=mv,b=0;
  if(xs.length>=10){const w=xs.map(f=>f._w),mx=wm(xs.map(f=>f.ri),w),my=wm(xs.map(f=>f._v),w);let sxx=0,sxy=0;xs.forEach(f=>{sxx+=f._w*(f.ri-mx)**2;sxy+=f._w*(f.ri-mx)*(f._v-my);});
    b=sxx?Math.max(0,Math.min(1.6,sxy/sxx)):0;a=my-b*mx;}
  const lin=f=>f.ri!=null?a+b*f.ri:mv;
  const res=f=>f._v-lin(f);
  const gruppe=(schl,minN,k)=>{const m={};bew.forEach(f=>schl(f).forEach(x=>{(m[x]=m[x]||[]).push([res(f),f._w]);}));
    const out={};Object.entries(m).forEach(([x,r])=>{const t=r.reduce((u,y)=>u+y[1],0);if(t>=minN)out[x]={e:wm(r.map(y=>y[0]),r.map(y=>y[1]))*t/(t+k),n:t};});return out;};
  const genre=gruppe(f=>f.g,4,8),regie=gruppe(f=>f.d?f.d.split(',').map(x=>x.trim()):[],2,3),art=gruppe(f=>[f.typ],10,6);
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
function modell(liste,tags,namen){
  const bewC=liste.filter(f=>f.r!=null),bewR=liste.filter(f=>f.ra!=null);
  const C=personModell(bewC.map(f=>Object.assign({},f,{_v:f.r,_w:1})),tags);
  const R=personModell(liste.filter(f=>f.ra!=null||(f.r!=null&&!ramonaNicht(f))).map(f=>f.ra!=null?Object.assign({},f,{_v:f.ra,_w:1}):Object.assign({},f,{_v:f.r,_w:GEMEINSAM_GEWICHT})),tags);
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
      if(f.ra==null&&ramonaNicht(f)){c.pred=Math.max(1,c.pred-2.5);c.fit=Math.max(0,c.fit-30);c.gruende.unshift('Regie, die sie nicht mag −2,5');}
      return c;},
    hype};
}
/* „Was gucken wir heute?“ (Chris 28.12.): Stimmung + Zeit wählen, drei Titel aus Watchlist und Tipps, die jetzt bei Netflix, Prime oder RTL+ im Abo laufen
   und beiden passen. Gemeinsamer Wert = halb Mittel, halb der schwächere von beiden (damit keiner überstimmt wird), dazu etwas Hype.
   Horror nur, wenn er gut ist (IMDb ab 6,3 und Fit ab 55): schlechter Horror ist genau das, was euch enttäuscht. */
const STIMMUNGEN=[['egal','Egal',null],['gruselig','Gruselig',['Horror','Mystery','Thriller']],['lustig','Lustig',['Komödie']],['herzlich','Herzlich',['Animation','Familienfilm','Liebesfilm']],['action','Action & Abenteuer',['Action','Abenteuer','Fantasy','Science-Fiction']],['kopf','Kopfkino',['Mystery','Thriller','Science-Fiction','Krimi']]];
const DAUERN=[['egal','Egal'],['100','bis 100 Min.'],['130','bis 130 Min.'],['serie','Serie']];
const fitFarbe=v=>v>=70?'var(--green)':v>=50?'var(--gold)':'var(--red)';

/* Export plus eigene Abweichungen/neue Titel (Sammlung filme-eigen), dieselbe Regel wie filmeZusammen() in src/lib/ranking/filme.ts */
function zusammen(basis,eigen){
  const m=new Map(basis.map(f=>[f.id,Object.assign({},f,{ra:null})]));
  Object.values(eigen).forEach(e=>{
    const f=m.get(e.id)||(e.t?{id:e.id,t:e.t,y:e.y??null,typ:e.typ||'f',g:e.g||[],r:null,ra:null,ri:e.ri??null,v:e.v??null,d:e.d||'',min:e.min??null}:null);
    if(!f)return;
    if('chris' in e)f.r=e.chris??null;
    if('ramona' in e)f.ra=e.ramona??null;
    if(e.w!==undefined){if(e.w)f.w=1;else delete f.w;}
    if(e.wf)f.wf=e.wf;
    m.set(e.id,f);
  });
  return [...m.values()];
}
const gesehenIst=f=>f.r!=null||f.ra!=null;
function neuBerechnen(){state.filmListe.filme=zusammen(state.filmBasis,state.filmEigen);const T=(state.filmServer&&state.filmServer.tags)||{};state.filmTags=T.tags||{};state.filmModell=modell(state.filmListe.filme,state.filmTags,T.namen||{});state.filmCache=new Map();}
async function filmLaden(){
  state.filmLaedt=true;
  try{
    const [a,b,e]=await Promise.all([
      fetch('/game-ranking/filme.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():null),
      fetch('/api/ranking/filme',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null),
      DB.collection('filme-eigen').limit(5000).get().then(q=>q.docs.map(d=>d.data())).catch(()=>[])]);
    if(!a)throw 0;
    state.filmBasis=a.filme;state.filmEigen=Object.fromEntries(e.map(x=>[x.id,x]));
    state.filmListe={stand:a.stand,filme:[]};state.filmServer=b||{filme:{},stand:null,schluessel:{}};neuBerechnen();
  }catch(e){state.filmListe=null;}
  state.filmLaedt=false;if(state.tab==='filme')render();
}
async function filmNeu(){
  try{
    const r=await fetch('/api/ranking/filme',{method:'POST',credentials:'same-origin'});const j=await r.json();
    const t={frisch:'Die Daten sind keine 6 Stunden alt, neu holen geht danach wieder.','kein-schluessel':'Auf dem Server fehlt noch der TMDB-Schlüssel (siehe Hinweis oben).',laeuft:'Es wird schon geholt.',gestartet:'Hole Streaming und Wertungen, das dauert 1 bis 2 Minuten. Danach „Neu laden“.'}[j.status];
    toast(t||'Fertig');
  }catch(e){toast('Hat nicht geklappt, bitte nochmal versuchen');}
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
const nsel=(f,wer,val)=>`<select class="nsel" data-act="filmnote" data-id="${esc(f.id)}" data-wer="${wer}"${f._w?` data-tmdb="${f._w.tmdb||''}" data-typ="${f.typ}"`:''} aria-label="Note ${wer==='chris'?'Chris':'Ramona'}"><option value="">–</option>${[10,9,8,7,6,5,4,3,2,1].map(n=>`<option value="${n}"${val===n?' selected':''}>${n}</option>`).join('')}</select>`;
const aktion=(f,ansicht)=>ansicht==='tipps'?`<button class="btn sm" data-act="filmwl" data-id="${esc(f.id)}" data-tmdb="${f._w&&f._w.tmdb||''}" data-typ="${f.typ}">+ Watchlist</button>`:ansicht==='offen'?`<select class="nsel" data-act="filmliste" data-id="${esc(f.id)}" aria-label="Liste" title="Auf welcher Liste">${[['chris','Chris'],['ramona','Ramona'],['beide','Gemeinsam']].map(([k,t])=>`<option value="${k}"${(f.wf||'chris')===k?' selected':''}>${t}</option>`).join('')}</select> <button class="btn sm" data-act="filmrunter" data-id="${esc(f.id)}" title="Von der Watchlist nehmen">✕</button>`:'';
const rtCell=w=>w&&w.rt!=null?`<b style="color:${w.rt>=75?'var(--green)':w.rt>=60?'var(--gold)':'var(--red)'}">${w.rt} %</b>`:'<span class="small">–</span>';
const noteFarbe=n=>n>=8?'var(--green)':n>=6?'var(--gold)':'var(--red)';

function heuteAnsicht(kopf,tipps,offen,fit,tk,M,wo){
  const F=state.filmF,st=STIMMUNGEN.find(x=>x[0]===F.stimmung)||STIMMUNGEN[0];
  const kopfKarte=kopf.split('<div class="card mt"><div class="chips"><span class="l">Ansicht')[0];
  const ansicht=kopf.match(/<div class="card mt"><div class="chips"><span class="l">Ansicht<\/span>.*?<\/div>/s)[0];
  const pool=[...offen,...tipps].filter(f=>abo(wo(f)));
  const gut=f=>{const c=fit(f,'chris'),r=fit(f,'ramona');
    if(st[2]&&!f.g.some(g=>st[2].includes(g)))return null;
    if(F.dauer==='serie'?f.typ!=='s':F.dauer!=='egal'&&(f.typ==='s'||(f.min&&f.min>Number(F.dauer))))return null;
    if(f.g.includes('Horror')&&((f.ri||0)<6.3||Math.min(c.fit,r.fit)<55))return null;
    const wert=0.5*(c.fit+r.fit)/2+0.5*Math.min(c.fit,r.fit)+0.1*M.hype(f);
    return {f,c,r,wert};};
  const treffer=pool.map(gut).filter(Boolean).sort((a,b)=>b.wert-a.wert);
  const start=(F.versatz*3)%Math.max(3,treffer.length),wahl=treffer.slice(start,start+3).concat(start+3>treffer.length?treffer.slice(0,start+3-treffer.length):[]).slice(0,3);
  const karte=(t,i)=>{const w=wo(t.f);const wo_=Object.entries(FS).filter(([k])=>w&&w[k]).map(([,n])=>n).join(' · ');
    const warum=[...new Set([...t.c.gruende,...t.r.gruende])].slice(0,3);
    return `<div class="card" style="flex:1;min-width:260px"><div class="small">Vorschlag ${i+1}</div><h3 style="margin:4px 0"><a href="https://www.imdb.com/title/${esc(t.f.id)}/" target="_blank" rel="noopener">${esc(t.f.t)}</a> <span class="small">${t.f.y||''}${t.f.typ==='s'?' · Serie':''}</span></h3>
      <div class="small">${esc(t.f.g.join(', '))}${t.f.min?' · '+t.f.min+' min':''}</div>
      <div class="tags" style="margin:8px 0"><span class="tag" style="border-color:var(--green);color:var(--green)">${esc(wo_)}</span></div>
      <div class="small">Fit Chris <b style="color:${fitFarbe(t.c.fit)}">${t.c.fit}</b> · Fit Ramona <b style="color:${t.r.sicher?fitFarbe(t.r.fit):'var(--muted,#8a96ad)'}">${t.r.fit}</b>${t.r.sicher?'':' (unsicher)'} · IMDb ${f1(t.f.ri)}${w&&w.rt!=null?' · Rotten Tomatoes '+w.rt+' %':''}</div>
      ${t.f.txt?`<p class="small" style="margin:8px 0 0">${esc(t.f.txt)}</p>`:''}${warum.length?`<p class="small" style="margin:6px 0 0">Passt wegen: ${esc(warum.join(', '))}</p>`:''}</div>`;};
  return kopfKarte.replace(/>\d+<small>TITEL<\/small>/,`>${treffer.length}<small>PASSEN HEUTE</small>`)+`<div class="card mt">${ansicht.replace(/^<div class="card mt">/,'')}
    <div class="chips" style="margin-top:6px"><span class="l">Stimmung</span>${STIMMUNGEN.map(([k,t])=>fchip('filmF','fset','stimmung',k,t,F.stimmung===k)).join('')}</div>
    <div class="chips" style="margin-top:6px"><span class="l">Zeit</span>${DAUERN.map(([k,t])=>fchip('filmF','fset','dauer',k,t,F.dauer===k)).join('')}</div>
    <div class="acts" style="margin-top:8px"><button class="btn sm" data-act="filmnoch">Noch drei</button><span class="small">${treffer.length} passende Titel im Abo, die ihr noch nicht kennt</span></div></div>
    <div class="mt" style="display:flex;gap:14px;flex-wrap:wrap">${wahl.map(karte).join('')||`<div class="card"><p class="small">Nichts gefunden. Streaming-Daten fehlen noch (oben „Neu holen“) oder die Filter sind zu eng.</p></div>`}</div>`;
}
window.renderFilme=function(){
  if(!SERVER){$('#main').innerHTML='<div class="card"><h2>Filme</h2><p class="sub">Der Film-Reiter läuft nur unter game-rankings.duckdns.org.</p></div>';return;}
  if(state.filmListe===undefined&&!state.filmLaedt)filmLaden();
  if(!state.filmListe){$('#main').innerHTML=`<div class="card"><h2>Filme</h2><p class="sub">${state.filmLaedt||state.filmListe===undefined?'lädt …':'Konnte nicht geladen werden. <a href="#" data-act="filmladen">Nochmal versuchen</a>'}</p></div>`;return;}
  const F=state.filmF,L=state.filmListe.filme,M=state.filmModell,S=state.filmServer;
  const gesehen=L.filter(gesehenIst),offen=L.filter(f=>!gesehenIst(f)&&f.w);
  const bekanntIds=new Set(L.map(f=>f.id));
  const tipps=((S.tipps)||[]).filter(t=>!bekanntIds.has(t.imdb)).map(t=>({id:t.imdb,t:t.t,y:t.y,typ:t.typ,g:t.g,ri:t.va,v:t.vc,d:'',min:null,r:null,txt:t.txt,_w:{nf:t.nf,prime:t.prime,rtl:t.rtl,rt:t.rt,tmdb:t.tmdb},_kw:t.kw||[]}));
  const basis=F.ansicht==='offen'?offen:F.ansicht==='tipps'?tipps:gesehen;
  const lauf=F.ansicht!=='gesehen';
  const genres=Object.entries(basis.reduce((m,f)=>{f.g.forEach(g=>m[g]=(m[g]||0)+1);return m;},{})).sort((a,b)=>b[1]-a[1]).slice(0,12);
  const passt=f=>{const w=wo(f);
    return (F.ansicht!=='offen'||F.liste==='alle'||(f.wf||'chris')===F.liste)&&(F.art==='alle'||f.typ===F.art)&&(F.genre==='alle'||f.g.includes(F.genre))&&(!lauf||F.wo==='egal'||(F.wo==='abo'?abo(w):!!(w&&w[F.wo])));};
  const tk=f=>f._kw||state.filmTags[f.id]||[];
  const fit=(f,wer)=>{const k=wer+f.id;let c=state.filmCache.get(k);if(!c){c=M[wer](f,tk(f));state.filmCache.set(k,c);}return c;};
  const sorts={zus:f=>(fit(f,'chris').fit+fit(f,'ramona').fit)/2,fc:f=>fit(f,'chris').fit,fr:f=>fit(f,'ramona').fit,hype:f=>M.hype(f),imdb:f=>f.ri??-1,rt:f=>{const w=wo(f);return w&&w.rt!=null?w.rt:-1;},jahr:f=>f.y||0,note:f=>f.r??-1,ramona:f=>f.ra??-1,stimmen:f=>f.v||0};
  const sk=lauf&&(F.sort==='note'||F.sort==='ramona')?'zus':F.sort;
  const list=basis.filter(passt).sort((a,b)=>sorts[sk](b)-sorts[sk](a));
  const geprueft=offen.filter(f=>wo(f)).length;
  const stand=S.stand?new Date(S.stand).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):null;
  const zahl=(k,v)=>basis.filter(f=>{const w=wo(f);return v==='egal'?true:v==='abo'?abo(w):!!(w&&w[v]);}).length;
  const keine=!S.schluessel||!S.schluessel.tmdb;
  const hinweis=keine?`<p class="small" style="color:var(--gold);margin:8px 0 0">Streaming ist noch nicht angeschlossen: Auf dem Server fehlt der kostenlose TMDB-Schlüssel (TMDB_API_KEY). Bis dahin zeigt der Reiter nur deine Listen und IMDb-Noten.</p>`:(S.schluessel.omdb?'':`<p class="small" style="color:var(--gold);margin:8px 0 0">Rotten Tomatoes fehlt noch: Auf dem Server ist kein OMDb-Schlüssel (OMDB_API_KEY) eingetragen.</p>`);
  const kopf=`<div class="card dhead"><div class="big" style="color:var(--green)">${list.length}<small>TITEL</small></div>
    <div><h2>Filme & Serien</h2><div class="small">Startbestand aus deinem IMDb-Export (Stand ${esc(state.filmListe.stand)}), danach eigene Noten und Titel: ${offen.length} offen auf der Watchlist, ${gesehen.length} schon bewertet und damit gesehen. „Im Abo“ heißt: in Deutschland bei Netflix, Amazon Prime oder RTL+ ohne Leihgebühr. ${stand?`Streaming-Stand ${stand}, ${geprueft} von ${offen.length} geprüft.`:'Streaming noch nicht geholt.'} Streaming-Daten: JustWatch (über TMDB), Rotten Tomatoes über OMDb.</div>${hinweis}</div>
    <div class="kopfakt"><button class="btn sm" data-act="filmneu"${tipAttr('Holt Streaming und Wertungen neu (höchstens alle 6 Stunden, der Server holt selten und nachts von selbst)')}>Neu holen</button> <button class="btn sm" data-act="filmladen">Neu laden</button></div></div>
    <div class="card mt"><div class="chips"><span class="l">Ansicht</span>${[['heute','Heute Abend'],['offen',`Zum Schauen <span class="small">${offen.length}</span>`],['tipps',`Tipps für dich <span class="small">${tipps.length}</span>`],['gesehen',`Schon gesehen <span class="small">${gesehen.length}</span>`]].map(([k,t])=>fchip('filmF','fset','ansicht',k,t,F.ansicht===k)).join('')}</div>
    ${lauf?`<div class="chips" style="margin-top:6px"><span class="l">Wo</span>${[['abo','Irgendein Abo'],['nf','Netflix'],['prime','Prime'],['rtl','RTL+'],['egal','Egal']].map(([k,t])=>fchip('filmF','fset','wo',k,`${t} <span class="small">${zahl('wo',k)}</span>`,F.wo===k)).join('')}</div>`:''}
    ${F.ansicht==='offen'?`<div class="chips" style="margin-top:6px"><span class="l">Liste</span>${[['alle','Alle'],['chris','Chris'],['ramona','Ramona'],['beide','Gemeinsam']].map(([k,t])=>fchip('filmF','fset','liste',k,`${t} <span class="small">${k==='alle'?offen.length:offen.filter(f=>(f.wf||'chris')===k).length}</span>`,F.liste===k)).join('')}</div>`:''}
    <div class="chips" style="margin-top:6px"><span class="l">Art</span>${[['alle','Alle'],['f','Filme'],['s','Serien']].map(([k,t])=>fchip('filmF','fset','art',k,t,F.art===k)).join('')}</div>
    <div class="chips" style="margin-top:6px"><span class="l">Genre</span>${fchip('filmF','fset','genre','alle','Alle',F.genre==='alle')}${genres.map(([g,n])=>fchip('filmF','fset','genre',g,`${esc(g)} <span class="small">${n}</span>`,F.genre===g)).join('')}</div>
    <div class="chips" style="margin-top:6px"><span class="l">Sortieren</span>${[['zus','Zusammen','Mittel aus Fit Chris und Fit Ramona'],['fc','Fit Chris','Prognose aus Chris\' Noten'],['fr','Fit Ramona','Prognose aus Ramonas Noten (bis 15 Noten: aus Chris\' Modell, unsicher)'],['hype','Hype','Bekanntheit (IMDb-Stimmen) und wie neu der Titel ist'],['imdb','IMDb',''],...(lauf?[['rt','Rotten Tomatoes','']]:[['note','Chris','Chris\' Note'],['ramona','Ramona','Ramonas Note']]),['jahr','Jahr',''],['stimmen','Bekanntheit','Zahl der IMDb-Stimmen']].map(([k,t,ti])=>fchip('filmF','fset','sort',k,t,sk===k,ti)).join('')}</div></div>`;
  if(F.ansicht==='heute'){$('#main').innerHTML=heuteAnsicht(kopf,tipps,offen,fit,tk,M,wo);return;}
  const sicht=list.slice(0,F.n);
  const fitZelle=(f,wer)=>{const c=fit(f,wer);const warum=`Prognose Note ${f1(c.pred)} (${wer==='ramona'&&!c.sicher?'noch aus Chris\' Modell, Ramona hat erst '+M.nR+' Noten':'aus '+(wer==='chris'?M.nC:M.nR)+' Noten'})${c.gruende.length?'\nSchlagwörter: '+c.gruende.join(', '):''}`;
    return `<td class="n"${tipAttr(warum)}><b style="font:700 22px/1 var(--disp);color:${c.sicher?fitFarbe(c.fit):'var(--muted,#8a96ad)'}">${c.fit}</b><div class="small">${c.sicher?'±'+c.band:'± '+c.band+' (unsicher)'}</div></td>`;};
  const zeile=f=>{const w=wo(f);
    return `<tr><td><a href="https://www.imdb.com/title/${esc(f.id)}/" target="_blank" rel="noopener"><b>${esc(f.t)}</b></a> <span class="small">${f.y||''}${f.typ==='s'?' · Serie':''}</span>
      ${f.txt?`<div class="small" style="max-width:520px">${esc(f.txt)}</div>`:''}<div class="small">${esc(f.g.join(', '))}${f.d?' · '+esc(f.d):''}${f.min?' · '+f.min+' min':''}</div></td>
      ${fitZelle(f,'chris')}${fitZelle(f,'ramona')}<td class="n"><b>${M.hype(f)}</b></td>
      <td class="n">${f1(f.ri)}<div class="small">${f.v?Math.round(f.v/1000)+'k':''}</div></td>
      ${lauf?`<td class="n">${rtCell(w)}</td><td>${badges(w)}</td>`:''}<td class="n">${nsel(f,'chris',f.r)}</td><td class="n">${nsel(f,'ramona',f.ra)}</td><td>${aktion(f,F.ansicht)}</td></tr>`;};
  const tabelle=`<div class="scroll mt"><table><thead><tr><th>Titel</th><th class="n">Fit Chris</th><th class="n">Fit Ramona</th><th class="n">Hype</th><th class="n">${F.ansicht==='tipps'?'TMDB':'IMDb'}</th>${lauf?'<th class="n">Rotten Tomatoes</th><th>Wo (Deutschland)</th>':''}<th class="n">Chris</th><th class="n">Ramona</th><th></th></tr></thead><tbody>
    ${sicht.map(zeile).join('')||`<tr><td colspan="10"><p class="small">${F.ansicht==='tipps'?'Noch keine Tipps: Sie kommen mit dem TMDB-Schlüssel auf dem Server, einmal pro Woche (oder „Neu holen“).':F.ansicht==='offen'&&!geprueft?'Streaming ist noch nicht geholt. Oben „Neu holen“ (oder Filter „Wo“ auf „Egal“).':'Nichts mit diesen Filtern.'}</p></td></tr>`}</tbody></table></div>
    ${list.length>sicht.length?`<div class="acts mt"><button class="btn sm" data-act="filmmehr">Mehr zeigen (${list.length-sicht.length} weitere)</button></div>`:''}`;
  const such=`<div class="card mt"><div class="acts"><input id="filmQ" type="search" placeholder="Film oder Serie suchen und hinzufügen …" value="${esc(state.filmQ||'')}" style="flex:1;min-width:220px" ${S.schluessel&&S.schluessel.tmdb?'':'disabled'}><button class="btn sm gold" data-act="filmsuche"${S.schluessel&&S.schluessel.tmdb?'':' disabled'}>Suchen</button></div>
    ${S.schluessel&&S.schluessel.tmdb?'':'<p class="small">Die Suche braucht den TMDB-Schlüssel auf dem Server.</p>'}
    ${(state.filmTreffer||[]).map((t,i)=>`<div class="mcard" style="margin-top:8px;padding:8px"><div><b>${esc(t.t)}</b> <span class="small">${t.y||''}${t.typ==='s'?' · Serie':''}</span><div class="small" style="max-width:560px">${esc(t.txt)}</div></div>
      <div class="acts"><button class="btn sm" data-act="filmtreffer" data-i="${i}" data-was="wl">+ Watchlist</button><span class="small">Schon gesehen, Note:</span>
      <select class="nsel" data-act="filmtreffernote" data-i="${i}" data-wer="chris"><option value="">Chris</option>${[10,9,8,7,6,5,4,3,2,1].map(n=>`<option>${n}</option>`).join('')}</select>
      <select class="nsel" data-act="filmtreffernote" data-i="${i}" data-wer="ramona"><option value="">Ramona</option>${[10,9,8,7,6,5,4,3,2,1].map(n=>`<option>${n}</option>`).join('')}</select></div></div>`).join('')}</div>`;
  $('#main').innerHTML=kopf+such+tabelle;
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
  try{const r=await fetch('/api/ranking/filme-suche?q='+encodeURIComponent(q),{credentials:'same-origin'});const j=await r.json();state.filmTreffer=j.treffer||[];if(!state.filmTreffer.length)toast('Nichts gefunden');}catch(e){state.filmTreffer=[];toast('Suche fehlgeschlagen');}
  render();
}
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='filmQ'){e.preventDefault();filmSuchen();}});
document.addEventListener('change',e=>{
  const el=e.target;if(!el||!el.dataset)return;
  if(el.dataset.act==='filmnote'){const v=el.value===''?null:Number(el.value);if(el.dataset.tmdb){if(v!=null)filmAnlegen(el.dataset.tmdb,el.dataset.typ,{[el.dataset.wer]:v});return;}eigenSetzen(el.dataset.id,{[el.dataset.wer]:v});}
  else if(el.dataset.act==='filmliste'){eigenSetzen(el.dataset.id,{w:1,wf:el.value});}
  else if(el.dataset.act==='filmtreffernote'&&el.value!==''){const t=state.filmTreffer[Number(el.dataset.i)];if(t){state.filmTreffer=[];filmAnlegen(t.tmdb,t.typ,{[el.dataset.wer]:Number(el.value)});}}
});
document.addEventListener('click',e=>{
  const el=e.target.closest&&e.target.closest('[data-act^="film"]');if(!el)return;
  const a=el.dataset.act;
  if(a==='filmneu'){e.preventDefault();filmNeu();}
  else if(a==='filmladen'){e.preventDefault();state.filmListe=undefined;filmLaden();}
  else if(a==='filmnoch'){state.filmF.versatz++;render();}
  else if(a==='filmmehr'){state.filmF.n+=60;render();}
  else if(a==='filmsuche'){filmSuchen();}
  else if(a==='filmtreffer'){const t=state.filmTreffer[Number(el.dataset.i)];if(t){state.filmTreffer=[];filmAnlegen(t.tmdb,t.typ,{w:1});}}
  else if(a==='filmwl'){const f=state.filmListe.filme.find(x=>x.id===el.dataset.id);if(!f)return;if(el.dataset.tmdb)filmAnlegen(el.dataset.tmdb,el.dataset.typ,{w:1});}
  else if(a==='filmrunter'){eigenSetzen(el.dataset.id,{w:0});}
});
})();
