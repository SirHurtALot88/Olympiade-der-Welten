/**
 * NACHFOLGER STATT WIEDERGEBURT (28.12., Teil `nachfolger` der Spur Menschen, Doku `docs/regeln/karriere-ende.md`).
 *
 * Chris 28.12.: „man koennte ja Tyrael II machen oder Tyrael Jr. ... dann hat man die spielerprofile auch getrennt“.
 *
 * KEINE zweite Werterechnung: `gebeWiedergeburten` rechnet das neue Leben wie bisher (die Welt bleibt gleich stark), und
 * dieser Schritt macht daraus einen EIGENEN Spieler mit neuer Kennung. Der Alte verlaesst `players` und wird Akte
 * (`seasonState.ehemalige`); Lebenslauf, Klub-Buch, Beziehungen und Grundwerte bleiben unter seiner Kennung.
 */
import type { EhemaligerSpieler, GameState, KarriereEndeEntscheidung, Player } from "@/lib/data/olyDataTypes";
import { nachfolgerName } from "@/lib/alter/nachfolger-namen";
import { hash } from "@/lib/alter/lebenslauf";
import { gesamtwertAusAttributen } from "@/lib/training/entwicklung-alter";
import { normalizePlayerAttributes } from "@/lib/training/organic-season-progression";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const NACHFOLGER_TEIL = "nachfolger";

export const NACHFOLGER = {
  /** Ab hier zaehlen die Kennungen der Nachfolger, weit ueber dem Katalog, damit neue Figuren nicht kollidieren. */
  nummernAb: 10000,
  /** So viel bleibt von den Beziehungen des Vorgaengers. */
  beziehungsAnteil: 0.25,
} as const;

const runde = (x: number, stellen: number) => Math.round(x * 10 ** stellen) / 10 ** stellen;

/** Akte: was am Alten nur fuers laufende Spiel da war, faellt weg; das Potenzial nie in eine Akte. */
function alsAkte(spieler: Player, voll: boolean): Player {
  const {
    seasonTrainingAccumulator: _a, leistungsErwartung: _b, lastOrganicProgression: _c, attributAbzuege: _d, previousDisciplineRatings: _e,
    lastSeasonDisciplineValues: _f, disciplineDelta: _g, potential: _h, marktwertVerlauf: _i, ...rest
  } = spieler as Player & { potential?: number; previousDisciplineRatings?: unknown; lastSeasonDisciplineValues?: unknown; disciplineDelta?: unknown };
  if (voll) return rest as Player;
  const { attributeSheetRatings: _j, flavorEn: _k, flavorDe: _l, injuryHistory: _m, leiden: _n, leidenFrueher: _o, ...klein } = rest as Player & {
    flavorEn?: string; flavorDe?: string; injuryHistory?: unknown;
  };
  return klein as Player;
}

export function nachfolgerKennung(vorgaengerId: string, nummer: number): string {
  const slug = /^player-\d+-(.+)$/.exec(vorgaengerId)?.[1] ?? vorgaengerId;
  return `player-${nummer}-${slug}`;
}

/** War der Spieler je in einem der Olympiade-Klubs? Dann bleibt seine volle Akte. */
function warBeiUns(gameState: GameState, e: KarriereEndeEntscheidung): boolean {
  return Boolean(e.teamId) || (gameState.transferHistory ?? []).some((t) => t.playerId === e.playerId);
}

/**
 * Aus den gerade gebuchten Wiedergeburten eigene Nachfolger machen. `vorher` = Stand vor `gebeWiedergeburten`,
 * `nachher` = danach (gleiche Kennungen). Ohne den Teil bleibt `nachher`. Idempotent ueber `ehemalige`.
 */
