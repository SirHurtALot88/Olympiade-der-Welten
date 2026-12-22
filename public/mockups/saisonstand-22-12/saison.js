// MOCKUP, kein Spielcode. Rahmen und Beispielwelt der Saisonstand-Seiten (22.12.). Baut auf basis.js auf (Kopie aus den Bestenlisten).
// Die Saison wird hier wirklich durchgespielt (fester Zufall), damit jede Zahl zur anderen passt: Punkte = Summe der Bereiche,
// Verhältnis = Summe der Ergebnisse, Platzverlauf = Tabelle nach jedem Spieltag. Alle Werte sind Beispielwerte.
const SAISON = 9, GESPIELT = 13, TAGE = 20, NAECHSTER = GESPIELT + 1;
const BERNAME = { POW: "Power", SPE: "Speed", MEN: "Mental", SOC: "Social" };
// Je Spieltag zwei Disziplinen für die ganze Liga, jede Disziplin zweimal je Saison (im Spiel je Spielstand gezogen).
const PLAN = [["tennis", "hockey"], ["showcase", "mini-dm"], ["climbing", "speed-schach"], ["football", "wettessen"], ["fechten", "battlefield"],
  ["time-trial", "gewichtheben"], ["i-spy", "tdm"], ["basketball", "staffel"], ["takeshis-castle", "eiskunstlauf"], ["spurt", "breaking"],
  ["hockey", "i-spy"], ["tennis", "breaking"], ["time-trial", "showcase"], ["spurt", "basketball"], ["climbing", "mini-dm"],
  ["fechten", "eiskunstlauf"], ["football", "tdm"], ["gewichtheben", "speed-schach"], ["takeshis-castle", "staffel"], ["wettessen", "battlefield"]];
// Drei-Punkte-Regel: Sieg in einer Disziplin mit 5 oder 6 Plätzen bringt 3 Punkte, sonst 2; Unentschieden 1.
const siegPunkte = (d) => d.slots >= 5 ? 3 : 2;
const tagMax = (st) => PLAN[st - 1].reduce((a, id) => a + siegPunkte(dVon(id)), 0);
const REST_MAX = Array.from({ length: TAGE - GESPIELT }, (_, i) => tagMax(NAECHSTER + i)).reduce((a, b) => a + b, 0);
const LIGA_IDS = {
  1: ["R-L", "N-W", "Z-H", "D-P", "R-C", "L-D", "P-S", "L-R", "B-P", "C-K", "N-N", "C-S", "H-R", "W-D", "C-D", "G-G", "W-W", "M-S", "V-V", "P-C"],
  2: Object.keys(TEAMS).filter((k) => !["R-L", "N-W", "Z-H", "D-P", "R-C", "L-D", "P-S", "L-R", "B-P", "C-K", "N-N", "C-S", "H-R", "W-D", "C-D", "G-G", "W-W", "M-S", "V-V", "P-C"].includes(k)),
};
// Menschliche Manager (im Spiel ownerId) und Rivalen des eigenen Teams (rivalTeamIds).
const MENSCH = { "D-P": "Chris", "H-R": "Franky", "C-K": "Ramona" };
const RIVALEN = ["R-C", "W-W"];
// Zonen je Liga: Platz 1 Meister; Liga 1 Platz 17/18 Relegation gegen Liga 2 Platz 4/3 (Best of 3), 19/20 steigen ab; Liga 2 Platz 1/2 steigen auf.
const ZONE = {
  1: (p) => p === 1 ? "meister" : p >= 19 ? "ab" : p >= 17 ? "rel" : "",
  2: (p) => p <= 2 ? "auf" : p <= 4 ? "relauf" : "",
};
const ZONENNAME = { meister: "Meister", ab: "Abstieg", rel: "Relegation", auf: "Aufstieg", relauf: "Aufstiegsspiele" };

