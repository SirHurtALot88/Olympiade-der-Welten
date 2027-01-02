// Reine Funktionen fuer den Zahlen-Waechter (scripts/zahlen-waechter.mjs): Zahl aus deutschem Anzeigetext lesen, Beschriftungen auf
// Kennzahlen abbilden, Ablesungen gruppieren und vergleichen. Ohne Browser und ohne Spielstand testbar (tests/zahlen-ablesen.test.ts).

/** Faktoren der Kurzschreibweisen. Das "C" ist die Spielwaehrung und aendert den Wert nicht. */
const FAKTOR = { k: 1e3, tsd: 1e3, mio: 1e6, m: 1e6, mrd: 1e9 };

const ZAHL = String.raw`[+\-−–]?\s?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?`;
const EINHEIT = String.raw`(?:\s?(?:(?:Mrd|Mio|Tsd)\.?|[kM](?![a-zäöü])))?(?:\s?(?:%|C\b|€|PP\b|Pp\b|MVS\b|Pkt\.?|Punkte\b|P\b|J\b|Jahre?\b))?`;

function einzelZahl(roh) {
  const t = roh.trim();
  const m = new RegExp(`^(#\\s?)?(${ZAHL})(${EINHEIT})(\\.)?$`, "i").exec(t);
  if (!m) return null;
  const [, raute, zahl, einheitRoh, punkt] = m;
  const bereinigt = zahl.replace(/\s/g, "").replace(/[−–]/g, "-");
  const nachkommastellen = bereinigt.includes(",") ? bereinigt.split(",")[1].length : 0;
  let wert = Number(bereinigt.replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(wert)) return null;
  const e = einheitRoh.trim().toLowerCase().replace(/\./g, "");
  let faktor = 1;
  let einheit = "";
  const f = /^(mrd|mio|tsd|k|m)/.exec(e);
  if (f) faktor = FAKTOR[f[1]];
  const rest = e.replace(/^(mrd|mio|tsd|k|m)\s?/, "").trim();
  if (rest === "%") einheit = "%";
  else if (rest === "c" || rest === "€") einheit = "C";
  else if (rest === "pp") einheit = "PP";
  else if (rest.startsWith("j")) einheit = "Jahre";
  else if (raute || punkt) einheit = "Platz";
  wert *= faktor;
  return { wert, nachkommastellen, einheit, faktor, schritt: faktor * 10 ** -nachkommastellen };
}

/**
 * Deutschen Anzeigetext lesen: "1.234,5", "38 %", "−4,3", "12,5 Mio. C", "#3", "30–40". Alles andere (Datum, Bilanz "3-1-0",
 * "12/14", Woerter) ergibt null. Spannen liefern zusaetzlich `von`/`bis` (wert = Mitte).
 */
export function leseZahl(text) {
  if (typeof text !== "string") return null;
  const t = text.replace(/[   ]/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.length > 40) return null;
  const einzeln = einzelZahl(t);
  if (einzeln) return einzeln;
  // Spanne: "30 bis 40", "30–40", "30 - 40 C" (ein blankes "3-1" ohne Leerzeichen und Einheit ist eine Bilanz, keine Spanne)
  const m = /^(.+?)(?:\s+bis\s+|\s*[–—]\s*|\s+-\s+|\s*…\s*)(.+)$/.exec(t);
  if (!m) return null;
  const bis = einzelZahl(m[2]);
  if (!bis) return null;
  let von = einzelZahl(m[1]);
  if (!von) return null;
  if (von.faktor === 1 && bis.faktor !== 1) von = { ...von, wert: von.wert * bis.faktor, schritt: von.schritt * bis.faktor, faktor: bis.faktor };
  if (von.wert > bis.wert) return null;
  return {
    wert: (von.wert + bis.wert) / 2,
    von: von.wert,
    bis: bis.wert,
    nachkommastellen: Math.max(von.nachkommastellen, bis.nachkommastellen),
    einheit: bis.einheit || von.einheit,
    faktor: bis.faktor,
    schritt: bis.schritt,
  };
}

