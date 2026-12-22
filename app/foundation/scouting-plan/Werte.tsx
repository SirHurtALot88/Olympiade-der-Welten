"use client";

/** Kleine Anzeige-Bausteine des Scout-Plans: Wert als Spanne oder Zahl (Farbkonzept: Stufe färbt, Spanne gestrichelt), Geld, Ring, Klasse. */
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import type { ScoutPlanSpieler, ScoutPlanWert } from "@/lib/scouting/scout-plan-ansicht";

export function spanneText(s: { von: number; bis: number; exakt: boolean }, stellen = 0): string {
  const f = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: stellen });
  return s.exakt ? f(s.von) : `${f(s.von)}–${f(s.bis)}`;
}

export function Wert({ wert }: { wert: ScoutPlanWert }) {
  if (!wert) return <span className="sp-frage">?</span>;
  return <span className={`wk ${wert.klasse}${wert.exakt ? "" : " wk-nebel"}`}>{spanneText(wert)}</span>;
}

export function Geld({ wert }: { wert: { von: number; bis: number; exakt: boolean } }) {
  return <span className="sp-geld">{spanneText(wert, 1)}</span>;
}

export function Ring({ prozent, klein }: { prozent: number; klein?: boolean }) {
  return (
    <span className={`sp-ring${klein ? " kl" : ""}`} style={{ ["--w" as string]: prozent }}>
      <b>
        {prozent}
        {klein ? null : <small> %</small>}
      </b>
    </span>
  );
}

export function Klasse({ klasse }: { klasse: string }) {
  const f = klassenKartenfarbe(klasse);
  return (
    <span className="sp-kz" style={f ? { color: f.farbe } : undefined}>
      {klasse}
    </span>
  );
}

export const mitte = (w: ScoutPlanWert): number => (w ? (w.von + w.bis) / 2 : -1);

export function fitText(s: Pick<ScoutPlanSpieler, "fit" | "soeldner">): string {
  if (s.soeldner) return "Söldner";
  if (s.fit == null) return "";
  const f = Math.round(s.fit);
  return `Fit ${f > 0 ? "+" : ""}${f}`;
}
