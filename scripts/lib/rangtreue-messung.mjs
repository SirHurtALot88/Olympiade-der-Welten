// ===================================================================================
// GEMEINSAMER KERN der kaderfesten Rangtreue-Messung — herausgezogen aus
// scripts/miss-alle-disziplinen.mjs, damit scripts/pruefe-rangtreue-schranke.mjs (die
// CI-Schranke, docs/design/messgrundlage-kaderfest.md) dieselbe Rechnung benutzt statt einer
// zweiten, die auseinanderlaufen koennte.
//
// Hintergrund: docs/design/projekt-ueberwachung-opus.md Abschnitt 1.3. `disziplinProbe` mass
// bis 03.09.2026 IMMER denselben 17-Spieler-Testkader in derselben Paarung; Kaderwechsel bei
// UNVERAENDERTER Mechanik bewegten rho um bis zu 0,73. Seither misst `disziplinProbe` optional
// ueber eine KADER-FAMILIE (`opt.kaderFamilie`, s. battle-mode.engine.js) und dieses Modul
// bildet daraus Median und Spannweite je Disziplin.
// ===================================================================================
import { existsSync, readFileSync } from "node:fs";

// DIE RHO-SCHRANKEN aus CLAUDE.md ("Die Abnahme jeder Disziplin: ein Spiel, nicht eine Saison"),
// rho kaderfest in EINEM Spiel. Chris am 17.11., woertlich: "Rangtreue auf 0,75 als min legen".
// Seitdem gibt es drei Stufen statt einer: die harte MINDESTschranke 0,75 (darunter ist eine
// Disziplin durchgefallen, darunter wird ein Waechter rot), das ZIEL ueber 0,80 und das angestrebte
// 0,85. Zwischen 0,75 und 0,80 besteht eine Disziplin, liegt aber unter dem Ziel.
export const RHO_MINDESTSCHRANKE = 0.75;
export const RHO_ZIEL = 0.80;
export const RHO_ANGESTREBT = 0.85;

/** Abnahme-Label fuer einen rho-je-Spiel-Wert nach den drei Stufen oben. */
export function rhoAbnahmeLabel(r) {
  if (r >= RHO_ANGESTREBT) return "bestanden (>=0,85)";
  if (r >= RHO_ZIEL) return "bestanden";
  if (r >= RHO_MINDESTSCHRANKE) return "bestanden (unter Ziel 0,80)";
  return "durchgefallen (<0,75)";
}

// Spearman ueber Paare {eig, wert}. Bindungen bekommen den Durchschnittsrang, sonst
// verzerren gleiche Werte (bei Bahn-Platzierungen keine Seltenheit) das Ergebnis.
export function rho(paare) {
  const n = paare.length;
  if (n < 3) return NaN;
  const rang = (key) => {
    const s = paare.map((p, i) => ({ i, v: p[key] })).sort((a, b) => b.v - a.v);
    const r = new Array(n);
    let k = 0;
    while (k < n) {
      let j = k;
      while (j + 1 < n && s[j + 1].v === s[k].v) j++;
      const mittel = (k + j) / 2 + 1;
      for (let m = k; m <= j; m++) r[s[m].i] = mittel;
      k = j + 1;
    }
    return r;
  };
  const a = rang("eig"), b = rang("wert");
  const ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
  let sab = 0, sa = 0, sb = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma, db = b[i] - mb;
    sab += da * db; sa += da * da; sb += db * db;
  }
  return sab / Math.sqrt(sa * sb || 1);
}

// rho je Spiel (gemittelt ueber alle Spiele) und rho ueber die Saison (Teilnehmer erst
// mitteln, dann einmal ordnen) fuer EINE `spiele`-Liste aus disziplinProbe.
export function auswerten(spieleListe) {
  const jeSpiel = spieleListe.map((s) => rho(s.teilnehmer)).filter((v) => !Number.isNaN(v));
  const agg = new Map();
  for (const s of spieleListe) for (const t of s.teilnehmer) {
    const a = agg.get(t.n) || { n: t.n, eig: 0, wert: 0, k: 0 };
    a.eig += t.eig; a.wert += t.wert; a.k++; agg.set(t.n, a);
  }
  const saison = rho([...agg.values()].map((a) => ({ eig: a.eig / a.k, wert: a.wert / a.k })));
  return {
    spiel: jeSpiel.reduce((a, b) => a + b, 0) / Math.max(1, jeSpiel.length),
    saison, teilnehmer: agg.size,
  };
}

// Gibt `true` zurueck, wenn IRGENDEIN Teilnehmer in der Spieleliste als Torwart markiert
// ist (Fable-Recherche 1.1/3.1: Hockeys Torwart-Wert ist eine andere Formel als die der
// Feldspieler und schwankt je Spiel binomial staerker, als der reale Faehigkeitsunterschied
// zwischen bestem und schlechtestem Torwart ausmacht — die rho-Schranke soll ihn deshalb
// NICHT mitordnen). Fuer jede andere Disziplin ist `torwart` nie gesetzt, die Funktion
// liefert also `false` und die aufrufende Seite laesst die Feldspieler-Spalte einfach weg.
export function hatTorwart(spieleListe) {
  return spieleListe.some((s) => s.teilnehmer.some((t) => t.torwart === true));
}

// Dieselbe `spiele`-Liste OHNE die als Torwart markierten Teilnehmer — fuer `auswerten()`,
// wenn nur die Feldspieler geordnet werden sollen.
export function ohneTorwart(spieleListe) {
  return spieleListe.map((s) => ({ ...s, teilnehmer: s.teilnehmer.filter((t) => !t.torwart) }));
}

