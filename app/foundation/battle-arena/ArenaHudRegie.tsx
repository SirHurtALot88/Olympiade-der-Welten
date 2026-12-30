"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from "react";

import "./arena-hud-regie.css";

import {
  regieAnsageZeile,
  regieEtikettWoerter,
  regieFensterAnteile,
  regieFensterKopf,
  regieKartenAnsicht,
  regieKopfzeile,
  type RegieKarte,
  type RegieStand,
} from "@/lib/foundation/battle-arena/arena-hud-regie";

/**
 * HUD: REGIE-FELD, KLEINES FENSTER UND KARTE (13.12., TDM-Benchmark P5, Mockup Szene 2). Reine Anzeige auf dem fertigen HUD „Spielerlebnis“; eingesetzt nur fuer TDM
 * hinter dem Stempel `arenaKern`. Die Regie rechnet die Engine (arena-engine/61-10, 82-04); hier wird ihre Lesesonde `window.__arena.regieStand()` gezeigt.
 *
 * - Regie-Feld (rechte Spalte unten): Einstellung, Ort, Wichtigkeit, der Satz zum Ereignis, seine Etiketten, die Ansage („in 1,0 s: Schnitt → …, weil …“).
 * - Kleines Fenster: nur der RAHMEN steht hier (durchsichtig); den Inhalt (Boden und Figuren um das zweitwichtigste Geschehen) malt die Engine in die Leinwand darunter.
 *   Dafuer meldet diese Komponente den Rahmen als Anteil der Leinwand (`regieFenster`).
 * - Karte: der Boden von oben in der Raute, alle Figuren, der Bildausschnitt; Klick auf eine Figur oder einen Punkt = freie Kamera (`regieFrei`).
 */
type Arena = {
  regieStand?: () => RegieStand | null;
  regieFrei?: (arg: unknown) => unknown;
  regieFenster?: (r: { x: number; y: number; b: number; h: number } | null) => unknown;
};
const arena = (): Arena | undefined => (typeof window === "undefined" ? undefined : ((window as unknown as { __arena?: Arena }).__arena));

