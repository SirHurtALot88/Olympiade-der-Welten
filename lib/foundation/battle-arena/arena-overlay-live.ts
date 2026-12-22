/**
 * ARENA-OVERLAYS LIVE (07.12., docs/design/arena-overlays-live-07-12.md): der Spieltag und die Live-Tabelle im Blatt des Arena-HUD,
 * waehrend das eigene Spiel laeuft. Rein, synchron, ohne React.
 *
 * Chris 07.12.: „spieltagsergebnisse parallel zeigen scheint nicht zu gehen. Live tabelle zeigt auch noch nichts an obwohl in der
 * staffel ja jemand vorne liegen kann von den läufern!“
 *
 * BEFUND: die Ergebnisse der ANDEREN Spiele stehen vor dem eigenen Spiel fest -- der Hintergrund-Vorlauf rechnet alle Paarungen und
 * Vierergruppen des Spieltags, die Spieltags-Vorschau (`matchdayResolveSnapshots`) traegt sie. Echte Zwischenstaende liefert der
 * Vorlauf nicht (nur Endstaende). Darum laufen die anderen Spiele PROPORTIONAL zur eigenen Spieluhr mit: ein fremdes Spiel endet bei
 * `andereSpieleFertigBei` (55 bis 95 % des eigenen Spiels, je Paarung fest) und steht bis dahin bei `Endstand × Anteil` (abgerundet).
 * Am Ende steht exakt der gebuchte Wert (gezeigt = gebucht). Das EIGENE Spiel kommt nur aus dem Motor (kein Spoiler aus der Vorschau).
 *
 * LIVE-TABELLE: Punkte vor dieser Disziplin plus die Punkte, die jede Begegnung mit dem Stand jetzt bekaeme (2/1/0 im Duell, 2-1-0-0 in
 * der Vierergruppe). Ein Spiel ohne Zwischenstand (noch nicht begonnen, 0:0 vor der ersten Wertung) traegt nichts bei („offen“) --
 * kein vorgetaeuschtes Remis. Rangfolge mit DERSELBEN Funktion wie die Saisontabelle (`resolveProjectedRankWithTiePolicy`: Punkte,
 * Punkteverhaeltnis, Rang vorher).
 */
import { andereSpieleFertigBei, teamPunkteAusStand } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import type { ArenaHudGruppe, ArenaHudKontext, ArenaHudPaarung, ArenaHudTabellenZeile } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import { MINI_DM_POD_TEAM_PUNKTE } from "@/lib/resolve/mini-dm-pod-resolve";
import { resolveProjectedRankWithTiePolicy, type StandingsTieBreakItem } from "@/lib/standings/standings-tiebreaker-policy";

export type LiveStatus = "dieses" | "laeuft" | "fertig" | "offen";

/** Anteil eines fremden Spiels zur eigenen Spieluhr p (0..1): endet bei `fertigBei`, am Ende des eigenen Spiels immer 1. */
export function anteilAnderesSpiel(p: number, done: boolean, fertigBei: number): number {
  if (done) return 1;
  if (!(p > 0)) return 0;
  return Math.max(0, Math.min(1, p / Math.max(0.01, fertigBei)));
}

/** Zwischenstand proportional zum Anteil (abgerundet, nie ueber dem Endstand); bei 1 genau der Endstand. */
export function zwischenstandProportional(end: readonly [number, number], q: number): [number, number] {
  if (q >= 1) return [end[0], end[1]];
  const k = Math.max(0, q);
  const runde = (v: number) => (Number.isInteger(v) ? Math.floor(v * k) : Math.floor(v * k * 10) / 10);
  return [runde(end[0]), runde(end[1])];
}

/** Liga-Punkte eines Platzes in der Vierergruppe (2-1-0-0, wie die Buchung). */
export function gruppenPunkteFuerPlatz(platz: number | null | undefined, siegPunkte = 2): number | null {
  if (platz == null || !Number.isFinite(platz) || platz < 1) return null;
  const punkte = MINI_DM_POD_TEAM_PUNKTE[Math.round(platz) - 1] ?? 0;
  return punkte === 2 ? siegPunkte : punkte;
}

