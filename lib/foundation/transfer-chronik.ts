/**
 * TRANSFERCHRONIK UND MINI-GuV (19.12., Scheibe CH1, Mockup `public/mockups/transferchronik-guv-19-12.html`): die reinen Rechenstellen
 * hinter dem Reiter Transfers der Team-Seite, ohne React. Reine Anzeige, kein Stempel.
 *
 * EINE RECHENSTELLE (gezeigt = gebucht):
 *  - Zu- und Abgaenge je Saison: `transferZeilen` (Ledger `transferHistory`), Farbskala `transferFarbSkala` je Saison.
 *  - Mini-GuV je Saison: `buildKontoauszuege` (`lib/finance/kontoauszug.ts`), dieselben Ledger wie Finanzseite und GuV; die Zeilen werden nur zu
 *    Gruppen zusammengefasst, es wird nichts neu gerechnet oder gebucht.
 *  - Kasse = `team.cash`. Die Kasse frueherer Saisonenden ist `team.cash` minus die Salden der spaeteren Saisons (rueckwaerts), damit die letzte
 *    Zahl immer die Kasse des Spielstands ist.
 *
 * KEINE ERFINDUNG: Handgeld steht seit H1 als eigene Zeile (nur mit Stempel `handgeldRegel`); Ausbildungsanteil und Reputationsanteil gibt es im Spielstand (noch) nicht und stehen hier nicht. Fremde Teams
 * zeigen nur oeffentliche Zahlen (Ablösen), nie Kasse oder Betriebsergebnis (Nebel). Schatten-Klubs und Kontinent-Filter kommen spaeter;
 * `Herkunft` ist dafuer die Stelle (heute `oly` = Team unserer Olympiade, `ohne` = freier Markt oder Draft).
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { fensterWort } from "@/lib/foundation/wechsel-wege";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildKontoauszuege, type KontoauszugArt } from "@/lib/finance/kontoauszug";
import { baueBuchungsKontext, bucheTransferEintrag } from "@/lib/season/transferbilanz-buchung";
import { mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { sponsorCashStand } from "@/lib/sponsors/sponsor-cash-stand";
import { ligageldAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import { vormerkAnzeigeFuer, type VormerkAnzeige } from "@/lib/market/vormerk-anzeige";
import {
  transferFarbSkala,
  transferZeilen,
  type TransferFarbSkala,
  type TransferZeile,
} from "@/lib/foundation/team-seiten-ansichten";

/* ------------------------------------------------------------------------------------------------ Gruppen der Mini-GuV */

export type GuvGruppeId =
  | "tvgeld"
  | "sponsoren"
  | "arena"
  | "preisgeld"
  | "abloeseVerkauf"
  | "kredite"
  | "sonstiges"
  | "gehaelter"
  | "abloeseKauf"
  | "handgeld"
  | "kaderaufbau"
  | "gebaeude"
  | "scouting";

export type GuvBlock = "ein" | "aus";

