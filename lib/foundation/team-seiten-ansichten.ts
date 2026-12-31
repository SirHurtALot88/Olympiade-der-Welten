/**
 * TEAM-SEITE, REITER VERTRAEGE / TRANSFERS / PROFIL und LIGA-UEBERSICHT (29.11.): die reinen Rechenstellen, ohne React.
 * Vorlage `public/mockups/teams-modern-24-11.html`, Entscheidungen `docs/design/spieler-teams-modern-24-11.md` Abschnitt 6a,
 * Bau `docs/design/teams-seite-bau-29-11.md`.
 *
 * Alles hier liest vorhandene Rechenstellen (gezeigt = gebucht); neu ist nur die Darstellung fuer fremde Teams:
 *  - Kasse fremder Teams als SPANNE mit wechselnder Breite (Entscheidung 5): Breite 10 bis 30 in 5er-Schritten, je Team und Saison
 *    stabil (kein Flackern), die Lage der Spanne um den wahren Wert wechselt ebenfalls.
 *  - Gehaltssumme fremder Teams in 10er-Schritten (Entscheidung 5).
 *  - Der Finanzwert (Team-Matrix) kommt hier nirgends vor (Entscheidung 5: reiner Hintergrundwert, gilt fuer alle Seiten).
 *  - Keine Rollen-Etiketten (Entscheidung 7).
 */
