/**
 * SAISONSTAND, die Lage EINER Liga (22.12.). Vorlage: public/mockups/saisonstand-22-12/, Doku docs/design/saisonstand-22-12.md.
 *
 * Reine Anzeige: Punkte, Platz und Bilanz kommen fertig aus den Tabellenzeilen, Tagespunkte aus dem Verlauf, die einzelnen Ergebnisse
 * aus der Duell-Matrix, Paarungen aus dem Spielplan. Gerechnet wird EINMAL je Spielstand und Liga, nicht beim Sortieren oder Klicken.
 * Fremde Kader erscheinen nur als Rang der Kaderstärke, nie als Stärkewert (Scouting-Nebel).
 */
import {
  baueVerlaufsLinien,
  bestimmeZone,
  formAusVerlauf,
  wertRaenge,
  type DuellEinsatz,
  type DuellZelle,
  type SaisonstandZeile,
  type SaisonVerlauf,
} from "@/lib/season/saisonstand-modern-logik";
import { addierePunkte, summierePunkte } from "@/lib/standings/punkte-format";

export const BEREICHE = ["pow", "spe", "men", "soc"] as const;
export type Bereich = (typeof BEREICHE)[number];

/** Zone einer Zeile, wie die Seite sie zeichnet: Meister, Aufstieg, Abstieg, Relegation (Liga 1) oder Aufstiegsspiele (Liga 2). */
export type LigaZone = "meister" | "auf" | "ab" | "rel" | "relauf";

export const ZONEN_NAME: Record<LigaZone, string> = { meister: "Meister", auf: "Aufstieg", ab: "Abstieg", rel: "Relegation", relauf: "Aufstiegsspiele" };

export function ligaZone(tier: SaisonstandZeile["leagueTier"], platz: number | null, groesse: number, mitPlayoff: boolean): LigaZone | null {
  const zone = bestimmeZone(tier, platz, groesse, mitPlayoff);
  if (zone === "titel") return "meister";
  if (zone === "aufstieg") return "auf";
  if (zone === "abstieg") return "ab";
  if (zone === "playoff") return tier === "liga2" ? "relauf" : "rel";
  return null;
}

/** Ein Ergebnis eines Teams in einer Disziplin an einem Spieltag. */
export type TagesSpiel = DuellEinsatz & { disciplineId: string };
/** Ein gewerteter Spieltag eines Teams: Punkte laut Verlauf, dazu seine Ergebnisse. */
export type TeamTag = { st: number; punkte: number | null; spiele: TagesSpiel[] };

export type RestSpiel = { st: number; matchdayId: string; gegnerId: string; heim: boolean };

export type SaisonTeam<Z> = {
  id: string;
  zeile: Z;
  platz: number;
  /** Platz in der Liga vor dem letzten gewerteten Spieltag (nach Spieltag 1: Startplatz); `null` ohne Angabe. */
  vorPlatz: number | null;
  /** Plätze gewonnen (+) oder verloren (−) am letzten gewerteten Spieltag, IN DER LIGA gezählt. */
  wechsel: number | null;
  zone: LigaZone | null;
  punkte: number | null;
  abstand: number | null;
  /** Gewertete Spieltage, ältester zuerst. */
  tage: TeamTag[];
  form: ReturnType<typeof formAusVerlauf>;
  /** Punkte aus den letzten drei gewerteten Spieltagen. */
  punkte3: number | null;
  /** Platz in der Liga nach jedem gewerteten Spieltag. */
  verlauf: number[];
  bereich: Record<Bereich, number | null>;
  bereichRang: Partial<Record<Bereich, number>>;
  /** Rang der Kaderstärke in der Liga (Summe der besten sechs je Disziplin über alle Disziplinen). */
  kaderRang: number | null;
  /** Rang der Kaderstärke je Disziplin in der Liga. */
  disziplinRang: Record<string, number>;
  naechsterGegnerId: string | null;
  rest: RestSpiel[];
};

export type LigaModellEingang<Z> = {
  /** Die Zeilen GENAU EINER Liga, `rank` = Platz in der Liga. */
  zeilen: readonly Z[];
  mitPlayoff: boolean;
  verlauf: SaisonVerlauf | null;
  /** Ergebnisse je Team und Disziplin (`duellPunkteJeDisziplin`). */
  duelle: Map<string, Map<string, DuellZelle>> | null;
  bereichWert: (zeile: Z, bereich: Bereich) => number | null;
  /** Kaderstärke-Werte je Team und Disziplin; hier werden nur Ränge daraus. */
  staerke: Map<string, Record<string, number>> | null;
  /** Alle Spieltage der Saison in Reihenfolge. */
  spieltage: ReadonlyArray<{ id: string; gespielt: boolean }>;
  /** Spielplan (Fixtures) der Saison. */
  fixtures: ReadonlyArray<{ matchdayId: string; homeTeamId: string; awayTeamId: string }>;
};

