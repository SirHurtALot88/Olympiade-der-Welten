/**
 * DAS UEBERRASCHUNGSFELD (Chris, 02.01.: „da ist ja noch so ein komplettes Feld frei … fuer so ein Ueberraschungsfeld“). Jede Ausgabe
 * eine andere Art, frech, aber aus echten Fakten. Nur Oeffentliches: Ergebnisse, Einsaetze, PP, Abloesen, Transferliste.
 */
import type { Lage } from "@/lib/zeitung/baustein";
import { zitatVon } from "@/lib/zeitung/bausteine-sport";
import type { Saison } from "@/lib/zeitung/lage";
import { komma, satz, zahl } from "@/lib/zeitung/sprache";
import type { Bild, Text } from "@/lib/zeitung/typen";
import { bildVon } from "@/lib/zeitung/verlinken";
import { anlaesse } from "@/lib/zeitung/vorschau";
import { wechselBis } from "@/lib/zeitung/wechsel";

export type Ueberraschung = {
  art: "zahl" | "spruch" | "anzeige" | "leserbrief" | "rechnung";
  rubrik: string;
  /** Die grosse Zeile: Zahl, Spruch oder Ueberschrift. */
  gross: Text;
  text: Text[];
  unterschrift?: Text;
  bild?: Bild;
};

type Bau = (lage: Lage) => Ueberraschung | null;

const betrag = (n: number) => `${komma(n, 1)} C`;

const zahlDesTages: Bau = (lage) => {
  const heute = wechselBis(lage.saison, lage.nr).filter((w) => w.tag === lage.nr);
  const summe = heute.reduce((s, w) => s + w.abloese, 0);
  if (summe >= 5)
    return {
      art: "zahl",
      rubrik: "Zahl des Tages",
      gross: [betrag(summe)],
      text: [satz`So viel Ablöse wurde an diesem Spieltag vereinbart, verteilt auf ${zahl(heute.length)} Wechsel.`],
    };
  const tag = lage.saison.tage.find((t) => t.nr === lage.nr);
  const klar = [...(tag?.paarungen ?? [])].sort((a, b) => Math.abs(b.punkteA - b.punkteB) - Math.abs(a.punkteA - a.punkteB))[0];
  if (!klar || Math.abs(klar.punkteA - klar.punkteB) < 3) return null;
  const [w, l, sw, sl] = klar.punkteA > klar.punkteB ? [klar.a, klar.b, klar.punkteA, klar.punkteB] : [klar.b, klar.a, klar.punkteB, klar.punkteA];
  const W = lage.saison.klubs.get(w);
  const L = lage.saison.klubs.get(l);
  if (!W || !L) return null;
  return { art: "zahl", rubrik: "Zahl des Tages", gross: [`${zahl(sw)}:${zahl(sl)}`], text: [satz`Höher ging an diesem Spieltag nichts: ${W.nom} gegen ${L.akk}.`] };
};

