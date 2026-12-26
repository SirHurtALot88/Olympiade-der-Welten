import { PERSOENLICHKEITS_WERTE } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { namensAbstand, namensKern, pruefeName, vergleicheNamen } from "@/lib/werkstatt/namen";
import {
  WERKSTATT_ALTER,
  WERKSTATT_ATTRIBUTE,
  WERKSTATT_BEREICHE,
  WERKSTATT_GESCHICHTE,
  WERKSTATT_POTENZIALE,
  WERKSTATT_TEMPI,
  type WerkstattListen,
  type WerkstattVorschlagDatei,
  type WerkstattWerte,
} from "@/lib/werkstatt/typen";

const GEGENSATZ = [
  ["Fearless", "FaintHearted"], ["Diligent", "Lazy"], ["Fair", "Cheater"], ["Caring", "Cruel"],
  ["Loyal", "Renegade"], ["Altruistic", "Egomaniac"], ["Relaxed", "Paranoid"], ["Fearless", "Timid"],
] as const;

const glatt = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/\s+/g, " ").trim();

const istListe = (w: unknown): w is string[] => Array.isArray(w) && w.every((x) => typeof x === "string");

/** Was bei einer selbst angelegten Figur noch leer ist. Solange etwas fehlt, ist sie ein Entwurf. */
export function fehlendeAngaben(v: WerkstattWerte): string[] {
  return [
    v.race ? null : "Rasse",
    v.gender ? null : "Geschlecht",
    v.subclasses.length ? null : "Unterklasse",
    v.traitsPositive.length + v.traitsNegative.length ? null : "Eigenschaft",
  ].filter((x): x is string => x !== null);
}

/**
 * Harte Prüfung der änderbaren Werte: nur Einträge aus den Listen des Spiels, Grenzen, keine Widersprüche.
 * Mit `entwurf` darf noch etwas leer sein (selbst angelegte Figur), Falsches bleibt auch dann ein Fehler.
 */