export const GUV_GRUPPEN: Record<GuvGruppeId, { label: string; block: GuvBlock; hover: string }> = {
  tvgeld: { label: "TV-Gelder", block: "ein", hover: "Die TV-Gelder der Liga (Sockel und Leistung). Sie zahlt die Liga, nicht der Sponsor." },
  sponsoren: { label: "Sponsoren", block: "ein", hover: "Sponsorzahlungen, Sponsorentermine und die Sponsor-Abrechnung zum Saisonende. In älteren Spielen gehört auch die Rangprämie dazu." },
  arena: { label: "Arena, Marketing, Gebäude", block: "ein", hover: "Tickets, Dauerkarten, Marketing und die Einnahmen der Gebäude." },
  preisgeld: { label: "Preisgeld und Prämien", block: "ein", hover: "Medaillen, Farb-Meister, Vorstandsziele, Siegprämien und der Apron-Ausgleich." },
  abloeseVerkauf: { label: "Ablösen (Verkauf)", block: "ein", hover: "Summe der Erlöse aus der Tafel Abgänge, inklusive Vertragsende." },
  kredite: { label: "Kredite, Zinsen, Notfall-Kasse", block: "ein", hover: "Aufnahme und Rückzahlung von Krediten, Zinsen auf die Kasse und die Notfall-Kasse der KI, netto." },
  sonstiges: { label: "Sonstiges", block: "ein", hover: "Alles, was keiner anderen Zeile zugeordnet ist." },
  gehaelter: { label: "Gehälter", block: "aus", hover: "Gehälter des Kaders über die Saison. Niedrig ist gut." },
  abloeseKauf: { label: "Ablösen (Kauf)", block: "aus", hover: "Summe der Ablösen aus der Tafel Zugänge." },
  handgeld: { label: "Handgeld", block: "aus", hover: "Einmalige Zahlung bei der Unterschrift, zusätzlich zur Ablöse. Es kommt nicht zurück und zählt über die Vertragslaufzeit verteilt zur Luxussteuer-Basis." },
  kaderaufbau: { label: "Kaderaufbau", block: "aus", hover: "Startkader der ersten Saison, bezahlt aus dem Startbudget. Kein Transfer im engeren Sinn und nicht im Ergebnis: die Kasse zum Saisonstart ist danach gerechnet." },
  gebaeude: { label: "Gebäude und Ausbau", block: "aus", hover: "Bau, Wartung und Unterhalt der Gebäude und der Arena-Ausbau." },
  scouting: { label: "Scouting-Aufträge", block: "aus", hover: "Gebühren für bezahlte Scouting-Aufträge." },
};

export const GUV_REIHENFOLGE: readonly GuvGruppeId[] = [
  "tvgeld", "sponsoren", "arena", "preisgeld", "abloeseVerkauf", "kredite", "sonstiges",
  "gehaelter", "abloeseKauf", "handgeld", "kaderaufbau", "gebaeude", "scouting",
];

/** Jede Kontoauszug-Art genau einer Gruppe; neue Arten brechen hier den Typ-Check und werden so nicht verschluckt. */
const GRUPPE_VON_ART: Record<KontoauszugArt, GuvGruppeId> = {
  startkasse: "sonstiges",
  kaderaufbau: "kaderaufbau",
  transfer_kauf: "abloeseKauf",
  handgeld: "handgeld",
  transfer_verkauf: "abloeseVerkauf",
  // Raten der Ablöse: je nach Vorzeichen Kauf (Käufer zahlt) oder Verkauf (Verkäufer erhält), siehe `gruppeVonZeile`.
  abloese_rate: "abloeseKauf",
  // Klauseln (S7/S8): wer zahlt, bucht auf die Kauf-Seite; wer erhaelt (Weiterverkaufsanteil, Bonus), auf die Verkauf-Seite (siehe `kontoJeSaison`).
  weiterverkauf_anteil: "abloeseKauf",
  einsatz_bonus: "abloeseKauf",
  einsatz_praemie: "gehaelter",
  gehalt_zuschuss: "gehaelter",
  vertragsende_abloese: "abloeseVerkauf",
  klubgespraech_geld: "sonstiges",
  freundschaftsspiel: "sonstiges",
  leihe_geld: "sonstiges",
  sponsor: "sponsoren",
  gehalt_und_sponsor_saisonende: "sponsoren",
  gehalt_spieltag: "gehaelter",
  // Raten aufgeloester Vertraege: ausgezahltes Restgehalt.
  abfindung_rate_spieltag: "gehaelter",
  leiden_behandlung_spieltag: "gehaelter",
  sponsor_basis_spieltag: "sponsoren",
  tv_geld_spieltag: "sponsoren",
  tv_korrektur_spieltag: "sponsoren",
  rang_abschlag_spieltag: "sponsoren",
  rang_schlussausgleich: "sponsoren",
  gebaeude_einnahme_spieltag: "arena",
  gebaeude_unterhalt_spieltag: "gebaeude",
  marketing_spieltag: "arena",
  reisekosten: "sonstiges",
  reisetopf: "sonstiges",
  strafe_karte: "sonstiges",
  strafe_einbehalt: "sonstiges",
  strafen_topf: "sonstiges",
  scouting_auftrag_spieltag: "scouting",
  tickets_spieltag: "arena",
  dauerkarten: "arena",
  arena_ausbau: "gebaeude",
  medaillen: "preisgeld",
  farb_meister: "preisgeld",
  kredit_zins_spieltag: "kredite",
  strafzins_spieltag: "kredite",
  guthabenzins_spieltag: "kredite",
  kredit_tilgung_spieltag: "kredite",
  kredit_eingang_spieltag: "kredite",
  kredit_aufnahme: "kredite",
  kredit_vergabe: "kredite",
  kredit_rate_saisonende: "kredite",
  kredit_abloesung: "kredite",
  gebaeude_bau: "gebaeude",
  gebaeude_rueckbau: "gebaeude",
  gebaeude_wartung: "gebaeude",
  gebaeude_unterhalt_saisonende: "gebaeude",
  gebaeude_einnahme_saisonende: "arena",
  sponsor_ereignis: "sponsoren",
  ereignis: "sonstiges",
  marketing_aktion: "sonstiges",
  vorschuss_rate: "sonstiges",
  apron: "preisgeld",
  vorstandsziele: "preisgeld",
  vorstand_praemien: "preisgeld",
  notfall_kasse: "kredite",
};