function baueLiga(nr, saat) {
  const r = zufall(saat || (nr === 1 ? 2289 : 1007)), zw = (a, b) => a + (b - a) * r(), glocke = () => (r() + r() + r() + r() - 2) / .577;
  const grenze = (x, a, b) => Math.max(a, Math.min(b, x));
  const ids = [...LIGA_IDS[nr]];
  const T = {};
  ids.forEach((id) => {
    const st = id === MEIN ? .8 : zw(.4, .84) - (nr === 2 ? .12 : 0), prof = { POW: zw(.82, 1.18), SPE: zw(.82, 1.18), MEN: zw(.82, 1.18), SOC: zw(.82, 1.18) };
    const ks = {}; DISZ.forEach((d) => { ks[d.id] = Math.round((50 + 26 * grenze(st * prof[d.ber] * zw(.88, 1.12), .05, 1.05)) * 10) / 10; });
    const pool = 56 + 2 * Math.floor(zw(0, 15));
    T[id] = { id, name: TEAMS[id], ks, kader: Math.round(DISZ.reduce((a, d) => a + ks[d.id], 0) / DISZ.length * 10) / 10, tage: [], verlauf: [], pkt: 0, p3: 0, p2: 0, u: 0, n: 0, eig: 0, geg: 0, ber: { POW: 0, SPE: 0, MEN: 0, SOC: 0 }, dpkt: {},
      karten: { pool, rest: Math.round(pool * (1 - GESPIELT / TAGE * zw(.55, 1.15))) }, verl: Math.floor(Math.pow(r(), 1.6) * 6) };
  });
  // Spielplan: jeder gegen jeden (19 Runden), Spieltag 20 ist das Rückspiel von Spieltag 1.
  const a = [...ids].sort(() => r() - .5), runden = [];
  for (let k = 0; k < a.length - 1; k++) {
    runden.push(Array.from({ length: a.length / 2 }, (_, i) => k % 2 ? [a[a.length - 1 - i], a[i]] : [a[i], a[a.length - 1 - i]]));
    a.splice(1, 0, a.pop());
  }
  runden.push(runden[0].map(([h, g]) => [g, h]));
  const ordnung = (x, y) => y.pkt - x.pkt || (y.eig - y.geg) - (x.eig - x.geg) || y.eig - x.eig || x.name.localeCompare(y.name);
  for (let st = 1; st <= GESPIELT; st++) {
    for (const [h, g] of runden[st - 1]) {
      const A = T[h], B = T[g], ta = { st, geg: g, heim: true, d: [], pkt: 0 }, tb = { st, geg: h, heim: false, d: [], pkt: 0 };
      for (const id of PLAN[st - 1]) {
        const d = dVon(id), m = (A.ks[id] - B.ks[id]) * .15 + glocke() * 1.6;
        const ea = grenze(Math.round(5.4 + m / 2 + glocke() * .9), 0, 10), eb = grenze(Math.round(5.4 - m / 2 + glocke() * .9), 0, 10), sp = siegPunkte(d);
        const pa = ea > eb ? sp : ea === eb ? 1 : 0, pb = eb > ea ? sp : ea === eb ? 1 : 0;
        ta.d.push({ id, eig: ea, geg: eb, pkt: pa }); tb.d.push({ id, eig: eb, geg: ea, pkt: pb });
        for (const [X, e, f, p] of [[A, ea, eb, pa], [B, eb, ea, pb]]) {
          X.pkt += p; X.eig += e; X.geg += f; X.ber[d.ber] += p; X.dpkt[id] = (X.dpkt[id] || 0) + p;
          if (p === 3) X.p3++; else if (p === 2) X.p2++; else if (p === 1) X.u++; else X.n++;
        }
        ta.pkt += pa; tb.pkt += pb;
      }
      A.tage.push(ta); B.tage.push(tb);
    }
    [...ids].map((id) => T[id]).sort(ordnung).forEach((x, i) => x.verlauf.push(i + 1));
  }
  const teams = ids.map((id) => T[id]).sort(ordnung);
  teams.forEach((x, i) => {
    x.platz = i + 1; x.vor = x.verlauf[GESPIELT - 2]; x.wechsel = x.vor - x.platz; x.verh = x.eig - x.geg; x.abst = teams[0].pkt - x.pkt;
    x.zone = ZONE[nr](x.platz); x.form6 = x.tage.slice(-6); x.form3 = x.tage.slice(-3).reduce((s, t) => s + t.pkt, 0);
    x.rest = runden.slice(GESPIELT).map((paare, i) => { const p = paare.find((q) => q.includes(x.id)); return { st: NAECHSTER + i, geg: p[0] === x.id ? p[1] : p[0], heim: p[0] === x.id, rueck: NAECHSTER + i === TAGE }; });
  });
  // Ränge im Feld der Liga: Kaderstärke gesamt, je Disziplin und Punkte je Bereich.
  const rangNach = (wert) => { const l = [...teams].sort((x, y) => wert(y) - wert(x)); return (x) => l.findIndex((y) => wert(y) === wert(x)) + 1; };
  const rk = rangNach((x) => x.kader); teams.forEach((x) => { x.kaderRang = rk(x); x.ksRang = {}; x.berRang = {}; });
  DISZ.forEach((d) => { const f = rangNach((x) => x.ks[d.id]); teams.forEach((x) => { x.ksRang[d.id] = f(x); }); });
  Object.keys(BERNAME).forEach((b) => { const f = rangNach((x) => x.ber[b]); teams.forEach((x) => { x.berRang[b] = f(x); }); });
  teams.forEach((x) => { x.restSchnitt = x.rest.reduce((s, e) => s + T[e.geg].platz, 0) / x.rest.length; });
  const rr = [...teams].sort((x, y) => y.restSchnitt - x.restSchnitt); teams.forEach((x) => { x.restRang = rr.indexOf(x) + 1; });
  return { nr, teams, T, paare: runden[NAECHSTER - 1] };
}