export function pruefeWerte(v: WerkstattWerte, L: WerkstattListen, { entwurf = false } = {}): string[] {
  const f: string[] = [];
  if (!v || typeof v !== "object") return ["Keine Werte"];
  if (!istListe(v.subclasses) || !istListe(v.traitsPositive) || !istListe(v.traitsNegative)) return ["Unterklassen und Eigenschaften müssen Listen sein"];
  const inListe = (feld: string, werte: string[], liste: string[]) => {
    for (const w of werte) if (!liste.includes(w)) f.push(`${feld}: „${w}“ gibt es im Spiel nicht`);
  };
  const einzeln = (w: string) => (entwurf && w === "" ? [] : [w]);
  inListe("Rasse", einzeln(v.race), L.rassen);
  inListe("Unterklasse", v.subclasses, L.unterklassen);
  inListe("Gesinnung", [v.alignment], Object.keys(L.gesinnung));
  inListe("Geschlecht", einzeln(v.gender), Object.keys(L.geschlecht));
  inListe("Gute Eigenschaft", v.traitsPositive, Object.keys(L.guteTraits));
  inListe("Schlechte Eigenschaft", v.traitsNegative, Object.keys(L.schlechteTraits));
  if (!entwurf && v.traitsPositive.length + v.traitsNegative.length < 1) f.push("Mindestens eine Eigenschaft");
  if ((!entwurf && v.subclasses.length < 1) || v.subclasses.length > 3) f.push("1 bis 3 Unterklassen");
  if (v.traitsPositive.length > 3 || v.traitsNegative.length > 3) f.push("Höchstens 3 gute und 3 schlechte Eigenschaften");
  for (const l of [v.subclasses, v.traitsPositive, v.traitsNegative]) if (new Set(l).size !== l.length) f.push("Doppelter Eintrag: " + l.join(", "));
  for (const [gut, schlecht] of GEGENSATZ) {
    if (v.traitsPositive.includes(gut) && v.traitsNegative.includes(schlecht)) f.push(`Widerspruch: ${L.guteTraits[gut]} und ${L.schlechteTraits[schlecht]}`);
  }
  if (!(Number.isInteger(v.height) && v.height >= 1 && v.height <= 10)) f.push("Größe 1 bis 10");
  // Beim Tippen zählt nur die Obergrenze; die Untergrenze prüft das Einspielen, die Ansicht zeigt den Zähler.
  if (typeof v.kurztext !== "string" || v.kurztext.length > WERKSTATT_GESCHICHTE.max) f.push(`Geschichte: höchstens ${WERKSTATT_GESCHICHTE.max} Zeichen`);
  if (typeof v.kurzzeile !== "string" || v.kurzzeile.length > WERKSTATT_GESCHICHTE.zeileMax) f.push(`Zeitungszeile: höchstens ${WERKSTATT_GESCHICHTE.zeileMax} Zeichen`);
  // Fehlt das Feld in einer Vorschlagsdatei, ist nichts festgelegt.
  if (v.persoenlichkeit !== undefined && (typeof v.persoenlichkeit !== "object" || v.persoenlichkeit === null || Array.isArray(v.persoenlichkeit))) f.push("Persönlichkeit muss ein Objekt sein");
  for (const [achse, wert] of Object.entries(v.persoenlichkeit ?? {})) {
    if (!(PERSOENLICHKEITS_WERTE as readonly string[]).includes(achse)) f.push(`Persönlichkeit: „${achse}“ gibt es im Spiel nicht`);
    else if (!(Number.isInteger(wert) && (wert as number) >= 1 && (wert as number) <= 100)) f.push(`Persönlichkeit ${achse}: 1 bis 100`);
  }
  const s = v.start;
  if (s !== undefined) {
    if (typeof s !== "object" || s === null) f.push("Start muss ein Objekt sein");
    else {
      if (s.alter !== undefined && !(Number.isInteger(s.alter) && s.alter >= WERKSTATT_ALTER.min && s.alter <= WERKSTATT_ALTER.max)) f.push(`Alter: ${WERKSTATT_ALTER.min} bis ${WERKSTATT_ALTER.max}`);
      if (s.potenzial !== undefined && !(WERKSTATT_POTENZIALE as readonly string[]).includes(s.potenzial)) f.push(`Potenzial: „${s.potenzial}“ gibt es nicht`);
      if (s.entwicklung !== undefined && !Object.hasOwn(WERKSTATT_TEMPI, s.entwicklung)) f.push(`Entwicklung: „${s.entwicklung}“ gibt es im Spiel nicht`);
    }
  }
  for (const a of WERKSTATT_ATTRIBUTE) {
    const w = v.attributes?.[a];
    if (!(Number.isInteger(w) && w >= 1 && w <= 99)) f.push(`Wert ${a} fehlt oder liegt außerhalb 1 bis 99`);
  }
  const zuviel = Object.keys(v.attributes ?? {}).filter((a) => !(WERKSTATT_ATTRIBUTE as readonly string[]).includes(a));
  if (zuviel.length) f.push("Unbekannte Werte: " + zuviel.join(", "));
  return f;
}

/**
 * Für Spieler, die schon im Spiel sind: nur was die Änderung NEU falsch macht. Alte Eigenheiten der Spielerliste
 * (keine Unterklasse, alte Gesinnung, lange Geschichte) sperren das Bearbeiten nicht.
 */
export function neueFehler(original: WerkstattWerte, neu: WerkstattWerte, L: WerkstattListen): string[] {
  const alt = new Set(pruefeWerte(original, L));
  const fehler = pruefeWerte(neu, L).filter((f) => !alt.has(f));
  // Die Längengrenze meldet bei schon zu langen Texten dasselbe wie vorher: sie dürfen nicht weiter wachsen.
  if (neu.kurztext.length > Math.max(WERKSTATT_GESCHICHTE.max, original.kurztext.length)) fehler.push("Geschichte ist zu lang");
  if (neu.kurzzeile.length > Math.max(WERKSTATT_GESCHICHTE.zeileMax, original.kurzzeile.length)) fehler.push("Zeitungszeile ist zu lang");
  return [...new Set(fehler)];
}