function Karte({ karte, text, onKlick, stil }: { karte: RegieKarte; text: string; onKlick: (sx: number, sy: number) => void; stil?: CSSProperties }) {
  const a = useMemo(() => regieKartenAnsicht(karte), [karte]);
  const klick = (ev: MouseEvent<SVGSVGElement>) => {
    const svg = ev.currentTarget;
    const m = svg.getScreenCTM();
    if (!m) return;
    const p = svg.createSVGPoint();
    p.x = ev.clientX;
    p.y = ev.clientY;
    const q = p.matrixTransform(m.inverse());
    onKlick(q.x, q.y);
  };
  const ab = karte.ausschnitt;
  return (
    <div className="hud rg-karte glas" data-testid="arena-regie-karte" style={stil}>
      <div className="rg-kk">
        <b>Karte</b>
        <span>{text}</span>
      </div>
      <svg viewBox={a.viewBox.join(" ")} preserveAspectRatio="xMidYMid meet" onClick={klick} role="img" aria-label="Karte der Arena mit allen Figuren und dem Bildausschnitt der Kamera">
        <defs>
          <clipPath id="rg-karte-clip">
            <polygon points={a.umriss} />
          </clipPath>
        </defs>
        <polygon className="rg-boden" points={a.umriss} />
        <g clipPath="url(#rg-karte-clip)">
          <line className="rg-mitte" x1={(karte.umriss[0]![0] + karte.umriss[1]![0]) / 2} y1={(karte.umriss[0]![1] + karte.umriss[1]![1]) / 2} x2={(karte.umriss[2]![0] + karte.umriss[3]![0]) / 2} y2={(karte.umriss[2]![1] + karte.umriss[3]![1]) / 2} />
        </g>
        <rect className="rg-ausschnitt" x={ab.x0} y={ab.y0} width={Math.max(0, ab.x1 - ab.x0)} height={Math.max(0, ab.y1 - ab.y0)} />
        {karte.marke ? <circle className="rg-marke" cx={karte.marke[0]} cy={karte.marke[1]} r={0.55} /> : null}
        {karte.punkte.map((p) => (
          <circle key={p.i} className={`rg-pt s${p.seite === 1 ? 1 : 0} ${p.raus ? "raus" : ""} ${p.fokus ? "fokus" : ""}`} cx={p.sx} cy={p.sy} r={p.fokus ? 0.48 : 0.34} data-fig={p.i}>
            <title>{p.n}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

export default function ArenaHudRegie() {
  const [stand, setStand] = useState<RegieStand | null>(null);
  const letzte = useRef("");
  const rahmen = useRef<HTMLDivElement | null>(null);
  const letzterRahmen = useRef("");
  // Das kleine Fenster wird in die Leinwand gemalt, muss also ganz auf ihr liegen: die Spalte sitzt hoechstens so tief wie die Leinwand.
  const [unten, setUnten] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const a = arena();
      const s = a?.regieStand ? a.regieStand() : null;
      const sig = JSON.stringify(s);
      if (sig !== letzte.current) {
        letzte.current = sig;
        setStand(s);
      }
      // Rahmen des kleinen Fensters als Anteil der Leinwand an die Engine melden (nur bei Aenderung).
      const f = rahmen.current, cv = document.getElementById("cv");
      const anteile = f && cv ? regieFensterAnteile(f.getBoundingClientRect(), cv.getBoundingClientRect()) : null;
      if (cv) {
        const tief = Math.ceil(window.innerHeight - cv.getBoundingClientRect().bottom + 4);
        setUnten((alt) => (alt === tief ? alt : tief));
      }
      const rs = JSON.stringify(anteile);
      if (rs !== letzterRahmen.current) {
        letzterRahmen.current = rs;
        a?.regieFenster?.(anteile);
      }
    };
    tick();
    const uhr = window.setInterval(tick, 100);
    return () => {
      window.clearInterval(uhr);
      arena()?.regieFenster?.(null);
    };
  }, []);

  if (!stand) return null;
  const frei = stand.modus === "frei";
  const ansage = regieAnsageZeile(stand.ansage);
  const untenStil = (unten != null ? { "--rg-unten": `${Math.max(0, unten)}px` } : undefined) as CSSProperties | undefined;
  const woerter = regieEtikettWoerter(stand.etiketten);
  const f = stand.fenster;
  const fWoerter = f ? regieEtikettWoerter(f.etiketten) : [];
  const karte = (
    <Karte
      karte={stand.karte}
      text={stand.kartenText}
      onKlick={(sx, sy) => arena()?.regieFrei?.({ sx, sy })}
      stil={untenStil}
    />
  );
  // Duellsicht: ein Satz in der Mitte unten statt Regie-Feld und kleinem Fenster.
  if (stand.duellModus) {
    return (
      <>
        {/* Inhalt schreibt die Engine im selben Bild wie die Namensschilder (82-09, tdmDuellBand); hier steht nur der leere Rahmen. */}
        <div className="hud rg-duell glas" data-testid="arena-regie-duell" style={{ ...untenStil, visibility: "hidden" }}>
          <b className="wer" data-testid="arena-regie-angreifer" />
          <span className="pfeil" aria-hidden="true">→</span>
          <b className="ziel" data-testid="arena-regie-ziel" />
          <p data-testid="arena-regie-text" />
        </div>
        {karte}
      </>
    );
  }
  return (
    <>
      <div className="hud rg-spalte" data-testid="arena-regie" data-modus={stand.modus} data-naehe={stand.naehe} style={untenStil}>
        <div
          className={`rg-feld glas ${ansage ? "ansage" : ""} ${frei ? "frei" : ""}`}
          data-testid="arena-regie-feld"
          title={`${stand.ende?.knapp ? "Knappes Ende: kein Schnitt mehr vor der Entscheidung" : "Nächster Schnitt: sobald etwas Wichtiges kommt"} · Klick auf Figur oder Karte: Kamera folgt · Esc: Regie`}
        >
          <div className="rg-kopf">
            <span>{regieKopfzeile(stand)}</span>
            {frei ? (
              <button type="button" className="rg-zurueck" onClick={() => arena()?.regieFrei?.(null)} data-testid="arena-regie-zurueck">
                Regie <kbd>Esc</kbd>
              </button>
            ) : null}
          </div>
          <p className="rg-text" data-testid="arena-regie-text" title={woerter.length ? woerter.join(" · ") : undefined}>{stand.text}</p>
          {/* Runde 2 (18.12.): Dauer-Texte nur als Hover; sichtbar bleibt eine Ansage, wenn eine da ist (oder die freie Kamera) */}
          {ansage || frei ? (
            <p className={`rg-ansage ${ansage ? "da" : ""}`} data-testid="arena-regie-ansage">
              {ansage ?? `Regie: ${stand.regie.einstellung}${stand.regie.einstellung !== "Totale" ? ` · ${stand.regie.ortName}` : ""}`}
            </p>
          ) : null}
        </div>
        <div className="rg-fenster" data-testid="arena-regie-fenster" ref={rahmen}>
          <span className="rg-fk">{regieFensterKopf(f)}</span>
          <span className="rg-fu">
            {f ? (
              <>
                {f.text}
                {fWoerter.length ? <em> · {fWoerter.join(" · ")}</em> : null}
              </>
            ) : (
              "Kein zweites Geschehen: Überblick"
            )}
          </span>
        </div>
      </div>
      {karte}
    </>
  );
}
