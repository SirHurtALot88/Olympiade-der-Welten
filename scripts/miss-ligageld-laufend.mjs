/**
 * KURZER MODELLCHECK Ligageld `laufend` gegen `wertung` (21.12., Chris: "S1 nach Ergebnis von S1, dann S2+S1, also die aktuelle plus die vier letzten").
 *
 *   node scripts/miss-ligageld-laufend.mjs [--saisons 40] [--seeds 200]
 *
 * Kleines Modell, KEIN Spiel: 20 + 20 Klubs, 3 Auf-/Absteiger, 38 Spieltage. Jeder Klub hat eine Grundstaerke; Geld wirkt mit dem Faktor `beta` auf die Staerke
 * der Folgesaison (Einnahmen je Spieltag zu 1/N nach der Rechnung des Spiels: Sockel 50 % + Platzgeld 50 % linear, Platz 1 = 3 x Platz 20, Liga 2 halb so viel).
 * Verglichen werden die Wertung nur mit Vorjahren (`wertung`: fuenf Vorjahre 5:4:3:2:1) und mit laufender Saison (`laufend`: Tabelle von heute Gewicht 5, vier Vorjahre 4:3:2:1).
 * Gemessen: Klassenerhalt der Aufsteiger, sofortige Rueckkehr der Absteiger, Einnahmen-Abstand Beste/Letzte (Saison-Mittel). Die Zahlen sind Vergleichswerte, keine Spielmessung
 * (Spielmessung nur nach Chris' Ja).
 */
const arg = (n, d) => { const i = process.argv.indexOf(n); return i >= 0 ? Number(process.argv[i + 1]) : d; };
const SAISONS = arg("--saisons", 40);
const SEEDS = arg("--seeds", 200);
const N = 20, AUF = 3, TAGE = 38;
const MITTE = { 1: 48, 2: 24 };
const GEW = [5, 4, 3, 2, 1];

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function normal(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
const preis = (liga, rang) => MITTE[liga] * (0.5 + 0.5 * (1 + ((N + 1) / 2 - rang) / ((N - 1) / 2)));
function raenge(werte) { // kleiner = besser, Gleichstand teilt den Mittelwert; Rueckgabe je Index
  const idx = werte.map((_, i) => i).sort((a, b) => werte[a] - werte[b] || a - b);
  const aus = new Array(werte.length);
  for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && Math.abs(werte[idx[j + 1]] - werte[idx[i]]) < 1e-9) j++; for (let k = i; k <= j; k++) aus[idx[k]] = (i + 1 + j + 1) / 2; i = j + 1; }
  return aus;
}
function zahl(plaetze) { let s = 0, g = 0; plaetze.forEach((p, a) => { if (p != null) { s += GEW[a] * p; g += GEW[a]; } }); return g ? s / g : null; }