export type LiveDuell = {
  art: "duell";
  heimTeamId: string;
  gastTeamId: string;
  eigenes: boolean;
  status: LiveStatus;
  /** Anteil des Spiels 0..1 (eigenes: der Motorfortschritt). */
  anteil: number;
  /** Zwischenstand [heim, gast] in der Einheit des Modus (bzw. E1 ohne Seitenstand); `null` = noch nichts. */
  stand: [number, number] | null;
  /** Liga-Punkte [heim, gast] mit diesem Stand; `null` = offen. */
  punkte: [number, number] | null;
  paarung: ArenaHudPaarung;
};

export type LiveGruppenTeam = { teamId: string; platz: number | null; anzeige: string | null; punkte: number | null };
export type LiveGruppe = {
  art: "gruppe";
  podId: string;
  eigenes: boolean;
  status: LiveStatus;
  anteil: number;
  /** Nach Live-Platz sortiert; vor dem Start in der Reihenfolge der Gruppe (Platz `null`). */
  reihe: LiveGruppenTeam[];
};

/** Was der Motor fuer das EIGENE Spiel liefert. */
export type EigenesLive = {
  p: number;
  done: boolean;
  /** Duell: Seitenstand [heim, gast] im Mass der Buchung (Motor `seiten`); `null` ohne. */
  zahlen: [number, number] | null;
  /** Vierergruppe: Live-Plaetze je Team aus dem Motor (`stand.pod.teams`, Name -> teamId schon aufgeloest). */
  gruppe: Array<{ teamId: string; platz: number | null; anzeige: string | null }> | null;
  /** Am Ende: gebuchte Werte des eigenen Spiels zeigen (nicht im Replay auf dem heutigen Spielstand). */
  gebuchtZeigen: boolean;
  /** Große Staffel: Punkte-Leiter der Teamzahl (Platz 1 zuerst) statt 2-1-0-0; fehlt/leer = die Vierergruppen-Leiter. */
  punkteLeiter?: number[] | null;
};

/** Hat das eigene Duell schon einen Zwischenstand, der etwas aussagt? Vor dem Start und bei 0:0 vor der ersten Wertung: nein. */
export function eigenerStandOffen(e: Pick<EigenesLive, "p" | "done" | "zahlen">): boolean {
  if (!e.zahlen) return true;
  if (e.done) return false;
  return !(e.p > 0) || (e.zahlen[0] === 0 && e.zahlen[1] === 0);
}

function duellLive(pa: ArenaHudPaarung, heimTeamId: string, eigen: EigenesLive, sieg: number): LiveDuell {
  if (pa.eigenes) {
    const heimIstSeite0 = pa.heimTeamId === heimTeamId;
    const z = eigen.zahlen ? (heimIstSeite0 ? eigen.zahlen : ([eigen.zahlen[1], eigen.zahlen[0]] as [number, number])) : null;
    if (eigen.done && eigen.gebuchtZeigen && pa.teamPunkte) {
      return { art: "duell", heimTeamId: pa.heimTeamId, gastTeamId: pa.gastTeamId, eigenes: true, status: "fertig", anteil: 1, stand: pa.seiten ?? z, punkte: pa.teamPunkte, paarung: pa };
    }
    const offen = eigenerStandOffen(eigen);
    return {
      art: "duell",
      heimTeamId: pa.heimTeamId,
      gastTeamId: pa.gastTeamId,
      eigenes: true,
      status: eigen.done ? "fertig" : offen ? "offen" : "dieses",
      anteil: eigen.done ? 1 : Math.max(0, Math.min(1, eigen.p)),
      stand: offen && !eigen.done ? (z && eigen.p > 0 ? z : null) : z,
      punkte: offen || !z ? null : teamPunkteAusStand(z[0], z[1], sieg),
      paarung: pa,
    };
  }
  const q = anteilAnderesSpiel(eigen.p, eigen.done, andereSpieleFertigBei(pa.heimTeamId, pa.gastTeamId));
  const end = pa.seiten ?? pa.ergebnis;
  if (!end || !pa.teamPunkte) {
    return { art: "duell", heimTeamId: pa.heimTeamId, gastTeamId: pa.gastTeamId, eigenes: false, status: q > 0 ? "laeuft" : "offen", anteil: q, stand: null, punkte: null, paarung: pa };
  }
  if (q >= 1) return { art: "duell", heimTeamId: pa.heimTeamId, gastTeamId: pa.gastTeamId, eigenes: false, status: "fertig", anteil: 1, stand: [end[0], end[1]], punkte: pa.teamPunkte, paarung: pa };
  if (!(q > 0)) return { art: "duell", heimTeamId: pa.heimTeamId, gastTeamId: pa.gastTeamId, eigenes: false, status: "offen", anteil: 0, stand: null, punkte: null, paarung: pa };
  const stand = zwischenstandProportional(end, q);
  const offen = stand[0] === 0 && stand[1] === 0;
  return { art: "duell", heimTeamId: pa.heimTeamId, gastTeamId: pa.gastTeamId, eigenes: false, status: "laeuft", anteil: q, stand, punkte: offen ? null : teamPunkteAusStand(stand[0], stand[1], sieg), paarung: pa };
}

