/* ============================ FILME (Reiter „Filme“, Chris 28.12.2026) ============================
   Eigene Datei, damit index.html schlank bleibt. Daten: filme.json (Chris' IMDb-Exporte, per scripts/filme-csv.mjs gebaut)
   und /api/ranking/filme (Streaming in Deutschland und Rotten Tomatoes, vom Server selten geholt, siehe src/lib/ranking/filme.ts).
   Schon bewertete Titel gelten als gesehen. „Passt“ ist eine einfache Prognose aus deinen eigenen Noten (Genre, Regie, IMDb), kein Claude-Aufruf. */
(function(){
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

async function filmLaden(){
  state.filmLaedt=true;
  try{
    const [a,b]=await Promise.all([
      fetch('/game-ranking/filme.json',{credentials:'same-origin'}).then(r=>r.ok?r.json():null),
      fetch('/api/ranking/filme',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null)]);
    if(!a)throw 0;
    state.filmListe=a;state.filmServer=b||{filme:{},stand:null,schluessel:{}};state.filmModell=modell(a.filme);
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
const rtCell=w=>w&&w.rt!=null?`<b style="color:${w.rt>=75?'var(--green)':w.rt>=60?'var(--gold)':'var(--red)'}">${w.rt} %</b>`:'<span class="small">–</span>';
const noteFarbe=n=>n>=8?'var(--green)':n>=6?'var(--gold)':'var(--red)';

window.renderFilme=function(){
  if(!SERVER){$('#main').innerHTML='<div class="card"><h2>Filme</h2><p class="sub">Der Film-Reiter läuft nur unter game-rankings.duckdns.org.</p></div>';return;}
  if(state.filmListe===undefined&&!state.filmLaedt)filmLaden();
  if(!state.filmListe){$('#main').innerHTML=`<div class="card"><h2>Filme</h2><p class="sub">${state.filmLaedt||state.filmListe===undefined?'lädt …':'Konnte nicht geladen werden. <a href="#" data-act="filmladen">Nochmal versuchen</a>'}</p></div>`;return;}
  const F=state.filmF,L=state.filmListe.filme,M=state.filmModell,S=state.filmServer;
  const gesehen=L.filter(f=>f.r!=null),offen=L.filter(f=>f.r==null&&f.w);
  const tipps=((S.tipps)||[]).map(t=>({id:t.imdb,t:t.t,y:t.y,typ:t.typ,g:t.g,ri:t.va,v:t.vc,d:'',min:null,r:null,txt:t.txt,_w:{nf:t.nf,prime:t.prime,rtl:t.rtl,rt:t.rt,tmdb:t.tmdb}}));
  const basis=F.ansicht==='offen'?offen:F.ansicht==='tipps'?tipps:gesehen;
  const lauf=F.ansicht!=='gesehen';
  const genres=Object.entries(basis.reduce((m,f)=>{f.g.forEach(g=>m[g]=(m[g]||0)+1);return m;},{})).sort((a,b)=>b[1]-a[1]).slice(0,12);
  const passt=f=>{const w=wo(f);
    return (F.art==='alle'||f.typ===F.art)&&(F.genre==='alle'||f.g.includes(F.genre))&&(!lauf||F.wo==='egal'||(F.wo==='abo'?abo(w):!!(w&&w[F.wo])));};
  const sorts={passt:f=>M.prog(f),imdb:f=>f.ri??-1,rt:f=>{const w=wo(f);return w&&w.rt!=null?w.rt:-1;},jahr:f=>f.y||0,note:f=>f.r??-1,stimmen:f=>f.v||0};
  const sk=lauf&&F.sort==='note'?'passt':F.sort;
  const list=basis.filter(passt).sort((a,b)=>sorts[sk](b)-sorts[sk](a));
  const geprueft=offen.filter(f=>wo(f)).length;
  const stand=S.stand?new Date(S.stand).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):null;
  const zahl=(k,v)=>basis.filter(f=>{const w=wo(f);return v==='egal'?true:v==='abo'?abo(w):!!(w&&w[v]);}).length;
  const keine=!S.schluessel||!S.schluessel.tmdb;
  const hinweis=keine?`<p class="small" style="color:var(--gold);margin:8px 0 0">Streaming ist noch nicht angeschlossen: Auf dem Server fehlt der kostenlose TMDB-Schlüssel (TMDB_API_KEY). Bis dahin zeigt der Reiter nur deine Listen und IMDb-Noten.</p>`:(S.schluessel.omdb?'':`<p class="small" style="color:var(--gold);margin:8px 0 0">Rotten Tomatoes fehlt noch: Auf dem Server ist kein OMDb-Schlüssel (OMDB_API_KEY) eingetragen.</p>`);
  const kopf=`<div class="card dhead"><div class="big" style="color:var(--green)">${list.length}<small>TITEL</small></div>
    <div><h2>Filme & Serien</h2><div class="small">Deine IMDb-Listen (Stand ${esc(state.filmListe.stand)}): ${offen.length} offen auf der Watchlist, ${gesehen.length} schon bewertet und damit gesehen. „Im Abo“ heißt: in Deutschland bei Netflix, Amazon Prime oder RTL+ ohne Leihgebühr. ${stand?`Streaming-Stand ${stand}, ${geprueft} von ${offen.length} geprüft.`:'Streaming noch nicht geholt.'} Streaming-Daten: JustWatch (über TMDB), Rotten Tomatoes über OMDb.</div>${hinweis}</div>
    <div class="kopfakt"><button class="btn sm" data-act="filmneu"${tipAttr('Holt Streaming und Wertungen neu (höchstens alle 6 Stunden, der Server holt selten und nachts von selbst)')}>Neu holen</button> <button class="btn sm" data-act="filmladen">Neu laden</button></div></div>
    <div class="card mt"><div class="chips"><span class="l">Ansicht</span>${[['offen',`Zum Schauen <span class="small">${offen.length}</span>`],['tipps',`Tipps für dich <span class="small">${tipps.length}</span>`],['gesehen',`Schon gesehen <span class="small">${gesehen.length}</span>`]].map(([k,t])=>fchip('filmF','fset','ansicht',k,t,F.ansicht===k)).join('')}</div>
    ${lauf?`<div class="chips" style="margin-top:6px"><span class="l">Wo</span>${[['abo','Irgendein Abo'],['nf','Netflix'],['prime','Prime'],['rtl','RTL+'],['egal','Egal']].map(([k,t])=>fchip('filmF','fset','wo',k,`${t} <span class="small">${zahl('wo',k)}</span>`,F.wo===k)).join('')}</div>`:''}
    <div class="chips" style="margin-top:6px"><span class="l">Art</span>${[['alle','Alle'],['f','Filme'],['s','Serien']].map(([k,t])=>fchip('filmF','fset','art',k,t,F.art===k)).join('')}</div>
    <div class="chips" style="margin-top:6px"><span class="l">Genre</span>${fchip('filmF','fset','genre','alle','Alle',F.genre==='alle')}${genres.map(([g,n])=>fchip('filmF','fset','genre',g,`${esc(g)} <span class="small">${n}</span>`,F.genre===g)).join('')}</div>
    <div class="chips" style="margin-top:6px"><span class="l">Sortieren</span>${[['passt','Passt','Prognose aus deinen Noten: IMDb-Wertung, deine Genres und deine Regisseure'],['imdb','IMDb',''],...(lauf?[['rt','Rotten Tomatoes','']]:[['note','Meine Note','']]),['jahr','Jahr',''],['stimmen','Bekanntheit','Zahl der IMDb-Stimmen']].map(([k,t,ti])=>fchip('filmF','fset','sort',k,t,sk===k,ti)).join('')}</div></div>`;
  const sicht=list.slice(0,F.n);
  const zeile=f=>{const w=wo(f),p=M.prog(f);
    return `<tr><td><a href="https://www.imdb.com/title/${esc(f.id)}/" target="_blank" rel="noopener"><b>${esc(f.t)}</b></a> <span class="small">${f.y||''}${f.typ==='s'?' · Serie':''}</span>
      ${f.txt?`<div class="small" style="max-width:520px">${esc(f.txt)}</div>`:''}<div class="small">${esc(f.g.join(', '))}${f.d?' · '+esc(f.d):''}${f.min?' · '+f.min+' min':''}</div></td>
      <td class="n"${tipAttr('Prognose für deine Note (1 bis 10) aus IMDb-Wertung, deinen Genre- und Regie-Noten')}><b style="font:700 22px/1 var(--disp);color:${noteFarbe(p)}">${f1(p)}</b></td>
      <td class="n">${f1(f.ri)}<div class="small">${f.v?Math.round(f.v/1000)+'k':''}</div></td>
      ${lauf?`<td class="n">${rtCell(w)}</td><td>${badges(w)}</td>`:`<td class="n"><b style="font:700 22px/1 var(--disp);color:${noteFarbe(f.r)}">${f.r}</b></td>`}</tr>`;};
  const tabelle=`<div class="scroll mt"><table><thead><tr><th>Titel</th><th class="n">Passt</th><th class="n">${F.ansicht==='tipps'?'TMDB':'IMDb'}</th>${lauf?'<th class="n">Rotten Tomatoes</th><th>Wo (Deutschland)</th>':'<th class="n">Meine Note</th>'}</tr></thead><tbody>
    ${sicht.map(zeile).join('')||`<tr><td colspan="5"><p class="small">${F.ansicht==='tipps'?'Noch keine Tipps: Sie kommen mit dem TMDB-Schlüssel auf dem Server, einmal pro Woche (oder „Neu holen“).':F.ansicht==='offen'&&!geprueft?'Streaming ist noch nicht geholt. Oben „Neu holen“ (oder Filter „Wo“ auf „Egal“).':'Nichts mit diesen Filtern.'}</p></td></tr>`}</tbody></table></div>
    ${list.length>sicht.length?`<div class="acts mt"><button class="btn sm" data-act="filmmehr">Mehr zeigen (${list.length-sicht.length} weitere)</button></div>`:''}`;
  $('#main').innerHTML=kopf+tabelle;
};

document.addEventListener('click',e=>{
  const el=e.target.closest&&e.target.closest('[data-act^="film"]');if(!el)return;
  const a=el.dataset.act;
  if(a==='filmneu'){e.preventDefault();filmNeu();}
  else if(a==='filmladen'){e.preventDefault();state.filmListe=undefined;filmLaden();}
  else if(a==='filmmehr'){state.filmF.n+=60;render();}
});
})();