/**
 * Volle Prüfung eines Vorschlags aus dem Ordner: Werte, Stufen, Belege (wörtlich aus Ramonas Text) und Name.
 * `namen` sind alle Spieler des Spiels plus die anderen Vorschläge. Namenstreffer sind beim Einspielen Fehler,
 * beim Anzeigen nur Hinweise (sonst verschwände ein Vorschlag, sobald die Figur im Spiel steht).
 * Beim Einspielen gelten außerdem die Regeln für neue Figuren (2 bis 3 Unterklassen, ähnliche Spieler).
 */
export function pruefeVorschlag(
  v: WerkstattVorschlagDatei,
  original: string,
  L: WerkstattListen,
  namen: ReadonlyArray<{ id?: string; name: string }>,
  beimEinspielen = true,
): { fehler: string[]; hinweise: string[] } {
  const fehler = pruefeWerte(v, L);
  const hinweise: string[] = [];
  if (!v.name?.trim()) return { fehler: [...fehler, "Name fehlt"], hinweise };
  if (v.status !== "zur_pruefung" && v.status !== "geprueft") fehler.push("Status muss zur_pruefung oder geprueft sein, freischalten darf nur Chris");
  const geprueft = v.status === "geprueft";
  if (geprueft && !(v.geprueftVon && v.geprueftAm && v.vorschlagWerte)) fehler.push("geprueft braucht geprueftVon, geprueftAm und vorschlagWerte aus Chris' gespeichertem Stand");
  const wer = v.von ?? "Ramona";
  if (v.bild !== "fehlt" && v.bild !== "vorhanden") fehler.push("bild muss fehlt oder vorhanden sein");
  if (!v.bildPrompt || v.bildPrompt.length < 80) fehler.push("Bild-Prompt fehlt");
  if ("fragen" in v) fehler.push("Keine Rückfragen an Ramona: Annahmen gehören als Aussage in „unsicher“");
  if (!istListe(v.unsicher) || v.unsicher.length > 3) fehler.push("unsicher muss eine Liste mit höchstens drei Aussagen sein");

  const namensFehler: string[] = [];
  const e = pruefeName(v.name, namen);
  const imText = (n: string) => namensKern(original).includes(namensKern(n));
  if (e.vergeben.length) namensFehler.push(`Name „${v.name}“ ist vergeben oder zu ähnlich: ${e.vergeben.slice(0, 4).join(", ")}`);
  if (e.verwandt.length) hinweise.push(`Gemeinsames Wort im Namen mit ${e.verwandt.slice(0, 4).join(", ")}`);
  if (!v.nameRamona) {
    if (!imText(v.name)) namensFehler.push(`Name „${v.name}“ steht so nicht bei ${wer}. Ist er geändert, gehört der Name aus dem Text in nameRamona`);
  } else {
    if (!imText(v.nameRamona)) fehler.push(`nameRamona „${v.nameRamona}“ steht nicht im Original`);
    if (!v.nameGrund) fehler.push("nameGrund fehlt: mit wem war der Name doppelt?");
    if (!pruefeName(v.nameRamona, namen).vergeben.length) namensFehler.push(`„${v.nameRamona}“ ist frei, der Name darf nicht geändert werden`);
    const a = namensKern(v.name);
    const b = namensKern(v.nameRamona);
    if (!vergleicheNamen(v.name, v.nameRamona) && namensAbstand(a, b) > Math.max(a.length, b.length) * 0.5) {
      hinweise.push(`„${v.name}“ ist weit weg von „${v.nameRamona}“`);
    }
  }
  (beimEinspielen ? fehler : hinweise).push(...namensFehler);

  if (!v.ort?.ort || !v.ort?.grund) fehler.push("ort fehlt: wo steht die Figur im Bild, und warum?");
  const arena = v.bildPrompt?.match(/\b(arena|colosseum|coliseum|stadium|amphitheat\w*)\b/i);
  if (arena) fehler.push(`Bild-Prompt nennt „${arena[0]}“. Der Ort kommt aus der Geschichte der Figur`);
  if ((v.kurztext?.length ?? 0) < WERKSTATT_GESCHICHTE.min) fehler.push(`kurztext braucht mindestens ${WERKSTATT_GESCHICHTE.min} Zeichen`);
  if (!v.kurzzeile) fehler.push("kurzzeile fehlt");

  for (const b of WERKSTATT_BEREICHE) {
    const attrs = b.attribute.filter((a) => a !== "torment");
    const s = v.stufen?.[b.id];
    if (!(typeof s === "number" && s >= 1 && s <= 5)) {
      fehler.push(`Stufe ${b.id} fehlt (1 bis 5)`);
      continue;
    }
    const mittel = attrs.reduce((x, a) => x + (v.attributes?.[a] ?? 0), 0) / attrs.length;
    if (mittel < (s - 1) * 20 - 2 || mittel > s * 20 + 2) fehler.push(`${b.name}: Schnitt ${mittel.toFixed(0)} passt nicht zu Stufe ${s}`);
  }

  const belege = v.belege ?? [];
  const hat = (feld: string, wert: unknown) => belege.find((x) => x.feld === feld && String(x.wert) === String(wert));
  const pflicht: Array<[string, unknown]> = [
    ["race", v.race], ["alignment", v.alignment], ["gender", v.gender],
    ...(v.subclasses ?? []).map((x): [string, unknown] => ["subclass", x]),
    ...(v.traitsPositive ?? []).map((x): [string, unknown] => ["trait", x]),
    ...(v.traitsNegative ?? []).map((x): [string, unknown] => ["trait", x]),
    ...WERKSTATT_ATTRIBUTE.map((a): [string, unknown] => [a, v.attributes?.[a]]),
  ];
  for (const [feld, wert] of pflicht) {
    const b = hat(feld, wert);
    if (!b) fehler.push(`Beleg fehlt: ${feld} = ${String(wert)}`);
    else if (!b.zitat && !b.annahme && !(geprueft && b.vonChris)) fehler.push(`Beleg ohne Zitat und ohne „annahme“: ${feld} = ${String(wert)}`);
  }
  const text = glatt(original);
  for (const b of belege) if (b.zitat && !text.includes(glatt(b.zitat))) fehler.push(`Zitat steht nicht im Original (${b.feld} = ${b.wert}): „${b.zitat}“`);
  // Jede festgelegte Netz-Achse braucht eine wörtliche Textstelle.
  for (const [achse, wert] of Object.entries(v.persoenlichkeit ?? {})) {
    const g = v.persoenlichkeitGrund?.find((x) => x.feld === achse && x.wert === wert);
    if (geprueft && g?.vonChris) continue;
    if (!g?.zitat) fehler.push(`Persönlichkeit ${achse} = ${wert}: Beleg fehlt`);
    else if (!text.includes(glatt(g.zitat))) fehler.push(`Zitat steht nicht im Original (Persönlichkeit ${achse}): „${g.zitat}“`);
  }
  if (beimEinspielen && !v.bestand) {
    if ((v.subclasses?.length ?? 0) < 2) fehler.push("Neue Figuren brauchen 2 bis 3 Unterklassen");
    if (!(v.vergleich && v.vergleich.length >= 3 && v.vergleich.length <= 5)) fehler.push("vergleich braucht 3 bis 5 ähnliche vorhandene Spieler");
    for (const x of v.vergleich ?? []) if (!namen.some((n) => n.id === x.id)) fehler.push(`Vergleich: ${x.id} gibt es nicht`);
  }
  const annahmen = belege.filter((b) => b.annahme && !b.zitat).length;
  if (annahmen > 6) hinweise.push(`${annahmen} Annahmen ohne Textstelle, bitte ansehen`);
  return { fehler, hinweise };
}
