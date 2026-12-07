"use client";

/**
 * TUTORIAL: DAS OVERLAY EINES SCHRITTS (Abdunkeln, Rahmen Pflicht/Kann/Info, Sprechblase, Schrittleiste, Tasten).
 * Vorlage `public/mockups/tutorial-07-12.html`, Konzept `docs/design/tutorial-konzept-07-12.md`.
 *
 * Das Loch im Dunkel ist ein Element mit grossem Schatten, vier unsichtbare Sperrflaechen halten Klicks ausserhalb des Ziels ab. Das Ziel
 * selbst bleibt anklickbar: der Klick landet ganz normal auf der Seite, die Tour hoert nur zu. Die Leertaste schluckt das Overlay, solange
 * eine Blase offen ist, sonst zoege der gelbe WEITER-Knopf die Seite unter der Tour weg. Fehlt das Ziel (zugeklappt, anderer Reiter), wartet
 * der Schritt kurz und wird dann ausgelassen: die Tour bleibt nie auf einem leeren Rahmen stehen.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ankerSelektor } from "@/lib/tutorial/tutorial-logik";
import type { TutorialSchritt } from "@/lib/tutorial/touren";

import "./tutorial.css";

const ART_TEXT = { pflicht: "Musst du", kann: "Kannst du", info: "Gut zu wissen" } as const;
const WARTE_AUF_ZIEL_MS = 2600;
const POLL_MS = 120;
const POLSTER = 6;
const RAND = 12;

type Rechteck = { links: number; oben: number; breite: number; hoehe: number };

function lies(el: Element): Rechteck {
  const r = el.getBoundingClientRect();
  return { links: r.left, oben: r.top, breite: r.width, hoehe: r.height };
}

function gleich(a: Rechteck | null, b: Rechteck | null): boolean {
  if (!a || !b) return a === b;
  return Math.abs(a.links - b.links) < 0.5 && Math.abs(a.oben - b.oben) < 0.5 && Math.abs(a.breite - b.breite) < 0.5 && Math.abs(a.hoehe - b.hoehe) < 0.5;
}

/** Die Arena laeuft im Vollbild: keine Blase, damit nichts das Spiel verdeckt (Empfehlung 4). */
function arenaLaeuft(): boolean {
  return typeof document !== "undefined" && Boolean(document.querySelector('.oly-arena-buehne[data-voll="1"]'));
}

function sichtbar(el: Element | null): el is HTMLElement {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const stil = window.getComputedStyle(el);
  return stil.visibility !== "hidden" && stil.display !== "none";
}

type Platz = { links: number; oben: number; seite: "rechts" | "links" | "unten" | "oben" | "mitte"; pfeil: number };

function berechnePlatz(ziel: Rechteck, blase: { breite: number; hoehe: number }, wunsch: TutorialSchritt["lage"], vb: number, vh: number): Platz {
  const loch = { l: ziel.links - POLSTER, o: ziel.oben - POLSTER, r: ziel.links + ziel.breite + POLSTER, u: ziel.oben + ziel.hoehe + POLSTER };
  const luft = 18;
  const reihenfolge = [wunsch ?? "unten", "rechts", "links", "unten", "oben"].filter((s, i, a) => a.indexOf(s) === i) as Array<"rechts" | "links" | "unten" | "oben">;
  const klemmeX = (x: number) => Math.max(RAND, Math.min(vb - blase.breite - RAND, x));
  const klemmeY = (y: number) => Math.max(RAND, Math.min(vh - blase.hoehe - RAND, y));
  const mx = ziel.links + ziel.breite / 2;
  const my = ziel.oben + ziel.hoehe / 2;
  for (const seite of reihenfolge) {
    let links = 0;
    let oben = 0;
    if (seite === "rechts") {
      links = loch.r + luft;
      oben = klemmeY(my - blase.hoehe / 2);
    } else if (seite === "links") {
      links = loch.l - luft - blase.breite;
      oben = klemmeY(my - blase.hoehe / 2);
    } else if (seite === "unten") {
      oben = loch.u + luft;
      links = klemmeX(mx - blase.breite / 2);
    } else {
      oben = loch.o - luft - blase.hoehe;
      links = klemmeX(mx - blase.breite / 2);
    }
    const passt = links >= RAND - 0.5 && oben >= RAND - 0.5 && links + blase.breite <= vb - RAND + 0.5 && oben + blase.hoehe <= vh - RAND + 0.5;
    const ueberlappt = links < loch.r && links + blase.breite > loch.l && oben < loch.u && oben + blase.hoehe > loch.o;
    if (passt && !ueberlappt) {
      const pfeil = seite === "rechts" || seite === "links" ? Math.max(18, Math.min(blase.hoehe - 30, my - oben - 9)) : Math.max(18, Math.min(blase.breite - 30, mx - links - 9));
      return { links, oben, seite, pfeil };
    }
  }
  // Nichts passt ohne Ueberlappung (sehr grosses Ziel): unten mittig, ohne Pfeil.
  return { links: klemmeX((vb - blase.breite) / 2), oben: klemmeY(vh - blase.hoehe - RAND * 2), seite: "mitte", pfeil: 0 };
}

