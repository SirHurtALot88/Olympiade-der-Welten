"use client";

/**
 * DIE WELTKARTE (23.12.). Vorlage: die von Chris abgenommene Kartenskizze (`weltkarte-23-12`). Reine Leseseite:
 * Kartengrund als eigene Bilddatei (lädt erst beim Öffnen), Schrift und Orte als SVG darüber, rechts die Tafel.
 * Orte und Gebiete stehen in `data/welt/weltkarte.json`. Mehrspieler: die Welt ist für alle gleich, nur der hervorgehobene Klub
 * folgt dem aktiven Team.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { RasseIkon } from "@/app/foundation/RaceIcon";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { leseSeitenWert, meldeSeitenWert } from "@/lib/foundation/seiten-stand";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { holeKartenZiel } from "@/lib/welt/karten-sprung";
import { heimatVon } from "@/lib/welt/klub-heimat";
import {
  EINTRAEGE,
  EINTRAG_NACH_ID,
  GEBIETE,
  KARTE_BREITE,
  KARTE_HOEHE,
  KARTENGRUND,
  KARTEN_FILTER,
  ORTE,
  ORT_TYPEN,
  kartenTreffer,
  spielerNachName,
  voelkerZahlen,
  type KartenEintrag,
  type KartenFilterId,
  type OrtTyp,
} from "@/lib/welt/weltkarte";

import { WeltkarteKlubs, type KartenKlub } from "./WeltkarteKlubs";
import { ORT_ZEICHEN, zeichenRadius } from "./WeltkarteZeichen";
import "./weltkarte.css";

export type WeltkarteSeiteProps = {
  spieler: ReadonlyArray<{ id: string; name: string; race?: string | null }>;
  onOpenPlayer: (playerId: string) => void;
  /** Spielstand: Klubs und ihre Liga. */
  spielstand: GameState;
  meinTeamId: string | null;
  onOpenTeam: (teamId: string) => void;
};

/** Ausschnitt: Vergrößerung gegenüber „ganze Welt“ und der Kartenpunkt in der Mitte. */
type Blick = { zoom: number; x: number; y: number };
const GANZE_WELT: Blick = { zoom: 1, x: KARTE_BREITE / 2, y: KARTE_HOEHE / 2 };
const MAX_ZOOM = 4.5;
/** Ab dieser Vergrößerung stehen auch die kleinen Orte mit Namen auf der Karte. */
const NAH_AB = 1.3;
/** Die Hauptinsel, für den Knopf „Nur Lunira“: Mitte und Ausschnitt in Karteneinheiten. */
const LUNIRA = { x: 1250, y: 790, breite: 1260, hoehe: 1130 };
const BLICK_SCHLUESSEL = "weltkarte:blick";

