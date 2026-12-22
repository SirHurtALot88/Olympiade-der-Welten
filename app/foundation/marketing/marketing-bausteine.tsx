/**
 * Kleine gemeinsame Bausteine der Marketing-Seite (Ansichten Fans, Marketing, Verlauf): Zahlen-Formate, Marken, die Listen der Fanvorlieben
 * und die vier Farbbalken der Fans.
 */
import type { ReactNode } from "react";

import { KlasseIkon } from "@/app/foundation/ClassIcon";
import { RasseIkon } from "@/app/foundation/RaceIcon";
import { FARB_NAMEN, type Fanfarbe } from "@/lib/marketing/marketing-daten";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

export const FARB_VAR = ["var(--bc-p1)", "var(--bc-p4)", "var(--bc-p5)", "var(--bc-p6)"];
export const MINUS = "−";

export function z1(v: number): string {
  const r = Math.round(v * 10) / 10;
  return `${r < 0 ? MINUS : ""}${Math.abs(r).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
}
export const C1 = (v: number) => `${z1(v)} C`;
/** Geldbeträge der Tickets und Dauerkarten: zwei Stellen. */
export const C2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C`;
export function vz(v: number): string {
  return `${v > 0 ? "+" : v < 0 ? MINUS : "±"}${Math.abs(v).toLocaleString("de-DE", { maximumFractionDigits: 2 })}`;
}
export const ganz = (v: number) => Math.round(v).toLocaleString("de-DE");
export const tonKlasse = (v: number) => (v > 0.004 ? "bc-delta bc-plus" : v < -0.004 ? "bc-delta bc-minus" : "bc-delta bc-null");

export function tonWort(ton: number): string {
  if (ton <= -0.6) return "Bösewicht-Seite";
  if (ton <= -0.2) return "eher Schurke";
  if (ton < 0.2) return "Mitte";
  if (ton < 0.6) return "eher Liebling";
  return "Liebling-Seite";
}

export function Marke({ text, art, ikon }: { text: string; art?: "po" | "ne" | "neu" | "leer"; ikon?: ReactNode }) {
  return <span className={`mk-marke${art ? ` is-${art}` : ""}`}>{ikon}{text}</span>;
}

export function Liste({ titel, daten, art }: { titel: string; daten: { rassen: string[]; klassen: string[]; traits: string[] }; art: "po" | "ne" }) {
  const zeile = (name: string, items: string[], ikon?: (m: string) => ReactNode) => (
    <div className="mk-lz">
      <em>{name}</em>
      <span>{items.length ? items.map((m) => <Marke key={m} text={m.toUpperCase()} art={art} ikon={ikon?.(m)} />) : <Marke text="KEINE" art="leer" />}</span>
    </div>
  );
  return (
    <div className="mk-liste">
      <h4>{titel}</h4>
      {zeile("Rassen", daten.rassen, (m) => <RasseIkon race={m} size="1.2em" />)}
      {zeile("Klassen", daten.klassen, (m) => <KlasseIkon klasse={m} size="1.2em" />)}
      {zeile("Wesenszüge", daten.traits.map(traitAnzeige))}
    </div>
  );
}

/** Die vier Fanfarben als Balken; darunter ein Satz zur Drift gegenüber dem Start. */
export function FarbeBalken({ farbe, start }: { farbe: Fanfarbe; start: Fanfarbe }) {
  const drift = FARB_NAMEN.map((n, i) => ({ n, d: Math.round((farbe[i]! - start[i]!) * 10) / 10 })).filter((x) => Math.abs(x.d) >= 0.05);
  return (
    <div className="mk-farbe">
      {FARB_NAMEN.map((n, i) => (
        <div key={n} className="mk-fz">
          <b style={{ color: FARB_VAR[i] }}>{n}</b>
          <span className="mk-fb"><i style={{ width: `${Math.min(100, (farbe[i]! / 12) * 100)}%`, background: FARB_VAR[i] }} /></span>
          <span className="bc-t">{z1(farbe[i]!)}</span>
        </div>
      ))}
      <small className="mk-farbe-note">
        {drift.length === 0 ? "Wie am Start. " : `Seit dem Start: ${drift.map((x) => `${x.n} ${x.d > 0 ? "+" : MINUS}${z1(Math.abs(x.d))}`).join(", ")}. `}
        Beim Saisonwechsel wandert die Farbe langsam in Richtung deines Kaders und deiner Erfolge.
      </small>
    </div>
  );
}
