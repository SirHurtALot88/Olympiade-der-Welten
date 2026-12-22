import type { CSSProperties } from "react";

import { GEHALTS_LUECKE_WORT, type GehaltsLueckeStufe } from "@/lib/contracts/gehalts-lage";
import type { GehaltsLageErgebnis } from "@/lib/contracts/gehalts-lage-spielstand";
import { geld, zahl } from "./bausteine";

/**
 * Gehalt aus der Lage (Scheibe G2, 19.12., Konzept `transferwelt/gehalt-rework/gehalt-rework-19-12.md`, Doku `docs/regeln/gehalts-modell.md`):
 * Marktgehalt, Forderung an das eigene Team mit einer Zeile je Grund und die Gehaltslücke als Kästchen. NUR ANZEIGE: nichts im Spiel liest diese Zahlen.
 * Die Rechnung steht im Hover, nicht als Text daneben. Ohne Ergebnis (Stempel alt, fremder Spieler) erscheint nichts.
 *
 * Farben nach Farbkonzept (`docs/regeln/farbkonzept.md`): die Lücke ist eine Wertung und trägt die Stufenfarbe als Kästchen (`--stufe-*`), die Zeilen
 * zeigen die Richtung (teurer = Rot, billiger = Grün, jeweils mit Vorzeichen). Die Zahl steht immer dabei.
 */

/** Stufe der Lücke zu Stufenfarbe und Kästchenform (Rahmen = schwächer ausgeprägt, gefüllt = stark). `null` Farbe = Mittelfeld, nur Zahl. */
const LUECKE_KAESTCHEN: Readonly<Record<GehaltsLueckeStufe, { farbe: string | null; gefuellt: boolean }>> = {
  gutBezahlt: { farbe: "var(--stufe-gruen)", gefuellt: true },
  zufrieden: { farbe: null, gefuellt: false },
  unterbezahlt: { farbe: "var(--stufe-orange)", gefuellt: false },
  nachverhandeln: { farbe: "var(--stufe-orange)", gefuellt: true },
  dringend: { farbe: "var(--stufe-rot)", gefuellt: true },
};

const vorzeichen = (anteil: number) => `${anteil > 0 ? "+" : anteil < 0 ? "−" : "±"}${zahl(Math.abs(anteil), 1)} %`;

export function GehaltAusLage({ lage, gehalt }: { lage: GehaltsLageErgebnis | null | undefined; gehalt: number | null | undefined }) {
  if (!lage) return null;
  const { markt, forderung, luecke } = lage;
  // Zeilen, die auf 0,0 % runden, wären ein „±0 %“ ohne Auskunft: weglassen (im Hover der Forderung stehen sie trotzdem).
  const sichtbareZeilen = forderung.zeilen.filter((zeile) => Math.abs(zeile.anteil) >= 0.05);
  const kaestchen = luecke ? LUECKE_KAESTCHEN[luecke.stufe] : null;
  const marktHover = [
    `Leiter ${geld(markt.leiter, 1)} (Gehalt, das die Liga bei diesem Marktwert zahlt)`,
    `× Leistung ${zahl(markt.leistung, 2)}`,
    `× Verlauf ${zahl(markt.verlauf, 2)} (Entwicklung ${vorzeichen(markt.verlaufEntwicklung * 100)}, Alter ${vorzeichen(markt.verlaufAlter * 100)})`,
  ].join("\n");
  const forderungHover = [
    `Marktgehalt ${geld(forderung.marktgehalt, 1)} → Forderung ${geld(forderung.forderung, 1)} (× ${zahl(forderung.faktor, 2)})`,
    ...forderung.zeilen.map((zeile) => `${zeile.name} ${vorzeichen(zeile.anteil)}: ${zeile.grund}`),
    forderung.rahmen ? `Rahmen erreicht (${forderung.rahmen === "max" ? "oberste" : "unterste"} Grenze)` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const lueckeHover = luecke
    ? `Forderung ${geld(forderung.forderung, 1)} geteilt durch dein Gehalt ${geld(gehalt, 1)} = ${zahl(luecke.luecke, 2)}.\nAb 1,25 fühlt er sich unterbezahlt, ab 1,5 will er nachverhandeln, ab 2,0 ist es dringend; loyale Typen halten mehr aus, Ego-Typen weniger.`
    : "";
  return (
    <div className="spr-lage" data-testid="spielerprofil-gehalt-lage">
      <span className="spr-gk">Gehalt aus der Lage</span>
      <div className="spr-zeile" data-testid="spielerprofil-marktgehalt" title={marktHover}>
        <span>
          Marktgehalt<small> nur zur Info</small>
        </span>
        <strong className="spr-t">{geld(markt.marktgehalt, 1)}</strong>
      </div>
      <div className="spr-zeile" data-testid="spielerprofil-forderung-lage" title={forderungHover}>
        <span>
          Forderung<small>an dein Team</small>
        </span>
        <strong className="spr-t">{geld(forderung.forderung, 1)}</strong>
      </div>
      {sichtbareZeilen.map((zeile) => (
        <div key={zeile.schluessel} className="spr-zeile spr-lage-grund" data-testid={`spielerprofil-forderung-zeile-${zeile.schluessel}`} title={zeile.grund}>
          <span>{zeile.name}</span>
          <strong className={zeile.anteil > 0 ? "is-minus" : zeile.anteil < 0 ? "is-plus" : undefined}>{vorzeichen(zeile.anteil)}</strong>
        </div>
      ))}
      {luecke && kaestchen ? (
        <div className="spr-zeile" data-testid="spielerprofil-gehaltsluecke" title={lueckeHover}>
          <span>
            Gehaltslücke<small>{GEHALTS_LUECKE_WORT[luecke.stufe]}</small>
          </span>
          <strong
            className={`spr-lage-kaestchen${kaestchen.farbe ? (kaestchen.gefuellt ? " is-voll" : " is-rahmen") : ""}`}
            style={kaestchen.farbe ? ({ "--lage-farbe": kaestchen.farbe } as CSSProperties) : undefined}
            data-stufe={luecke.stufe}
          >
            {zahl(luecke.luecke, 2)}
          </strong>
        </div>
      ) : null}
    </div>
  );
}
