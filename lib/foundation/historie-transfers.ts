/**
 * TRANSFERS-REITER DER HISTORIE (Mockup 18.11.) — die reine Rechnung hinter der Ansicht.
 *
 * KADERAUFBAU GETRENNT VON TRANSFERS (Buchungsregel aus #1634, `lib/season/transferbilanz-buchung.ts`): Kaeufe und
 * Verkaeufe des Fensters vor Saison 1 sind Kaderaufbau aus dem Startbudget und zaehlen in keine Transferbilanz.
 * `buchungsArt` kommt schon aus `useHistoryV2Derivations`; hier wird nur getrennt, gezaehlt und geordnet.
 *
 * PICK UND RUNDE: der Draft speichert sie nicht (`TransferHistoryEntry` kennt weder Pick-Nummer noch Runde). Der
 * Kaderaufbau wird deshalb nach Team gruppiert und nach Zeitstempel geordnet (Chris, Frage 5: Rueckfall).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  ermittleFensterSaisonId,
  ermittleLetzteSpieltageJeSaison,
  saisonNummer,
  spieltagNummer,
} from "@/lib/foundation/transfer-window-zuordnung";
import { istKaderaufbauSaison } from "@/lib/season/transferbilanz-buchung";

/** Das Minimum, das die Rechnung an einer Zeile liest (passt auf `TransferHistoryV2Row`). */
export type HistorieDealZeile = {
  transferId: string;
  playerId: string;
  playerName: string;
  seasonId: string;
  seasonLabel: string;
  type: "buy" | "sell" | "contract_exit";
  fromTeamId: string | null;
  fromTeamName: string | null;
  toTeamId: string | null;
  toTeamName: string | null;
  fee: number;
  salary: number;
  marketValue: number;
  guv: number | null;
  happenedAt: string;
  matchdayId?: string | null;
  buchungsArt?: "kaderaufbau" | "transfer" | "vertragsende";
};

/** Die Fenster-Saison einer Zeile (`seasonLabel` traegt bereits das Fenster, nicht die Saison des Eintrags). */
export function fensterNummer(zeile: Pick<HistorieDealZeile, "seasonLabel" | "seasonId">): number | null {
  return saisonNummer(zeile.seasonLabel) ?? saisonNummer(zeile.seasonId);
}

/** „Ende S2" (Verkaeufe am Saisonende), „vor ST 1" (Fenster vor Spieltag 1), „Saisonmitte" (das Fenster zur Mitte), sonst „ST n". */
export function zeitText(zeile: Pick<HistorieDealZeile, "seasonLabel" | "seasonId" | "matchdayId">, mitteSpieltag: number | null = null): string {
  const eigene = saisonNummer(zeile.seasonId);
  const fenster = fensterNummer(zeile);
  if (eigene != null && fenster != null && eigene < fenster) return `Ende S${eigene}`;
  const spieltag = spieltagNummer(zeile.matchdayId);
  if (spieltag == null || spieltag <= 1) return "vor ST 1";
  if (mitteSpieltag != null && (spieltag === mitteSpieltag || spieltag === mitteSpieltag + 1)) return "Saisonmitte";
  return `ST ${spieltag}`;
}

export type DealArt = "kauf" | "verkauf" | "abgang";

export function dealArt(zeile: Pick<HistorieDealZeile, "type">): DealArt {
  return zeile.type === "buy" ? "kauf" : zeile.type === "sell" ? "verkauf" : "abgang";
}

export type HistorieTrennung<T> = {
  /** Fenster vor Saison 1: Kaderaufbau aus dem Startbudget, kein Transfer. */
  kaderaufbau: T[];
  /** Alles andere ausser auslaufenden Vertraegen: Transfers. */
  transfers: T[];
  /** Verkauf durch Vertragsende (Chris 22.11.: zaehlt als Verkauf). Mit Ablöse (erster Draft-Vertrag) zaehlt sie als Einnahme. */
  abgaenge: T[];
};

export function trenneKaderaufbau<T extends Pick<HistorieDealZeile, "buchungsArt" | "type">>(zeilen: readonly T[]): HistorieTrennung<T> {
  const ergebnis: HistorieTrennung<T> = { kaderaufbau: [], transfers: [], abgaenge: [] };
  for (const zeile of zeilen) {
    if (zeile.buchungsArt === "kaderaufbau") ergebnis.kaderaufbau.push(zeile);
    else if (zeile.type === "contract_exit" || zeile.buchungsArt === "vertragsende") ergebnis.abgaenge.push(zeile);
    else ergebnis.transfers.push(zeile);
  }
  return ergebnis;
}