export type TutorialLaufProps = {
  schritt: TutorialSchritt;
  kapitelText: string;
  nr: number;
  gesamt: number;
  punkte: number;
  punktAktuell: number;
  kannZurueck: boolean;
  /** Der letzte Schritt der Seite bzw. Tour: „Weiter“ heisst dann „Fertig“. */
  letzter: boolean;
  onWeiter: () => void;
  onZurueck: () => void;
  onSpaeter: () => void;
  onUeberspringen: (nie: boolean) => void;
  onPause: () => void;
  /** Das Ziel fehlt dauerhaft: Schritt auslassen. */
  onZielFehlt: () => void;
  /** Der Spieler hat ins goldene Feld geklickt. */
  onZielKlick: () => void;
};

export default function TutorialLauf(props: TutorialLaufProps) {
  const { schritt } = props;
  const [ziel, setZiel] = useState<Rechteck | null>(null);
  const [arena, setArena] = useState(false);
  const [nie, setNie] = useState(false);
  const [platz, setPlatz] = useState<Platz | null>(null);
  const blaseRef = useRef<HTMLDivElement | null>(null);
  const fehltSeit = useRef<number | null>(null);
  const vorherGeklickt = useRef(false);
  const aktuell = useRef(props);
  aktuell.current = props;

  // Zielsuche: alle 120 ms. Ziel da und sichtbar -> Rechteck; Ziel fehlt -> kurz warten (ggf. Reiter oeffnen), dann auslassen.
  useEffect(() => {
    fehltSeit.current = null;
    vorherGeklickt.current = false;
    setZiel(null);
    setPlatz(null);
    setNie(false);
    let gescrollt = false;
    const tick = () => {
      if (arenaLaeuft()) {
        setArena(true);
        return;
      }
      setArena(false);
      const el = document.querySelector(ankerSelektor(schritt.anker));
      if (sichtbar(el)) {
        fehltSeit.current = null;
        if (!gescrollt) {
          gescrollt = true;
          const r = el.getBoundingClientRect();
          if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) {
            el.scrollIntoView({ block: "center", inline: "nearest" });
          }
        }
        const neu = lies(el);
        setZiel((alt) => (gleich(alt, neu) ? alt : neu));
        return;
      }
      setZiel(null);
      const jetzt = Date.now();
      if (fehltSeit.current == null) fehltSeit.current = jetzt;
      if (schritt.oeffneVorher && !vorherGeklickt.current && jetzt - fehltSeit.current > 200) {
        const opener = document.querySelector(ankerSelektor(schritt.oeffneVorher));
        if (opener instanceof HTMLElement) {
          vorherGeklickt.current = true;
          opener.click();
        }
      }
      if (jetzt - fehltSeit.current > WARTE_AUF_ZIEL_MS) aktuell.current.onZielFehlt();
    };
    tick();
    const timer = window.setInterval(tick, POLL_MS);
    return () => window.clearInterval(timer);
  }, [schritt.id, schritt.anker, schritt.oeffneVorher]);

  // Klick ins goldene Feld (Pflicht): die Tour hoert nur zu. Kurze Pause, damit die Seite ihre Aktion zuerst ausfuehrt.
  useEffect(() => {
    if (schritt.art !== "pflicht") return undefined;
    let timer: number | null = null;
    const onKlick = (event: MouseEvent) => {
      const el = document.querySelector(ankerSelektor(schritt.anker));
      if (el && event.target instanceof Node && el.contains(event.target)) {
        if (timer != null) window.clearTimeout(timer);
        timer = window.setTimeout(() => aktuell.current.onZielKlick(), 650);
      }
    };
    document.addEventListener("click", onKlick, true);
    return () => {
      document.removeEventListener("click", onKlick, true);
      if (timer != null) window.clearTimeout(timer);
    };
  }, [schritt.id, schritt.anker, schritt.art]);

  // Tasten. Capture auf window, damit die Leertaste des Spiels (Taktgeber) und die Escape-/Backspace-Navigation nicht durchkommen.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const p = aktuell.current;
      const ziel_ = event.target as HTMLElement | null;
      const imOverlay = Boolean(ziel_?.closest?.("[data-tutorial-overlay]"));
      const tippt = Boolean(ziel_ && (ziel_.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ziel_.tagName)) && !imOverlay);
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === "Space") {
        if (imOverlay || tippt) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (tippt) return;
      const pflicht = p.schritt.art === "pflicht";
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        p.onUeberspringen(false);
      } else if (event.key === "ArrowRight" || (event.key === "Enter" && !imOverlay && !pflicht)) {
        if (pflicht) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        p.onWeiter();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (p.kannZurueck) p.onZurueck();
      } else if (event.key === "Backspace") {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // Blase platzieren, sobald Ziel und Masse da sind.
  useLayoutEffect(() => {
    const el = blaseRef.current;
    if (!ziel || !el) return;
    const breite = el.offsetWidth;
    const hoehe = el.offsetHeight;
    const neu = berechnePlatz(ziel, { breite, hoehe }, schritt.lage, window.innerWidth, window.innerHeight);
    setPlatz((alt) => (alt && alt.links === neu.links && alt.oben === neu.oben && alt.seite === neu.seite && alt.pfeil === neu.pfeil ? alt : neu));
  });

  const abbrechen = useCallback(() => aktuell.current.onUeberspringen(nie), [nie]);

  if (typeof document === "undefined" || !ziel || arena) return null;
  const loch = { links: ziel.links - POLSTER, oben: ziel.oben - POLSTER, breite: ziel.breite + POLSTER * 2, hoehe: ziel.hoehe + POLSTER * 2 };
  const vb = typeof window !== "undefined" ? window.innerWidth : 1920;
  const vh = typeof window !== "undefined" ? window.innerHeight : 1080;
  const klasse = platz ? { oben: "p-oben", unten: "p-unten", links: "p-links", rechts: "p-rechts", mitte: "p-mitte" }[platz.seite === "unten" ? "oben" : platz.seite === "oben" ? "unten" : platz.seite === "rechts" ? "links" : platz.seite === "links" ? "rechts" : "mitte"] : "";
  const pfeilStil = platz ? (platz.seite === "rechts" || platz.seite === "links" ? { top: platz.pfeil } : { left: platz.pfeil }) : undefined;

  return createPortal(
    <div className="tut-wurzel" data-tutorial-overlay="">
      <div className={`tut is-${schritt.art}`} data-testid="tutorial-overlay" data-schritt={schritt.id}>
        <div className="tut-sperre" style={{ left: 0, top: 0, width: vb, height: Math.max(0, loch.oben) }} />
        <div className="tut-sperre" style={{ left: 0, top: loch.oben + loch.hoehe, width: vb, height: Math.max(0, vh - (loch.oben + loch.hoehe)) }} />
        <div className="tut-sperre" style={{ left: 0, top: loch.oben, width: Math.max(0, loch.links), height: loch.hoehe }} />
        <div className="tut-sperre" style={{ left: loch.links + loch.breite, top: loch.oben, width: Math.max(0, vb - (loch.links + loch.breite)), height: loch.hoehe }} />
        <div className="tut-ring" style={{ left: loch.links, top: loch.oben, width: loch.breite, height: loch.hoehe }} />
        <div
          ref={blaseRef}
          className={`tut-blase ${klasse}`}
          role="dialog"
          aria-live="polite"
          aria-label={`Tutorial: ${schritt.titel}`}
          data-testid="tutorial-blase"
          style={{ left: platz?.links ?? 0, top: platz?.oben ?? 0, visibility: platz ? "visible" : "hidden" }}
        >
          <i className="tut-pfeil" style={pfeilStil} />
          <div className="tut-kopf">
            <span className="tut-art" data-testid="tutorial-art">{ART_TEXT[schritt.art]}</span>
            <span className="tut-wo">{props.kapitelText}</span>
            <button type="button" className="tut-zu" onClick={props.onPause} title="Tour pausieren (weiter über das ?)" aria-label="Tour pausieren">
              ×
            </button>
          </div>
          <h3>{schritt.titel}</h3>
          <dl>
            <dt>Was ist das</dt>
            <dd>{schritt.was}</dd>
            <dt>Was tust du</dt>
            <dd>{schritt.tun}</dd>
            <dt>Was bewirkt es</dt>
            <dd>{schritt.wirkt}</dd>
          </dl>
          {schritt.art === "pflicht" ? (
            <div className="tut-warte" data-testid="tutorial-warte">
              <i />
              Die Tour wartet auf deinen Klick ins goldene Feld
            </div>
          ) : null}
          <div className="tut-fuss">
            <div className="tut-punkte" aria-hidden="true">
              {Array.from({ length: props.punkte }, (_, i) => (
                <i key={i} className={i === props.punktAktuell ? "an" : i < props.punktAktuell ? "war" : ""} />
              ))}
            </div>
            <span className="tut-nr" data-testid="tutorial-nr">
              {props.nr} von {props.gesamt}
            </span>
            <button type="button" className="tut-knopf-k" disabled={!props.kannZurueck} onClick={props.onZurueck}>
              Zurück
            </button>
            {schritt.art === "pflicht" ? (
              <button type="button" className="tut-knopf-k" onClick={props.onSpaeter} title="Die Tour geht weiter, die Aufgabe bleibt im Taktgeber offen" data-testid="tutorial-spaeter">
                Später
              </button>
            ) : (
              <button type="button" className="tut-knopf-k ja" onClick={props.onWeiter} data-testid="tutorial-weiter">
                {props.letzter ? "Fertig" : "Weiter"}
              </button>
            )}
          </div>
          <div className="tut-ende">
            <button type="button" className="tut-link" onClick={abbrechen} data-testid="tutorial-ueberspringen">
              Tour überspringen
            </button>
            <label>
              <input type="checkbox" checked={nie} onChange={(e) => setNie(e.target.checked)} data-testid="tutorial-nie" />
              Tutorial nie wieder zeigen
            </label>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