function gruppeLive(g: ArenaHudGruppe, eigen: EigenesLive, wertText: (teamWert: number | null) => string | null, sieg: number): LiveGruppe {
  const nachPlatz = (r: LiveGruppenTeam[]) => [...r].sort((a, b) => (a.platz ?? 9) - (b.platz ?? 9) || g.teamIds.indexOf(a.teamId) - g.teamIds.indexOf(b.teamId));
  const gebucht = g.teams;
  if (g.eigenes) {
    if (eigen.done && eigen.gebuchtZeigen && gebucht) {
      return { art: "gruppe", podId: g.podId, eigenes: true, status: "fertig", anteil: 1, reihe: nachPlatz(gebucht.map((t) => ({ teamId: t.teamId, platz: t.platz, anzeige: wertText(t.teamWert), punkte: t.teamPunkte }))) };
    }
    const motor = eigen.gruppe;
    const begonnen = eigen.done || eigen.p > 0;
    const reihe = g.teamIds.map((teamId) => {
      const m = motor?.find((x) => x.teamId === teamId) ?? null;
      const platz = begonnen ? m?.platz ?? null : null;
      const leiter = eigen.punkteLeiter && eigen.punkteLeiter.length ? eigen.punkteLeiter : null;
      return { teamId, platz, anzeige: m?.anzeige ?? null, punkte: platz != null ? (leiter ? leiter[platz - 1] ?? null : gruppenPunkteFuerPlatz(platz, sieg)) : null };
    });
    return { art: "gruppe", podId: g.podId, eigenes: true, status: eigen.done ? "fertig" : begonnen ? "dieses" : "offen", anteil: eigen.done ? 1 : Math.max(0, Math.min(1, eigen.p)), reihe: nachPlatz(reihe) };
  }
  const q = anteilAnderesSpiel(eigen.p, eigen.done, andereSpieleFertigBei(g.podId, ""));
  if (!gebucht || !(q > 0)) {
    return { art: "gruppe", podId: g.podId, eigenes: false, status: gebucht ? "offen" : q > 0 ? "laeuft" : "offen", anteil: q, reihe: g.teamIds.map((teamId) => ({ teamId, platz: null, anzeige: null, punkte: null })) };
  }
  // Zwischenstand der fremden Gruppe: die Reihenfolge des gebuchten Ergebnisses (proportional laeuft sie unveraendert mit), der
  // Wert erst im Ziel; bis dahin der Anteil des Rennens.
  const fertig = q >= 1;
  const reihe = gebucht.map((t) => ({ teamId: t.teamId, platz: t.platz, anzeige: fertig ? wertText(t.teamWert) : `${Math.round(q * 100)} %`, punkte: fertig ? t.teamPunkte : gruppenPunkteFuerPlatz(t.platz, sieg) }));
  return { art: "gruppe", podId: g.podId, eigenes: false, status: fertig ? "fertig" : "laeuft", anteil: q, reihe: nachPlatz(reihe) };
}

