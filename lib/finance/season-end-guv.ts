/**
 * DIE EINE GuV — eine Rechnung, die überall dieselbe Zahl ausweist.
 *
 * GEMELDET VON CHRIS: „ich will auch endlich dass überall die GuV das gleiche ausweist und nicht hier
 * was anderes steht als im Sponsor-Tab oder dem Finanzen-Tab." Dazu: „Preisgeld gibts doch gar nicht
 * mehr? das ist doch durch Sponsoren ersetzt + Gebäude + Apron sind doch die möglichen Einkünfte?"
 * Und: „bitte aber alles was berechnet wird dann auch in das Hover rein bringen damit man es sieht
 * SELBST WENN ES 0 IST."
 *
 * VORGESCHICHTE. Ein Audit über den Spielstand fand neun verschiedene GuV-Formeln nebeneinander. Die
 * folgenreichste saß in `team-management-overview.ts`: dort gewann `prizeSummary?.profitLoss` — die
 * abgeschaffte PREISGELD-Kurve (`prize-money.ts`, `CASH_PRIZE_BENCHMARK_ONLY = true`, wird nie
 * ausgezahlt) — gegen den echten, gebuchten Wert. Sie kennt weder Gebäude noch Apron noch Kredite
 * noch Vorstandsziele. Deshalb wies die Tabelle dicke Gewinne aus, während Teams mit negativem Cash
 * aus der Saison gingen. Genau dieser Widerspruch war die Meldung.
 *
 * DIE ENTSCHEIDUNG. Es gibt ab hier EINE Definition, und zwar die breite (die des Finanzen-Reiters,
 * plus Apron). Die frühere Entscheidung „zwei Definitionen bleiben und werden erklärt" ist damit
 * überholt — Chris hat sie ausdrücklich aufgehoben.
 *
 *   GuV = Sponsor + Gebäude-Einnahme + Apron + Vorstandsziele
 *         − Gehälter − Gebäude-Unterhalt − Kreditzins
 *
 * Der APRON zählt mit, auch bevor er gebucht ist (Chris: „DAS MUSS MIT REIN!"). Genau wie die
 * Vorstandsziele ist er dann eine Hochrechnung — die Notiz der Zeile sagt das, die Zahl unterschlägt
 * ihn nicht mehr.
 *
 * WAS BEWUSST NICHT ZÄHLT — und trotzdem im Hover steht:
 *  - TRANSFERS. Einmal-Ereignis (in S1 der komplette Kaderaufbau), keine laufende Betriebs-GuV. Sie
 *    stehen im Saisonstand ohnehin in einer eigenen Spalte.
 *  - KREDIT-TILGUNG. Reine Bilanzbewegung: Cash runter, Restschuld runter, Eigenkapital unverändert.
 *    Symmetrisch dazu ist die Kreditauszahlung keine Einnahme. Als Ausgabe zählt nur der ZINS.
 * Beide sind cash-wirksam und werden deshalb ausgewiesen — nur eben als Abgrenzung, nicht als Posten.
 *
 * JEDER POSTEN IST IMMER DA, AUCH BEI 0. Das ist keine Kosmetik: „Kreditrate 0" beantwortet die
 * Frage, ob Kredite in der Zahl stecken; eine fehlende Zeile lässt sie offen. Genau das hat Chris
 * verlangt („selbst wenn es 0 ist").
 *
 * Diese Datei ist React-frei und client-safe (kein node:crypto, kein better-sqlite3), damit Route,
 * Buchung und beide Oberflächen wirklich dieselbe Rechnung lesen können.
 */

import { vereinsName } from "@/lib/market/ausland-direktkauf";
import { arenaUnterhaltDerSaison, ohneAltesArenaGebaeude } from "@/lib/arena/arena-gebaeude";
import { computeTeamBeliebtheitFromGameState } from "@/lib/economy/team-beliebtheit";
import { apronKonjunkturKurzhinweis } from "@/lib/finance/apron-konjunktur-hinweis";
import { getTeamAnnualLoanInterest } from "@/lib/finance/loan-service";
import { kreditSaisonZerlegung, ratenSicht } from "@/lib/finance/kredit-raten";
import { FACILITY_CATALOG } from "@/lib/facilities/facility-catalog";
import { einnahmeBeliebtheitSkaliert } from "@/lib/resolve/gebaeude-arten";
import {
  calculateFacilitySeasonUpkeep,
  facilityBaseIncome,
  getFacilityEfficiency,
  getFacilityLevel,
  getTeamFacilityState,
} from "@/lib/facilities/facility-effects";
import type { GameState } from "@/lib/data/olyDataTypes";

