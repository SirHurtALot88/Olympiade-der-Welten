"use client";

/**
 * DIE KENNZAHL-KACHEL UND IHRE HOVER-KARTE (Chris 22.12.: „für die KPIs in den Kacheln oben nur ein offizielles Layout entwerfen und das
 * überall nutzen statt sie mehrfach einzeln zu bauen“).
 *
 * - `KennzahlKachel`: Beschriftung, große Zahl, kleine Zeile. Jede Kachel oben in der Kopfzeile ist diese, auf jeder Seite.
 * - `KennzahlHover`: Kopf (Titel, Zusatz, Zahl, Liga-Schild), Inhalt, Erklärzeile. Jede Hover-Karte einer Kachel hat diesen Aufbau.
 * - `ListenKarte`: der Inhalt „Spieler mit Wert“ (Balken, Farbkästen); gebaut werden die Daten in `lib/foundation/kennzahl-karte.ts`.
 *
 * Eine Kachel ohne eigene Karte zeigt beim Hovern ihre Erklärung in derselben Form, nie den Text-Tooltip des Browsers.
 */
import type { ReactNode } from "react";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { SkalaSchild, WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import type { KennzahlKarte } from "@/lib/foundation/kennzahl-karte";

import "./kennzahl.css";

export type { KennzahlKarte, KennzahlZeile } from "@/lib/foundation/kennzahl-karte";

export function KennzahlHover({
  titel,
  zusatz,
  zahl,
  schild,
  fuss,
  children,
}: {
  titel: string;
  zusatz?: ReactNode;
  zahl?: ReactNode;
  schild?: ReactNode;
  fuss?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{titel}</b>
        <span>{zusatz}</span>
        {zahl != null ? <span className="bc-t">{zahl}</span> : null}
        {schild}
      </div>
      {children}
      {fuss ? <div className="bc-hk__klein">{fuss}</div> : null}
    </>
  );
}

export function ListenKarte({ karte }: { karte: KennzahlKarte }) {
  const sortiert = [...karte.zeilen].sort((a, b) => (b.wert ?? -Infinity) - (a.wert ?? -Infinity) || a.name.localeCompare(b.name, "de"));
  const max = Math.max(0, ...sortiert.map((z) => z.wert ?? 0));
  return (
    <KennzahlHover
      titel={karte.titel}
      zusatz={sortiert.length > 0 ? `${sortiert.length} Spieler` : null}
      zahl={karte.summe}
      schild={karte.feld ? <SkalaSchild skala="liga" name={karte.feldName} /> : null}
      fuss={karte.fuss}
    >
      {sortiert.map((z, i) => (
        <div key={z.id} className={`bc-hk__zeile${z.verletzt ? " is-verletzt" : ""}`}>
          <span className="bc-t">{i + 1}</span>
          <span>
            {z.name}
            {z.verletzt ? <span title={z.verletztText}> · verletzt</span> : null}
          </span>
          {karte.feld ? (
            <WertBalken wert={z.stufenWert ?? z.wert} laenge={z.wert} max={max} skala="liga" feld={karte.feld} feldName={karte.feldName} wenigerIstBesser={karte.wenigerIstBesser} />
          ) : (
            <span className="bc-hk__balken">
              <i style={{ width: `${max > 0 && z.wert != null ? Math.max(3, (z.wert / max) * 100) : 0}%` }} />
            </span>
          )}
          {karte.feld ? (
            <WertKaestchen wert={z.stufenWert ?? z.wert} skala="liga" feld={karte.feld} feldName={karte.feldName} text={z.text} wenigerIstBesser={karte.wenigerIstBesser} />
          ) : (
            <span className="bc-t">{z.text}</span>
          )}
        </div>
      ))}
    </KennzahlHover>
  );
}

export type KennzahlKachelProps = {
  label: string;
  gross: ReactNode;
  klein: ReactNode;
  /** Erklärung der Zahl: Name für Screenreader und, ohne eigene Karte, der Text der Hover-Karte. */
  titel: string;
  /** Ausführlicherer Erklärtext für die Hover-Karte (statt `titel`). */
  tipp?: string;
  /** Hover-Karte mit Spielern und Werten. */
  karte?: KennzahlKarte | null;
  /** Eigener Inhalt der Hover-Karte (aus `KennzahlHover` bauen). */
  hover?: ReactNode;
  onKlick?: () => void;
  testId?: string;
  /** Orange Oberkante: hier ist etwas zu tun. */
  warnt?: boolean;
  /** Grüne Oberkante: gute Lage (Aufstiegsplatz, Kasse). */
  gut?: boolean;
  klasse?: string;
  /** Zusatzklasse an der Hover-Karte (z. B. breiter). */
  hoverKlasse?: string;
};

export function KennzahlKachel({ label, gross, klein, titel, tipp, karte, hover, onKlick, testId, warnt = false, gut = false, klasse, hoverKlasse }: KennzahlKachelProps) {
  const inhalt = hover ?? (karte ? <ListenKarte karte={karte} /> : <KennzahlHover titel={label}><div className="bc-hk__text">{tipp ?? titel}</div></KennzahlHover>);
  return (
    <HoverKarte<HTMLButtonElement> inhalt={inhalt} ausrichtung="mitte" klasse={hoverKlasse}>
      {(p) => (
        <button
          type="button"
          className={["fb-kz-kachel", warnt ? "is-warn" : "", gut ? "is-gut" : "", onKlick ? "" : "ohne-klick", klasse ?? ""].filter(Boolean).join(" ")}
          {...p}
          onClick={onKlick}
          aria-label={titel}
          data-testid={testId}
        >
          <small>{label}</small>
          <strong className="bc-t">{gross}</strong>
          <span className="bc-t">{klein}</span>
        </button>
      )}
    </HoverKarte>
  );
}
