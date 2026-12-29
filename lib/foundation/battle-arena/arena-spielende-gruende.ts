/**
 * GRUENDE JE SPIELER auf der Ergebnisseite der Arena (18.12., Chris: „man muesste nachvollziehen koennen, warum Spieler underperformt
 * haben“). Reine Anzeige: liest nur Felder, die die Aufloesung schon in die Einsatzliste der Vorschau schreibt (Verletzung, Kapitaen,
 * Form-Anteil, Rollen-Anteil) und die Eignungen, die die Seite ohnehin zeigt. Kein neues Rechnen, keine Aenderung an der Wertung.
 * Wer verdeckt ist (Scouting-Nebel), liefert keinen Gegner-Vergleich.
 */

export type GrundEintrag = {
  injuryApplied?: boolean | null;
  isCaptain?: boolean | null;
  captainBonus?: number | null;
  formSystematisch?: number | null;
  slotRoleShare?: number | null;
  finalPlayerScore?: number | null;
  einsatzPp?: number | null;
};

/** Rohwerte je Spieler aus der Vorschau (im Kontext des HUD abgelegt). */
export type GrundRoh = {
  verletzt: boolean;
  /** Punkte, die der Kapitaen-Zuschlag bringt; `null`, wenn der Spieler nicht Kapitaen war. */
  kapitaen: number | null;
  /** Form und Formkarte in Prozent auf den Spielerwert (ohne Tageszufall); `null` ohne Angabe. */
  formPct: number | null;
  /** Rollen-Anteil des Slots in Prozent auf den Spielerwert; `null` ohne Angabe. */
  rollePct: number | null;
  /** Einsatz-PP (lib/resolve/einsatz-pp.ts); fehlt ohne Zuschlag. */
  einsatz?: number;
};

export type GrundMarke = {
  id: "einsatz" | "verletzt" | "form" | "kapitaen" | "gegner" | "rolle";
  text: string;
  ton: "plus" | "minus";
  titel: string;
};

/** Ab so vielen Prozent zeigt die Seite Form und Rolle (darunter ist es Rauschen). */
export const GRUND_MIN_PROZENT = 2;
/** Ab so vielen Eignungspunkten Unterschied heisst ein Gegner „staerker“ bzw. „schwaecher“. */
export const GRUND_MIN_EIGNUNG = 8;

const MINUS = "\u2212";
const zahl = (n: number, stellen = 1) => n.toFixed(stellen).replace(".", ",");
const mitVorzeichen = (n: number, stellen = 0) => `${n < 0 ? MINUS : "+"}${zahl(Math.abs(n), stellen)}`;

function prozentVom(anteil: number | null | undefined, endwert: number | null | undefined): number | null {
  if (typeof anteil !== "number" || !Number.isFinite(anteil) || typeof endwert !== "number" || !Number.isFinite(endwert)) return null;
  const grundwert = endwert - anteil;
  if (!(grundwert > 0)) return null;
  return (anteil / grundwert) * 100;
}

export function grundRohAusEintrag(e: GrundEintrag): GrundRoh | null {
  const verletzt = e.injuryApplied === true;
  const kapitaen = e.isCaptain === true && typeof e.captainBonus === "number" && Number.isFinite(e.captainBonus) ? e.captainBonus : null;
  const formPct = prozentVom(e.formSystematisch, e.finalPlayerScore);
  const rollePct = prozentVom(e.slotRoleShare, e.finalPlayerScore);
  const einsatz = typeof e.einsatzPp === "number" && e.einsatzPp > 0 ? e.einsatzPp : null;
  if (!verletzt && kapitaen == null && formPct == null && rollePct == null && einsatz == null) return null;
  return { verletzt, kapitaen, formPct, rollePct, ...(einsatz != null ? { einsatz } : {}) };
}

export type GegnerVergleich = { eigen: number; gegner: number; namen: string[] };

