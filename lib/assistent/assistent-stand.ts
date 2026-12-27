/**
 * ASSISTENT FUER DIE ROUTINE (26.12., Gesamtkonzept Etappe 1, Paket P12). Rein, laeuft im Browser und auf dem Server.
 *
 * Kein zweites System neben der Delegation (`lib/foundation/team-delegation.ts`): ein Bereich, den der Mensch „selbst“ fuehrt,
 * behaelt er; der Assistent nimmt ihm darin nur das Kleine innerhalb seiner Grenzen ab. Ist der Bereich an die KI abgegeben,
 * haelt sich der Assistent dort heraus. Nur Spiele mit Saisonkalender (neue Spiele), sonst gibt es ihn nicht.
 *
 * Hier: Vorgaben, Stand je Team und die Trainings-Regel (rein, jederzeit umkehrbar). Reparieren und Verlaengern buchen Geld und
 * Vertraege und laufen deshalb serverseitig in `assistent-lauf.ts`.
 */
import type { AssistentTeamStand, AssistentVorgaben, GameState, Player } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { UEBERLASTUNG_SCHWELLE } from "@/lib/training/spieltag-training";

export const ASSISTENT_GRENZEN = {
  reparierenBisC: { min: 0, max: 30, schritt: 1 },
  vertragBisC: { min: 0, max: 20, schritt: 0.5 },
  /** Mindestens 2: in der Saison zaehlt das laufende Jahr mit, 1 waere keine Verlaengerung. */
  vertragSaisons: { min: 2, max: 4, schritt: 1 },
  anfragenAbProzent: { min: 0, max: 120, schritt: 5 },
} as const;

/** Ohne Zutun des Menschen tut der Assistent nichts. */
export const ASSISTENT_AUS: AssistentVorgaben = { reparierenBisC: 0, vertragBisC: 0, vertragSaisons: 2, muedeLeicht: false, anfragenAbProzent: 0 };

function klemme(wert: unknown, grenzen: { min: number; max: number; schritt: number }, sonst: number): number {
  if (typeof wert !== "number" || !Number.isFinite(wert)) return sonst;
  const gerastet = Math.round(wert / grenzen.schritt) * grenzen.schritt;
  return Math.min(grenzen.max, Math.max(grenzen.min, gerastet));
}

/** Macht aus beliebiger Eingabe (API, Spielstand) gueltige Vorgaben. */
export function normalisiereVorgaben(eingabe: unknown): AssistentVorgaben {
  const roh = (eingabe && typeof eingabe === "object" ? eingabe : {}) as Partial<Record<keyof AssistentVorgaben, unknown>>;
  return {
    reparierenBisC: klemme(roh.reparierenBisC, ASSISTENT_GRENZEN.reparierenBisC, ASSISTENT_AUS.reparierenBisC),
    vertragBisC: klemme(roh.vertragBisC, ASSISTENT_GRENZEN.vertragBisC, ASSISTENT_AUS.vertragBisC),
    vertragSaisons: klemme(roh.vertragSaisons, ASSISTENT_GRENZEN.vertragSaisons, ASSISTENT_AUS.vertragSaisons),
    muedeLeicht: roh.muedeLeicht === true,
    anfragenAbProzent: klemme(roh.anfragenAbProzent, ASSISTENT_GRENZEN.anfragenAbProzent, ASSISTENT_AUS.anfragenAbProzent),
  };
}

/** Gibt es den Assistenten in diesem Spielstand, und fuehrt ein Mensch dieses Team? */
export function assistentFuer(gameState: GameState, teamId: string): { stand: AssistentTeamStand; bereich: AssistentBereiche } | null {
  if (!teamId || !kalenderFuer(gameState)) return null;
  const einstellung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  if (einstellung?.controlMode !== "manual") return null;
  const gemerkt = gameState.seasonState.assistent?.[teamId];
  return {
    stand: { ...gemerkt, vorgaben: normalisiereVorgaben(gemerkt?.vorgaben) },
    // `true` = der Mensch fuehrt den Bereich selbst, nur dann hilft der Assistent darin.
    bereich: {
      gebaeude: !isBereichDelegiert(einstellung, "gebaeude"),
      vertraege: !isBereichDelegiert(einstellung, "transfers"),
      training: !isBereichDelegiert(einstellung, "training"),
    },
  };
}

export type AssistentBereiche = { gebaeude: boolean; vertraege: boolean; training: boolean };

export function mitAssistentStand(gameState: GameState, teamId: string, stand: AssistentTeamStand): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, assistent: { ...(gameState.seasonState.assistent ?? {}), [teamId]: stand } } };
}

/** Die laufende Kalenderwoche als Schluessel fuer den Wochenbericht. */
export function assistentWocheNr(gameState: GameState): number | null {
  return kalenderFuer(gameState)?.aktuell.nr ?? null;
}

