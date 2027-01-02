"use client";

/**
 * TAGESWERTUNG (07.12.): alle Teams eines Spieltags mit Tagesrang, Tagespunkten, D1/D2-Score, Saisonrang vorher → nachher,
 * kumulierten Punkten und der Verletzungsmarke. Übernommen aus der entfernten Alt-Ansicht „Spieltagsergebnis“, jetzt im
 * Broadcast-Stil (`BcTable`). Alle Zahlen kommen fertig aus `buildMatchdaySummary` (`teamRows`), nichts wird neu gerechnet.
 * Rang 1 ist der beste; erster Klick auf eine Zahlenspalte sortiert den besten Wert nach oben.
 */
import { useMemo } from "react";

import { BcMarke, BcPanel, BcTable, TeamLink, type BcTableColumn } from "@/components/foundation/broadcast";
import { deltaKlasse, formatDelta } from "@/components/foundation/broadcast/Delta";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { MatchdaySummary, MatchdaySummaryTeamRow } from "@/lib/foundation/matchday-summary";
import { formatPunkte } from "@/lib/standings/punkte-format";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type SortKey = "rang" | "team" | "punkte" | "d1" | "d2" | "saisonrang" | "kumuliert" | "verletzt";

const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const zahl = (x: number | null) => (x == null ? "–" : ZAHL.format(x));

/** Sortierwert; fehlende Werte stehen immer hinten (siehe Sortierung unten). */
function wert(z: MatchdaySummaryTeamRow, key: SortKey): number | string | null {
  switch (key) {
    case "rang": return z.ligaTagesrang ?? z.matchdayRank;
    case "team": return z.teamName;
    case "punkte": return z.matchdayPoints;
    case "d1": return z.d1Score;
    case "d2": return z.d2Score;
    case "saisonrang": return z.seasonRankAfterMatchday;
    case "kumuliert": return z.cumulativePoints;
    case "verletzt": return z.injury?.betroffeneSpieler ?? 0;
  }
}

/** Erster Klick: bester Wert zuerst. Rang-Spalten und Name aufsteigend, Punkte/Scores/Verletzte absteigend. */
const ERST_AUFSTEIGEND: ReadonlySet<SortKey> = new Set<SortKey>(["rang", "team", "saisonrang"]);

