"use client";

import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { FARBE, klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { ENTWICKLUNGS_ALTER_MAX } from "@/lib/foundation/entwicklungsplaetze-kader";
import {
  entzerreKreise,
  kreisRadius,
  landkartenAchsen,
  landkartenKenndaten,
  platziereNamen,
  type LandkartenSpieler,
} from "@/lib/foundation/kader-landkarte-modell";

import "./kader-landkarte.css";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { SpielerLink } from "@/components/foundation/broadcast";

/**
 * KADER-LANDKARTE (Chris, 20.12.): dritte Ansicht auf Team › Kader neben Karten und Liste. Alter gegen OVR Liga, Kreisgröße = Gehalt,
 * Rand in der Klassenfarbe (Farbkonzept: keine Stufenfarbe im Kreis, die Stufe steht in der Karte und der Liste). Reine Anzeige:
 * die Zahlen kommen unverändert von den Kader-Karten, nichts wird hier gerechnet. Hover mit den genauen Werten, Klick öffnet das Profil.
 * Fremde Teams: das Gehalt ist verdeckt (Scouting-Nebel), alle Kreise gleich groß mit Strichrand.
 */
export type LandkartenEintrag = LandkartenSpieler & {
  className: string | null;
  /** Letzte Vertragssaison (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  mw: number | null;
  verletzt: boolean;
  verletzungText?: string | null;
  /** Fremder Spieler im Spannen-Spiel: Stärke-Spanne; `ovr` ist dann nur ihre Mitte (Lage im Bild). */
  ovrText?: string | null;
};

const zahl = (v: number, stellen = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

type Mass = { breite: number; hoehe: number; schrift: number };

export default function KaderLandkarte({
  spieler,
  eigenesTeam,
  entwicklungsPlatz,
  feldName,
  onOpen,
}: {
  spieler: ReadonlyArray<LandkartenEintrag>;
  eigenesTeam: boolean;
  /** Entwicklungsplätze gelten (Stempel `entwicklungsplaetze`): dann ist das Feld bis 23 Jahre hinterlegt. */
  entwicklungsPlatz: boolean;
  feldName: string;
  onOpen: (id: string) => void;
}) {
  const plotRef = useRef<HTMLDivElement | null>(null);
  const [mass, setMass] = useState<Mass | null>(null);
  useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const messen = () => {
      const r = el.getBoundingClientRect();
      const schrift = parseFloat(getComputedStyle(el).fontSize) || 14;
      setMass((alt) => (alt && Math.abs(alt.breite - r.width) < 0.5 && Math.abs(alt.hoehe - r.height) < 0.5 && alt.schrift === schrift ? alt : { breite: r.width, hoehe: r.height, schrift }));
    };
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { gesetzt, ohneAlter, schnittOvr } = useMemo(() => landkartenKenndaten(spieler), [spieler]);
  const achsen = useMemo(() => landkartenAchsen(gesetzt), [gesetzt]);
  const gehaltMax = useMemo(() => Math.max(0, ...gesetzt.map((s) => s.gehalt ?? 0)), [gesetzt]);
  const eintragVon = useMemo(() => new Map(spieler.map((s) => [s.id, s] as const)), [spieler]);
  const verdeckt = spieler.some((s) => s.ovrText != null);

  const layout = useMemo(() => {
    if (!mass) return null;
    const { breite, hoehe, schrift } = mass;
    const xVon = (alter: number) => ((alter - achsen.alterMin) / (achsen.alterMax - achsen.alterMin)) * breite;
    const yVon = (ovr: number) => (1 - (ovr - achsen.ovrMin) / (achsen.ovrMax - achsen.ovrMin)) * hoehe;
    const rMin = schrift * 0.85;
    const rMax = schrift * 2.1;
    const wahr = gesetzt.map((s) => ({
      id: s.id,
      x: xVon(s.alter as number),
      y: yVon(s.ovr as number),
      r: eigenesTeam ? kreisRadius(s.gehalt, gehaltMax, rMin, rMax) : schrift * 1.25,
    }));
    const kreise = entzerreKreise(wahr, schrift * 1.4, { breite, hoehe });
    // Die Schnitt-Beschriftung sitzt links über der gestrichelten Linie (Maße wie `.kl-schnitt span`).
    const sperren = schnittOvr != null ? [{ x0: 0, y0: yVon(schnittOvr) - schrift * 1.35, x1: schrift * (verdeckt ? 6 : 8.5), y1: yVon(schnittOvr) }] : [];
    const namen = platziereNamen(kreise, (id) => (eintragVon.get(id)?.name.length ?? 6) * schrift * 0.62 + 6, schrift * 1.25, { breite, hoehe }, 4, sperren);
    return { xVon, yVon, kreise, namen };
  }, [mass, achsen, gesetzt, gehaltMax, eigenesTeam, eintragVon, schnittOvr, verdeckt]);

  if (spieler.length === 0) {
    return (
      <div className="kl-leer" data-testid="kader-landkarte">
        <b>Noch keine Spieler im Kader.</b>
      </div>
    );
  }

  const devBreite = layout ? Math.max(0, Math.min(mass!.breite, layout.xVon(ENTWICKLUNGS_ALTER_MAX + 0.5))) : 0;

  return (
    <div className="kl-karte" data-testid="kader-landkarte">
      <ul className="kl-legende" aria-label="Legende">
        <li>
          <i className="kl-leg-kreis" aria-hidden />
          {eigenesTeam ? "Kreisgröße und Zahl = Gehalt je Saison in C" : "Gehalt fremder Spieler ist verdeckt, alle Kreise gleich groß"}
        </li>
        {(["red", "green", "blue", "yellow"] as const).map((k) => (
          <li key={k} style={{ "--kl-farbe": FARBE[k].farbe } as CSSProperties}>
            <i className="kl-leg-ring" aria-hidden />
            {FARBE[k].achse}
          </li>
        ))}
        <li className="kl-leg-note">Rand = Klassenfarbe</li>
        <li>
          <i className="kl-leg-strich" aria-hidden />
          Kader-Schnitt
        </li>
      </ul>

      <div className="kl-raum">
        <div className="kl-yTitel">
          {verdeckt ? "Stärke (Mitte deiner Scouting-Spanne)" : `OVR in ${feldName} (100 = Bester der Liga)`}
        </div>
        <div className="kl-yMarken" aria-hidden>
          {layout
            ? achsen.ovrMarken.map((o) => (
                <span key={o} className="bc-t" style={{ top: layout.yVon(o) }}>
                  {o}
                </span>
              ))
            : null}
        </div>
        <div className="kl-plot" ref={plotRef} data-testid="kader-landkarte-plot">
          {layout ? (
            <>
              {entwicklungsPlatz && devBreite > 0 ? (
                <div className="kl-dev" style={{ width: devBreite }} data-testid="kader-landkarte-dev">
                  <span>Bis {ENTWICKLUNGS_ALTER_MAX} Jahre · Entwicklungsplatz möglich</span>
                </div>
              ) : null}
              {achsen.ovrMarken.map((o) => (
                <i key={`y${o}`} className="kl-linie" style={{ top: layout.yVon(o) }} aria-hidden />
              ))}
              {achsen.alterMarken.map((a) => (
                <i key={`x${a}`} className="kl-tick" style={{ left: layout.xVon(a) }} aria-hidden />
              ))}
              {schnittOvr != null ? (
                <div className="kl-schnitt" style={{ top: layout.yVon(schnittOvr) }} aria-hidden>
                  <span className="bc-t">{verdeckt ? "Kader-Mitte" : `Kader-Schnitt ${zahl(schnittOvr, 0)}`}</span>
                </div>
              ) : null}
              {layout.kreise.map((k) => {
                const s = eintragVon.get(k.id)!;
                const f = klassenKartenfarbe(s.className);
                const name = layout.namen.get(k.id) ?? null;
                return (
                  <div key={k.id} className="kl-eintrag">
                    <HoverKarte<HTMLButtonElement> inhalt={<LandkartenHover s={s} eigenesTeam={eigenesTeam} />} ausrichtung="mitte">
                      {(h) => (
                        <button
                          {...h}
                          type="button"
                          className={`kl-kreis${eigenesTeam ? "" : " is-nebel"}${s.verletzt ? " is-verletzt" : ""}`}
                          style={
                            {
                              left: k.x,
                              top: k.y,
                              width: k.r * 2,
                              height: k.r * 2,
                              "--kl-farbe": f?.farbe ?? "var(--bc-stumm)",
                              "--kl-grund": f?.grund ?? "rgba(122,134,156,.18)",
                            } as CSSProperties
                          }
                          onClick={() => onOpen(k.id)}
                          data-testid={`kader-landkarte-spieler-${k.id}`}
                          aria-label={`${s.name}, Alter ${s.alter}, ${s.ovrText != null ? `Stärke ${s.ovrText}` : `OVR ${s.ovr != null ? Math.round(s.ovr) : "–"}`}${eigenesTeam && s.gehalt != null ? `, Gehalt ${zahl(s.gehalt)} C` : ""}. Profil öffnen`}
                        >
                          {eigenesTeam && s.gehalt != null ? <span className="bc-t">{zahl(s.gehalt)}</span> : null}
                        </button>
                      )}
                    </HoverKarte>
                    {name ? (
                      <span className="kl-name" style={{ left: name.x, top: name.y, height: name.hoehe }}>
                        <SpielerLink id={s.id}>{s.name}</SpielerLink>
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </>
          ) : null}
        </div>
        <div className="kl-xMarken" aria-hidden>
          {layout
            ? achsen.alterMarken.map((a) => (
                <span key={a} className="bc-t" style={{ left: layout.xVon(a) }}>
                  {a} Jahre
                </span>
              ))
            : null}
        </div>
        <div className="kl-xTitel">Alter</div>
      </div>

      <p className="kl-fuss">
        <span>Maus auf einen Kreis zeigt die Zahlen, ein Klick öffnet das Profil. Überdeckte Kreise sind leicht auseinandergeschoben.</span>
        {ohneAlter > 0 ? <span className="kl-warn">{ohneAlter === 1 ? "1 Spieler" : `${ohneAlter} Spieler`} ohne bekanntes Alter oder OVR, nicht eingezeichnet.</span> : null}
      </p>
    </div>
  );
}

function LandkartenHover({ s, eigenesTeam }: { s: LandkartenEintrag; eigenesTeam: boolean }) {
  const f = klassenKartenfarbe(s.className);
  return (
    <>
      <div className="bc-hk__kopf">
        <b>{s.name}</b>
        <span style={f ? { color: f.farbe } : undefined}>{s.className ?? "–"}</span>
      </div>
      <div className="kl-hk">
        <span>Alter</span>
        <strong className="bc-t">{s.alter != null ? `${s.alter} Jahre` : "–"}</strong>
        <span>{s.ovrText != null ? "Stärke" : "OVR Liga"}</span>
        <strong className="bc-t">{s.ovrText ?? (s.ovr != null ? zahl(s.ovr, 0) : "–")}</strong>
        <span>Gehalt</span>
        <strong className="bc-t">{eigenesTeam && s.gehalt != null ? `${zahl(s.gehalt, 2)} C je Saison` : "verdeckt"}</strong>
        <span>Vertrag</span>
        <strong className="bc-t"><VertragsEnde saison={s.vertragBis} leer="–" /></strong>
        <span>Marktwert</span>
        <strong className="bc-t">{s.mw != null ? `${zahl(s.mw)} C` : "–"}</strong>
        {s.verletzt ? (
          <>
            <span>Zustand</span>
            <strong className="kl-hk-verl">{s.verletzungText ?? "verletzt, nicht einsetzbar"}</strong>
          </>
        ) : null}
      </div>
    </>
  );
}