export type LigaModell<Z> = {
  teams: SaisonTeam<Z>[];
  nachId: Map<string, SaisonTeam<Z>>;
  /** Anzahl gewerteter Spieltage (höchste gewertete Nummer). */
  gespielt: number;
  /** Nummern der gewerteten Spieltage laut Verlauf. */
  gewertet: number[];
  groesse: number;
};

export function baueLigaModell<Z extends SaisonstandZeile>(eingang: LigaModellEingang<Z>): LigaModell<Z> {
  const { zeilen, mitPlayoff, verlauf, duelle, bereichWert, staerke, spieltage, fixtures } = eingang;
  const groesse = zeilen.length;
  const linien = verlauf ? baueVerlaufsLinien(verlauf, zeilen) : null;
  const linieVon = new Map(linien?.linien.map((l) => [l.teamId, l.raenge] as const) ?? []);
  const gewertet = linien?.tage ?? [];
  const nummerVonIndex = verlauf?.spieltage.map((t) => t.nummer) ?? [];

  const hatWertung = zeilen.some((z) => z.points != null);
  const fuehrer = Math.max(...zeilen.map((z) => z.points ?? Number.NEGATIVE_INFINITY));

  const bereichRaenge = new Map<Bereich, Map<string, number>>(
    BEREICHE.map((b) => [b, wertRaenge(zeilen, (z) => z.teamId, (z) => (z.points == null ? null : bereichWert(z, b)))] as const),
  );

  const summen = new Map<string, number>();
  const disziplinIds = new Set<string>();
  for (const z of zeilen) {
    const werte = staerke?.get(z.teamId);
    if (!werte) continue;
    for (const id of Object.keys(werte)) disziplinIds.add(id);
    summen.set(z.teamId, summierePunkte(Object.values(werte)));
  }
  const kaderRaenge = platzRaenge(summen);
  const disziplinRaenge = new Map<string, Map<string, number>>();
  for (const id of disziplinIds) {
    const werte = new Map<string, number>();
    for (const z of zeilen) {
      const w = staerke?.get(z.teamId)?.[id];
      if (w != null && w > 0) werte.set(z.teamId, w);
    }
    disziplinRaenge.set(id, platzRaenge(werte));
  }

  const offen = spieltage.map((s, i) => ({ ...s, nr: i + 1 })).filter((s) => !s.gespielt);
  const paarungen = new Map<string, { gegnerId: string; heim: boolean }>();
  for (const f of fixtures) {
    if (!f.homeTeamId || !f.awayTeamId || f.homeTeamId === f.awayTeamId) continue;
    const heim = `${f.matchdayId}|${f.homeTeamId}`;
    const gast = `${f.matchdayId}|${f.awayTeamId}`;
    if (!paarungen.has(heim)) paarungen.set(heim, { gegnerId: f.awayTeamId, heim: true });
    if (!paarungen.has(gast)) paarungen.set(gast, { gegnerId: f.homeTeamId, heim: false });
  }

  const teams = zeilen.map((z, index): SaisonTeam<Z> => {
    const platz = z.rank ?? index + 1;
    const raenge = (linieVon.get(z.teamId) ?? []).filter((r): r is number => r != null);
    // Nach Spieltag 1 ist der Vorher-Platz der Startplatz (wie in der Spieltagswertung).
    const vorPlatz = raenge.length >= 2 ? raenge[raenge.length - 2]! : raenge.length === 1 ? verlauf?.startPlatz?.[z.teamId] ?? null : null;
    const eintraege = verlauf?.byTeamId[z.teamId] ?? [];

    const jeTag = new Map<number, TagesSpiel[]>();
    for (const [disciplineId, zelle] of duelle?.get(z.teamId) ?? []) {
      for (const e of zelle.einsaetze) {
        const liste = jeTag.get(e.spieltag) ?? [];
        liste.push({ ...e, disciplineId });
        jeTag.set(e.spieltag, liste);
      }
    }
    const tagePunkte = new Map<number, number>();
    eintraege.forEach((e, i) => {
      const nr = nummerVonIndex[i];
      if (nr != null && e.played && e.tagespunkte != null) tagePunkte.set(nr, e.tagespunkte);
    });
    const nummern = [...new Set([...tagePunkte.keys(), ...jeTag.keys()])].sort((a, b) => a - b);
    const tage = nummern.map((st): TeamTag => {
      const spiele = jeTag.get(st) ?? [];
      const punkte = tagePunkte.get(st) ?? (spiele.length > 0 ? spiele.reduce((s, e) => addierePunkte(s, e.punkte), 0) : null);
      return { st, punkte, spiele };
    });

    const rest: RestSpiel[] = [];
    for (const s of offen) {
      const p = paarungen.get(`${s.id}|${z.teamId}`);
      if (p) rest.push({ st: s.nr, matchdayId: s.id, ...p });
    }

    const letzte3 = tage.filter((t) => t.punkte != null).slice(-3);
    const bereich = {} as Record<Bereich, number | null>;
    const bereichRang: Partial<Record<Bereich, number>> = {};
    for (const b of BEREICHE) {
      bereich[b] = hatWertung ? bereichWert(z, b) : null;
      const r = bereichRaenge.get(b)?.get(z.teamId);
      if (r != null) bereichRang[b] = r;
    }
    const disziplinRang: Record<string, number> = {};
    for (const [id, m] of disziplinRaenge) {
      const r = m.get(z.teamId);
      if (r != null) disziplinRang[id] = r;
    }

    return {
      id: z.teamId,
      zeile: z,
      platz,
      vorPlatz,
      wechsel: vorPlatz == null ? null : vorPlatz - raenge[raenge.length - 1]!,
      zone: ligaZone(z.leagueTier, z.rank, groesse, mitPlayoff),
      punkte: z.points,
      abstand: z.points != null && Number.isFinite(fuehrer) ? fuehrer - z.points : null,
      tage,
      form: formAusVerlauf(tage.map((t) => ({ played: true, tagespunkte: t.punkte, cumulativePoints: 0 }))),
      punkte3: letzte3.length > 0 ? letzte3.reduce((s, t) => addierePunkte(s, t.punkte!), 0) : null,
      verlauf: raenge,
      bereich,
      bereichRang,
      kaderRang: kaderRaenge.get(z.teamId) ?? null,
      disziplinRang,
      naechsterGegnerId: rest[0]?.gegnerId ?? null,
      rest,
    };
  });

  teams.sort((a, b) => a.platz - b.platz);
  const gespielt = spieltage.reduce((max, s, i) => (s.gespielt ? i + 1 : max), 0);
  return { teams, nachId: new Map(teams.map((t) => [t.id, t] as const)), gespielt, gewertet, groesse };
}

