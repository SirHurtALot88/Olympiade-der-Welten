/**
 * Finanzkonzept V2, Stufe 0: Kontoauszug je Team — NUR LESEN.
 *
 * Jede Zeile kommt aus einem Ledger, das es schon gibt (Transferverlauf, Sponsor-Auszahlungslog,
 * Apron-Log, Vorstandsziel-Log, Notfall-Kasse). Es wird nichts neu gebucht, die GuV
 * (`season-end-guv.ts`) bleibt unveraendert; der Kontoauszug ist die Zeilen-Sicht auf dieselben Quellen.
 *
 * Jede Zeile traegt Saison, Spieltag (soweit das Ledger ihn kennt; sonst die Phase), Art, Quelle und
 * Betrag mit Vorzeichen (+ Zufluss, - Abfluss). Heute fallen Sponsor, Gehalt, Apron und Ziele am
 * Saisonende an (Phase `season_end`); in Saisons mit Stempel `finanzenJeSpieltag` (22.11.) kommen Gehalt,
 * Sponsor-Basis und Gebaeude je Spieltag als Zeilen der Phase `saison` hinzu, ohne dass sich dieses Format aendert.
 */

import { gemerkt } from "@/lib/foundation/rechen-merker";
import schattenTeamsJson from "@/data/source/schatten-teams.json";
import type { GameState } from "@/lib/data/olyDataTypes";
import { ligageldAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { barBezahltBeiKauf, gebuchteRaten, verkaeuferBetrag } from "@/lib/finance/abloese-raten";
import { gebuchteKlauseln } from "@/lib/finance/klauseln-buchung";
import { baueBuchungsKontext, bucheTransferEintrag } from "@/lib/season/transferbilanz-buchung";
import {
  apronText, baueSpielerNamen, baueTeamNamen, gebaeudeName, notfallKasseText, sponsorAuszahlungText, transferZeilenText,
} from "@/lib/finance/kontoauszug-texte";
import { REISE_STUFEN } from "@/lib/reisen/reisen-kern";

const KLUB_NAMEN = new Map((schattenTeamsJson as { teams: Array<{ id: string; name: string }> }).teams.map((t) => [t.id, t.name]));
const klubName = (id: string): string => KLUB_NAMEN.get(id) ?? "einen Auslandsklub";

export type KontoauszugArt =
  /** Startkasse des Teams beim Anlegen des Spiels (Startbudget + Staffel-Aufschlag + Kader-Zuschlag), einmalig in Saison 1. */
  | "startkasse"
  /** Ereignis-Brief (22.12., Stempel `ereignisse`): Ausgabe an die Stadt, gebucht bei der Antwort. */
  | "ereignis"
  /** Marketing-Aktion (Sponsorenabend, Gesicht der Stadt …): eigene Art, steht im Ereignisbuch. */
  | "marketing_aktion"
  /** Zurueckgeflossene Raten eines Vorschusses (Finanzierung, nicht GuV). */
  | "vorschuss_rate"
  /** Saison 1: Draft/Startkader aus dem Startbudget (Kauf negativ, Verkauf vor Spieltag 1 positiv) — kein Transfer. */
  | "kaderaufbau"
  | "transfer_kauf"
  /** Handgeld bei Unterschrift (H1, Stempel `handgeldRegel`): einmalig zusaetzlich zur Ablöse. */
  | "handgeld"
  | "transfer_verkauf"
  /** Rate einer Ablöse (Stempel `abloeseRaten`): Kaeufer −, Verkaeufer +, gebucht zur Saisonmitte; die Anzahlung steht als `transfer_kauf`/`transfer_verkauf`. */
  | "abloese_rate"
  /** Rate eines aufgeloesten Vertrags (Stempel `vertragAufloesen`), je Spieltag. */
  | "abfindung_rate_spieltag"
  | "leiden_behandlung_spieltag"
  /** Zinsen auf die Kasse (Stempel `zinsen`), je Spieltag. */
  | "strafzins_spieltag"
  | "guthabenzins_spieltag"
  /** Klauseln (Stempel `verhandlungKlauseln`): Weiterverkaufsanteil (Gewinn-Anteil an den frueheren Verkaeufer), Einsatz-Bonus (an den Verkaeufer), Einsatzpraemie (an den Spieler, Senke). */
  | "weiterverkauf_anteil"
  | "einsatz_bonus"
  | "einsatz_praemie"
  /** Verhandlungstisch: der abgebende Klub traegt je Spieltag einen Teil des Gehalts (Zahler −, neuer Klub +). */
  | "gehalt_zuschuss"
  | "vertragsende_abloese"
  /** Geld aus einem Klubgespräch bzw. rund um eine Leihe (Ledger `klubZahlungen`): Zahler −, Empfänger +. */
  /** Eintrittsgeld eines Freundschaftsspiels (Stempel `klubAbmachungen`): neues Geld, steht in den Plan-Einnahmen der Geldregel. */
  | "freundschaftsspiel"
  | "klubgespraech_geld"
  | "leihe_geld"
  | "sponsor"
  | "gehalt_und_sponsor_saisonende"
  | "gehalt_spieltag"
  | "sponsor_basis_spieltag"
  /** TV-Geld je Spieltag (22.12., Stempel `tvGeldSpieltag`): der TV-Anteil als eigene Zeile, am letzten Spieltag zusaetzlich die Korrektur auf den Anspruch nach Endtabelle. */
  | "tv_geld_spieltag"
  | "tv_korrektur_spieltag"
  | "rang_abschlag_spieltag"
  | "rang_schlussausgleich"
  | "gebaeude_einnahme_spieltag"
  | "gebaeude_unterhalt_spieltag"
  | "marketing_spieltag"
  /** Auswärtsfahrt (28.12., Teil `reisen`) und Rückzahlung aus dem Reisetopf der Liga; je Liga zusammen null. */
  | "reisekosten"
  | "reisetopf"
  | "strafe_karte"
  | "strafe_einbehalt"
  | "strafen_topf"
  /** Scouting-Aufträge (13.12.): Gebühr je Spieltag für jeden bezahlten Auftrag (der erste ist gratis). */
  | "scouting_auftrag_spieltag"
  | "tickets_spieltag"
  | "dauerkarten"
  | "arena_ausbau"
  | "medaillen"
  | "farb_meister"
  | "kredit_zins_spieltag"
  | "kredit_tilgung_spieltag"
  | "kredit_eingang_spieltag"
  /** Kreditaufnahme (Kreditnehmer +, Team-Verleiher: `kredit_vergabe` -). */
  | "kredit_aufnahme"
  | "kredit_vergabe"
  /** Saisonende-Rate eines Kredits (Kreditnehmer -, Team-Verleiher +) bzw. vorzeitige Abloesung. */
  | "kredit_rate_saisonende"
  | "kredit_abloesung"
  /** Gebaeudebau: Baubeginn (mit Bauzeit) bzw. sofortiger Ausbau, Rueckbau (Erstattung), Wartung, Betrieb am Saisonende. */
  | "gebaeude_bau"
  | "gebaeude_rueckbau"
  | "gebaeude_wartung"
  | "gebaeude_unterhalt_saisonende"
  | "gebaeude_einnahme_saisonende"
  /** Sponsorentermin bzw. Sponsor-Ereignis waehrend der Saison (sofort verrechnet). */
  | "sponsor_ereignis"
  | "apron"
  | "vorstandsziele"
  | "vorstand_praemien"
  | "notfall_kasse";

export type KontoauszugZeile = {
  seasonId: string;
  /** Spieltag-ID, soweit das Ledger sie fuehrt; sonst null. */
  matchdayId: string | null;
  /** Phase: "kaufphase" (Transfer vor Spieltag 1), "saison" (Spieltag), "saisonende" (Abrechnung). */
  phase: "kaufphase" | "saison" | "saisonende" | "unbekannt";
  art: KontoauszugArt;
  /** Ledger, aus dem die Zeile stammt (Feldname im Spielstand). */
  quelle: string;
  /** Kurzbeschreibung (Spieler, Komponente, Quelle). */
  text: string;
  /** Betrag mit Vorzeichen in C. */
  betrag: number;
  /** Zeitstempel des Ledger-Eintrags, soweit vorhanden (nur zur Sortierung). */
  zeit: string | null;
};

export type TeamKontoauszug = {
  teamId: string;
  zeilen: KontoauszugZeile[];
  /** Startkasse (nur wenn der Auszug Saison 1 bzw. alle Saisons umfasst, sonst 0); steht auch als Zeile `startkasse`. */
  startkasse: number;
  /** Zufluss/Abfluss/Saldo zaehlen nur Bewegungen, nicht die Startkasse. Kasse = `startkasse + saldo` (bei Auszug ueber alle Saisons). */
  summeZufluss: number;
  summeAbfluss: number;
  saldo: number;
  /** Saldo je Art. */
  jeArt: Partial<Record<KontoauszugArt, number>>;
};

function r2(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Zeilen aller Teams in einem Durchlauf (ein Pass ueber die Ledger, nicht einer je Team). */
export function buildKontoauszuege(gameState: GameState, seasonId?: string | null): Map<string, TeamKontoauszug> {
  // Im Rechen-Merker einmal je Stand: die Kassenprognose jedes Klubs baute sonst jedes Mal die Auszüge ALLER Klubs. Das Ergebnis nicht verändern.
  return gemerkt(`kontoauszuege:${seasonId ?? ""}`, gameState, () => rechneKontoauszuege(gameState, seasonId));
}

function rechneKontoauszuege(gameState: GameState, seasonId?: string | null): Map<string, TeamKontoauszug> {
  const nurSaison = seasonId ?? null;
  const proTeam = new Map<string, KontoauszugZeile[]>();
  // Ledger ohne Spieltag (Kredit, Gebäude, Prämien): nach der Buchungszeit dem Spieltag zuordnen, der damals lief. Vor dem ersten gewerteten Spieltag bleibt es die Kaufphase.
  const gewertet = new Map<string, string[]>();
  for (const b of gameState.seasonState.spieltagFinanzen ?? []) {
    if (b.seasonId !== gameState.season?.id || !b.createdAt) continue;
    (gewertet.get(b.teamId) ?? gewertet.set(b.teamId, []).get(b.teamId)!).push(b.createdAt);
  }
  const mitSpieltag = (teamId: string, z: KontoauszugZeile): KontoauszugZeile => {
    if (z.matchdayId || !z.zeit || z.seasonId !== gameState.season?.id || z.phase === "saisonende" || z.art === "dauerkarten" || z.art === "startkasse") return z;
    const davor = (gewertet.get(teamId) ?? []).filter((t) => t < z.zeit!).length;
    const id = davor > 0 ? gameState.season.matchdayIds?.[Math.min(davor, (gameState.season.matchdayIds?.length ?? 1) - 1)] : null;
    return id ? { ...z, matchdayId: id, phase: "saison" } : z;
  };
  const add = (teamId: string | null | undefined, zeile: KontoauszugZeile) => {
    if (!teamId || !Number.isFinite(zeile.betrag) || zeile.betrag === 0) return;
    if (nurSaison && zeile.seasonId !== nurSaison) return;
    (proTeam.get(teamId) ?? proTeam.set(teamId, []).get(teamId)!).push(mitSpieltag(teamId, { ...zeile, betrag: r2(zeile.betrag) }));
  };

  // 0) STARTKASSE: Basis-Budget + Startbudget-Staffel (inkl. Kader-Zuschlag), so wie `applyNewGameSetup` die Kasse setzt (cash = budget + aufschlag).
  //    Ein Altstand ohne Stempel hat keinen Aufschlag.
  const aufschlag = gameState.seasonState.startbudgetStaffel?.aufschlag ?? {};
  for (const team of gameState.teams) {
    add(team.teamId, {
      seasonId: "season-1", matchdayId: null, phase: "kaufphase", art: "startkasse", quelle: "teams.budget + startbudgetStaffel",
      text: "Startkasse (Startbudget + Staffel)", betrag: (team.budget ?? 0) + (aufschlag[team.teamId] ?? 0), zeit: "",
    });
  }

  // 1) Transfers (Kauf, Verkauf, Vertragsende). Verkauf nutzt die tatsaechliche Cash-Wirkung (netto).
  //    Kaeufe/Verkaeufe des Fensters von Saison 1 sind KADERAUFBAU aus dem Startbudget, kein Transfer
  //    (Chris 18.11., `lib/season/transferbilanz-buchung.ts`): eigene Art, damit Finanzseite und GuV sie getrennt
  //    zeigen. Die Zeile bleibt in der Saison, in der das Geld floss.
  //    KAEUFE zaehlen mit `fee` (wie die Cash-Abstimmung in `transfer-finance-audit.ts`): die Nula-Sonderregel schreibt bei einem KAUF
  //    `netCashImpact = -fee` (schon mit Vorzeichen); `-(netCashImpact ?? fee)` hat sie als Zufluss gezeigt (Auszug 2 x Preis zu hoch).
  const spielerNamen = baueSpielerNamen(gameState);
  const teamName = baueTeamNamen(gameState);
  const buchungsKontext = baueBuchungsKontext(gameState.transferHistory ?? [], gameState.season?.matchdayIds?.length ?? null);
  for (const e of gameState.transferHistory ?? []) {
    const kaderaufbau =
      (e.transferType === "buy" || e.transferType === "sell") &&
      bucheTransferEintrag(e, buchungsKontext).art === "kaderaufbau";
    const text = transferZeilenText(e, spielerNamen, teamName);
    const phase = e.matchdayId ? "saison" : "kaufphase";
    if (e.transferType === "buy") {
      add(e.toTeamId, {
        seasonId: e.seasonId, matchdayId: e.matchdayId ?? null, phase: phase === "saison" ? "saison" : "kaufphase",
        art: kaderaufbau ? "kaderaufbau" : "transfer_kauf", quelle: "transferHistory", text, betrag: -barBezahltBeiKauf(e), zeit: e.happenedAt,
      });
      if ((e.handgeld ?? 0) > 0) {
        add(e.toTeamId, {
          seasonId: e.seasonId, matchdayId: e.matchdayId ?? null, phase: phase === "saison" ? "saison" : "kaufphase",
          art: "handgeld", quelle: "transferHistory", text: `Handgeld: ${text}`, betrag: -(e.handgeld ?? 0), zeit: e.happenedAt,
        });
      }
    } else if (e.transferType === "sell") {
      add(e.fromTeamId, {
        seasonId: e.seasonId, matchdayId: e.matchdayId ?? null, phase: phase === "saison" ? "saison" : "kaufphase",
        art: kaderaufbau ? "kaderaufbau" : "transfer_verkauf", quelle: "transferHistory", text, betrag: e.netCashImpact ?? e.fee, zeit: e.happenedAt,
      });
    } else if (e.transferType === "contract_exit") {
      add(e.fromTeamId, {
        seasonId: e.seasonId, matchdayId: e.matchdayId ?? null, phase: "saisonende",
        art: "vertragsende_abloese", quelle: "transferHistory", text, betrag: e.netCashImpact ?? e.fee, zeit: e.happenedAt,
      });
    }
  }

  // 1b) RATEN DER ABLOESE (21.12.): jede gebuchte Rate je eine Zeile beim Kaeufer (−) und beim Verkaeufer (+).
  for (const g of gebuchteRaten(gameState)) {
    const spieler = g.plan.playerName ?? spielerNamen.get(g.plan.playerId) ?? "Spieler";
    const basis = { seasonId: g.seasonId, matchdayId: g.matchdayId, phase: "saison" as const, art: "abloese_rate" as const, quelle: "abloeseRatenPlaene", zeit: g.createdAt };
    // TRANSFER_GELD_SOFORT: Geld bei der Einigung bzw. seine Rueckzahlung heisst auch so, nicht „Rate“.
    const nenner = !g.plan.vorab ? "Ablöse-Rate" : g.plan.vorab.gegenbuchung ? "Ablöse zurück (Wechsel geplatzt)" : "Ablöse bei Einigung";
    add(g.plan.kaeuferTeamId, { ...basis, text: `${nenner} für ${spieler} an ${teamName(g.plan.verkaeuferTeamId) ?? "ein Team"}`, betrag: g.plan.vorab?.gegenbuchung ? -verkaeuferBetrag(g.plan, g.rate) : -g.rate.betrag });
    // Beim Verkaeufer steht, was bei ihm ankommt (bei der Einigung ohne Vermittlergebuehr); in der Gegenbuchung ist er der „Kaeufer“ des Plans.
    const gebuehr = g.plan.vorab?.gebuehr ? " (nach Vermittlergebühr)" : "";
    add(g.plan.verkaeuferTeamId, { ...basis, text: `${nenner} für ${spieler} von ${teamName(g.plan.kaeuferTeamId) ?? "einem Team"}${g.plan.vorab?.gegenbuchung ? "" : gebuehr}`, betrag: g.plan.vorab?.gegenbuchung ? g.rate.betrag : verkaeuferBetrag(g.plan, g.rate) });
  }

  // 1c) KLAUSELN (S7/S8): Weiterverkaufsanteil und Einsatz-Bonus je eine Zeile beim Zahler (−) und beim Empfaenger (+); die Einsatzpraemie nur beim Zahler (an den Spieler).
  for (const g of gebuchteKlauseln(gameState)) {
    const v = g.vertrag;
    const spieler = v.playerName ?? spielerNamen.get(v.playerId) ?? "Spieler";
    const art = v.art === "weiterverkauf" ? "weiterverkauf_anteil" : v.art === "einsatz_praemie" || v.art === "erfolgs_bonus" ? "einsatz_praemie" : v.art === "gehalt_zuschuss" ? "gehalt_zuschuss" : "einsatz_bonus";
    const basis = { seasonId: g.seasonId, matchdayId: g.matchdayId, phase: "saison" as const, art, quelle: "klauselVertraege", zeit: g.createdAt } as const;
    const wohin = teamName(v.empfaengerTeamId ?? "") ?? "ein Team";
    const woher = teamName(v.zahlerTeamId) ?? "einem Team";
    const nenner = v.art === "weiterverkauf" ? `Weiterverkaufsanteil für ${spieler}` : v.art === "einsatz_bonus" ? `Einsatz-Bonus für ${spieler}` : v.art === "spieltag_bonus" ? `Spieltags-Bonus für ${spieler}` : v.art === "gehalt_zuschuss" ? `Gehaltszuschuss für ${spieler}` : v.art === "erfolgs_bonus" ? `Erfolgsbonus für ${spieler}` : `Einsatzprämie für ${spieler}`;
    add(v.zahlerTeamId, { ...basis, text: art === "einsatz_praemie" ? `${nenner} (an den Spieler)` : `${nenner} an ${wohin}`, betrag: -g.betrag });
    if (v.empfaengerTeamId) add(v.empfaengerTeamId, { ...basis, text: `${nenner} von ${woher}`, betrag: g.betrag });
  }

  // 1d) KLUBZAHLUNGEN (Klubgespräch, Leihe). Beim Leih-Kauf steht der Käufer schon als Transfer oben.
  for (const z of gameState.seasonState.klubZahlungen ?? []) {
    const basis = { seasonId: z.seasonId, matchdayId: z.matchdayId, phase: (z.matchdayId ? "saison" : "kaufphase") as "saison" | "kaufphase", art: (z.art === "gespraech" ? "klubgespraech_geld" : "leihe_geld") as KontoauszugArt, quelle: "klubZahlungen", zeit: null };
    const spieler = z.playerId ? (spielerNamen.get(z.playerId) ?? "Spieler") : "";
    const was = z.art === "gespraech" ? "Klubgespräch" : z.art === "leihe_gebuehr" ? `Leihgebühr für ${spieler}` : z.art === "leihe_gehaltsausgleich" ? `Leihe: Gehaltsausgleich für ${spieler}` : z.art === "leihe_versprechen" ? `Leihe: Einsatz-Versprechen für ${spieler}` : `Kaufoption für ${spieler}`;
    if (z.art !== "leihe_kaufoption") add(z.vonTeamId, { ...basis, text: `${was} an ${teamName(z.anTeamId) ?? "ein Team"}`, betrag: -z.betrag });
    add(z.anTeamId, { ...basis, text: `${was} von ${teamName(z.vonTeamId) ?? "einem Team"}`, betrag: z.betrag });
  }

  // 1e) FREUNDSCHAFTSSPIEL: Eintrittsgeld je Klub.
  for (const s of gameState.seasonState.klubHandel?.spiele ?? []) {
    if (s.status !== "gespielt" || !s.einnahmeJeKlub) continue;
    for (const [id, gegner] of [[s.a, s.b], [s.b, s.a]] as const) {
      add(id, { seasonId: s.seasonId, matchdayId: null, phase: "kaufphase", art: "freundschaftsspiel", quelle: "klubHandel", zeit: null, text: `Freundschaftsspiel gegen ${teamName(gegner) ?? "ein Team"}`, betrag: s.einnahmeJeKlub });
    }
  }

  // 2) Sponsor- und Gehaltszeilen (Auszahlungslog; die Saisonende-Zeilen enthalten auch den Gehaltsabzug).
  const hatRangAbschlaege = new Set(
    (gameState.seasonState.spieltagFinanzen ?? []).filter((b) => (b.rangAbschlag ?? 0) !== 0).map((b) => `${b.seasonId}:${b.teamId}`),
  );
  for (const l of gameState.seasonState.sponsorPayoutLogs ?? []) {
    // RANG-ABSCHLAG (22.11.): die Zeile "Tabellenplatz" ist in Saisons mit Abschlaegen der Schlussausgleich.
    if (l.phase === "season_end" && (l.componentId ?? "").endsWith(":v3:rank") && hatRangAbschlaege.has(`${l.seasonId}:${l.teamId}`)) {
      add(l.teamId, {
        seasonId: l.seasonId, matchdayId: null, phase: "saisonende", art: "rang_schlussausgleich",
        quelle: "sponsorPayoutLogs", text: "Rangprämie Schlussausgleich", betrag: l.cashDelta, zeit: l.createdAt,
      });
      continue;
    }
    add(l.teamId, {
      seasonId: l.seasonId, matchdayId: null, phase: l.phase === "season_end" ? "saisonende" : "unbekannt",
      art: l.phase === "season_end" ? "gehalt_und_sponsor_saisonende" : "sponsor",
      quelle: "sponsorPayoutLogs", text: sponsorAuszahlungText(l.phase, l.componentId), betrag: l.cashDelta, zeit: l.createdAt,
    });
  }

  // 2b) FINANZEN JE SPIELTAG (22.11.): Gehalt, Sponsor-Basis, Gebaeude-Einnahme und -Unterhalt je gespieltem Spieltag, eine
  //     Zeile je Fluss. Quelle ist das Ledger `spieltagFinanzen`; der Saisonabschluss bucht davon nichts mehr doppelt.
  // Unter dem Ligageld traegt die Spieltags-Sponsorzeile auch die TV-Gelder.
  const mitTvGeld = ligageldAktiv(gameState);
  for (const b of gameState.seasonState.spieltagFinanzen ?? []) {
    const basis = { seasonId: b.seasonId, matchdayId: b.matchdayId, phase: "saison" as const, quelle: "spieltagFinanzen", zeit: b.createdAt };
    add(b.teamId, { ...basis, art: "gehalt_spieltag", text: `Gehalt Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.gehalt });
    if (b.tvGeld == null) {
      add(b.teamId, { ...basis, art: "sponsor_basis_spieltag", text: `${mitTvGeld ? "Sponsor + TV-Gelder" : "Sponsor-Basis"} Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.sponsorBasis });
    } else {
      add(b.teamId, { ...basis, art: "sponsor_basis_spieltag", text: `Sponsor-Basis Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: r2(b.sponsorBasis - b.tvGeld) });
      add(b.teamId, { ...basis, art: "tv_geld_spieltag", text: `TV-Gelder Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.tvGeld });
    }
    if ((b.tvKorrektur ?? 0) !== 0) {
      add(b.teamId, { ...basis, art: "tv_korrektur_spieltag", text: "TV-Gelder Korrektur auf die Endtabelle", betrag: b.tvKorrektur ?? 0 });
    }
    add(b.teamId, {
      ...basis, art: "rang_abschlag_spieltag",
      text: `Rangprämie Abschlag Spieltag ${b.matchdayIndex}/${b.matchdayCount}${b.rang != null ? ` (Platz ${b.rang})` : ""}`,
      betrag: b.rangAbschlag ?? 0,
    });
    add(b.teamId, { ...basis, art: "gebaeude_einnahme_spieltag", text: `Gebäude-Einnahme Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.gebaeudeEinnahme });
    add(b.teamId, { ...basis, art: "gebaeude_unterhalt_spieltag", text: `Gebäude-Unterhalt Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.gebaeudeUnterhalt });
    if ((b.marketing ?? 0) !== 0) {
      add(b.teamId, { ...basis, art: "marketing_spieltag", text: `Marketing Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.marketing ?? 0 });
    }
    // ARENA (22.11.): Tageskasse des Heimspiels und Dauerkarten-Standard (Spieltag 1), je eine Zeile.
    if ((b.playoffTickets ?? 0) !== 0) {
      add(b.teamId, { ...basis, art: "tickets_spieltag", text: "Ticket-Einnahmen Playoff-Heimspiel", betrag: b.playoffTickets ?? 0 });
    }
    // Die Playoff-Kasse steckt in `tickets` der letzten Zeile und hat oben ihre eigene Zeile.
    const spieltagsTickets = r2((b.tickets ?? 0) - (b.playoffTickets ?? 0));
    if (spieltagsTickets !== 0) {
      // Am Auswärtsspieltag gibt es keine Tageskasse: gebucht wird dann nur der Rundungsrest (höchstens 0,1) des letzten Heimspiels.
      const nurRundung =
        Math.abs(spieltagsTickets) <= 0.1 + 1e-9 &&
        (gameState.seasonState.schedule ?? []).some((f) => f.matchdayId === b.matchdayId && f.awayTeamId === b.teamId);
      const tageskasse = nurRundung ? "Rundung Ticket-Einnahmen" : "Ticket-Einnahmen Heimspiel";
      add(b.teamId, { ...basis, art: "tickets_spieltag", text: `${tageskasse} Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: spieltagsTickets });
    }
    if ((b.dauerkarten ?? 0) !== 0) {
      add(b.teamId, { ...basis, art: "dauerkarten", text: "Dauerkarten (Standard, vor Spieltag 1 nicht gewählt)", betrag: b.dauerkarten ?? 0 });
    }
    // KREDITRATEN JE SPIELTAG (22.11.): Zins und Tilgung des Kreditnehmers, Rueckfluss beim Geber eines Team-Kredits.
    add(b.teamId, { ...basis, art: "kredit_zins_spieltag", text: `Kreditzins Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.kreditZins ?? 0 });
    add(b.teamId, { ...basis, art: "kredit_tilgung_spieltag", text: `Kredittilgung Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.kreditTilgung ?? 0 });
    add(b.teamId, { ...basis, art: "abfindung_rate_spieltag", text: `Rate für aufgelöste Verträge Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.abfindungRate ?? 0 });
    if ((b.leidenBehandlung ?? 0) !== 0) {
      add(b.teamId, { ...basis, art: "leiden_behandlung_spieltag", text: `Behandlung von Leiden Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.leidenBehandlung ?? 0 });
    }
    if ((b.zinsen ?? 0) < 0) {
      add(b.teamId, { ...basis, art: "strafzins_spieltag", text: `Strafzinsen aufs Minus Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.zinsen ?? 0 });
    } else if ((b.zinsen ?? 0) > 0) {
      add(b.teamId, { ...basis, art: "guthabenzins_spieltag", text: `Guthabenzinsen Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.zinsen ?? 0 });
    }
    add(b.teamId, { ...basis, art: "kredit_eingang_spieltag", text: `Kreditrückfluss Spieltag ${b.matchdayIndex}/${b.matchdayCount}`, betrag: b.kreditEingang ?? 0 });
  }

  // 2b2) SCOUTING-AUFTRÄGE (13.12.): Gebühr je Spieltag für jeden bezahlten Auftrag, eine Zeile je Team und Spieltag (Ledger `scoutAuftraegeByTeamId`).
  for (const [teamId, stand] of Object.entries(gameState.seasonState.scoutAuftraegeByTeamId ?? {})) {
    for (const g of stand.gebuehren ?? []) {
      add(teamId, {
        seasonId: g.seasonId, matchdayId: g.schluessel.split(":").slice(1).join(":") || null, phase: "saison", art: "scouting_auftrag_spieltag",
        quelle: "scoutAuftraegeByTeamId", text: `Scouting-Aufträge (${g.auftraege} bezahlt)`, betrag: -g.betrag, zeit: g.zeit,
      });
    }
  }

  // 2c) ARENA (22.11.): Dauerkarten, die der Manager vor Spieltag 1 gewaehlt hat (sofort gutgeschrieben), und Ausbau-Schritte (aus dem Investitionstopf).
  for (const [teamId, stand] of Object.entries(gameState.seasonState.arena ?? {})) {
    if (stand.dauerkarten?.sofort && stand.dauerkarten.geld !== 0) {
      add(teamId, { seasonId: stand.dauerkarten.seasonId, matchdayId: null, phase: "kaufphase", art: "dauerkarten", quelle: "arena", text: `Dauerkarten ${stand.dauerkarten.stufe} (Rabatt 25 %)`, betrag: stand.dauerkarten.geld, zeit: stand.dauerkarten.zeit ?? null });
    }
    for (const a of stand.ausbau ?? []) {
      add(teamId, { seasonId: a.seasonId, matchdayId: null, phase: a.matchdayIndex <= 0 ? "kaufphase" : "saison", art: "arena_ausbau", quelle: "arena", text: `Arena-Ausbau ${a.bereich === "steh" ? "Stehplätze" : a.bereich === "sitz" ? "Sitzplätze" : "Logen"} ×${a.schritte}`, betrag: -a.kosten, zeit: a.zeit ?? null });
    }
  }

  // 2d) MEDAILLEN (22.11.): Disziplin-Medaillen und Farb-Meister der abgelaufenen Saison, am Saisonende gebucht.
  const vergabe = gameState.seasonState.medaillenVergabe;
  if (vergabe) {
    for (const [teamId, g] of Object.entries(vergabe.geldJeTeam)) {
      if (g.medaillen !== 0) add(teamId, { seasonId: vergabe.seasonId, matchdayId: null, phase: "saisonende", art: "medaillen", quelle: "medaillenVergabe", text: "Disziplin-Medaillen", betrag: g.medaillen, zeit: vergabe.gebuchtAm });
      if (g.farbe !== 0) add(teamId, { seasonId: vergabe.seasonId, matchdayId: null, phase: "saisonende", art: "farb_meister", quelle: "medaillenVergabe", text: "Farb-Meister", betrag: g.farbe, zeit: vergabe.gebuchtAm });
    }
  }

  // 3) Apron.
  for (const l of gameState.seasonState.apronSettlementLogs ?? []) {
    add(l.teamId, {
      seasonId: l.seasonId, matchdayId: null, phase: "saisonende", art: "apron", quelle: "apronSettlementLogs",
      text: apronText(l.kind), betrag: l.cashDelta, zeit: l.createdAt,
    });
  }

  // 4) Vorstandsziele (Beleg je Team, sofern das Log ihn fuehrt; aeltere Spielstaende fuehren ihn nicht).
  for (const l of gameState.seasonState.objectiveRewardApplyLogs ?? []) {
    for (const [teamId, delta] of Object.entries(l.payload.cashDeltaByTeamId ?? {})) {
      add(teamId, {
        seasonId: l.seasonId, matchdayId: null, phase: "saisonende", art: "vorstandsziele", quelle: "objectiveRewardApplyLogs",
        text: "Vorstandsziele", betrag: delta, zeit: l.createdAt,
      });
    }
  }

  // 4b) Vorstands-Praemien (Office 21.11): Siege und Treue, ungekuerztes Log je Team.
  for (const [teamId, eintraege] of Object.entries(gameState.seasonState.vorstandPraemienLogs ?? {})) {
    for (const e of eintraege) {
      add(teamId, {
        seasonId: e.seasonId, matchdayId: null, phase: "saison", art: "vorstand_praemien", quelle: "vorstandPraemienLogs",
        text: e.art === "sieg" ? `Siegprämie ${e.side?.toUpperCase() ?? ""}`.trim() : "Treueprämie", betrag: e.cashDelta, zeit: e.zeit,
      });
    }
  }

  // 5) Notfall-Kasse der KI (Geld aus dem Nichts, deshalb sichtbar).
  for (const i of gameState.seasonState.aiEmergencyCashInjections ?? []) {
    add(i.teamId, {
      seasonId: i.seasonId, matchdayId: null, phase: "kaufphase", art: "notfall_kasse", quelle: "aiEmergencyCashInjections",
      text: notfallKasseText(i.reason), betrag: i.amount, zeit: i.createdAt,
    });
  }

  // 6) KREDITE: Aufnahme (Origination-Log), Saisonende-Raten und Abloesung (Apply-Log). Der Team-Verleiher bekommt die Gegenbuchung.
  const kredite = new Map((gameState.seasonState.loans ?? []).map((l) => [l.loanId, l] as const));
  for (const l of gameState.seasonState.loanOriginationLogs ?? []) {
    const basis = { seasonId: l.seasonId, matchdayId: null, phase: "kaufphase" as const, quelle: "loanOriginationLogs", zeit: l.createdAt };
    add(l.borrowerTeamId, { ...basis, art: "kredit_aufnahme", text: l.lenderType === "team" && l.lenderTeamId ? `Kredit von ${teamName(l.lenderTeamId) ?? KLUB_NAMEN.get(l.lenderTeamId) ?? "einem Team"}` : "Kredit (Bank)", betrag: l.borrowerCashDelta });
    if (l.lenderType === "team" && l.lenderTeamId) {
      add(l.lenderTeamId, { ...basis, art: "kredit_vergabe", text: `Kredit an ${teamName(l.borrowerTeamId) ?? "ein Team"}`, betrag: l.lenderCashDelta ?? -l.principal });
    }
  }
  for (const l of gameState.seasonState.loanApplyLogs ?? []) {
    const kredit = kredite.get(l.loanId);
    if (!kredit) continue;
    const abloesung = l.kind === "early_payoff";
    const basis = {
      seasonId: l.seasonId, matchdayId: null, phase: (abloesung ? "saison" : "saisonende") as "saison" | "saisonende",
      art: (abloesung ? "kredit_abloesung" : "kredit_rate_saisonende") as KontoauszugArt, quelle: "loanApplyLogs", zeit: l.createdAt,
    };
    add(kredit.borrowerTeamId, { ...basis, text: abloesung ? "Kredit vorzeitig abgelöst" : "Kreditrate Saisonende", betrag: -l.installmentCharged });
    if (kredit.lenderType === "team" && kredit.lenderTeamId) {
      add(kredit.lenderTeamId, { ...basis, text: abloesung ? `Kreditablösung von ${teamName(kredit.borrowerTeamId) ?? "einem Team"}` : `Kreditrate von ${teamName(kredit.borrowerTeamId) ?? "einem Team"}`, betrag: l.installmentCharged });
    }
  }

  // 6b) GELDVERLEIHER: Kredite an Auslandsklubs (`lib/schatten/klub-darlehen.ts`).
  for (const d of gameState.seasonState.klubDarlehen ?? []) {
    const klub = klubName(d.klub) ?? "einen Auslandsklub";
    const basis = { seasonId: d.seasonId, matchdayId: null, phase: (d.art === "vergabe" ? "kaufphase" : "saisonende") as "kaufphase" | "saisonende", quelle: "klubDarlehen", zeit: d.createdAt };
    if (d.art === "vergabe") add(d.geber, { ...basis, art: "kredit_vergabe", text: `Kredit an ${klub}`, betrag: -d.betrag });
    else add(d.geber, { ...basis, art: "kredit_rate_saisonende", text: `Kredit${d.art === "zins" ? "zins" : "tilgung"} von ${klub}`, betrag: d.betrag });
  }

  // 7) GEBAEUDE (Ledger `facilityEvents`, Cash-Wirkung = -cost). Arena-Ausbau steht schon unter 2c (eigene Zeile `arena_ausbau`).
  //    Mit Bauzeit (`bauzeitRegel`) bucht der BAUBEGINN die Kosten (`facility_build_started`), die Fertigstellung kostet nichts.
  for (const e of gameState.seasonState.facilityEvents ?? []) {
    if (e.facilityId === "arena_upgrade") continue;
    const stufe = `Stufe ${e.previousLevel} → ${e.nextLevel}`;
    const basis = { seasonId: e.seasonId, matchdayId: null, quelle: "facilityEvents", zeit: e.timestamp };
    const name = gebaeudeName(e.facilityId);
    if (e.source === "manual_facility_upgrade") {
      add(e.teamId, { ...basis, phase: "saison", art: "gebaeude_bau", text: `Gebäudebau ${name} (${stufe})`, betrag: -e.cost });
    } else if (e.source === "facility_build_started") {
      add(e.teamId, { ...basis, phase: "saison", art: "gebaeude_bau", text: `Baubeginn ${name} (Stufe ${e.previousLevel + 1}, Bauzeit läuft)`, betrag: -e.cost });
    } else if (e.source === "manual_facility_downgrade") {
      add(e.teamId, { ...basis, phase: "saison", art: "gebaeude_rueckbau", text: `Rückbau ${name} (${stufe}), Erstattung`, betrag: -e.cost });
    } else if (e.source === "manual_facility_maintenance") {
      add(e.teamId, { ...basis, phase: "saison", art: "gebaeude_wartung", text: `Wartung ${name}`, betrag: -e.cost });
    } else if (e.source === "facility_upkeep_paid") {
      add(e.teamId, { ...basis, phase: "saisonende", art: "gebaeude_unterhalt_saisonende", text: `Gebäude-Unterhalt ${name} (Saisonende)`, betrag: -e.cost });
    } else if (e.source === "facility_income_collected") {
      add(e.teamId, { ...basis, phase: "saisonende", art: "gebaeude_einnahme_saisonende", text: `Gebäude-Einnahme ${name} (Saisonende)`, betrag: -e.cost });
    }
  }

  // 8) SPONSOR-EREIGNISSE waehrend der Saison (nur eingeloeste, sofort verrechnet; `open`/`dismissed` beruehren die Kasse nicht).
  for (const e of gameState.seasonState.sponsorEvents ?? []) {
    if (e.status !== "resolved") continue;
    add(e.teamId, {
      // `matchday` ist der Spieltag, nach dem der Termin lag: ohne ihn stand die Zeile ohne Spieltag im Auszug.
      seasonId: e.seasonId, matchdayId: e.seasonId === gameState.season?.id ? (gameState.season.matchdayIds?.[e.matchday - 1] ?? null) : null, phase: "saison", art: "sponsor_ereignis", quelle: "sponsorEvents",
      // Die Meldung nennt den Sponsor oft schon selbst ("Cisko Networking: Cisko Networking: ...", Spieltest 22.12.).
      text: e.message.startsWith(`${e.sponsorName}:`) ? e.message : `${e.sponsorName}: ${e.message}`, betrag: e.cashDelta, zeit: e.createdAt,
    });
  }

  // 8b) EREIGNIS-BRIEFE: jede Kassen-Folge einer Antwort (einmal gebucht, hier aus dem Ereignisbuch gelesen).
  for (const e of gameState.seasonState.ereignisBuch?.eintraege ?? []) {
    for (const f of e.antwort?.wirkung ?? []) {
      // VORSCHUSS (S15): die Auszahlung ist die Kasse-Folge daneben, die zurueckgeflossenen Raten stehen hier als eine Zeile.
      if (f.art === "vorschuss") {
        const raten = e.zurueck ?? 0;
        if (raten <= 0) continue;
        add(e.teamId, {
          seasonId: e.seasonId, phase: "saison", art: "vorschuss_rate", quelle: "ereignisBuch", zeit: null,
          // Spieltag der letzten Rate; fuer eine vergangene Saison ist er nicht mehr bekannt.
          matchdayId: e.seasonId === (gameState.seasonState.seasonId ?? gameState.season?.id) ? (gameState.season?.matchdayIds?.[e.antwort!.spieltag + raten - 2] ?? null) : null,
          text: `${e.titel}: Rückzahlung (${raten} von ${f.raten} Raten)`, betrag: r2((f.betrag * raten) / f.raten),
        });
        continue;
      }
      if (f.art !== "kasse") continue;
      add(e.teamId, {
        seasonId: e.seasonId, matchdayId: e.matchdayId, phase: "saison", art: e.katalogNr?.startsWith("MA-") ? "marketing_aktion" : "ereignis", quelle: "ereignisBuch",
        text: `${e.titel}: ${f.an}`, betrag: -f.betrag, zeit: null,
      });
    }
  }

  // 8c) AUSWAERTSREISEN: jede Fahrt und jede Rueckzahlung aus dem Reisetopf (einmal gebucht, hier aus `seasonState.reisen` gelesen).
  for (const f of gameState.seasonState.reisen?.fahrten ?? []) {
    add(f.t, {
      seasonId: f.s, matchdayId: f.m, phase: "saison", art: "reisekosten", quelle: "reisen", zeit: null,
      text: `Auswärtsfahrt zu ${teamName(f.g) ?? "ein Team"} (${REISE_STUFEN[f.st].label.toLowerCase()}, ${f.km} Meilen)`, betrag: -f.c / 100,
    });
  }
  for (const t of gameState.seasonState.reisen?.topf ?? []) {
    add(t.t, { seasonId: t.s, matchdayId: t.m, phase: "saison", art: "reisetopf", quelle: "reisen", zeit: null, text: "Rückzahlung aus dem Reisetopf der Liga", betrag: t.c / 100 });
  }

  // 8d) GELDSTRAFEN FUER KARTEN (Regel `kartenStrafen`): jede Strafe, das einbehaltene Gehalt (Spieler zahlt) und der Anteil aus dem Liga-Topf.
  const strafenStand = gameState.seasonState.kartenStrafenStand;
  if (strafenStand?.strafen?.length || strafenStand?.topf?.length) {
    const spielerName = new Map(gameState.players.map((p) => [p.id, p.name] as const));
    const wort = { gelb: "Gelb", zeit: "Zeitstrafe", rot: "Rot" } as const;
    for (const s of strafenStand.strafen ?? []) {
      const basis = { seasonId: s.s, matchdayId: s.m, phase: "saison" as const, quelle: "kartenStrafen", zeit: null };
      const name = spielerName.get(s.p) ?? "Spieler";
      add(s.t, { ...basis, art: "strafe_karte", text: `Geldstrafe ${wort[s.art]}${s.k ? " mit Klubstrafe" : ""}: ${name}`, betrag: -(s.c + (s.k ?? 0)) / 100 });
      if (s.z === "spieler") add(s.t, { ...basis, art: "strafe_einbehalt", text: `Vom Gehalt einbehalten: ${name}`, betrag: (s.c + (s.k ?? 0)) / 100 });
    }
    for (const t of strafenStand.topf ?? []) {
      add(t.t, { seasonId: t.s, matchdayId: t.m, phase: "saison", art: "strafen_topf", quelle: "kartenStrafen", zeit: null, text: "Anteil an den Geldstrafen der Liga", betrag: t.c / 100 });
    }
  }

  const out = new Map<string, TeamKontoauszug>();
  for (const team of gameState.teams) {
    const zeilen = (proTeam.get(team.teamId) ?? []).sort((a, b) => (a.zeit ?? "").localeCompare(b.zeit ?? ""));
    let zufluss = 0;
    let abfluss = 0;
    let startkasse = 0;
    const jeArt: Partial<Record<KontoauszugArt, number>> = {};
    for (const z of zeilen) {
      if (z.art === "startkasse") {
        startkasse += z.betrag;
        jeArt[z.art] = r2((jeArt[z.art] ?? 0) + z.betrag);
        continue;
      }
      if (z.betrag >= 0) zufluss += z.betrag;
      else abfluss += z.betrag;
      jeArt[z.art] = r2((jeArt[z.art] ?? 0) + z.betrag);
    }
    out.set(team.teamId, {
      teamId: team.teamId,
      zeilen,
      startkasse: r2(startkasse),
      summeZufluss: r2(zufluss),
      summeAbfluss: r2(abfluss),
      saldo: r2(zufluss + abfluss),
      jeArt,
    });
  }
  return out;
}