type GruppenSumme = Record<GuvGruppeId, number>;

const leereSumme = (): GruppenSumme =>
  Object.fromEntries(GUV_REIHENFOLGE.map((id) => [id, 0])) as GruppenSumme;

const r2 = (x: number) => Math.round(x * 100) / 100;

/* ------------------------------------------------------------------------------------------------ Typen */

export type ChronikGuvZeile = {
  id: GuvGruppeId;
  label: string;
  hover: string;
  block: GuvBlock;
  /** In der Ausgaben-Hälfte als positive Zahl (Ausgabe), in der Einnahmen-Hälfte mit Vorzeichen. */
  wert: number;
  /** Vergleichswerte aller Teams derselben Saison (nur eigenes Team, sonst leer); Grundlage der Stufenfarbe. */
  pool: number[];
};

export type ChronikGuv = {
  ein: ChronikGuvZeile[];
  aus: ChronikGuvZeile[];
  einSumme: number;
  ausSumme: number;
  ergebnis: number;
  /** Kaderaufbau aus dem Startbudget (nur Saison 1), steht neben dem Ergebnis, nicht darin. */
  kaderaufbau: number;
  /** Vergleichswerte aller Teams der Saison für Ergebnis und Kasse. */
  poolErgebnis: number[];
  poolKasse: number[];
};

export type ChronikSaison = {
  /** `null` = Summe aller Saisons. */
  seasonId: string | null;
  nr: number;
  laufend: boolean;
  /** „ST 9“ bei der laufenden Saison. */
  spieltagText: string | null;
  zeilen: TransferZeile[];
  skala: TransferFarbSkala;
  /** Nur beim eigenen Team: Kasse und Betriebsergebnis. Fremde Teams zeigen nur die öffentlichen Ablösen. */
  guv: ChronikGuv;
  kasseEnde: number | null;
  kasseStart: number | null;
  zugaenge: number;
  abgaenge: number;
  /** Ablöse-Saldo (Erlöse minus Ablösen), für fremde Teams die einzige Ergebniszahl. */
  transferSaldo: number;
  /**
   * VORGEMERKT (19.12., Stempel `transferImmer`): nur die laufende Saison des EIGENEN Teams, nur wenn Käufe oder Verkäufe vorgemerkt sind.
   * Eigene, abgesetzte Zeilen: sie stehen in keiner Summe und nicht in der Mini-GuV (gebucht ist noch nichts). Fremde Teams: nie (Nebel).
   */
  vorgemerkt: VormerkAnzeige | null;
};

