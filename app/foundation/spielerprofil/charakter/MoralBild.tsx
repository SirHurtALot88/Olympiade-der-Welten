"use client";

import { useEffect, useRef, useState } from "react";

import { BcMoralGesicht } from "@/components/foundation/broadcast";
import type { MoralBild as Moral } from "@/lib/persoenlichkeit/charakter-seite-modell";
import { moralFarbe } from "@/lib/morale/moral-anzeige";
import { de, Hv, vz, type HoverInhalt } from "./teile";

/**
 * MORAL: Verlauf und Gruende. Gespeichert sind nur der Stand VOR und NACH dem letzten gebuchten Spieltag - mehr Punkte werden nie erfunden;
 * die leeren Spieltage bleiben leer (Erklaerung im Hover).
 */
export function MoralVerlauf({ moral, gebucht }: { moral: Moral; gebucht: number }) {
  // Die Zeichenflaeche bekommt das Seitenverhaeltnis des Platzes: so fuellt der Verlauf die Hoehe, ohne Schrift zu verzerren.
  const flaeche = useRef<HTMLDivElement | null>(null);
  const [hoehe, setHoehe] = useState(212);
  useEffect(() => {
    const el = flaeche.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const beobachter = new ResizeObserver(([eintrag]) => {
      const { width, height } = eintrag!.contentRect;
      if (width > 0 && height > 0) setHoehe(Math.round(Math.max(120, Math.min(420, (640 * height) / width))));
    });
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);
  const n = Math.max(moral.spieltage, 2);
  const x = (i: number) => 34 + i * ((590 - 0) / n);
  const unten = hoehe - 24;
  const y = (v: number) => unten - (Math.max(30, Math.min(100, v)) - 30) * ((unten - 18) / 70);
  const punkte: Array<{ i: number; v: number; vorher: boolean }> = [];
  if (moral.vorher) punkte.push({ i: Math.max(0, moral.vorher.spieltag - 1), v: moral.vorher.wert, vorher: true });
  if (moral.wert != null) punkte.push({ i: moral.vorher ? moral.vorher.spieltag : gebucht, v: moral.wert, vorher: false });
  const band = (a: number, b: number, f: string) => <rect x={x(0)} y={y(b)} width={x(n) - x(0)} height={y(a) - y(b)} fill={f} opacity={0.08} />;
  const hover: HoverInhalt = {
    titel: "Moral",
    zeilen: [
      ...(moral.wert != null ? ([["Heute", de(moral.wert)]] as Array<[string, string]>) : []),
      ...(moral.vorher ? ([[`Vor Spieltag ${moral.vorher.spieltag}`, de(moral.vorher.wert)]] as Array<[string, string]>) : []),
      ...(moral.kaderSchnitt != null ? ([["Kader-Schnitt", de(moral.kaderSchnitt)]] as Array<[string, string]>) : []),
      ["Ab 60", "zufrieden"],
      ["Unter 40", "unzufrieden"],
    ],
    fuss: "Gespeichert werden nur der Stand vor und nach dem letzten Spieltag; ältere Spieltage bleiben leer.",
  };
  return (
    <Hv h={hover} className="chk-mv" testId="charakter-moral-verlauf">
      <div ref={flaeche} className="chk-mv__in">
      <svg viewBox={`0 0 640 ${hoehe}`} role="img" aria-label="Moral über die Saison">
        {band(60, 100, "var(--stufe-gruen)")}
        {band(40, 60, "var(--stufe-gelb)")}
        {band(30, 40, "var(--stufe-rot)")}
        {[40, 60, 100].map((v) => (
          <g key={v}>
            <line className="chk-gl" x1={x(0)} x2={x(n)} y1={y(v)} y2={y(v)} />
            <text className="chk-ax" x={x(0) - 8} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {moral.kaderSchnitt != null ? (
          <>
            <line className="chk-kd" x1={x(0)} x2={x(n)} y1={y(moral.kaderSchnitt)} y2={y(moral.kaderSchnitt)} />
            <text className="chk-kt" x={x(n)} y={y(moral.kaderSchnitt) - 5} textAnchor="end">
              Kader-Schnitt {moral.kaderSchnitt}
            </text>
          </>
        ) : null}
        {Array.from({ length: n + 1 }, (_, i) => (
          <text key={i} className="chk-ax" x={x(i)} y={hoehe - 7} textAnchor="middle">
            {i === 0 ? "Start" : i}
          </text>
        ))}
        {punkte.length === 2 ? <line x1={x(punkte[0]!.i)} y1={y(punkte[0]!.v)} x2={x(punkte[1]!.i)} y2={y(punkte[1]!.v)} style={{ stroke: moralFarbe(punkte[1]!.v) }} strokeWidth="2.5" /> : null}
        {punkte.map((p) => (
          <g key={`${p.vorher}-${p.i}`}>
            <circle cx={x(p.i)} cy={y(p.v)} r={p.vorher ? 4.6 : 6} style={{ fill: p.vorher ? "var(--bc-flaeche-1)" : moralFarbe(p.v), stroke: moralFarbe(p.v) }} strokeWidth="2.2" />
            <text className="chk-wt" x={x(p.i)} y={y(p.v) - 11} textAnchor="middle">
              {p.v}
            </text>
          </g>
        ))}
      </svg>
      </div>
    </Hv>
  );
}

export function MoralGruende({ moral }: { moral: Moral }) {
  const summe = (liste: Moral["freut"]) => liste.reduce((s, g) => s + g.delta, 0);
  const maxBetrag = Math.max(1, ...[...moral.freut, ...moral.aergert].map((g) => Math.abs(g.delta)));
  const liste = (titel: string, gruende: Moral["freut"], leer: string) => (
    <div>
      <div className="chk-grund is-kopf">
        <span className="chk-ul">{titel}</span>
        <span />
        <b className={gruende.length === 0 ? "" : summe(gruende) > 0 ? "is-plus" : "is-minus"}>{gruende.length > 0 ? vz(summe(gruende), 1) : ""}</b>
      </div>
      {gruende.slice(0, 4).map((g) => (
        <Hv key={g.id} className="chk-grund" h={{ titel: g.text, zeilen: [["Moral", vz(g.delta, 1)]] }}>
          <span>{g.text}</span>
          <span className="chk-balken">
            <i className={g.delta > 0 ? "is-auf" : "is-ab"} style={{ width: `${(Math.abs(g.delta) / maxBetrag) * 100}%` }} />
          </span>
          <b className={g.delta > 0 ? "is-plus" : "is-minus"}>{vz(g.delta, 1)}</b>
        </Hv>
      ))}
      {gruende.length > 4 ? (
        <Hv className="chk-grund" h={{ titel: titel, zeilen: gruende.slice(4).map((g) => [g.text, vz(g.delta, 1)]) }}>
          <span className="is-stumm">und {gruende.length - 4} weitere</span>
          <span />
          <b />
        </Hv>
      ) : null}
      {gruende.length === 0 ? <div className="chk-grund is-stumm">{leer}</div> : null}
    </div>
  );
  return (
    <div className="chk-mo">
      {liste("Das freut", moral.freut, "nichts Besonderes")}
      {liste("Das ärgert", moral.aergert, "nichts Besonderes")}
    </div>
  );
}

export function MoralKopf({ moral }: { moral: Moral }) {
  return <span className="chk-moralwert">{moral.wert != null ? <BcMoralGesicht wert={moral.wert} mitZahl groesse={22} /> : "—"}</span>;
}
