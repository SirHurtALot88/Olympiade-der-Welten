#!/usr/bin/env node
/**
 * SPONSOR-VERTRAGSARTEN: HEUTE GEGEN VORSCHLAG (Konzept docs/design/sponsoren-sterne-konzept-07-12.md, Abschnitt 4).
 *
 * Reines Rechenskript, kein Spielstand, kein Import aus lib/ (laeuft mit nacktem node). Die HEUTIGEN Formeln sind aus
 * lib/sponsors/sponsor-topf-modell.ts abgeschrieben (SPONSOR_TOPF.proPlatz, steigungKaderErsatz, Hebel 0,5 / 1 / 1,5); wer dort
 * etwas aendert, muss die Konstanten hier nachziehen.
 *
 *   node scripts/sponsor-vertragsarten-tabelle.mjs                 Liga 1, ab Saison 2 (sigma 1)
 *   node scripts/sponsor-vertragsarten-tabelle.mjs --liga 2
 *   node scripts/sponsor-vertragsarten-tabelle.mjs --saison1       sigma 0,5 und breitere Streuung der Endraenge
 *   node scripts/sponsor-vertragsarten-tabelle.mjs --mittel 66     mittlerer Grundbetrag der Liga in C (Standard 66, Chris' Bildschirmfoto)
 *   node scripts/sponsor-vertragsarten-tabelle.mjs --alle          alle Erwartungsraenge 1 bis 16 statt 2, 8, 15
 *   node scripts/sponsor-vertragsarten-tabelle.mjs --json          Maschinenlesbar
 *
 * Annahmen, die NICHT aus dem Code kommen und vor dem Bau am echten Spiel nachzumessen sind:
 *   - Verteilung der Endraenge: latente Staerke = Erwartungsrang + Rauschen, Rang = Sortierung. Das Rauschen wird so gewaehlt, dass der
 *     Rueckfall zur Mitte die im Code genannte Steigung 0,7 trifft (`erwarteterEndrang`); in Saison 1 Steigung 0,45 (Erwartung trifft schlecht).
 *   - Die 16 Teams einer Liga stehen auf den Erwartungsraengen 1 bis 16.
 */

const arg = (name) => process.argv.includes(`--${name}`);
const wert = (name, standard) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] != null ? Number(process.argv[i + 1]) : standard;
};

const LIGA = wert("liga", 1) === 2 ? 2 : 1;
const SAISON1 = arg("saison1");
const MITTEL = wert("mittel", 66);
const N = 16;
const LAEUFE = wert("laeufe", 60000);

// ── Heute (abgeschrieben aus SPONSOR_TOPF) ─────────────────────────────────────────────────────────
const HEUTE = {
  proPlatz: { 1: 3.0, 2: 2.5 },
  steigung: { 1: 1.8, 2: 1.6 },
  sigmaSaison1: 0.5,
  hebel: { fest: 0.5, leistung: 1, praemie: 1.5 },
  zielEinsatz: { fest: 0, leistung: 4, praemie: 8 },
};

// ── Vorschlag (Konzept Abschnitt 4) ────────────────────────────────────────────────────────────────
const NEU = {
  /** Fest: fester Anteil des Grundbetrags, keine Rangwirkung. */
  festAnteil: 0.98,
  /** Leistung: Platzgeld je Platz gegen den Zielrang als Anteil des Grundbetrags, gedeckelt auf so viele Plaetze. Erwartungswert 1,00 x G. */
  leistungJePlatz: 0.03,
  leistungDeckel: 4,
  /** Praemie: Garantie (Untergrenze) und der Erwartungswert-Anteil der drei Marken. Erwartungswert 0,85 + 0,17 = 1,02 x G. */
  praemieGarantie: 0.85,
  marken: [
    { name: "Soll", zielQuote: 0.55, evAnteil: 0.08 },
    { name: "Ueberraschung", zielQuote: 0.27, evAnteil: 0.05 },
    { name: "Sensation", zielQuote: 0.11, evAnteil: 0.04 },
  ],
};

const r1 = (x) => Math.round(x * 10) / 10;
const grundbetrag = (e) => MITTEL + HEUTE.steigung[LIGA] * ((N + 1) / 2 - e);

