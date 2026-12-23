/**
 * ALTER, ANZEIGE-KERN (19.12., Konzept /mnt/project-files/alter/konzept.md Abschnitt 9, Scheibe A1).
 *
 * REIN: was Profil und Scouting-Liste ueber den verdeckten Lebenslauf eines Spielers zeigen duerfen. Das Alter selbst ist immer sichtbar
 * (`alterVonSpieler`). Der Verlauf („Fruehbluether“, „Dauerlaeufer“) und das Alterungsrisiko („Abbau erwartet“, „haelt lange“) sind nur WOERTER und
 * erscheinen erst bei voller Aufdeckung (100 %, „Stufe 2“ wie beim Charakter) oder beim eigenen Spieler. Nie eine Zahl aus dem Lebenslauf:
 * Abbaustart, Tempo und Karriereende verlassen diese Funktion nicht (die Woerter sind grob, ein Wort sagt hoechstens „in den naechsten Jahren“).
 *
 * Kein Einfluss auf die Wertung: reine Anzeige, daher kein eigener Stempel (die Anzeige haengt an `alterRegel`: ohne Lebenslauf kein Wort).
 * Client- und serversicher.
 */
import type { PlayerLifecycleRecord } from "@/lib/data/olyDataTypes";
import { CHARAKTER_GESCOUTET_AB } from "@/lib/persoenlichkeit/persoenlichkeit-anzeige";
import { alterVonSpieler, lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import { alterZukunftFuer, wissenHerkunft } from "@/lib/alter/alter-wissen";

export type AlterTon = "gut" | "neutral" | "warn";

export type AlterWort = { wort: string; hover: string; ton: AlterTon };

export type AlterWorte = {
  /** 0 = Wort nicht sichtbar (fremd, nicht voll gescoutet), 2 = voll gescoutet, 3 = eigener Spieler. */
  stufe: 0 | 2 | 3;
  verlauf: AlterWort | null;
  risiko: AlterWort | null;
};

export const KEINE_ALTER_WORTE: AlterWorte = { stufe: 0, verlauf: null, risiko: null };

const VERLAUF_WORT: Record<PlayerLifecycleRecord["verlauf"], AlterWort> = {
  regel: {
    wort: "Klassischer Verlauf",
    hover: "Folgt dem üblichen Weg: wächst bis etwa 23, ist bis etwa 29 in seiner Hochphase und baut danach ab.",
    ton: "neutral",
  },
  fruehbluether: {
    wort: "Frühblüher",
    hover: "Blüht früh auf: erreicht seinen Gipfel früher als andere, baut aber auch früher und schneller ab.",
    ton: "warn",
  },
  fruehabbau: {
    wort: "Früher Abbau",
    hover: "Hat seine beste Zeit früh hinter sich: baut deutlich früher ab als üblich.",
    ton: "warn",
  },
  spaetzuender: {
    wort: "Spätzünder",
    hover: "Kommt spät in Fahrt: wächst länger als andere und baut später ab.",
    ton: "gut",
  },
  dauerlaeufer: {
    wort: "Dauerläufer",
    hover: "Hält ungewöhnlich lange durch: baut spät und langsam ab und spielt länger als die meisten.",
    ton: "gut",
  },
};

const RISIKO_IM_ABBAU: AlterWort = {
  wort: "Im Abbau",
  hover: "Der Körper lässt nach: Kraft, Tempo und Ausdauer sinken zuerst, Kopf und Wille bleiben lange.",
  ton: "warn",
};
const RISIKO_ABBAU_ERWARTET: AlterWort = {
  wort: "Abbau erwartet",
  hover: "Der Abbau dürfte in den nächsten Jahren beginnen. Kraft, Tempo und Ausdauer sinken zuerst.",
  ton: "warn",
};
const RISIKO_WAECHST: AlterWort = {
  wort: "Wächst noch",
  hover: "Ist noch im Wachstum und kann in den nächsten Jahren zulegen.",
  ton: "gut",
};
const RISIKO_HAELT_LANGE: AlterWort = {
  wort: "Hält lange",
  hover: "Ein Abbau ist noch lange nicht zu erwarten.",
  ton: "gut",
};
const RISIKO_STABIL: AlterWort = {
  wort: "Hochphase",
  hover: "Ist in seiner besten Zeit: kein Abbau in den nächsten Jahren zu erwarten.",
  ton: "neutral",
};

/** Letztes Alter, in dem ein Spieler noch als „wachsend“ gilt (Regel bis 23, Spaetzuender bis 26). */
const WACHSTUM_BIS = 23;
const WACHSTUM_BIS_SPAETZUENDER = 26;

function risikoWort(eintrag: Pick<PlayerLifecycleRecord, "verlauf" | "abbauStart">, alter: number): AlterWort {
  const bisAbbau = eintrag.abbauStart - alter;
  if (bisAbbau <= 0) return RISIKO_IM_ABBAU;
  if (bisAbbau <= 2) return RISIKO_ABBAU_ERWARTET;
  if (alter <= (eintrag.verlauf === "spaetzuender" ? WACHSTUM_BIS_SPAETZUENDER : WACHSTUM_BIS)) return RISIKO_WAECHST;
  if (eintrag.verlauf === "dauerlaeufer" || bisAbbau >= 7) return RISIKO_HAELT_LANGE;
  return RISIKO_STABIL;
}

/** Ab dieser Aufdeckung (Prozent) sind die Woerter eines fremden Spielers sichtbar. */
export const ALTER_WORTE_AB = CHARAKTER_GESCOUTET_AB;

/**
 * Die Woerter zu Alter und Lebenslauf. `eintrag === null` (Regel aus, kein Lebenslauf) und fremde, nicht voll gescoutete Spieler geben `KEINE_ALTER_WORTE`.
 */
export function alterWorteFuer(
  eintrag: Pick<PlayerLifecycleRecord, "verlauf" | "abbauStart"> | null,
  alter: number | null,
  eigen: boolean,
  aufdeckungProzent: number | null | undefined,
): AlterWorte {
  if (!eintrag || alter == null) return KEINE_ALTER_WORTE;
  const sichtbar = eigen || (aufdeckungProzent ?? 0) >= ALTER_WORTE_AB;
  if (!sichtbar) return KEINE_ALTER_WORTE;
  return { stufe: eigen ? 3 : 2, verlauf: VERLAUF_WORT[eintrag.verlauf], risiko: risikoWort(eintrag, alter) };
}

/** Hinweis am Alter selbst, je nach Wissen (Hover am Zahlenfeld). */
export function alterHinweis(alter: number, worte: AlterWorte): string {
  if (worte.stufe === 0) return `${alter} Jahre. Wie sich der Spieler entwickelt, verrät erst ein voll gescouteter Blick.`;
  return `${alter} Jahre · ${worte.verlauf?.wort ?? ""} · ${worte.risiko?.wort ?? ""}`;
}

const UNKLAR: AlterWort = {
  wort: "Entwicklung noch unklar",
  hover: "Ob er früh oder spät aufblüht, zeigt sich erst mit den Jahren.",
  ton: "neutral",
};

/** Alter und Woerter eines Spielers aus dem Spielstand (eine Stelle fuer Profil, Scouting-Liste und Markt). */
export function alterAnzeigeFuerSpieler(
  gameState: Parameters<typeof alterZukunftFuer>[0],
  playerId: string,
  eigen: boolean,
  aufdeckungProzent: number | null | undefined,
): { alter: number | null; worte: AlterWorte } {
  const alter = alterVonSpieler(gameState, playerId);
  const eintrag = lebenslaufFuerSpieler(gameState, playerId);
  if (!eigen) return { alter, worte: alterWorteFuer(eintrag, alter, eigen, aufdeckungProzent) };
  // EIGENE SPIELER (Chris, 22.12.): der Verlauf ist nicht sofort bekannt, sondern zeigt sich ueber die Saisons im Kader (`alter-wissen.ts`).
  const zukunft = alterZukunftFuer(gameState, playerId);
  if (!zukunft) return { alter, worte: alterWorteFuer(eintrag, alter, eigen, aufdeckungProzent) };
  const bekannt = zukunft.wissen.stufe !== "unklar";
  // Das Risiko-Wort rechnet mit dem geschaetzten Abbaustart, nicht mit dem wahren.
  const worte = alterWorteFuer({ verlauf: bekannt ? zukunft.verlauf : "regel", abbauStart: zukunft.abbau.mitte }, alter, eigen, aufdeckungProzent);
  const grund = wissenHerkunft(zukunft.wissen);
  const verlauf = !worte.verlauf
    ? null
    : !bekannt
      ? { ...UNKLAR, hover: `${UNKLAR.hover} ${grund}` }
      : zukunft.wissen.stufe === "vermutlich"
        ? { ...worte.verlauf, wort: `vermutlich ${worte.verlauf.wort}`, hover: `${worte.verlauf.hover} ${grund}` }
        : { ...worte.verlauf, hover: `${worte.verlauf.hover} ${grund}` };
  return { alter, worte: { ...worte, verlauf } };
}
