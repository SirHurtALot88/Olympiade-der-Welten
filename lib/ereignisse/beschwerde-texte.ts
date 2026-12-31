/**
 * „HAST DU KURZ ZEIT?“ (S91) als Bausteine: aus den Vorraeten (`beschwerde-texte-daten.ts`) entsteht je Lage ein Brief aus zwei
 * Absaetzen: eine erzaehlte Szene (Einstieg) und die woertliche Rede aus Anliegen (mit den Zahlen) und Schluss bzw. Rueckbezug. Dazu je
 * Antwort der Satz des Managers und die Reaktion des Spielers danach. Nur Text: Antworten, Folgen und Buchung stehen in `katalog-beschwerde.ts`.
 */
import type { Player } from "@/lib/data/olyDataTypes";
import { BESCHWERDE_ABSAETZE, BESCHWERDE_REAKTIONEN, BESCHWERDE_SAETZE, BESCHWERDE_TITEL } from "@/lib/ereignisse/beschwerde-texte-daten";
import { pronomen } from "@/lib/text/pronomen";
import { haltungVon, stimmeVon, type Stimme, type TextHaltung } from "@/lib/text/stimmen";
import { fuelleText, textSaat, waehleText, type TextGedaechtnis } from "@/lib/text/textbausteine";

export type BeschwerdeMoral = "gut" | "mittel" | "schlecht";
/** Wie das letzte Gespraech mit diesem Spieler ausging. */
export type BeschwerdeLetzte = "gehalt" | "versprechen" | "gebrochen" | "nein" | "lassen";

export type BeschwerdeAbsatz = {
  id: string;
  stimme: Stimme;
  /** E = erzaehlter Einstieg ohne Zahlen und ohne Rede. A = Anliegen (Vergleich und Zahlen), S = Schluss, R = Rueckbezug: reine Rede ohne Anfuehrungszeichen. */
  art: "E" | "A" | "S" | "R";
  text: string;
  grund?: "einsaetze" | "gehalt";
  stark?: boolean;
  /** true = nur, wenn er selbst noch nie auf dem Feld stand; false = nur, wenn doch. */
  ohneEinsatz?: boolean;
  haltung?: TextHaltung[];
  moral?: BeschwerdeMoral[];
  letzte?: BeschwerdeLetzte[];
};

/** Satz des Managers an der Antwort (vor der Wahl sichtbar, verraet keine Folgen). */
export type BeschwerdeSatz = { id: string; antwort: "gehalt" | "tisch" | "einsaetze" | "rolle" | "gebaeude" | "vertrag" | "nein" | "lassen"; text: string };
/** Reaktion des Spielers, erst nach der Wahl. */
/** `einig`/`geplatzt`: wie die Gehaltsverhandlung am Tisch ausging. */
export type BeschwerdeReaktion = { id: string; antwort: "gehalt" | "einig" | "geplatzt" | "versprechen" | "nein" | "lassen"; stimme: Stimme | "alle"; haltung?: TextHaltung[]; text: string };

export type BeschwerdeTextLage = {
  saat: string;
  player: Player;
  vergleich: Player;
  grund: "einsaetze" | "gehalt";
  stark: boolean;
  moral: number;
  letzte: BeschwerdeLetzte | null;
  rang: number;
  vergleichRang: number;
  einsaetze: number;
  vergleichEinsaetze: number;
  gehalt: number;
  vergleichGehalt: number;
};