export type Herkunft = "alle" | "oly" | "ohne";

/* ------------------------------------------------------------------------------------------------ Hilfen */

export function saisonNr(seasonId: string | null | undefined): number {
  const n = /(\d+)$/.exec(seasonId ?? "");
  return n ? Number(n[1]) : 0;
}

/** Art des Wechsels in Worten wie im Mockup (Draft, Kauf, Ablösefrei, Verkauf, Vertragsende). */
export function chronikArt(z: Pick<TransferZeile, "art" | "weg" | "vonAn" | "abloese">): "Draft" | "Kauf" | "Ablösefrei" | "Verkauf" | "Vertragsende" {
  if (z.art === "vertragsende") return "Vertragsende";
  if (z.art === "abgang") return "Verkauf";
  if (z.weg === "Draft") return "Draft";
  if (z.abloese <= 0 && !z.vonAn.teamId) return "Ablösefrei";
  return "Kauf";
}

export const ART_HOVER: Record<ReturnType<typeof chronikArt>, string> = {
  Draft: "Draft oder Startkader: der Startkader der ersten Saison wird aus dem Startbudget zusammengestellt, Draft-Verträge laufen ein Jahr mit Vorrecht.",
  Kauf: "Kauf mit Ablöse an den abgebenden Verein.",
  "Ablösefrei": "Spieler ohne Vertrag: keine Ablöse.",
  Verkauf: "Verkauf an einen anderen Verein oder den Markt.",
  Vertragsende: "Der Vertrag ist ausgelaufen: ablösefrei weg, ohne Erlös.",
};

/** Wann gebucht: Vor Saison, Saisonmitte (Fenster nach der Hälfte), Nach Saison, sonst der Spieltag. */
export function chronikFenster(
  z: Pick<TransferZeile, "spieltag" | "phaseText" | "weg" | "art">,
  mitteSpieltag: number | null,
): string {
  return fensterWort({ spieltag: z.spieltag, phase: z.phaseText, draft: z.weg === "Draft", vertragsende: z.art === "vertragsende" }, mitteSpieltag);
}

/** Sortierwert für „Fenster“ innerhalb einer Saison (Vor < Spieltage < Nach), mit der Saison vorn. */
export function chronikFensterSortierwert(z: Pick<TransferZeile, "saisonId" | "spieltag" | "art" | "phaseText" | "weg">): number {
  const p = z.phaseText.toLowerCase();
  const nach = z.art === "vertragsende" || p.includes("season_end") || p.includes("sell_phase");
  const vor = z.weg === "Draft" || p.includes("draft") || z.spieltag == null || z.spieltag <= 1;
  const innen = nach ? 99 : vor ? 0 : (z.spieltag ?? 0);
  return saisonNr(z.saisonId) * 100 + innen;
}

/* ------------------------------------------------------------------------------------------------ Kontoauszug je Team und Saison */

type KontoJeSaison = Map<string /* teamId */, Map<string /* seasonId */, GruppenSumme>>;

const kontoCache = new WeakMap<GameState, KontoJeSaison>();

function kontoJeSaison(gameState: GameState): KontoJeSaison {
  const hit = kontoCache.get(gameState);
  if (hit) return hit;
  const auszuege = buildKontoauszuege(gameState);
  const out: KontoJeSaison = new Map();
  for (const [teamId, a] of auszuege) {
    const jeSaison = new Map<string, GruppenSumme>();
    for (const z of a.zeilen) {
      if (z.art === "startkasse") continue;
      const summe = jeSaison.get(z.seasonId) ?? jeSaison.set(z.seasonId, leereSumme()).get(z.seasonId)!;
      summe[(z.art === "abloese_rate" || z.art === "weiterverkauf_anteil" || z.art === "einsatz_bonus") && z.betrag > 0 ? "abloeseVerkauf" : GRUPPE_VON_ART[z.art]] += z.betrag;
    }
    // TV-Gelder stecken in den Sponsor-Buchungen: in der laufenden Saison werden sie als eigene Zeile herausgeschnitten (dieselbe Rechnung wie die Finanzen).
    const jetzt = jeSaison.get(gameState.season.id);
    if (jetzt && ligageldAktiv(gameState)) {
      const tv = sponsorCashStand(gameState, teamId).tv?.aufKonto ?? 0;
      jetzt.tvgeld += tv;
      jetzt.sponsoren -= tv;
    }
    out.set(teamId, jeSaison);
  }
  kontoCache.set(gameState, out);
  return out;
}

