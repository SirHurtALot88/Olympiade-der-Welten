"use client";

/** Kleine Anzeige-Bausteine des Scout-Plans: Wert als Spanne oder Zahl (Farbkonzept: Stufe färbt, Spanne gestrichelt), Geld, Ring, Klasse. */
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { SPANNE_BLASS_AB } from "@/app/foundation/spielerprofil/stufen-anzeige";
import { fertigesKaestchen, kaestchenKlasseFuerStufe, type Stufe7, type StufenFarbe } from "@/lib/foundation/stufen-farbe";
import type { ScoutPlanSpieler, ScoutPlanWert } from "@/lib/scouting/scout-plan-ansicht";
import { scoutFitFarbe, scoutNoteFarbe, scoutNoteHinweis } from "@/lib/scouting/scout-plan-note";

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
export function Wert({ wert, max = 100, tip }: { wert: ScoutPlanWert; max?: number; tip?: string }) {
  if (!wert) return <span className="sp-frage">?</span>;
  const blass = !wert.exakt && wert.bis - wert.von >= SPANNE_BLASS_AB;
  return (
    <span className={`sp-spn ${wert.klasse}${blass ? " blass" : ""}`} title={tip}>
      <span className={fertigesKaestchen(wert.klasse, !wert.exakt)}>{spanneText(wert)}</span>
      <Balken von={wert.von} bis={wert.bis} max={max} />
    </span>
  );
}

/** Stufe je Farbe: die Art (gefüllt, Rahmen, nur Zahl) kommt aus der zentralen Stelle. */
const STUFE_JE_FARBE: Record<StufenFarbe, Stufe7> = { blau: 1, gruen: 3, gelb: 4, orange: 5, rot: 7 };
const kasten = (farbe: StufenFarbe) => kaestchenKlasseFuerStufe(STUFE_JE_FARBE[farbe]);

/** `urteil` färbt den Betrag (Gehalt: günstig oder teuer für die Leistung); ohne Urteil bleibt er neutral. */
export function Geld({ wert, max, urteil }: { wert: { von: number; bis: number; exakt: boolean }; max: number; urteil?: { farbe: StufenFarbe; text: string } }) {
  return (
    <span className="sp-spn geld">
      <span className={urteil ? fertigesKaestchen(kasten(urteil.farbe), !wert.exakt) : "sp-geld"} title={urteil ? urteil.text : undefined}>{spanneText(wert, 1)}</span>
      <Balken von={wert.von} bis={wert.bis} max={max} />
    </span>
  );
}

export function Note({ note, gross, hinweis = true }: { note: ScoutPlanSpieler["note"]; gross?: boolean; hinweis?: boolean }) {
  const farbe = scoutNoteFarbe(note?.stufe);
  return (
    <span className={`sp-notenfeld${gross ? " gross" : ""}`} title={hinweis ? (note ? scoutNoteHinweis(note) : "Zu wenig gesehen für eine Note.") : undefined}>
      <span className={`sp-note n${note?.stufe ?? 0}${farbe ? ` wk-${farbe}` : ""}${gross ? " gross" : ""}`}>{note?.text ?? "?"}</span>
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

/** Fit farbig; Söldner bleiben neutral, mit Erklärung beim Überfahren. `wort` setzt „Fit“ davor. */
export function Fit({ s, wort }: { s: Pick<ScoutPlanSpieler, "fit" | "soeldner">; wort?: boolean }) {
  if (s.soeldner) return <span className="sp-fit soeldner" title="Söldner: kommt für Geld auch in ein Team, das nicht zu ihm passt.">Söldner</span>;
  if (s.fit == null) return <span className="sp-fit" />;
  const zahl = fitText(s).replace("Fit ", "");
  return (
    <span className="sp-fit" title={`Fit ${zahl}: wie gut er in unsere Kabine passt.`}>
      {wort ? "Fit " : null}
      <span className={fertigesKaestchen(kasten(scoutFitFarbe(s.fit)), false)}>{zahl}</span>
    </span>
  );
}
