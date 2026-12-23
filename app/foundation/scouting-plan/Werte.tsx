"use client";

/** Kleine Anzeige-Bausteine des Scout-Plans: Wert als Spanne oder Zahl (Farbkonzept: Stufe färbt, Spanne gestrichelt), Geld, Ring, Klasse. */
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { SPANNE_BLASS_AB } from "@/app/foundation/spielerprofil/stufen-anzeige";
import { fertigesKaestchen } from "@/lib/foundation/stufen-farbe";
import type { ScoutPlanSpieler, ScoutPlanWert } from "@/lib/scouting/scout-plan-ansicht";
import { scoutNoteHinweis } from "@/lib/scouting/scout-plan-note";

/** Obergrenze der Geld-Balken: aus dem ersten Eindruck des ganzen Felds (dieselbe wie bei den Schiebern). */
export type GeldMax = { marktwert: number; gehalt: number };

export function spanneText(s: { von: number; bis: number; exakt: boolean }, stellen = 0): string {
  const f = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: stellen });
  return s.exakt ? f(s.von) : `${f(s.von)}–${f(s.bis)}`;
}

/** Der kleine Balken unter einer Spanne: wo sie auf der Skala liegt und wie breit sie ist. Er zeigt nichts, was die Zahlen nicht sagen. */
function Balken({ von, bis, max }: { von: number; bis: number; max: number }) {
  const anteil = (x: number) => Math.max(0, Math.min(100, (x / Math.max(1, max)) * 100));
  const breite = Math.max(3, anteil(bis) - anteil(von));
  return (
    <i>
      <u style={{ left: `${Math.min(anteil(von), 100 - breite)}%`, width: `${breite}%` }} />
    </i>
  );
}

/** `max` = Ende der Skala des Balkens (Werte reichen bis 100, Geld bis zum Höchsten im Feld). */
export function Wert({ wert, max = 100 }: { wert: ScoutPlanWert; max?: number }) {
  if (!wert) return <span className="sp-frage">?</span>;
  const blass = !wert.exakt && wert.bis - wert.von >= SPANNE_BLASS_AB;
  return (
    <span className={`sp-spn ${wert.klasse}${blass ? " blass" : ""}`}>
      <span className={fertigesKaestchen(wert.klasse, !wert.exakt)}>{spanneText(wert)}</span>
      <Balken von={wert.von} bis={wert.bis} max={max} />
    </span>
  );
}

export function Geld({ wert, max }: { wert: { von: number; bis: number; exakt: boolean }; max: number }) {
  return (
    <span className="sp-spn geld">
      <span className="sp-geld">{spanneText(wert, 1)}</span>
      <Balken von={wert.von} bis={wert.bis} max={max} />
    </span>
  );
}

export function Note({ note, gross }: { note: ScoutPlanSpieler["note"]; gross?: boolean }) {
  return (
    <span className={`sp-notenfeld${gross ? " gross" : ""}`} title={note ? scoutNoteHinweis(note) : "Zu wenig gesehen für eine Note."}>
      <span className={`sp-note n${note?.stufe ?? 0}${gross ? " gross" : ""}`}>{note?.text ?? "?"}</span>
      {note ? <small>{note.sicher}</small> : null}
    </span>
  );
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
