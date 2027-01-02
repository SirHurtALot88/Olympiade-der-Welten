/**
 * Freigeschaltete Figuren in ein NEUES Spiel (Werkstatt Schritt 5). Einzige Aufrufstelle: `buildNewGameStateFromBaseline`.
 * Die Figur steht danach vollständig im Spielstand (Spieler, Grundwerte, Alter, Talent, Beziehungen); laufende Spiele lesen
 * die Ablage nie (`docs/regeln/spieler-ausgaben.md`). NUR SERVER.
 */
import type { LorePaar, LoreStufe } from "@/lib/beziehungen/lore-beziehungen";
import { verteileWelt, type Festgehalten } from "@/lib/alter/attribut-verteilung";
import { hatKampfartEintrag } from "@/lib/kampf/kampfart-eintrag";
import { leiteKampfartAb, type KampfartOptik } from "@/lib/kampf/kampfart-ableiten";
import { attachPlayerPortraitPath } from "@/lib/data/playerPortraitMap";
import { enrichPlayerDerivedStats } from "@/lib/data/playerStatsAdapter";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getTransfermarktTierFromPoints } from "@/lib/market/transfermarkt-sheet-stats";
import { applyLeagueDisciplineRatingsToPlayer } from "@/lib/player-formulas/discipline-rating-engine";
import { createPlayerBaselinesForPlayers } from "@/lib/players/player-baseline-service";
import { SPIELER_AUSGABE_AKTUELL } from "@/lib/players/spieler-ausgabe";
import { buildPlayerPotentialRecordsForSave } from "@/lib/progression/player-potential-service";
import { ergaenzeWerkstattBeziehungen } from "@/lib/resolve/lore-beziehungen-regel";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import { aktiveFreigaben, leseFreigaben, type Freigabe, type FreigabeAblage } from "@/lib/werkstatt/freigabe-ablage";
import { spielerMitAenderungen } from "@/lib/werkstatt/bestand-anwenden";
import { mitGemeinsamemRang, startRangAn } from "@/lib/werkstatt/start-rang";
import { ladeAlles, werkstattKampfarten, werkstattOptik } from "@/lib/werkstatt/eigene";
import { klasseAusWerten } from "@/lib/werkstatt/klasse";
import { mitRamonaPersoenlichkeit } from "@/lib/werkstatt/ramona-bestand";
import { werkstattWirtschaft } from "@/lib/werkstatt/rechnung";
import { WERKSTATT_ATTRIBUTE, type WerkstattPotenzial } from "@/lib/werkstatt/typen";

const BEZIEHUNG_QUELLE = "werkstatt";
/** Wo zwischen heutigem Können und fünf Sternen das Talent liegt (0 bis 1; sonst gewürfelt). */
/**
 * Marktwert und Gehalt rechnen je Figur einmal über die ganze Spielerliste (rund ein Viertel einer Sekunde). Bei 235 Freischaltungen stand der
 * Server bei JEDER Vorschau eines neuen Spiels über eine Minute (01.01.). Das Ergebnis hängt nur an den Werten, deshalb je Prozess gemerkt;
 * auf `globalThis`, weil `server.ts` (wärmt beim Start vor) und die gebauten Routen getrennte Modul-Kopien laden.
 */
type Wirtschaft = Pick<ReturnType<typeof werkstattWirtschaft>, "eignung" | "marktwert" | "gehalt">;
const merker = globalThis as typeof globalThis & { olyFigurWirtschaft?: Map<string, Wirtschaft> };
function wirtschaftFuer(werte: Freigabe["werte"]): Wirtschaft {
  const cache = (merker.olyFigurWirtschaft ??= new Map());
  const schluessel = JSON.stringify(werte);
  let treffer = cache.get(schluessel);
  if (!treffer) {
    const { eignung, marktwert, gehalt } = werkstattWirtschaft(werte);
    cache.set(schluessel, (treffer = { eignung, marktwert, gehalt }));
  }
  return { ...treffer, eignung: { ...treffer.eignung } };
}

