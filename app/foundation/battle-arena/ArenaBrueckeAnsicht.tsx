"use client";

import type { ReactNode } from "react";

import "./arena-hud-bruecke.css";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { DisciplineTeamResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";
import { SpielerLink } from "@/components/foundation/broadcast";
import "@/app/foundation/battle-arena/arena-links.css";

/**
 * ARENA OHNE MOTOR-SPIEL IM NEUEN HUD-RAHMEN (16.12., Chris: „bei allen 20 Disziplinen das neue Layout/HUD, auch wenn die Disziplin
 * selbst noch nicht neu ist, soll das Drumherum gleich und sauber aussehen“). Wo die Disziplin noch über die PPS-Duell-Brücke
 * gewertet wird, gibt es kein Motor-Spiel zum Zeichnen. Statt eines grauen Hinweiskastens liegt jetzt dieselbe Vollfläche mit
 * derselben Kopfleiste (Regie, Titel, Weiter-Knopf) und derselben Anzeigetafel wie bei den Spielen mit Motor; darunter stehen
 * die gebuchten Spieler beider Seiten. Reine Anzeige: liest nur die gebuchte Vorschau, rechnet nichts und bucht nichts.
 * Erklärtexte stehen nur als Hover.
 *
 * KEIN SPOILER (16.12., Prüf-Durchgang b2): Das Ergebnis ist im Spielstand schon gebucht, darf aber erst nach „Disziplin werten“ im Bild
 * stehen. Solange `gewertet` falsch ist, zeigt die Ansicht nur Aufstellung und Paarung: kein Spielstand, keine PP je Spieler, keine
 * Platzierung (auch nicht über die Reihenfolge im Vierer-Feld) und keinen Ergebnistext.
 */

type ZeileOderNull = DisciplineTeamResolvePreview | null;

export type BrueckeAnsichtProps = {
  disciplineId: string;
  disziplinName: string;
  /** Die Disziplin hat sonst ein Spiel im Bild, es liess sich aber nicht laden. */
  bildNichtGeladen?: boolean;
  /** Die gebuchten Zeilen aller Teams dieser Disziplin (Vorschau). */
  zeilen: DisciplineTeamResolvePreview[];
  eigenesTeamId: string;
  teamName: (teamId: string) => string;
  /** Gebuchtes Ergebnis in Worten (`beschreibeGebuchtesArenaErgebnis`). */
  ergebnisText: string | null;
  gewertet: boolean;
  /** Kopfzeile unter der Anzeigetafel, z. B. „Disziplin 1 von 2“. */
  nummerText: string | null;
  children?: ReactNode;
};

function zahl(wert: number | null | undefined): string {
  if (typeof wert !== "number" || !Number.isFinite(wert)) return "–";
  return Number.isInteger(wert) ? String(wert) : wert.toFixed(1).replace(".", ",");
}

function stand(zeile: ZeileOderNull): string {
  if (!zeile) return "–";
  const norm = Array.isArray(zeile.ergebnisNormiert) ? zeile.ergebnisNormiert[0] : null;
  if (typeof norm === "number") return zahl(norm);
  const seiten = Array.isArray(zeile.duellSeiten) ? zeile.duellSeiten[0] : null;
  if (typeof seiten === "number") return zahl(seiten);
  return zahl(zeile.teamPoints);
}

function Wappen({ teamId }: { teamId: string }) {
  const url = getStaticTeamLogoUrl(teamId);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className="bk-wap" src={url} alt="" /> : <span className="bk-wap bk-leer" />;
}

function Spielerliste({ zeile, verdeckt }: { zeile: ZeileOderNull; verdeckt: boolean }) {
  const spieler = [...(zeile?.entries ?? [])].sort((a, b) => a.slotIndex - b.slotIndex);
  if (!spieler.length) {
    return <p className="bk-leise">Keine Aufstellung gebucht.</p>;
  }
  const hoechst = Math.max(1, ...spieler.map((s) => Math.abs(s.pointsAwarded ?? 0)));
  return (
    <ol className="bk-spieler">
      {spieler.map((s) => (
        <li key={`${s.playerId}-${s.slotIndex}`} className={s.isCaptain ? "bk-kapitaen" : undefined} title={s.isCaptain ? "Kapitän" : undefined}>
          <span className="bk-slot">{s.slotIndex + 1}</span>
          <span className="bk-name">
            <SpielerLink id={s.playerId} als="span" className="ba-link">{s.playerName}</SpielerLink>
          </span>
          <span className="bk-balken" aria-hidden>
            <i style={{ width: verdeckt ? "0%" : `${Math.min(100, (Math.abs(s.pointsAwarded ?? 0) / hoechst) * 100)}%` }} />
          </span>
          <span className="bk-pp" title={verdeckt ? "Die PP stehen nach „Disziplin werten“ da" : "Gebuchte Punkte (PP) dieses Spielers in dieser Disziplin"}>
            {verdeckt ? "–" : zahl(s.pointsAwarded)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function ArenaBrueckeAnsicht(p: BrueckeAnsichtProps) {
  const eigen = p.zeilen.find((z) => z.teamId === p.eigenesTeamId) ?? null;
  const pod = eigen?.miniDmPod ?? null;
  const ikon = getDisciplineIconSrc(p.disciplineId);
  const statusText = p.gewertet ? "Gewertet" : "Noch nicht gewertet";
  const verdeckt = !p.gewertet;

  let seiten: Array<{ zeile: ZeileOderNull; teamId: string; farbe: "heim" | "gast" | "neutral"; kopf: string }>;
  if (pod) {
    const reihe = pod.teamIds
      .map((id) => p.zeilen.find((z) => z.teamId === id) ?? null)
      .filter((z): z is DisciplineTeamResolvePreview => z != null)
      // Vor dem Werten keine Reihenfolge nach Platz (das wäre das Ergebnis): eigenes Team zuerst, dann die Reihenfolge der Paarung.
      .sort((a, b) =>
        verdeckt
          ? Number(b.teamId === p.eigenesTeamId) - Number(a.teamId === p.eigenesTeamId)
          : (a.miniDmPod?.platz ?? 9) - (b.miniDmPod?.platz ?? 9),
      );
    seiten = reihe.map((z) => ({
      zeile: z,
      teamId: z.teamId,
      farbe: z.teamId === p.eigenesTeamId ? "heim" : "neutral",
      kopf: verdeckt ? (z.teamId === p.eigenesTeamId ? "Dein Team" : "Gegner") : `Platz ${z.miniDmPod?.platz ?? "?"}`,
    }));
  } else {
    const gegnerId = eigen?.opponentTeamId ?? null;
    const gegner = gegnerId ? p.zeilen.find((z) => z.teamId === gegnerId) ?? null : null;
    seiten = [
      { zeile: eigen, teamId: p.eigenesTeamId, farbe: "heim", kopf: "Dein Team" },
      ...(gegnerId ? [{ zeile: gegner, teamId: gegnerId, farbe: "gast" as const, kopf: "Gegner" }] : []),
    ];
  }

  return (
    <div className="oly-bruecke" data-testid="arena-bruecke-ansicht" data-disziplin={p.disciplineId} data-gewertet={p.gewertet ? "1" : "0"}>
      <header className="bk-tafel" data-testid="arena-bruecke-tafel">
        <div className="bk-mitte">
          {ikon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="bk-ikon" src={ikon} alt="" />
          ) : null}
          <b>{p.disziplinName}</b>
          {p.nummerText ? <small>{p.nummerText}</small> : null}
          <span
            className="bk-chip"
            data-gewertet={p.gewertet ? "1" : "0"}
            title={p.bildNichtGeladen ? "Das Spiel im Bild ließ sich gerade nicht laden. Gezählt wird das berechnete Ergebnis der Spieler." : "Diese Disziplin wird über die Punkte-Rechnung der Spieler gewertet. Ein Spiel im Bild gibt es dafür noch nicht; gezählt wird das gebuchte Ergebnis."}
          >
            {statusText}
          </span>
        </div>
        <div className={`bk-seiten bk-n${seiten.length}`}>
          {seiten.map((s) => (
            <section key={s.teamId} className={`bk-team bk-${s.farbe}`} data-team-id={s.teamId}>
              <div className="bk-kopf">
                <Wappen teamId={s.teamId} />
                <div>
                  <b>{p.teamName(s.teamId)}</b>
                  <small>{s.kopf}</small>
                </div>
                <span className="bk-stand">{verdeckt ? "–" : pod ? zahl(s.zeile?.teamPoints) : stand(s.zeile)}</span>
              </div>
              <Spielerliste zeile={s.zeile} verdeckt={verdeckt} />
            </section>
          ))}
        </div>
      </header>
      {p.gewertet && p.ergebnisText ? (
        <p className="bk-ergebnis" data-testid="arena-bruecke-ergebnis">
          {p.ergebnisText}
        </p>
      ) : null}
      {p.children}
    </div>
  );
}
