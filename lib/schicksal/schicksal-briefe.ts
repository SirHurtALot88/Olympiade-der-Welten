/**
 * SCHICKSALSTAGE: die Briefe (Texte im Ton des Arenaboten: konkret, nur Wahres). Vor der Wahl steht die Richtung der Folgen,
 * nie die Zahl; die Zahlen stehen als Folgen an der gewaehlten Antwort.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { EreignisBrief } from "@/lib/ereignisse/katalog";
import type { EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import {
  formDelta,
  istDaemon,
  istGoettlich,
  istNachtwesen,
  isstMit,
  SCHICKSAL_ZAHLEN,
  type SchicksalEreignis,
} from "@/lib/schicksal/schicksal-kern";
import { pronomen } from "@/lib/text/pronomen";

const Z = SCHICKSAL_ZAHLEN;

export function kaderVon(gameState: GameState, teamId: string): Player[] {
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return gameState.players.filter((p) => ids.has(p.id));
}

const namen = (liste: Player[]) => {
  const n = liste.map((p) => p.name);
  if (n.length <= 4) return n.length > 1 ? `${n.slice(0, -1).join(", ")} und ${n[n.length - 1]}` : (n[0] ?? "");
  return `${n.slice(0, 3).join(", ")} und ${n.length - 3} weitere`;
};
const ist = (liste: Player[], einer: string, viele: string) => (liste.length === 1 ? einer : viele);
/** "er wird" / "sie wird" / "es wird" fuer einen, "sie werden" fuer mehrere. */
const wird = (liste: Player[]) => (liste.length === 1 ? `${pronomen(liste[0]).er} wird` : "sie werden");

/** Preis der Vorraete: je Spieler, der essen muss. */
export const vorratsKosten = (kader: Player[]) => Math.round(kader.filter(isstMit).length * Z.missernteKostenJeEsser * 10) / 10;

/** Ein Satz, wie hart es diesen Klub im Vergleich trifft; nur die Richtung. */
function haerteSatz(staerke: number): string | null {
  if (staerke > 1) return "Bei euch trifft es härter als bei den meisten.";
  if (staerke < 1) return "Ihr kommt glimpflicher davon als die meisten.";
  return null;
}

/** Die vorsichtige Antwort eines Klubs; gilt auch ohne Wahl. */
export function vorsichtigeAntwort(art: SchicksalEreignis["art"], kader: Player[]): string {
  if (art === "finsternis") return kader.some(istGoettlich) ? "wache" : kader.some(istNachtwesen) ? "ruhig" : "kenntnis";
  if (art === "missernte") return "rationieren";
  if (art === "drokon") return kader.some(istDaemon) ? "zuegeln" : "kenntnis";
  return "warten";
}

const zeile = (e: SchicksalEreignis, wahl: string, text: string, ton: "p" | "m" | "n", tat?: string): EreignisFolge => ({
  art: "schicksal",
  schicksalId: e.id,
  wahl,
  text,
  ton,
  ...(tat ? { tat } : {}),
});

const kenntnis = (e: SchicksalEreignis, text: string): EreignisOption => ({
  id: "kenntnis",
  label: "Gelesen",
  detail: "Ihr nehmt die Nachricht zur Kenntnis.",
  folgen: [zeile(e, "kenntnis", text, "n")],
});

/** Formzeilen, die eine Wahl bedeutet: je Richtung eine, aus derselben Funktion wie die Wertung. */
function formZeilen(e: SchicksalEreignis, teamId: string, kader: Player[], wahl: string): EreignisFolge[] {
  const probe: SchicksalEreignis = { ...e, wahl: { ...e.wahl, [teamId]: wahl } };
  const wann = e.von === e.bis ? `am Spieltag ${e.von}` : `Spieltag ${e.von} bis ${e.bis}`;
  return (["plus", "minus"] as const).flatMap((richtung) => {
    const betroffen = kader.filter((p) => (richtung === "plus" ? formDelta(probe, teamId, p) > 0 : formDelta(probe, teamId, p) < 0));
    if (!betroffen.length) return [];
    const delta = Math.round(formDelta(probe, teamId, betroffen[0]!));
    return [zeile(e, wahl, `${namen(betroffen)}: Form ${delta > 0 ? "+" : "−"}${Math.abs(delta)} ${wann}`, delta > 0 ? "p" : "m")];
  });
}

