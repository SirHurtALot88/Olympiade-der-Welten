/**
 * VOR DER WAHL (Chris 23.12., Regel in docs/regeln/ereignisse.md): an einer offenen Antwort steht nichts, was Plus oder Minus verraet.
 * Sichtbar bleibt nur, was man tut (Merkliste, Transferliste, Binde), was man verspricht und was man selbst bezahlt. Die Zahlen stehen
 * nach der Wahl im Brief. Nur Anzeige: gebucht wird unveraendert in anwenden.ts. Laeuft im Browser und wirkt auch auf alte Briefe,
 * deshalb werden gespeicherte Texte hier beim Anzeigen gekuerzt.
 */
import type { FolgeMarke } from "@/lib/ereignisse/texte";
import type { EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";

const betrag = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const einsaetzeText = (n: number) => (n === 1 ? "1 Einsatz" : `${n} Einsätze`);

function markeVorDerWahl(f: EreignisFolge): string | null {
  switch (f.art) {
    case "schicksal":
      return f.tat ?? null;
    case "karte":
      return f.klubstrafe ? `${f.wer} zahlt doppelt` : f.zahler === "spieler" ? `${f.wer} zahlt selbst` : "der Klub zahlt";
    case "kasse":
      return f.betrag > 0 ? `kostet ${betrag(f.betrag)} C ${f.an}` : null;
    case "rate":
      return `später noch ${betrag(f.betrag)} C ${f.an}`;
    case "vorschuss":
      return `kommt in ${f.raten} Raten je Spieltag zurück`;
    case "scoutWissen":
      return null;
    case "merken":
      return `${f.wer} auf die Merkliste`;
    case "suchauftrag":
      return `Scouts suchen Nachfolger (${f.className}, unter 28)`;
    case "vormerken":
      return `${f.wer} auf die Transferliste`;
    case "listeRunter":
      return `${f.wer} von der Transferliste`;
    case "kapitaen":
      return `${f.wer} wird ${f.rolle === "vize" ? "Vize-Kapitän" : "Kapitän"}`;
    case "training":
      return `${f.wer} trainieren ${f.modus}`;
    case "zustand":
      return f.sperren ? `${f.wer} wird abgesperrt` : null;
    case "backstage":
      // Der Hinweis selbst steht erst nach der Wahl da.
      if (f.spiel.typ === "wette") return `zählt: die Punkte am Spieltag ${f.spiel.spieltag}`;
      return f.spiel.typ === "karte" ? f.satz : null;
    case "duellwette":
      return `zählt: das Spiel gegen ${f.gegner}`;
    case "zusage":
      if (f.kabine?.art === "getrennt") return `Zusage: ${f.spieltage} Spieltage nicht mit ${f.kabine.partner} in derselben Disziplin`;
      if (f.kabine?.art === "zusammen") return `Zusage: ${f.einsaetze}× gemeinsam in einer Disziplin, in ${f.spieltage} Spieltagen`;
      // Die Merkliste ist kein Versprechen; das Schild „auf die Merkliste“ steht schon.
      if (f.kabine?.art === "holen") return f.kabine.ziel === "kader" ? `Dein Wort: ${f.kabine.freund} kommt ${f.kabine.frist}` : null;
      if (f.bedingung === "pause") return `Zusage: am Spieltag ${f.nurSpieltag} nicht aufgestellt`;
      if (f.bedingung === "sieg") return `Zusage: Einsatz am Spieltag ${f.nurSpieltag}`;
      return `Zusage: ${einsaetzeText(f.einsaetze)}${f.disziplinName ? ` in ${f.disziplinName}` : ""} ${f.nurSpieltag ? `am Spieltag ${f.nurSpieltag}` : `in ${f.spieltage === 1 ? "1 Spieltag" : `${f.spieltage} Spieltagen`}`}`;
    case "bleibt":
      return `Versprechen: ${f.wer} bleibt nächste Saison`;
    case "rolle":
    case "gehalt":
    case "versprechen":
      return f.satz;
    case "wette":
      // `satz` nennt die Folgen mit, deshalb hier aus den Vorgaben gebaut.
      return f.wette.art === "rang"
        ? `Zusage: Rang ${f.wette.zielRang} nach Spieltag ${f.wette.bisSpieltag}`
        : `Versprechen: ein Neuer${f.wette.minStaerke ? ` ab Stärke ${f.wette.minStaerke}` : ""} bis Spieltag ${f.wette.bisSpieltag}`;
    case "beziehung":
      // Chris 23.12.: „deren Beziehung zueinander steigt“ darf stehen, ohne Zahl. Wer sich dabei zerstreitet, bleibt die Ueberraschung.
      return !f.verdeckt && f.paare.every((p) => p.punkte > 0) ? `Beziehung wächst: ${f.wer.replace(/:$/, "")}` : null;
    case "bestechung":
    case "wechselwunsch":
    case "presse":
    case "moral":
    case "vertrauen":
    case "fans":
    case "regel":
      return null;
  }
}

/** Die Schilder einer offenen Antwort, alle in derselben Farbe. Leer heisst nicht „ohne Folgen“, sondern: nichts anzukuendigen. */
export function markenVorDerWahl(folgen: EreignisFolge[]): FolgeMarke[] {
  return folgen.flatMap((f) => {
    const text = markeVorDerWahl(f);
    return text ? [{ text, ton: "n" as const }] : [];
  });
}

/**
 * Saetze aus Brief und Antworten, die den Ausgang verraten, mit dem, was stattdessen dasteht. Jeder Eintrag muss noch in einem
 * Katalogtext vorkommen (tests/ereignisse-vor-der-wahl.test.ts).
 */
export const VERRAETER: ReadonlyArray<readonly [RegExp, string]> = [
  [/\s*Der Vorstand mag keinen Streit mit der Liga\./, ""],
  [/\s*Wer nichts tut, verärgert einen Teil der Fans\./, ""],
  [/\s*Verliert ihr danach das Duell nach Punkten, fällt sie euch auf die Füße\./, ""],
  [/Holt ihr an diesem Spieltag mehr Punkte als der Gegner, feiert die Kabine\. Holt ihr weniger, drückt es die Stimmung\./, "Dann zählt, wer an diesem Spieltag mehr Punkte holt."],
  [/\s*Das gefällt nicht jedem in der Kabine\./, ""],
  [/Das kommt bei .+ nicht gut an\./, "Ein paar große Worte vor allen."],
  [/Der Vorstand hört das gern, die Fans weniger\./, "Ihr kündigt an, dass gespart wird."],
  [/Der Vorstand hört das gern\./, "Ihr kündigt eine Rücklage an."],
  [/\s*Der Vorstand mag das nicht\./, ""],
  [/Mehr Spaß für die Kurve, aber du/, "Du"],
  [/Der Schaden wird größer\./, "Ihr macht vorerst nichts."],
  [/Der Schaden wächst nicht weiter\.\s*/, ""],
  [/, und beim zweiten Mal wirkt er nur noch halb so stark/, ""],
  [/\s*Wer neu übernimmt, bekommt Moral.*$/, ""],
  [/Ein gehaltenes Wort zählt\. Ein gebrochenes zählt mehr\./, "Du gibst dem Vorstand dein Wort."],
  [/\s*Das hält die Unruhe weg, mehr nicht\./, ""],
  [/Die Kabine wartet vergeblich auf ein Ja\./, "Du lässt die Frage liegen."],
  [/Der Vorstand wartet auf ein Wort, das nicht kommt\./, "Du sagst nichts dazu."],
  [/Keiner weiß so recht, wer das Sagen hat\./, "Die Frage bleibt offen."],
  [/Der Streit schwelt weiter\./, "Du mischst dich nicht ein."],
  [/, und die beiden geraten aneinander/, ""],
  [/, am Ende gibt es einen Handschlag/, ""],
  [/\s*Am Ende gibt es einen Handschlag\./, ""],
];

export function textVorDerWahl(text: string): string {
  return VERRAETER.reduce((t, [muster, ersatz]) => t.replace(muster, ersatz), text).trim();
}

/** Feste, aber gemischte Reihenfolge je Brief: die Position einer Antwort sagt nichts ueber ihren Wert. */
export function gemischteOptionen(eintragId: string, optionen: EreignisOption[]): EreignisOption[] {
  const zahl = (s: string) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  };
  return [...optionen].sort((a, b) => zahl(`${eintragId}|${a.id}`) - zahl(`${eintragId}|${b.id}`));
}
