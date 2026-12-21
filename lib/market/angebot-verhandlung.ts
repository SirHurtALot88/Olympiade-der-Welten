/**
 * VERHANDLUNG MIT GEDULD (21.12., Stempel `seasonState.verhandlungGeduld`, Regel `lib/resolve/verhandlung-geduld.ts`, Doku `docs/regeln/verhandlung-geduld.md`).
 *
 * Chris 21.12.: Transfers sind wie im Football Manager eine Verhandlung in mehreren Runden. Die Verkaeufer-KI macht ihren Wunschvorschlag, der Spieler schiebt Regler und verhandelt nach.
 * Kleine Abweichungen nimmt das Team an oder beantwortet sie mit einem Gegenangebot, groessere kosten Geduld, bei grossem Abstand kommt ein „letztes Angebot“, ist es weit daneben,
 * scheitert die Verhandlung und das Team ist fuer eine Weile gesperrt. Nicht zu leicht und nicht unschaffbar. Ohne Wuerfel: dieselbe Eingabe gibt dieselbe Antwort.
 *
 * Gemessen wird der ABSTAND = 1 - Barwert des Gebots / Richtpreis (Barwert = Sofortbetrag voll, Raten abgezinst nach Kassenlage des Verkaeufers, `ratenBarwert`).
 * Alle Schwellen stehen an EINER Stelle (`VERHANDLUNG`), sind Vorschlaege und ungemessen. Rein, ohne schwere Abhaengigkeiten: das Profil darf das Modul im Browser laden.
 */
import type { GameState, VerhandlungsStand } from "@/lib/data/olyDataTypes";
import { abloeseSaisonNr, abzinsungssatz, ratenAnteilDerSaison, ratenBarwert, verkaeuferRatenUrteil, type VerkaeuferKassenlage } from "@/lib/finance/abloese-raten";

export const VERHANDLUNG = {
  /** Bis zu diesem Abstand nimmt das Team das Gebot an (kleine Abweichung gibt es geschenkt). */
  annehmenBis: 0.03,
  /** Bis hier ist es ein kleiner Abstand: Gegenangebot, kostet wenig Geduld. */
  kleinBis: 0.10,
  /** Bis hier ein mittlerer Abstand: Gegenangebot, kostet viel Geduld. Darueber (bis `letztesBis`) kommt das „letzte Angebot“. */
  mittelBis: 0.20,
  /** Darueber scheitert die Verhandlung sofort (das Team bricht ab und ist gesperrt). */
  letztesBis: 0.30,
  geduldStart: 100,
  kostenKlein: 10,
  kostenMittel: 25,
  /** Zusatzkosten, wenn das neue Gebot weniger wert ist als das vorige (das Team fuehlt sich veralbert). */
  kostenVerschlechterung: 25,
  /** So viel Geduld kehrt je gespieltem Spieltag zurueck (auch zwischen zwei Verhandlungen mit demselben Team). */
  erholungJeSpieltag: 10,
  /** Geduld nach einem Abbruch durch das Team; dazu Sperre. */
  geduldNachAbbruch: 30,
  sperreSpieltageAbbruch: 3,
  /** Wer ein „letztes Angebot“ ablehnt, muss einen Spieltag warten. */
  sperreSpieltageAbgelehnt: 1,
} as const;

/** Regler im Angebotskasten (Chris 21.12.): Ablöse, Sofortbetrag und Boni in 0,5er-Schritten, Gehalt in 0,1er-Schritten (Vertragsgespraech), Weiterverkaufsanteil in 5-%-Schritten (nur vorbereitet, noch kein Baustein). */
export const REGLER = {
  abloeseSchritt: 0.5,
  bonusSchritt: 0.5,
  gehaltSchritt: 0.1,
  weiterverkaufProzentSchritt: 5,
  ratenMax: 5,
} as const;

export type Zahlweise = { betrag: number; sofort: number; raten: number };

const EPS = 1e-9;
const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Aufrunden auf den Regler-Raster (0,5), damit Wunsch und Gegenangebote auf den Reglern liegen und das Team nie unter seinem Richtpreis landet. */
export function aufRaster(wert: number, schritt: number = REGLER.abloeseSchritt): number {
  return r2(Math.ceil(wert / schritt - EPS) * schritt);
}