function mindestens(e: SchicksalEreignis, wahl: string, folgen: EreignisFolge[]): EreignisFolge[] {
  return folgen.length ? folgen : [zeile(e, wahl, "Für euren Kader ändert sich nichts", "n")];
}

function finsternis(e: SchicksalEreignis, teamId: string, kader: Player[]): Omit<EreignisBrief, "standardOptionId"> {
  const goettlich = kader.filter(istGoettlich);
  const nacht = kader.filter(istNachtwesen);
  const text = [
    `Die Sternwarten sind sich einig: Am Spieltag ${e.von} schiebt sich der Mond vor die Sonne, und zwar genau zur Arena-Zeit. Göttliche Wesen verlieren dann an Kraft, Dämonen und Voidborn blühen auf.`,
  ];
  if (goettlich.length) text.push(`Bei euch trifft es ${namen(goettlich)}: ${wird(goettlich)} an dem Tag schwächer sein.`);
  if (nacht.length) text.push(`${namen(nacht)} ${ist(nacht, "freut sich", "freuen sich")} schon: ${wird(nacht)} stärker sein.`);
  if (!goettlich.length && !nacht.length) text.push("In eurem Kader steht weder ein Göttlicher noch ein Nachtwesen. Ihr könnt zusehen.");
  const haerte = goettlich.length || nacht.length ? haerteSatz(e.staerke[teamId] ?? 1) : null;
  if (haerte) text.push(haerte);
  const folgen = (wahl: string, muede: Player[], muedeText: string): EreignisFolge[] =>
    mindestens(e, wahl, [...formZeilen(e, teamId, kader, wahl), ...(muede.length ? [zeile(e, wahl, `${namen(muede)}: ${muedeText}`, "m")] : [])]);
  const optionen: EreignisOption[] = goettlich.length
    ? [
        {
          id: "wache",
          label: "Lichtwache halten",
          detail: "Die Göttlichen wachen die Nacht davor bei Kerzen. Das dämpft den Schwund, kostet aber Kraft.",
          folgen: folgen("wache", goettlich, `Erschöpfung +${Z.wachErschoepfung}`),
        },
        { id: "lassen", label: "Dem Himmel seinen Lauf lassen", detail: "Alle schlafen aus, und die Finsternis kommt, wie sie kommt.", folgen: folgen("lassen", [], "") },
      ]
    : nacht.length
      ? [
          {
            id: "feiern",
            label: "Die lange Nacht feiern",
            detail: "Eure Nachtwesen drehen richtig auf. Danach sind sie entsprechend müde.",
            folgen: folgen("feiern", nacht, `Erschöpfung +${Z.wachErschoepfung}`),
          },
          { id: "ruhig", label: "Ruhig bleiben", detail: "Keine Feier. Sie werden stärker, aber nicht so sehr, wie sie könnten.", folgen: folgen("ruhig", [], "") },
        ]
      : [kenntnis(e, "Für euren Kader ändert sich nichts")];
  return {
    titel: `Finsternis am Spieltag ${e.von}`,
    text,
    kacheln: [
      { label: "Wann", wert: `Spieltag ${e.von}` },
      { label: "Göttliche bei euch", wert: String(goettlich.length) },
      { label: "Dämonen und Voidborn", wert: String(nacht.length) },
    ],
    optionen,
  };
}