function round1(value: number): number {
  return Number(value.toFixed(1));
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function isNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function num(value: number | null | undefined): number {
  return isNumber(value) ? value : 0;
}

/**
 * Ausgabenseite: als negativer Betrag, aber NIE als `-0`. Ohne das `+ 0` liefert `-Math.abs(0)` ein
 * negatives Null, und der Hover schriebe „Kreditzins: -0" — bei genau dem Posten, den Chris sehen
 * wollte, WEIL er 0 ist.
 */
function ausgabe(value: number | null | undefined): number {
  return round2(-Math.abs(num(value))) + 0;
}

/** Die Posten der GuV, in Anzeigereihenfolge. Reihenfolge = Reihenfolge im Hover. */
export const SEASON_GUV_POSTEN_KEYS = [
  "sponsor",
  "sponsorereignisse",
  "gebaeude_einnahme",
  "marketing",
  "tickets",
  "medaillen",
  "apron",
  "boardziele",
  "gehaelter",
  "gebaeude_unterhalt",
  "kreditzins",
  "kredittilgung",
  "transfers",
] as const;

/** Posten, die nur unter einer Regel erscheinen (heute: "tvgeld", nur wenn das Ligageld gilt) und deshalb nicht in der Pflichtliste stehen; sie stehen VOR "sponsor". */
export const SEASON_GUV_OPTIONALE_POSTEN = ["tvgeld", "ereignisse"] as const;

/**
 * Laufende Posten aus dem Kontoauszug (`lib/finance/guv-laufend.ts`, Chris 2.1.): Einnahmen und Ausgaben je getrennt. Sie sind beim Entstehen schon
 * gebucht (offen sind nur `boni_offen` und der Rest der Abfindungsraten), die Prognose zählt sie deshalb nicht noch einmal dazu.
 */
export const SEASON_GUV_LAUFEND_POSTEN = [
  "sponsorenabend", "ereignisse_aus", "aktionen_ein", "aktionen_aus", "reisekosten", "reisetopf", "strafen", "strafen_einbehalt", "strafen_topf",
  "leiden", "strafzinsen", "guthabenzinsen", "scouting", "boni_ein", "boni_aus", "boni_offen", "praemien_ein", "praemien_aus", "zuschuss_ein",
  "zuschuss_aus", "abfindungen", "klub_ein", "klub_aus", "leihe_ein", "leihe_aus", "freundschaft", "vorstandspraemien", "notfall",
] as const;

export type SeasonGuvLaufendKey = (typeof SEASON_GUV_LAUFEND_POSTEN)[number] | "ereignisse";

export type SeasonGuvPostenKey =
  | (typeof SEASON_GUV_POSTEN_KEYS)[number]
  | (typeof SEASON_GUV_OPTIONALE_POSTEN)[number]
  | (typeof SEASON_GUV_LAUFEND_POSTEN)[number];

export type SeasonGuvPosten = {
  key: SeasonGuvPostenKey;
  label: string;
  /** Vorzeichenechter Betrag: Ausgaben sind negativ. */
  amount: number;
  /** `true` = zählt in die GuV, `false` = steht als Abgrenzung daneben (cash-wirksam, aber keine GuV). */
  counted: boolean;
  /** Zusatz, der die Zeile einordnet — z. B. der Rang, auf den hochgerechnet wurde. */
  note?: string | null;
  /** Aufteilung eines Postens in benannte Teile, die zusammen `amount` ergeben (heute nur Tickets: Spiele und Dauerkarten). */
  teile?: Array<{ key: "spiele" | "dauerkarten"; label: string; amount: number }>;
};

export type SeasonGuv = {
  teamId: string;
  posten: SeasonGuvPosten[];
  /** Summe der positiven gezählten Posten. */
  einnahmen: number;
  /** Summe der negativen gezählten Posten, als positive Zahl. */
  ausgaben: number;
  /** einnahmen − ausgaben. Das ist DIE Zahl. */
  guv: number;
};

/**
 * Die Rohgrößen, aus denen die GuV entsteht. Jede ist optional: wer sie nicht kennt, übergibt sie
 * nicht, und der Posten steht mit 0 da — sichtbar, aber ohne Wirkung. Das ist genau der Fall
 * „Kreditraten gab es noch keine".
 */
export type SeasonGuvParts = {
  teamId: string;
  /** Sponsor-Abrechnung beim AKTUELLEN Rang (Summe der vorzeichenechten Settlement-Deltas). */
  sponsorCash?: number | null;
  /**
   * TV-GELDER (Ligageld: Sockel + Preisgeld, nur wenn das Ligageld gilt; sonst `null`/fehlt). Steckt in `sponsorCash` und wird in der GuV als EIGENER Posten
   * herausgeschnitten: Posten "Sponsor" zeigt dann `sponsorCash − tvGeldCash`, die Summe bleibt gleich. `sponsorCash` selbst bleibt die Gesamtsumme.
   */
  tvGeldCash?: number | null;
  /** Notiz des TV-Geld-Postens (Sockel, Preisgeld, Platz, gebucht/Hochrechnung). */
  tvGeldNotiz?: string | null;
  /**
   * Mid-Season-Sponsor-Ereignisse, die WIRKLICH verrechnet wurden: Aktions-Bonus, ausgelöste
   * Vertragsklausel, Partner-Reibung. Vorzeichenecht summiert.
   *
   * Ein EIGENER Posten und nicht Teil von `sponsorCash`: das sind zwei Systeme, die sich nicht
   * überschneiden (siehe `lib/sponsor/sponsor-event-cash-source.ts`). Sie fehlten bis hierher in
   * JEDEM Posten — am Abbild `1hf25q` betraf das 23 von 32 Teams.
   */
  sponsorEventCash?: number | null;
  /** Wie viele Ereignisse dahinterstehen — nur für die Hover-Zeile. */
  sponsorEventCount?: number | null;
  /** Laufende Posten aus dem Kontoauszug (`laufendeGuvPosten`); mit ihnen steht `ereignisCash` nicht mehr als Netto-Posten da. */
  laufendePosten?: SeasonGuvPosten[] | null;
  /** EREIGNIS-BRIEFE (22.12.): Ausgaben aus Antworten dieser Saison (negativ); nur wenn es welche gab. */
  ereignisCash?: number | null;
  /** Gebäude-Einnahme brutto (vor Unterhalt). */
  facilityIncome?: number | null;
  /**
   * MARKETING (22.11.): Teammarke + Team-Anteile am Werbegeld der ganzen Saison (gebucht je Spieltag plus der Rest zum heutigen Stand).
   * Der Spieler-Anteil steht nie hier, er hebt nur die Moral. Ohne gueltige Marketing-Regel 0.
   */
  marketingCash?: number | null;
  /** TICKETS (22.11.): Tageskasse der Heimspiele (gebucht plus Erwartung der offenen) und Dauerkarten-Geld. Ohne Arena-Regel 0. */
  ticketsCash?: number | null;
  /** Davon Dauerkarten (in `ticketsCash` enthalten); ohne Angabe wird nicht aufgeteilt. */
  dauerkartenCash?: number | null;
  /** MEDAILLEN (22.11.): Disziplin-Medaillen und Farb-Meister, gebucht am Saisonende (vorher 0). */
  medaillenCash?: number | null;
  /** Tatsächlich bezahlter Gebäude-Unterhalt (Season-End-Semantik), als positive Zahl. */
  facilityUpkeep?: number | null;
  /** Hinweis, wenn im Unterhalt Bauten stecken, die erst noch fertig werden (`bau-folgekosten.ts`). */
  facilityUpkeepNotiz?: string | null;
  /** Apron-Netto beim aktuellen Rang hochgerechnet: `ausgleich − abgabe`. Negativ = Abgabe. */
  apronNetto?: number | null;
  /** Rang, auf den der Apron hochgerechnet wurde — nur für die Hover-Zeile. */
  apronRank?: number | null;
  /** `false` = die Apron-Linien sind für diese Saison noch nicht eingefroren, die Grenze kann sich verschieben. */
  apronFrozenLines?: boolean;
  /**
   * Konjunkturhebel k(f) der Saison, 0 bis 1 (`apronKonjunkturhebel`). Steht bei 0, gibt es in
   * dieser Saison GAR KEINE Abgabe — egal wie weit ein Team über den Linien liegt. Die Zeile sagt
   * das, statt eine 0 unkommentiert stehen zu lassen: gemessen an Chris' Spielstand vom 13.08.
   * (Salary Factor 0,84 → k = 0) war das die Erklärung für 32 Teams mit Apron 0 bei Gehältern bis
   * 99,3 gegen eine 2. Linie von 81,0.
   */
  apronKonjunkturhebel?: number | null;
  /** Salary Factor f der Saison — nur fuer den Erklaertext zum Hebel, nicht fuer die Rechnung. */
  apronSalaryFactor?: number | null;
  /** `true` = der Deckel (halber Wertungsanteil) hat die Abgabe begrenzt. */
  apronGedeckelt?: boolean;
  /**
   * `true` = die Apron-Abrechnung dieser Saison ist BEREITS GEBUCHT (`apronSettlementLogs` trägt
   * einen `season_end`-Eintrag).
   *
   * DAS ENTSCHEIDET NICHT MEHR, OB DER APRON ZÄHLT — er zählt immer. Gemeldet von Chris: „in der
   * GuV anzeige ist der Apron nicht mit eingerechnet obwohl der auf jeden fall anfallen wird! DAS
   * MUSS MIT REIN!"
   *
   * Vorher hing das Zählen hier dran, mit dem Argument, eine Hochrechnung gehöre nicht in eine
   * Zahl, die sich an der Kasse messen lassen muss. Das Argument war schon damals halb: die
   * VORSTANDSZIELE zählen ungebucht mit (siehe `boardzieleGebucht`), die GuV war also längst eine
   * Mischung aus Gebuchtem und Erwartetem. Ausgerechnet beim größten Posten stand die Hochrechnung
   * daneben statt drin — an Chris' Ansicht eine ausgewiesene GuV von −6,1 neben einem Apron von
   * −22,86, der sicher anfällt.
   *
   * Nachgemessen beim Umbau: die damals genannten Invarianten-Tests fangen das heute nicht mehr —
   * `economy-cashflow-invariant` prüft Buchungen, nicht die GuV-Anzeige, und `finanzen-apron-kredite`
   * bleibt grün. Es fielen genau die zwei Tests, die diese Regel selbst festschrieben.
   *
   * Was das Feld weiterhin steuert, ist die NOTIZ der Zeile: „gebucht" gegen „Hochrechnung auf Platz
   * N, noch nicht gebucht", samt Deckel- und Linien-Hinweis. Der Unterschied bleibt sichtbar — er
   * entscheidet nur nicht mehr darüber, ob der Posten überhaupt vorkommt.
   */
  apronGebucht?: boolean;
  /** Netto-Cash aus Vorstandszielen (Prämien − Strafen). */
  objectiveCashDelta?: number | null;
  /**
   * `true` = die Zahl kommt aus dem BUCHUNGSBELEG (`objectiveRewardApplyLogs[].payload
   * .cashDeltaByTeamId`), nicht aus einer Nachrechnung.
   *
   * Anders als beim Apron ändert das NICHT, ob die Zeile zählt — Vorstandsziele zählen in beiden
   * Fällen. Der Unterschied ist die Verlässlichkeit: solange die Saison läuft, ist die Zeile eine
   * Hochrechnung, die mit der Kasse atmet (mehrere Ziele werten gegen den Liga-Cash-Rang). Nach der
   * Buchung steht sie fest. Der Hover soll das benennen können, statt beides gleich auszusehen.
   */
  boardzieleGebucht?: boolean;
  /** Gehaltssumme der Saison, als positive Zahl. */
  salaryTotal?: number | null;
  /** Kreditzins der Saison (NUR Zins, nicht die Rate), als positive Zahl. */
  loanInterest?: number | null;
  /** Kredit-Tilgung der Saison, als positive Zahl. Abgrenzung, zählt nicht. */
  loanPrincipal?: number | null;
  /** Transfer-Saldo. Abgrenzung, zählt nicht. */
  transferNet?: number | null;
};

const POSTEN_LABEL: Record<Exclude<SeasonGuvPostenKey, (typeof SEASON_GUV_LAUFEND_POSTEN)[number]>, string> = {
  tvgeld: "TV-Gelder",
  sponsor: "Sponsor",
  sponsorereignisse: "Sponsorentermin",
  ereignisse: "Ereignis-Briefe",
  gebaeude_einnahme: "Gebäude-Einnahme",
  marketing: "Marketing",
  tickets: "Ticket-Einnahmen",
  medaillen: "Medaillen",
  apron: "Apron",
  boardziele: "Vorstandsziele",
  gehaelter: "Gehälter",
  gebaeude_unterhalt: "Gebäude-Unterhalt",
  kreditzins: "Kreditzins",
  kredittilgung: "Kredit-Tilgung",
  transfers: "Transfers",
};

/** „Spiele 2,29 C · Dauerkarten 2,24 C“ als Zusatz und Teile des Ticket-Postens. */
function ticketAufteilung(parts: SeasonGuvParts): Pick<SeasonGuvPosten, "note" | "teile"> {
  if (parts.dauerkartenCash == null || !isNumber(parts.dauerkartenCash) || round2(num(parts.ticketsCash)) === 0) {
    return { note: "Tageskasse der Heimspiele und Dauerkarten" };
  }
  const dauerkarten = round2(parts.dauerkartenCash);
  const spiele = round2(num(parts.ticketsCash) - dauerkarten);
  const c = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C`;
  return {
    note: `Spiele ${c(spiele)} · Dauerkarten ${c(dauerkarten)}`,
    teile: [
      { key: "spiele", label: "Spiele", amount: spiele },
      { key: "dauerkarten", label: "Dauerkarten", amount: dauerkarten },
    ],
  };
}

/**
 * Baut die GuV aus ihren Rohgrößen. Rein, ohne GameState — dadurch ist die Rechnung selbst ohne
 * Spielstand prüfbar, und jede Ansicht kann ihre bereits vorhandenen Zahlen hineinreichen, statt sie
 * neu zu beschaffen.
 */
export function buildSeasonGuv(parts: SeasonGuvParts): SeasonGuv {
  const apronNetto = round2(num(parts.apronNetto));
  const objective = round2(num(parts.objectiveCashDelta));
  // TV-Gelder nur, wenn das Ligageld gilt (`tvGeldCash` gesetzt); der Sponsor-Posten zeigt dann den Rest, die Summe bleibt die alte Sponsor-Zahl.
  const tvGeld = parts.tvGeldCash != null && isNumber(parts.tvGeldCash) ? round2(parts.tvGeldCash) : null;
  const posten: SeasonGuvPosten[] = [
    ...(tvGeld != null
      ? [{ key: "tvgeld" as const, label: POSTEN_LABEL.tvgeld, amount: tvGeld, counted: true, note: parts.tvGeldNotiz ?? "Ligageld: Sockel + Platzgeld" }]
      : []),
    {
      key: "sponsor",
      label: POSTEN_LABEL.sponsor,
      amount: round2(num(parts.sponsorCash) - (tvGeld ?? 0)),
      counted: true,
      note: tvGeld != null ? "ohne TV-Gelder, beim aktuellen Rang" : "beim aktuellen Rang",
    },
    {
      key: "sponsorereignisse",
      label: POSTEN_LABEL.sponsorereignisse,
      amount: round2(num(parts.sponsorEventCash)),
      counted: true,
      // Sie sind beim Spieltagswechsel sofort verrechnet worden — nie eine Hochrechnung. Die Notiz
      // sagt, WIE VIELE es waren, sonst liest sich eine −4,0 wie eine einzelne grosse Strafe statt
      // wie zwei kleine Klauseln.
      note:
        parts.sponsorEventCount != null && parts.sponsorEventCount > 0
          ? `${parts.sponsorEventCount} verrechnet`
          : "keine in dieser Saison",
    },
    // Der Sponsorenabend zählt bei den Sponsoren mit und steht deshalb direkt beim Sponsorentermin.
    ...(parts.laufendePosten ?? []).filter((p) => p.key === "sponsorenabend"),
    ...(!parts.laufendePosten && num(parts.ereignisCash) !== 0
      ? [{ key: "ereignisse" as const, label: POSTEN_LABEL.ereignisse, amount: round2(num(parts.ereignisCash)), counted: true, note: "Antworten auf Ereignis-Briefe" }]
      : []),
    { key: "gebaeude_einnahme", label: POSTEN_LABEL.gebaeude_einnahme, amount: round2(num(parts.facilityIncome)), counted: true },
    {
      key: "marketing",
      label: POSTEN_LABEL.marketing,
      amount: round2(num(parts.marketingCash)),
      counted: true,
      note: "Teammarke und Team-Anteile am Werbegeld",
    },
    {
      key: "tickets",
      label: POSTEN_LABEL.tickets,
      amount: round2(num(parts.ticketsCash)),
      counted: true,
      ...ticketAufteilung(parts),
    },
    {
      key: "medaillen",
      label: POSTEN_LABEL.medaillen,
      amount: round2(num(parts.medaillenCash)),
      counted: true,
      note: "Disziplin-Medaillen und Farb-Meister (zahlt die Liga)",
    },
    {
      key: "apron",
      label: POSTEN_LABEL.apron,
      amount: apronNetto,
      /**
       * DER APRON ZÄHLT — auch als Hochrechnung.
       *
       * GEMELDET VON CHRIS: „in der GuV anzeige ist der Apron nicht mit eingerechnet obwohl der auf
       * jeden fall anfallen wird! DAS MUSS MIT REIN!"
       *
       * Ich hatte ihn vorher an `apronGebucht` gehängt, mit dem Argument, eine Hochrechnung gehöre
       * nicht in eine Zahl, die sich an der Kasse messen lassen muss. Das Argument war schon damals
       * halb: die VORSTANDSZIELE zählen ungebucht mit, und zwar bewusst. Die GuV war also längst
       * eine Mischung aus Gebuchtem und Erwartetem — nur ausgerechnet beim größten Posten stand die
       * Hochrechnung daneben statt drin.
       *
       * An Chris' Ansicht: GuV −6,1, daneben ein Apron von −22,86, der „auf jeden Fall anfallen
       * wird". Die ausgewiesene Zahl war damit um den Faktor vier vom erwarteten Ergebnis entfernt —
       * aus einer schwarzen Null wurde in Wahrheit ein Minus von rund 29. Wer danach plant, plant
       * falsch.
       *
       * Was die Zeile leistet, bleibt: ihr `note` sagt weiterhin, ob gebucht oder hochgerechnet,
       * worauf sich die Hochrechnung stützt und was sie begrenzt. Der Unterschied ist sichtbar —
       * er entscheidet nur nicht mehr darüber, ob der Posten überhaupt vorkommt.
       */
      counted: true,
      // Der Apron wird erst am Saisonende abgerechnet, und Deckel wie Ausschüttung hängen am ENDrang.
      // Die Zeile sagt deshalb, worauf sie sich stützt — sonst läse sie sich wie ein gebuchter Posten.
      note: [
        parts.apronGebucht === true
          ? "gebucht"
          : parts.apronRank != null
            ? `Hochrechnung auf Platz ${parts.apronRank}, noch nicht gebucht`
            : "Hochrechnung, noch nicht gebucht",
        parts.apronGedeckelt ? "durch den Deckel begrenzt" : null,
        // Der Zustand der Linien steht in BEIDE Richtungen da. Nur die Warnung zu zeigen hiess:
        // „eingefroren" war die Abwesenheit eines Hinweises — und damit von „diese Ansicht kennt
        // den Apron nicht" nicht zu unterscheiden. Chris hat genau nach diesem Ausweis gefragt.
        parts.apronGebucht === true
          ? null
          : parts.apronFrozenLines === false
            ? "Linien noch nicht eingefroren"
            : parts.apronFrozenLines === true
              ? "Linien eingefroren"
              : null,
        // Die häufigste Erklärung für eine kleine oder glatte Zahl — sichtbar machen, nicht
        // verschweigen. Frueher stand hier `=== 0`; bei Hebel 0,03 fehlten damit 97 % der Abgabe
        // ohne ein Wort dazu (Meldung `6fv43h`).
        parts.apronGebucht !== true
          ? apronKonjunkturKurzhinweis({
              konjunkturhebel: parts.apronKonjunkturhebel,
              salaryFactor: parts.apronSalaryFactor,
            })
          : null,
      ]
        .filter(Boolean)
        .join(" · "),
    },
    {
      key: "boardziele",
      label: POSTEN_LABEL.boardziele,
      amount: objective,
      counted: true,
      note: parts.boardzieleGebucht === true ? "gebucht" : "Hochrechnung, noch nicht gebucht",
    },
    { key: "gehaelter", label: POSTEN_LABEL.gehaelter, amount: ausgabe(parts.salaryTotal), counted: true },
    {
      key: "gebaeude_unterhalt",
      label: POSTEN_LABEL.gebaeude_unterhalt,
      amount: ausgabe(parts.facilityUpkeep),
      counted: true,
      ...(parts.facilityUpkeepNotiz ? { note: parts.facilityUpkeepNotiz } : {}),
    },
    { key: "kreditzins", label: POSTEN_LABEL.kreditzins, amount: ausgabe(parts.loanInterest), counted: true },
    ...(parts.laufendePosten ?? []).filter((p) => p.key !== "sponsorenabend"),
    // Ab hier: cash-wirksam, aber KEINE GuV. Siehe Dateikopf.
    {
      key: "kredittilgung",
      label: POSTEN_LABEL.kredittilgung,
      amount: ausgabe(parts.loanPrincipal),
      counted: false,
      note: "Bilanzbewegung, nicht in der GuV",
    },
    {
      key: "transfers",
      label: POSTEN_LABEL.transfers,
      amount: round2(num(parts.transferNet)),
      counted: false,
      note: "eigene Spalte, nicht in der GuV",
    },
  ];

  const counted = posten.filter((entry) => entry.counted);
  const einnahmen = round1(counted.filter((entry) => entry.amount > 0).reduce((sum, entry) => sum + entry.amount, 0));
  const ausgaben = round1(-counted.filter((entry) => entry.amount < 0).reduce((sum, entry) => sum + entry.amount, 0));
  const guv = round1(counted.reduce((sum, entry) => sum + entry.amount, 0));

  return { teamId: parts.teamId, posten, einnahmen, ausgaben, guv };
}

/** TV-Gelder-Posten (Betrag und Notiz) aus einer fertigen Postenliste; `null`, wenn es ihn nicht gibt (Ligageld gilt nicht). Client-sicher. */
export function tvGeldAusPosten(posten: readonly SeasonGuvPosten[] | null | undefined): { betrag: number; note: string | null } | null {
  const p = posten?.find((entry) => entry.key === "tvgeld");
  return p ? { betrag: p.amount, note: p.note ?? null } : null;
}

/**
 * TV-Gelder einer Tabellenzeile: das eigene Feld `tvGeldCash` (kommt fuer ALLE Teams der Liga, TV-Gelder sind Ligageld und stehen nicht im Nebel),
 * sonst der Posten der GuV (nur wo die GuV-Posten sichtbar sind). `null` ohne Ligageld.
 */
export function tvGeldVonZeile(zeile: { tvGeldCash?: number | null; guvPosten?: readonly SeasonGuvPosten[] | null }): number | null {
  if (zeile.tvGeldCash != null && Number.isFinite(zeile.tvGeldCash)) return zeile.tvGeldCash;
  return tvGeldAusPosten(zeile.guvPosten)?.betrag ?? null;
}

/** Die Sponsor-Zahl OHNE TV-Gelder (Gesamtsumme minus TV), fuer Spalten, die beide getrennt zeigen. Ohne TV unveraendert. */
export function sponsorOhneTvGeld(sponsorTotal: number | null | undefined, tvGeld: number | null | undefined): number | null {
  if (sponsorTotal == null || !Number.isFinite(sponsorTotal)) return null;
  return tvGeld != null && Number.isFinite(tvGeld) ? round2(sponsorTotal - tvGeld) : sponsorTotal;
}

/**
 * Summiert eine bereits gebaute Postenliste wieder auf. Nötig, weil die Liste über den Feed durch
 * die Oberfläche wandert: dort liegen nur noch die Posten vor, nicht die Rohgrößen, und der Hover
 * soll die Summe nicht ein zweites Mal aus anderen Zahlen bilden.
 */
export function seasonGuvFromPosten(teamId: string, posten: SeasonGuvPosten[]): SeasonGuv {
  const counted = posten.filter((entry) => entry.counted);
  return {
    teamId,
    posten,
    einnahmen: round1(counted.filter((entry) => entry.amount > 0).reduce((sum, entry) => sum + entry.amount, 0)),
    ausgaben: round1(-counted.filter((entry) => entry.amount < 0).reduce((sum, entry) => sum + entry.amount, 0)),
    guv: round1(counted.reduce((sum, entry) => sum + entry.amount, 0)),
  };
}

// ── Beschaffung der Rohgrößen aus dem Spielstand ───────────────────────────────────────────────

export type FacilitySeasonCash = {
  /** Bruttoeinnahme aller Gebäude. */
  income: number;
  /** Nur der tatsächlich BEZAHLTE Unterhalt (Season-End-Semantik: reicht das Cash nicht, bleibt er liegen). */
  paidUpkeep: number;
  incomeRows: { label: string; income: number }[];
  upkeepRows: { label: string; upkeep: number }[];
};

/**
 * Client-safer Nachbau von `previewFacilitySeasonEndFinance` — bewusst OHNE dessen
 * node:crypto/better-sqlite3-Importe, die sonst ins Client-Bundle wanderten. Identische Reihenfolge
 * (FACILITY_CATALOG) und identische Buchungsregel, damit die Anzeige bit-genau zu dem passt, was am
 * Saisonende wirklich gebucht wird. `tests/finanzen-gebaeude-nachbau-gleich-original.test.ts` hält
 * beide Wege aneinander.
 *
 * Vorher lebte diese Funktion privat im Finanzen-View-Model; sie steht jetzt hier, weil sie zur
 * gemeinsamen GuV gehört und nicht zu einer einzelnen Ansicht.
 *
 * UNTERHALT IST PFLICHT — GEMESSEN, NICHT VERMUTET. Bis zum Finanz-Audit (11.08.2026) sprang dieser
 * Nachbau eine Unterhaltszeile über, wenn Cash + Einnahmen sie nicht mehr deckten
 * („will_disable_unpaid"). Das Original hat diese Regel längst aufgegeben: `buildRows` bucht den
 * Unterhalt immer ab und lässt das Cash notfalls ins Minus laufen (der Notkredit-Backstop fängt es
 * danach auf). Am aktiven Spielstand (`new-game-1786465783606-0kalpx`) trennte das drei von 32 Teams:
 * Project Suicide (Cash 1,69) sah 0,0 statt 1,8 C Unterhalt, Stronghold Crusaders (Cash 0,13) 0,0
 * statt 1,5 C — also genau die klammen Teams, für die es zählt.
 *
 * `cashBefore` bleibt in der Signatur, ist aber bewusst OHNE Wirkung: die Aufrufer reichen ihn
 * weiter, und ein entfernter Parameter würde nur so aussehen, als sei die Frage „reicht das Cash?"
 * vergessen worden. Sie ist beantwortet — sie stellt sich nicht mehr.
 */
export function computeFacilitySeasonCash(
  gameState: GameState,
  teamId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  cashBefore: number | null,
): FacilitySeasonCash {
  // ARENA (22.11.): mit der Arena-Regel zahlt "Arena Upgrade" nichts; der Unterhalt der Ausbau-Schritte steht als eigene Zeile.
  const teamFacilities = ohneAltesArenaGebaeude(gameState, getTeamFacilityState(gameState, teamId));
  const seasonId = gameState.season.id;
  const arenaPopularityFactor = computeTeamBeliebtheitFromGameState(gameState, teamId).value;

  const rows = FACILITY_CATALOG.map((facility) => {
    const effectLevel = getFacilityLevel(teamFacilities, facility.facilityId);
    const efficiencyPct = getFacilityEfficiency(teamFacilities, facility.facilityId).efficiencyPct;
    const popularityFactor = einnahmeBeliebtheitSkaliert(facility.facilityId, teamFacilities) ? arenaPopularityFactor : 1;
    return {
      label: facility.label,
      income: round2((facilityBaseIncome(teamFacilities, facility.facilityId, effectLevel) * efficiencyPct * popularityFactor) / 100),
      upkeep: round2(calculateFacilitySeasonUpkeep(facility.facilityId, teamFacilities)),
      alreadyPaid: teamFacilities.facilities[facility.facilityId]?.lastPaidSeasonId === seasonId,
    };
  });

  const upkeepRows: { label: string; upkeep: number }[] = [];
  let paidUpkeepTotalRaw = 0;
  for (const row of rows) {
    if (row.upkeep <= 0 || row.alreadyPaid) continue;
    upkeepRows.push({ label: row.label, upkeep: round2(row.upkeep) });
    paidUpkeepTotalRaw += row.upkeep;
  }

  const arenaUnterhalt = arenaUnterhaltDerSaison(gameState, teamId);
  if (arenaUnterhalt > 0) {
    upkeepRows.push({ label: "Arena (Ausbau-Schritte)", upkeep: round2(arenaUnterhalt) });
    paidUpkeepTotalRaw += arenaUnterhalt;
  }

  // Rundung wie im Original (`roundValue`, 2 Nachkommastellen). Vorher stand hier `round1`; am
  // aktiven Spielstand wies das für Silver Soldiers 10,2 statt 10,24 C Gebäude-Einnahme aus.
  return {
    income: round2(rows.reduce((sum, row) => sum + row.income, 0)),
    paidUpkeep: round2(paidUpkeepTotalRaw),
    incomeRows: rows
      .filter((row) => row.income > 0)
      .map((row) => ({ label: row.label, income: round2(row.income) }))
      .sort((left, right) => right.income - left.income),
    upkeepRows: upkeepRows.sort((left, right) => right.upkeep - left.upkeep),
  };
}

/** Ein laufender Kredit, in Rate = Zins + Tilgung zerlegt — Feld für Feld die Season-End-Rundung. */
export type TeamLoanShareRow = {
  loanId: string;
  /** "Bank" oder der Name des verleihenden Teams. */
  lenderName: string;
  /** Volle Saisonrate (Zins + Tilgung) — das, was wirklich vom Cash abgeht. */
  installment: number;
  /** Zinsanteil der Rate — die GuV-Ausgabe. */
  interest: number;
  /** Tilgungsanteil der Rate — Bilanzbewegung (Restschuld runter), KEINE GuV-Ausgabe. */
  principal: number;
  /** Restschuld heute. */
  outstanding: number;
  /** Verbleibende Saisons bis zur letzten Rate. */
  remainingSeasons: number;
  /** Raten-Saison: die Rate je Spieltag (sonst fehlt das Feld). */
  rateJeSpieltag?: number;
};

/**
 * Jeder laufende Kredit eines Teams, in Rate = Zins + Tilgung zerlegt. DIE eine Stelle für diese
 * Zerlegung: `computeTeamLoanShares` summiert nur noch hierüber, und die Finanzen-Ansicht liest
 * ihre Kreditzeilen aus derselben Liste — keine zweite Formel für dieselbe Aufteilung.
 * Rundung je Kredit wie im Season-End-Settlement (`round1`), damit Zeilen und Summen bit-genau
 * zu `getTeamAnnualLoanInterest` passen.
 */
export function computeTeamLoanShareRows(gameState: GameState, teamId: string): TeamLoanShareRow[] {
  return (gameState.seasonState.loans ?? [])
    .filter((loan) => loan.borrowerTeamId === teamId && loan.status === "active")
    .map((loan) => {
      // RATEN JE SPIELTAG (22.11.): in einer Raten-Saison Saisonsumme der Spieltagsraten (gebucht plus offen), sonst wie bisher.
      const z = kreditSaisonZerlegung(gameState, loan);
      const installment = z.jeSpieltag ? round1(z.rate) : round1(loan.installmentPerSeason ?? 0);
      const interest = z.jeSpieltag ? round1(z.zins) : round1(loan.principalOutstanding * loan.interestRatePerSeason);
      return {
        loanId: loan.loanId,
        lenderName:
          loan.lenderType === "team"
            ? vereinsName(gameState, loan.lenderTeamId ?? "Team")
            : "Bank",
        installment,
        interest,
        principal: Math.max(0, round1(installment - interest)),
        outstanding: round1(loan.principalOutstanding),
        remainingSeasons: loan.seasonsRemaining,
        ...(z.jeSpieltag ? { rateJeSpieltag: ratenSicht(gameState, loan)?.rateJeSpieltag } : {}),
      };
    })
    .sort((left, right) => right.installment - left.installment);
}

/**
 * Zins- und Tilgungsanteil der laufenden Kredite eines Teams — getrennt, weil nur der Zins zählt.
 * Der Zins kommt aus `getTeamAnnualLoanInterest`, damit es auch hier keine zweite Definition gibt.
 */
export function computeTeamLoanShares(gameState: GameState, teamId: string): { interest: number; principal: number } {
  const interest = getTeamAnnualLoanInterest(gameState, teamId);
  // Tilgung = Rate − Zins, je Kredit gerundet wie im Season-End-Settlement (siehe Rows-Helfer).
  const principal = round1(computeTeamLoanShareRows(gameState, teamId).reduce((sum, row) => sum + row.principal, 0));
  return { interest, principal };
}

// ── Hover-Text ────────────────────────────────────────────────────────────────────────────────

function formatSigned(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded > 0 ? "+" : rounded < 0 ? "" : ""}${rounded.toLocaleString("de-DE", { maximumFractionDigits: 2 })}`;
}

/**
 * Der Hover: jeder Posten auf einer Zeile, auch bei 0, danach die Abgrenzung. Genau das war die
 * Forderung — eine Zahl, deren Bestandteile man nicht sieht, muss man nachrechnen, und dann glaubt
 * man ihr trotzdem nicht.
 */
export function buildSeasonGuvHoverText(guv: SeasonGuv): string {
  const zeilen = guv.posten
    .filter((entry) => entry.counted)
    .map((entry) => `${entry.label}${entry.note ? ` (${entry.note})` : ""}: ${formatSigned(entry.amount)}`);
  const abgrenzung = guv.posten
    .filter((entry) => !entry.counted)
    .map((entry) => `${entry.label}: ${formatSigned(entry.amount)} — ${entry.note ?? "nicht in der GuV"}`);
  return [
    `GuV ${formatSigned(guv.guv)} = Einnahmen ${formatSigned(guv.einnahmen)} − Ausgaben ${formatSigned(guv.ausgaben)}`,
    "",
    ...zeilen,
    "",
    ...abgrenzung,
    "",
    guv.posten.some((entry) => entry.key === "tvgeld")
      ? "Dieselbe Rechnung im Saisonstand, im Sponsoren-Reiter und im Finanzen-Reiter. Einnahmen sind TV-Gelder (Ligageld), Sponsoren, Gebäude und Apron."
      : "Dieselbe Rechnung im Saisonstand, im Sponsoren-Reiter und im Finanzen-Reiter. Preisgeld gibt es nicht mehr — Einnahmen sind Sponsoren, Gebäude und Apron.",
  ].join("\n");
}