/**
 * Gegner des Spielers aus den Duellen (a = Heim, b = Gast) und ihre Eignung; nur wenn alle Beteiligten exakt sichtbar sind
 * (Scouting-Nebel verraet nichts). Mehrere Gegner: Mittel ihrer Eignung.
 */
export function gegnerVergleichFuer(
  x: { n: string; seite: 0 | 1; nebel: { mitte: number; exakt: boolean } | null },
  spieler: Array<{ n: string; seite: 0 | 1; nebel: { mitte: number; exakt: boolean } | null }>,
  duelle: Array<{ a: string[]; b: string[] }> | null | undefined,
): GegnerVergleich | null {
  if (!duelle?.length || !x.nebel?.exakt) return null;
  const duell = duelle.find((d) => (x.seite === 0 ? d.a : d.b).includes(x.n));
  if (!duell) return null;
  const namen = x.seite === 0 ? duell.b : duell.a;
  if (!namen.length) return null;
  const gegner = namen.map((n) => spieler.find((s) => s.seite !== x.seite && s.n === n));
  if (gegner.some((g) => !g?.nebel?.exakt)) return null;
  const mittel = gegner.reduce((a, g) => a + g!.nebel!.mitte, 0) / gegner.length;
  return { eigen: x.nebel.mitte, gegner: mittel, namen };
}

export function baueGruende(roh: GrundRoh | null | undefined, gegner?: GegnerVergleich | null): GrundMarke[] {
  const l: GrundMarke[] = [];
  if (roh?.einsatz) {
    l.push({ id: "einsatz", text: `Einsatz ${mitVorzeichen(roh.einsatz, 1)}`, ton: "plus", titel: `Harter Einsatz (gestört, beschützt, dazwischengegangen): ${mitVorzeichen(roh.einsatz, 1)} PP extra.` });
  }
  if (roh?.verletzt) {
    l.push({ id: "verletzt", text: `Verletzt ${MINUS}50 %`, ton: "minus", titel: "Verletzt: in dieser Disziplin nur 50 % der Basisleistung." });
  }
  if (roh?.formPct != null && Math.abs(roh.formPct) >= GRUND_MIN_PROZENT) {
    const p = Math.round(roh.formPct);
    l.push({
      id: "form",
      text: `Form ${mitVorzeichen(p)} %`,
      ton: p < 0 ? "minus" : "plus",
      titel: `Form und Formkarte: ${mitVorzeichen(p)} % auf seinen Spielerwert (ohne den Zufall des Tages).`,
    });
  }
  if (roh?.kapitaen != null && roh.kapitaen !== 0) {
    l.push({ id: "kapitaen", text: `Kapitän ${mitVorzeichen(roh.kapitaen, 1)}`, ton: roh.kapitaen < 0 ? "minus" : "plus", titel: `Kapitän: ${mitVorzeichen(roh.kapitaen, 1)} Punkte auf seinen Beitrag.` });
  }
  if (gegner) {
    const d = Math.round(gegner.gegner - gegner.eigen);
    if (Math.abs(d) >= GRUND_MIN_EIGNUNG) {
      const wer = gegner.namen.join(" und ");
      l.push({
        id: "gegner",
        text: d > 0 ? "Gegner stärker" : "Gegner schwächer",
        ton: d > 0 ? "minus" : "plus",
        titel: `Gegner ${wer}: Eignung ${Math.round(gegner.gegner)} gegen seine ${Math.round(gegner.eigen)} (${mitVorzeichen(d)} Punkte${d > 0 ? " für den Gegner" : " für ihn"}).`,
      });
    }
  }
  if (roh?.rollePct != null && Math.abs(roh.rollePct) >= GRUND_MIN_PROZENT) {
    const p = Math.round(roh.rollePct);
    l.push({ id: "rolle", text: `Rolle ${mitVorzeichen(p)} %`, ton: p < 0 ? "minus" : "plus", titel: `Rolle im Slot: ${mitVorzeichen(p)} % auf seinen Spielerwert.` });
  }
  return l;
}