/** Der Wunschvorschlag des Verkaeufers: sein Richtpreis, alles sofort (Sofortgeld ist immer mehr wert als Raten). */
export function verhandlungsWunsch(richtpreis: number): Zahlweise {
  const betrag = aufRaster(richtpreis);
  return { betrag, sofort: betrag, raten: 0 };
}

/** Der Wunschvorschlag des Verkaeufers samt Kassenlage, Abzinsungssatz, Geduld und Sperre (Antwort der Route „wunsch“); bei `ok: false` der Grund (`nicht_zu_haben`, `verhandlung_gesperrt`, ...). */
export type VerhandlungsWunsch =
  | { ok: true; richtpreis: number; wunsch: Zahlweise; lage: VerkaeuferKassenlage; satz: number; geduld: number; sperreRest: number }
  | { ok: false; grund: string; sperreRest?: number };

export type VerhandlungsUrteil =
  | { art: "annehmen"; abstand: number; barwert: number }
  | { art: "gegenangebot"; gegen: Zahlweise; geduld: number; abstand: number; barwert: number; stufe: "klein" | "mittel" }
  | { art: "letztes"; gegen: Zahlweise; geduld: number; abstand: number; barwert: number }
  | { art: "scheitert"; abstand: number; barwert: number };

/** Abstand eines Gebots zum Richtpreis (0 = der Verkaeufer ist zufrieden, 0,3 = 30 % zu wenig in Sofortgeld gerechnet). */
export function verhandlungsAbstand(
  gameState: Pick<GameState, "season" | "matchdayState">,
  eingabe: { betrag: number; sofort?: number | null; raten?: number | null; richtpreis: number; lage: VerkaeuferKassenlage },
): { abstand: number; barwert: number; sofortAbstand: number; mitRaten: boolean } {
  const z = ratenAnteilDerSaison(gameState, { betrag: eingabe.betrag, raten: eingabe.raten, sofort: eingabe.sofort }).zerlegung;
  const barwert = ratenBarwert(z, abloeseSaisonNr(gameState.season.id), abzinsungssatz(eingabe.lage));
  const richt = Math.max(eingabe.richtpreis, EPS);
  return {
    abstand: Math.max(0, 1 - barwert / richt),
    barwert,
    sofortAbstand: Math.max(0, 1 - z.sofort / richt),
    mitRaten: z.raten.length > 0,
  };
}

/**
 * Das Urteil des Verkaeufers ueber ein Gebot in der laufenden Verhandlung. `geduld` ist die Geduld VOR dieser Antwort (0 bis 100), `vorherBarwert` der Barwert des vorigen Gebots
 * (nur wenn der Kaeufer schon einmal geboten hat). Gegenangebot und letztes Angebot behalten die Zahlweise des Gebots (gleicher Sofortbetrag, gleiche Ratenzahl, hoehere Ratensumme;
 * bei Geldnot alles sofort), auf den Regler-Raster aufgerundet.
 */