export type TeamBilanz = {
  teamId: string;
  teamName: string;
  deals: number;
  kaeufe: number;
  verkaeufe: number;
  /** Ausgaben (Ablösen der Kaeufe). */
  aus: number;
  /** Einnahmen (Ablösen der Verkaeufe). */
  ein: number;
};

/** Bilanz je Team aus Deals; Abgaenge (Vertragsende) zaehlen als Deal, eine gebuchte Ablöse (erster Draft-Vertrag) als Einnahme. */
export function bilanzJeTeam(
  zeilen: readonly Pick<HistorieDealZeile, "type" | "fee" | "fromTeamId" | "fromTeamName" | "toTeamId" | "toTeamName">[],
  namen?: ReadonlyMap<string, string>,
): TeamBilanz[] {
  const karte = new Map<string, TeamBilanz>();
  const eintrag = (teamId: string, name: string | null | undefined) => {
    const vorhanden = karte.get(teamId);
    if (vorhanden) return vorhanden;
    const neu: TeamBilanz = { teamId, teamName: namen?.get(teamId) ?? name ?? teamId, deals: 0, kaeufe: 0, verkaeufe: 0, aus: 0, ein: 0 };
    karte.set(teamId, neu);
    return neu;
  };
  for (const zeile of zeilen) {
    if (zeile.type === "buy" && zeile.toTeamId) {
      const e = eintrag(zeile.toTeamId, zeile.toTeamName);
      e.deals += 1;
      e.kaeufe += 1;
      e.aus += zeile.fee;
    }
    if ((zeile.type === "sell" || zeile.type === "contract_exit") && zeile.fromTeamId) {
      const e = eintrag(zeile.fromTeamId, zeile.fromTeamName);
      e.deals += 1;
      e.verkaeufe += 1;
      e.ein += zeile.fee;
    }
  }
  return [...karte.values()];
}

/** CSV mit Semikolon (deutsche Tabellenprogramme), eine Zeile je Deal. */
export function dealsAlsCsv(zeilen: readonly HistorieDealZeile[], mitteSpieltag: number | null = null): string {
  const kopf = ["Zeit", "Fenster", "Spieler", "Art", "Von", "An", "Abloese", "Gehalt", "Marktwert", "GuV", "Buchung"];
  const zahl = (wert: number | null) => (wert == null ? "" : String(wert).replace(".", ","));
  const text = (wert: string) => `"${wert.replace(/"/g, '""')}"`;
  const zeilenText = zeilen.map((zeile) =>
    [
      text(zeitText(zeile, mitteSpieltag)),
      text(zeile.seasonLabel),
      text(zeile.playerName),
      text(dealArt(zeile) === "abgang" ? "verkauf (vertragsende)" : dealArt(zeile)),
      text(zeile.fromTeamName ?? ""),
      text(zeile.toTeamName ?? ""),
      zahl(zeile.fee),
      zahl(zeile.salary),
      zahl(zeile.marketValue),
      zahl(zeile.guv),
      text(zeile.buchungsArt ?? ""),
    ].join(";"),
  );
  return [kopf.join(";"), ...zeilenText].join("\n");
}

/** Kennzahlen EINES Transferfensters aus der vollstaendigen Historie (nicht aus der geladenen Seite). */
export type FensterKennzahlen = {
  /** Alle Eintraege des Fensters (Kaeufe, Verkaeufe, Vertragsenden). */
  deals: number;
  /** Kaderaufbau (nur Fenster 1): Kaeufe und ihre Ablösesumme. */
  kaderaufbauPicks: number;
  kaderaufbauSumme: number;
  /** Kaderaufbau (nur Fenster 1): Ausgaben je Team (Ablösen seiner Kaeufe). */
  kaderaufbauJeTeam: Map<string, number>;
  /** Ohne Kaderaufbau: Transfers und Abgaenge, Umsatz = Ablösen der Kaeufe und der Abgaenge (die haben keinen Gegenkauf). */
  transferDeals: number;
  umsatz: number;
  /** Je Team ohne Kaderaufbau: Ausgaben (Kaeufe) und Einnahmen (Verkaeufe). */
  jeTeam: Map<string, { aus: number; ein: number }>;
  /** Minimale Zeilen des Fensters fuer `bilanzJeTeam` (Namen setzt der Aufrufer). */
  zeilen: Array<{
    type: "buy" | "sell" | "contract_exit";
    fee: number;
    fromTeamId: string | null;
    fromTeamName: string | null;
    toTeamId: string | null;
    toTeamName: string | null;
    buchungsArt: "kaderaufbau" | "transfer" | "vertragsende";
  }>;
};