export type LiveSpieltag = { duelle: LiveDuell[]; gruppen: LiveGruppe[] | null };

/** Alle Spiele dieses Spieltags in dieser Disziplin, mit dem Stand JETZT (Gruppen als Gruppen, sonst die Paarungen). */
export function baueLiveSpieltag(input: {
  kontext: Pick<ArenaHudKontext, "paarungen" | "gruppen"> & Partial<Pick<ArenaHudKontext, "siegPunkte">>;
  heimTeamId: string;
  eigen: EigenesLive;
  wertText?: (teamWert: number | null) => string | null;
}): LiveSpieltag {
  const wertText = input.wertText ?? ((w: number | null) => (w == null ? null : String(w)));
  if (input.kontext.gruppen && input.kontext.gruppen.length) {
    return { duelle: [], gruppen: input.kontext.gruppen.map((g) => gruppeLive(g, input.eigen, wertText, input.kontext.siegPunkte ?? 2)) };
  }
  return { duelle: input.kontext.paarungen.map((pa) => duellLive(pa, input.heimTeamId, input.eigen, input.kontext.siegPunkte ?? 2)), gruppen: null };
}

export type LiveZeile = ArenaHudTabellenZeile & {
  /** Punkte heute (seit dem Stand vor dem Spieltag), mit dem Stand jetzt. */
  plus: number;
  jetzt: number;
  status: LiveStatus | null;
  /** Live-Platz (Rang 1 = bester). */
  platz: number;
};

/**
 * Projizierte Tabelle: Punkte vorher + Punkte jetzt; Rangfolge mit derselben Funktion wie die Saisontabelle
 * (`resolveProjectedRankWithTiePolicy`, eindeutig sortiert: Punkte, Punkteverhaeltnis, erzielte Punkte, Rang vorher, Name).
 * Ist die Disziplin schon gewertet (`bereitsGewertet`), steckt sie in den Punkten der Tabelle -- dann wird sie fuer „vorher“ abgezogen.
 */