export function machNachfolger<T extends GameState>(
  saveId: string,
  vorher: T,
  nachher: T,
  ids: readonly string[],
  weitereNamen: readonly string[] = [],
): { gameState: T; ids: string[] } {
  if (ids.length === 0 || !menschenTeilAktiv(nachher, NACHFOLGER_TEIL)) return { gameState: nachher, ids: [...ids] };
  const buch = nachher.seasonState.karriereBuch!;
  const ehemalige: Record<string, EhemaligerSpieler> = { ...(vorher.seasonState.ehemalige ?? {}) };
  const offen = ids.filter((id) => !ehemalige[id]);
  if (offen.length === 0) return { gameState: nachher, ids: [] };

  const alt = new Map(vorher.players.map((p) => [p.id, p] as const));
  const neu = new Map(nachher.players.map((p) => [p.id, p] as const));
  const entscheidung = new Map(buch.entscheidungen.map((e) => [e.playerId, e] as const));
  const namen = new Set<string>([...weitereNamen, ...vorher.players.map((p) => p.name), ...Object.values(ehemalige).map((e) => e.spieler.name)].map((n) => n.toLowerCase()));
  let nummer: number = NACHFOLGER.nummernAb;
  for (const id of [...alt.keys(), ...Object.keys(ehemalige)]) {
    const n = Number(/^player-(\d+)-/.exec(id)?.[1] ?? 0);
    if (n > nummer) nummer = n;
  }

  const kennung = new Map<string, string>();
  const nachfolgerJe = new Map<string, Player>();
  for (const altId of offen) {
    const vorgaenger = alt.get(altId);
    const leben = neu.get(altId);
    const e = entscheidung.get(altId);
    if (!vorgaenger || !leben || !e) continue;
    const id = nachfolgerKennung(altId, (nummer += 1));
    const bisher = vorgaenger.nachfolge;
    const stammId = bisher?.stammId ?? altId;
    const stammName = bisher?.stammName ?? vorgaenger.name;
    const generation = (bisher?.generation ?? 1) + 1;
    const variante = bisher?.variante ?? ((hash(`${saveId}:nachfolger-name:${stammId}`) % 2) as 0 | 1);
    const name = nachfolgerName({
      stammName, race: vorgaenger.race, gender: vorgaenger.gender, generation, variante,
      vergeben: (n) => namen.has(n.toLowerCase()),
    });
    namen.add(name.toLowerCase());
    const bild = vorgaenger.portraitUrl ?? getPlayerPortraitBrowserUrl(altId, vorgaenger.portraitUrl, vorgaenger.portraitPath);
    const attribute = normalizePlayerAttributes(vorgaenger);
    kennung.set(altId, id);
    nachfolgerJe.set(altId, {
      ...leben,
      id,
      name,
      portraitUrl: bild,
      // Eigene Geschichte beginnt leer.
      lore: undefined,
      injuryHistory: undefined,
      lifetimeXP: null,
      spentXP: null,
      currentXP: null,
      nachfolge: {
        vorgaengerId: altId, vorgaengerName: vorgaenger.name, stammId, stammName, generation, variante,
        saison: buch.saison + 1, vaterTeamId: e.teamId ?? null,
      },
    } as Player);
    ehemalige[altId] = {
      spieler: alsAkte(vorgaenger, warBeiUns(vorher, e)),
      nachfolgerId: id,
      saison: buch.saison,
      alter: e.alter,
      teamId: e.teamId,
      auslandKlubId: e.auslandKlubId ?? null,
      staerke: attribute ? runde(gesamtwertAusAttributen(attribute), 1) : null,
    };
  }
  if (kennung.size === 0) return { gameState: nachher, ids: [] };
  const neuId = (id: string) => kennung.get(id);

  // Lebenslauf und Potenzial wandern zum Nachfolger; der alte Lebenslauf bleibt unter der alten Kennung.
  const alterLauf = new Map((vorher.playerLifecycle ?? []).map((l) => [l.playerId, l] as const));
  const laeufe = (nachher.playerLifecycle ?? []).flatMap((l) => {
    const id = neuId(l.playerId);
    if (!id) return [l];
    const { fruehere: _f, ...rest } = l;
    return [alterLauf.get(l.playerId) ?? l, { ...rest, playerId: id, leben: 1 }];
  });
  const potenziale = (nachher.playerPotential ?? []).map((r) => (neuId(r.playerId) ? { ...r, playerId: neuId(r.playerId)! } : r));
  const grundwerte = [
    ...(nachher.playerBaselines ?? []),
    ...(nachher.playerBaselines ?? []).flatMap((b) => {
      const id = neuId(b.playerId);
      return id ? [{ ...b, playerId: id, name: nachfolgerJe.get(b.playerId)!.name }] : [];
    }),
  ];

  // Beziehungen: stark abgeschwaecht, ohne gemeinsame Vergangenheit.
  const netz = nachher.seasonState.spielerBeziehungen;
  let beziehungen = netz;
  if (netz) {
    const von: typeof netz.von = { ...netz.von };
    const leise = (x: { laufend: number; narbe: number }) => ({ laufend: runde(x.laufend * NACHFOLGER.beziehungsAnteil, 2), narbe: runde(x.narbe * NACHFOLGER.beziehungsAnteil, 2) });
    for (const [a, ziele] of Object.entries(netz.von)) {
      for (const [b, wert] of Object.entries(ziele)) {
        const na = neuId(a) ?? a;
        const nb = neuId(b) ?? b;
        if (na === a && nb === b) continue;
        von[na] = { ...von[na], [nb]: leise(wert) };
      }
    }
    beziehungen = { ...netz, von };
  }

  const s = nachher.seasonState;
  const klubBuch = vorher.seasonState.klubBuch;
  const altIds = new Set(kennung.keys());
  const offeneListe = <E extends { playerId: string }>(liste: E[] | undefined) => liste?.filter((x) => !altIds.has(x.playerId));
  return {
    ids: [...kennung.values()],
    gameState: {
      ...nachher,
      players: nachher.players.map((p) => nachfolgerJe.get(p.id) ?? p),
      playerLifecycle: laeufe,
      playerPotential: potenziale,
      playerBaselines: grundwerte,
      // Was noch auf den Alten wartet, verfaellt: er ist nicht mehr zu haben.
      merkliste: nachher.merkliste?.filter((m) => !(m.art === "spieler" && altIds.has(m.id))),
      transferListings: offeneListe(nachher.transferListings) ?? [],
      seasonState: {
        ...s,
        ehemalige,
        // Das Klub-Buch des Alten bleibt, der Nachfolger beginnt ohne.
        ...(klubBuch && s.klubBuch ? { klubBuch: { ...s.klubBuch, paare: klubBuch.paare } } : {}),
        ...(beziehungen ? { spielerBeziehungen: beziehungen } : {}),
        ...(s.transferWishlist ? { transferWishlist: offeneListe(s.transferWishlist) } : {}),
        ...(s.transferSellMarkers ? { transferSellMarkers: offeneListe(s.transferSellMarkers) } : {}),
        ...(s.contractNegotiationDrafts ? { contractNegotiationDrafts: offeneListe(s.contractNegotiationDrafts) } : {}),
        ...(s.scoutingWatchlist ? { scoutingWatchlist: offeneListe(s.scoutingWatchlist) } : {}),
        ...(s.auslandsAngebotListe ? { auslandsAngebotListe: offeneListe(s.auslandsAngebotListe) } : {}),
      },
    } as T,
  };
}