// ── Verteilung der Endraenge (Monte Carlo, fester Saatwert) ────────────────────────────────────────
function zufall(saat) {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function normal(rnd) {
  const u = Math.max(1e-12, rnd());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd());
}
/** Liefert je Lauf die Endraenge der Teams mit Erwartungsrang 1..16. */
function simuliere(rauschen, laeufe, saat) {
  const rnd = zufall(saat);
  const aus = new Array(laeufe);
  for (let l = 0; l < laeufe; l += 1) {
    const st = [];
    for (let e = 1; e <= N; e += 1) st.push([e + rauschen * normal(rnd), e]);
    st.sort((a, b) => a[0] - b[0]);
    const rang = new Uint8Array(N + 1);
    st.forEach(([, e], i) => { rang[e] = i + 1; });
    aus[l] = rang;
  }
  return aus;
}
function steigungVon(laeufe) {
  // Regression Endrang auf Erwartungsrang
  let sxy = 0, sxx = 0;
  const m = (N + 1) / 2;
  for (const rang of laeufe) for (let e = 1; e <= N; e += 1) { sxy += (e - m) * (rang[e] - m); sxx += (e - m) * (e - m); }
  return sxy / sxx;
}
function findeRauschen(zielSteigung) {
  let lo = 0.5, hi = 14;
  for (let i = 0; i < 22; i += 1) {
    const mid = (lo + hi) / 2;
    if (steigungVon(simuliere(mid, 4000, 11)) > zielSteigung) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

const ZIEL_STEIGUNG = SAISON1 ? 0.45 : 0.7;
const RAUSCHEN = findeRauschen(ZIEL_STEIGUNG);
const LAUF = simuliere(RAUSCHEN, LAEUFE, 20261207);
/** P(Endrang = r | Erwartungsrang e), Index [e][r]. */
const P = Array.from({ length: N + 1 }, () => new Float64Array(N + 1));
for (const rang of LAUF) for (let e = 1; e <= N; e += 1) P[e][rang[e]] += 1 / LAEUFE;
const mittelRang = (e) => { let s = 0; for (let r = 1; r <= N; r += 1) s += r * P[e][r]; return s; };
const kumuliert = (e, k) => { let s = 0; for (let r = 1; r <= k; r += 1) s += P[e][r]; return s; };

// ── Heute ──────────────────────────────────────────────────────────────────────────────────────────
/** Auszahlung heute ohne Liga-Ausgleich (alle anderen auf Erwartungsrang) und mit Ziel zu 50 % erfuellt (= 0). */
function heute(art, e, rang) {
  const sigma = SAISON1 ? HEUTE.sigmaSaison1 : 1;
  return grundbetrag(e) + HEUTE.proPlatz[LIGA] * sigma * HEUTE.hebel[art] * (e - rang);
}

// ── Vorschlag ──────────────────────────────────────────────────────────────────────────────────────
function vertragNeu(e) {
  const g = grundbetrag(e);
  // Leistung
  const zielrang = Math.round(mittelRang(e));
  const jePlatz = r1(NEU.leistungJePlatz * g);
  const platzgeld = (rang) => jePlatz * Math.max(-NEU.leistungDeckel, Math.min(NEU.leistungDeckel, zielrang - rang));
  let evPlatz = 0;
  for (let r = 1; r <= N; r += 1) evPlatz += P[e][r] * platzgeld(r);
  const sockel = r1(g - evPlatz);
  // Praemie: Marken an den Quantilen der eigenen Rangverteilung, Betrag = EV-Anteil / Trefferquote
  const garantie = r1(NEU.praemieGarantie * g);
  const marken = [];
  for (const m of NEU.marken) {
    let best = 1, abstand = Infinity;
    for (let k = 1; k <= N; k += 1) {
      const d = Math.abs(kumuliert(e, k) - m.zielQuote);
      if (d < abstand) { abstand = d; best = k; }
    }
    const letzte = marken[marken.length - 1];
    if (letzte && best >= letzte.rang) {
      // Am Tabellenrand fallen Marken zusammen (der Favorit kann nicht besser als Meister werden): der Anteil wandert in die letzte Marke.
      letzte.evAnteil += m.evAnteil;
      letzte.name = m.name;
    } else {
      marken.push({ name: m.name, rang: best, evAnteil: m.evAnteil });
    }
  }
  for (const m of marken) {
    m.quote = kumuliert(e, m.rang);
    m.betrag = r1((m.evAnteil * g) / m.quote);
    m.titel = m.rang === 1 ? "Meister" : m.rang <= 3 ? `Podest (Rang ${m.rang} oder besser)` : `Rang ${m.rang} oder besser`;
  }
  return {
    e, g: r1(g), zielrang, jePlatz, sockel, garantie, marken,
    fest: () => r1(NEU.festAnteil * g),
    leistung: (rang) => r1(sockel + platzgeld(rang)),
    praemie: (rang) => r1(garantie + marken.filter((m) => rang <= m.rang).reduce((s, m) => s + m.betrag, 0)),
  };
}
const ev = (e, f) => { let s = 0; for (let r = 1; r <= N; r += 1) s += P[e][r] * f(r); return s; };
const streu = (e, f) => { const m = ev(e, f); return Math.sqrt(ev(e, (r) => (f(r) - m) ** 2)); };

// ── Liga-Summe: wie weit weicht die Summe der Auszahlungen vom Plan ab? ────────────────────────────
function ligaAbweichung(mischung) {
  const v = Array.from({ length: N + 1 }, (_, e) => (e >= 1 ? vertragNeu(e) : null));
  const art = (e) => mischung === "gemischt" ? ["fest", "leistung", "praemie"][e % 3] : mischung;
  const zahl = (e, rang) => (art(e) === "fest" ? v[e].fest() : art(e) === "leistung" ? v[e].leistung(rang) : v[e].praemie(rang));
  let plan = 0;
  for (let e = 1; e <= N; e += 1) plan += v[e].g;
  const abw = LAUF.map((rang) => { let s = 0; for (let e = 1; e <= N; e += 1) s += zahl(e, rang[e]); return s - plan; });
  abw.sort((a, b) => a - b);
  const mittel = abw.reduce((a, b) => a + b, 0) / abw.length;
  const sd = Math.sqrt(abw.reduce((a, b) => a + (b - mittel) ** 2, 0) / abw.length);
  // Chris' Abnahme des Topfs: "alle Teams auf Erwartungsrang". Was zahlt die Liga dann gegen den Plan?
  let aufErwartung = -plan;
  for (let e = 1; e <= N; e += 1) aufErwartung += zahl(e, e);
  return { aufErwartung: r1(aufErwartung), plan: r1(plan), mittel: r1(mittel), streuung: r1(sd), p05: r1(abw[Math.floor(abw.length * 0.05)]), p95: r1(abw[Math.floor(abw.length * 0.95)]) };
}

// ── Ausgabe ────────────────────────────────────────────────────────────────────────────────────────
const RAENGE = [1, 2, 4, 8, 12, 16];
const ERWARTUNG = arg("alle") ? Array.from({ length: N }, (_, i) => i + 1) : [2, 8, 15];
const z = (x) => x.toFixed(1).replace(".", ",").padStart(7);
const vz = (x) => ((x >= 0 ? "+" : "−") + Math.abs(x).toFixed(1).replace(".", ",")).padStart(7);

const daten = ERWARTUNG.map((e) => {
  const v = vertragNeu(e);
  const zeilen = RAENGE.map((rang) => ({
    rang,
    heute: { fest: r1(heute("fest", e, rang)), leistung: r1(heute("leistung", e, rang)), praemie: r1(heute("praemie", e, rang)) },
    neu: { fest: v.fest(), leistung: v.leistung(rang), praemie: v.praemie(rang) },
  }));
  const kenn = (f) => ({ erwartung: r1(ev(e, f)), streuung: r1(streu(e, f)), min: r1(Math.min(...Array.from({ length: N }, (_, i) => f(i + 1)))), max: r1(Math.max(...Array.from({ length: N }, (_, i) => f(i + 1)))) });
  return {
    erwartungsrang: e, grundbetrag: v.g, erwarteterEndrang: r1(mittelRang(e)), zielrang: v.zielrang,
    leistung: { sockel: v.sockel, jePlatz: v.jePlatz, deckelPlaetze: NEU.leistungDeckel },
    praemie: { garantie: v.garantie, marken: v.marken.map((m) => ({ titel: m.titel, rang: m.rang, betrag: m.betrag, trefferquote: Math.round(m.quote * 100) })) },
    zeilen,
    heute: { fest: kenn((r) => heute("fest", e, r)), leistung: kenn((r) => heute("leistung", e, r)), praemie: kenn((r) => heute("praemie", e, r)) },
    neu: { fest: kenn(() => v.fest()), leistung: kenn((r) => v.leistung(r)), praemie: kenn((r) => v.praemie(r)) },
  };
});
const liga = { nurPraemie: ligaAbweichung("praemie"), nurLeistung: ligaAbweichung("leistung"), nurFest: ligaAbweichung("fest"), gemischt: ligaAbweichung("gemischt") };

if (arg("json")) {
  console.log(JSON.stringify({ liga: LIGA, saison1: SAISON1, mittel: MITTEL, rauschen: r1(RAUSCHEN), steigung: Math.round(steigungVon(LAUF) * 100) / 100, teams: daten, ligaSumme: liga }, null, 2));
  process.exit(0);
}

console.log(`Sponsor-Vertragsarten: heute gegen Vorschlag   Liga ${LIGA}, ${SAISON1 ? "Saison 1 (sigma 0,5)" : "ab Saison 2"}, mittlerer Grundbetrag ${MITTEL} C`);
console.log(`Endrang-Modell: Rauschen ${RAUSCHEN.toFixed(2)} Plaetze, Rueckfall zur Mitte ${steigungVon(LAUF).toFixed(2)} (Ziel ${ZIEL_STEIGUNG}), ${LAEUFE} Laeufe\n`);
for (const d of daten) {
  console.log(`Erwartungsrang ${d.erwartungsrang}   Grundbetrag ${z(d.grundbetrag).trim()} C   erwarteter Endrang ${String(d.erwarteterEndrang).replace(".", ",")}   Zielrang ${d.zielrang}`);
  console.log(`  Vorschlag Leistung: Sockel ${z(d.leistung.sockel).trim()} C, ${z(d.leistung.jePlatz).trim()} C je Platz gegen Rang ${d.zielrang}, hoechstens ${d.leistung.deckelPlaetze} Plaetze`);
  console.log(`  Vorschlag Praemie:  Garantie ${z(d.praemie.garantie).trim()} C; ${d.praemie.marken.map((m) => `${m.titel} +${z(m.betrag).trim()} C (${m.trefferquote} %)`).join("; ")}`);
  console.log("  Endrang |      HEUTE  Fest  Leistg  Praemie |     NEU  Fest  Leistg  Praemie");
  for (const zl of d.zeilen) {
    console.log(`  ${String(zl.rang).padStart(7)} |          ${z(zl.heute.fest)} ${z(zl.heute.leistung)} ${z(zl.heute.praemie)} |       ${z(zl.neu.fest)} ${z(zl.neu.leistung)} ${z(zl.neu.praemie)}`);
  }
  console.log(`  Erwartg |          ${z(d.heute.fest.erwartung)} ${z(d.heute.leistung.erwartung)} ${z(d.heute.praemie.erwartung)} |       ${z(d.neu.fest.erwartung)} ${z(d.neu.leistung.erwartung)} ${z(d.neu.praemie.erwartung)}`);
  console.log(`  Streuung|          ${z(d.heute.fest.streuung)} ${z(d.heute.leistung.streuung)} ${z(d.heute.praemie.streuung)} |       ${z(d.neu.fest.streuung)} ${z(d.neu.leistung.streuung)} ${z(d.neu.praemie.streuung)}`);
  const h = d.heute, n = d.neu;
  console.log(`  Praemie gegen Fest:  heute bester Fall ${vz(h.praemie.max - h.fest.max)} / schlechtester ${vz(h.praemie.min - h.fest.min)}   neu bester Fall ${vz(n.praemie.max - n.fest.max)} / schlechtester ${vz(n.praemie.min - n.fest.min)}\n`);
}
console.log("Liga-Summe im Vorschlag: Abweichung der ausgezahlten Summe einer 16er-Liga vom Plan (Summe der Grundbetraege), in C");
console.log("  Mischung         Plan    Mittel  Streuung     5 %    95 %   alle auf Erwartungsrang");
for (const [name, l] of Object.entries(liga)) {
  console.log(`  ${name.padEnd(12)} ${z(l.plan)}   ${vz(l.mittel)}   ${z(l.streuung)} ${vz(l.p05)} ${vz(l.p95)}   ${vz(l.aufErwartung)}`);
}
console.log("\nLesehilfe: 'Mittel' ist der Wagniszuschlag der Mischung (Fest 0,98 / Leistung 1,00 / Praemie 1,02 x Grundbetrag), 'Streuung' das, was je");
console.log("Saison in den Uebertrag des naechsten Topfs laeuft (SPONSOR_TOPF.uebertragDeckel = 3 % des Topfs).");