export default function WeltkarteSeite({ spieler, onOpenPlayer, spielstand, meinTeamId, onOpenTeam }: WeltkarteSeiteProps) {
  const [wahl, setWahl] = useSeitenStand<string | null>("weltkarte:wahl", null);
  const [filter, setFilter] = useSeitenStand<KartenFilterId>("weltkarte:filter", "alle");
  const [volk, setVolk] = useSeitenStand<string | null>("weltkarte:volk", null);
  const [geladen, setGeladen] = useState(false);
  const [klubsAn, setKlubsAn] = useSeitenStand<boolean>("weltkarte:klubs", true);
  /** Maßstab der Zeichen (`--k`) und ob nah herangezoomt ist: danach richtet sich die Lage der Wappen. */
  const [mass, setMass] = useState({ k: 1, nah: false });

  const klubs = useMemo<KartenKlub[]>(
    () =>
      spielstand.teams
        .filter((t) => heimatVon(t.teamId))
        .map((t) => {
          const logo = getTeamLogoModel(t, { variant: "thumb" });
          return { teamId: t.teamId, name: t.name, logo: logo.src ?? null, initialen: logo.initials, liga: ligaDerSaisonVon(spielstand, t.teamId), eigen: t.teamId === meinTeamId };
        }),
    [spielstand, meinTeamId],
  );

  const voelker = useMemo(() => voelkerZahlen(spieler), [spieler]);
  const namen = useMemo(() => spielerNachName(spieler), [spieler]);
  const treffer = useMemo(() => kartenTreffer(filter, volk), [filter, volk]);

  const karte = useKartenBlick((neu) => setMass((alt) => (alt.k === neu.k && alt.nah === neu.nah ? alt : neu)));

  // Sprung aus dem Teamprofil: Ort auswählen, Wappen einblenden und hinfahren.
  useEffect(() => {
    const id = holeKartenZiel();
    const ziel = id ? EINTRAG_NACH_ID.get(id) : null;
    if (!ziel) return;
    setWahl(ziel.id);
    setFilter("alle");
    setVolk(null);
    setKlubsAn(true);
    karte.hin(ziel.x, ziel.y);
    // Einmal beim Öffnen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const waehle = (id: string | null) => {
    setWahl(id);
    const eintrag = id ? EINTRAG_NACH_ID.get(id) : null;
    if (eintrag) karte.insBild(eintrag.x, eintrag.y);
  };
  const waehleVolk = (name: string) => {
    setVolk((alt) => (alt === name ? null : name));
    setWahl(null);
  };
  const waehleFilter = (id: KartenFilterId) => {
    setFilter(id);
    setVolk(null);
    setWahl(null);
  };

  // Esc hebt zuerst Auswahl und Filter auf. Erst wenn nichts mehr hervorgehoben ist, geht Esc wie überall in der App zurück;
  // deshalb in der Einfangphase, vor der Zurück-Taste der Schale. Offene Fenster (Suche, Hilfe) behalten ihr Esc.
  const hervorgehoben = Boolean(wahl || volk || filter !== "alle");
  useEffect(() => {
    if (!hervorgehoben) return;
    const zurueck = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector('[role="dialog"]:not([hidden]),[aria-modal="true"]:not([hidden])')) return;
      e.preventDefault();
      e.stopPropagation();
      setWahl(null);
      setVolk(null);
      setFilter("alle");
    };
    window.addEventListener("keydown", zurueck, true);
    return () => window.removeEventListener("keydown", zurueck, true);
  }, [hervorgehoben, setWahl, setVolk, setFilter]);

  const eintrag = wahl ? (EINTRAG_NACH_ID.get(wahl) ?? null) : null;
  const klasse = (e: KartenEintrag) => `${wahl === e.id ? " sel" : ""}${treffer?.has(e.id) ? " treffer" : ""}`;
  const beiTaste = (id: string) => (e: { key: string; preventDefault: () => void; stopPropagation: () => void }) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopPropagation();
    waehle(id);
  };

  return (
    <section className="bc wkarte" data-testid="weltkarte">
      <div className="wkarte-kopf">
        <div className="wkarte-zeile">
          <h2 className="wkarte-titel">Die Welt der Olympiade</h2>
          <span className="wkarte-ul">Zeigen</span>
          {KARTEN_FILTER.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`wkarte-chip${!volk && filter === f.id ? " an" : ""}`}
              aria-pressed={!volk && filter === f.id}
              onClick={() => waehleFilter(f.id)}
            >
              {f.label}
              <i>{EINTRAEGE.filter(f.passt).length}</i>
            </button>
          ))}
          <span className="wkarte-ul wkarte-trenner">Auf der Karte</span>
          <button type="button" className={`wkarte-chip${klubsAn ? " an" : ""}`} aria-pressed={klubsAn} onClick={() => setKlubsAn((an) => !an)} data-testid="weltkarte-klubs-schalter">
            Klubwappen
            <i>{klubs.length}</i>
          </button>
        </div>
        <div className="wkarte-zeile wkarte-voelker">
          <span className="wkarte-ul">Wo ist zu Hause</span>
          {voelker.map((v) => (
            <button key={v.volk} type="button" className={`wkarte-chip klein${volk === v.volk ? " an" : ""}`} aria-pressed={volk === v.volk} onClick={() => waehleVolk(v.volk)}>
              <RasseIkon race={v.volk} />
              {v.volk}
              <i>{v.zahl}</i>
            </button>
          ))}
        </div>
      </div>

      <div
        className="wkarte-karte"
        ref={karte.rahmen}
        onPointerDown={karte.beiDruck}
        onClick={(e) => {
          if (karte.gezogen() || (e.target as Element).closest(".wkarte-knoepfe")) return;
          const ziel = (e.target as Element).closest("[data-id]");
          waehle(ziel?.getAttribute("data-id") ?? null);
        }}
      >
        <div className="wkarte-welt" ref={karte.welt}>
          <Kartengrund onGeladen={() => setGeladen(true)} />
          <svg className={`wkarte-ov${treffer ? " gefiltert" : ""}`} viewBox={`0 0 ${KARTE_BREITE} ${KARTE_HOEHE}`} role="group" aria-label="Weltkarte">
            {GEBIETE.map((g) => (
              <text
                key={g.id}
                data-id={g.id}
                className={`wkarte-geb${g.wasser ? " wasser" : ""}${g.schrift < 28 ? " klein" : ""}${g.stil ? ` ${g.stil}` : ""}${klasse(g)}`}
                transform={`translate(${g.x},${g.y}) rotate(${g.drehung})`}
                fontSize={g.schrift < 28 ? g.schrift * 0.85 : g.schrift}
                tabIndex={0}
                role="button"
                onKeyDown={beiTaste(g.id)}
              >
                {g.name.toUpperCase()}
              </text>
            ))}
            {ORTE.map((o) => {
              const r = zeichenRadius(o.typ);
              return (
                <g
                  key={o.id}
                  data-id={o.id}
                  className={`wkarte-ort ${o.typ} g${o.rang}${klasse(o)}`}
                  transform={`translate(${o.x},${o.y})`}
                  tabIndex={0}
                  role="button"
                  aria-label={o.name}
                  onKeyDown={beiTaste(o.id)}
                >
                  <g className="wkarte-k">
                    <circle className="wkarte-ring" r={r + 6} />
                    {o.bild ? (
                      <image href={o.bild} x={-r - 4} y={-r - 4} width={2 * r + 8} height={2 * r + 8} />
                    ) : (
                      <>
                        <circle className="wkarte-sch" r={r} />
                        {ORT_ZEICHEN[o.typ]}
                      </>
                    )}
                    <text className="wkarte-lb" x={o.schildX ?? 18} y={o.schildY ?? 7} textAnchor={o.anker ?? "start"}>
                      {o.name}
                    </text>
                  </g>
                </g>
              );
            })}
            {klubsAn ? <WeltkarteKlubs klubs={klubs} k={mass.k} nah={mass.nah} treffer={treffer} wahl={wahl} waehle={waehle} /> : null}
            <text className="wkarte-deko" x="2190" y="1471" fontSize="23">
              Die Welt der Olympiade
            </text>
            <text className="wkarte-deko k" x="2190" y="1512" fontSize="17">
              ETWA ZEHN TAGESRITTE
            </text>
            <text className="wkarte-deko" x="140" y="1120" fontSize="26">
              N
            </text>
          </svg>
        </div>
        {geladen ? null : <div className="wkarte-laedt">Die Karte wird geladen …</div>}
        <div className="wkarte-knoepfe" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" title="Näher" aria-label="Näher" onClick={() => karte.zoomen(1.4)}>
            +
          </button>
          <button type="button" title="Weiter weg" aria-label="Weiter weg" onClick={() => karte.zoomen(1 / 1.4)}>
            −
          </button>
          <button type="button" className="t" onClick={karte.ganzeWelt}>
            Ganze Welt
          </button>
          <button type="button" className="t" onClick={karte.nurLunira}>
            Nur Lunira
          </button>
        </div>
      </div>

      <Tafel
        key={wahl ?? volk ?? "uebersicht"}
        eintrag={eintrag}
        volk={volk}
        volkZahl={voelker.find((v) => v.volk === volk)?.zahl ?? 0}
        namen={namen}
        waehle={waehle}
        waehleVolk={waehleVolk}
        onOpenPlayer={onOpenPlayer}
        klubs={klubs}
        klubsAn={klubsAn}
        onOpenTeam={onOpenTeam}
      />
    </section>
  );
}

