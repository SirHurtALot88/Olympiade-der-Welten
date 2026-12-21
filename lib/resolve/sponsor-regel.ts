/**
 * SPONSOR-REGEL JE SAISON (24.11., docs/design/sponsoren-rework-bau-24-11.md; Konzept docs/design/sponsoren-rework-22-11.md).
 *
 * "topf": ein Liga-Topf aus den Kosten der Liga, Grundbetrag nach Erwartungsrang, Leistungsteil mit Liga-Ausgleich, drei Vertragsarten,
 * Farb-Partner, Sponsorentermin als Entscheidung. "alt": Sockel + Wertungstopf, wie bis 23.11. Die Regel haengt an der SAISON, nicht am
 * Serverstart: Raten je Spieltag, Frozen-Anker und Vertragsart gelten die ganze Saison. Deshalb steht sie IM SPIELSTAND
 * (`seasonState.sponsorRegel`) und wird genau zweimal gesetzt: beim Anlegen eines Spiels und beim Saisonwechsel
 * (`preseason-workflow-service.ts`). Muster: `wertungs-skalen.ts`, `formkarten-regel.ts`.
 *
 * BESTEHENDE SAVES: ohne Stempel (oder mit dem einer anderen Saison) gilt "alt"; die Lade-Migration (`stempleSponsorRegelNachLaden`,
 * save-repository.ts) schreibt fuer die laufende Saison "alt" fest -- die Saison rechnet bit-identisch zu Ende --, ab dem naechsten
 * Saisonwechsel gilt der Schalter. Nur Battle-Spielstaende bekommen einen Stempel; der Manager-Modus bleibt "alt".
 *
 * SCHALTER `OLY_SPONSOR_REGEL` (nur Server, compose + `.env`; er wird NUR dort gelesen, wo der Stempel gesetzt wird -- nie in einem
 * Rechenweg):
 *   nicht gesetzt | "an"   neue Saisons bekommen "topf" (Standard)
 *   "aus"                  Rueckweg: neue Saisons bekommen "alt"
 *   "aus-sofort"           Notbremse: `spiegleSponsorNotbremse` (laeuft beim Spieltagsabschluss auf dem Server) setzt `notbremse` im
 *                          Stempel. Danach zahlt der Grundbetrag weiter, Leistungsteil und Farb-Partner sind aus.
 *
 * STERNE (07.12., docs/design/sponsoren-sterne-konzept-07-12.md, Bau docs/design/sponsoren-sterne-bau-07-12.md): Version "sterne" ist der Topf mit
 * Marken von 1 bis 5 Sternen. Jede Topf-Rechnung gilt weiter (`sponsorTopfAktiv` ist auch unter "sterne" wahr); `sponsorSterneAktiv` schaltet die
 * neuen Teile (Ruf, gestufte Angebote, Fest/Leistung/Praemie neu, Ziel als Bonus, Hausfarbe). Eigener Schalter `OLY_SPONSOR_STERNE` (nur Server):
 *   nicht gesetzt | "an"   neue Saisons bekommen "sterne" (sofern OLY_SPONSOR_REGEL den Topf erlaubt)
 *   "alt" | "aus" | "topf" Rueckweg: neue Saisons bekommen "topf"; eine laufende Sterne-Saison rechnet zu Ende
 *   "aus-sofort"           Notbremse wie oben (Stempel `notbremse`): nur noch die Garantie zahlt, Platzgeld, Praemien-Marken, Farb-Partner und
 *                          Ziel-Bonus sind aus; neue Saisons bekommen "topf".
 * Laufender Spielstand: ab dem naechsten Saisonwechsel (der Stempel der laufenden Saison bleibt, wie er ist). Vertraege aus einer "topf"-Saison
 * (ohne `sponsorTopf.sterne`) rechnen bis zu ihrem Ende nach "topf".
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { weltBoerseFuer } from "@/lib/resolve/welt-boerse";
import type { RegelStempelQuelle } from "@/lib/resolve/regel-stempel-kern";
import type { SponsorRegelStempel, SponsorRegelVersion } from "@/lib/sponsors/sponsor-topf-typen";
import { verlaesslichkeitAusStempel } from "@/lib/sponsors/sponsor-sterne-modell";

type Schalter = "an" | "aus" | "aus-sofort";

function leseSchalter(wert: string | undefined): Schalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort" || w === "aus_sofort" || w === "notbremse") return "aus-sofort";
  if (w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off" || w === "alt") return "aus";
  return "an";
}

/** Nur dort lesen, wo der Stempel gesetzt wird (Anlegen, Saisonwechsel, Notbremse-Spiegel). */
export function sponsorRegelSchalter(): Schalter {
  return leseSchalter(process.env.OLY_SPONSOR_REGEL) ?? "an";
}

