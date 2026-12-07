/**
 * TRANSFER-BILANZ: die Saetze des Vorstands (07.12.). Fest, ohne Wuerfel: je Charakter und Stufe ein Baustein mit den Zahlen der
 * gebuchten Bilanz. Reine Funktionen auf `TransferBilanzRecord`; die Seite, die Inbox-Meldung und die Karte lesen dieselben Saetze.
 */
import type { TransferBilanzCharakter, TransferBilanzRecord, TransferBilanzStufe, TransferBilanzZeile } from "@/lib/data/olyDataTypes";

const de = (x: number, nk = 1) => x.toFixed(nk).replace(".", ",");
export const vorzeichen = (x: number, nk = 2) => {
  const r = Math.round(x * 10 ** nk) / 10 ** nk;
  return `${r > 0 ? "+" : r < 0 ? "−" : "±"}${de(Math.abs(x), nk)}`;
};

export const CHARAKTER_NAME: Record<TransferBilanzCharakter, string> = { antreiber: "Der Antreiber", kaufmann: "Der Kaufmann", kassenwart: "Der Kassenwart" };
export const CHARAKTER_ZEILE: Record<TransferBilanzCharakter, string> = {
  antreiber: "will Ergebnisse, Leistung zählt für ihn am meisten",
  kaufmann: "rechnet Leistung und Preis gegeneinander",
  kassenwart: "schaut auf den Preis und auf den Wert, den du hältst",
};

/** Ein Satz des Vorstands zu einem Neuzugang (Zahlen in `<b>`). */
export function urteilsSatz(charakter: TransferBilanzCharakter, z: TransferBilanzZeile): string {
  const name = z.playerName;
  if (z.stufe === 0) {
    return z.einsaetze === 0
      ? `${name} hat noch keinen Einsatz. Ein Urteil gibt es erst ab 3 Einsätzen: ich will ihn öfter auf dem Platz sehen.`
      : `${name} hatte erst <b>${z.einsaetze}</b> ${z.einsaetze === 1 ? "Einsatz" : "Einsätze"}. Ein Urteil gibt es erst ab 3 Einsätzen.`;
  }
  const je = z.ppJeEinsatz != null ? de(z.ppJeEinsatz, 2) : "–";
  const soll = z.sollPpJeEinsatz != null ? de(z.sollPpJeEinsatz, 2) : "–";
  const besser = z.ppJeEinsatz != null && z.sollPpJeEinsatz != null && z.ppJeEinsatz >= z.sollPpJeEinsatz;
  const preisTeil = z.ppJeC != null ? ` ${de(z.ppJeC, 2)} PP je C Gehalt.` : "";
  const wertTeil =
    z.marktwertJetzt != null && z.abloese > 0
      ? ` Der Marktwert liegt ${z.marktwertJetzt >= z.abloese ? "über" : "unter"} der Ablöse (${vorzeichen(z.marktwertJetzt - z.abloese)} C).`
      : "";
  const lieblingGespielt = z.lieblinge.filter((l) => l.einsaetze > 0).length;
  const falsch = z.lieblinge.length > 0 && lieblingGespielt <= 1 && z.einsaetze >= 5;
  switch (z.stufe) {
    case 5:
      return charakter === "kassenwart"
        ? `<b>${name}</b> war jeden C wert: ${je} PP je Einsatz gegen ${soll} erwartet,${preisTeil}${wertTeil}`
        : `<b>${name}</b> liefert ${je} PP je Einsatz, erwartet waren ${soll}. Genau dafür haben wir bezahlt.`;
    case 4:
      return charakter === "antreiber"
        ? `<b>${name}</b> liefert ${je} PP je Einsatz (Soll ${soll}). So stelle ich mir einen Kauf vor.`
        : `<b>${name}</b> liefert ${je} PP je Einsatz gegen ${soll} erwartet.${preisTeil}${wertTeil}`;
    case 3:
      return `<b>${name}</b> ist ein ordentlicher Kauf: ${je} PP je Einsatz, ${besser ? "knapp über" : "knapp unter"} dem Soll von ${soll}. Nicht mehr, nicht weniger.`;
    case 2:
      return falsch
        ? `Bei <b>${name}</b> bin ich enttäuscht: ${je} PP je Einsatz (Soll ${soll}). Nur ${lieblingGespielt} seiner drei Lieblings-Disziplinen wurde gespielt. Das trennt einen schwachen Kauf vom falschen Einsatz.`
        : `Bei <b>${name}</b> bin ich enttäuscht: ${je} PP je Einsatz gegen ${soll} erwartet.${charakter === "antreiber" ? "" : preisTeil}`;
    default:
      return `<b>${name}</b> ist ein Fehlgriff: ${je} PP je Einsatz gegen ${soll} erwartet.${wertTeil}`;
  }
}