function missernte(e: SchicksalEreignis, teamId: string, kader: Player[]): Omit<EreignisBrief, "standardOptionId"> {
  const esser = kader.filter(isstMit);
  const steine = kader.length - esser.length;
  const faktor = Math.round(Z.missernteErholung * (e.staerke[teamId] ?? 1) * 100);
  const text = [
    `Die Ernte ist ausgefallen, auf den Märkten wird das Essen knapp. Von Spieltag ${e.von} bis ${e.bis} erholen sich die Spieler schlechter, wenn ihr nicht vorsorgt.`,
  ];
  if (steine > 0) text.push(`${steine === 1 ? "Ein Konstrukt in eurem Kader isst" : `${steine} Konstrukte in eurem Kader essen`} ohnehin nichts, das hilft.`);
  const haerte = haerteSatz(e.staerke[teamId] ?? 1);
  if (haerte) text.push(haerte);
  return {
    titel: "Missernte: das Essen wird knapp",
    text,
    kacheln: [
      { label: "Dauer", wert: `Spieltag ${e.von} bis ${e.bis}` },
      { label: "Esser bei Ankunft", wert: `${esser.length} von ${kader.length}` },
    ],
    optionen: [
      {
        id: "zukaufen",
        label: "Vorräte zukaufen",
        detail: "Ihr kauft auf, solange es noch etwas gibt. Die Küche läuft wie immer.",
        folgen: [
          { art: "kasse", betrag: vorratsKosten(kader), an: "für Vorräte" },
          zeile(e, "zukaufen", `Erholung bleibt normal bis Spieltag ${e.bis}`, "p"),
        ],
      },
      {
        id: "rationieren",
        label: "Gürtel enger schnallen",
        detail: "Die Küche rationiert. Es kostet nichts, aber die Beine merken es.",
        folgen: [zeile(e, "rationieren", `Erholung −${faktor} % bis Spieltag ${e.bis}`, faktor > 0 ? "m" : "n")],
      },
    ],
  };
}

function drokon(e: SchicksalEreignis, teamId: string, kader: Player[]): Omit<EreignisBrief, "standardOptionId"> {
  const daemonen = kader.filter(istDaemon);
  const wache = kader.find((p) => p.id === e.torwache[teamId]) ?? null;
  const text = [
    `Das Höllentor von Drokon steht offen, und man riecht es bis in die Kabinen. Von Spieltag ${e.von} bis ${e.bis} sind Dämonen kaum zu halten.`,
  ];
  if (daemonen.length) text.push(`${namen(daemonen)} ${ist(daemonen, "spürt", "spüren")} den Sog: ${wird(daemonen)} stärker, aber auch schneller müde.`);
  else text.push("In eurem Kader steht kein Dämon. Betroffen seid ihr nur, wenn ihr am Tor helft.");
  if (wache) text.push(`Die Torwächter bitten jeden Klub um einen Kämpfer. Bei euch wäre das ${wache.name}: ${pronomen(wache).Er} fehlt euch die ganze Zeit, aber die Leute rechnen es euch hoch an.`);
  const haerte = daemonen.length ? haerteSatz(e.staerke[teamId] ?? 1) : null;
  if (haerte) text.push(haerte);
  const folgen = (wahl: string): EreignisFolge[] => {
    const probe: SchicksalEreignis = { ...e, wahl: { ...e.wahl, [teamId]: wahl } };
    const muede = Math.round(Z.drokonErschoepfung * (e.staerke[teamId] ?? 1) * (wahl === "zuegeln" ? 0.5 : 1) * 10) / 10;
    return mindestens(e, wahl, [
      ...formZeilen(probe, teamId, kader, wahl),
      ...(daemonen.length ? [zeile(e, wahl, `${namen(daemonen)}: Erschöpfung +${muede.toLocaleString("de-DE")} je Spieltag`, "m")] : []),
    ]);
  };
  const optionen: EreignisOption[] = [];
  if (daemonen.length) {
    optionen.push(
      { id: "zuegeln", label: "Dämonen zügeln", detail: "Kürzere Einheiten, Gitter vor den Fenstern. Weniger Wucht, weniger Verschleiß.", folgen: folgen("zuegeln") },
      { id: "laufen", label: "Von der Leine lassen", detail: "Sie holen sich, was das Tor hergibt, und zahlen mit ihren Beinen.", folgen: folgen("laufen") },
    );
  } else {
    optionen.push(kenntnis(e, "Für euren Kader ändert sich nichts"));
  }
  if (wache) {
    optionen.push({
      id: "abstellen",
      label: `${wache.name} ans Tor schicken`,
      detail: `${pronomen(wache).Er} hält Wache, ${daemonen.length ? "die übrigen Dämonen laufen frei." : "und das Land sieht, dass ihr helft."}`,
      folgen: [
        zeile(e, "abstellen", `${wache.name} fehlt von Spieltag ${e.von} bis ${e.bis}`, "m", `${wache.name} fehlt bis Spieltag ${e.bis}`),
        { art: "fans", prozent: Z.drokonFans, grund: "ihr helft am Tor" },
        ...(daemonen.some((p) => p.id !== wache.id) ? folgen("abstellen") : []),
      ],
    });
  }
  return {
    titel: "Das Tor von Drokon steht offen",
    text,
    kacheln: [
      { label: "Dauer", wert: `Spieltag ${e.von} bis ${e.bis}` },
      { label: "Dämonen bei euch", wert: String(daemonen.length) },
    ],
    optionen,
  };
}