const TALENT_ANTEIL: Record<WerkstattPotenzial, number> = { niedrig: 0.1, mittel: 0.45, hoch: 0.8, "sehr hoch": 0.97 };
const runde = (x: number) => Number(x.toFixed(2));
/** Der Teil der Figur, den das Spiel als Spieler kennt; Zahlen aus denselben Formeln wie in der Werkstatt. */
export function figurAlsSpieler(f: Freigabe, optik?: KampfartOptik, vorgabe?: Player["kampfart"]): Player {
  const w = f.werte;
  const { eignung, marktwert, gehalt } = wirtschaftFuer(w);
  const werte = Object.values(eignung);
  const rating = runde(werte.reduce((s, x) => s + x, 0) / werte.length);
  const beste = [...werte].sort((a, b) => b - a).slice(0, 3);
  const attribute = Object.fromEntries(WERKSTATT_ATTRIBUTE.map((a) => [a, w.attributes[a]])) as Record<(typeof WERKSTATT_ATTRIBUTE)[number], number>;
  const roh: Player = {
    id: f.playerId,
    name: f.name,
    rating,
    marketValue: marktwert,
    salaryDemand: gehalt,
    displayMarketValue: marktwert,
    displaySalary: gehalt,
    className: klasseAusWerten(w),
    race: w.race,
    alignment: w.alignment,
    gender: w.gender,
    subclasses: [...w.subclasses],
    traitsPositive: [...w.traitsPositive],
    traitsNegative: [...w.traitsNegative],
    ...(Object.keys(w.persoenlichkeit).length ? { persoenlichkeit: { ...w.persoenlichkeit } } : {}),
    coreStats: { pow: 0, spe: 0, men: 0, soc: 0 },
    attributeSheetStats: { height: w.height, heightIsEstimate: false, ...attribute },
    attributeSheetRatings: Object.fromEntries(WERKSTATT_ATTRIBUTE.map((a) => [`${a}Rating`, getTransfermarktTierFromPoints(attribute[a])])),
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: w.kurztext,
    fatigue: 0,
    form: 0,
    potential: runde(Math.max(rating, beste.reduce((s, x) => s + x, 0) / beste.length) + 4),
    cost: 0,
    upkeepBase: 0,
    portraitPath: f.bildUrl,
    portraitUrl: f.bildUrl,
    referenceClass: null,
    imageSource: null,
    bracketLabel: null,
  };
  // Kampfart (30.12.): steht die Figur nicht in kampfrollen.json, trägt sie sie selbst, aus Bildbeschreibung und Unterklassen.
  if (!hatKampfartEintrag(f.name)) roh.kampfart = vorgabe ?? leiteKampfartAb(w.subclasses, optik);
  return enrichPlayerDerivedStats(attachPlayerPortraitPath(applyLeagueDisciplineRatingsToPlayer(roh, new Map([[roh.id, eignung]]))));
}

/** `OLY_ATTRIBUT_VERTEILUNG=alt`: neue Spiele starten mit den Werten der Spielerliste (nur beim Anlegen gelesen). */
export const attributVerteilungAn = () => !["alt", "aus", "0", "false"].includes((process.env["OLY_ATTRIBUT_VERTEILUNG"] ?? "").trim().toLowerCase());

/** Was Chris selbst verstellt hat: gegen den Vorschlag bzw. die Spielerliste geänderte Werte. */
function festgehalten(players: readonly Player[], ablage: FreigabeAblage): Festgehalten {
  const fest = new Map<string, { attribute: Set<string>; persoenlichkeit: Set<string> }>();
  const zu = (id: string) => fest.get(id) ?? fest.set(id, { attribute: new Set(), persoenlichkeit: new Set() }).get(id)!;
  const liste = new Map(players.map((p) => [p.id, p]));
  for (const [id, b] of Object.entries(ablage.bestand ?? {})) {
    const alt = liste.get(id)?.attributeSheetStats as unknown as Record<string, number> | undefined;
    for (const [k, w] of Object.entries(b.aenderungen.attributes ?? {})) if (alt && alt[k] !== w) zu(id).attribute.add(k);
    for (const k of Object.keys(b.aenderungen.persoenlichkeit ?? {})) zu(id).persoenlichkeit.add(k);
  }
  const eintraege = new Map(ladeAlles().eintraege.map((e) => [e.id, e]));
  for (const f of aktiveFreigaben(ablage)) {
    const vorschlag = eintraege.get(f.werkstattId)?.vorschlag;
    if (!vorschlag) continue;
    for (const k of WERKSTATT_ATTRIBUTE) if (vorschlag.attributes[k] !== f.werte.attributes[k]) zu(f.playerId).attribute.add(k);
    for (const [k, w] of Object.entries(f.werte.persoenlichkeit)) if ((vorschlag.persoenlichkeit as Record<string, number>)[k] !== w) zu(f.playerId).persoenlichkeit.add(k);
  }
  return fest;
}

