/**
 * ANSPRACHE an einen Spieler (26.12., Spur Menschen M7a; Teil „gespraech“ der Regel `menschenRegel`, docs/regeln/menschen.md).
 * Heisst „Ansprache“, weil `lib/market/spieler-gespraech.ts` schon die Vertragsverhandlung ist.
 *
 * Hoechstens EINE je Spieltag und Klub, drei Toene: Loben, Klartext, Ruhe geben. Wie sie ankommt, sagen die Wesenszuege
 * (`anspracheHaltung`); der falsche Ton schadet. Derselbe Ton an denselben Spieler wirkt beim 2. Mal halb, ab dem 3. Mal ein
 * Viertel (nur die guten Anteile, wie bei den Ereignis-Briefen). Ohne Ansprache aendert sich nichts.
 *
 * WIRKUNG, beides nur auf gespeicherte Werte:
 *   - MORAL sofort auf den Moralwert. Sie verblasst von selbst, weil der Spieltag den gespeicherten Wert nur zu 55 % uebertraegt.
 *   - FORMZIEL am Ende desselben Spieltags: die Form geht um `FORM_LERN_RATE` x Formziel weiter (eigener Posten `g` im Verlauf).
 *
 * EINE Funktion fuer Mensch und KI (`bucheAnsprache`): gleiche Zahl, gleiche Folgen. Rein, ohne Zufall.
 */
import type { AnspracheEintrag, GameState, Player, PlayerMoraleState, TeamGeneralManagerArchetype } from "@/lib/data/olyDataTypes";
import { saat } from "@/lib/ereignisse/helfer";
import { antwortRechtVon } from "@/lib/ereignisse/takt";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { FORM_LERN_RATE } from "@/lib/morale/form-moral-modifikator";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { pflegeFall } from "@/lib/morale/wechsel-pflege";
import { bucheVersprechen, kiVersprechen, pruefeZusageAngebot, type LegtAngebotVor, type VersprechenPlan } from "@/lib/morale/versprechen";
import { kiHaeltWort } from "@/lib/morale/versprechen-kern";
import {
  ANSPRACHE_DANEBEN_MORAL,
  ANSPRACHE_DANEBEN_PROZENT,
  ANSPRACHE_RUHE_UNTER_FORM,
  ANSPRACHE_TOENE,
  ANSPRACHE_WIRKUNG,
  anspracheAbnutzungAktiv,
  anspracheEintraege,
  anspracheHaltung,
  anspracheOffen,
  anspracheStaerke,
  anspracheVon,
  type AnspracheTon,
} from "@/lib/morale/ansprache-kern";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export * from "@/lib/morale/ansprache-kern";

const ANSPRACHE_DANEBEN_SATZ = "Diesmal kam es nicht an.";
const rund = (x: number) => Math.round(x * 10) / 10;
const grenze = (x: number) => Math.min(100, Math.max(0, x));

/** Was diese Ansprache HEUTE braechte, wenn sie ankommt (nach Haltung, Form und Abnutzung). Vor der Wahl nie als Zahl zeigen. */
export function anspracheWirkung(
  gameState: GameState,
  teamId: string,
  player: Player,
  ton: AnspracheTon,
  eintraege = anspracheEintraege(gameState),
  matchdayId = gameState.matchdayState?.matchdayId,
) {
  const { haltung, grund } = anspracheHaltung(player, ton);
  const faktor = anspracheStaerke(gameState, teamId, player.id, ton, eintraege, matchdayId);
  const risiko = anspracheAbnutzungAktiv(gameState, matchdayId) ? ANSPRACHE_DANEBEN_PROZENT[haltung] : 0;
  const roh = ANSPRACHE_WIRKUNG[ton][haltung];
  const form = gameState.playerFormState?.find((z) => z.playerId === player.id)?.form ?? 50;
  const abgenutzt = (wert: number) => (wert > 0 ? rund(wert * faktor) : wert);
  return {
    haltung,
    grund,
    /** Prozent, dass sie danebengeht (der Wurf faellt erst beim Buchen). */
    risiko,
    moral: abgenutzt(roh.moral),
    formziel: ton === "ruhe" && form >= ANSPRACHE_RUHE_UNTER_FORM ? 0 : abgenutzt(roh.formziel),
  };
}