/**
 * ENGE AUSNAHMEN: Zahlen, die unter dem Wort einer Kennzahl stehen und nachweislich etwas anderes sind. Nur dieses eine Bauteil auf
 * diesen Ansichten wird uebergangen; eine Altlast dafuer wuerde echte Fehler zwischen denselben Stellen verdecken. Jede Zeile braucht
 * Grund und Quelldatei (tests/zahlen-ablesen.test.ts prueft, dass die Klasse dort noch steht).
 */
export const AUSNAHMEN = [
  { ansichten: ["ausruestung"], selektor: ".preis", grund: "PREIS einer Truhe in Ruhm, nicht das Ruhm-Konto", quelle: "app/foundation/ausruestung/RuhmTruhenAnsicht.tsx" },
  { ansichten: ["ausruestung"], selektor: "[data-testid^=gutschein-]", grund: "Zahl der Truhen-GUTSCHEINE je Art (Gold), keine Goldmedaillen", quelle: "app/foundation/ausruestung/RuhmTruhenAnsicht.tsx" },
  { ansichten: ["leagueLeaders", "recordsLegends"], selektor: ".bl-leg", grund: "Punkte-LEGENDE (Gold 5 = Punkte je Goldmedaille), keine Anzahl", quelle: "app/foundation/bestenliste/SpielerEwig.tsx" },
  { ansichten: ["trainingCompact"], selektor: ".te-prof, .te-train__attr", grund: "GEWICHT eines Attributs im Trainingsziel in Prozent, kein Bereichswert", quelle: "app/foundation/training-modern/TrainingModern.tsx" },
  { ansichten: ["trainingCompact"], selektor: ".an2", grund: "Anteil eines Attributs im Trainingsweg in Prozent (Reiter Planung), kein Bereichswert", quelle: "app/foundation/training-modern/PlanR2.tsx" },
];

export const ausnahmeSelektor = (ansicht) => AUSNAHMEN.filter((a) => a.ansichten.includes(ansicht)).map((a) => a.selektor).join(", ");