import { klubName, wechselKlubs } from "@/lib/foundation/wechsel-wege";
import type { GameState, RosterEntry, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { stufenSchwellenAusPool, type StufenSchwellenSpalte } from "@/lib/foundation/stufen-farbe";
import { transferVertragsEndSaison } from "@/lib/contracts/vertragsende";

/** „Saison 2“ aus der Saison-Kennung (`season-2`); sonst der Name. Deutsch, wie die ganze App. */
export function saisonText(seasonId: string | null | undefined, seasonName?: string | null): string {
  const n = /(\d+)$/.exec(seasonId ?? "");
  if (n) return `Saison ${Number(n[1])}`;
  return seasonName ?? seasonId ?? "";
}

/** Ganze Zahl mit Tausenderpunkt („7.835“). */
export function zahlTausend(wert: number): string {
  return Math.round(wert).toLocaleString("de-DE");
}

/* ------------------------------------------------------------------------------------------------ Nebel fuer Geld */

/** Kleiner, stabiler Hash (FNV-1a) fuer die feste Lage der Spannen. */
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export type GeldSpanne = { von: number; bis: number; breite: number };

/**
 * Kasse eines FREMDEN Teams als Spanne. Breite 10 bis 30 (5er-Schritte), je Team und Saison fest; der wahre Wert liegt immer in
 * [von, bis), die Lage darin wechselt ebenfalls mit Team und Saison. Nie eine feste 10er-Stufe.
 */
export function kasseSpanne(kasse: number, teamId: string, seasonId: string): GeldSpanne {
  const h = hash32(`${teamId}|${seasonId}|kasse`);
  const breite = 10 + 5 * (h % 5);
  const spielraum = breite / 5 - 1; // Anzahl 5er-Schritte, um die der Anfang unter dem Wert liegen darf
  const versatz = 5 * (Math.floor(h / 5) % (spielraum + 1));
  const von = 5 * Math.floor(kasse / 5) - versatz;
  return { von, bis: von + breite, breite };
}

/** Breite der Kassen-Spanne eines Teams in einer Saison (fest, aus `kasseSpanne`). */
export function kasseBreite(teamId: string, seasonId: string): number {
  return 10 + 5 * (hash32(`${teamId}|${seasonId}|kasse`) % 5);
}

/**
 * Die EINE feste Stufenzahl einer fremden Kasse (Nebel-Kasse Schritt 2): die Mitte der angezeigten Spanne. Der Server setzt sie
 * statt des wahren Werts in den Spielstand des Browsers; die Anzeige macht daraus mit `spanneAusStufenwert` wieder genau die Spanne,
 * die `kasseSpanne` fuer den wahren Wert zeigt. Sie traegt also nicht mehr Information als die Spanne selbst.
 */
export function kasseStufenwert(kasse: number, teamId: string, seasonId: string): number {
  const s = kasseSpanne(kasse, teamId, seasonId);
  return s.von + s.breite / 2;
}

/** Umkehrung von `kasseStufenwert`: aus der Stufenzahl wieder die Spanne (Breite je Team und Saison fest). */
export function spanneAusStufenwert(stufenwert: number, teamId: string, seasonId: string): GeldSpanne {
  const breite = kasseBreite(teamId, seasonId);
  const von = stufenwert - breite / 2;
  return { von, bis: von + breite, breite };
}

export function formatSpanne(s: GeldSpanne): string {
  return `${s.von.toString().replace("-", "−")}–${s.bis.toString().replace("-", "−")}`;
}

/** Gehaltssumme eines FREMDEN Teams in 10er-Schritten („40–50“). */
export function gehaltsSpanne10(summe: number): GeldSpanne {
  const von = 10 * Math.floor(summe / 10);
  return { von, bis: von + 10, breite: 10 };
}

/** Gehalt eines Spielers eines FREMDEN Teams, solange er nicht gescoutet ist: Stufe zu 4 C je Saison („4–8“), nie ein Bereich um den wahren Wert. */
export function gehaltsStufe4(gehalt: number): GeldSpanne {
  const von = 4 * Math.floor(gehalt / 4);
  return { von, bis: von + 4, breite: 4 };
}

/* ------------------------------------------------------------------------------------------------ Vertraege */

export type VertragsEingabe = {
  restSaisons: number;
  gehalt: number | null;
  plan: ReadonlyArray<{ seasonOffset: number; salary: number }> | null | undefined;
};

/** Was ein Vertrag in Saison `n` (1 = laufende) bindet: der Zahlplan, sonst das Jahresgehalt, solange die Laufzeit reicht. */
export function gebundenInSaison(e: VertragsEingabe, n: number): number {
  if (e.restSaisons < n) return 0;
  // Position im Plan, nicht `seasonOffset`: gelaufene Jahre fallen vorne weg, der Offset zählt aber ab der Unterschrift weiter
  // (Zeile 0 = laufende Saison, wie in `buildTeamContractSeasonTable`).
  const aus = e.plan?.[n - 1]?.salary;
  if (typeof aus === "number" && Number.isFinite(aus)) return aus;
  return e.gehalt != null && Number.isFinite(e.gehalt) ? e.gehalt : 0;
}

export type AuslaufStand = {
  /** Anzahl Spieler, deren Vertrag nach Saison 1, 2, 3 bzw. spaeter endet. */
  nach: [number, number, number, number];
  /** Gebundene Gehaelter je Saison 1 bis 4 (C). */
  gebunden: [number, number, number, number];
  gesamt: number;
};

export function auslaufStand(eingaben: readonly VertragsEingabe[]): AuslaufStand {
  const nach: [number, number, number, number] = [0, 0, 0, 0];
  const gebunden: [number, number, number, number] = [0, 0, 0, 0];
  for (const e of eingaben) {
    const idx = Math.max(0, Math.min(3, Math.round(e.restSaisons) - 1));
    nach[idx] += 1;
    for (let n = 1; n <= 4; n += 1) gebunden[n - 1] += gebundenInSaison(e, n);
  }
  return { nach, gebunden, gesamt: eingaben.length };
}

/** Anteil am Gehaltstopf in Prozent (Gehalt gegen die Summe der Jahresgehaelter des Kaders). */
export function anteilAmGehalt(gehalt: number | null, summe: number): number | null {
  if (gehalt == null || !(summe > 0)) return null;
  return (gehalt / summe) * 100;
}

/* ------------------------------------------------------------------------------------------------ Transfers */

export type TransferZeile = {
  id: string;
  saisonId: string;
  art: "zugang" | "abgang" | "vertragsende";
  spieltag: number | null;
  phaseText: string;
  playerId: string;
  name: string;
  vonAn: { teamId: string | null; text: string };
  abloese: number;
  netto: number | null;
  gehalt: number;
  laufzeit: number;
  /** Letzte Vertragssaison laut Buchung (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  mwDamals: number;
  weg: string;
  happenedAt: string;
  /** Kaderaufbau aus dem Startbudget (Startkader und Käufe/Verkäufe vor Spieltag 1 der ersten Saison): kein Transfer, zählt nicht in Saldo oder Anzahl. */
  kaderaufbau?: boolean;
};

export function wegText(source: string | null | undefined, phase: string | null | undefined): string {
  const s = `${source ?? ""} ${phase ?? ""}`.toLowerCase();
  if (s.includes("draft")) return "Draft";
  if (s.includes("ai_") || s.includes("preseason") || s.includes("lifecycle") || s.includes("derived")) return "KI-Kauflauf";
  if (s.includes("renewal")) return "Verlängerung";
  return "Transfermarkt";
}

/**
 * Zu- und Abgaenge EINER Saison (Standard: die laufende, Entscheidung 4); die Transferchronik (19.12.) ruft es je Saison auf.
 * Neueste zuerst.
 */
export function transferZeilen(gameState: GameState, teamId: string, seasonId?: string | null): TransferZeile[] {
  const saisonId = seasonId ?? gameState.season?.id;
  const teamName = (id: string | null) => klubName(gameState, id) ?? "Freier Markt";
  const tagVon = (id: string | null | undefined): number | null => {
    if (!id) return null;
    const n = /(\d+)$/.exec(id);
    return n ? Number(n[1]) : null;
  };
  const zeilen: TransferZeile[] = [];
  for (const t of gameState.transferHistory ?? ([] as TransferHistoryEntry[])) {
    if (t.seasonId !== saisonId) continue;
    const zu = t.toTeamId === teamId;
    const ab = t.fromTeamId === teamId;
    if (!zu && !ab) continue;
    const art: TransferZeile["art"] = t.transferType === "contract_exit" ? "vertragsende" : zu ? "zugang" : "abgang";
    const klubs = wechselKlubs(gameState, t);
    const gegenueber = zu ? klubs.vonId : klubs.anId;
    // Raten: die vereinbarte Abloese zaehlt als Erloes, auch wenn sie erst in der naechsten Saison auf dem Konto ist.
    const raten = t.transferType === "sell" ? (gameState.seasonState?.abloeseRatenPlaene ?? []).find((p) => p.playerId === t.playerId && p.verkaeuferTeamId === teamId && p.kaufSeasonId === t.seasonId && Math.abs(p.gesamt - t.fee) < 0.005) : undefined;
    zeilen.push({
      id: t.id,
      saisonId: t.seasonId,
      art,
      spieltag: tagVon(t.matchdayId),
      phaseText: t.phase ?? "",
      playerId: t.playerId,
      name: t.playerName ?? gameState.players.find((p) => p.id === t.playerId)?.name ?? t.playerId,
      vonAn: { teamId: gegenueber, text: teamName(gegenueber) },
      abloese: t.fee,
      // TRANSFER_GELD_SOFORT: was schon bei der Einigung geflossen ist, gehoert zum Erloes dieses Verkaufs.
      netto: raten ? raten.gesamt - (t.buyoutCost ?? 0) - (t.vermittlerGebuehr ?? 0) : t.netCashImpact != null ? t.netCashImpact + (t.transferType === "sell" ? (t.vorabBezahlt ?? 0) : 0) : t.buyoutCost != null ? t.fee - t.buyoutCost : null,
      gehalt: t.salary,
      laufzeit: t.remainingContractLength,
      vertragBis: transferVertragsEndSaison(t, gameState.season?.matchdayIds?.length),
      mwDamals: t.marketValue,
      weg: wegText(t.source, t.phase),
      happenedAt: t.happenedAt,
    });
  }
  return zeilen.sort((a, b) => b.happenedAt.localeCompare(a.happenedAt));
}

/** Wann der Wechsel gebucht wurde: im Transfer- oder Saisonende-Fenster (nicht an einem Spieltag), sonst der Spieltag. */
export function zeitText(z: Pick<TransferZeile, "spieltag" | "phaseText" | "weg">): string {
  const p = z.phaseText.toLowerCase();
  if (p.includes("draft") || z.weg === "Draft") return "Draft";
  if (p.includes("window") || p.includes("sell_phase") || p.includes("preseason") || p.includes("season_end")) return "Fenster";
  if (z.weg === "Verlängerung") return "Vertragsende";
  return z.spieltag != null ? `ST ${z.spieltag}` : "Fenster";
}

/**
 * Farbskala der Transferzahlen (Chris, 18.12.): Vergleichsfeld sind ALLE gebuchten Wechsel der laufenden Saison in der Liga
 * (nicht nur die Zeilen dieses Teams), Stufen wie überall 10/20/40/20/10 (`stufen-farbe.ts`). Reine Anzeige.
 * `hoch` färbt den höchsten Wert am besten (Erlös, Marktwert), `tief` den niedrigsten (Kosten, Gehalt): dafür das Vorzeichen
 * des Pools gedreht. Ohne mindestens fünf Vergleichswerte oder ohne Spreizung gibt es keine Farbe.
 */
export type TransferFarbSkala = { abloeseHoch: StufenSchwellenSpalte | null; abloeseTief: StufenSchwellenSpalte | null; gehaltTief: StufenSchwellenSpalte | null };

export function transferFarbSkala(gameState: GameState, seasonId?: string | null): TransferFarbSkala {
  const saisonId = seasonId ?? gameState.season?.id;
  const eintraege = (gameState.transferHistory ?? ([] as TransferHistoryEntry[])).filter((t) => t.seasonId === saisonId);
  const abloesen = eintraege.filter((t) => t.transferType !== "contract_exit" && t.fee > 0).map((t) => t.fee);
  const gehaelter = eintraege.filter((t) => t.salary > 0).map((t) => t.salary);
  return {
    abloeseHoch: stufenSchwellenAusPool(abloesen),
    abloeseTief: stufenSchwellenAusPool(abloesen.map((w) => -w)),
    gehaltTief: stufenSchwellenAusPool(gehaelter.map((w) => -w)),
  };
}

export type TransferBilanz = {
  ausgaben: number;
  einnahmen: number;
  saldo: number;
  zugaenge: number;
  abgaenge: number;
  topKauf: TransferZeile | null;
  topVerkauf: TransferZeile | null;
};

export function transferBilanz(zeilen: readonly TransferZeile[]): TransferBilanz {
  let ausgaben = 0;
  let einnahmen = 0;
  let zugaenge = 0;
  let abgaenge = 0;
  let topKauf: TransferZeile | null = null;
  let topVerkauf: TransferZeile | null = null;
  for (const z of zeilen) {
    if (z.art === "zugang") {
      ausgaben += z.abloese;
      zugaenge += 1;
      if (!topKauf || z.abloese > topKauf.abloese) topKauf = z;
    } else {
      einnahmen += z.netto ?? z.abloese;
      abgaenge += 1;
      if (z.art === "abgang" && (!topVerkauf || (z.netto ?? z.abloese) > (topVerkauf.netto ?? topVerkauf.abloese))) topVerkauf = z;
    }
  }
  return { ausgaben, einnahmen, saldo: einnahmen - ausgaben, zugaenge, abgaenge, topKauf, topVerkauf };
}

/* ------------------------------------------------------------------------------------------------ Liga-Uebersicht */

export type LigaSortSchluessel = "platz" | "punkte" | "kader" | "kaderwert" | "kasse" | "gehalt" | "apron" | "fans" | "arena" | "name";

export type LigaZeile = {
  teamId: string;
  name: string;
  liga: string | null;
  platz: number | null;
  punkte: number | null;
  /** Kaderstaerke: Rang in der eigenen Liga und, klein daneben, gegen alle 32 (Rang 1 ist der beste). */
  kaderRangLiga: number | null;
  kaderRangAlle: number | null;
  /** Kasse: exakt nur beim eigenen Team, sonst eine Spanne mit wechselnder Breite. */
  kasseExakt: number | null;
  kasseSpanne: GeldSpanne | null;
  /** Rang der Kasse in der Liga (Rang 1 = meiste Kasse), nur sortierend benutzt, bei fremden Teams nicht gezeigt. */
  kasseSort: number;
  /** Kaderwert: Summe der Marktwerte; bei einer Spanne deren Mitte (nur Sortierschlüssel, nie der wahre Wert). */
  kaderMw: number | null;
  /** Spannen-Spiel, fremdes Team: Kaderwert nur als Spanne (dieselbe wie im Teamprofil); sonst `null`. */
  kaderMwText?: string | null;
  /** Gehaltssumme als Text: exakt beim eigenen Team, sonst in 10er-Schritten. */
  gehalt10: string | null;
  /** Sortierschluessel der Gehaltssumme: exakt oder Mitte der Nebel-Stufe, nie der wahre Wert fremder Teams. */
  gehaltSort?: number | null;
  fans: number | null;
  stimmung: number | null;
  plaetze: number | null;
  auslastung: number | null;
  sponsor: string | null;
  manager: string;
  mensch: boolean;
  eigen: boolean;
  /**
   * Apron-Hochrechnung (19.12.): was die Luxussteuer-Linien das Team kosten oder bringen. Reine Anzeige,
   * jede Zahl aus `buildApronProjection` (dieselbe Funktion wie die Saisonend-Buchung), nichts neu gerechnet.
   * `null` = nicht berechenbar (kein Kader, keine Liga-Gehaelter).
   */
  apron?: LigaApron | null;
};

export type LigaApron = {
  /** Verhandelte, geglaettete Gehaltssumme: die Bemessungsgrundlage gegen die Linien. */
  gehaltsbasis: number;
  line1: number;
  line2: number;
  /** Gehaltsbasis minus Linie (positiv = drueber). */
  abstandLinie1: number;
  abstandLinie2: number;
  abgabe: number;
  ausgleich: number;
  /** Ausgleich minus Abgabe: das, was am Saisonende aufs Cash ginge. */
  netto: number;
  empfaenger: boolean;
  gedeckelt: boolean;
};

export function sortiereLiga(zeilen: readonly LigaZeile[], schluessel: LigaSortSchluessel, richtung: "auf" | "ab"): LigaZeile[] {
  const wert = (z: LigaZeile): number | string | null => {
    switch (schluessel) {
      case "platz":
        return z.platz;
      case "punkte":
        return z.punkte;
      case "kader":
        return z.kaderRangLiga;
      case "kaderwert":
        return z.kaderMw;
      case "kasse":
        return z.kasseSort;
      case "gehalt":
        return z.gehaltSort ?? null;
      case "apron":
        return z.apron ? z.apron.netto : null;
      case "fans":
        return z.fans;
      case "arena":
        return z.plaetze;
      case "name":
        return z.name;
    }
  };
  const faktor = richtung === "auf" ? 1 : -1;
  return [...zeilen].sort((a, b) => {
    const x = wert(a);
    const y = wert(b);
    if (x == null && y == null) return a.name.localeCompare(b.name, "de");
    if (x == null) return 1;
    if (y == null) return -1;
    const d = typeof x === "string" || typeof y === "string" ? String(x).localeCompare(String(y), "de") : x - y;
    return d !== 0 ? d * faktor : a.name.localeCompare(b.name, "de");
  });
}

/** Rang je Wert absteigend (hoechster Wert = Rang 1), Gleichstand teilt den Rang nicht (stabile Reihenfolge). */
export function rangAbsteigend(werte: ReadonlyArray<{ teamId: string; wert: number }>): Map<string, number> {
  const sortiert = [...werte].sort((a, b) => b.wert - a.wert || a.teamId.localeCompare(b.teamId));
  return new Map(sortiert.map((w, i) => [w.teamId, i + 1] as const));
}

/* ------------------------------------------------------------------------------------------------ Profil */

export type VorstandVertrauenStufe = "hoch" | "mittel" | "niedrig";

/** Fremde Teams: das Vorstandsvertrauen nur grob (Nebel), nie als Zahl. */
export function vertrauenGrob(vertrauen: number | null | undefined): VorstandVertrauenStufe | null {
  if (typeof vertrauen !== "number" || !Number.isFinite(vertrauen)) return null;
  return vertrauen >= 7 ? "hoch" : vertrauen >= 4 ? "mittel" : "niedrig";
}

/** Wunsch-Anteile der vier Achsen aus der Team-Matrix (Prozent, Summe 100). */
export function wunschAnteile(id: { pow: number; spe: number; men: number; soc: number } | null | undefined): [number, number, number, number] | null {
  if (!id) return null;
  const w = [id.pow, id.spe, id.men, id.soc].map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const s = w.reduce((a, b) => a + b, 0);
  if (s <= 0) return null;
  return w.map((v) => Math.round((v / s) * 100)) as [number, number, number, number];
}

export type RosterEintragLeicht = Pick<RosterEntry, "id" | "playerId" | "teamId" | "contractLength">;
