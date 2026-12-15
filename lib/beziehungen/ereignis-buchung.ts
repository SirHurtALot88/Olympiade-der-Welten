/**
 * SPIELER-BEZIEHUNGEN, SCHEIBE B2 (15.12.): EREIGNISSE BUCHEN. Konzept `docs/design/beziehungen-15-12.md` Abschnitt 4 und 7, Bau `docs/design/beziehungen-b2-bau-15-12.md`.
 *
 * Aus den Begegnungen eines gespielten Spieltags (`lib/beziehungen/begegnungen.ts`) werden Beziehungen gebucht (`lib/beziehungen/spieler-beziehungen.ts`):
 *  1. NUR bei echter Naehe (Zeitfahren hoechstens 1,4 m, sonst 2,0 m; ohne Abstand zaehlt nichts).
 *  2. Gewicht aus der TEAM-MATRIX (`lib/rivalries/team-rivalries.ts`, -5..+5, gerichtet): ein Ereignis zaehlt x(1 + 0,1 * |m|), wenn das Vorzeichen der Aenderung zum Vorzeichen
 *     der Matrix passt (Derby -5: Aerger x1,5; Freundesteams +5: Hilfe x1,5), sonst x1. Das gilt fuer die Sicht, die gebucht wird (Opfer sieht Taeter-Team, Taeter sieht Opfer-Team).
 *  3. TAGESDECKEL: gewoehnliche Ereignisse zaehlen je gerichtetem Paar und Spieltag hoechstens +-12; grosse (Verrat, Verletzungsfoul, Rettung) zaehlen voll, aber hoechstens eines je Paar.
 *  4. Grosse Gegenereignisse (Rettung, Zweierakt) bauen eine bestehende NEGATIVE Narbe ab (5 je Ereignis, `narbeAbbauen`).
 *
 * NICHT IN B2: Gewicht aus der Persoenlichkeit (Beschuetzer, Duellant ...; spaeter), Ereignisse ausserhalb der Arena (gemeinsame Saison, Titel), jede Wirkung auf Entscheidungen oder
 * Stimmung (B4 bis B7). B2 IST WERTUNGSNEUTRAL: gelesen wird nur das, was die Engine ohnehin gerechnet hat; es fliesst nichts zurueck in Punkte, PP, Rang oder Moral.
 *
 * REGEL: gebucht wird nur, wenn `spielerBeziehungenRegelAktivFuer(gameState, matchdayId)` gilt (Server-Standard aus, Freischalten `OLY_SPIELER_BEZIEHUNGEN=neu`). Bei "aus" bleibt der
 * Spielstand dieselbe Referenz.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import {
  BEGEGNUNG_TAGESDECKEL,
  BEGEGNUNGS_TABELLE,
  istEchteNaehe,
  leseBegegnungen,
  type Begegnung,
  type BegegnungsWirkung,
} from "@/lib/beziehungen/begegnungen";
import {
  bucheBeziehung,
  eintragVon,
  leereSpielerBeziehungen,
  narbeAbbauen,
  stempleSpielerBeziehungen,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";

/** Team-Matrix: was `vonTeamId` von `zuTeamId` haelt (-5..+5, 0 ohne Eintrag). */
export type MatrixLeser = (vonTeamId: string, zuTeamId: string) => number;

export const standardMatrixLeser: MatrixLeser = (von, zu) => getTeamRelationship(von, zu)?.value ?? 0;

/** Gewicht aus der Matrix: x(1 + 0,1 * |m|), wenn Vorzeichen der Aenderung und der Matrix gleich sind, sonst x1. */
export function matrixGewicht(matrixWert: number, aenderung: number): number {
  if (!matrixWert || !aenderung) return 1;
  return Math.sign(matrixWert) === Math.sign(aenderung) ? 1 + 0.1 * Math.abs(matrixWert) : 1;
}

export type BuchungsBericht = {
  /** Wirkungen, die tatsaechlich gebucht wurden (zwei je Begegnung, eine je Sicht). */
  gebucht: number;
  /** Begegnungen ohne Abstandsangabe. */
  ohneAbstand: number;
  /** Begegnungen mit zu grossem Abstand. */
  zuWeit: number;
  /** Wirkungen, die der Tagesdeckel ganz verschluckt hat (teilweise Kuerzung zaehlt als gebucht). */
  gedeckelt: number;
  /** Zweites grosses Ereignis desselben gerichteten Paars am selben Tag. */
  grossDoppelt: number;
};

export type BuchungsOptionen = {
  /** Disziplin des Spieltags: bestimmt die Naehe-Grenze. */
  disziplinId: string;
  matrix?: MatrixLeser;
};

const runde = (n: number) => Math.round(n * 100) / 100;

