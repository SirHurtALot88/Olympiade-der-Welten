/**
 * „HOL MEINEN FREUND“ (S36) als Bausteine: erzaehlte Szene, dann die Rede aus Bitte (A), wie der Freund zu haben ist (L) und Schluss (S);
 * je Antwort der Satz des Managers und die Reaktion danach. Nur Text: Antworten und Folgen stehen in `katalog-kabine.ts`.
 */
import type { Player } from "@/lib/data/olyDataTypes";
import { FREUND_ABSAETZE, FREUND_REAKTIONEN, FREUND_SAETZE, FREUND_TITEL, type FreundAbsatz, type FreundSatz } from "@/lib/ereignisse/freund-texte-daten";
import { pronomen } from "@/lib/text/pronomen";
import { haltungVon, stimmeVon } from "@/lib/text/stimmen";
import { fuelleText, textSaat, waehleText, type TextGedaechtnis } from "@/lib/text/textbausteine";

export type FreundTextLage = {
  saat: string;
  player: Player;
  freund: Player;
  weg: "frei" | "liste" | "auslauf" | "ausland";
  klub: string | null;
  bund: boolean;
};

const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function freundTexte(lage: FreundTextLage, g: TextGedaechtnis) {
  const stimme = stimmeVon(lage.player, textSaat(lage.player.id));
  const haltung = haltungVon(lage.player);
  const p = pronomen(lage.freund);
  const werte = {
    name: lage.player.name,
    freund: lage.freund.name,
    klub: lage.klub,
    fEr: p.er, fIhn: p.ihn, fIhm: p.ihm, fSein: p.sein(""), fSeine: p.sein("e"), fSeinen: p.sein("en"),
    FEr: gross(p.er),
  };
  const passt = (b: FreundAbsatz) =>
    (b.stimme === stimme || b.stimme === "alle") &&
    (b.weg === undefined || b.weg === lage.weg) &&
    (b.bund === undefined || b.bund === lage.bund) &&
    (!b.haltung || b.haltung.includes(haltung)) &&
    fuelleText(b.text, werte) !== null;
  const genau = (b: FreundAbsatz) => [b.bund, b.haltung].filter((x) => x !== undefined).length;

  const ids: string[] = [];
  const nimm = (art: FreundAbsatz["art"]) => {
    const b = waehleText(FREUND_ABSAETZE.filter((x) => x.art === art && passt(x)), g, `${lage.saat}|${art}`, genau);
    if (!b) return null;
    ids.push(b.id);
    return fuelleText(b.text, werte);
  };
  const szene = nimm("E");
  const rede = [nimm("A"), nimm("L"), nimm("S")].filter((x): x is string => x !== null);
  const absaetze = [...(szene ? [szene] : []), `„${rede.join(" ")}“`];

  const titel = waehleText(FREUND_TITEL, g, `${lage.saat}|T`)!;
  ids.push(titel.id);

  const satz = (antwort: FreundSatz["antwort"]) => {
    const s = waehleText(FREUND_SAETZE.filter((x) => x.antwort === antwort && fuelleText(x.text, werte) !== null), g, `${lage.saat}|${antwort}`);
    if (!s) return undefined;
    ids.push(s.id);
    return fuelleText(s.text, werte)!;
  };
  const reaktion = (antwort: FreundSatz["antwort"]) => {
    const r = waehleText(
      FREUND_REAKTIONEN.filter((x) => x.antwort === antwort && (x.stimme === stimme || x.stimme === "alle") && (!x.haltung || x.haltung.includes(haltung)) && fuelleText(x.text, werte) !== null),
      g,
      `${lage.saat}|R|${antwort}`,
      (x) => (x.stimme === "alle" ? 0 : 3),
    );
    return r ? { id: r.id, text: fuelleText(r.text, werte)! } : undefined;
  };

  return { absaetze, titel: fuelleText(titel.text, werte)!, satz, reaktion, ids };
}
