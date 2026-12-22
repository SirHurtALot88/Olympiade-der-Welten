/**
 * CHARAKTER UND WICHTIGKEIT (22.12., docs/regeln/ereignisse.md). Ereignisse, die einen bestimmten Spieler treffen, haben keine festen Zahlen:
 *   - Wichtigkeit: versprochene Kaderrolle, sonst Rang im Kader (`rolleNachRang`). Ein wichtiger Spieler bringt mehr und kostet mehr.
 *   - Haltung: die Wesenszuege sagen je Anlass, ob er so etwas mag oder nicht.
 * Die Zahlen werden beim Zustellen in den Brief geschrieben: Anzeige, Buchung und KI-Wahl lesen dieselben Folgen. Rein, ohne Zufall.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { rolleNachRang, traitsVon } from "@/lib/market/kaderrolle";

export type Wichtigkeit = "ergaenzung" | "stamm" | "star";
export type Haltung = "mag" | "neutral" | "stoert";
/** Was der Spieler tun oder hinnehmen soll. */
export type Anlass = "auftritt" | "entschuldigung" | "ruege" | "vertroesten" | "wechsel" | "rede";

export const WICHTIGKEIT_WORT: Record<Wichtigkeit, string> = { ergaenzung: "Ergänzung", stamm: "Stammspieler", star: "Star" };

export function wichtigkeitVon(gameState: GameState, teamId: string, playerId: string): Wichtigkeit {
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  let rolle = eintrag?.rollenVersprechen?.rolle ?? null;
  if (!rolle) {
    const spielerJeId = new Map(gameState.players.map((p) => [p.id, p]));
    const kader = gameState.rosters.flatMap((r) => {
      const p = r.teamId === teamId ? spielerJeId.get(r.playerId) : undefined;
      return p ? [{ id: p.id, staerke: getPlayerRosterStrength(p, r) }] : [];
    });
    kader.sort((a, b) => b.staerke - a.staerke || a.id.localeCompare(b.id));
    rolle = rolleNachRang(kader.findIndex((k) => k.id === playerId) + 1 || kader.length, kader.length);
  }
  if (rolle === "star" || rolle === "schluessel") return "star";
  return rolle === "stamm" || rolle === "rotation" ? "stamm" : "ergaenzung";
}

type Gruende = Partial<Record<string, string>>;

/** Je Anlass: welcher Wesenszug passt (`mag`) oder stoert (`stoert`), mit dem kurzen Grund, der am Brief steht. Ohne Pronomen. */
export const ANLAESSE: Record<Anlass, { mag: Gruende; stoert: Gruende; neutral: string }> = {
  auftritt: {
    neutral: "gibt dafür den freien Tag her",
    mag: {
      fanfavorite: "liebt den Kontakt zu den Fans",
      eloquent: "redet gern mit Leuten",
      sexy: "lässt sich gern fotografieren",
      egomaniac: "liebt den Rummel um die eigene Person",
      altruistic: "macht gern eine Freude",
      caring: "macht gern eine Freude",
    },
    stoert: {
      timid: "hasst solche Termine",
      lazy: "will den freien Tag",
      mercenary: "nicht ohne Bezahlung",
      diva: "unter der eigenen Würde",
      paranoid: "meidet Menschenmengen",
      obsessive: "will lieber trainieren",
      coldblooded: "kann mit Fans nichts anfangen",
    },
  },
  entschuldigung: {
    neutral: "tut es, aber ungern",
    mag: {
      eloquent: "findet die richtigen Worte",
      fair: "steht zu Fehlern",
      caring: "will niemanden vor den Kopf stoßen",
      altruistic: "will niemanden vor den Kopf stoßen",
      fanfavorite: "will die Fans nicht verlieren",
    },
    stoert: {
      diva: "entschuldigt sich nie",
      egomaniac: "sieht keinen Fehler bei sich",
      renegade: "lässt sich nichts vorschreiben",
      vindictive: "vergisst diese Demütigung nicht",
      timid: "hasst Auftritte vor allen",
    },
  },
  ruege: {
    neutral: "schluckt die Ansage",
    mag: { disciplined: "nimmt klare Ansagen an", diligent: "nimmt klare Ansagen an", fair: "sieht den Fehler ein", cool: "bleibt dabei ruhig" },
    stoert: {
      renegade: "lässt sich nichts sagen",
      diva: "verträgt keine Kritik",
      egomaniac: "verträgt keine Kritik",
      vindictive: "trägt das lange nach",
      feisty: "geht sofort in den Streit",
    },
  },
  vertroesten: {
    neutral: "will spielen, nicht warten",
    mag: { relaxed: "kann gut warten", loyal: "hält zum Klub", disciplined: "ordnet sich ein", flexible: "nimmt es, wie es kommt", cool: "bleibt dabei ruhig" },
    stoert: {
      ambitious: "zu ehrgeizig zum Warten",
      diva: "sieht sich in der ersten Reihe",
      egomaniac: "sieht sich in der ersten Reihe",
      firedup: "brennt darauf zu spielen",
      renegade: "lässt sich nicht hinhalten",
      vindictive: "trägt das lange nach",
    },
  },
  wechsel: {
    neutral: "weiß nicht, was davon zu halten ist",
    mag: { mercenary: "wittert den besseren Vertrag", ambitious: "will dorthin, wo gespielt wird", renegade: "wollte sowieso weg" },
    stoert: { loyal: "will den Klub nicht verlassen", caring: "hängt an der Kabine", timid: "hat Angst vor dem Neuanfang" },
  },
  rede: {
    neutral: "sagt ein paar Worte",
    mag: {
      eloquent: "redet gern vor allen",
      ambitious: "führt gern das Wort",
      egomaniac: "liebt die große Bühne",
      diva: "liebt die große Bühne",
      fanfavorite: "steht gern im Mittelpunkt",
    },
    stoert: { timid: "hasst Reden vor allen", fainthearted: "hat Angst, etwas Falsches zu sagen", paranoid: "fühlt sich dabei beobachtet", lazy: "will einfach nur nach Hause" },
  },
};