/** Der Einstieg des Vorstands zur ganzen Transferphase. */
export function gesamtSatz(r: TransferBilanzRecord): string {
  const bewertet = r.zeilen.filter((z) => z.bilanzwert != null).sort((a, b) => (b.bilanzwert ?? 0) - (a.bilanzwert ?? 0));
  const n = r.zeilen.length;
  const anzahl = n === 1 ? "Ein Neuer" : `${n} Neue`;
  if (n === 0) return "Du hast in dieser Saison keinen Spieler geholt. Es gibt nichts zu bewerten.";
  const start = `${anzahl} für ${de(r.gesamt.abloese, 2)} C.`;
  if (bewertet.length === 0) return `${start} Noch hat keiner genug Einsätze für ein Urteil: ab 3 Einsätzen sage ich etwas.`;
  const bester = bewertet[0]!;
  const schwaechster = bewertet.length > 1 ? bewertet[bewertet.length - 1]! : null;
  const teile = [start, `<b>${bester.playerName}</b> ist ${bester.stufe >= 4 ? "mein Favorit" : "der Beste davon"} (${de(bester.ppJeEinsatz ?? 0, 2)} PP je Einsatz).`];
  if (schwaechster && schwaechster.stufe <= 2) teile.push(`${schwaechster.playerName} enttäuscht mich (${de(schwaechster.ppJeEinsatz ?? 0, 2)} PP je Einsatz).`);
  const ohne = r.zeilen.filter((z) => z.stufe === 0 && z.einsaetze > 0);
  if (ohne.length > 0) teile.push(`${ohne.map((z) => z.playerName).join(" und ")}: erst wenig gespielt, ich sage dazu später etwas.`);
  return teile.join(" ");
}

export function vertrauenSatz(r: TransferBilanzRecord): string {
  if (!r.vertrauen.wirkt) {
    return r.seasonId.endsWith("-1") || /season-1$/i.test(r.seasonId)
      ? "In Saison 1 ist der Draft die Transferphase: Ich zeige dir das Urteil, aber es bewegt mein Vertrauen nicht."
      : "Dieses Urteil ist reine Anzeige und bewegt mein Vertrauen nicht.";
  }
  if (r.anlass === "halbzeit") {
    return `Zur Halbzeit buche ich ${vorzeichen(r.vertrauen.gebuchtGesamt)} aufs Vertrauen. Bleibt es dabei, steht es am Saisonende bei ${vorzeichen(r.vertrauen.saisonSumme)}; höchstens ±0,30 je Saison.`;
  }
  return `Schlussbilanz: ${vorzeichen(r.vertrauen.saisonSumme)} für diese Saison${r.vertrauen.gebuchtNeu !== 0 ? `, davon jetzt neu ${vorzeichen(r.vertrauen.gebuchtNeu)}` : ""}.`;
}

export function stufenKurz(stufe: TransferBilanzStufe): string {
  return ["Noch kein Urteil", "Fehlgriff", "Enttäuschend", "Solide", "Gut angelegt", "Volltreffer"][stufe]!;
}

/** Titel und Text der Inbox-Meldung. */
export function meldungTexte(r: TransferBilanzRecord): { titel: string; text: string } {
  const halb = r.anlass === "halbzeit";
  const titel = halb
    ? `Halbzeit-Bilanz: ${r.zeilen.length === 1 ? "dein Neuzugang" : `deine ${r.zeilen.length} Neuzugänge`}`
    : `Schlussbilanz: ${r.zeilen.length === 1 ? "dein Neuzugang" : "deine Neuzugänge"}`;
  const stufen = r.zeilen
    .slice(0, 6)
    .map((z) => `${z.playerName.replace(/^Blood Cook /, "")} ${stufenKurz(z.stufe)}`)
    .join(" · ");
  const rang = r.rang.liga ? ` Rang ${r.rang.liga} von ${r.rang.ligaVon} in der Liga.` : "";
  const text = `${gesamtSatz(r).replace(/<\/?b>/g, "")} ${stufen ? `${stufen}.` : ""} Transferphase: ${stufenKurz(r.gesamt.stufe)}.${rang} ${vertrauenSatz(r)}`;
  return { titel, text };
}