/** Schalter der Sterne (`OLY_SPONSOR_STERNE`); "topf" zaehlt als Rueckweg. Nur dort lesen, wo der Stempel gesetzt wird. */
export function sponsorSterneSchalter(): Schalter {
  const w = (process.env.OLY_SPONSOR_STERNE ?? "").trim().toLowerCase();
  if (w === "topf") return "aus";
  return leseSchalter(w) ?? "an";
}

/** Schalter des Liga-Faktors fuer alle Einnahmen (`OLY_LIGA_FAKTOR`, Chris 07.12.). "alt"/"aus" = Rueckweg. Nur beim Stempeln lesen. */
export function ligaFaktorSchalter(): Schalter {
  return leseSchalter(process.env.OLY_LIGA_FAKTOR) ?? "an";
}

/**
 * Elastizitaet der Einnahmen gegen den Liga-Faktor (Chris 07.12.). Sponsoren reagieren voll (sie verhandeln jede Saison neu ueber das Budget der
 * Wirtschaft). Marketing 0,8: Werbebudgets der Marken folgen der Konjunktur fast so stark wie Sponsoring, die Teammarke federt etwas ab. Arena 0,6:
 * Fans kommen auch in schlechten Zeiten, Dauerkarten und Stammpublikum halten die Kasse stabiler; nur Zuschlag und Laufkundschaft fallen weg.
 * Bei Faktor 0,8: Sponsor −20 %, Marketing −16 %, Arena −12 %. Medaillen bleiben konstant.
 */
export const LIGA_FAKTOR_ELASTIZITAET = { arena: 0.6, marketing: 0.8 } as const;

/** Elastizitäten unter dem Stempel weltBoerse (Chris, 20.12.): wie stark eine Faktor-Änderung auf die Einnahmequelle durchschlägt. */
export const WELT_BOERSE_ELASTIZITAET = { arena: 0.5, marketingRunter: 2, marketingHoch: 1 } as const;

/** Die Version einer NEUEN Saison aus beiden Schaltern. */
export function sponsorVersionFuerNeueSaison(): SponsorRegelVersion {
  if (sponsorRegelSchalter() !== "an") return "alt";
  return sponsorSterneSchalter() === "an" ? "sterne" : "topf";
}

/** Gehoert die Version zum Liga-Topf ("topf" oder "sterne")? */
export function istTopfVersion(version: SponsorRegelVersion | null | undefined): boolean {
  return version === "topf" || version === "sterne";
}

export type SponsorRegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId"> & { sponsorRegel?: SponsorRegelStempel | null }) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function istBattle(gameState: SponsorRegelQuelle): boolean {
  return gameState?.scenarioMeta?.gameMode === "battle";
}

/** Der Grundstempel einer neuen Saison. `vorlaeufig`/`eingefroren` setzen Saisonwechsel bzw. Stichtag. */
export function sponsorRegelFuerNeueSaison(
  seasonId: string,
  vorher?: SponsorRegelStempel | null,
  uebertrag = 0,
  /** Nur beim ANLEGEN eines neuen Spiels: der Liga-Faktor fuer alle Einnahmen (Chris 07.12.) gilt nur fuer neue Spiele. */
  neuesSpiel = false,
): SponsorRegelStempel {
  const version: SponsorRegelVersion = sponsorVersionFuerNeueSaison();
  // LIGA-FAKTOR (07.12.): neue Spiele ab Saison 1; ein Spielstand traegt ihn ueber den Saisonwechsel weiter, ein laufender alter Spielstand bekommt
  // ihn nie. Rueckweg OLY_LIGA_FAKTOR=alt: neue Saisons ohne.
  const alle = istTopfVersion(version) && ligaFaktorSchalter() === "an" && (neuesSpiel || vorher?.einnahmenFaktor === "alle");
  return {
    seasonId,
    version,
    saisonfaktor: vorher?.saisonfaktor ?? 1,
    // Chris 07.12.: „Kader Ersatz aufheben!“ (nur unter dem Liga-Faktor; laufende Spielstaende behalten ihn)
    kaderErsatz: alle ? 0 : 1,
    ...(alle ? { einnahmenFaktor: "alle" as const, einnahmenElastizitaet: { ...(vorher?.einnahmenElastizitaet ?? LIGA_FAKTOR_ELASTIZITAET) } } : {}),
    betriebsteilVorjahr: vorher?.eingefroren?.betriebsteil ?? vorher?.betriebsteilVorjahr ?? null,
    uebertrag,
    ...(vorher != null && !istTopfVersion(vorher.version) ? { ohneBremse: true } : {}),
    ligaWertVorjahr: vorher?.eingefroren?.ligaWert ?? vorher?.ligaWertVorjahr ?? null,
    ligaWertKorrektur: vorher?.eingefroren?.wertKorrektur ?? vorher?.ligaWertKorrektur ?? 0,
    vorlaeufig: null,
    eingefroren: null,
    ...(version === "sterne" && vorher?.termine?.length ? { verlaesslichkeit: verlaesslichkeitAusStempel(vorher) } : {}),
    ...(vorher?.ruf && Object.keys(vorher.ruf).length > 0 ? { rufVerlauf: rufVerlaufNachSaison(vorher) } : {}),
  };
}