/** Ablöse-Saldo (Erlöse minus Ablösen) über Transferzeilen. Kaderaufbau (Startkader, Startphase) ist kein Transfer und zählt nicht mit. */
function transferSaldoVon(zeilen: readonly TransferZeile[]): number {
  const echte = zeilen.filter((z) => !z.kaderaufbau);
  const kauf = echte.filter((z) => z.art === "zugang").reduce((a, z) => a + z.abloese, 0);
  const verkauf = echte.filter((z) => z.art !== "zugang").reduce((a, z) => a + (z.netto ?? z.abloese), 0);
  return r2(verkauf - kauf);
}

/** Alle Buchungen der Saison, auch der Kaderaufbau (so bewegt sich die Kasse). */
const saldoVon = (s: GruppenSumme) => GUV_REIHENFOLGE.reduce((a, id) => a + s[id], 0);
/** Das Ergebnis der Saison: ohne Kaderaufbau (Startkader aus dem Startbudget, Chris 18.11.: kein Transfer). */
const ergebnisVon = (s: GruppenSumme) => saldoVon(s) - s.kaderaufbau;

/** Alle Saisons, die in Transfers oder Ledgern vorkommen, plus die laufende; aufsteigend. */
function saisonIds(gameState: GameState, konto: KontoJeSaison): string[] {
  const ids = new Set<string>();
  if (gameState.season?.id) ids.add(gameState.season.id);
  for (const t of gameState.transferHistory ?? []) if (t.seasonId) ids.add(t.seasonId);
  for (const jeSaison of konto.values()) for (const id of jeSaison.keys()) ids.add(id);
  return [...ids].sort((a, b) => saisonNr(a) - saisonNr(b));
}

/** Ids der Käufe und Verkäufe, die Kaderaufbau sind (Fenster vor Saison 1, Startbudget): die Chronik nennt sie „Draft“. */
function kaderaufbauIds(gameState: GameState): Set<string> {
  const historie = gameState.transferHistory ?? [];
  const kontext = baueBuchungsKontext(historie, gameState.season?.matchdayIds?.length ?? null);
  const ids = new Set<string>();
  for (const e of historie) {
    // Die Pause zur Saisonmitte ist auch in Saison 1 ein echtes Transferfenster: Kaderaufbau ist in der Chronik nur, was vor dem ersten Spieltag lag.
    const vorDemStart = (spieltagNummer(e.matchdayId) || 1) <= 1;
    if (vorDemStart && (e.transferType === "buy" || e.transferType === "sell") && bucheTransferEintrag(e, kontext).art === "kaderaufbau") ids.add(e.id);
  }
  return ids;
}

/* ------------------------------------------------------------------------------------------------ Aufbau */