export function baueLiveTabelle(input: { tabelle: ArenaHudTabellenZeile[]; spieltag: LiveSpieltag; bereitsGewertet: boolean; gruppen?: ArenaHudGruppe[] | null }): LiveZeile[] {
  const gewertet = input.bereitsGewertet;
  // Was diese Disziplin je Team beitraegt: Punkte, Diff, erzielte Punkte. Vor der Buchung aus dem Stand jetzt, danach aus dem gebuchten Ergebnis
  // (sonst standen „Heute“ und die Bewegung nach der Buchung bei allen auf null, 22.12.).
  const plus = new Map<string, number>();
  const diffPlus = new Map<string, number>();
  const erzieltPlus = new Map<string, number>();
  const status = new Map<string, LiveStatus>();
  for (const d of input.spieltag.duelle) {
    status.set(d.heimTeamId, d.status);
    status.set(d.gastTeamId, d.status);
    const punkte = gewertet ? d.paarung.teamPunkte : d.punkte;
    if (punkte) {
      plus.set(d.heimTeamId, punkte[0]);
      plus.set(d.gastTeamId, punkte[1]);
    }
    // Diff und erzielte Punkte zaehlen erst, wenn das Spiel fertig ist (bei Punktgleichstand entscheiden sie, wie in der gebuchten Tabelle).
    const e = d.paarung.ergebnis;
    if (!e || (!gewertet && d.status !== "fertig")) continue;
    const diffHeim = d.paarung.verhaeltnis ?? e[0] - e[1];
    diffPlus.set(d.heimTeamId, diffHeim);
    diffPlus.set(d.gastTeamId, -diffHeim);
    erzieltPlus.set(d.heimTeamId, e[0]);
    erzieltPlus.set(d.gastTeamId, e[1]);
  }
  for (const g of input.spieltag.gruppen ?? []) {
    const gebucht = (input.gruppen ?? []).find((x) => x.podId === g.podId)?.teams ?? null;
    for (const t of g.reihe) status.set(t.teamId, g.status);
    for (const t of gewertet ? gebucht ?? [] : g.reihe) {
      const p = "teamPunkte" in t ? t.teamPunkte : t.punkte;
      if (p != null) plus.set(t.teamId, p);
    }
    if (!gebucht || (!gewertet && g.status !== "fertig") || gebucht.some((t) => t.wert == null)) continue;
    const mittel = gebucht.reduce((summe, t) => summe + t.wert!, 0) / gebucht.length;
    for (const t of gebucht) {
      diffPlus.set(t.teamId, t.wert! - mittel);
      erzieltPlus.set(t.teamId, t.wert!);
    }
  }
  // VOR und NACH dieser Disziplin. Nach der Buchung steckt sie schon in der Tabelle: dann wird sie fuer „vorher“ abgezogen statt dazugezaehlt.
  const stand = (wert: number | null | undefined, delta: number | undefined, richtung: 1 | -1) => (delta == null ? wert ?? null : (wert ?? 0) + richtung * delta);
  const zeilen = input.tabelle.map((z) => {
    const p = plus.get(z.teamId) ?? 0;
    const dp = diffPlus.get(z.teamId);
    const ep = erzieltPlus.get(z.teamId);
    const vor = gewertet
      ? { punkte: z.punkte - p, verhaeltnis: stand(z.verhaeltnis, dp, -1), erzielt: stand(z.erzielt, ep, -1) }
      : { punkte: z.punkte, verhaeltnis: z.verhaeltnis ?? null, erzielt: z.erzielt ?? null };
    const nach = gewertet
      ? { punkte: z.punkte, verhaeltnis: z.verhaeltnis ?? null, erzielt: z.erzielt ?? null }
      : { punkte: z.punkte + p, verhaeltnis: stand(z.verhaeltnis, dp, 1), erzielt: stand(z.erzielt, ep, 1) };
    return { zeile: z, p, vor, nach };
  });
  const raenge = (wahl: "vor" | "nach") => {
    const items: StandingsTieBreakItem[] = zeilen.map((x) => ({
      teamId: x.zeile.teamId,
      teamName: x.zeile.name,
      // Gleich fuer alle (keine Stufe): die Saisontabelle kennt hier keinen Spielwert; ohne Zahl liefert der Vergleich NaN.
      totalScore: 0,
      projectedPoints: x[wahl].punkte,
      currentRank: x.zeile.rang,
      currentPoints: x.vor.punkte,
      matchdayRank: 0,
      cash: null,
      verhaeltnis: x[wahl].verhaeltnis,
      erzielt: x[wahl].erzielt,
    }));
    return resolveProjectedRankWithTiePolicy(items, "deterministic_sort");
  };
  const rangVor = raenge("vor");
  const rangNach = raenge("nach");
  return zeilen
    .map((x) => ({
      ...x.zeile,
      // „Vorher“ ist der Stand vor dem Spieltag (ohne Buchung dieses Spieltags: der Stand jetzt), „Heute“ alles seitdem.
      rang: x.zeile.vorSpieltag?.rang ?? rangVor.get(x.zeile.teamId) ?? x.zeile.rang,
      punkte: x.zeile.vorSpieltag?.punkte ?? x.vor.punkte,
      verhaeltnis: x.nach.verhaeltnis,
      erzielt: x.nach.erzielt,
      plus: x.nach.punkte - (x.zeile.vorSpieltag?.punkte ?? x.vor.punkte),
      jetzt: x.nach.punkte,
      status: status.get(x.zeile.teamId) ?? null,
      platz: rangNach.get(x.zeile.teamId) ?? x.zeile.rang,
    }))
    .sort((a, b) => a.platz - b.platz);
}