/** Ruf-Verlauf fuer die neue Saison: der eingefrorene Ruf der beendeten Saison nach vorn, hoechstens zwei Vorsaisons (die dritte ist der aktuelle Ruf). */
function rufVerlaufNachSaison(vorher: SponsorRegelStempel): Record<string, number[]> {
  const aus: Record<string, number[]> = {};
  for (const [teamId, stand] of Object.entries(vorher.ruf ?? {})) {
    aus[teamId] = [stand.wert, ...(vorher.rufVerlauf?.[teamId] ?? [])].filter((w) => Number.isFinite(w)).slice(0, 2);
  }
  return aus;
}

/** Der Stempel eines neuen Saisonstands je Spielmodus: Battle bekommt ihn, Manager keinen. */
export function sponsorRegelFuerSpielmodus(
  gameState: SponsorRegelQuelle,
  seasonId: string,
  vorher?: SponsorRegelStempel | null,
  uebertrag = 0,
): SponsorRegelStempel | undefined {
  return istBattle(gameState) ? sponsorRegelFuerNeueSaison(seasonId, vorher, uebertrag) : undefined;
}

/** Setzt den Stempel beim ANLEGEN eines Spiels. Idempotent: ein Stempel derselben Saison bleibt. */
export function stempleSponsorRegelBeimAnlegen(gameState: GameState): GameState {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  if (!seasonId || !istBattle(gameState)) return gameState;
  if (gameState.seasonState?.sponsorRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorRegel: sponsorRegelFuerNeueSaison(seasonId, null, 0, true) } };
}

/**
 * LADE-MIGRATION: ein Battle-Spielstand ohne gueltigen Stempel der laufenden Saison bekommt "alt" -- die Saison rechnet
 * bit-identisch alt zu Ende, ab dem naechsten Saisonwechsel gilt der Schalter. Rein und idempotent.
 */
export function stempleSponsorRegelNachLaden<T extends NonNullable<SponsorRegelQuelle> & Pick<GameState, "seasonState">>(gameState: T): T {
  if (!gameState?.seasonState || !istBattle(gameState)) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  if (!seasonId || gameState.seasonState.sponsorRegel?.seasonId === seasonId) return gameState;
  const alt: SponsorRegelStempel = {
    seasonId, version: "alt", saisonfaktor: 1, kaderErsatz: 1, betriebsteilVorjahr: null, uebertrag: 0, vorlaeufig: null, eingefroren: null,
  };
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorRegel: alt } };
}

/** Der gueltige Stempel DIESER Saison oder `null`. */
export function gueltigerSponsorStempel(gameState: SponsorRegelQuelle): SponsorRegelStempel | null {
  const stempel = gameState?.seasonState?.sponsorRegel;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  if (!stempel || !seasonId || stempel.seasonId !== seasonId) return null;
  return stempel;
}

/** Die Regel DIESER Saison. Fehlender oder fremder Stempel: "alt". */
export function sponsorRegelFuer(gameState: SponsorRegelQuelle): SponsorRegelVersion {
  return gueltigerSponsorStempel(gameState)?.version ?? "alt";
}

/** Kurzform: gilt in dieser Saison der Topf ("topf" oder "sterne")? */
export function sponsorTopfAktiv(gameState: SponsorRegelQuelle): boolean {
  return istTopfVersion(sponsorRegelFuer(gameState));
}

/** Gilt in dieser Saison die Sterne-Regel (07.12.)? */
export function sponsorSterneAktiv(gameState: SponsorRegelQuelle): boolean {
  return sponsorRegelFuer(gameState) === "sterne";
}

/** Leistungsteil und Farb-Partner zahlen? Nein bei "alt" und nach der Notbremse (der Grundbetrag zahlt weiter). */
export function sponsorLeistungAktiv(gameState: SponsorRegelQuelle): boolean {
  const s = gueltigerSponsorStempel(gameState);
  return istTopfVersion(s?.version) && !s!.notbremse;
}