/** Schreibt Moral-Punkte auf den gespeicherten Wert; ohne Zeile wird sie aus derselben Bewertung angelegt wie am Spieltag. */
function bucheAnspracheMoral(gameState: GameState, teamId: string, playerId: string, punkte: number): { gameState: GameState; gebucht: number } {
  const zeilen = gameState.playerMoraleState ?? [];
  let zeile: PlayerMoraleState | undefined = zeilen.find((m) => m.playerId === playerId && m.teamId === teamId);
  if (!zeile) {
    const bewertung = assessPlayerMorale({ gameState, playerId, teamId });
    if (!bewertung) return { gameState, gebucht: 0 };
    zeile = {
      playerId,
      teamId,
      morale: bewertung.morale,
      visibleMood: bewertung.visibleMood,
      lastUpdatedSeasonId: bewertung.lastUpdatedSeasonId,
      inactiveSeasons: 0,
      reasons: bewertung.reasons,
      contractIntent: bewertung.contractIntent,
      ...(bewertung.ereignisPunkte ? { ereignisPunkte: bewertung.ereignisPunkte } : {}),
      ...(bewertung.abschiedPunkte ? { abschiedPunkte: bewertung.abschiedPunkte } : {}),
    };
  }
  const neu = rund(grenze(zeile.morale + punkte));
  const gebuchteZeile = { ...zeile, morale: neu };
  return {
    gameState: { ...gameState, playerMoraleState: [...zeilen.filter((m) => m.playerId !== playerId), gebuchteZeile] },
    gebucht: rund(neu - zeile.morale),
  };
}

/** Die eine Buchung fuer Mensch und KI. Prueft nur „eine je Spieltag und Klub“ und den Kader, nicht die Rechte. */
function bucheAnsprache(
  gameState: GameState,
  input: { teamId: string; playerId: string; ton: AnspracheTon; matchdayId: string; versprechen?: VersprechenPlan; von?: "mensch" | "ki" },
): GameState {
  const { teamId, playerId, ton, matchdayId, versprechen } = input;
  const eintraege = anspracheEintraege(gameState);
  if (eintraege.some((e) => e.teamId === teamId && e.matchdayId === matchdayId)) return gameState;
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player || !gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId)) return gameState;
  const moeglich = anspracheWirkung(gameState, teamId, player, ton, eintraege, matchdayId);
  // Saatfest und ohne den Ton in der Saat: wer den Ton wechselt, wuerfelt nicht neu.
  const daneben = saat(`${gameState.season.id}|${matchdayId}|${teamId}|${playerId}|ansprache-daneben`) % 100 < moeglich.risiko;
  const wirkung = daneben ? { ...moeglich, moral: ANSPRACHE_DANEBEN_MORAL, formziel: 0 } : moeglich;
  const moral = bucheAnspracheMoral(gameState, teamId, playerId, wirkung.moral);
  const eintrag: AnspracheEintrag = {
    seasonId: gameState.seasonState.seasonId,
    matchdayId,
    teamId,
    playerId,
    ton,
    moral: moral.gebucht,
    ...(wirkung.formziel ? { formziel: wirkung.formziel } : {}),
    ...(daneben ? { daneben: true as const } : {}),
    ...(versprechen ? { versprechen: versprechen.art } : {}),
  };
  const stand = { ...moral.gameState, seasonState: { ...moral.gameState.seasonState, ansprachen: [...eintraege, eintrag] } };
  if (!versprechen) return stand;
  const von = input.von ?? "mensch";
  return bucheVersprechen(stand, { teamId, plan: versprechen, von, ...(von === "ki" ? { haelt: kiHaeltWort(stand, teamId, playerId, versprechen.art) } : {}) });
}

