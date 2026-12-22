import type { ContractShape, GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { vertragsEndSaison } from "@/lib/contracts/vertragsende";

/**
 * DIE DREI HOVERS IM SAISONSTAND — Marktwert, Gehälter, Teamname.
 *
 * GEWÜNSCHT VON CHRIS am 23.08.2026: „Können wir bitte diese Hovers auch im Saisonstand einbauen,
 * dass, wenn ich zum Beispiel dort mit der Maus über den Marktwert von dem jeweiligen Team gehe,
 * dass ich dann die Spieler dahinter sehe, beim Gehalt dasselbe […] immer absteigend sortiert, dass
 * ich, wenn ich mit der Maus über den Teamnamen gehe, so eine kleine Miniansicht bekomme, kompakt
 * aus den Spielern […] weil in der Teamansicht haben wir solche Hovers ja schon etabliert."
 *
 * Genau das ist der Punkt: das Team-Profil hat `mwBreakdown` und `salaryBreakdown` längst. Diese
 * Datei ist deren Zwilling für die Tabelle — REACT-FREI, damit die Regel ohne Rendering prüfbar ist
 * und beide Ansichten dieselbe Sortierung und dieselbe Kappung benutzen.
 *
 * DREI ENTSCHEIDUNGEN, die hier festliegen und nicht in der Ansicht:
 *
 *  1. HÖCHSTENS FÜNF ZEILEN, der Rest als eine Sammelzeile mit Summe. Zwölf Namen in einem Hover
 *     liest niemand — dieselbe Lehre wie beim Saison-Spotlight und beim Trainings-Blocker.
 *  2. ABSTEIGEND SORTIERT, wie Chris es verlangt hat. Spieler ohne Wert stehen hinten und zählen
 *     nicht in die Summe; ein fehlender Marktwert ist keine Null.
 *  3. DER ANTEIL WIRD AN DER GEZEIGTEN SUMME GEMESSEN, nicht an der Spaltensumme der Tabelle. Die
 *     beiden dürfen auseinanderliegen (die Spalte kann aus dem Feed kommen), und ein Prozentwert,
 *     der sich auf eine andere Grundlage bezieht als die Zeilen daneben, wäre schlimmer als keiner.
 */

export const SAISONSTAND_HOVER_MAX_ZEILEN = 5;

/** Ein Kadereintrag, so kompakt wie die drei Hovers ihn brauchen. */
export type SaisonstandHoverSpieler = {
  playerId: string;
  name: string;
  className: string | null;
  marketValue: number | null;
  salary: number | null;
  contractShape: ContractShape | null;
  contractLength: number | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBis?: number | null;
  ovr: number | null;
  /** Porträt für die Teamkarte (Kopf der Liste „Beste Spieler im Kader“); ohne Bild zeigt die Ansicht die Initialen. */
  portraitUrl?: string | null;
};

export type SaisonstandHoverZeile = {
  playerId: string;
  name: string;
  wert: number;
  /** Anteil an der Summe der gezeigten UND der zusammengefassten Zeilen, 0..1. */
  anteil: number;
  /** Nur beim Gehalts-Hover gesetzt: FL / BL / STD. */
  contractShape: ContractShape | null;
  contractLength: number | null;
  vertragBis?: number | null;
};

export type SaisonstandHoverListe = {
  zeilen: SaisonstandHoverZeile[];
  /** Wie viele Spieler die Liste nicht einzeln zeigt. */
  weitere: number;
  /** Summe der zusammengefassten Spieler. */
  weitereSumme: number;
  /** Summe über alle Spieler mit Wert. */
  summe: number;
  /** Spieler ohne belegten Wert — sie zählen nirgends mit, verschwinden aber auch nicht still. */
  ohneWert: number;
};

function endlich(wert: unknown): number | null {
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

function runde(wert: number, stellen = 2): number {
  return Number(wert.toFixed(stellen));
}

function baueListe(
  spieler: SaisonstandHoverSpieler[],
  lies: (eintrag: SaisonstandHoverSpieler) => number | null,
  mitVertrag: boolean,
): SaisonstandHoverListe {
  const mitWert = spieler
    .map((eintrag) => ({ eintrag, wert: lies(eintrag) }))
    .filter((paar): paar is { eintrag: SaisonstandHoverSpieler; wert: number } => paar.wert != null);
  const ohneWert = spieler.length - mitWert.length;
  mitWert.sort((links, rechts) => rechts.wert - links.wert);
  const summe = runde(mitWert.reduce((gesamt, paar) => gesamt + paar.wert, 0));

  const gezeigt = mitWert.slice(0, SAISONSTAND_HOVER_MAX_ZEILEN);
  const rest = mitWert.slice(SAISONSTAND_HOVER_MAX_ZEILEN);
  const anteilVon = (wert: number) => (summe > 0 ? runde(wert / summe, 4) : 0);

  return {
    zeilen: gezeigt.map(({ eintrag, wert }) => ({
      playerId: eintrag.playerId,
      name: eintrag.name,
      wert: runde(wert),
      anteil: anteilVon(wert),
      contractShape: mitVertrag ? eintrag.contractShape : null,
      contractLength: mitVertrag ? eintrag.contractLength : null,
      vertragBis: mitVertrag ? (eintrag.vertragBis ?? null) : null,
    })),
    weitere: rest.length,
    weitereSumme: runde(rest.reduce((gesamt, paar) => gesamt + paar.wert, 0)),
    summe,
    ohneWert,
  };
}

/** Marktwerte, absteigend. */
export function buildMarktwertHover(spieler: SaisonstandHoverSpieler[]): SaisonstandHoverListe {
  return baueListe(spieler, (eintrag) => eintrag.marketValue, false);
}

/** Gehälter, absteigend, mit Vertragsform und Restlaufzeit. */
export function buildGehaltHover(spieler: SaisonstandHoverSpieler[]): SaisonstandHoverListe {
  return baueListe(spieler, (eintrag) => eintrag.salary, true);
}

export type SaisonstandTeamHover = {
  kaderGroesse: number;
  /** Ø OVR über die Spieler, die einen tragen. `null`, wenn keiner. */
  ovrSchnitt: number | null;
  /** Die drei wertvollsten Spieler — die Visitenkarte des Teams. */
  top: Array<{ playerId: string; name: string; className: string | null; marketValue: number | null }>;
  /** Wie viele Verträge in dieser Saison auslaufen (Restlaufzeit ≤ 1). */
  auslaufend: number;
};

/** Die kompakte Miniansicht hinter dem Teamnamen. */
export function buildTeamHover(spieler: SaisonstandHoverSpieler[]): SaisonstandTeamHover {
  const mitOvr = spieler.map((eintrag) => eintrag.ovr).filter((wert): wert is number => wert != null);
  const nachWert = [...spieler].sort((links, rechts) => (rechts.marketValue ?? 0) - (links.marketValue ?? 0));
  return {
    kaderGroesse: spieler.length,
    ovrSchnitt: mitOvr.length > 0 ? runde(mitOvr.reduce((a, b) => a + b, 0) / mitOvr.length, 1) : null,
    top: nachWert.slice(0, 3).map((eintrag) => ({
      playerId: eintrag.playerId,
      name: eintrag.name,
      className: eintrag.className,
      marketValue: eintrag.marketValue,
    })),
    auslaufend: spieler.filter((eintrag) => eintrag.contractLength != null && eintrag.contractLength <= 1).length,
  };
}

/**
 * Baut die kompakte Kaderliste eines Teams aus dem Spielstand. Läuft EINMAL beim Aufbau der
 * Tabellenzeilen, nicht bei jedem Hover — 32 Teams zu je ~12 Spielern sind einmal billig und
 * einmal-pro-Bewegung teuer.
 */
export function buildSaisonstandHoverKader(gameState: GameState, teamId: string): SaisonstandHoverSpieler[] {
  const spielerNachId = new Map((gameState.players ?? []).map((spieler) => [spieler.id, spieler] as const));
  const eintraege = (gameState.rosters ?? []).filter((eintrag) => eintrag.teamId === teamId);
  // Eine Rechenstelle für OVR (Liga-Gesamtwert, wie Kader und Profil) und Marktwert (live aus den Attributen).
  const bewertungen = getCachedPlayerRatingContractMap(gameState);
  return eintraege
    .map((eintrag: RosterEntry): SaisonstandHoverSpieler | null => {
      const spieler: Player | undefined = spielerNachId.get(eintrag.playerId);
      if (!spieler) return null;
      return {
        playerId: spieler.id,
        name: spieler.name,
        className: (spieler as { className?: string | null }).className ?? null,
        marketValue: endlich(getPlayerDisplayMarketValue(spieler)),
        // DIESELBE Gehaltszahl wie die Spalte daneben: `team-management-overview.ts` summiert
        // ueber genau diesen Aufruf. Ein zweiter Gehaltsbegriff im Hover waere derselbe Fehler,
        // den die GuV gerade hinter sich hat.
        salary: endlich(resolvePlayerEconomyContract({ player: spieler, rosterEntry: eintrag }).salary),
        contractShape: eintrag.contractShape ?? null,
        contractLength: endlich(eintrag.contractLength),
        vertragBis: vertragsEndSaison(gameState, eintrag),
        ovr: endlich(bewertungen.get(spieler.id)?.ovrNormalized ?? (spieler as { ovr?: number }).ovr),
        portraitUrl: (() => {
          const modell = getPlayerPortraitMediaModel(spieler);
          return modell.thumbSrc ?? modell.src ?? null;
        })(),
      };
    })
    .filter((eintrag): eintrag is SaisonstandHoverSpieler => eintrag != null);
}

/* ------------------------------------------------------------------ */
/* DIE VIER ZAHLEN-HOVERS — Sponsoren, Transfers, Gebäude, Cash.        */
/*                                                                      */
/* Chris am 23.08.: „hast du noch vorschläge wo wir noch hovers          */
/* gebrauchen könnten … ich finde die sind eine sehr charmante lösung"   */
/* — und auf den Vorschlag: „1-4 auf jeden fall direkt umsetzen".        */
/*                                                                      */
/* Alle vier zerlegen eine Zahl, deren TEILE bereits im Spielstand       */
/* liegen. Keiner rechnet etwas Neues; wo ein Teil fehlt, bleibt die     */
/* Zeile leer, statt aus dem Rest eine Zahl zu erfinden.                 */
/* ------------------------------------------------------------------ */

export type SaisonstandPostenZeile = {
  label: string;
  wert: number | null;
  /** `true` = Ergebniszeile (Summe), wird abgesetzt dargestellt. */
  istSumme?: boolean;
  /** Zusatz, der die Zeile einordnet — Anzahl, Stufe, Rang. */
  notiz?: string | null;
};

/**
 * SPONSOREN — Basis + Rangbonus + Saisonanteil = Gesamt.
 *
 * Die vier Zahlen stehen im Saisonstand-Datensatz längst getrennt (`sponsorBasis`, `sponsorRank`,
 * `sponsorSeason`, `sponsorTotal`); gezeigt wurde nur die Summe. Der Rangbonus ist die
 * interessante Zeile — an ihr sieht man, ob ein guter Platz sich ausgezahlt hat.
 *
 * KEINE ERSATZRECHNUNG: fehlt ein Teil, bleibt seine Zeile leer. Die Summe aus den vorhandenen
 * Teilen zu bilden wäre eine andere Zahl als die gespeicherte — und genau solche stillen
 * Zweitrechnungen sind der Grund, warum die GuV heute repariert werden musste.
 */
export function buildSponsorHover(input: {
  sponsorBasis: number | null | undefined;
  sponsorRank: number | null | undefined;
  sponsorSeason: number | null | undefined;
  sponsorTotal: number | null | undefined;
  /** TV-Gelder (Ligageld) in der Gesamtsumme; steht der Posten in einer eigenen Spalte, zeigt die Sponsor-Spalte nur den Rest. */
  tvGeld?: number | null;
}): SaisonstandPostenZeile[] | null {
  const basis = endlich(input.sponsorBasis);
  const rang = endlich(input.sponsorRank);
  const saison = endlich(input.sponsorSeason);
  const gesamt = endlich(input.sponsorTotal);
  if (basis == null && rang == null && saison == null && gesamt == null) return null;
  const tv = endlich(input.tvGeld);
  // Mit TV-Gelder-Spalte: Basis, Rangbonus und Saisonanteil rechnen die Ligageld-Teile (Sockel, Preisgeld) noch mit; die Gesamt-Zeile zeigt, was davon eigene Sponsoren sind.
  return [
    { label: "Basis", wert: basis },
    { label: "Rangbonus", wert: rang, notiz: "hängt am aktuellen Tabellenplatz" },
    { label: "Saisonanteil", wert: saison },
    ...(tv != null && gesamt != null
      ? [
          { label: "Gesamt inkl. TV-Gelder", wert: gesamt, istSumme: true },
          { label: "davon TV-Gelder (eigene Spalte)", wert: runde(-tv) },
          { label: "Sponsoren", wert: runde(gesamt - tv), istSumme: true },
        ]
      : [{ label: "Gesamt", wert: gesamt, istSumme: true }]),
  ];
}

/**
 * TRANSFERS — Verkäufe und Käufe getrennt, je mit Anzahl.
 *
 * Der Saisonstand zeigt nur das Netto. Genau daran hing Chris' Meldung `ls9jfg`: „so wären dann ein
 * paar Teams positiv und ein paar negativ. Hier sind alle 0 oder schlechter weil nur die Käufe drin
 * sind!" Die getrennten Summen lagen schon damals vor — sie waren nur nirgends zu sehen.
 */
export function buildTransferHover(input: {
  transferSellCount: number | null | undefined;
  transferSellTotal: number | null | undefined;
  transferBuyCount: number | null | undefined;
  transferBuyTotal: number | null | undefined;
  transferNet: number | null | undefined;
}): SaisonstandPostenZeile[] | null {
  const verkaufSumme = endlich(input.transferSellTotal);
  const kaufSumme = endlich(input.transferBuyTotal);
  const netto = endlich(input.transferNet);
  if (verkaufSumme == null && kaufSumme == null && netto == null) return null;
  const anzahl = (wert: number | null | undefined) => {
    const zahl = endlich(wert);
    return zahl == null ? null : `${zahl} ${zahl === 1 ? "Transfer" : "Transfers"}`;
  };
  return [
    { label: "Verkäufe", wert: verkaufSumme, notiz: anzahl(input.transferSellCount) },
    // Käufe kosten Geld — als negative Zahl, damit die Richtung ohne Nachdenken stimmt.
    {
      label: "Käufe",
      wert: kaufSumme == null ? null : runde(-Math.abs(kaufSumme)),
      notiz: anzahl(input.transferBuyCount),
    },
    { label: "Netto", wert: netto, istSumme: true },
  ];
}

/** Eine gebaute Anlage mit ihrem Saison-Unterhalt. */
export type SaisonstandGebaeudeZeile = { facilityId: string; label: string; level: number; upkeep: number };

/**
 * GEBÄUDE — welche Anlage kostet wie viel.
 *
 * Die Spalte zeigt den Saison-Unterhalt als Summe. Ob 4,2 Mio aus einer teuren Anlage stammen oder
 * aus sechs kleinen, ist für die Frage „wo kann ich sparen" der ganze Unterschied.
 *
 * NUR GEBAUTE ANLAGEN (Stufe > 0) und nur solche mit Unterhalt: eine Liste mit zwanzig Nullzeilen
 * beantwortet nichts.
 */
export function buildGebaeudeHover(zeilen: SaisonstandGebaeudeZeile[]): SaisonstandGebaeudeZeile[] {
  return [...zeilen]
    .filter((zeile) => zeile.level > 0 && zeile.upkeep > 0)
    .sort((links, rechts) => rechts.upkeep - links.upkeep);
}