function baueGuv(
  summe: GruppenSumme,
  pools: Map<GuvGruppeId, number[]>,
  poolErgebnis: number[],
  poolKasse: number[],
  eigen: boolean,
  nurTransfer: { kauf: number; verkauf: number },
  sponsorName: { label: string; hover: string },
): ChronikGuv {
  const ein: ChronikGuvZeile[] = [];
  const aus: ChronikGuvZeile[] = [];
  for (const id of GUV_REIHENFOLGE) {
    if (id === "kaderaufbau") continue;
    const g = GUV_GRUPPEN[id];
    // Fremde Teams: nur die öffentlichen Ablösen (aus den Transferzeilen, nicht aus dem Kontoauszug).
    const roh = eigen ? summe[id] : id === "abloeseVerkauf" ? nurTransfer.verkauf : id === "abloeseKauf" ? -nurTransfer.kauf : 0;
    const wert = r2(g.block === "aus" ? -roh : roh);
    if (wert === 0) continue;
    const name = id === "sponsoren" ? sponsorName : g;
    const zeile: ChronikGuvZeile = {
      id, label: name.label, hover: name.hover, block: g.block, wert,
      pool: eigen ? (pools.get(id) ?? []) : [],
    };
    (g.block === "ein" ? ein : aus).push(zeile);
  }
  const einSumme = r2(ein.reduce((a, z) => a + z.wert, 0));
  const ausSumme = r2(aus.reduce((a, z) => a + z.wert, 0));
  return { ein, aus, einSumme, ausSumme, ergebnis: r2(einSumme - ausSumme), kaderaufbau: eigen ? r2(-summe.kaderaufbau) : 0, poolErgebnis: eigen ? poolErgebnis : [], poolKasse: eigen ? poolKasse : [] };
}

/**
 * Die Chronik eines Teams: eine Saison je Eintrag (aufsteigend) und als letzter Eintrag die Summe aller Saisons (`seasonId: null`).
 * `eigen` = Kasse und Betriebsergebnis sichtbar (eigenes Team); sonst nur öffentliche Ablösen.
 */