export type AnspracheErgebnis =
  | { ok: true; gameState: GameState; eintrag: AnspracheEintrag; grund: string }
  | { ok: false; fehler: string; meldung: string };

const nein = (fehler: string, meldung: string): AnspracheErgebnis => ({ ok: false, fehler, meldung });

/** Ansprache eines Managers fuer den laufenden Spieltag. Die Rechte am Team prueft der Schreibweg (`/api/ansprache`). */
export function gibAnsprache(
  gameState: GameState,
  input: { teamId: string; playerId: string; ton: string; versprechen?: string | null },
): AnspracheErgebnis {
  const matchdayId = gameState.matchdayState.matchdayId;
  if (!menschenTeilAktiv(gameState, "gespraech", matchdayId)) return nein("nicht_in_diesem_spiel", "Ansprachen gibt es in diesem Spiel nicht.");
  const ton = ANSPRACHE_TOENE.find((t) => t === input.ton);
  if (!ton) return nein("ton_unbekannt", "Diesen Ton gibt es nicht.");
  if (!anspracheOffen(gameState, matchdayId)) return nein("kein_spieltag", "Gerade steht kein Spieltag an.");
  if (!gameState.rosters.some((r) => r.teamId === input.teamId && r.playerId === input.playerId)) return nein("nicht_im_kader", "Der Spieler ist nicht in deinem Kader.");
  if (anspracheVon(gameState, input.teamId, matchdayId)) return nein("schon_gesprochen", "An diesem Spieltag gab es schon eine Ansprache.");
  // Erst pruefen, dann buchen: ein unerfuellbares Versprechen bucht auch keine Ansprache.
  const zusage = input.versprechen ? pruefeZusageAngebot(gameState, { teamId: input.teamId, playerId: input.playerId, art: input.versprechen }) : null;
  if (zusage && !zusage.ok) return nein("versprechen_nicht_moeglich", zusage.grund);
  const stand = bucheAnsprache(gameState, { teamId: input.teamId, playerId: input.playerId, ton, matchdayId, ...(zusage ? { versprechen: zusage.plan } : {}) });
  const eintrag = anspracheVon(stand, input.teamId, matchdayId);
  if (!eintrag) return nein("nicht_moeglich", "Das hat nicht geklappt.");
  const player = gameState.players.find((p) => p.id === input.playerId)!;
  return { ok: true, gameState: stand, eintrag, grund: eintrag.daneben ? ANSPRACHE_DANEBEN_SATZ : anspracheHaltung(player, ton).grund };
}

/**
 * Versprechen NACH der Ansprache nachreichen: nur an den Spieler, mit dem an diesem Spieltag gesprochen wurde, und nur eins je
 * Ansprache. Geprueft und gebucht wird wie beim Versprechen mit dem Ton zusammen. Rechte prueft der Schreibweg (`/api/ansprache`).
 */
export function reicheVersprechenNach(gameState: GameState, input: { teamId: string; playerId: string; versprechen: string }): AnspracheErgebnis {
  const matchdayId = gameState.matchdayState.matchdayId;
  if (!anspracheOffen(gameState, matchdayId)) return nein("kein_spieltag", "Gerade steht kein Spieltag an.");
  const gesprochen = anspracheVon(gameState, input.teamId, matchdayId);
  if (!gesprochen || gesprochen.playerId !== input.playerId) return nein("ohne_ansprache", "Ein Versprechen gibt es nur zur Ansprache.");
  if (gesprochen.versprechen) return nein("schon_versprochen", "Zu dieser Ansprache gibt es schon ein Versprechen.");
  const zusage = pruefeZusageAngebot(gameState, { teamId: input.teamId, playerId: input.playerId, art: input.versprechen });
  if (!zusage.ok) return nein("versprechen_nicht_moeglich", zusage.grund);
  const gebucht = bucheVersprechen(gameState, { teamId: input.teamId, plan: zusage.plan, von: "mensch" });
  const eintrag: AnspracheEintrag = { ...gesprochen, versprechen: zusage.plan.art };
  const ansprachen = anspracheEintraege(gebucht).map((e) => (e.teamId === input.teamId && e.matchdayId === matchdayId ? eintrag : e));
  const stand = { ...gebucht, seasonState: { ...gebucht.seasonState, ansprachen } };
  const player = gameState.players.find((p) => p.id === input.playerId)!;
  return { ok: true, gameState: stand, eintrag, grund: eintrag.daneben ? ANSPRACHE_DANEBEN_SATZ : anspracheHaltung(player, eintrag.ton).grund };
}