/** Rang je Schlüssel (1 = größter Wert), Gleichstand teilt den besseren Platz. */
export function platzRaenge(werte: ReadonlyMap<string, number>): Map<string, number> {
  const sortiert = [...werte.values()].sort((a, b) => b - a);
  return new Map([...werte].map(([id, w]) => [id, sortiert.indexOf(w) + 1] as const));
}

/** Die Grenze, um die unten (Liga 1) bzw. oben (Liga 2) gekämpft wird: letzter sicherer Platz bzw. letzter Aufstiegsplatz. */
export function kampfLinie(liga: 1 | 2, grenzen: { aufstiegBis: number; gefahrVon: number; abstiegVon: number }, mitPlayoff: boolean): number {
  if (liga === 2) return grenzen.aufstiegBis;
  return (mitPlayoff ? grenzen.gefahrVon : grenzen.abstiegVon) - 1;
}

export type Paarung = readonly [string, string];

/** Was die Paarungsliste von einem Team braucht (`SaisonTeam` erfüllt das). */
export type PaarTeam = {
  id: string;
  platz: number;
  punkte: number | null;
  disziplinRang: Record<string, number>;
  zeile: { teamName: string; logoUrl?: string | null; logoInitials: string; isSelected?: boolean };
};

/**
 * Reihenfolge der Paarungen: das Spiel des gewählten Teams, dann die Spiele seiner direkten Konkurrenten (höchstens `abstand`
 * Punkte entfernt), dann der Rest; innerhalb jeder Gruppe nach dem besten Platz.
 */
export function ordnePaarungen(paarungen: readonly Paarung[], teams: ReadonlyMap<string, Pick<PaarTeam, "id" | "platz" | "punkte">>, wahlId: string | null, abstand = 3) {
  const wahl = wahlId ? teams.get(wahlId) ?? null : null;
  const nah = (id: string) => {
    const t = teams.get(id);
    return !!wahl && !!t && id !== wahl.id && wahl.punkte != null && t.punkte != null && Math.abs(t.punkte - wahl.punkte) <= abstand;
  };
  const platz = (p: Paarung) => Math.min(teams.get(p[0])?.platz ?? 99, teams.get(p[1])?.platz ?? 99);
  const eigen = paarungen.filter((p) => wahl != null && p.includes(wahl.id));
  const konkurrenten = paarungen.filter((p) => !eigen.includes(p) && p.some(nah));
  const rest = paarungen.filter((p) => !eigen.includes(p) && !konkurrenten.includes(p));
  const sortiert = (l: Paarung[]) => [...l].sort((a, b) => platz(a) - platz(b));
  return { reihe: [...sortiert(eigen), ...sortiert(konkurrenten), ...sortiert(rest)], nah, ersterRest: konkurrenten.length > 0 ? eigen.length + konkurrenten.length : -1 };
}