/** Kontoauszug eines Teams (fuer die Anzeige). Fuer alle Teams besser `buildKontoauszuege`. */
export function buildTeamKontoauszug(gameState: GameState, teamId: string, seasonId?: string | null): TeamKontoauszug {
  return (
    buildKontoauszuege(gameState, seasonId).get(teamId) ?? {
      teamId, zeilen: [], startkasse: 0, summeZufluss: 0, summeAbfluss: 0, saldo: 0, jeArt: {},
    }
  );
}

/**
 * Station einer Zeile für die Anzeige (Spalte „Wann“): 0 = Kaufphase bzw. Draft (ganz am Anfang), 1..n = Spieltag, 1000 = Saisonende.
 * Der Startkader (`kaderaufbau` an Spieltag 1) gehört zum Draft, nicht zu Spieltag 1.
 */
export function kontoauszugStation(z: Pick<KontoauszugZeile, "art" | "phase" | "matchdayId">, spieltagVon: (matchdayId: string) => number | null): number {
  if (z.phase === "saisonende") return 1000;
  if (z.phase === "kaufphase" || z.art === "startkasse" || !z.matchdayId) return 0;
  const t = spieltagVon(z.matchdayId);
  if (t == null || (t === 1 && z.art === "kaderaufbau")) return 0;
  return t;
}

/** Rang jeder Zeile in der Buchungsreihenfolge (0 = älteste): Station, dann Buchungszeit, dann Reihenfolge im Ledger. */
export function kontoauszugReihenfolge(zeilen: readonly KontoauszugZeile[], spieltagVon: (matchdayId: string) => number | null): number[] {
  const rang = new Array<number>(zeilen.length);
  zeilen
    .map((z, i) => ({ i, station: kontoauszugStation(z, spieltagVon), start: z.art === "startkasse" ? 0 : 1, zeit: z.zeit ?? "" }))
    .sort((a, b) => a.station - b.station || a.start - b.start || a.zeit.localeCompare(b.zeit) || a.i - b.i)
    .forEach((e, platz) => (rang[e.i] = platz));
  return rang;
}