/**
 * Die Welt eines neuen Spiels, gleichmäßig verteilt: gemessen an Spielerliste UND freigeschalteten Figuren, damit die Grundwerte (Speicher-Weg,
 * nur die Spielerliste) und der Spielstand dieselben Zahlen bekommen.
 */
function neueWelt(players: Player[], ablage: FreigabeAblage): { liste: Player[]; figuren: Player[] } {
  const geaendert = players.map((p) => {
    const mit = mitRamonaPersoenlichkeit(p);
    const b = ablage.bestand?.[p.id];
    return b ? spielerMitAenderungen(mit, b.aenderungen) : mit;
  });
  const vorhanden = new Set(players.flatMap((p) => [p.id, p.name]));
  const optik = werkstattOptik();
  const kampfarten = werkstattKampfarten() as Record<string, Player["kampfart"]>;
  const figuren = aktiveFreigaben(ablage)
    .filter((f) => !vorhanden.has(f.playerId) && !vorhanden.has(f.name))
    .map((f) => figurAlsSpieler(f, optik[f.playerId] as KampfartOptik | undefined, kampfarten[f.playerId]));
  // Alle gemeinsam ranken, sobald sich die Welt gegenüber der Spielerliste ändert (Figuren dazu, Werte verstellt); `start-rang.ts`.
  const welt = [...geaendert, ...figuren];
  const gerankt = startRangAn() && (figuren.length > 0 || Object.keys(ablage.bestand ?? {}).length > 0) ? mitGemeinsamemRang(welt) : welt;
  if (!attributVerteilungAn()) return { liste: gerankt.slice(0, geaendert.length), figuren: gerankt.slice(geaendert.length) };
  const alle = verteileWelt(gerankt, festgehalten(players, ablage));
  return { liste: alle.slice(0, geaendert.length), figuren: alle.slice(geaendert.length) };
}

/** Vorhandene Spieler mit Ramonas Persönlichkeit, darüber Chris' freigeschaltete Änderungen; alle anderen bleiben dieselben Objekte. */
export function mitGeaendertenSpielern(players: Player[], ablage = leseFreigaben()): Player[] {
  return neueWelt(players, ablage).liste;
}

/**
 * Frischer Grundstand plus freigeschaltete Figuren, Ramonas Persönlichkeit, Änderungen an vorhandenen Spielern und die
 * gleichmäßige Verteilung der Attribute, samt Grundwerten und Ausgabe-Nummer.
 */
export function mitFreigeschaltetenFiguren(gameState: GameState): GameState {
  const ablage = leseFreigaben();
  const verteilt = attributVerteilungAn();
  const seasonState = {
    ...gameState.seasonState,
    ...(ablage.stand > 0 ? { spielerAusgabe: SPIELER_AUSGABE_AKTUELL + ablage.stand } : {}),
    ...(verteilt ? { attributVerteilung: "gleich" as const } : {}),
  };
  const { liste: players, figuren: neu } = neueWelt(gameState.players, ablage);
  // Grundwerte nur für Spieler, deren Werte sich geändert haben (mit Verteilung oder gemeinsamem Rang: alle): sie kennen keine Persönlichkeit.
  const geaendert = verteilt || (neu.length > 0 && startRangAn()) ? players : players.filter((p) => ablage.bestand?.[p.id]);
  if (neu.length === 0 && geaendert.length === 0) return { ...gameState, seasonState, players };
  const ids = new Set(geaendert.map((p) => p.id));
  return {
    ...gameState,
    seasonState,
    players: [...players, ...neu],
    // Die Grundwerte müssen mit: das neue Spiel setzt jeden Spieler auf sie zurück.
    playerBaselines: [
      ...(gameState.playerBaselines ?? []).filter((b) => !ids.has(b.playerId)),
      ...createPlayerBaselinesForPlayers(geaendert, { source: "seed" }),
      ...createPlayerBaselinesForPlayers(neu, { source: "import" }),
    ],
  };
}