/** Bucht die Begegnungen EINES Spieltags einer Disziplin. Rein: gibt einen neuen Stand zurueck (kein Spielstand-Zugriff, keine Regelabfrage). */
export function bucheBegegnungen(
  stand: SpielerBeziehungenStand | null | undefined,
  begegnungen: readonly Begegnung[],
  optionen: BuchungsOptionen,
): { stand: SpielerBeziehungenStand; bericht: BuchungsBericht } {
  const matrix = optionen.matrix ?? standardMatrixLeser;
  const bericht: BuchungsBericht = { gebucht: 0, ohneAbstand: 0, zuWeit: 0, gedeckelt: 0, grossDoppelt: 0 };
  let aktuell: SpielerBeziehungenStand = stand ?? leereSpielerBeziehungen();
  const summeGewoehnlich = new Map<string, number>();
  const grossGebucht = new Set<string>();

  const buche = (viewer: string, other: string, viewerTeam: string | null | undefined, otherTeam: string | null | undefined, w: BegegnungsWirkung, gross: boolean) => {
    if (!w.laufend && !w.narbe) return;
    const m = viewerTeam && otherTeam && viewerTeam !== otherTeam ? matrix(viewerTeam, otherTeam) : 0;
    const gewicht = matrixGewicht(m, w.laufend);
    let laufend = runde(w.laufend * gewicht);
    const schluessel = `${viewer}>${other}`;
    if (gross) {
      if (grossGebucht.has(schluessel)) {
        bericht.grossDoppelt += 1;
        return;
      }
      grossGebucht.add(schluessel);
    } else if (laufend) {
      const bisher = summeGewoehnlich.get(schluessel) ?? 0;
      const erlaubt = Math.max(-BEGEGNUNG_TAGESDECKEL, Math.min(BEGEGNUNG_TAGESDECKEL, bisher + laufend)) - bisher;
      if (!erlaubt) {
        bericht.gedeckelt += 1;
        return;
      }
      laufend = runde(erlaubt);
      summeGewoehnlich.set(schluessel, bisher + laufend);
    }
    aktuell = bucheBeziehung(aktuell, viewer, other, { laufend, ...(w.narbe ? { narbe: w.narbe } : {}) });
    bericht.gebucht += 1;
  };

  /** Eine bestehende negative Narbe baut sich um 5 ab (nie eine positive: die Geschwister-Narbe bleibt). */
  const baueNegativeNarbeAb = (viewer: string, other: string) => {
    const e = eintragVon(aktuell, viewer, other);
    if (e && e.narbe < 0) aktuell = narbeAbbauen(aktuell, viewer, other);
  };

  for (const b of begegnungen) {
    const regel = BEGEGNUNGS_TABELLE[b.art];
    if (!regel || !b.akteurId || !b.zielId || b.akteurId === b.zielId) continue;
    if (b.abstandM == null || !Number.isFinite(b.abstandM)) {
      bericht.ohneAbstand += 1;
      continue;
    }
    if (!istEchteNaehe(b, optionen.disziplinId)) {
      bericht.zuWeit += 1;
      continue;
    }
    // Das Ziel (Opfer/Empfaenger) sieht den Akteur (Taeter/Helfer) so, der Akteur sieht das Ziel so.
    buche(b.zielId, b.akteurId, b.zielTeamId, b.akteurTeamId, regel.ziel, regel.gross);
    buche(b.akteurId, b.zielId, b.akteurTeamId, b.zielTeamId, regel.akteur, regel.gross);
    if (regel.baueNarbeAb) {
      baueNegativeNarbeAb(b.akteurId, b.zielId);
      if (regel.baueNarbeAb === "beide") baueNegativeNarbeAb(b.zielId, b.akteurId);
    }
  }
  return { stand: aktuell, bericht };
}

/** Schluessel der schon gebuchten Arena-Ereignisse: Spieltag und Disziplin. */
export const beziehungenGebuchtSchluessel = (matchdayId: string, disziplinId: string) => `${matchdayId}:${disziplinId}`;

/** Was `bucheBeziehungenNachSpieltag` aus dem gerechneten Spieltag liest (Teilmenge von `LegacyMatchdayResolvePreview`). */
export type BeziehungenSpieltagQuelle = {
  disciplinePreviews: ReadonlyArray<{ disciplineId: string; disciplineSide: "d1" | "d2"; begegnungen?: readonly Begegnung[] | null }>;
};

/**
 * SPIELTAG BUCHEN (aus der Apply-Kette in `lib/resolve/legacy-matchday-result-apply-service.ts`): bucht die Begegnungen der NEU geschriebenen Seiten dieses Spieltags.
 * Idempotent (Wiederholen oder Ersetzen eines Spieltags bucht nichts doppelt: `gebucht`-Liste im Stand), ohne aktive Regel dieselbe Referenz zurueck.
 */
export function bucheBeziehungenNachSpieltag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null; players?: Array<{ id: string }> }>(
  gameState: T,
  quelle: BeziehungenSpieltagQuelle,
  matchdayId: string,
  seiten: ReadonlyArray<"d1" | "d2">,
  matrix?: MatrixLeser,
): T {
  const zeilen = quelle.disciplinePreviews.filter((d) => seiten.includes(d.disciplineSide) && (d.begegnungen?.length ?? 0) > 0);
  if (zeilen.length === 0) return gameState;
  if (!spielerBeziehungenRegelAktivFuer(gameState, matchdayId)) return gameState;
  const mitStand = stempleSpielerBeziehungen(gameState);
  let stand: SpielerBeziehungenStand = (mitStand.seasonState?.spielerBeziehungen as SpielerBeziehungenStand | null | undefined) ?? leereSpielerBeziehungen();
  const gebucht = new Set(stand.gebucht ?? []);
  let veraendert = false;
  for (const zeile of zeilen) {
    const schluessel = beziehungenGebuchtSchluessel(matchdayId, zeile.disciplineId);
    if (gebucht.has(schluessel)) continue;
    const { stand: neu } = bucheBegegnungen(stand, leseBegegnungen(zeile.begegnungen), { disziplinId: zeile.disciplineId, matrix });
    stand = neu;
    gebucht.add(schluessel);
    veraendert = true;
  }
  if (!veraendert) return mitStand === gameState ? gameState : mitStand;
  return { ...mitStand, seasonState: { ...mitStand.seasonState, spielerBeziehungen: { ...stand, gebucht: [...gebucht] } } };
}