/**
 * Server-Pfad (Spieltagsabschluss): spiegelt die Notbremse `OLY_SPONSOR_REGEL=aus-sofort` in den Stempel der laufenden Saison.
 * Die Rechenwege lesen danach nur noch `stempel.notbremse`. Ohne Notbremse oder ohne Topf-Stempel: dieselbe Referenz zurueck.
 */
export function spiegleSponsorNotbremse(gameState: GameState): GameState {
  const stempel = gueltigerSponsorStempel(gameState);
  if (!stempel || !istTopfVersion(stempel.version) || stempel.notbremse) return gameState;
  const sterneNotbremse = stempel.version === "sterne" && sponsorSterneSchalter() === "aus-sofort";
  if (sponsorRegelSchalter() !== "aus-sofort" && !sterneNotbremse) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorRegel: { ...stempel, notbremse: true } } };
}

/**
 * Der am Stichtag eingefrorene Erwartungsrang des Teams (ungerundet), sonst `null`. DERSELBE Anker, den der Vorstand
 * (`computeTeamExpectation`) und der Sponsor lesen: nach dem Stichtag aendert ein Kader-Umbau die Erwartung nicht mehr.
 */
export function sponsorAnkerFuer(gameState: SponsorRegelQuelle, teamId: string): number | null {
  const s = gueltigerSponsorStempel(gameState);
  if (!s || !istTopfVersion(s.version)) return null;
  const e = s.eingefroren?.teams?.[teamId]?.erwartungsrang;
  return typeof e === "number" && Number.isFinite(e) ? e : null;
}

/** Gilt in dieser Saison der Liga-Faktor fuer alle Einnahmen (Chris 07.12.)? */
export function einnahmenFaktorAktiv(gameState: SponsorRegelQuelle): boolean {
  const s = gueltigerSponsorStempel(gameState);
  return Boolean(s && istTopfVersion(s.version) && s.einnahmenFaktor === "alle");
}

type FaktorQuelle = SponsorRegelQuelle & { seasonState?: { seasonEconomyFactors?: Array<{ factor?: number }> | null } | null };

/**
 * DER FAKTOR DER SAISON AUF ALLE EINNAHMEN (Chris, 07.12.: „wenn wir eine Season haben mit 0,8 Sponsor Faktor ist ja der sinn das im Grunde wenn
 * man keine Gegenmaßnahmen trifft die Liga um 20% weniger Wert ist … das trifft sponsoren aber auch Arena, marketing etc“). 1 ohne die Regel.
 * Grundwert des Stempels x Liga-Faktor der Saison (`seasonEconomyFactors[0]`): Sponsor voll, Arena und Marketing mit ihrer Elastizitaet
 * (Chris 07.12.: „trifft die bereiche unterschiedlich“), Medaillen nie („Medaillen geben immer den gleichen wert und sind konstant!“).
 */
export function einnahmenFaktorFuer(gameState: FaktorQuelle, bereich: "sponsor" | "arena" | "marketing" = "sponsor"): number { // @stellschraube wirtschaft.konjunktur
  if (!einnahmenFaktorAktiv(gameState)) return 1;
  const f = (gameState as { seasonState?: { seasonEconomyFactors?: Array<{ factor?: number }> | null } | null })?.seasonState?.seasonEconomyFactors?.[0]?.factor;
  const roh = typeof f === "number" && Number.isFinite(f) && f > 0 ? f : 1;
  const F = (gueltigerSponsorStempel(gameState)?.saisonfaktor ?? 1) * roh;
  // Stempel weltBoerse (20.12., Chris): Sponsor 1:1, Zuschauer und Tickets 0,5 (Fans sind treu), Marketing nach unten 2,0 (Firmen streichen
  // zuerst das Werbebudget) und nach oben 1,0 (im Boom nur vorsichtig mehr). Merch und Fanartikel haben im Spiel keine eigene Einnahme, sie stecken im Marketing.
  if (weltBoerseFuer(gameState as RegelStempelQuelle) === "neu") {
    const eNeu = bereich === "arena" ? WELT_BOERSE_ELASTIZITAET.arena : bereich === "marketing" ? (F < 1 ? WELT_BOERSE_ELASTIZITAET.marketingRunter : WELT_BOERSE_ELASTIZITAET.marketingHoch) : 1;
    return Math.round(Math.max(0, 1 + eNeu * (F - 1)) * 1e6) / 1e6;
  }
  const e = bereich === "sponsor" ? 1 : gueltigerSponsorStempel(gameState)?.einnahmenElastizitaet?.[bereich] ?? LIGA_FAKTOR_ELASTIZITAET[bereich];
  return Math.round((1 + e * (F - 1)) * 1e6) / 1e6;
}