function beziehungsPaare(figuren: Freigabe[], spielerIds: ReadonlySet<string>): LorePaar[] {
  const idVon = new Map(figuren.map((f) => [f.werkstattId, f.playerId]));
  const paare = new Map<string, LorePaar>();
  for (const f of figuren) {
    for (const b of f.beziehungen) {
      // Zeigt „neu:…“ auf eine Figur, die noch nicht freigeschaltet ist, wartet die Beziehung.
      const zu = b.zu?.startsWith("neu:") ? idVon.get(b.zu.slice(4)) : b.zu;
      const stufe = b.stufe as LoreStufe;
      if (!zu || zu === f.playerId || !spielerIds.has(zu) || !spielerIds.has(f.playerId)) continue;
      const schluessel = [f.playerId, zu].sort().join("|");
      const alt = paare.get(schluessel);
      // Beide Seiten: nennt nur eine die Beziehung, gilt sie gespiegelt; nennt die andere sie auch, gilt ihre eigene Stufe.
      if (!alt) paare.set(schluessel, { a: f.playerId, b: zu, aZuB: stufe, bZuA: stufe, anlass: b.anlass, quelle: BEZIEHUNG_QUELLE });
      else if (alt.b === f.playerId) alt.bZuA = stufe;
    }
  }
  return [...paare.values()];
}

/**
 * Nach dem Aufbau des neuen Spiels: festgelegtes Alter, Entwicklungstempo und Talent der neuen Figuren (sonst wie bei allen
 * gewürfelt) und ihre Beziehungen.
 */
export function vollendeWerkstattFiguren(saveId: string, gameState: GameState): GameState {
  const spielerIds = new Set(gameState.players.map((p) => p.id));
  const ablage = leseFreigaben();
  const figuren = aktiveFreigaben(ablage).filter((f) => spielerIds.has(f.playerId));
  const start = new Map([
    ...figuren.flatMap((f) => (f.werte.start ? [[f.playerId, f.werte.start] as const] : [])),
    ...Object.entries(ablage.bestand ?? {}).flatMap(([id, b]) => (b.aenderungen.start && spielerIds.has(id) ? [[id, b.aenderungen.start] as const] : [])),
  ]);
  if (figuren.length === 0 && start.size === 0) return gameState;

  const playerLifecycle = gameState.playerLifecycle?.map((l) => {
    const s = start.get(l.playerId);
    if (!s?.alter && !s?.entwicklung) return l;
    const alterBasis = s.alter ?? l.alterBasis;
    return { ...l, alterBasis, entwicklung: s.entwicklung ?? l.entwicklung, karriereEnde: Math.max(l.karriereEnde, Math.min(40, alterBasis + 2)) };
  });

  const playerPotential = gameState.playerPotential?.map((r) => {
    const talent = start.get(r.playerId)?.potenzial;
    const player = talent ? gameState.players.find((p) => p.id === r.playerId) : undefined;
    if (!talent || !player) return r;
    return buildPlayerPotentialRecordsForSave({ saveId, players: [player], gameState, talentAnteil: TALENT_ANTEIL[talent] })[0]!;
  });

  const spielerBeziehungen = spielerBeziehungenRegelAktivFuer(gameState)
    ? ergaenzeWerkstattBeziehungen(gameState.seasonState.spielerBeziehungen, spielerIds, beziehungsPaare(figuren, spielerIds), [BEZIEHUNG_QUELLE])
    : gameState.seasonState.spielerBeziehungen;

  return {
    ...gameState,
    ...(playerLifecycle ? { playerLifecycle } : {}),
    ...(playerPotential ? { playerPotential } : {}),
    seasonState: { ...gameState.seasonState, ...(spielerBeziehungen ? { spielerBeziehungen } : {}) },
  };
}