/** Der Bericht der laufenden Woche; ein aelterer zaehlt nicht mehr. */
export function berichtDerWoche(gameState: GameState, stand: AssistentTeamStand) {
  const nr = assistentWocheNr(gameState);
  return stand.woche && stand.woche.seasonId === gameState.season.id && stand.woche.wocheNr === nr ? stand.woche : null;
}

/** Ab diesem Wert nennt die Trainingsseite einen Spieler „überlastet“. */
export const ASSISTENT_MUEDE_AB = UEBERLASTUNG_SCHWELLE;

/** Spieler, die der Assistent gerade schont (nicht die vom Menschen uebersteuerten). */
export function geschonteSpielerIds(gameState: GameState, stand: AssistentTeamStand): string[] {
  if (stand.schonung?.seasonId !== gameState.season.id) return [];
  return Object.entries(stand.schonung.spieler)
    .filter(([, eintrag]) => !eintrag.uebersteuert)
    .map(([playerId]) => playerId);
}

/**
 * TRAINING: ueberlastete Spieler auf „leicht“, frische zurueck auf die Stufe des Menschen. Wer die Stufe eines geschonten Spielers
 * selbst aendert, behaelt recht, bis der Spieler wieder frisch ist. Ist die Regel aus oder das Training an die KI abgegeben, gibt
 * der Assistent alles zurueck bzw. vergisst es. Aendert sich nichts, kommt dieselbe Referenz zurueck.
 */
export function wendeSchonungAn(gameState: GameState, teamId: string): GameState {
  const assistent = assistentFuer(gameState, teamId);
  if (!assistent) return gameState;
  const { stand, bereich } = assistent;
  const gemerkt = stand.schonung?.seasonId === gameState.season.id ? stand.schonung.spieler : {};
  const aktiv = stand.vorgaben.muedeLeicht && bereich.training;
  if (!aktiv && Object.keys(gemerkt).length === 0) return gameState;

  const kader = new Set(gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).map((eintrag) => eintrag.playerId));
  const neu: NonNullable<AssistentTeamStand["schonung"]>["spieler"] = {};
  const stufen = new Map<string, Player["trainingMode"]>();
  for (const player of gameState.players) {
    if (!kader.has(player.id)) continue;
    const eintrag = gemerkt[player.id];
    const zurueck = () => {
      if (eintrag && !eintrag.uebersteuert && player.trainingMode === "leicht") stufen.set(player.id, eintrag.vorher ?? "mittel");
    };
    // An die KI abgegeben: die KI stellt ein, der Assistent vergisst seine Merkung.
    if (!bereich.training) continue;
    if (!stand.vorgaben.muedeLeicht) {
      zurueck();
      continue;
    }
    if ((player.fatigue ?? 0) < ASSISTENT_MUEDE_AB) {
      zurueck();
      continue;
    }
    if (eintrag) {
      // Jemand anderes hat die Stufe geaendert: das war der Mensch.
      neu[player.id] = eintrag.uebersteuert || player.trainingMode !== "leicht" ? { ...eintrag, uebersteuert: true } : eintrag;
    } else if (player.trainingMode !== "leicht") {
      neu[player.id] = { vorher: player.trainingMode ?? null };
      stufen.set(player.id, "leicht");
    }
  }

  if (stufen.size === 0 && JSON.stringify(neu) === JSON.stringify(gemerkt)) return gameState;
  const naechster = mitAssistentStand(gameState, teamId, {
    ...stand,
    schonung: Object.keys(neu).length > 0 ? { seasonId: gameState.season.id, spieler: neu } : null,
  });
  return stufen.size === 0
    ? naechster
    : { ...naechster, players: naechster.players.map((p) => (stufen.has(p.id) ? { ...p, trainingMode: stufen.get(p.id) } : p)) };
}

/** Der Mensch hat die Stufe eines Spielers selbst gesetzt (`/api/training`): ist der ueberlastet, fasst der Assistent ihn nicht an. */
export function merkeHandStufeBeimAssistenten(gameState: GameState, teamId: string, playerId: string): GameState {
  const assistent = assistentFuer(gameState, teamId);
  if (!assistent || !assistent.stand.vorgaben.muedeLeicht) return gameState;
  const { stand } = assistent;
  const spieler = { ...(stand.schonung?.seasonId === gameState.season.id ? stand.schonung.spieler : {}) };
  const player = gameState.players.find((p) => p.id === playerId);
  if ((player?.fatigue ?? 0) >= ASSISTENT_MUEDE_AB) spieler[playerId] = { vorher: null, uebersteuert: true };
  else delete spieler[playerId];
  return mitAssistentStand(gameState, teamId, {
    ...stand,
    schonung: Object.keys(spieler).length > 0 ? { seasonId: gameState.season.id, spieler } : null,
  });
}

/* ------------------------------------------------------------------ Was die Anzeige sagt (gleich fuer Einstellungen und spaeter die Startseite) */

