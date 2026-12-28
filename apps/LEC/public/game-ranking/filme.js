/* ============================ FILME (Reiter „Filme“, Chris 28.12.2026) ============================
   Eigene Datei, damit index.html schlank bleibt. Daten: filme.json (Chris' IMDb-Exporte, per scripts/filme-csv.mjs gebaut)
   und /api/ranking/filme (Streaming in Deutschland und Rotten Tomatoes, vom Server selten geholt, siehe src/lib/ranking/filme.ts).
   Schon bewertete Titel gelten als gesehen. „Passt“ ist eine einfache Prognose aus deinen eigenen Noten (Genre, Regie, IMDb), kein Claude-Aufruf. */
(function(){
{const st=document.createElement('style');st.textContent='.nsel{background:var(--panel,#121a2b);color:inherit;border:1px solid var(--line,#2a3550);border-radius:6px;padding:3px 4px;font:inherit;min-width:48px}';document.head.appendChild(st);}
const FS={nf:'Netflix',prime:'Prime',rtl:'RTL+'};
state.filmF=Object.assign({ansicht:'offen',wo:'abo',art:'alle',genre:'alle',sort:'passt',n:40},state.filmF||{});
const num=x=>x==null?null:Number(x);
const f1=x=>x==null?'–':x.toFixed(1).replace('.',',');
const mittel=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;

function modell(liste){
  const bew=liste.filter(f=>f.r!=null);
  const gesamt=mittel(bew.map(f=>f.r))||6,imdbMit=mittel(bew.filter(f=>f.ri!=null).map(f=>f.ri))||6.7;
  const proGenre={},proRegie={},proArt={};
  const sammle=(m,k,f)=>{(m[k]=m[k]||[]).push(f.r);};
  bew.forEach(f=>{f.g.forEach(g=>sammle(proGenre,g,f));if(f.d)f.d.split(',').map(x=>x.trim()).forEach(d=>sammle(proRegie,d,f));sammle(proArt,f.typ,f);});
  const eff=(arr,k)=>arr&&arr.length?(mittel(arr)-gesamt)*arr.length/(arr.length+k):0;
  return {gesamt,imdbMit,proGenre,proRegie,proArt,
    prog(f){
      const ge=f.g.length?mittel(f.g.map(g=>eff(proGenre[g],8))):0;
      const re=f.d?mittel(f.d.split(',').map(d=>eff(proRegie[d.trim()],3))):0;
      const ar=eff(proArt[f.typ],6);
      const im=f.ri!=null?(f.ri-imdbMit)*0.75:0;
      return Math.max(1,Math.min(10,gesamt+im+ge*0.6+re*0.8+ar*0.5));
    }};
}

/* Export plus eigene Abweichungen/neue Titel (Sammlung filme-eigen), dieselbe Regel wie filmeZusammen() in src/lib/ranking/filme.ts */
function zusammen(basis,eigen){
  const m=new Map(basis.map(f=>[f.id,Object.assign({},f,{ra:null})]));
  Object.values(eigen).forEach(e=>{
    const f=m.get(e.id)||(e.t?{id:e.id,t:e.t,y:e.y??null,typ:e.typ||'f',g:e.g||[],r:null,ra:null,ri:e.ri??null,v:e.v??null,d:e.d||'',min:e.min??null}:null);
    if(!f)return;
    if('chris' in e)f.r=e.chris??null;
    if('ramona' in e)f.ra=e.ramona??null;
    if(e.w!==undefined){if(e.w)f.w=1;else delete f.w;}
    m.set(e.id,f);
  });
  return [...m.values()];
}
const gesehenIst=f=>f.r!=null||f.ra!=null;
function neuBerechnen(){state.filmListe.filme=zusammen(state.filmBasis,state.filmEigen);state.filmModell=modell(state.filmListe.filme);}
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
const aktion=(f,ansicht)=>ansicht==='tipps'?`<button class="btn sm" data-act="filmwl" data-id="${esc(f.id)}" data-tmdb="${f._w&&f._w.tmdb||''}" data-typ="${f.typ}">+ Watchlist</button>`:ansicht==='offen'?`<button class="btn sm" data-act="filmrunter" data-id="${esc(f.id)}" title="Von der Watchlist nehmen">✕</button>`:'';
const rtCell=w=>w&&w.rt!=null?`<b style="color:${w.rt>=75?'var(--green)':w.rt>=60?'var(--gold)':'var(--red)'}">${w.rt} %</b>`:'<span class="small">–</span>';
const noteFarbe=n=>n>=8?'var(--green)':n>=6?'var(--gold)':'var(--red)';

window.renderFilme=function(){
  if(!SERVER){$('#main').innerHTML='<div class="card"><h2>Filme</h2><p class="sub">Der Film-Reiter läuft nur unter game-rankings.duckdns.org.</p></div>';return;}
  if(state.filmListe===undefined&&!state.filmLaedt)filmLaden();
  if(!state.filmListe){$('#main').innerHTML=`<div class="card"><h2>Filme</h2><p class="sub">${state.filmLaedt||state.filmListe===undefined?'lädt …':'Konnte nicht geladen werden. <a href="#" data-act="filmladen">Nochmal versuchen</a>'}</p></div>`;return;}
  const F=state.filmF,L=state.filmListe.filme,M=state.filmModell,S=state.filmServer;
  const gesehen=L.filter(gesehenIst),offen=L.filter(f=>!gesehenIst(f)&&f.w);
  const bekanntIds=new Set(L.map(f=>f.id));
  const tipps=((S.tipps)||[]).filter(t=>!bekanntIds.has(t.imdb)).map(t=>({id:t.imdb,t:t.t,y:t.y,typ:t.typ,g:t.g,ri:t.va,v:t.vc,d:'',min:null,r:null,txt:t.txt,_w:{nf:t.nf,prime:t.prime,rtl:t.rtl,rt:t.rt,tmdb:t.tmdb}}));
  const basis=F.ansicht==='offen'?offen:F.ansicht==='tipps'?tipps:gesehen;
  const lauf=F.ansicht!=='gesehen';
  const genres=Object.entries(basis.reduce((m,f)=>{f.g.forEach(g=>m[g]=(m[g]||0)+1);return m;},{})).sort((a,b)=>b[1]-a[1]).slice(0,12);
  const passt=f=>{const w=wo(f);
    return (F.art==='alle'||f.typ===F.art)&&(F.genre==='alle'||f.g.includes(F.genre))&&(!lauf||F.wo==='egal'||(F.wo==='abo'?abo(w):!!(w&&w[F.wo])));};
  const sorts={passt:f=>M.prog(f),imdb:f=>f.ri??-1,rt:f=>{const w=wo(f);return w&&w.rt!=null?w.rt:-1;},jahr:f=>f.y||0,note:f=>f.r??-1,ramona:f=>f.ra??-1,stimmen:f=>f.v||0};
  const sk=lauf&&(F.sort==='note'||F.sort==='ramona')?'passt':F.sort;
  const list=basis.filter(passt).sort((a,b)=>sorts[sk](b)-sorts[sk](a));
  const geprueft=offen.filter(f=>wo(f)).length;
  const stand=S.stand?new Date(S.stand).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):null;
  const zahl=(k,v)=>basis.filter(f=>{const w=wo(f);return v==='egal'?true:v==='abo'?abo(w):!!(w&&w[v]);}).length;
  const keine=!S.schluessel||!S.schluessel.tmdb;
  const hinweis=keine?`<p class="small" style="color:var(--gold);margin:8px 0 0">Streaming ist noch nicht angeschlossen: Auf dem Server fehlt der kostenlose TMDB-Schlüssel (TMDB_API_KEY). Bis dahin zeigt der Reiter nur deine Listen und IMDb-Noten.</p>`:(S.schluessel.omdb?'':`<p class="small" style="color:var(--gold);margin:8px 0 0">Rotten Tomatoes fehlt noch: Auf dem Server ist kein OMDb-Schlüssel (OMDB_API_KEY) eingetragen.</p>`);
  const kopf=`<div class="card dhead"><div class="big" style="color:var(--green)">${list.length}<small>TITEL</small></div>
    <div><h2>Filme & Serien</h2><div class="small">Startbestand aus deinem IMDb-Export (Stand ${esc(state.filmListe.stand)}), danach eigene Noten und Titel: ${offen.length} offen auf der Watchlist, ${gesehen.length} schon bewertet und damit gesehen. „Im Abo“ heißt: in Deutschland bei Netflix, Amazon Prime oder RTL+ ohne Leihgebühr. ${stand?`Streaming-Stand ${stand}, ${geprueft} von ${offen.length} geprüft.`:'Streaming noch nicht geholt.'} Streaming-Daten: JustWatch (über TMDB), Rotten Tomatoes über OMDb.</div>${hinweis}</div>
    <div class="kopfakt"><button class="btn sm" data-act="filmneu"${tipAttr('Holt Streaming und Wertungen neu (höchstens alle 6 Stunden, der Server holt selten und nachts von selbst)')}>Neu holen</button> <button class="btn sm" data-act="filmladen">Neu laden</button></div></div>
    <div class="card mt"><div class="chips"><span class="l">Ansicht</span>${[['offen',`Zum Schauen <span class="small">${offen.length}</span>`],['tipps',`Tipps für dich <span class="small">${tipps.length}</span>`],['gesehen',`Schon gesehen <span class="small">${gesehen.length}</span>`]].map(([k,t])=>fchip('filmF','fset','ansicht',k,t,F.ansicht===k)).join('')}</div>
    ${lauf?`<div class="chips" style="margin-top:6px"><span class="l">Wo</span>${[['abo','Irgendein Abo'],['nf','Netflix'],['prime','Prime'],['rtl','RTL+'],['egal','Egal']].map(([k,t])=>fchip('filmF','fset','wo',k,`${t} <span class="small">${zahl('wo',k)}</span>`,F.wo===k)).join('')}</div>`:''}
    <div class="chips" style="margin-top:6px"><span class="l">Art</span>${[['alle','Alle'],['f','Filme'],['s','Serien']].map(([k,t])=>fchip('filmF','fset','art',k,t,F.art===k)).join('')}</div>
    <div class="chips" style="margin-top:6px"><span class="l">Genre</span>${fchip('filmF','fset','genre','alle','Alle',F.genre==='alle')}${genres.map(([g,n])=>fchip('filmF','fset','genre',g,`${esc(g)} <span class="small">${n}</span>`,F.genre===g)).join('')}</div>
    <div class="chips" style="margin-top:6px"><span class="l">Sortieren</span>${[['passt','Passt','Prognose aus deinen Noten: IMDb-Wertung, deine Genres und deine Regisseure'],['imdb','IMDb',''],...(lauf?[['rt','Rotten Tomatoes','']]:[['note','Chris','Chris\' Note'],['ramona','Ramona','Ramonas Note']]),['jahr','Jahr',''],['stimmen','Bekanntheit','Zahl der IMDb-Stimmen']].map(([k,t,ti])=>fchip('filmF','fset','sort',k,t,sk===k,ti)).join('')}</div></div>`;
  const sicht=list.slice(0,F.n);
  const zeile=f=>{const w=wo(f),p=M.prog(f);
    return `<tr><td><a href="https://www.imdb.com/title/${esc(f.id)}/" target="_blank" rel="noopener"><b>${esc(f.t)}</b></a> <span class="small">${f.y||''}${f.typ==='s'?' · Serie':''}</span>
      ${f.txt?`<div class="small" style="max-width:520px">${esc(f.txt)}</div>`:''}<div class="small">${esc(f.g.join(', '))}${f.d?' · '+esc(f.d):''}${f.min?' · '+f.min+' min':''}</div></td>
      <td class="n"${tipAttr('Prognose für deine Note (1 bis 10) aus IMDb-Wertung, deinen Genre- und Regie-Noten')}><b style="font:700 22px/1 var(--disp);color:${noteFarbe(p)}">${f1(p)}</b></td>
      <td class="n">${f1(f.ri)}<div class="small">${f.v?Math.round(f.v/1000)+'k':''}</div></td>
      ${lauf?`<td class="n">${rtCell(w)}</td><td>${badges(w)}</td>`:''}<td class="n">${nsel(f,'chris',f.r)}</td><td class="n">${nsel(f,'ramona',f.ra)}</td><td>${aktion(f,F.ansicht)}</td></tr>`;};
  const tabelle=`<div class="scroll mt"><table><thead><tr><th>Titel</th><th class="n">Passt</th><th class="n">${F.ansicht==='tipps'?'TMDB':'IMDb'}</th>${lauf?'<th class="n">Rotten Tomatoes</th><th>Wo (Deutschland)</th>':''}<th class="n">Chris</th><th class="n">Ramona</th><th></th></tr></thead><tbody>
    ${sicht.map(zeile).join('')||`<tr><td colspan="8"><p class="small">${F.ansicht==='tipps'?'Noch keine Tipps: Sie kommen mit dem TMDB-Schlüssel auf dem Server, einmal pro Woche (oder „Neu holen“).':F.ansicht==='offen'&&!geprueft?'Streaming ist noch nicht geholt. Oben „Neu holen“ (oder Filter „Wo“ auf „Egal“).':'Nichts mit diesen Filtern.'}</p></td></tr>`}</tbody></table></div>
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
  else if(el.dataset.act==='filmtreffernote'&&el.value!==''){const t=state.filmTreffer[Number(el.dataset.i)];if(t){state.filmTreffer=[];filmAnlegen(t.tmdb,t.typ,{[el.dataset.wer]:Number(el.value)});}}
});
document.addEventListener('click',e=>{
  const el=e.target.closest&&e.target.closest('[data-act^="film"]');if(!el)return;
  const a=el.dataset.act;
  if(a==='filmneu'){e.preventDefault();filmNeu();}
  else if(a==='filmladen'){e.preventDefault();state.filmListe=undefined;filmLaden();}
  else if(a==='filmmehr'){state.filmF.n+=60;render();}
  else if(a==='filmsuche'){filmSuchen();}
  else if(a==='filmtreffer'){const t=state.filmTreffer[Number(el.dataset.i)];if(t){state.filmTreffer=[];filmAnlegen(t.tmdb,t.typ,{w:1});}}
  else if(a==='filmwl'){const f=state.filmListe.filme.find(x=>x.id===el.dataset.id);if(!f)return;if(el.dataset.tmdb)filmAnlegen(el.dataset.tmdb,el.dataset.typ,{w:1});}
  else if(a==='filmrunter'){eigenSetzen(el.dataset.id,{w:0});}
});
})();