/**
 * ABNAHME 19.11., Fehler F9 (docs/design/abnahme-saison-19-11.md): die Historie zaehlte „Picks“, „Deals“, „Umsatz“ und die
 * Fenster-Kacheln aus der GELADENEN Seite (die 100 neuesten Eintraege). Nach dem ersten Transferfenster stand deshalb
 * „Saison 1: 0 Picks aus dem Startbudget“ (381 waren es) und „Deals 100“ (es waren 202). Diese Kennzahlen kommen jetzt aus der
 * vollstaendigen Historie im Spielstand, nach derselben Fenster-Zuordnung wie Server und Liste (`ermittleFensterSaisonId`).
 * Schluessel: Fenster-Nummer (1, 2, ...).
 */
export function fensterKennzahlenAusHistorie(
  gameState: Pick<GameState, "transferHistory" | "season">,
): Map<number, FensterKennzahlen> {
  const eintraege = gameState.transferHistory ?? [];
  const letzte = ermittleLetzteSpieltageJeSaison(eintraege);
  const spieltageProSaison = gameState.season?.matchdayIds?.length ?? null;
  const karte = new Map<number, FensterKennzahlen>();
  for (const eintrag of eintraege) {
    const fensterId = ermittleFensterSaisonId(eintrag, letzte, spieltageProSaison);
    const nummer = saisonNummer(fensterId);
    if (nummer == null) continue;
    const k =
      karte.get(nummer) ??
      karte.set(nummer, { deals: 0, kaderaufbauPicks: 0, kaderaufbauSumme: 0, kaderaufbauJeTeam: new Map(), transferDeals: 0, umsatz: 0, jeTeam: new Map(), zeilen: [] }).get(nummer)!;
    k.deals += 1;
    const typ = eintrag.transferType as string;
    const art = typ === "contract_exit" ? "vertragsende" : istKaderaufbauSaison(fensterId) ? "kaderaufbau" : "transfer";
    k.zeilen.push({
      type: typ === "buy" || typ === "sell" ? typ : "contract_exit",
      fee: eintrag.fee ?? 0,
      fromTeamId: eintrag.fromTeamId ?? null,
      fromTeamName: null,
      toTeamId: eintrag.toTeamId ?? null,
      toTeamName: null,
      buchungsArt: art,
    });
    if (typ !== "contract_exit" && istKaderaufbauSaison(fensterId)) {
      if (typ === "buy") {
        k.kaderaufbauPicks += 1;
        k.kaderaufbauSumme += eintrag.fee ?? 0;
        if (eintrag.toTeamId) k.kaderaufbauJeTeam.set(eintrag.toTeamId, (k.kaderaufbauJeTeam.get(eintrag.toTeamId) ?? 0) + (eintrag.fee ?? 0));
      }
      continue;
    }
    k.transferDeals += 1;
    if (typ === "buy") {
      k.umsatz += eintrag.fee ?? 0;
      if (eintrag.toTeamId) {
        const t = k.jeTeam.get(eintrag.toTeamId) ?? k.jeTeam.set(eintrag.toTeamId, { aus: 0, ein: 0 }).get(eintrag.toTeamId)!;
        t.aus += eintrag.fee ?? 0;
      }
    } else if (eintrag.fromTeamId) {
      if (typ !== "sell") k.umsatz += eintrag.fee ?? 0;
      const t = k.jeTeam.get(eintrag.fromTeamId) ?? k.jeTeam.set(eintrag.fromTeamId, { aus: 0, ein: 0 }).get(eintrag.fromTeamId)!;
      t.ein += eintrag.fee ?? 0;
    }
  }
  return karte;
}