// H4 (Hockey-Opus-Review Abschnitt 4.4/6, 02.10.): "eine Rangtreue-Zeile je Slot-Gruppe waere
// der naechste Split — dieselbe Bauform wie feldOnlyZusatz(), nur nach slotId statt nach
// torwart." `slotId` kommt additiv aus disziplinProbe (s. battle-mode.engine.js), fuer jede
// Disziplin AUSSER Hockey heute `null` (keine Wirkung auf bestehende Aufrufer). Hockeys sechs
// Slot-Themen (SLOTS_JE_DISC.hockey) sind keine NHL-Positionen, aber "defensivewall" ist die
// einzige defensiv benannte — die anderen vier gelten als Stuermer. `torwart` (die ECHTE
// Rollen-Identitaet, s. bestimmeTorwaerter) geht VOR jeder Slot-Zuordnung, weil ohne gesetzte
// Aufstellung ohnehin der PARADE-Ruecfall entscheidet, nicht der Rundlauf-Slot (CLAUDE.md/
// hockey-opus-review-nhl.md 4.3a).
const VERTEIDIGER_SLOTS = new Set(["defensivewall"]);
export function rolleVon(t) {
  if (t.torwart) return "torwart";
  if (t.slotId && VERTEIDIGER_SLOTS.has(t.slotId)) return "verteidiger";
  return "stuermer";
}

// Dieselbe `spiele`-Liste, nur die Teilnehmer EINER Rolle — Pendant zu `ohneTorwart()` oben.
export function nurRolle(spieleListe, rolle) {
  return spieleListe.map((s) => ({ ...s, teilnehmer: s.teilnehmer.filter((t) => rolleVon(t) === rolle) }));
}

// GEPOOLTE SAISON-RANGTREUE UEBER MEHRERE KADER-PAARUNGEN (H4, 02.10.) — fuer Gruppen, die
// JE SEITE nur EINEN Platz stellen (Hockeys "defensivewall"-Slot, und ebenso der ECHTE
// Torwart: GENAU EINER je Seite, s. bestimmeTorwaerter). Mit nur zwei Teilnehmern je Spiel
// (einer je Seite) ist eine Rangtreue INNERHALB eines einzelnen Spiels nicht definiert
// (Spearman braucht n>=3, s. rho() oben) — das ist kein Messfehler, sondern eine
// strukturelle Grenze der Gruppengroesse. Gepoolt ueber ALLE Paarungen einer Kader-Familie
// (zehn bzw. mehr distincte Spieler) ist die FRAGE trotzdem beantwortbar, nur auf
// Saison-Ebene: `eig`/`wert` werden je Spieler UND Paarung gemittelt (Schluessel
// "<Paarungsindex>:<Name>", damit gleichnamige Spieler verschiedener Paarungen nicht
// verschmelzen) und EINMAL geordnet, ueber die ganze gepoolte Menge.
export function gepoolteSaisonRho(gruppen, spieleVon) {
  const agg = new Map();
  gruppen.forEach((g, gi) => {
    for (const s of spieleVon(g)) for (const t of s.teilnehmer) {
      const key = gi + ":" + t.n;
      const a = agg.get(key) || { eig: 0, wert: 0, k: 0 };
      a.eig += t.eig; a.wert += t.wert; a.k++; agg.set(key, a);
    }
  });
  const paare = [...agg.values()].map((a) => ({ eig: a.eig / a.k, wert: a.wert / a.k }));
  return { rho: rho(paare), n: paare.length };
}

// ===================================================================================
// GENERISCHE-CHASSIS-WARNUNG (Task #193, N4, 25.10.): `disziplinProbe`/`einflussVon`
// messen fuer JEDE Disziplin ueber `MOTOREN[dId]` — fuer die allermeisten Disziplinen ist
// das auch das Chassis, das im Spiel laeuft. Mini-DM ist seit dem 6-PR-Opus-Plan (21.10.)
// die erste Ausnahme: `MOTOREN["mini-dm"]` ist weiterhin das alte, generische 4-gegen-4
// (build()/stepSim()), aber gespielt wird das 4-Team-FFA mit variabler Kadergroesse
// (`spieleMiniDmFfaEvent()`/`miniDmFfaSonde()`/`miniDmFfaEinfluss()`, k=2..6,
// MINI_DM_FFA_SLOTS_JE_K) — s. Kopfkommentar von scripts/miss-mini-dm-ffa-abnahme.mjs, das
// dafuer eigens gebaut wurde. `miss-alle-disziplinen.mjs`/`messe-arena-einfluss.mjs` wissen
// davon nichts: ohne diese Warnung drucken sie fuer "mini-dm" eine rho-/Pp-Zahl, die mit der
// tatsaechlich gespielten Mechanik nichts zu tun hat, UND OHNE JEDEN HINWEIS darauf — genau
// die Luecke, die der Opus-Audit vom 24./25.10. unter N4 benennt. Diese Map ist deshalb der
// EINE Ort fuer diese Ausnahme (additiv, leer fuer jede andere Disziplin): eine neue
// Disziplin mit demselben Muster (generisches Chassis angeschlossen, echte Mechanik anderswo)
// braucht nur einen weiteren Eintrag hier, nicht eine zweite, abweichende Warnung in jedem
// Skript, das ueber disziplinProbe/einflussVon misst.
export const GENERISCHE_CHASSIS_ABWEICHUNG = new Map([
  [
    "mini-dm",
    'ACHTUNG: "mini-dm" misst hier MOTOREN["mini-dm"], das alte generische 4-gegen-4-Chassis ' +
      "(build()/stepSim()) — NICHT das 4-Team-FFA, das tatsaechlich gespielt wird " +
      "(spieleMiniDmFfaEvent(), variable Kadergroesse k=2..6). Fuer die Mechanik, die im Spiel " +
      "laeuft, s. scripts/miss-mini-dm-ffa-abnahme.mjs --pp --k=2..6 (Pp/rho auf dem FFA-Format) " +
      'und data/generated/disziplin-abnahme.json Schluessel "mini-dm-ffa".',
  ],
]);

