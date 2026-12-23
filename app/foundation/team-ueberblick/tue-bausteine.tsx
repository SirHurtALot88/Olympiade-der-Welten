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
 * OVR als Paar (Chris, 20.12.): VORNE und größer der **OVR Liga** (gemessen an der eigenen Liga, trägt die Stufenfarbe der Skala „Liga“),
 * klein dahinter in Grau der **OVR Welt** („W 93“, alle Spieler im Spiel). Der Weltwert bleibt neutral: acht von zehn wären blau und
 * die Farbe sagte nichts. EIN Hover erklärt beide Werte. Ohne Ligatrennung gibt es nur die Weltzahl, dann mit Farbe der Skala „Absolut“.
 */
export function OvrPaar({ ovr, ovrLiga, sicht, text = null, feld }: { ovr: number | null; ovrLiga: number | null; sicht: OvrSicht; text?: string | null; feld?: number[] }) {
  // Fremder Spieler im Spannen-Spiel: nur die Spanne, Farbe nach der Mitte (`ovr`), kein Weltwert und kein Platz.
  if (text != null) {
    return (
      <span className="tue-ovr2" data-testid="tue-ovr-paar" title="Stärke aus deinem Scouting (Spanne)">
        <WertKaestchen ohneHover wert={ovr} skala="liga" feld={feld ?? []} text={text} />
      </span>
    );
  }
  const welt = ovr != null ? stufeFuer({ wert: ovr, skala: "absolut", feld: sicht.absFeld }) : null;
  const liga = ovrLiga != null ? stufeFuer({ wert: ovrLiga, skala: "liga", feld: sicht.ligaFeld }) : null;
  const ligaName = sicht.ligaName ?? "Liga";
  const zeile = (erg: ReturnType<typeof stufeFuer>, wo: string) =>
    erg ? (erg.rang && erg.n ? `${erg.name} · Platz ${erg.rang} von ${erg.n.toLocaleString("de-DE")} ${wo}` : `${erg.name} · Stufe ${erg.stufe} von 7 ${wo}`) : "Kein Vergleich möglich";
  const inhalt =
    ovr == null ? null : (
      <>
        {ovrLiga != null ? (
          <>
            <div className="bc-hk__kopf">
              <b>OVR Liga {de(ovrLiga, 0)}</b>
              <span>{ligaName}</span>
            </div>
            <div>{zeile(liga, `in ${ligaName}`)}</div>
            <div className="bc-hk__klein">Gemessen an der Liga: bester Stammspieler = 100</div>
          </>
        ) : null}
        <div className="bc-hk__kopf" style={ovrLiga != null ? { marginTop: "0.5em" } : undefined}>
          <b>OVR Welt {de(ovr, 0)}</b>
          <span>Absolut</span>
        </div>
        <div>{zeile(welt, "im Spiel")}</div>
        {ovrLiga != null ? <div className="bc-hk__klein">W = Welt: alle Spieler im Spiel, nur grau</div> : null}
      </>
    );
  return (
    <HoverKarte<HTMLSpanElement> inhalt={inhalt} ausrichtung="mitte">
      {(p) => (
        <span {...p} className="tue-ovr2" data-testid="tue-ovr-paar">
          {ovrLiga != null ? (
            <>
              <WertKaestchen ohneHover wert={ovrLiga} skala="liga" feld={sicht.ligaFeld} text={de(ovrLiga, 0)} />
              <small className="tue-ovr2__welt">{ovr != null ? `W ${de(ovr, 0)}` : ""}</small>
            </>
          ) : (
            <WertKaestchen ohneHover wert={ovr} skala="absolut" feld={sicht.absFeld} text={ovr != null ? de(ovr, 0) : "—"} />
          )}
        </span>
      )}
    </HoverKarte>
  );
}