/** Formziel im Vergleich zur Moral: so schwer wiegt es fuer die KI. */
const KI_FORM_GEWICHT = 0.4;
/** Ab dieser Moral gilt eine Ansprache als nicht dringend (Teil `ansprache-takt`, ungemessen). */
export const KI_ANSPRACHE_DRINGEND = 50;
/** Anteil der Spieltage, an denen ein Sportchef ohne Druck das Gespraech sucht. */
export const KI_ANSPRACHE_ANTEIL: Partial<Record<TeamGeneralManagerArchetype, number>> = {
  culture_keeper: 80,
  talent_builder: 60,
  systems_tinkerer: 50,
  depth_spammer: 45,
  rivalry_hawk: 45,
  star_chaser: 35,
  facility_architect: 25,
  bargain_hunter: 20,
};

function kiSprichtHeute(gameState: GameState, teamId: string, matchdayId: string): boolean {
  const archetyp = getTeamGeneralManager(gameState, teamId)?.profile.archetype;
  return saat(`${gameState.season.id}|${matchdayId}|${teamId}|ansprache`) % 100 < ((archetyp && KI_ANSPRACHE_ANTEIL[archetyp]) || 40);
}

/**
 * Die beste Ansprache eines Klubs: groesster Nutzen, bei Gleichstand der Unzufriedenste. Ohne Nutzen keine. Mit Teil `wechsel-pflege`
 * geht ein Unzufriedener, den der KI-Klub halten will, jedem anderen vor.
 */
function kiWahl(gameState: GameState, teamId: string, eintraege: AnspracheEintrag[], spieler: Map<string, Player>, matchdayId: string) {
  const moral = new Map((gameState.playerMoraleState ?? []).filter((m) => m.teamId === teamId).map((m) => [m.playerId, m.morale]));
  let beste: { playerId: string; ton: AnspracheTon; wert: number; moral: number; sorge: boolean } | null = null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId).sort();
  for (const playerId of kader) {
    const player = spieler.get(playerId);
    const stand = moral.get(playerId);
    if (!player || stand == null) continue;
    const sorge = pflegeFall(gameState, teamId, playerId) === "halten";
    for (const ton of ANSPRACHE_TOENE) {
      const w = anspracheWirkung(gameState, teamId, player, ton, eintraege, matchdayId);
      // Die KI kennt den Wurf nicht: sie rechnet mit der Erwartung.
      const p = w.risiko / 100;
      const wert = (1 - p) * (grenze(stand + w.moral) - stand + KI_FORM_GEWICHT * w.formziel) + p * (grenze(stand + ANSPRACHE_DANEBEN_MORAL) - stand);
      if (wert <= 0) continue;
      const besser = !beste || (sorge !== beste.sorge ? sorge : wert > beste.wert || (wert === beste.wert && stand < beste.moral));
      if (besser) beste = { playerId, ton, wert, moral: stand, sorge };
    }
  }
  return beste;
}

/**
 * KI-Klubs sprechen wie ein Mensch: eine Ansprache je Spieltag. `auchDelegierte` nimmt Menschen mit delegiertem Bereich
 * „Ereignis-Briefe“ dazu (nur fuer den gerade gewerteten Spieltag: die KI fuellt, was der Mensch nicht gesetzt hat).
 */