// Rahmen der App wie bei den Bestenlisten: Seitenleiste, Kopfzeile mit Reitern, Liga-Schalter, Saison und Kasse.
// Der frühere Reiter „Bestenliste“ ist die eigene Seite Bestenliste (public/mockups/bestenlisten-22-12), hier nur noch der Sprung dorthin.
function rahmenSaison(reiter, liga) {
  const R = [["Tabelle", "tabelle.html"], ["Disziplin-Matrix"], ["Saisonverlauf"]];
  document.body.insertAdjacentHTML("afterbegin", `<div class="app">
  <aside class="rail"><b></b><i></i><i></i><i></i><i class="an"></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></aside>
  <div class="top">
    <h1><small>LIGA &amp; STATISTIK</small>Saisonstand</h1>
    <div class="reiter">${R.map(([n, h]) => `<a ${h ? `href="${h}?liga=${liga}"` : ""} class="${n === reiter ? "an" : ""}">${n}</a>`).join("")}<a class="sprung"${tip("Bestenliste", [["Spieler, Teams, Awards, Rekorde", "eigene Seite"]], "Der frühere Reiter Bestenliste ist jetzt die Seite Bestenliste, für die Saison und ewig.")}>Bestenliste ›</a></div>
    <div class="zeit"><a href="?liga=1" class="${liga === 1 ? "an" : ""}">Liga 1</a><a href="?liga=2" class="${liga === 2 ? "an" : ""}">Liga 2</a></div>
    <div class="welt"${tip("Welt wählen", [["Olympiade", "Liga 1 und Liga 2"], ["Aurelien, Brumeval, Solmara, Vesperia", "Auslandsligen"]])}>Olympiade <i>▾</i></div>
    <div class="rest"><div class="kach">Saison ${SAISON} · Spieltag<b>${NAECHSTER} / ${TAGE}</b></div><div class="kach">Kasse<b>55,3 C</b></div><div class="weiter">WEITER</div></div>
  </div>
  <main class="seite" id="seite"></main>
</div>`);
}
