"use client";

/**
 * STADT (21.12.): die Gebaeude als kleine Stadt im Spiel-Look. Je Gebaeude und Stufe ein Bild (PixelLab, Bodenplatte weggeschnitten),
 * das Stadion steht als eigener Punkt in der Mitte. Der Boden ist ein gemaltes Bild mit geschwungenem Weg, keine Kacheln.
 * Nur Anzeige: die Stufe kommt aus derselben Zeile (`FacilityRowView.level`) wie die Liste, ein Klick waehlt das Gebaeude wie in der Liste.
 * Neue Gebaeude (z. B. Marketing-Zentrale aus PR #2874) erscheinen von selbst, sobald eine Zeile mit der Kennung da ist; ohne Zeile bleibt der Platz leer.
 */
/* eslint-disable @next/next/no-img-element -- Pixel-Bilder mit fester Groesse, kein Next-Bildlader noetig */
import type { CSSProperties } from "react";

import type { FacilityRowView } from "@/app/foundation/facilities-v2/facilities-v2-types";
import { STADT_SPRITES } from "@/app/foundation/facilities-v2/gebaeude-stadt-sprites";

const PFAD = "/sprites/gebaeude-stadt";

/** Platz je Gebaeude: x = Mitte in % der Szene, fuss = Unterkante in %. Hintere Reihe ueber dem Weg, vordere darunter. */
const PLAETZE: ReadonlyArray<{ id: string; x: number; fuss: number }> = [
  { id: "training_center", x: 6, fuss: 62 },
  { id: "academy", x: 25, fuss: 60 },
  { id: "analytics_room", x: 75, fuss: 60 },
  { id: "scouting_office", x: 92, fuss: 62 },
  { id: "recovery_center", x: 15.5, fuss: 97 },
  { id: "specialist_wing", x: 39, fuss: 96 },
  { id: "marketing_center", x: 63, fuss: 96 },
  { id: "fan_shop", x: 84, fuss: 97 },
];

const KOERNER: ReadonlyArray<{ x: number; fuss: number; bild: number }> = [
  { x: 2, fuss: 100, bild: 1 },
  { x: 17, fuss: 66, bild: 3 },
  { x: 38, fuss: 58, bild: 4 },
  { x: 66, fuss: 60, bild: 2 },
  { x: 98, fuss: 100, bild: 3 },
  { x: 47, fuss: 100, bild: 4 },
];

export type StadtProps = {
  rows: FacilityRowView[];
  sel: string;
  onWaehle: (id: string) => void;
  onStadion: () => void;
  /** Plaetze der Arena (nur wenn die neue Arena gilt). */
  plaetze: number | null;
};

const breite = (name: string, faktor = 1): CSSProperties => ({ width: `calc(var(--k) * ${Math.round((STADT_SPRITES[name]?.b ?? 64) * faktor)}px)` });

export default function GebaeudeStadt({ rows, sel, onWaehle, onStadion, plaetze }: StadtProps) {
  const byId = new Map(rows.map((r) => [r.id as string, r]));
  return (
    <div className="geb-stadt" data-testid="gebaeude-stadt" role="group" aria-label="Deine Gebäude als kleine Stadt">
      {KOERNER.map((k, i) => (
        <img
          key={i}
          className="geb-stadt__baum"
          src={`/sprites/arena/baum_${k.bild}.png`}
          alt=""
          aria-hidden="true"
          draggable={false}
          style={{ left: `${k.x}%`, bottom: `${100 - k.fuss}%` }}
        />
      ))}

      <button
        type="button"
        className="geb-stadt__ort geb-stadt__stadion"
        style={{ left: "51%", bottom: "33%" }}
        onClick={onStadion}
        title="Stadion: öffnet die Arena mit Steh-, Sitz- und Logenplätzen"
        data-testid="gebaeude-stadt-stadion"
      >
        <img src={`${PFAD}/stadion.png`} alt="Stadion" draggable={false} style={breite("stadion", 0.68)} />
        <span className="geb-stadt__name bc-t">
          Stadion{plaetze != null ? ` · ${plaetze.toLocaleString("de-DE")} Plätze` : ""}
        </span>
      </button>

      {PLAETZE.map((p) => {
        const r = byId.get(p.id);
        if (!r) return null;
        const gebaut = r.level > 0;
        const bauNachStufe = r.bau?.zielStufe ?? null;
        // Im Bau und noch nichts gebaut: Stufe 1 als Baustelle (halb durchsichtig), sonst die laufende Stufe.
        const zeigStufe = gebaut ? r.level : bauNachStufe ? 1 : 0;
        const name = `${p.id}_${Math.min(5, Math.max(1, zeigStufe))}`;
        return (
          <button
            key={p.id}
            type="button"
            className={`geb-stadt__ort${sel === r.id ? " is-wahl" : ""}${gebaut ? "" : " is-leer"}${r.bau ? " is-bau" : ""}`}
            style={{ left: `${p.x}%`, bottom: `${100 - p.fuss}%` }}
            onClick={() => onWaehle(r.id)}
            title={`${r.name} · ${gebaut ? `Stufe ${r.level} von 5` : "noch nicht gebaut"}${r.bau ? ` · im Bau, Stufe ${r.bau.zielStufe}` : ""}`}
            data-testid={`gebaeude-stadt-${r.id}`}
          >
            {zeigStufe > 0 ? (
              <img src={`${PFAD}/${name}.png`} alt={r.name} draggable={false} style={breite(name)} />
            ) : (
              <svg className="geb-stadt__platz" viewBox="0 0 100 52" aria-label={`${r.name}: freier Bauplatz`} role="img">
                <polygon points="50,2 98,26 50,50 2,26" />
              </svg>
            )}
            <span className="geb-stadt__name bc-t">
              {r.name}
              <b>{gebaut ? ` ${r.level}` : " frei"}</b>
              {r.bau ? <i> → {r.bau.zielStufe}</i> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