/** Haltung aus den Wesenszuegen: mehr passende als stoerende = mag; bei Gleichstand neutral. */
export function haltungVon(player: Pick<Player, "traitsPositive" | "traitsNegative">, anlass: Anlass): { haltung: Haltung; grund: string } {
  const a = ANLAESSE[anlass];
  const zuege = traitsVon(player).sort();
  const pro = zuege.filter((z) => a.mag[z]);
  const contra = zuege.filter((z) => a.stoert[z]);
  if (pro.length > contra.length) return { haltung: "mag", grund: a.mag[pro[0]!]! };
  if (contra.length > pro.length) return { haltung: "stoert", grund: a.stoert[contra[0]!]! };
  return { haltung: "neutral", grund: pro.length ? "ist hin- und hergerissen" : a.neutral };
}

type JeWichtigkeit = Record<Wichtigkeit, number>;
const w = (ergaenzung: number, stamm: number, star: number): JeWichtigkeit => ({ ergaenzung, stamm, star });

/** MORAL je Anlass, Haltung und Wichtigkeit (Tabelle in docs/regeln/ereignisse.md). */
export const MORAL: Record<Anlass, Record<Haltung, JeWichtigkeit>> = {
  auftritt: { mag: w(2, 2, 2), neutral: w(-2, -3, -4), stoert: w(-6, -9, -12) },
  entschuldigung: { mag: w(1, 1, 1), neutral: w(-3, -4, -5), stoert: w(-6, -8, -11) },
  ruege: { mag: w(-2, -2, -3), neutral: w(-4, -5, -6), stoert: w(-7, -9, -11) },
  vertroesten: { mag: w(-1, -2, -3), neutral: w(-3, -5, -7), stoert: w(-6, -9, -12) },
  wechsel: { mag: w(3, 4, 5), neutral: w(1, 0, -2), stoert: w(-4, -6, -9) },
  rede: { mag: w(4, 5, 6), neutral: w(3, 3, 3), stoert: w(-2, -3, -4) },
};

/** NUTZEN und feste Folgen je Wichtigkeit (Fans in Prozent, Vertrauen in Punkten). */
export const NUTZEN = {
  /** Fans je Spieler, der beim Termin erscheint. */
  auftrittFans: w(1, 2, 2.5),
  entschuldigungFans: w(2, 3, 4),
  deckenFans: w(-1, -2, -3),
  deckenMoral: w(4, 5, 6),
  ruegeVertrauen: w(0.05, 0.1, 0.15),
  wechselFans: w(-0.5, -1, -3),
  zusageGebrochen: w(-8, -10, -14),
} as const;

/** Die Moral-Folge eines Spielers fuer diesen Anlass, mit dem Grund zum Anzeigen. */
export function moralFolge(gameState: GameState, teamId: string, spieler: { id: string; name: string; player: Player }, anlass: Anlass) {
  const { haltung, grund } = haltungVon(spieler.player, anlass);
  const punkte = MORAL[anlass][haltung][wichtigkeitVon(gameState, teamId, spieler.id)];
  return { art: "moral" as const, spielerIds: [spieler.id], punkte, wer: spieler.name, grund };
}