export function verhandlungsUrteil(
  gameState: Pick<GameState, "season" | "matchdayState">,
  eingabe: { betrag: number; sofort?: number | null; raten?: number | null; richtpreis: number; lage: VerkaeuferKassenlage; geduld: number; vorherBarwert?: number | null },
): VerhandlungsUrteil {
  const a = verhandlungsAbstand(gameState, eingabe);
  const basis = verkaeuferRatenUrteil(gameState, {
    betrag: eingabe.betrag,
    sofort: eingabe.sofort,
    raten: eingabe.raten,
    richtpreis: eingabe.richtpreis,
    lage: eingabe.lage,
    bandUnten: 0,
  });
  // Bei Geldnot nimmt das Team keine Raten: die Toleranz gilt dort nur fuer den Sofortbetrag.
  const geldnotMitRaten = eingabe.lage === "geldnot" && a.mitRaten;
  const abstand = geldnotMitRaten && a.sofortAbstand > VERHANDLUNG.annehmenBis + EPS ? Math.max(a.abstand, VERHANDLUNG.annehmenBis + 0.001) : a.abstand;
  if (basis.art === "annehmen" || abstand <= VERHANDLUNG.annehmenBis + EPS) return { art: "annehmen", abstand, barwert: a.barwert };
  if (abstand > VERHANDLUNG.letztesBis + EPS) return { art: "scheitert", abstand, barwert: a.barwert };

  const roh: Zahlweise = basis.art === "gegenfordern" ? { betrag: basis.betrag, sofort: basis.sofort, raten: basis.raten } : { betrag: eingabe.richtpreis, sofort: eingabe.richtpreis, raten: 0 };
  const betrag = aufRaster(roh.betrag);
  const gegen: Zahlweise = { betrag, sofort: roh.raten === 0 ? betrag : roh.sofort, raten: roh.raten };

  const verschlechtert = eingabe.vorherBarwert != null && a.barwert < eingabe.vorherBarwert - 0.05;
  const kosten = (abstand <= VERHANDLUNG.kleinBis + EPS ? VERHANDLUNG.kostenKlein : VERHANDLUNG.kostenMittel) + (verschlechtert ? VERHANDLUNG.kostenVerschlechterung : 0);
  const geduld = Math.max(0, Math.min(VERHANDLUNG.geduldStart, eingabe.geduld) - kosten);
  if (abstand > VERHANDLUNG.mittelBis + EPS || geduld <= 0) return { art: "letztes", gegen, geduld: 0, abstand, barwert: a.barwert };
  return { art: "gegenangebot", gegen, geduld, abstand, barwert: a.barwert, stufe: abstand <= VERHANDLUNG.kleinBis + EPS ? "klein" : "mittel" };
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// GEDULD UND SPERRE JE PAAR (Kaeufer, Verkaeufer)
// ---------------------------------------------------------------------------------------------------------------------------------------

type StandQuelle = Pick<GameState, "season" | "seasonState">;

function spieltagJetzt(gameState: Pick<GameState, "season">): number {
  const tag = Number(gameState.season?.currentMatchday);
  return Number.isFinite(tag) ? tag : 0;
}

function standDesPaars(gameState: StandQuelle, kaeuferTeamId: string, verkaeuferTeamId: string): VerhandlungsStand | null {
  return (
    (gameState.seasonState?.verhandlungsStaende ?? []).find(
      (s) => s.seasonId === gameState.season.id && s.kaeuferTeamId === kaeuferTeamId && s.verkaeuferTeamId === verkaeuferTeamId,
    ) ?? null
  );
}

/** Geduld (0 bis 100, mit Erholung je Spieltag) und Sperre (Spieltage, die noch zu warten sind; 0 = keine) dieses Teams gegenueber diesem Kaeufer. */
export function verhandlungsStandFuer(gameState: StandQuelle, kaeuferTeamId: string, verkaeuferTeamId: string): { geduld: number; sperreRest: number } {
  const stand = standDesPaars(gameState, kaeuferTeamId, verkaeuferTeamId);
  if (!stand) return { geduld: VERHANDLUNG.geduldStart, sperreRest: 0 };
  const jetzt = spieltagJetzt(gameState);
  const geduld = Math.min(VERHANDLUNG.geduldStart, stand.geduld + VERHANDLUNG.erholungJeSpieltag * Math.max(0, jetzt - stand.spieltag));
  return { geduld, sperreRest: stand.sperreBis != null ? Math.max(0, stand.sperreBis - jetzt) : 0 };
}

/** Schreibt Geduld (und optional eine Sperre in Spieltagen) fuer das Paar. Rein; Staende anderer Saisons fallen weg. */
export function schreibeVerhandlungsStand<T extends StandQuelle>(
  gameState: T,
  kaeuferTeamId: string,
  verkaeuferTeamId: string,
  neu: { geduld: number; sperreSpieltage?: number | null },
): T {
  const jetzt = spieltagJetzt(gameState);
  const alt = standDesPaars(gameState, kaeuferTeamId, verkaeuferTeamId);
  const altSperre = alt?.sperreBis != null && alt.sperreBis > jetzt ? alt.sperreBis : null;
  const sperreBis = neu.sperreSpieltage != null ? Math.max(altSperre ?? 0, jetzt + neu.sperreSpieltage) : altSperre;
  const eintrag: VerhandlungsStand = {
    seasonId: gameState.season.id,
    kaeuferTeamId,
    verkaeuferTeamId,
    geduld: Math.round(Math.max(0, Math.min(VERHANDLUNG.geduldStart, neu.geduld))),
    spieltag: jetzt,
    sperreBis,
  };
  const uebrige = (gameState.seasonState.verhandlungsStaende ?? []).filter(
    (s) => s.seasonId === gameState.season.id && !(s.kaeuferTeamId === kaeuferTeamId && s.verkaeuferTeamId === verkaeuferTeamId),
  );
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungsStaende: [...uebrige, eintrag] } };
}
