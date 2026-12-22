"use client";

import type { ReactNode } from "react";

import { HoverKarte } from "./HoverKarte";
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
 * keine Farbe (`wk-leer`), nichts erfinden. Hover: `HoverKarte` mit Stufe, Platz und Skala (Standard); `tip` ersetzt den Text der Karte.
 */
type Basis = Omit<StufeFuerEingabe, "wert"> & {
  wert: number | null | undefined;
  /** Name des Vergleichsfelds im Hover, zum Beispiel „Liga 1“. */
  feldName?: string;
  tip?: ReactNode;
  className?: string;
};

/** Inhalt der Hover-Karte eines Kaestchens: Stufe, Skala, Platz im Vergleichsfeld (`stufeErklaerung` bleibt der Text fuer Balken). */
function KaestchenKarte({ erg, skala, feldName, tip }: { erg: ReturnType<typeof stufeFuer>; skala: StufenSkala; feldName?: string; tip?: ReactNode }) {
  if (!erg) return <div className="bc-hk__klein" style={{ margin: 0, padding: 0, border: 0 }}>{tip ? <>Kein Vergleich möglich · {tip}</> : "Kein Vergleich möglich"}</div>;
  const schild = skala === "liga" && feldName ? feldName : SKALA_SCHILD[skala];
  const wo = skala === "liga" ? `in ${feldName ?? "der Liga"}` : skala === "absolut" ? "unter allen Spielern" : "nach festen Grenzen";
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{erg.name}</b>
        <span>{schild}</span>
      </div>
      <div>{erg.rang && erg.n ? `Platz ${erg.rang} von ${erg.n} ${wo}` : `Stufe ${erg.stufe} von 7 ${wo}`}</div>
      {tip ? <div className="bc-hk__klein">{tip}</div> : null}
    </>
  );
}

export function WertKaestchen({
  text,
  nebel = false,
  gross = false,
  ohneHover = false,
  feldName,
  tip,
  className,
  ...stufe
}: Basis & {
  /** Anzeige statt der gerundeten Zahl (zum Beispiel „12,4“ oder „Rang 3“). */
  text?: ReactNode;
  nebel?: boolean;
  gross?: boolean;
  /** Kein eigener Hover: der Aufrufer legt EINE Karte um mehrere Kaestchen (zum Beispiel OVR absolut und in der Liga). */
  ohneHover?: boolean;
}) {
  const erg = stufeFuer(stufe);
  const zahl = typeof stufe.wert === "number" && Number.isFinite(stufe.wert) ? Math.round(stufe.wert).toLocaleString("de-DE") : "–";
  const art = erg && nebel ? "wk-nebel" : "";
  if (ohneHover) {
    return (
      <span
        className={["wk", kaestchenKlasse(erg), art, className].filter(Boolean).join(" ")}
        style={gross ? { minWidth: "2.7em", height: "1.7em" } : undefined}
        data-stufe={erg?.stufe ?? undefined}
      >
        {text ?? zahl}
      </span>
    );
  }
  return (
    <HoverKarte<HTMLSpanElement> inhalt={<KaestchenKarte erg={erg} skala={stufe.skala} feldName={feldName} tip={tip} />} ausrichtung="mitte">
      {(p) => (
        <span
          {...p}
          className={["wk", kaestchenKlasse(erg), art, className].filter(Boolean).join(" ")}
          style={gross ? { minWidth: "2.7em", height: "1.7em" } : undefined}
          data-stufe={erg?.stufe ?? undefined}
        >
          {text ?? zahl}
        </span>
      )}
    </HoverKarte>
  );
}

/** Balken: Laenge ist der Wert (0 bis `max`), Fuellfarbe ist die Stufe. Nie die Bereichsfarbe, nie der Rang als Laenge. */
export function WertBalken({ max = 100, laenge, feldName, tip, className, ueber = false, ...stufe }: Basis & { max?: number; /** Als Fuellung einer vorhandenen Bahn: liegt ueber ihr, Marken darueber bleiben sichtbar. */ ueber?: boolean; /** Balkenlaenge, wenn sie nicht der Wert der Stufenfarbe ist (Gehalt: Laenge = Gehalt, Farbe = C je OVR-Punkt). */ laenge?: number | null }) {
  const erg = stufeFuer(stufe);
  const lang = laenge !== undefined ? laenge : stufe.wert;
  const anteil = typeof lang === "number" && Number.isFinite(lang) ? Math.max(0, Math.min(1, lang / max)) : 0;
  return (
    <span
      className={["wk-balken", ueber ? "wk-ueber" : "", erg ? `wk-${erg.farbe}` : "", className].filter(Boolean).join(" ")}
      title={typeof tip === "string" ? tip : stufeErklaerung(erg, stufe.skala, feldName)}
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
