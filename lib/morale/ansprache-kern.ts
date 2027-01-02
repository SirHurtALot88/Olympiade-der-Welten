/**
 * ANSPRACHE, Teil fuer Anzeige UND Buchung (26.12.): Toene, Haltung, Hinweis vor der Wahl und ob noch gesprochen werden kann.
 * Getrennt von `ansprache.ts`, weil die Profilseite im Browser laeuft: die Buchung dort zieht ueber die KI-Klubs Server-Code.
 */
import type { AnspracheEintrag, GameState, Player } from "@/lib/data/olyDataTypes";
import { traitsVon } from "@/lib/market/kaderrolle";
import { FORM_LERN_RATE } from "@/lib/morale/form-moral-modifikator";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { pronomen } from "@/lib/text/pronomen";

export type AnspracheTon = AnspracheEintrag["ton"];
export type AnspracheHaltung = "mag" | "neutral" | "stoert";

export const ANSPRACHE_TOENE: readonly AnspracheTon[] = ["loben", "klartext", "ruhe"];
export const ANSPRACHE_TON_WORT: Record<AnspracheTon, string> = { loben: "Loben", klartext: "Klartext", ruhe: "Ruhe geben" };

type Zuege = Partial<Record<string, string>>;

/** Je Ton: welcher Wesenszug passt (`mag`) oder stoert (`stoert`), mit dem kurzen Grund; „{ihn}“ wird durch das Pronomen ersetzt. */
export const ANSPRACHE_ZUEGE: Record<AnspracheTon, { mag: Zuege; stoert: Zuege; neutral: string; gemischt: string }> = {
  loben: {
    neutral: "freut sich kurz",
    gemischt: "freut sich, traut dem Lob aber nicht ganz",
    mag: {
      fainthearted: "braucht genau diese Bestätigung",
      diva: "hört Lob immer gern",
      egomaniac: "kann davon nie genug bekommen",
      sexy: "lässt sich gern bewundern",
      fanfavorite: "blüht bei Applaus auf",
      motivated: "nimmt den Schwung mit",
      caring: "freut sich ehrlich darüber",
    },
    stoert: {
      paranoid: "wittert eine Absicht dahinter",
      devious: "hält das für Schmeichelei",
      coldblooded: "kann mit Lob nichts anfangen",
      obsessive: "findet die eigene Leistung nicht gut genug",
      lazy: "lehnt sich danach zurück",
      mercenary: "will keine Worte, sondern Geld",
    },
  },
  klartext: {
    neutral: "schluckt die Ansage, aber es wurmt {ihn}",
    gemischt: "hört zu, aber ein Teil von {ihm} sperrt sich",
    mag: {
      disciplined: "nimmt klare Ansagen an",
      diligent: "will wissen, was fehlt",
      fair: "sieht den Punkt ein",
      ambitious: "will hören, wo es hakt",
      fearless: "hält direkte Worte gut aus",
      cool: "bleibt dabei ruhig",
      resourceful: "macht aus jedem Hinweis etwas",
      eloquent: "redet gern offen darüber",
    },
    stoert: {
      diva: "verträgt keine Kritik",
      egomaniac: "verträgt keine Kritik",
      timid: "zieht sich danach zurück",
      fainthearted: "nimmt es sich viel zu sehr zu Herzen",
      renegade: "lässt sich nichts sagen",
      vindictive: "trägt das lange nach",
      feisty: "geht sofort in den Streit",
    },
  },
  ruhe: {
    neutral: "nimmt die Pause hin",
    gemischt: "will Ruhe und will doch spielen",
    mag: {
      relaxed: "kann gut abschalten",
      timid: "ist froh, in Ruhe gelassen zu werden",
      paranoid: "ist froh, nicht beobachtet zu werden",
      loyal: "spürt, dass der Klub Geduld hat",
      flexible: "nimmt es, wie es kommt",
      lazy: "sagt da nicht nein",
      coldblooded: "macht das lieber mit sich selbst aus",
    },
    stoert: {
      ambitious: "fühlt sich abgeschoben",
      firedup: "will jetzt nicht bremsen",
      obsessive: "will weiter arbeiten",
      diva: "fühlt sich übergangen",
      egomaniac: "fühlt sich nicht beachtet",
      gambler: "braucht Betrieb, keine Ruhe",
      healthy: "fühlt sich kein bisschen müde",
    },
  },
};