export function baueTransferChronik(gameState: GameState, teamId: string, eigen: boolean): ChronikSaison[] {
  const konto = kontoJeSaison(gameState);
  const ids = saisonIds(gameState, konto);
  const aktuell = gameState.season?.id ?? null;

  // Kasse am Ende jeder Saison, rückwärts von `team.cash` (alle Teams, für die Vergleichsfarbe).
  const kasseEnde = new Map<string /* teamId */, Map<string /* seasonId */, number>>();
  for (const team of gameState.teams) {
    const m = new Map<string, number>();
    let stand = team.cash ?? 0;
    for (let i = ids.length - 1; i >= 0; i -= 1) {
      m.set(ids[i]!, r2(stand));
      const s = konto.get(team.teamId)?.get(ids[i]!);
      stand -= s ? saldoVon(s) : 0;
    }
    kasseEnde.set(team.teamId, m);
  }

  const aufbau = kaderaufbauIds(gameState);
  // Name der Sponsor-Zeile: ohne Rang-Prämien heißt sie nur „Sponsor"; in abgelaufenen Saisons mit Ligageld stecken die TV-Gelder noch mit darin.
  const ohneRang = sponsorOhneRangGilt(gameState);
  const mitTv = ligageldAktiv(gameState);
  const sponsorNameFuer = (laufendeSaison: boolean): { label: string; hover: string } => {
    if (mitTv && !laufendeSaison) return { label: "Sponsor und TV-Gelder", hover: "Sponsor-Zahlungen und TV-Gelder der Liga, in abgelaufenen Saisons zusammen gebucht." };
    if (ohneRang) return { label: "Sponsor", hover: "Sockel, Sonderziele, Farb-Partner und Sponsorentermine." };
    return GUV_GRUPPEN.sponsoren;
  };
  const jeSaison: ChronikSaison[] = ids.map((seasonId) => {
    const zeilen = transferZeilen(gameState, teamId, seasonId).map((z) => (aufbau.has(z.id) ? { ...z, kaderaufbau: true, weg: z.art === "zugang" ? "Draft" : z.weg } : z));
    const skala = transferFarbSkala(gameState, seasonId);
    const summe = konto.get(teamId)?.get(seasonId) ?? leereSumme();
    const pools = new Map<GuvGruppeId, number[]>();
    const poolErgebnis: number[] = [];
    const poolKasse: number[] = [];
    if (eigen) {
      for (const team of gameState.teams) {
        const s = konto.get(team.teamId)?.get(seasonId) ?? leereSumme();
        poolErgebnis.push(r2(ergebnisVon(s)));
        poolKasse.push(kasseEnde.get(team.teamId)?.get(seasonId) ?? 0);
        for (const id of GUV_REIHENFOLGE) {
          const roh = GUV_GRUPPEN[id].block === "aus" ? -s[id] : s[id];
          if (id === "kaderaufbau") continue;
          (pools.get(id) ?? pools.set(id, []).get(id)!).push(r2(roh));
        }
      }
    }
    const kauf = zeilen.filter((z) => z.art === "zugang").reduce((a, z) => a + z.abloese, 0);
    const verkauf = zeilen.filter((z) => z.art !== "zugang").reduce((a, z) => a + (z.netto ?? z.abloese), 0);
    const guv = baueGuv(summe, pools, poolErgebnis, poolKasse, eigen, { kauf, verkauf }, sponsorNameFuer(seasonId === aktuell));
    const ende = kasseEnde.get(teamId)?.get(seasonId) ?? null;
    const laufend = seasonId === aktuell && !gameState.season?.isCompleted;
    const vormerk = eigen && laufend ? vormerkAnzeigeFuer(gameState, teamId) : null;
    return {
      seasonId,
      nr: saisonNr(seasonId),
      laufend,
      vorgemerkt: vormerk && vormerk.kaeufe.length + vormerk.verkaeufe.length > 0 ? vormerk : null,
      spieltagText: seasonId === aktuell && gameState.season?.currentMatchday ? `ST ${gameState.season.currentMatchday}` : null,
      zeilen,
      skala,
      guv,
      kasseEnde: eigen ? ende : null,
      kasseStart: eigen && ende != null ? r2(ende - ergebnisVon(summe)) : null,
      zugaenge: zeilen.filter((z) => z.art === "zugang").length,
      abgaenge: zeilen.filter((z) => z.art !== "zugang").length,
      transferSaldo: transferSaldoVon(zeilen),
    };
  });

  // Summe aller Saisons
  const gesamt = leereSumme();
  for (const seasonId of ids) {
    const s = konto.get(teamId)?.get(seasonId);
    if (s) for (const id of GUV_REIHENFOLGE) gesamt[id] += s[id];
  }
  const alleZeilen = jeSaison.flatMap((s) => s.zeilen);
  const kauf = alleZeilen.filter((z) => z.art === "zugang").reduce((a, z) => a + z.abloese, 0);
  const verkauf = alleZeilen.filter((z) => z.art !== "zugang").reduce((a, z) => a + (z.netto ?? z.abloese), 0);
  const erste = jeSaison[0];
  const letzte = jeSaison[jeSaison.length - 1];
  const summeEintrag: ChronikSaison = {
    seasonId: null,
    nr: 0,
    laufend: false,
    spieltagText: null,
    zeilen: alleZeilen,
    skala: transferFarbSkala(gameState, aktuell),
    guv: baueGuv(gesamt, new Map(), [], [], eigen, { kauf, verkauf }, sponsorNameFuer(ids.every((id) => id === aktuell))),
    kasseEnde: eigen ? (letzte?.kasseEnde ?? null) : null,
    kasseStart: eigen ? (erste?.kasseStart ?? null) : null,
    zugaenge: alleZeilen.filter((z) => z.art === "zugang").length,
    abgaenge: alleZeilen.filter((z) => z.art !== "zugang").length,
    transferSaldo: transferSaldoVon(alleZeilen),
    vorgemerkt: null,
  };
  return [...jeSaison, summeEintrag];
}

/** Mitte-Spieltag fürs Fenster-Etikett, einmal je Spielstand lesbar. */
export function chronikMitteSpieltag(gameState: GameState): number | null {
  return mittelSpieltagNummer(gameState);
}

/** Herkunft eines Wechsels: Team unserer Olympiade oder ohne Verein (freier Markt, Draft). */
export function herkunftVon(z: Pick<TransferZeile, "vonAn">, teamIds: ReadonlySet<string>): Exclude<Herkunft, "alle"> {
  return z.vonAn.teamId && teamIds.has(z.vonAn.teamId) ? "oly" : "ohne";
}