const c = (x: number) => `${x.toLocaleString("de-DE", { maximumFractionDigits: 2 })} C`;
const MAL = ["kein", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
/** „5-mal“ liest sich wie eine Tabelle: bis zwoelf ausgeschrieben, am Satzanfang gross. */
function malWorte(text: string, werte: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}-mal/g, (ganz, k: string, stelle: number) => {
    const n = werte[k];
    if (typeof n !== "number" || n < 1 || n >= MAL.length) return ganz;
    const wort = `${MAL[n]}mal`;
    return stelle === 0 ? gross(wort) : wort;
  });
}
const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function beschwerdeTexte(lage: BeschwerdeTextLage, g: TextGedaechtnis) {
  const stimme = stimmeVon(lage.player, textSaat(lage.player.id));
  const haltung = haltungVon(lage.player);
  const moral: BeschwerdeMoral = lage.moral >= 65 ? "gut" : lage.moral < 40 ? "schlecht" : "mittel";
  const p = pronomen(lage.vergleich);
  const werte = {
    name: lage.player.name,
    andere: lage.vergleich.name,
    aEr: p.er, aIhn: p.ihn, aIhm: p.ihm, aSein: p.sein(""), aSeine: p.sein("e"), aSeinen: p.sein("en"),
    AEr: gross(p.er),
    rang: lage.rang,
    andererRang: lage.vergleichRang,
    einsaetze: lage.einsaetze,
    andereEinsaetze: lage.vergleichEinsaetze,
    gehalt: c(lage.gehalt),
    andererGehalt: c(lage.vergleichGehalt),
    mehr: c(Math.max(0, lage.vergleichGehalt - lage.gehalt)),
  };
  const passt = (b: BeschwerdeAbsatz) =>
    b.stimme === stimme &&
    (b.grund === undefined || b.grund === lage.grund) &&
    (b.stark === undefined || b.stark === lage.stark) &&
    (b.ohneEinsatz === undefined || b.ohneEinsatz === (lage.einsaetze === 0)) &&
    (!b.haltung || b.haltung.includes(haltung)) &&
    (!b.moral || b.moral.includes(moral)) &&
    (!b.letzte || (lage.letzte !== null && b.letzte.includes(lage.letzte)));
  const genau = (b: BeschwerdeAbsatz) => [b.grund, b.stark, b.ohneEinsatz, b.haltung, b.moral, b.letzte].filter((x) => x !== undefined).length;

  const ids: string[] = [];
  const nimm = (art: BeschwerdeAbsatz["art"]) => {
    const b = waehleText(BESCHWERDE_ABSAETZE.filter((x) => x.art === art && passt(x) && fuelleText(x.text, werte) !== null), g, `${lage.saat}|${art}`, genau);
    if (!b) return null;
    ids.push(b.id);
    return fuelleText(malWorte(b.text, werte), werte);
  };
  // Ein Rueckbezug ersetzt den Schluss.
  const szene = nimm("E");
  const rede = [nimm("A"), (lage.letzte ? nimm("R") : null) ?? nimm("S")].filter((x): x is string => x !== null);
  const absaetze = [...(szene ? [szene] : []), `„${rede.join(" ")}“`];

  const titel = waehleText(BESCHWERDE_TITEL, g, `${lage.saat}|T`);
  if (titel) ids.push(titel.id);

  const satz = (antwort: BeschwerdeSatz["antwort"]) => {
    const s = waehleText(BESCHWERDE_SAETZE.filter((x) => x.antwort === antwort && fuelleText(x.text, werte) !== null), g, `${lage.saat}|${antwort}`);
    if (!s) return undefined;
    ids.push(s.id);
    return fuelleText(s.text, werte)!;
  };
  const reaktion = (antwort: BeschwerdeReaktion["antwort"]) => {
    const r = waehleText(
      BESCHWERDE_REAKTIONEN.filter((x) => x.antwort === antwort && (x.stimme === stimme || x.stimme === "alle") && (!x.haltung || x.haltung.includes(haltung)) && fuelleText(x.text, werte) !== null),
      g,
      `${lage.saat}|R|${antwort}`,
      (x) => (x.stimme === "alle" ? 0 : 3) + (x.haltung ? 1 : 0),
    );
    return r ? { id: r.id, text: fuelleText(r.text, werte)! } : undefined;
  };

  return { absaetze, titel: titel ? fuelleText(titel.text, werte)! : null, satz, reaktion, ids };
}
