"use client";

/**
 * Kleine gemeinsame Teile der Auslands-Ansichten (Saisonstand, Spielplan, Bestenliste), nur Anzeige:
 * Welt-Umschalter, Klub-Marke (Wappen aus Kuerzel und Klubfarben) und Bilanz-Text.
 */
import { useState, type CSSProperties } from "react";

import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";

import { BcSeg } from "@/components/foundation/broadcast";
import type { WeltWahl } from "@/lib/foundation/welt-wahl";
import type { WeltId, WeltKontinent } from "@/lib/schatten/schatten-anzeige";
import type { SchattenTeamStamm } from "@/lib/schatten/schatten-typen";

import "./welt-ansicht.css";

/**
 * Das Wappen eines Auslandsklubs: das PixelLab-Logo unter `/sprites/ausland-logos/<klubId>.png` (reine Anzeige).
 * Fehlt die Datei oder laedt sie nicht, steht wie bisher das Kuerzel auf den Klubfarben (nie eine leere Flaeche).
 */
export function KlubMarke({ klub, klein = false }: { klub: Pick<SchattenTeamStamm, "id" | "kuerzel" | "farben" | "name">; klein?: boolean }) {
  const [bildFehlt, setBildFehlt] = useState(false);
  if (!bildFehlt) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- kleines lokales Bild, wie die anderen Wappen
      <img
        className={`wlt-logo${klein ? " wlt-logo--klein" : ""}`}
        src={auslandLogoUrl(klub.id)}
        alt=""
        title={klub.name}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setBildFehlt(true)}
      />
    );
  }
  const stil = { "--wk-vorn": klub.farben[0], "--wk-grund": klub.farben[1] } as CSSProperties;
  return (
    <span className={`wlt-marke${klein ? " wlt-marke--klein" : ""}`} style={stil} aria-hidden="true">
      {klub.kuerzel}
    </span>
  );
}

export const WELT_INFO =
  "Die Auslandsklubs laufen nur als Zahlen mit: Kader und Ergebnisse werden im Hintergrund gerechnet, ohne Arena. Die PP stehen auf derselben Skala wie bei uns, sind also direkt vergleichbar.";

/**
 * Welt-Umschalter: eine Zeile mit der eigenen Olympiade und den vier Kontinenten, bei einem Kontinent dazu die beiden Ligen (Liga 1 und 2) mit ihren Namen.
 * Fuer die eigene Welt zeichnet die Seite ihren gewohnten Liga-Umschalter selbst (`welt === "OLY"`).
 */
export function WeltUmschalter({
  kontinente,
  wahl,
  setze,
  klasse,
}: {
  kontinente: WeltKontinent[];
  wahl: WeltWahl;
  setze: (neu: Partial<WeltWahl>) => void;
  klasse?: string;
}) {
  if (kontinente.length === 0) return null;
  const k = kontinente.find((x) => x.id === wahl.welt) ?? null;
  return (
    <div className={`wlt-wahl${klasse ? ` ${klasse}` : ""}`} data-testid="welt-wahl">
      <BcSeg<WeltId>
        ariaLabel="Welt wählen"
        wert={wahl.welt}
        onWahl={(id) => setze({ welt: id })}
        optionen={[
          { id: "OLY", label: "Olympiade", titel: "Unsere Liga" },
          ...kontinente.map((x) => ({ id: x.id as WeltId, label: x.name, titel: `${x.name} (${x.staerke === "stark" ? "starker" : "schwacher"} Kontinent): zwei Ligen mit je 20 Klubs. ${WELT_INFO}` })),
        ]}
      />
      {k ? (
        <BcSeg<"1" | "2">
          ariaLabel="Auslandsliga wählen"
          wert={String(wahl.stufe) as "1" | "2"}
          onWahl={(id) => setze({ stufe: id === "2" ? 2 : 1 })}
          optionen={k.ligen.map((l) => ({ id: String(l.stufe) as "1" | "2", label: l.name, titel: `${k.name}, Liga ${l.stufe}` }))}
        />
      ) : null}
    </div>
  );
}

const PUNKT = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
export const eineStelle = (w: number) => PUNKT.format(w);
export const mitVorzeichen = (w: number) => (w > 0 ? `+${eineStelle(w)}` : w < 0 ? `−${eineStelle(-w)}` : eineStelle(0));

/** Emblem eines Kontinents fuer den Kopf (BcHero verlangt eine Bild-Adresse): Kreis in Kontinentfarbe mit dem Kuerzel. */
export function kontinentEmblem(k: Pick<WeltKontinent, "id" | "farbe">): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#14110b" stroke="${k.farbe}" stroke-width="6"/><text x="50" y="62" font-family="sans-serif" font-size="34" font-weight="700" text-anchor="middle" fill="${k.farbe}">${k.id}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