function bergrutsch(e: SchicksalEreignis, teamId: string): Omit<EreignisBrief, "standardOptionId"> {
  const bauten = e.bauten[teamId] ?? [];
  const text = ["Am Grauen Pass ist der halbe Hang abgegangen. Die Fuhrwerke mit Stein und Holz stehen, überall warten Baustellen auf Nachschub."];
  let optionen: EreignisOption[];
  if (!bauten.length) {
    text.push("Ihr baut gerade nichts. Für euch ist das nur eine Nachricht.");
    optionen = [kenntnis(e, "Kein Bau betroffen")];
  } else {
    const tage = bauten[0]!.tage;
    const kosten = Math.round(bauten.reduce((s, b) => s + b.kosten, 0) * 100) / 100;
    text.push(`${bauten.length === 1 ? "Eure Baustelle verzögert sich" : `Eure ${bauten.length} Baustellen verzögern sich`}, wenn ihr nicht einen eigenen Räumtrupp bezahlt.`);
    const haerte = haerteSatz(e.staerke[teamId] ?? 1);
    if (haerte) text.push(haerte);
    optionen = [
      {
        id: "raeumen",
        label: "Räumtrupp bezahlen",
        detail: "Ein eigener Trupp holt die Fuhrwerke über den Höhenweg.",
        folgen: [
          { art: "kasse", betrag: kosten, an: "für den Räumtrupp" },
          zeile(e, "raeumen", "Eure Bauten bleiben im Plan", "p"),
        ],
      },
      {
        id: "warten",
        label: "Abwarten",
        detail: "Es kostet nichts. Die Liga räumt, wann sie eben räumt.",
        folgen: [zeile(e, "warten", `Bauten ${tage} Spieltage später fertig`, "m")],
      },
    ];
  }
  return {
    titel: "Bergrutsch: die Bauwege sind verschüttet",
    text,
    kacheln: [{ label: "Eure Baustellen", wert: String(bauten.length) }],
    optionen,
  };
}

export function schicksalBrief(gameState: GameState, e: SchicksalEreignis, teamId: string): EreignisBrief {
  const kader = kaderVon(gameState, teamId);
  const brief =
    e.art === "finsternis" ? finsternis(e, teamId, kader) : e.art === "missernte" ? missernte(e, teamId, kader) : e.art === "drokon" ? drokon(e, teamId, kader) : bergrutsch(e, teamId);
  return { ...brief, standardOptionId: e.vorsichtig[teamId] ?? brief.optionen[0]!.id };
}