const ZAHLWORT = ["", "Ein", "Zwei", "Drei", "Vier", "Fünf", "Sechs", "Sieben", "Acht", "Neun", "Zehn", "Elf", "Zwölf"];
const anzahl = (n: number, einzahl: string, mehrzahl: string) => `${ZAHLWORT[n] ?? n} ${n === 1 ? einzahl : mehrzahl}`;
export const aufzaehlung = (namen: readonly string[]) =>
  namen.length <= 1 ? (namen[0] ?? "") : `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
export const assistentBetrag = (wert: number) => `${wert.toLocaleString("de-DE", { maximumFractionDigits: 2 })} C`;

/** Offene Faelle, die noch stehen: Verkaufte, inzwischen Verlaengerte und Reparierte fallen heraus. */
export function offeneFaelle(gameState: GameState, teamId: string, stand: AssistentTeamStand) {
  const kader = new Map(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => [r.playerId, r] as const));
  return (berichtDerWoche(gameState, stand)?.offen ?? []).filter((fall) => {
    if (fall.art === "gebaeude") return true;
    const eintrag = kader.get(fall.id);
    return eintrag != null && (eintrag.contractLength ?? 0) <= 1 && eintrag.inSaisonVerlaengerung?.seasonId !== gameState.season.id;
  });
}

/** Die Haken unter „Diese Woche erledigt“, eine Zeile je Art. Namen liefert der Aufrufer. */
export function erledigtZeilen(
  gameState: GameState,
  stand: AssistentTeamStand,
  namen: { spieler: (playerId: string) => string; gebaeude: (facilityId: string) => string },
): string[] {
  const bericht = berichtDerWoche(gameState, stand);
  const zeilen: string[] = [];
  const repariert = bericht?.repariert ?? [];
  if (repariert.length > 0) {
    const summe = repariert.reduce((s, r) => s + r.kostenC, 0);
    const was = repariert.length === 1 ? namen.gebaeude(repariert[0]!.facilityId) : anzahl(repariert.length, "Gebäude", "Gebäude");
    zeilen.push(`${was} repariert, ${assistentBetrag(summe)}`);
  }
  const geschont = geschonteSpielerIds(gameState, stand).map(namen.spieler);
  if (geschont.length > 0) {
    const wer = geschont.length > 3 ? anzahl(geschont.length, "Spieler", "Spieler") : aufzaehlung(geschont);
    zeilen.push(`${wer} ${geschont.length === 1 ? "trainiert" : "trainieren"} leicht`);
  }
  const verlaengert = bericht?.verlaengert ?? [];
  if (verlaengert.length > 0) zeilen.push(`${anzahl(verlaengert.length, "Vertrag", "Verträge")} verlängert`);
  return zeilen;
}

/** Der eine Satz der Assistentin. */
export function assistentinSatz(input: { aktiv: boolean; erledigt: number; offen: ReadonlyArray<{ art: "vertrag" | "gebaeude"; name: string }> }): string {
  const { aktiv, erledigt, offen } = input;
  if (!aktiv) return "Sag mir deine Grenzen, dann nehme ich dir das Kleine ab.";
  const vorn = erledigt > 0 ? "Alles Kleine ist erledigt." : "Diese Woche war nichts Kleines zu tun.";
  if (offen.length === 0) return vorn;
  const vertraege = offen.filter((fall) => fall.art === "vertrag");
  const anfang = erledigt > 0 ? `${vorn} ` : "";
  if (vertraege.length > 1) return `${anfang}${anzahl(vertraege.length, "Vertrag", "Verträge")} gehören dir selbst.`;
  if (vertraege.length === 1) return `${anfang}${vertraege[0]!.name} will dich selbst sprechen.`;
  return `${anfang}${offen.length === 1 ? "Eine Reparatur ist mir zu groß. Die gehört dir." : `${anzahl(offen.length, "Reparatur", "Reparaturen")} sind mir zu groß. Die gehören dir.`}`;
}

/** Satz, Zeilen und offene Faelle auf einmal: Karte und Startseite sagen so immer dasselbe. */
export function assistentinLage(
  gameState: GameState,
  teamId: string,
  namen: { spieler: (playerId: string) => string; gebaeude: (facilityId: string) => string },
) {
  const assistent = assistentFuer(gameState, teamId);
  if (!assistent) return null;
  const { stand, bereich } = assistent;
  const { vorgaben } = stand;
  const zeilen = erledigtZeilen(gameState, stand, namen);
  const offen = offeneFaelle(gameState, teamId, stand).map((fall) => ({
    ...fall,
    name: fall.art === "vertrag" ? namen.spieler(fall.id) : namen.gebaeude(fall.id),
  }));
  const aktiv =
    (bereich.gebaeude && vorgaben.reparierenBisC > 0) ||
    (bereich.vertraege && (vorgaben.vertragBisC > 0 || vorgaben.anfragenAbProzent > 0)) || (bereich.training && vorgaben.muedeLeicht);
  return {
    stand,
    bereich,
    zeilen,
    offen,
    aktiv,
    satz: assistentinSatz({ aktiv, erledigt: zeilen.length, offen }),
    ruhen: geschonteSpielerIds(gameState, stand).map(namen.spieler),
  };
}