/** Reiter fuer Berichte und Schluessel: ohne Zahlen, Trennzeichen und Doppel-Leerzeichen ("Merkliste35" → "merkliste"). */
export function normReiter(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[\d.,%+−|>]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Beschriftung vergleichbar machen: Sortierpfeile, Doppelpunkt, Gross/Klein und Mehrfach-Leerzeichen sind egal. */
export function normBeschriftung(s) {
  return String(s ?? "")
    .replace(/[▲▼△▽↑↓↕⇅▴▾⌄⌃ⓘℹ]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*[:：]\s*$/, "")
    .trim()
    .toLowerCase();
}

/** Nachschlagewerk Beschriftung → Kennzahl aus `verzeichnis.json` (Feld `kennzahlen`) oder einer Testabbildung gleicher Form. */
export function baueAbbildung(kennzahlen) {
  const nachEbene = new Map();
  for (const k of kennzahlen) for (const b of k.beschriftungen ?? []) nachEbene.set(`${k.ebene}|${normBeschriftung(b)}`, k.id);
  // Streng je Ebene: "POW" eines Teams (Fanfarbe, Rang) ist nicht das POW eines Spielers und bleibt ohne Definition.
  return { finde: (beschriftung, ebene) => nachEbene.get(`${ebene}|${normBeschriftung(beschriftung)}`) ?? null };
}

/**
 * Zeitraum und Disziplin aus den Texten rund um die Zahl. Leer = "jetzt/diese Saison, ohne Disziplin". Zahlen mit verschiedenem
 * Schluessel werden nie miteinander verglichen.
 */
export function zusatzSchluessel(texte, { disziplinen = [], saisonNummer = null } = {}) {
  const t = texte.filter(Boolean).join(" · ").toLowerCase();
  const teile = [];
  if (/karriere|all[- ]?time|ewig|rekord|bisher insgesamt|historie|verlauf|laufbahn/.test(t)) teile.push("karriere");
  if (/prognose|erwartet|voraussicht|projektion|ausblick|geschätzt|schätzung|forecast|hochrechnung|nach upgrade|vorschau/.test(t)) teile.push("prognose");
  if (/letzte[rnm]? spieltag|letzte[rs]? spiel\b|zuletzt|dieser spieltag|nach dem spieltag|tageswertung|heute/.test(t)) teile.push("spieltag");
  if (/vorsaison|letzte[rn]? saison|vorjahr/.test(t)) teile.push("vorsaison");
  if (/seit saisonstart|veränderung|differenz|entwicklung|trend|\bdelta\b|±|\+\/−/.test(t)) teile.push("veraenderung");
  if (/forderung|angebot|gebot|wunsch|neuer vertrag|verlängerung/.test(t)) teile.push("angebot");
  if (/je spieltag|pro spieltag|\/ ?spieltag/.test(t)) teile.push("je-spieltag");
  if (/durchschnitt|schnitt\b|ø|liga-?mittel|median/.test(t)) teile.push("schnitt");
  if (/summe|gesamtes team|kader gesamt/.test(t)) teile.push("summe");
  if (saisonNummer != null) {
    const s = /(?:season|saison) (\d+)/.exec(t);
    if (s && Number(s[1]) !== saisonNummer) teile.push(`saison${s[1]}`);
  }
  const d = disziplinen.filter((x) => new RegExp(`(^|[^\\p{L}])${x.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}])`, "u").test(t));
  // Eine Ueberschrift mit vielen Disziplinen ist eine Auswahlleiste, kein Filter.
  if (d.length === 1) teile.push(`disz:${d[0].toLowerCase()}`);
  return [...new Set(teile)].sort().join(",");
}

/** Art des Unterschieds zwischen zwei Ablesungen: null (gleich), "rundung", "wert" oder "spanne". */
export function vergleicheZwei(a, b) {
  const aSpanne = a.von != null;
  const bSpanne = b.von != null;
  if (aSpanne && bSpanne) return a.von === b.von && a.bis === b.bis ? null : "spanne";
  if (aSpanne || bSpanne) {
    const s = aSpanne ? a : b;
    const e = aSpanne ? b : a;
    const luft = (e.schritt ?? 0) / 2 + 1e-9;
    // Ausgaben stehen manchmal mit Minus ("−97,2" im Geldfluss), die Spanne nie: dann zaehlt der Betrag.
    const wert = s.von >= 0 ? Math.abs(e.wert) : e.wert;
    return wert >= s.von - luft && wert <= s.bis + luft ? null : "spanne";
  }
  const diff = Math.abs(a.wert - b.wert);
  if (diff < 1e-9) return null;
  const sa = a.schritt ?? 10 ** -(a.nachkommastellen ?? 0);
  const sb = b.schritt ?? 10 ** -(b.nachkommastellen ?? 0);
  // Gleiche Genauigkeit und verschiedene Ziffern: das sind zwei verschiedene Zahlen. Grob gegen fein: gerundet oder abgeschnitten.
  if (Math.abs(sa - sb) > 1e-9) {
    const grob = sa > sb ? a : b;
    const fein = sa > sb ? b : a;
    const g = Math.max(sa, sb);
    if (diff <= g / 2 + 1e-9) return "rundung";
    if (Math.abs(Math.trunc(fein.wert / g + Math.sign(fein.wert) * 1e-9) * g - grob.wert) < 1e-9) return "rundung";
  }
  return "wert";
}

const einheitenVertraeglich = (a, b) => !a.einheit || !b.einheit || a.einheit === b.einheit;

/** kennzahl|art|seiteA>reiterA|seiteB>reiterB ("-" = Startansicht ohne Reiter). Ohne Spielernamen, gilt an jedem Spielstand. */
export const altlastSchluessel = (x) =>
  `${x.kennzahl}|${x.art}|${[`${x.seiteA}>${normReiter(x.reiterA) || "-"}`, `${x.seiteB}>${normReiter(x.reiterB) || "-"}`].sort().join("|")}`;

/**
 * Ablesungen gruppieren (Kennzahl, Ebene, wer, Zusatz-Schluessel) und je Gruppe die Seiten paarweise vergleichen.
 * Ablesungen ohne Eintrag im Verzeichnis landen in `ohneDefinition`; gleiche Beschriftungen werden dort trotzdem verglichen
 * (Verdacht), zaehlen aber nicht als Abweichung.
 */
export function gruppiereUndVergleiche(ablesungen, abbildung) {
  const definiert = new Map();
  const frei = new Map();
  const ohne = new Map();
  for (const a of ablesungen) {
    const kennzahl = abbildung.finde(a.beschriftung, a.ebene);
    const b = normBeschriftung(a.beschriftung);
    if (!kennzahl) {
      const k = `${a.ebene}|${b}`;
      if (!ohne.has(k)) ohne.set(k, { beschriftung: b, ebene: a.ebene, anzahl: 0, seiten: new Set() });
      const o = ohne.get(k);
      o.anzahl++;
      o.seiten.add(a.seite);
    }
    const ziel = kennzahl ? definiert : frei;
    const id = kennzahl ?? `„${b}“`;
    const key = [id, a.ebene, a.wer, a.zusatzKey ?? ""].join("§");
    if (!ziel.has(key)) ziel.set(key, { kennzahl: id, ebene: a.ebene, wer: a.wer, zusatzKey: a.zusatzKey ?? "", liste: [] });
    ziel.get(key).liste.push(a);
  }

  const vergleiche = (gruppen) => {
    let paare = 0;
    let gruppenMitVergleich = 0;
    const funde = new Map();
    for (const g of gruppen.values()) {
      // je (Seite, Reiter, Fundstelle, Text) nur ein Vertreter
      const einmal = new Map();
      for (const a of g.liste) einmal.set([a.seite, a.reiter ?? "", a.quelle ?? "", a.text].join("§"), a);
      const v = [...einmal.values()];
      if (v.length < 2) continue;
      let verglichen = false;
      for (let i = 0; i < v.length; i++) {
        for (let j = i + 1; j < v.length; j++) {
          const [a, b] = v[i].seite <= v[j].seite ? [v[i], v[j]] : [v[j], v[i]];
          // Innerhalb derselben Stelle (zwei Zeilen einer Tabelle zur selben Person) ist kein Seitenvergleich.
          // Die Kopfleiste ist dagegen EINE Stelle auf vielen Seiten: zeigt sie Verschiedenes, ist das ein Fund.
          if (a.seite === b.seite && (a.reiter ?? "") === (b.reiter ?? "") && (a.quelle ?? "") === (b.quelle ?? "") && a.quelle !== "kopfzeile") continue;
          if (!einheitenVertraeglich(a, b)) continue;
          paare++;
          verglichen = true;
          // Gehälter stehen in Ausgaben-Listen mit Minus ("−38,5 C"), in der Kopfleiste ohne: es zählt der Betrag.
          const betrag = (x) => (g.kennzahl === "gehaltssumme" && x.wert < 0 ? { ...x, wert: -x.wert } : x);
          const art = vergleicheZwei(betrag(a), betrag(b));
          if (!art) continue;
          const x = { kennzahl: g.kennzahl, art, seiteA: a.seite, seiteB: b.seite, reiterA: a.reiter ?? "", reiterB: b.reiter ?? "" };
          const s = altlastSchluessel(x);
          if (!funde.has(s)) funde.set(s, { ...x, schluessel: s, beispiele: [] });
          const liste = funde.get(s).beispiele;
          if (!liste.some((p) => p.wer === g.wer && p.a.text === a.text && p.b.text === b.text)) liste.push({ wer: g.wer, zusatzKey: g.zusatzKey, a, b });
        }
      }
      if (verglichen) gruppenMitVergleich++;
    }
    return { paare, gruppen: gruppenMitVergleich, funde: [...funde.values()].sort((x, y) => x.schluessel.localeCompare(y.schluessel)) };
  };

  const d = vergleiche(definiert);
  const f = vergleiche(frei);
  return {
    paare: d.paare,
    gruppen: d.gruppen,
    abweichungen: d.funde,
    verdacht: f.funde,
    verdachtPaare: f.paare,
    ohneDefinition: [...ohne.values()].map((o) => ({ ...o, seiten: [...o.seiten].sort() })).sort((a, b) => b.seiten.length - a.seiten.length || b.anzahl - a.anzahl),
  };
}