/** Moral in Punkten (Skala 0..100) und Formziel (Skala 0..100) je Ton und Haltung. Vorschlaege, ungemessen. */
export const ANSPRACHE_WIRKUNG: Record<AnspracheTon, Record<AnspracheHaltung, { moral: number; formziel: number }>> = {
  loben: { mag: { moral: 6, formziel: 5 }, neutral: { moral: 3, formziel: 2 }, stoert: { moral: -4, formziel: -3 } },
  klartext: { mag: { moral: 1, formziel: 15 }, neutral: { moral: -2, formziel: 8 }, stoert: { moral: -6, formziel: -10 } },
  ruhe: { mag: { moral: 3, formziel: 15 }, neutral: { moral: 1, formziel: 8 }, stoert: { moral: -3, formziel: -5 } },
};

/** „Ruhe geben“ hebt nur ein Tief: ab dieser Form bewegt es die Form nicht mehr. */
export const ANSPRACHE_RUHE_UNTER_FORM = 50;

const rund = (x: number) => Math.round(x * 10) / 10;

/** Haltung aus den Wesenszuegen: mehr passende als stoerende = mag; bei Gleichstand neutral. */
export function anspracheHaltung(
  player: Pick<Player, "traitsPositive" | "traitsNegative"> & { gender?: string | null },
  ton: AnspracheTon,
): { haltung: AnspracheHaltung; grund: string } {
  const a = ANSPRACHE_ZUEGE[ton];
  const zuege = traitsVon(player).sort();
  const pro = zuege.filter((z) => a.mag[z]);
  const contra = zuege.filter((z) => a.stoert[z]);
  if (pro.length > contra.length) return { haltung: "mag", grund: a.mag[pro[0]!]! };
  if (contra.length > pro.length) return { haltung: "stoert", grund: a.stoert[contra[0]!]! };
  const pr = pronomen(player);
  return { haltung: "neutral", grund: (pro.length ? a.gemischt : a.neutral).replace("{ihn}", pr.ihn).replace("{ihm}", pr.ihm) };
}

/** Die Ansprachen der laufenden Saison (nur sie werden aufgehoben). */
export function anspracheEintraege(gameState: GameState): AnspracheEintrag[] {
  const seasonId = gameState.seasonState.seasonId;
  return (gameState.seasonState.ansprachen ?? []).filter((e) => e.seasonId === seasonId);
}

export function anspracheVon(gameState: GameState, teamId: string, matchdayId = gameState.matchdayState.matchdayId): AnspracheEintrag | null {
  return anspracheEintraege(gameState).find((e) => e.teamId === teamId && e.matchdayId === matchdayId) ?? null;
}

/** GEWOEHNUNG: derselbe Ton an denselben Spieler in dieser Saison. */
export function anspracheGewoehnung(eintraege: readonly AnspracheEintrag[], teamId: string, playerId: string, ton: AnspracheTon): number {
  const vorher = eintraege.filter((e) => e.teamId === teamId && e.playerId === playerId && e.ton === ton).length;
  return vorher === 0 ? 1 : vorher === 1 ? 0.5 : 0.25;
}

/**
 * ABNUTZUNG UND FEHLSCHLAG (02.01., Teil `ansprache-abnutzung`, nur neue Spiele). Chris: Ansprachen boosten zu leicht.
 * Zahlen sind Vorschlaege, ungemessen: je Spieler halbiert jede weitere Ansprache der Saison (egal welcher Ton), im ganzen Klub
 * wirkt jede 5 % schwaecher als die davor. Auch der passende Ton geht in 15 von 100 Faellen daneben, ein neutraler in 35.
 */
