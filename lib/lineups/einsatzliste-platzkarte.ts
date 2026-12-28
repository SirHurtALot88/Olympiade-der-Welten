/**
 * PLATZKARTE und FORMKARTEN-REIHEN der Einsatzliste (Umbau 22.12., Mockup `public/mockups/einsatzliste-neu-21-12.html`).
 * Reine Anzeige: hier wird nichts gerechnet, was nicht schon gerechnet ist. Die Bausteine einer Platzkarte sind die Schritte
 * aus `rechneArenaWert` (derselbe Wert, den die Karte vorher als „A …“ zeigte).
 */
import { KAPITAEN_ANZEIGE_TEXT } from "@/lib/resolve/kapitaen-regel";
import type { ArenaWertAufschluesselung, ArenaWertSchrittArt } from "@/lib/foundation/battle-arena/arena-wert-rechnung";

export type BausteinId = "staerke" | "rolle" | "sonst" | ArenaWertSchrittArt;

export type PlatzBaustein = {
  id: BausteinId;
  /** Kurzes Wort auf der Kachel. */
  wort: string;
  /** Beitrag in Stärke-Punkten; bei „staerke“ der Ausgangswert selbst. */
  wert: number;
  /** Ein Satz für den Hover. */
  satz: string;
  /** Steht statt `wert` auf der Kachel (Kapitän: „+30 %“, in jeder Disziplin gleich). */
  anzeige?: string;
};

/** Diese fünf stehen immer auf der Karte (auch mit 0); alle anderen Schritte nur, wenn sie etwas ändern. */
const IMMER: ReadonlySet<BausteinId> = new Set<BausteinId>(["staerke", "rolle", "form", "moral", "formkarte"]);
const WORT: Partial<Record<BausteinId, string>> = { formkarte: "Karten", verletzung: "Verletzt", kapitaen: "Kapitän" };
/** Kleiner als das sieht man in einer Nachkommastelle nicht. */
const SICHTBAR_AB = 0.05;
/** Mehr Kacheln passen nicht in eine Reihe (Koordinator 22.12.). */
export const HOECHSTENS_KACHELN = 6;
const plusMinus = (n: number) => `${n > 0.049 ? "+" : n < -0.049 ? "−" : "±"}${Math.abs(n).toFixed(1).replace(".", ",")}`;

/** Fasst mehrere Kacheln zu einer zusammen; der Hover nennt jeden Posten. */
function zusammengefasst(id: BausteinId, wort: string, teile: PlatzBaustein[]): PlatzBaustein {
  return {
    id,
    wort,
    wert: teile.reduce((s, b) => s + b.wert, 0),
    satz: teile.map((b) => `${b.wort} ${plusMinus(b.wert)}: ${b.satz}`).join(" · "),
  };
}

/** Legt die Kachel `quelle` mit in die Kachel `ziel`; der Platz von `ziel` bleibt. */
function inKachel(liste: PlatzBaustein[], ziel: BausteinId, quelle: BausteinId, wort?: string): PlatzBaustein[] {
  const a = liste.find((b) => b.id === ziel);
  const b = liste.find((x) => x.id === quelle);
  if (!a || !b) return liste;
  const eins = zusammengefasst(ziel, wort ?? a.wort, [a, b]);
  return liste.flatMap((x) => (x === a ? [eins] : x === b ? [] : [x]));
}

/**
 * Höchstens sechs Kacheln. Die Kachel „Kapitän“ bleibt rein (dieselbe Zahl wie im Kapitän-Feld darüber).
 * Zuerst geht die Binde zur Form (dort bucht sie die Arena), dann alle Zusatzposten in „Sonst“, zuletzt Form und Moral zusammen.
 */
function hoechstensSechs(liste: PlatzBaustein[]): PlatzBaustein[] {
  if (liste.length <= HOECHSTENS_KACHELN) return liste;
  let aus = inKachel(liste, "form", "saisonKapitaen");
  if (aus.length <= HOECHSTENS_KACHELN) return aus;
  const rest = aus.filter((b) => !IMMER.has(b.id) && b.id !== "kapitaen");
  if (rest.length > 1) {
    aus = [...aus.filter((b) => !rest.includes(b)), zusammengefasst("sonst", "Sonst", rest)];
  }
  if (aus.length <= HOECHSTENS_KACHELN) return aus;
  return inKachel(aus, "form", "moral", "Form+Moral");
}

/** Deutscher Anzeigename in der Einsatzliste; der Spielplan im Spielstand führt „Time Trial“. */
export function disziplinAnzeigeName(disciplineId: string, displayName: string): string {
  return disciplineId === "time-trial" ? "Zeitfahren" : displayName;
}

/** Die große Zahl der Karte: Stärke im Slot (mit Rollenaufschlag), sonst der Arena-Wert. */
export function platzZahl(a: ArenaWertAufschluesselung): number {
  return a.rolle?.eignungImSlot ?? a.arenaWert;
}

/** Woraus die große Zahl besteht. Die Summe aller `wert` ergibt `platzZahl(a)`. */
export function platzBausteine(a: ArenaWertAufschluesselung): PlatzBaustein[] {
  const alle: PlatzBaustein[] = [
    { id: "staerke", wort: "Stärke", wert: a.basis, satz: "Wie gut der Spieler die Disziplin grundsätzlich kann." },
    { id: "rolle", wort: "Rolle", wert: a.rolle?.aufschlag ?? 0, satz: a.rolle?.text ?? "Keine Rollenpassung für diesen Platz." },
    ...a.schritte.map((s) => ({
      id: s.art as BausteinId,
      wort: WORT[s.art] ?? s.label,
      wert: s.delta,
      satz: s.text,
      ...(s.art === "kapitaen" && s.label.includes(KAPITAEN_ANZEIGE_TEXT) ? { anzeige: KAPITAEN_ANZEIGE_TEXT } : {}),
    })),
  ];
  return hoechstensSechs(alle.filter((b) => IMMER.has(b.id) || Math.abs(b.wert) >= SICHTBAR_AB));
}

/** Farbreihenfolge der Formkarten (Chris 21.12. 18:34): Power, Speed, Mental, Social. */
const FARB_RANG: Record<string, number> = { red: 0, green: 1, blue: 2, yellow: 3 };

export type ReihenKarte = { farbe: string; wert: number; passt: boolean; spielerName: string };

/**
 * Zwei Reihen (Chris 21.12. 18:34): Pluskarten mit der Disziplinfarbe zuerst, Minuskarten mit der Disziplinfarbe ganz hinten;
 * sonst Power, Speed, Mental, Social. Innerhalb einer Farbe der größere Betrag zuerst.
 */
export function formkartenReihen<T extends ReihenKarte>(karten: readonly T[]): { plus: T[]; minus: T[] } {
  const ordne = (liste: T[], passendZuerst: boolean) =>
    liste.sort(
      (a, b) =>
        (a.passt === b.passt ? 0 : a.passt === passendZuerst ? -1 : 1) ||
        (FARB_RANG[a.farbe] ?? 9) - (FARB_RANG[b.farbe] ?? 9) ||
        Math.abs(b.wert) - Math.abs(a.wert) ||
        a.spielerName.localeCompare(b.spielerName, "de"),
    );
  return {
    plus: ordne(karten.filter((k) => k.wert >= 0), true),
    minus: ordne(karten.filter((k) => k.wert < 0), false),
  };
}
