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
import type { AnspracheEintrag, GameState, Player, PlayerMoraleState } from "@/lib/data/olyDataTypes";
import { antwortRechtVon } from "@/lib/ereignisse/takt";
import { traitsVon } from "@/lib/market/kaderrolle";
import { FORM_LERN_RATE } from "@/lib/morale/form-moral-modifikator";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { pflegeFall } from "@/lib/morale/wechsel-pflege";
import { bucheVersprechen, kiVersprechen, pruefeZusageAngebot, type LegtAngebotVor, type VersprechenPlan } from "@/lib/morale/versprechen";
import { kiHaeltWort } from "@/lib/morale/versprechen-kern";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export type AnspracheTon = AnspracheEintrag["ton"];
export type AnspracheHaltung = "mag" | "neutral" | "stoert";

export const ANSPRACHE_TOENE: readonly AnspracheTon[] = ["loben", "klartext", "ruhe"];
export const ANSPRACHE_TON_WORT: Record<AnspracheTon, string> = { loben: "Loben", klartext: "Klartext", ruhe: "Ruhe geben" };

type Zuege = Partial<Record<string, string>>;

/** Je Ton: welcher Wesenszug passt (`mag`) oder stoert (`stoert`), mit dem kurzen Grund ohne Pronomen. */
export const ANSPRACHE_ZUEGE: Record<AnspracheTon, { mag: Zuege; stoert: Zuege; neutral: string }> = {
  loben: {
    neutral: "freut sich kurz",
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
    neutral: "schluckt die Ansage",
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
const grenze = (x: number) => Math.min(100, Math.max(0, x));

/** Haltung aus den Wesenszuegen: mehr passende als stoerende = mag; bei Gleichstand neutral. */
export function anspracheHaltung(player: Pick<Player, "traitsPositive" | "traitsNegative">, ton: AnspracheTon): { haltung: AnspracheHaltung; grund: string } {
  const a = ANSPRACHE_ZUEGE[ton];
  const zuege = traitsVon(player).sort();
  const pro = zuege.filter((z) => a.mag[z]);
  const contra = zuege.filter((z) => a.stoert[z]);
  if (pro.length > contra.length) return { haltung: "mag", grund: a.mag[pro[0]!]! };
  if (contra.length > pro.length) return { haltung: "stoert", grund: a.stoert[contra[0]!]! };
  return { haltung: "neutral", grund: pro.length ? "ist hin- und hergerissen" : a.neutral };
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

/** Was diese Ansprache HEUTE braechte (nach Haltung, Form und Gewoehnung). Vor der Wahl nie als Zahl zeigen. */
export function anspracheWirkung(gameState: GameState, teamId: string, player: Player, ton: AnspracheTon, eintraege = anspracheEintraege(gameState)) {
  const { haltung, grund } = anspracheHaltung(player, ton);
  const faktor = anspracheGewoehnung(eintraege, teamId, player.id, ton);
  const roh = ANSPRACHE_WIRKUNG[ton][haltung];
  const form = gameState.playerFormState?.find((z) => z.playerId === player.id)?.form ?? 50;
  const abgenutzt = (wert: number) => (wert > 0 ? rund(wert * faktor) : wert);
  return {
    haltung,
    grund,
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
  const wirkung = anspracheWirkung(gameState, teamId, player, ton, eintraege);
  const moral = bucheAnspracheMoral(gameState, teamId, playerId, wirkung.moral);
  const eintrag: AnspracheEintrag = {
    seasonId: gameState.seasonState.seasonId,
    matchdayId,
    teamId,
    playerId,
    ton,
    moral: moral.gebucht,
    ...(wirkung.formziel ? { formziel: wirkung.formziel } : {}),
    ...(versprechen ? { versprechen: versprechen.art } : {}),
  };
  const stand = { ...moral.gameState, seasonState: { ...moral.gameState.seasonState, ansprachen: [...eintraege, eintrag] } };
  if (!versprechen) return stand;
  const von = input.von ?? "mensch";
  return bucheVersprechen(stand, { teamId, plan: versprechen, von, ...(von === "ki" ? { haelt: kiHaeltWort(stand, teamId, playerId) } : {}) });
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
  const gewertet = gameState.seasonState.menschenGebucht?.includes(`${gameState.seasonState.seasonId}:${matchdayId}`);
  if (!gameState.season.matchdayIds?.includes(matchdayId) || gewertet) return nein("kein_spieltag", "Gerade steht kein Spieltag an.");
  if (!gameState.rosters.some((r) => r.teamId === input.teamId && r.playerId === input.playerId)) return nein("nicht_im_kader", "Der Spieler ist nicht in deinem Kader.");
  if (anspracheVon(gameState, input.teamId, matchdayId)) return nein("schon_gesprochen", "An diesem Spieltag gab es schon eine Ansprache.");
  // Erst pruefen, dann buchen: ein unerfuellbares Versprechen bucht auch keine Ansprache.
  const zusage = input.versprechen ? pruefeZusageAngebot(gameState, { teamId: input.teamId, playerId: input.playerId, art: input.versprechen }) : null;
  if (zusage && !zusage.ok) return nein("versprechen_nicht_moeglich", zusage.grund);
  const stand = bucheAnsprache(gameState, { teamId: input.teamId, playerId: input.playerId, ton, matchdayId, ...(zusage ? { versprechen: zusage.plan } : {}) });
  const eintrag = anspracheVon(stand, input.teamId, matchdayId);
  if (!eintrag) return nein("nicht_moeglich", "Das hat nicht geklappt.");
  const player = gameState.players.find((p) => p.id === input.playerId)!;
  return { ok: true, gameState: stand, eintrag, grund: anspracheHaltung(player, ton).grund };
}

/** Formziel im Vergleich zur Moral: so schwer wiegt es fuer die KI. */
const KI_FORM_GEWICHT = 0.4;

/**
 * Die beste Ansprache eines Klubs: groesster Nutzen, bei Gleichstand der Unzufriedenste. Ohne Nutzen keine. Mit Teil `wechsel-pflege`
 * geht ein Unzufriedener, den der KI-Klub halten will, jedem anderen vor.
 */
function kiWahl(gameState: GameState, teamId: string, eintraege: AnspracheEintrag[], spieler: Map<string, Player>) {
  const moral = new Map((gameState.playerMoraleState ?? []).filter((m) => m.teamId === teamId).map((m) => [m.playerId, m.morale]));
  let beste: { playerId: string; ton: AnspracheTon; wert: number; moral: number; sorge: boolean } | null = null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId).sort();
  for (const playerId of kader) {
    const player = spieler.get(playerId);
    const stand = moral.get(playerId);
    if (!player || stand == null) continue;
    const sorge = pflegeFall(gameState, teamId, playerId) === "halten";
    for (const ton of ANSPRACHE_TOENE) {
      const w = anspracheWirkung(gameState, teamId, player, ton, eintraege);
      const wert = grenze(stand + w.moral) - stand + KI_FORM_GEWICHT * w.formziel;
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
    const wahl = kiWahl(stand, team.teamId, eintraege, spieler);
    if (!wahl) continue;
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