export default function Tageswertung({ summary, eigenesTeamId }: { summary: MatchdaySummary; eigenesTeamId: string | null }) {
  const [sort, setSort] = useSeitenStand<{ key: SortKey; auf: boolean }>("nachSpieltag:tag:sort", { key: "rang", auf: true });
  const d1 = summary.d1.disciplineName ?? "D1";
  const d2 = summary.d2.disciplineName ?? "D2";

  // Mit Liga-Split zählt der Rang je Liga; die eigene Liga steht zuerst.
  const eigeneLiga = summary.teamRows.find((z) => z.teamId === eigenesTeamId)?.liga ?? null;
  const zeilen = useMemo(() => {
    const kopie = [...summary.teamRows];
    kopie.sort((a, b) => {
      if (sort.key === "rang" && a.liga !== b.liga) {
        return Number(b.liga === eigeneLiga) - Number(a.liga === eigeneLiga) || String(a.liga).localeCompare(String(b.liga));
      }
      const x = wert(a, sort.key);
      const y = wert(b, sort.key);
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      const r = typeof x === "string" || typeof y === "string" ? String(x).localeCompare(String(y), "de") : x - y;
      return (sort.auf ? r : -r) || a.teamName.localeCompare(b.teamName, "de");
    });
    return kopie;
  }, [summary.teamRows, sort, eigeneLiga]);

  const kopf = (key: SortKey) => ({
    aktiv: sort.key === key,
    onKopf: () => setSort((s) => (s.key === key ? { key, auf: !s.auf } : { key, auf: ERST_AUFSTEIGEND.has(key) })),
  });
  const pfeil = (key: SortKey) => (sort.key === key ? (sort.auf ? " ▲" : " ▼") : "");

  const spalten: BcTableColumn<MatchdaySummaryTeamRow>[] = [
    { key: "rang", kopf: `Tag${pfeil("rang")}`, breite: "clamp(50px, 3vw, 80px)", ...kopf("rang"), render: (z) => <b className="bc-t nds-tw-rang">{z.ligaTagesrang ?? z.matchdayRank ?? "–"}</b> },
    {
      key: "team",
      kopf: `Team${pfeil("team")}`,
      breite: "minmax(0, 1fr)",
      ...kopf("team"),
      render: (z) => {
        const wappen = getStaticTeamLogoUrl(z.teamId);
        return (
          <span className="nds-tw-team">
            <span className="nds-tw-wappen" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {wappen ? <img src={wappen} alt="" loading="lazy" decoding="async" /> : z.teamShortCode}
            </span>
            <b><TeamLink id={z.teamId}>{z.teamName}</TeamLink></b>
            <small>{z.teamShortCode}{z.liga ? ` · ${z.liga === "liga2" ? "Liga 2" : "Liga 1"}` : ""}</small>
          </span>
        );
      },
    },
    { key: "punkte", kopf: `Punkte${pfeil("punkte")}`, breite: "clamp(76px, 4.6vw, 120px)", rechts: true, ...kopf("punkte"), render: (z) => <b className="bc-t">{formatPunkte(z.matchdayPoints)}</b> },
    { key: "d1", kopf: `${d1}${pfeil("d1")}`, breite: "clamp(84px, 5.4vw, 140px)", rechts: true, ...kopf("d1"), render: (z) => <span className="bc-t">{zahl(z.d1Score)}</span> },
    { key: "d2", kopf: `${d2}${pfeil("d2")}`, breite: "clamp(84px, 5.4vw, 140px)", rechts: true, ...kopf("d2"), render: (z) => <span className="bc-t">{zahl(z.d2Score)}</span> },
    {
      key: "saisonrang",
      kopf: `Saisonrang${pfeil("saisonrang")}`,
      breite: "clamp(130px, 8vw, 210px)",
      rechts: true,
      ...kopf("saisonrang"),
      render: (z) =>
        z.seasonRankAfterMatchday == null ? (
          <span className="bc-t">–</span>
        ) : (
          <span className="bc-t nds-tw-sr" title="Saisonrang vor → nach diesem Spieltag">
            {z.seasonRankBeforeMatchday ?? "–"} → <b>{z.seasonRankAfterMatchday}</b>
            {z.rankDelta != null ? <em className={deltaKlasse(z.rankDelta, 0.5)}>{formatDelta(z.rankDelta, 0, 0.5)}</em> : null}
          </span>
        ),
    },
    { key: "kumuliert", kopf: `Saison-Pkt.${pfeil("kumuliert")}`, breite: "clamp(86px, 5.4vw, 140px)", rechts: true, ...kopf("kumuliert"), render: (z) => <span className="bc-t">{formatPunkte(z.cumulativePoints)}</span> },
    {
      key: "verletzt",
      kopf: `Verletzt${pfeil("verletzt")}`,
      breite: "clamp(104px, 6.6vw, 170px)",
      rechts: true,
      ...kopf("verletzt"),
      render: (z) =>
        z.injury && z.injury.betroffeneSpieler > 0 ? (
          <span data-testid="matchday-injury-mark" data-team-injured-players={z.injury.betroffeneSpieler} aria-label={`Verletzt an diesem Spieltag: ${z.injury.betroffeneSpieler} Spieler`}>
            <BcMarke ton="rot" titel={z.injury.beschreibung}>{z.injury.betroffeneSpieler} Spieler</BcMarke>
          </span>
        ) : null,
    },
  ];

  return (
    <BcPanel
      className="nds-pan nds-tw"
      titel="Tageswertung"
      aktionen={<span className="nds-hin">{summary.teamRows.length} Teams · Spaltenkopf sortiert</span>}
      bodyClassName="nds-koerper"
      data-testid="nds-tageswertung"
    >
      <BcTable
        spalten={spalten}
        zeilen={zeilen}
        zeilenKey={(z) => z.teamId}
        zeilenKlasse={(z) => (z.teamId === eigenesTeamId ? "is-eigene" : "")}
        zeilenProps={(z) => ({ "data-testid": "nds-tw-zeile", "data-team-id": z.teamId }) as never}
      />
    </BcPanel>
  );
}