export function kiAnsprachen(gameState: GameState, input: { matchdayId: string; auchDelegierte: boolean; legtAngebotVor: LegtAngebotVor }): GameState {
  if (!menschenTeilAktiv(gameState, "gespraech", input.matchdayId)) return gameState;
  const spieler = new Map(gameState.players.map((p) => [p.id, p]));
  let stand = gameState;
  for (const team of gameState.teams) {
    const recht = antwortRechtVon(stand, team);
    if (recht === "mensch" || (recht === "delegiert" && !input.auchDelegierte)) continue;
    const eintraege = anspracheEintraege(stand);
    if (eintraege.some((e) => e.teamId === team.teamId && e.matchdayId === input.matchdayId)) continue;
    const wahl = kiWahl(stand, team.teamId, eintraege, spieler, input.matchdayId);
    if (!wahl) continue;
    // 29.12. (`ansprache-takt`): ohne Druck spricht ein KI-Klub nur so oft, wie es zu seinem Sportchef passt.
    if (recht === "ki" && !wahl.sorge && wahl.moral >= KI_ANSPRACHE_DRINGEND && menschenTeilAktiv(stand, "ansprache-takt", input.matchdayId) && !kiSprichtHeute(stand, team.teamId, input.matchdayId)) continue;
    // Versprechen (M8) geben nur KI-Klubs, nie die KI im Namen eines Menschen.
    const spieltag = (stand.season.matchdayIds?.indexOf(input.matchdayId) ?? -1) + 1;
    const versprechen = recht === "ki" && spieltag > 0 ? kiVersprechen(stand, { teamId: team.teamId, playerId: wahl.playerId, moral: wahl.moral, spieltag, legtAngebotVor: input.legtAngebotVor }) : null;
    stand = bucheAnsprache(stand, { teamId: team.teamId, playerId: wahl.playerId, ton: wahl.ton, matchdayId: input.matchdayId, von: "ki", ...(versprechen ? { versprechen } : {}) });
  }
  return stand;
}

/** Formziel der Ansprachen dieses Spieltags auf die eben fortgeschriebene Form (einmal je Spieltag, ueber `menschenGebucht`). */
function wendeFormzielAn(gameState: GameState, matchdayId: string): GameState {
  const ziele = new Map(
    anspracheEintraege(gameState)
      .filter((e) => e.matchdayId === matchdayId && e.formziel)
      .map((e) => [`${e.teamId}|${e.playerId}`, e.formziel!]),
  );
  if (!ziele.size || !gameState.playerFormState) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  return {
    ...gameState,
    playerFormState: gameState.playerFormState.map((zeile) => {
      const ziel = ziele.get(`${zeile.teamId}|${zeile.playerId}`);
      const letzter = zeile.verlauf?.[zeile.verlauf.length - 1];
      if (!ziel || zeile.lastSeasonId !== seasonId || zeile.lastMatchdayId !== matchdayId || letzter?.m !== matchdayId) return zeile;
      const form = rund(grenze(zeile.form + FORM_LERN_RATE * ziel));
      const g = rund(form - zeile.form);
      return g ? { ...zeile, form, verlauf: [...zeile.verlauf!.slice(0, -1), { ...letzter, f: form, g }] } : zeile;
    }),
  };
}

/**
 * Nach dem Spieltag (Schritt „gespraech“): 1. KI fuellt den gewerteten Spieltag auf (delegierte Menschen und der erste
 * Spieltag), 2. Formziel wirkt, 3. KI-Klubs sprechen schon fuer den naechsten Spieltag.
 */
export function anspracheNachSpieltag(gameState: GameState, input: { matchdayId: string; naechsterMatchdayId: string | null; legtAngebotVor: LegtAngebotVor }): GameState {
  if (!menschenTeilAktiv(gameState, "gespraech", input.matchdayId)) return gameState;
  let stand = kiAnsprachen(gameState, { matchdayId: input.matchdayId, auchDelegierte: true, legtAngebotVor: input.legtAngebotVor });
  stand = wendeFormzielAn(stand, input.matchdayId);
  if (input.naechsterMatchdayId) stand = kiAnsprachen(stand, { matchdayId: input.naechsterMatchdayId, auchDelegierte: false, legtAngebotVor: input.legtAngebotVor });
  return stand;
}
