import type { ReactNode } from "react";

import {
  SKALA_SCHILD,
  kaestchenKlasse,
  stufeErklaerung,
  stufeFuer,
  type StufeFuerEingabe,
  type StufenSkala,
} from "@/lib/foundation/stufen-farbe";

/**
 * WertKaestchen, WertBalken und SkalaSchild (Farbkonzept Abschnitt 8, Chris, 19.12.): die EINE Form fuer jede Zahl mit Wertung.
 * Keine Seite baut ein Kaestchen selbst; Farbe und Art kommen aus `stufeFuer` (`lib/foundation/stufen-farbe.ts`), das CSS steht
 * in `app/globals.css` (Block „WertKaestchen“). Stufe = Kaestchen oder Balkenfuellung, nie Streifen oder Etikett (das ist Kennfarbe).
 *
 * Nebel: gestrichelter Rahmen, der Aufrufer gibt die UNTERGRENZE als `wert`; nie ein wahrer Wert. Ohne Wert oder ohne Vergleich
 * keine Farbe (`wk-leer`), nichts erfinden. Hover: Standard ist `title` mit Stufe, Platz und Skala; `tip` ueberschreibt.
 */
type Basis = Omit<StufeFuerEingabe, "wert"> & {
  wert: number | null | undefined;
  /** Name des Vergleichsfelds im Hover, zum Beispiel „Liga 1“. */
  feldName?: string;
  tip?: string;
  className?: string;
};

export function WertKaestchen({
  text,
  nebel = false,
  gross = false,
  feldName,
  tip,
  className,
  ...stufe
}: Basis & {
  /** Anzeige statt der gerundeten Zahl (zum Beispiel „12,4“ oder „Rang 3“). */
  text?: ReactNode;
  nebel?: boolean;
  gross?: boolean;
}) {
  const erg = stufeFuer(stufe);
  const zahl = typeof stufe.wert === "number" && Number.isFinite(stufe.wert) ? Math.round(stufe.wert).toLocaleString("de-DE") : "–";
  const art = erg && nebel ? "wk-nebel" : "";
  return (
    <span
      className={["wk", kaestchenKlasse(erg), art, className].filter(Boolean).join(" ")}
      style={gross ? { minWidth: "2.7em", height: "1.7em" } : undefined}
      title={tip ?? stufeErklaerung(erg, stufe.skala, feldName)}
      data-stufe={erg?.stufe ?? undefined}
    >
      {text ?? zahl}
    </span>
  );
}

/** Balken: Laenge ist der Wert (0 bis `max`), Fuellfarbe ist die Stufe. Nie die Bereichsfarbe, nie der Rang als Laenge. */
export function WertBalken({ max = 100, feldName, tip, className, ...stufe }: Basis & { max?: number }) {
  const erg = stufeFuer(stufe);
  const anteil = typeof stufe.wert === "number" && Number.isFinite(stufe.wert) ? Math.max(0, Math.min(1, stufe.wert / max)) : 0;
  return (
    <span
      className={["wk-balken", erg ? `wk-${erg.farbe}` : "", className].filter(Boolean).join(" ")}
      title={tip ?? stufeErklaerung(erg, stufe.skala, feldName)}
      data-stufe={erg?.stufe ?? undefined}
    >
      <i style={{ width: `${Math.round(anteil * 100)}%` }} />
    </span>
  );
}

/** Schild oben rechts an jeder Tafel: sagt, was Blau gerade bedeutet („Absolut“, „Liga 1“, „Fest“). */
export function SkalaSchild({ skala, name, className }: { skala: StufenSkala; name?: string; className?: string }) {
  return <span className={["wk-schild", skala === "liga" ? "wk-liga" : "", className].filter(Boolean).join(" ")}>{name ?? SKALA_SCHILD[skala]}</span>;
}