function lauf(modus, beta, seed) {
  const r = rng(seed);
  const klubs = Array.from({ length: 2 * N }, (_, i) => ({ basis: normal(r) - (i < N ? 0 : 0.7), liga: i < N ? 1 : 2, hist: [], geld: 1 }));
  const st = { halten: 0, aufN: 0, zurueck: 0, abN: 0, spreiz: 0, spreizN: 0 };
  for (let s = 1; s <= SAISONS; s++) {
    const stk = klubs.map((k) => k.basis + beta * (k.geld - 1));
    const vorjahre = klubs.map((k) => k.hist.slice(0, modus === "laufend" ? 4 : 5));
    const wertungVorjahre = (i, jetzt) => zahl(modus === "laufend" ? [jetzt, ...vorjahre[i]] : vorjahre[i]);
    const summe = klubs.map((k, i) => (wertungVorjahre(i, null) == null && s === 1 ? 0 : 0));
    const cum = klubs.map(() => 0);
    const einn = klubs.map(() => 0);
    for (let d = 1; d <= TAGE; d++) {
      klubs.forEach((_, i) => { cum[i] += stk[i] + 1.6 * normal(r); });
      for (const liga of [1, 2]) {
        const ids = klubs.map((k, i) => (k.liga === liga ? i : -1)).filter((i) => i >= 0);
        const tab = raenge(ids.map((i) => -cum[i])); // 1 = meiste Punkte
        const jetztPlatz = new Map(ids.map((i, j) => [i, (liga - 1) * N + tab[j]]));
        const z = ids.map((i) => wertungVorjahre(i, modus === "laufend" ? jetztPlatz.get(i) : null));
        const mittel = (() => { const g = z.filter((v) => v != null); return g.length ? g.reduce((a, b) => a + b, 0) / g.length : 0; })();
        const rang = raenge(z.map((v) => (v == null ? mittel : v)));
        ids.forEach((i, j) => { einn[i] += preis(liga, rang[j]) / TAGE; });
      }
    }
    const platz = new Array(2 * N);
    for (const liga of [1, 2]) {
      const ids = klubs.map((k, i) => (k.liga === liga ? i : -1)).filter((i) => i >= 0);
      const tab = raenge(ids.map((i) => -cum[i]));
      ids.forEach((i, j) => { platz[i] = tab[j]; });
    }
    if (s > 6) { // Einschwingen
      const l1 = klubs.map((k, i) => i).filter((i) => klubs[i].liga === 1);
      const best = Math.max(...l1.map((i) => einn[i])), schlecht = Math.min(...l1.map((i) => einn[i]));
      st.spreiz += best / schlecht; st.spreizN += 1;
      klubs.forEach((k, i) => {
        if (k.neuAuf && k.liga === 1) { st.aufN += 1; if (platz[i] <= N - AUF) st.halten += 1; }
        if (k.neuAb && k.liga === 2) { st.abN += 1; if (platz[i] <= AUF) st.zurueck += 1; }
      });
    }
    const mittelEinn = einn.reduce((a, b) => a + b, 0) / einn.length;
    klubs.forEach((k, i) => { k.geld = einn[i] / mittelEinn; k.hist.unshift((k.liga - 1) * N + platz[i]); k.neuAuf = false; k.neuAb = false; });
    const l1 = klubs.map((k, i) => i).filter((i) => klubs[i].liga === 1).sort((a, b) => platz[a] - platz[b]);
    const l2 = klubs.map((k, i) => i).filter((i) => klubs[i].liga === 2).sort((a, b) => platz[a] - platz[b]);
    for (const i of l1.slice(N - AUF)) { klubs[i].liga = 2; klubs[i].neuAb = true; }
    for (const i of l2.slice(0, AUF)) { klubs[i].liga = 1; klubs[i].neuAuf = true; }
  }
  return st;
}

console.log(`Modellcheck Ligageld (${SAISONS} Saisons, ${SEEDS} Saaten, 20+20 Klubs, 3 Auf/Ab, ${TAGE} Spieltage)`);
console.log("beta = Wirkung der Geldlage auf die Staerke der Folgesaison (Staerke in Standardabweichungen je 100 % Mehrgeld)\n");
console.log("| beta | Modus | Klassenerhalt Aufsteiger | sofort zurueck Absteiger | Einnahmen Bester/Letzter L1 |");
console.log("|---|---|---|---|---|");
for (const beta of [0.5, 1.0, 1.5]) {
  for (const modus of ["wertung", "laufend"]) {
    const t = { halten: 0, aufN: 0, zurueck: 0, abN: 0, spreiz: 0, spreizN: 0 };
    for (let k = 1; k <= SEEDS; k++) { const x = lauf(modus, beta, 1000 + k); for (const key of Object.keys(t)) t[key] += x[key]; }
    console.log(`| ${beta} | ${modus} | ${(100 * t.halten / t.aufN).toFixed(0)} % | ${(100 * t.zurueck / t.abN).toFixed(0)} % | ${(t.spreiz / t.spreizN).toFixed(2)} |`);
  }
}