/** Gibt die Warnzeile fuer `d` zurueck, oder `null`, wenn `d` kein bekannter Abweichungsfall ist. */
export function generischeChassisWarnung(d) {
  return GENERISCHE_CHASSIS_ABWEICHUNG.get(d) || null;
}

export function median(werte) {
  const s = [...werte].sort((a, b) => a - b);
  const n = s.length, m = n >> 1;
  return n % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function spannweite(werte) {
  return Math.max(...werte) - Math.min(...werte);
}

// Deterministischer PRNG (identisch zum mulberry32 in scripts/ziehe-hockey-pps-referenz.ts u.a.)
// — bewusst NICHT Math.random(), damit derselbe Aufruf reproduzierbar dieselbe Zahl liefert
// (CLAUDE.md warnt an anderer Stelle genau davor: `zieheFormkarten` nahm z % n von einem LCG,
// dessen unterste Bits eine winzige Periode hatten — hier gilt: ueberhaupt kein LCG, sondern
// mulberry32 mit oberen Bits, und ein fester Seed statt einer Uhrzeit).
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * M0 (20.09.2026, PM-Plan Wave 1): DRITTE Statistik neben Median/Spannweite — additiv, keine
 * bestehende Ausgabe aendert sich, solange der Aufrufer diese Funktion nicht selbst aufruft.
 *
 * Frage: ist der Median einer Kader-Familie eine PRAEZISE Zahl, oder haengt er stark davon ab,
 * WELCHE Paarungen zufaellig in der Familie stehen? Bei nur fuenf Paarungen (Arena bisher) kann
 * ein einziger Ausreisser den Median einer 5er-Familie kippen; bei sechzehn ist das viel
 * schwerer. Bootstrap beantwortet das ohne Annahme ueber die Verteilung: `wiederholungen`-mal
 * wird MIT Zuruecklegen aus den vorliegenden Paarungswerten (je Paarung EIN rho, z.B. `spiel` aus
 * `varianten`) eine gleich grosse Ersatz-Familie gezogen und ihr Median berechnet. Die Breite
 * eines zentralen `quantil`-Intervalls ueber diese Ersatz-Mediane ist die "Median-Unsicherheit":
 * klein heisst, der gemeldete Median waere auch mit einer anderen Ziehung aehnlich herausgekommen
 * — die Familie ist gross/konsistent genug, um zu MESSEN, nicht nur zu SCHAETZEN.
 *
 * Deterministisch (mulberry32 mit festem Default-Seed, kein Math.random) — derselbe Aufruf
 * liefert immer dieselbe Zahl, unabhaengig davon, wie oft oder wann er laeuft.
 */
export function bootstrapMedianUnsicherheit(werte, { wiederholungen = 2000, quantil = 0.90, saat = 1337 } = {}) {
  const n = werte.length;
  if (n < 2) return { breite: NaN, unten: NaN, oben: NaN, wiederholungen: 0, n };
  const zufall = mulberry32(saat);
  const mediane = new Array(wiederholungen);
  for (let r = 0; r < wiederholungen; r++) {
    const ziehung = new Array(n);
    for (let i = 0; i < n; i++) ziehung[i] = werte[Math.floor(zufall() * n)];
    mediane[r] = median(ziehung);
  }
  mediane.sort((a, b) => a - b);
  const alpha = (1 - quantil) / 2;
  const untenIdx = Math.max(0, Math.floor(alpha * wiederholungen));
  const obenIdx = Math.min(wiederholungen - 1, Math.ceil((1 - alpha) * wiederholungen) - 1);
  return { breite: mediane[obenIdx] - mediane[untenIdx], unten: mediane[untenIdx], oben: mediane[obenIdx], wiederholungen, n };
}

/**
 * Laedt die Kader-Familie aus einer gezogenen live-save-Datei (s. scripts/ziehe-kader-familie.ts).
 * Gibt `null` zurueck, wenn die Datei fehlt — der Aufrufer entscheidet dann ueber den
 * synthetischen Ausweichkader (`baueSynthetischeKaderFamilie`).
 */
export function ladeKaderFamilieAusDatei(pfad) {
  if (!existsSync(pfad)) return null;
  const roh = JSON.parse(readFileSync(pfad, "utf8"));
  return {
    familie: roh.varianten.map((v) => ({ label: v.label, heim: v.heim, gast: v.gast })),
    quelle: `live-save (${roh.quelle?.saveName ?? roh.quelle?.saveId ?? "?"}, gezogen ${roh.quelle?.gezogenAm ?? "?"})`,
  };
}

/**
 * KOMPROMISS ohne live-save-Zugriff (docs/design/messgrundlage-kaderfest.md): dieselben 17
 * Spieler aus dem hartkodierten SQUAD/OPP (`window.__arena.kader()`/`.opp()`), deterministisch
 * in vier weitere 8-gegen-8-Aufteilungen gemischt — die Methode aus dem Opus-Anhang
 * ("Kader-Sensitivitaetssonde"). Keine Verbesserung gegenueber der echten live-save-Familie,
 * nur ein Ausweg, wenn sie nicht gezogen werden konnte.
 */
export async function baueSynthetischeKaderFamilie(seite) {
  const { squad, opp } = await seite.evaluate(() => ({ squad: window.__arena.kader(), opp: window.__arena.opp() }));
  const alle = [...squad, ...opp].map(({ n, c, r, sub, tp, tn, d, a, groesse }) => ({ n, c, r, sub, tp, tn, d, a, groesse }));
  const mische = (schritt) => {
    const n = alle.length, out = [];
    let i = 0; const gesehen = new Set();
    while (out.length < n) { if (!gesehen.has(i)) { gesehen.add(i); out.push(alle[i]); } i = (i + schritt) % n; }
    return out;
  };
  const familie = [{ label: "original", heim: squad, gast: opp }];
  for (const schritt of [3, 5, 6, 7]) {
    const gemischt = mische(schritt);
    familie.push({ label: `mischung-${schritt}`, heim: gemischt.slice(0, 8), gast: gemischt.slice(8, 16) });
  }
  return { familie, quelle: "SYNTHETISCH (Kompromiss ohne live-save-Abbild)" };
}

/**
 * ECHTEN KADER EINHAENGEN (Spurt-Formatwahl, Opus-Review #1502, 16.11.): `spurtFormatWaehlen()` in
 * battle-mode.engine.js waehlt das Spurt-Format (klassisch/Hatz/HYROX) per Saat-Hash NUR, wenn beim
 * Laden der Seite ein echter Kader eingehaengt war (`window.__olyArenaKader.heim/gast`, so macht es
 * der Host) UND niemand das Format ausdruecklich gesetzt hat (`bahnFlags({spurtFormat})`). Alle
 * kader-losen Messwerkzeuge laufen deshalb immer "klassisch". Wer die MISCHUNG messen will, so wie
 * das Spiel sie spielt, haengt den Kader mit dieser Funktion VOR `seite.goto()` ein (Init-Skript;
 * `__olyArenaKader` wird beim Laden einmalig gelesen). `disziplinProbe` mit `kaderFamilie` setzt die
 * Kader je Variante selbst -- der eingehaengte Kader schaltet nur das Gate der Formatwahl frei und
 * aendert sonst nichts. Kein `mutatoren`/`aufstellung`, damit die Messung sonst unveraendert bleibt.
 */
export async function haengeEchtenKaderEin(seite, kader) {
  await seite.addInitScript((k) => { window.__olyArenaKader = { heim: k.heim, gast: k.gast }; }, { heim: kader.heim, gast: kader.gast });
}

/**
 * SPURT-MISCHUNG (16.11.): oeffnet eine FRISCHE Seite mit eingehaengtem Kader (Formatwahl per
 * Saat-Hash aktiv) und dem Kartenmodus `formModus` ("echt" = wie die Abnahmezahlen in
 * data/generated/disziplin-abnahme.json). Frisch, weil `bahnFlags({spurtFormat})` sich nicht
 * zuruecknehmen laesst (setzt `spurtFormatExplizit`) und der Kader nur beim Laden gelesen wird.
 * `fehler` sammelt Seitenfehler. Der Aufrufer schliesst den Browser.
 */
export async function oeffneSpurtMischungsSeite(browser, seitenUrl, kader, { formModus = "echt", fehler = [] } = {}) {
  const seite = await browser.newPage();
  seite.on("pageerror", (e) => fehler.push(String(e)));
  // Kein AudioContext im Messlauf (Speicherleck-Fix, s. messe-arena-einfluss.mjs).
  await seite.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await haengeEchtenKaderEin(seite, kader);
  await seite.goto(seitenUrl, { waitUntil: "networkidle" });
  await seite.waitForFunction(
    () => window.__arena && window.__arena.disziplinProbe && window.__arena.einflussVon && window.__arena.spurtFormatProbe && window.__arena.formModusMessung,
    null, { timeout: 30000 });
  await seite.evaluate((m) => window.__arena.formModusMessung(m), formModus);
  return seite;
}

/**
 * Anteile der drei Formate, die die Saat-Hash-Wahl ueber die Saaten 1..300 liefert. Weniger als
 * drei Formate heisst: der Kader ist nicht eingehaengt (oder die Formatwahl wurde ausdruecklich
 * gesetzt) und die "Mischung" waere in Wahrheit ein Einzelformat.
 */
export async function spurtFormatAnteile(seite) {
  return seite.evaluate(() => {
    const z = {};
    for (let s = 1; s <= 300; s++) { const f = window.__arena.spurtFormatProbe(s); z[f] = (z[f] || 0) + 1; }
    return z;
  });
}

/**
 * Misst Spurt-RHO auf einer Seite aus `oeffneSpurtMischungsSeite`: zuerst die MISCHUNG (Format dem
 * Hash ueberlassen), danach -- falls `jeFormat` -- klassisch/Hatz/HYROX einzeln mit ausdruecklich
 * gesetztem Format (ab da ist die Seite fuer die Mischung verbraucht). Rueckgabe je Eintrag die
 * `disziplinMessen`-Zeile (spielMed, spielSpan, saisonMed, ...) oder `{ fehler }`.
 */
export async function messeSpurtMischungRho(seite, { n, kaderFamilie, jeFormat = true, nachMischung = null }) {
  const aus = { mischung: await disziplinMessen(seite, "spurt", { n, kaderFamilie }), einzelformate: {} };
  // Haken fuer weitere Messungen an der NOCH UNVERBRAUCHTEN Mischungs-Seite (z. B. Pp, s.
  // scripts/miss-spurt-mischung.mjs), bevor ein Format ausdruecklich gesetzt wird.
  if (nachMischung) await nachMischung(seite);
  if (jeFormat) {
    for (const fmt of ["klassisch", "hatz", "hyrox"]) {
      await seite.evaluate((f) => window.__arena.bahnFlags({ spurtFormat: f }), fmt);
      aus.einzelformate[fmt] = await disziplinMessen(seite, "spurt", { n, kaderFamilie });
    }
  }
  return aus;
}

/**
 * Feldspieler-only-Zusatz (Fable-Recherche 1.1/3.1): nur ausgefuellt, wenn IRGENDEINER der
 * Spieldurchlaeufe einen als Torwart markierten Teilnehmer enthaelt (heute nur Hockey) —
 * fuer jede andere Disziplin liefert das ein leeres Objekt, und `disziplinMessen` gibt
 * exakt dieselben Felder zurueck wie vorher. `gruppen` ist die Liste der Spieldurchlaeufe,
 * je Kader-Variante einer (oder ein einzelner Eintrag ohne Kaderfamilie).
 */
function feldOnlyZusatz(gruppen) {
  if (!gruppen.some((g) => hatTorwart(g.spiele))) return {};
  const ausw = gruppen.map((g) => ({ label: g.label, ...auswerten(ohneTorwart(g.spiele)) }))
    .filter((v) => !Number.isNaN(v.spiel));
  if (!ausw.length) return {};
  return {
    spielMedFeld: median(ausw.map((v) => v.spiel)), spielSpanFeld: spannweite(ausw.map((v) => v.spiel)),
    saisonMedFeld: median(ausw.map((v) => v.saison)), saisonSpanFeld: spannweite(ausw.map((v) => v.saison)),
    teilnehmerFeld: Math.round(ausw.reduce((a, v) => a + v.teilnehmer, 0) / ausw.length),
  };
}

/**
 * Misst EINE Disziplin ueber die gegebene Kader-Familie (oder ohne Familie den bisherigen
 * Einzelkader-Weg) und fasst sie zu Median/Spannweite zusammen. `seite` ist eine
 * Playwright-Page mit bereits geladenem `window.__arena`.
 */
// `kulisse` (Oberflaechen-Effekte 08.11.): pinnt die Kulissen-Variante fuer alle Spiele (s.
// disziplinProbe({kulisse}) in battle-mode.engine.js). Weggelassen -> jedes Spiel waehlt seine
// Variante selbst aus der Saat (Mittel ueber die Varianten).
export async function disziplinMessen(seite, d, { n, kaderFamilie, jeSeite, mutatoren, kulisse }) {
  let x;
  try {
    // `mutatoren` (MUTATOR ORGANISCH, 29.09.): "je-spiel" | "aus" | "fest", s. disziplinProbe in
    // battle-mode.engine.js. Weggelassen -> der Standard der Engine ("je-spiel"; eine Engine von
    // vor dem 29.09. kennt die Option nicht und ignoriert sie).
    x = await seite.evaluate(
      ([d, n, familie, js, mut, kul]) => window.__arena.disziplinProbe(d, {
        n, ...(familie ? { kaderFamilie: familie } : {}), ...(js ? { jeSeite: js } : {}),
        ...(mut ? { mutatoren: mut } : {}), ...(kul ? { kulisse: kul } : {}),
      }),
      [d, n, kaderFamilie || null, jeSeite || null, mutatoren || null, kulisse || null],
    );
  } catch (e) {
    return { d, fehler: String(e).slice(0, 60) };
  }
  if (x.fehler) return { d, fehler: x.fehler };

  if (x.varianten) {
    const ausw = x.varianten.map((v) => ({ label: v.label, ...auswerten(v.spiele) }))
      .filter((v) => !Number.isNaN(v.spiel));
    if (!ausw.length) return { d, fehler: "keine Spiele" };
    return {
      d, chassis: x.chassis,
      spielMed: median(ausw.map((v) => v.spiel)), spielSpan: spannweite(ausw.map((v) => v.spiel)),
      saisonMed: median(ausw.map((v) => v.saison)), saisonSpan: spannweite(ausw.map((v) => v.saison)),
      teilnehmer: Math.round(ausw.reduce((a, v) => a + v.teilnehmer, 0) / ausw.length),
      varianten: ausw,
      ...feldOnlyZusatz(x.varianten),
    };
  }
  if (!x.spiele.length) return { d, fehler: "keine Spiele" };
  const e = auswerten(x.spiele);
  return {
    d, chassis: x.chassis, spielMed: e.spiel, spielSpan: 0, saisonMed: e.saison, saisonSpan: 0, teilnehmer: e.teilnehmer,
    ...feldOnlyZusatz([{ label: null, spiele: x.spiele }]),
  };
}

// ===================================================================================
// NACHT-PAKET-SCHALTER (04./05.10.) — gemeinsam fuer alle Messskripte, die eine Buehne messen.
// Gleiche Namen und gleiches Format wie auf den Speed-Schach-/Wettessen-Zweigen (04.10.),
// damit ein spaeteres Zusammenfuehren nur die Kopfkommentare vereinen muss.
//
// Die Mechaniken der Nachtpakete liegen in battle-mode.engine.js hinter `BUEHNE_FLAGS`,
// standardmaessig AUS. Ohne einen Schalter misst jedes Skript unveraendert den heutigen Motor.
//
//   --flags=gewichthebenSandsack:1              Flag-Stufen setzen (Wert fehlt -> 1)
//   --flags=speedSchachUhr:2                    mehrere Flags komma-getrennt
//   --haltung-heim=rechnen  --haltung-gast=ki   pauschale Haltung je Seite (nur Messung;
//                                               "ki" oder weglassen = KI-Vorgabe)
// ===================================================================================
export const IST_BUEHNE_SCHALTER = (a) =>
  a.startsWith("--flags=") || a.startsWith("--haltung-heim=") || a.startsWith("--haltung-gast=");

export function buehneSchalterAusArgs(args) {
  const flags = {};
  const flagsArg = args.find((a) => a.startsWith("--flags="));
  if (flagsArg) {
    for (const teil of flagsArg.slice("--flags=".length).split(",").filter(Boolean)) {
      const [k, v] = teil.split(":");
      flags[k] = v == null ? 1 : Number(v);
    }
  }
  const wert = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? null;
  const haltung = { 0: wert("haltung-heim"), 1: wert("haltung-gast") };
  const aktiv = Object.keys(flags).length > 0 || haltung[0] != null || haltung[1] != null;
  return { flags, haltung, aktiv };
}

/** Setzt die Schalter auf einer geladenen Seite. Gibt den tatsaechlich gesetzten Stand zurueck. */
export async function setzeBuehneSchalter(seite, schalter) {
  if (!schalter || !schalter.aktiv) return null;
  return seite.evaluate(([f, h]) => {
    if (!window.__arena.buehneFlags) throw new Error("window.__arena.buehneFlags fehlt — Engine zu alt?");
    const flags = window.__arena.buehneFlags(f);
    for (const k of Object.keys(f)) if (!(k in flags)) throw new Error(`Unbekannter Buehnen-Schalter: ${k}`);
    const haltung = window.__arena.buehneHaltungTest ? window.__arena.buehneHaltungTest(h) : { 0: null, 1: null };
    return { flags, haltung };
  }, [schalter.flags, schalter.haltung]);
}

export function buehneSchalterText(gesetzt) {
  if (!gesetzt) return "";
  const f = Object.entries(gesetzt.flags).map(([k, v]) => `${k}=${v}`).join(", ");
  const h = `Heim ${gesetzt.haltung[0] ?? "KI"}, Gast ${gesetzt.haltung[1] ?? "KI"}`;
  return `Buehnen-Flags: ${f} · Haltung: ${h}`;
}

// ===================================================================================
// STAFFEL O7 "EINGESPIELTE PAARE" — MESS-SCHALTER (11.10.), additiv wie die Buehnen-Schalter oben.
//
// Der Paar-Bonus kommt im Spiel ausschliesslich ueber die Aufstellung (Paar-Zaehler im Spielstand);
// die kaderfeste Messung stellt aber keine Staffel auf. Dieser Schalter setzt deshalb die Mess-Sonde
// `window.__arena.staffelPaarSonde()` (battle-mode.engine.js, s. staffelPaarSondeSetzen). Ohne ihn
// misst jedes Skript den Motor wie im Spiel ohne Paar-Geschichte — byte-identisch zu vorher.
//
//   --staffel-paare=zufall        gemeinsame Spiele 0..3 je Paar gleichverteilt (Namens-Hash,
//                                 unabhaengig vom Koennen — der vorsichtige Fall fuer rho)
//   --staffel-paare=alle          jedes Paar eingespielt (oberste Stufe + engere Streuung)
//   --staffel-paare=stufe:N       jedes Paar mit genau N (0..3) gemeinsamen Spielen
//   --staffel-paar-stufen=a,b,c,d andere Bonusstufen (Standard 0,0.03,0.06,0.10 wie die TS-Schicht)
// ===================================================================================
export const IST_STAFFEL_PAAR_SCHALTER = (a) =>
  a.startsWith("--staffel-paare=") || a.startsWith("--staffel-paar-stufen=");

export function staffelPaarSchalterAusArgs(args) {
  const roh = args.find((a) => a.startsWith("--staffel-paare="))?.slice("--staffel-paare=".length) ?? null;
  if (!roh) return null;
  const [modus, spiele] = roh.split(":");
  const stufenRoh = args.find((a) => a.startsWith("--staffel-paar-stufen="))?.slice("--staffel-paar-stufen=".length) ?? null;
  const stufen = stufenRoh ? stufenRoh.split(",").map(Number) : null;
  if (stufen && (stufen.length !== 4 || stufen.some((s) => !Number.isFinite(s)))) {
    throw new Error(`--staffel-paar-stufen braucht genau vier Zahlen, bekam "${stufenRoh}"`);
  }
  if (!["zufall", "alle", "stufe"].includes(modus)) throw new Error(`--staffel-paare: unbekannter Modus "${modus}"`);
  return { modus, ...(modus === "stufe" ? { spiele: Number(spiele) } : {}), ...(stufen ? { stufen } : {}) };
}

/** Setzt die Sonde auf einer geladenen Seite. Gibt den tatsaechlich gesetzten Stand zurueck (oder null). */
export async function setzeStaffelPaarSonde(seite, schalter) {
  if (!schalter) return null;
  return seite.evaluate((s) => {
    if (!window.__arena.staffelPaarSonde) throw new Error("window.__arena.staffelPaarSonde fehlt — Engine zu alt?");
    return window.__arena.staffelPaarSonde(s);
  }, schalter);
}

export function staffelPaarSchalterText(gesetzt) {
  if (!gesetzt) return "";
  return `Staffel-Paar-Sonde: ${gesetzt.modus}${gesetzt.spiele != null ? ` (${gesetzt.spiele} Spiele)` : ""}`
    + `${gesetzt.stufen ? ` · Stufen ${gesetzt.stufen.join("/")}` : " · Standardstufen 0/0,03/0,06/0,10"}`;
}

// ===================================================================================
// KONTAKT-SCHALTER (Kontakt-Schritt 1, 16.11., docs/design/kontakt-persoenlichkeit-16-11.md 6.2/6.5)
// — gemeinsam fuer miss-alle-disziplinen.mjs, miss-star-paartreue.mjs und messe-arena-einfluss.mjs.
// Setzt die Kontakt-Flags NUR fuer diesen Messlauf ueber window.__arena.kontaktFlags (dasselbe
// Geruest wie bahnFlags({kontakt}); kein zweiter Kanal). Ohne Schalter misst jedes Skript den
// Motor wie im Spiel (seit 17.11. mit Kontakt im klassischen Spurt; aus: --kontakt-json={"spurt":null}).
//
//   --kontakt=spurt:3                 Stufen 1..3 fuer Spurt ({stufe:3})
//   --kontakt=spurt:1,3               genau die Stufen 1 und 3 ({nur:[1,3]})
//   --kontakt-dosis=0.5               Dosis der Stufe-1-Kosten (Konzept 6.4; Standard 1)
//   --kontakt-json={"spurt":{...}}    beliebiges Flag-Objekt (z. B. {"spurt":{"stufe":3,"foul":false}})
//   --kontakt-zwang=bollwerk          Kontrafaktik: alle Laeufer auf einen Persoenlichkeitstyp
// ===================================================================================
export const IST_KONTAKT_SCHALTER = (a) =>
  a.startsWith("--kontakt=") || a.startsWith("--kontakt-dosis=") || a.startsWith("--kontakt-json=")
  || a.startsWith("--kontakt-zwang=");

export function kontaktSchalterAusArgs(args) {
  const wert = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;
  const kurz = wert("kontakt"), json = wert("kontakt-json"), dosis = wert("kontakt-dosis"), zwang = wert("kontakt-zwang");
  if (!kurz && !json && !zwang) return null;
  let flags = null;
  if (json) flags = JSON.parse(json);
  else if (kurz) {
    const [d, stufen] = kurz.split(":");
    const liste = String(stufen ?? "").split(",").filter((t) => t !== "").map(Number).filter((n) => Number.isFinite(n));
    if (!d || !liste.length) throw new Error(`--kontakt braucht <disziplin>:<stufe> oder <disziplin>:<a,b>, bekam "${kurz}"`);
    flags = { [d]: liste.length === 1 ? { stufe: liste[0] } : { nur: liste } };
  }
  if (flags && dosis != null) {
    for (const d of Object.keys(flags)) if (flags[d]) flags[d] = { ...flags[d], dosis: Number(dosis) };
  }
  return { flags, zwang };
}

/** Setzt Flags/Zwang auf einer geladenen Seite. Gibt den gesetzten Stand zurueck (oder null). */
export async function setzeKontaktSchalter(seite, schalter) {
  if (!schalter) return null;
  return seite.evaluate((s) => {
    const A = window.__arena;
    if (!A.kontaktFlags) throw new Error("window.__arena.kontaktFlags fehlt — Engine zu alt?");
    const flags = s.flags ? A.kontaktFlags(s.flags) : A.kontaktFlags();
    const zwang = s.zwang ? A.kontaktPersZwang(s.zwang) : A.kontaktPersZwang();
    if (s.zwang && !zwang) throw new Error(`--kontakt-zwang: unbekannter Typ "${s.zwang}"`);
    return { flags, zwang };
  }, schalter);
}

export function kontaktSchalterText(gesetzt) {
  if (!gesetzt) return "";
  return `Kontakt-Flags: ${JSON.stringify(gesetzt.flags)}${gesetzt.zwang ? ` · Zwang ${JSON.stringify(gesetzt.zwang)}` : ""}`;
}

// ===================================================================================
// STRATEGIE-SCHALTER (Strategie-Vorlagen, Pilot Wettessen 17.11., docs/design/strategie-templates-16-11.md 6.3)
// — gemeinsam fuer miss-alle-disziplinen.mjs und messe-arena-einfluss.mjs (zweiter Saatstrom dort ueber
// --saat-versatz=10000000). Setzt die Vorlage NUR fuer diesen Messlauf ueber
// window.__arena.strategieVorlagen() (Messvorgabe, ueberstimmt den Umschlag). Ohne Schalter misst
// jedes Skript den Motor wie im Spiel (neutral) — byte-identisch zu vorher.
//
//   --strategie=wettessen:reinhauen                beide Seiten dieselbe Vorlage
//   --strategie=wettessen:reinhauen:kontrolliert   Heim/Gast getrennt ("-" oder "neutral" = neutral)
//   mehrere Disziplinen mit ";" trennen
// ===================================================================================
export const IST_STRATEGIE_SCHALTER = (a) => a.startsWith("--strategie=");

export function strategieSchalterAusArgs(args) {
  const roh = args.find((a) => a.startsWith("--strategie="))?.slice("--strategie=".length) ?? null;
  if (!roh) return null;
  const vorgaben = {};
  const neutral = (v) => (v == null || v === "" || v === "-" || v === "neutral" ? null : v);
  for (const teil of roh.split(";").filter(Boolean)) {
    const [d, a, b] = teil.split(":");
    if (!d || a == null) throw new Error(`--strategie braucht <disziplin>:<vorlage>[:<vorlage gast>], bekam "${teil}"`);
    vorgaben[d] = [neutral(a), neutral(b === undefined ? a : b)];
  }
  return vorgaben;
}

/** Setzt die Vorlagen auf einer geladenen Seite; wirft bei unbekannter Kennung. Gibt den Stand zurueck (oder null). */
export async function setzeStrategieSchalter(seite, vorgaben) {
  if (!vorgaben) return null;
  return seite.evaluate((v) => {
    const A = window.__arena;
    if (!A.strategieVorlagen) throw new Error("window.__arena.strategieVorlagen fehlt — Engine zu alt?");
    const { katalog } = A.strategieVorlagen();
    for (const [d, paar] of Object.entries(v)) {
      for (const id of paar) {
        if (id != null && !(katalog[d] && id in katalog[d])) throw new Error(`--strategie: unbekannte Vorlage "${id}" fuer "${d}"`);
      }
    }
    return A.strategieVorlagen(v).gesetzt;
  }, vorgaben);
}

export function strategieSchalterText(gesetzt) {
  if (!gesetzt) return "";
  return `Strategie-Vorlagen: ${JSON.stringify(gesetzt)}`;
}

// ===================================================================================
// GAST-SYMMETRIE DER SONDEN (07.12., docs/design/sonden-gast-symmetrie-07-12.md)
//
// Ohne gesetzte Aufstellung (`place` leer, genau der Fall in jeder Sonde) stellt der Motor auf der
// Heimseite die besten n nach Disziplinwert auf (`[...SQUAD].sort(d[disc]).slice(0,n)`), auf der
// Gastseite aber `OPP.slice(0,n)` (Module 30-08, 40-21, 51-01, 63-02, 82-02). Im echten Spiel sind
// beide Seiten gesetzt; die Sonden messen also eine ungleiche Aufstellung.
//
// Modus "sym" ordnet den Gastkader VOR der Messung mit genau dem Vergleich der Heimseite
// (stabil, absteigend nach `d[disziplin]`). Damit waehlt der unveraenderte Rueckfall `OPP.slice(0,n)`
// dieselbe Menge in derselben Reihenfolge wie die Heimseite. Nur im Messskript, die Engine bleibt
// unangetastet.
//
// STANDARD SEIT 07.12. (Beschluss der Projektleitung, docs/design/sonden-gast-symmetrie-07-12.md
// Empfehlung 1): "sym" ist der Standard in miss-alle-disziplinen.mjs, pruefe-rangtreue-schranke.mjs,
// baue-rangtreue-basislinie.mjs, miss-star-paartreue.mjs und messe-arena-einfluss.mjs. Das alte
// Verhalten (Gast nimmt die ersten n im Array) ist der Rueckweg `--gast-unsortiert` (gleichbedeutend
// `--alt-sonde`). `--gast-sortiert` bleibt als ausdrueckliche Angabe des Standards gueltig.
// Der Modus geht in jeden Messcache-Schluessel ein (Feld `gastModus`), alte Eintraege treffen nie.
// ===================================================================================
export const IST_GAST_SORTIERT = (a) => a === "--gast-sortiert";
export const IST_GAST_UNSORTIERT = (a) => a === "--gast-unsortiert" || a === "--alt-sonde";
/** Jeder Schalter, der den Gast-Modus setzt (zum Herausfiltern aus Positionsargumenten). */
export const IST_GAST_SCHALTER = (a) => IST_GAST_SORTIERT(a) || IST_GAST_UNSORTIERT(a);

/** Gast-Modus aus den Argumenten: "sym" (Standard) oder "alt" (`--gast-unsortiert` / `--alt-sonde`). */
export function gastModusAusArgs(args) {
  const alt = args.some(IST_GAST_UNSORTIERT);
  if (alt && args.some(IST_GAST_SORTIERT)) {
    throw new Error("--gast-sortiert und --gast-unsortiert/--alt-sonde widersprechen sich");
  }
  return alt ? "alt" : "sym";
}

/** Kader-Familie fuer Disziplin `d` im Gast-Modus `modus` ("sym": Gast sortiert, "alt": unveraendert). */
export function familieFuerGastModus(familie, d, modus) {
  return modus === "alt" ? familie : familieGastSortiert(familie, d);
}

/** Eine Zeile fuer die Ausgabe der Messskripte. */
export function gastModusText(modus) {
  return modus === "alt"
    ? "Gast-Modus: alt (--gast-unsortiert): Heim stellt die besten n, Gast die ersten n im Array"
    : "Gast-Modus: sym (Standard seit 07.12.): beide Seiten stellen ohne Aufstellung die besten n";
}

/** Gastkader stabil absteigend nach Disziplinwert, derselbe Vergleich wie der Heim-Rueckfall der Engine. */
export function gastSortiert(gast, d) {
  return Array.isArray(gast) ? [...gast].sort((a, b) => ((b.d && b.d[d]) || 0) - ((a.d && a.d[d]) || 0)) : gast;
}

/** Kader-Familie mit sortierter Gastseite fuer Disziplin `d` (Heim unveraendert). */
export function familieGastSortiert(familie, d) {
  return Array.isArray(familie) ? familie.map((v) => (v && Array.isArray(v.gast) ? { ...v, gast: gastSortiert(v.gast, d) } : v)) : familie;
}

/**
 * Sortiert auf einer geladenen Seite den aktuell geladenen Gastkader (OPP) fuer `d` ueber
 * `kaderSetzen` und liefert den vorherigen Gastkader zum Zurueckstellen (fuer Sonden ohne
 * Kader-Familie: Einzelkader, einflussVon).
 */
export async function setzeGastSortiert(seite, d) {
  return seite.evaluate((d) => {
    const A = window.__arena;
    const vorher = A.opp().map((p) => ({ ...p }));
    const sortiert = [...vorher].sort((a, b) => ((b.d && b.d[d]) || 0) - ((a.d && a.d[d]) || 0));
    A.kaderSetzen({ gast: sortiert });
    return vorher;
  }, d);
}

export async function stelleGastZurueck(seite, vorher) {
  if (!vorher) return;
  await seite.evaluate((g) => { window.__arena.kaderSetzen({ gast: g }); }, vorher);
}