const spruchDesSpieltags: Bau = (lage) => {
  const tag = lage.saison.tage.find((t) => t.nr === lage.nr);
  const pp = new Map<string, number>();
  for (const a of tag?.auftritte ?? []) pp.set(a.spielerId, (pp.get(a.spielerId) ?? 0) + a.pp);
  const bester = [...pp.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const P = bester ? lage.saison.spieler(bester[0]) : null;
  if (!P || !bester) return null;
  const z = zitatVon(lage, P, 1);
  return {
    art: "spruch",
    rubrik: "Spruch des Spieltags",
    gross: [`„${z.text}“`],
    unterschrift: z.von,
    text: [satz`Gesagt mit ${komma(bester[1], 1)} PP im Rücken, mehr als jeder andere an diesem Spieltag.`],
    bild: P.bild,
  };
};

/** Nur in der juengsten Ausgabe: die Transferliste kennt nur den heutigen Stand. */
const kleinanzeige: Bau = (lage) => {
  const s: Saison = lage.saison;
  if (lage.nr !== s.tage[s.tage.length - 1]?.nr) return null;
  const einsaetze = (id: string) => s.tage.filter((t) => t.nr <= lage.nr && t.alleAuftritte.some((a) => a.spielerId === id)).length;
  const angebot = (s.gameState.transferListings ?? [])
    .filter((l) => l.status === "open" && l.sellerTeamId && s.klubs.has(l.sellerTeamId) && s.spieler(l.playerId))
    .map((l) => ({ l, n: einsaetze(l.playerId) }))
    .sort((a, b) => a.n - b.n || a.l.playerId.localeCompare(b.l.playerId))[0];
  if (!angebot) return null;
  const P = s.spieler(angebot.l.playerId)!;
  const K = s.klubs.get(angebot.l.sellerTeamId!)!;
  return {
    art: "anzeige",
    rubrik: "Kleinanzeigen",
    gross: satz`Zu verkaufen: ${P.n}`,
    text: [
      satz`${P.klasse}, ${angebot.n === 0 ? "noch ungebraucht" : `${zahl(angebot.n)}-mal benutzt`} in ${zahl(lage.nr)} Spieltagen. Abzuholen bei ${K.dat}.`,
      satz`Keine Rücknahme, Besichtigung jederzeit.`,
    ],
    bild: P.bild,
  };
};

const leserbrief: Bau = (lage) => {
  const ohne = [...lage.saison.klubs.values()].map((K) => {
    let n = 0;
    for (const t of [...lage.saison.tage].reverse()) {
      if (t.nr > lage.nr) continue;
      const p = t.paarungen.find((x) => x.a === K.id || x.b === K.id);
      if (!p) continue;
      if (p.a === K.id ? p.punkteA > p.punkteB : p.punkteB > p.punkteA) break;
      n += 1;
    }
    return { K, n };
  });
  const arm = ohne.sort((a, b) => b.n - a.n || a.K.id.localeCompare(b.K.id))[0];
  if (!arm || arm.n < 3) return null;
  const briefe = [
    satz`Liebe Redaktion, ${zahl(arm.n)} Spieltage ohne Sieg. Mein Nachbar fragt schon, ob wir für die anderen sind. Ich komme trotzdem wieder.`,
    satz`Liebe Redaktion, seit ${zahl(arm.n)} Spieltagen übe ich Jubeln vor dem Spiegel, damit ich es nicht verlerne.`,
    satz`Liebe Redaktion, ${zahl(arm.n)} Spieltage ohne Sieg. Ich habe meine Dauerkarte der Katze vererbt. Sie will sie nicht.`,
  ];
  return {
    art: "leserbrief",
    rubrik: "Leserbrief",
    gross: satz`Post aus der Fankurve`,
    text: [briefe[lage.nr % briefe.length]!],
    unterschrift: satz`Ein Fan, der zu ${arm.K.dat} hält`,
    bild: bildVon(lage.saison, "klub", arm.K.id),
  };
};

const offeneRechnung: Bau = (lage) => {
  const matchdayId = lage.saison.gameState.season.matchdayIds[lage.nr];
  const paare = lage.saison.gameState.seasonState.schedule.filter((f) => f.matchdayId === matchdayId);
  const a = paare
    .flatMap((f) => {
      const H = lage.saison.klubs.get(f.homeTeamId);
      const G = lage.saison.klubs.get(f.awayTeamId);
      return H && G ? anlaesse(lage, H, G) : [];
    })
    .filter((x) => x.art === "rechnung" || x.art === "wiedersehen")
    .sort((x, y) => y.wert - x.wert)[0];
  return a ? { art: "rechnung", rubrik: "Wer hat wen auf dem Zettel", gross: a.titel, text: [a.text] } : null;
};

const ARTEN: Bau[] = [spruchDesSpieltags, kleinanzeige, zahlDesTages, leserbrief, offeneRechnung];

/** Reihum je Ausgabe; gibt eine Art nichts her, kommt die naechste, nie dieselbe wie in der Ausgabe davor. */
export function ueberraschungFuer(lage: (nr: number) => Lage, nr: number): Ueberraschung | null {
  let davor: Ueberraschung | null = null;
  for (let n = 1; n <= nr; n += 1) {
    const l = lage(n);
    let wahl: Ueberraschung | null = null;
    for (let i = 0; i < ARTEN.length && !wahl; i += 1) {
      const u = ARTEN[(n + i) % ARTEN.length]!(l);
      if (u && u.art !== davor?.art) wahl = u;
    }
    davor = wahl;
  }
  return davor;
}