/**
 * Verschieben und Vergrößern. Der Blick liegt in einem Ref und wird direkt ans Element geschrieben, damit beim Ziehen
 * nicht die ganze Seite neu gerendert wird; „Zurück“ aus einem Spielerprofil findet ihn wieder.
 */
function useKartenBlick(onMass: (mass: { k: number; nah: boolean }) => void) {
  const rahmen = useRef<HTMLDivElement>(null);
  const welt = useRef<HTMLDivElement>(null);
  const blick = useRef<Blick>(leseSeitenWert<Blick>(BLICK_SCHLUESSEL) ?? GANZE_WELT);
  const zug = useRef<{ x: number; y: number; blickX: number; blickY: number } | null>(null);
  const bewegt = useRef(false);

  /** Maßstab „ganze Welt passt in den Rahmen“. */
  const grundMass = () => {
    const el = rahmen.current;
    return el ? Math.min(el.clientWidth / KARTE_BREITE, el.clientHeight / KARTE_HOEHE) : 0;
  };

  const setze = (neu: Blick) => {
    const el = rahmen.current;
    const flaeche = welt.current;
    const grund = grundMass();
    if (!el || !flaeche || !grund) return;
    const zoom = Math.max(1, Math.min(MAX_ZOOM, neu.zoom));
    const s = grund * zoom;
    // Die Mitte so begrenzen, dass kein Rand neben der Karte sichtbar wird, solange sie größer als der Rahmen ist.
    const halt = (mitte: number, sicht: number, ganz: number) => (sicht >= ganz ? ganz / 2 : Math.max(sicht / 2, Math.min(ganz - sicht / 2, mitte)));
    const x = halt(neu.x, el.clientWidth / s, KARTE_BREITE);
    const y = halt(neu.y, el.clientHeight / s, KARTE_HOEHE);
    blick.current = { zoom, x, y };
    flaeche.style.transform = `translate(${el.clientWidth / 2 - x * s}px,${el.clientHeight / 2 - y * s}px) scale(${s})`;
    // Ortszeichen und Schilder wachsen langsamer als die Karte.
    const k = Math.max(0.5, Math.min(1.6, Math.pow(s, -0.62) * 0.98));
    flaeche.style.setProperty("--k", k.toFixed(3));
    el.toggleAttribute("data-nah", zoom >= NAH_AB);
    // In Stufen, damit die Wappen nicht bei jedem Pixel neu gelegt werden.
    onMass({ k: Math.round(k * 20) / 20, nah: zoom >= NAH_AB });
  };

  /** Vergrößern um den Faktor `f`; der Kartenpunkt unter (mx, my) bleibt stehen. */
  const zoomen = (f: number, mx?: number, my?: number) => {
    const el = rahmen.current;
    const grund = grundMass();
    if (!el || !grund) return;
    const alt = blick.current;
    const zoom = Math.max(1, Math.min(MAX_ZOOM, alt.zoom * f));
    const dx = (mx ?? el.clientWidth / 2) - el.clientWidth / 2;
    const dy = (my ?? el.clientHeight / 2) - el.clientHeight / 2;
    const anteil = 1 / (grund * alt.zoom) - 1 / (grund * zoom);
    setze({ zoom, x: alt.x + dx * anteil, y: alt.y + dy * anteil });
  };

  /** Liegt der Punkt am Rand oder außerhalb, rückt er in die Mitte. */
  const insBild = (x: number, y: number) => {
    const el = rahmen.current;
    const grund = grundMass();
    if (!el || !grund) return;
    const b = blick.current;
    const s = grund * b.zoom;
    const px = el.clientWidth / 2 + (x - b.x) * s;
    const py = el.clientHeight / 2 + (y - b.y) * s;
    if (px < 60 || py < 60 || px > el.clientWidth - 60 || py > el.clientHeight - 60) setze({ zoom: b.zoom, x, y });
  };

  useEffect(() => {
    const el = rahmen.current;
    if (!el) return;
    const neu = () => setze(blick.current);
    neu();
    const beobachter = new ResizeObserver(neu);
    beobachter.observe(el);
    // Von Hand angehängt: React hängt `wheel` nur passiv an, dann ließe sich das Scrollen der Seite nicht verhindern.
    const rad = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomen(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", rad, { passive: false });
    const ziehen = (e: PointerEvent) => {
      const z = zug.current;
      const grund = grundMass();
      if (!z || !grund) return;
      const dx = e.clientX - z.x;
      const dy = e.clientY - z.y;
      if (Math.abs(dx) + Math.abs(dy) > 5) {
        bewegt.current = true;
        el.setAttribute("data-zieht", "");
      }
      if (!bewegt.current) return;
      const s = grund * blick.current.zoom;
      setze({ zoom: blick.current.zoom, x: z.blickX - dx / s, y: z.blickY - dy / s });
    };
    const los = () => {
      zug.current = null;
      el.removeAttribute("data-zieht");
    };
    window.addEventListener("pointermove", ziehen);
    window.addEventListener("pointerup", los);
    window.addEventListener("pointercancel", los);
    const abmelden = meldeSeitenWert(() => [BLICK_SCHLUESSEL, blick.current]);
    return () => {
      beobachter.disconnect();
      el.removeEventListener("wheel", rad);
      window.removeEventListener("pointermove", ziehen);
      window.removeEventListener("pointerup", los);
      window.removeEventListener("pointercancel", los);
      abmelden();
    };
    // Die Funktionen lesen nur Refs; einmal anhängen reicht.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    rahmen,
    welt,
    zoomen,
    insBild,
    hin: (x: number, y: number) => setze({ zoom: 2.2, x, y }),
    gezogen: () => bewegt.current,
    ganzeWelt: () => setze(GANZE_WELT),
    nurLunira: () => {
      const el = rahmen.current;
      const grund = grundMass();
      if (!el || !grund) return;
      setze({ zoom: Math.min(el.clientWidth / LUNIRA.breite, el.clientHeight / LUNIRA.hoehe) / grund, x: LUNIRA.x, y: LUNIRA.y });
    },
    beiDruck: (e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      bewegt.current = false;
      zug.current = { x: e.clientX, y: e.clientY, blickX: blick.current.x, blickY: blick.current.y };
    },
  };
}

/** Das Kartenbild selbst. Eigener Baustein, damit der Bild-Wächter es nicht für ein Klubbild hält. */
function Kartengrund({ onGeladen }: { onGeladen: () => void }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={KARTENGRUND} alt="" draggable={false} onLoad={onGeladen} />;
}

function ZeichenBild({ typ }: { typ: OrtTyp }) {
  return (
    <svg width="1.7em" height="1.7em" viewBox="-17 -17 34 34" className={`wkarte-ort ${typ}`} aria-hidden="true">
      <circle className="wkarte-sch" r={zeichenRadius(typ)} />
      {ORT_ZEICHEN[typ]}
    </svg>
  );
}

function Tafel({
  eintrag,
  volk,
  volkZahl,
  namen,
  waehle,
  waehleVolk,
  onOpenPlayer,
  klubs,
  klubsAn,
  onOpenTeam,
}: {
  klubs: readonly KartenKlub[];
  klubsAn: boolean;
  onOpenTeam: (teamId: string) => void;
  eintrag: KartenEintrag | null;
  volk: string | null;
  volkZahl: number;
  namen: Map<string, string>;
  waehle: (id: string | null) => void;
  waehleVolk: (name: string) => void;
  onOpenPlayer: (playerId: string) => void;
}) {
  const ortKnopf = (e: KartenEintrag) => (
    <button key={e.id} type="button" className="wkarte-chip klein" onClick={() => waehle(e.id)}>
      {e.name}
    </button>
  );

  const klubKnopf = (klub: KartenKlub) => (
    <button key={klub.teamId} type="button" className={`wkarte-klubknopf ${klub.liga ?? "ohne-liga"}${klub.eigen ? " eigen" : ""}`} title={`Teamprofil von ${klub.name} öffnen`} onClick={() => onOpenTeam(klub.teamId)}>
      <OptimizedMediaImage src={klub.logo} alt="" className="wkarte-klubbild" width={40} height={40} fallbackLabel={klub.initialen} fallback={<i>{klub.initialen}</i>} />
      <span>{klub.name}</span>
    </button>
  );

  if (eintrag) {
    const klubsHier = klubs.filter((k) => heimatVon(k.teamId)?.id === eintrag.id);
    const gebietVon = eintrag.art === "ort" ? GEBIETE.find((g) => g.name === eintrag.gebiet) : null;
    const orteHier = eintrag.art === "gebiet" ? ORTE.filter((o) => o.gebiet === eintrag.name) : [];
    return (
      <aside className="wkarte-tafel">
        <button type="button" className="wkarte-zurueck" onClick={() => waehle(null)}>
          ← Übersicht
        </button>
        <h2>{eintrag.name}</h2>
        <div className="wkarte-art">
          {eintrag.art === "ort" ? [ORT_TYPEN[eintrag.typ], gebietVon?.name].filter(Boolean).join(" · ") : eintrag.wasser ? "Meer" : eintrag.ausland ? "Land im Ausland" : "Gebiet"}
        </div>
        <p className="wkarte-satz">{eintrag.satz}</p>
        {klubsHier.length ? (
          <>
            <h3>Klubs von hier</h3>
            <div className="wkarte-liste">{klubsHier.map(klubKnopf)}</div>
          </>
        ) : null}
        <h3>Wer hier zu Hause ist</h3>
        {eintrag.volk.length ? (
          <div className="wkarte-liste">
            {eintrag.volk.map((v) => (
              <button key={v} type="button" className="wkarte-chip klein" onClick={() => waehleVolk(v)}>
                <RasseIkon race={v} />
                {v}
              </button>
            ))}
          </div>
        ) : (
          <div className="wkarte-klein">Gemischt. Die Länder jenseits der Meere haben ihre eigenen Ligen.</div>
        )}
        {eintrag.namen.length ? (
          <>
            <h3>Bekannte Namen von hier</h3>
            <div className="wkarte-liste">
              {eintrag.namen.map((n) => {
                const id = namen.get(n.toLowerCase());
                return id ? (
                  <button key={n} type="button" className="wkarte-name link" title={`Profil von ${n} öffnen`} onClick={() => onOpenPlayer(id)}>
                    {n}
                  </button>
                ) : (
                  <span key={n} className="wkarte-name">
                    {n}
                  </span>
                );
              })}
            </div>
          </>
        ) : null}
        {eintrag.art === "ort" && eintrag.sitz?.length ? (
          <>
            <h3>Gilden, Orden und Clans mit Sitz hier</h3>
            <div className="wkarte-liste">
              {eintrag.sitz.map((n) => (
                <span key={n} className="wkarte-name">
                  {n}
                </span>
              ))}
            </div>
          </>
        ) : null}
        {orteHier.length ? (
          <>
            <h3>Orte in diesem Gebiet</h3>
            <div className="wkarte-liste">{orteHier.map(ortKnopf)}</div>
          </>
        ) : null}
        {gebietVon ? (
          <>
            <h3>Liegt in</h3>
            <div className="wkarte-liste">{ortKnopf(gebietVon)}</div>
          </>
        ) : null}
      </aside>
    );
  }

  if (volk) {
    const hier = EINTRAEGE.filter((e) => e.volk.includes(volk));
    const gebiete = hier.filter((e) => e.art === "gebiet");
    const orte = hier.filter((e) => e.art === "ort");
    return (
      <aside className="wkarte-tafel">
        <button type="button" className="wkarte-zurueck" onClick={() => waehleVolk(volk)}>
          ← Übersicht
        </button>
        <h2>{volk}</h2>
        <div className="wkarte-art">{volkZahl} Spieler dieses Volks gibt es im Spiel. Hier können sie herkommen:</div>
        <h3>Gebiete</h3>
        <div className="wkarte-liste">{gebiete.length ? gebiete.map(ortKnopf) : "–"}</div>
        <h3>Orte</h3>
        <div className="wkarte-liste">{orte.length ? orte.map(ortKnopf) : "–"}</div>
      </aside>
    );
  }

  const sitze = new Set(ORTE.flatMap((o) => o.sitz ?? [])).size;
  return (
    <aside className="wkarte-tafel">
      <h2>Die Welt der Olympiade</h2>
      <div className="wkarte-art">
        Eine Hauptinsel, vier Länder jenseits der Meere. Klick auf Ort oder Gebietsnamen. Mausrad zoomt, Ziehen verschiebt die Karte.
      </div>
      <div className="wkarte-zahlen">
        <div>
          <b>{GEBIETE.length}</b>Gebiete und Meere
        </div>
        <div>
          <b>{ORTE.length}</b>Orte
        </div>
        <div>
          <b>{sitze}</b>Sitze von Gilden, Orden, Clans
        </div>
      </div>
      {klubsAn && klubs.length ? (
        <>
          <h3>Klubs</h3>
          <div className="wkarte-klein">Jedes Wappen steht an seinem Heimatort, der Name erscheint beim Zeigen.</div>
          <div className="wkarte-raender">
            {klubs.some((k) => k.liga === "liga1") ? <span className="liga1">Liga 1</span> : null}
            {klubs.some((k) => k.liga === "liga2") ? <span className="liga2">Liga 2</span> : null}
            {klubs.some((k) => k.eigen) ? <span className="eigen">Dein Klub</span> : null}
          </div>
          {klubs
            .filter((k) => k.eigen)
            .map((k) => {
              const heimat = heimatVon(k.teamId)!;
              return (
                <div key={k.teamId} className="wkarte-liste">
                  {klubKnopf(k)}
                  {ortKnopf(heimat)}
                </div>
              );
            })}
        </>
      ) : null}
      <h3>Zeichen</h3>
      <div className="wkarte-legende">
        {(Object.keys(ORT_TYPEN) as OrtTyp[])
          .filter((t) => t !== "insel")
          .map((t) => (
            <div key={t}>
              <ZeichenBild typ={t} />
              <span>{ORT_TYPEN[t]}</span>
            </div>
          ))}
      </div>
      <h3>Königshöfe</h3>
      <div className="wkarte-liste">{ORTE.filter((o) => o.typ === "hof").map(ortKnopf)}</div>
    </aside>
  );
}
