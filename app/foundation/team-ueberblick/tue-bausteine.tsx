"use client";

/** Kleine gemeinsame Bausteine der Teamprofil-Reiter für fremde Teams (Präfix `tue-`, Stile in `team-ueberblick.css`). */
import type { CSSProperties } from "react";

import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import type { OvrSicht } from "@/lib/foundation/ovr-sicht";
import { stufeFuer } from "@/lib/foundation/stufen-farbe";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { de } from "@/app/foundation/transfermarkt-modern/tm-format";

export const f1 = (x: number | null | undefined) =>
  x == null || !Number.isFinite(x) ? "—" : de(Math.round(x * 10) / 10, 1);

/** Ein Wert mit Vorzeichen für Salden („+12,3“, „−4,0“). */
export const mitVorzeichen = (x: number | null | undefined) =>
  x == null || !Number.isFinite(x)
    ? "—"
    : `${x >= 0 ? "+" : "−"}${f1(Math.abs(x))}`;

export function Portrait({
  src,
  initials,
  name,
  klasse,
}: {
  src: string | null;
  initials: string;
  name: string;
  klasse?: string | null;
}) {
  const farbe = klassenKartenfarbe(klasse ?? null)?.farbe;
  return (
    <span
      className="tue-por"
      style={farbe ? ({ "--kf": farbe } as CSSProperties) : undefined}
    >
      <OptimizedMediaImage
        src={src}
        alt={name}
        className="tue-por__bild"
        width={64}
        height={64}
        loading="lazy"
        fallbackLabel={initials}
      />
    </span>
  );
}


/**
 * OVR als Paar (Chris, 20.12.): der normale OVR ist ABSOLUT (alle Spieler im Spiel), daneben steht klein der OVR in der Liga mit
 * Sternchen („50 / 62*“). Jede Zahl trägt die Farbe ihrer eigenen Skala. EIN Hover erklärt beide Werte: je Zeile Wert, Stufe und Platz,
 * darunter ein Satz zum Sternchen. Ohne Ligatrennung gibt es nur die erste Zahl.
 */
export function OvrPaar({ ovr, ovrLiga, sicht }: { ovr: number | null; ovrLiga: number | null; sicht: OvrSicht }) {
  const abs = ovr != null ? stufeFuer({ wert: ovr, skala: "absolut", feld: sicht.absFeld }) : null;
  const liga = ovrLiga != null ? stufeFuer({ wert: ovrLiga, skala: "liga", feld: sicht.ligaFeld }) : null;
  const ligaName = sicht.ligaName ?? "Liga";
  const zeile = (erg: ReturnType<typeof stufeFuer>, wo: string) =>
    erg ? (erg.rang && erg.n ? `${erg.name} · Platz ${erg.rang} von ${erg.n.toLocaleString("de-DE")} ${wo}` : `${erg.name} · Stufe ${erg.stufe} von 7 ${wo}`) : "Kein Vergleich möglich";
  const inhalt =
    ovr == null ? null : (
      <>
        <div className="bc-hk__kopf">
          <b>OVR {de(ovr, 0)}</b>
          <span>Absolut</span>
        </div>
        <div>{zeile(abs, "im Spiel")}</div>
        {ovrLiga != null ? (
          <>
            <div className="bc-hk__kopf" style={{ marginTop: "0.5em" }}>
              <b>OVR {de(ovrLiga, 0)}*</b>
              <span>{ligaName}</span>
            </div>
            <div>{zeile(liga, `in ${ligaName}`)}</div>
            <div className="bc-hk__klein">* An den Stammspielern der Liga gemessen (Bester = 100)</div>
          </>
        ) : null}
      </>
    );
  return (
    <HoverKarte<HTMLSpanElement> inhalt={inhalt} ausrichtung="mitte">
      {(p) => (
        <span {...p} className="tue-ovr2" data-testid="tue-ovr-paar">
          <WertKaestchen ohneHover wert={ovr} skala="absolut" feld={sicht.absFeld} text={ovr != null ? de(ovr, 0) : "—"} />
          {ovrLiga != null ? (
            <>
              <i className="tue-ovr2__strich" aria-hidden>
                /
              </i>
              <WertKaestchen ohneHover className="tue-ovr2__liga" wert={ovrLiga} skala="liga" feld={sicht.ligaFeld} text={`${de(ovrLiga, 0)}*`} />
            </>
          ) : null}
        </span>
      )}
    </HoverKarte>
  );
}