export const ANSPRACHE_JE_SPIELER = 0.5;
export const ANSPRACHE_JE_KLUB = 0.95;
export const ANSPRACHE_DANEBEN_PROZENT: Record<AnspracheHaltung, number> = { mag: 15, neutral: 35, stoert: 0 };
export const ANSPRACHE_DANEBEN_MORAL = -3;

export function anspracheAbnutzungAktiv(gameState: GameState, matchdayId = gameState.matchdayState?.matchdayId): boolean {
  return menschenTeilAktiv(gameState, "ansprache-abnutzung", matchdayId);
}

/** Anteil der guten Wirkung, der heute noch ankommt (1 = voll). Ohne den Teil gilt die alte Gewoehnung je Ton. */
export function anspracheStaerke(
  gameState: GameState,
  teamId: string,
  playerId: string,
  ton: AnspracheTon,
  eintraege = anspracheEintraege(gameState),
  matchdayId = gameState.matchdayState?.matchdayId,
): number {
  if (!anspracheAbnutzungAktiv(gameState, matchdayId)) return anspracheGewoehnung(eintraege, teamId, playerId, ton);
  const klub = eintraege.filter((e) => e.teamId === teamId);
  const spieler = klub.filter((e) => e.playerId === playerId).length;
  return ANSPRACHE_JE_SPIELER ** spieler * ANSPRACHE_JE_KLUB ** klub.length;
}

/**
 * Der Hinweis VOR der Wahl (Karte im Profil): nur Charakter, nie eine Zahl. Er nennt zusaetzlich, wenn dieser Ton heute
 * weniger taugt: „Ruhe geben“ hebt ab Form 50 nichts mehr, und derselbe Ton nutzt sich ab (nur die guten Anteile).
 * Wer sich daran stoert, liest weiter den Grund dafuer.
 */
export function anspracheHinweis(gameState: GameState, teamId: string, player: Player, ton: AnspracheTon): string {
  const { haltung, grund } = anspracheHaltung(player, ton);
  if (haltung === "stoert") return grund;
  const pr = pronomen(player);
  const form = gameState.playerFormState?.find((z) => z.playerId === player.id)?.form ?? 50;
  if (ton === "ruhe" && form >= ANSPRACHE_RUHE_UNTER_FORM) return `ist gut in Form, Ruhe bringt ${pr.ihm} wenig`;
  const schonGehoert = anspracheAbnutzungAktiv(gameState)
    ? anspracheEintraege(gameState).some((e) => e.teamId === teamId && e.playerId === player.id)
    : anspracheGewoehnung(anspracheEintraege(gameState), teamId, player.id, ton) < 1;
  if (schonGehoert) return `kennt ${pr.er} schon, wirkt schwächer`;
  return grund;
}

/** Form-Punkte, die diese Ansprache nach dem Spieltag zusaetzlich bringt (dieselbe Rechnung wie `wendeFormzielAn`, ohne Grenze 0/100). */
export function anspracheFormNachSpieltag(eintrag: Pick<AnspracheEintrag, "formziel">): number {
  return rund(FORM_LERN_RATE * (eintrag.formziel ?? 0));
}

/** Kann an diesem Spieltag noch gesprochen werden (Regel an, Spieltag der Saison, noch nicht gewertet)? */
export function anspracheOffen(gameState: GameState, matchdayId = gameState.matchdayState?.matchdayId): boolean {
  if (!matchdayId || !menschenTeilAktiv(gameState, "gespraech", matchdayId)) return false;
  const gewertet = gameState.seasonState.menschenGebucht?.includes(`${gameState.seasonState.seasonId}:${matchdayId}`);
  return Boolean(gameState.season.matchdayIds?.includes(matchdayId)) && !gewertet;
}
