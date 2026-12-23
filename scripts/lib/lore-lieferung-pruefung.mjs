/**
 * PRUEFUNG EINER LORE-LIEFERUNG (23.12.): Kennungen, Dopplungen, Längen. Reine Funktionen für `scripts/lore-lieferung.mjs`
 * und `tests/lore-lieferung.test.ts`.
 */
export const LORE_TEXT_LAENGE = { min: 250, max: 450 };
export const LORE_KURZ_LAENGE = { min: 1, max: 90 };

const normal = (text) => text.replace(/\s+/g, " ").trim().toLowerCase();

/** Doppelte Kennungen in der Datei: `JSON.parse` behält still nur die letzte, deshalb am Rohtext gezählt. */
export function doppelteKennungen(roh) {
  const gesehen = new Set();
  const doppelt = new Set();
  for (const [, id] of roh.matchAll(/"(player-[^"\\]+)"\s*:/g)) {
    if (gesehen.has(id)) doppelt.add(id);
    gesehen.add(id);
  }
  return [...doppelt];
}

/**
 * @param roh      Inhalt der Lieferungsdatei
 * @param namen    Map Kennung → Spielername (alle Spieler)
 * @param bestand  `spieler` aus `data/source/spieler-lore.json` (Kennung → Eintrag)
 * @returns `fehler` (dann wird nichts geschrieben), `neu` (einzubauen, auch Einträge, die bisher nur `original` trugen), `gleich` (schon genau so da),
 *          `behalten` (schon mit anderem Text da, der vorhandene bleibt)
 */
export function pruefeLieferung(roh, namen, bestand) {
  const fehler = [];
  const neu = {};
  const gleich = [];
  const behalten = [];
  let lieferung;
  try {
    lieferung = JSON.parse(roh);
  } catch (e) {
    return { lieferung: null, fehler: [`Kein gültiges JSON: ${e.message}`], neu, gleich, behalten };
  }
  const eintraege = Object.entries(lieferung.spieler ?? {});
  if (eintraege.length === 0) fehler.push("Keine Spieler in der Lieferung (Feld `spieler`).");
  for (const id of doppelteKennungen(roh)) fehler.push(`Kennung doppelt in der Datei: ${id}`);

  const texte = new Map(Object.entries(bestand).filter(([, e]) => e.text).map(([id, e]) => [normal(e.text), id]));
  for (const [id, s] of eintraege) {
    const wer = `${s?.name ?? "?"} (${id})`;
    if (!namen.has(id)) {
      fehler.push(`Unbekannte Kennung: ${wer}`);
      continue;
    }
    if (s.name !== namen.get(id)) fehler.push(`Name passt nicht zur Kennung: ${wer} heißt im Spiel ${namen.get(id)}`);
    const text = typeof s.text === "string" ? s.text.trim() : "";
    const kurz = typeof s.kurz === "string" ? s.kurz.trim() : "";
    if (text.length < LORE_TEXT_LAENGE.min || text.length > LORE_TEXT_LAENGE.max) {
      fehler.push(`Text ${text.length} Zeichen (erlaubt ${LORE_TEXT_LAENGE.min} bis ${LORE_TEXT_LAENGE.max}): ${wer}`);
    }
    if (kurz.length < LORE_KURZ_LAENGE.min || kurz.length > LORE_KURZ_LAENGE.max) {
      fehler.push(`Kurzzeile ${kurz.length} Zeichen (erlaubt ${LORE_KURZ_LAENGE.min} bis ${LORE_KURZ_LAENGE.max}): ${wer}`);
    }
    if (/XXX|YYY|TODO/.test(`${text} ${kurz}`)) fehler.push(`Platzhalter: ${wer}`);
    // Ein Eintrag ohne Text ist nur Chris' Autorennotiz (`original`): er bekommt den gelieferten Text, die Notiz bleibt stehen.
    if (bestand[id]?.text) {
      (bestand[id].text === text ? gleich : behalten).push(wer);
      continue;
    }
    const zwilling = texte.get(normal(text));
    if (text && zwilling) fehler.push(`Derselbe Text steht schon bei ${namen.get(zwilling) ?? zwilling}: ${wer}`);
    texte.set(normal(text), id);
    neu[id] = { ...bestand[id], name: s.name, text, kurz };
  }
  return { lieferung, fehler, neu, gleich, behalten };
}
