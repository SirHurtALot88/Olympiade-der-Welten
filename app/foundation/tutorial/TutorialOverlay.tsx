"use client";

/**
 * TUTORIAL-OVERLAY (13.12.): Abdunkeln mit Loch, Rahmen (Musst du / Kannst du / Gut zu wissen) und Sprechblase. Reine Anzeige-Schicht ueber der Seite:
 * sie liest nur die Lage des Ziels, schreibt nichts in den Spielstand und greift nicht in die Wertung. Das Abdunkeln faengt KEINE Klicks ab
 * (21.12.): Seite, Seitenleiste und der gelbe WEITER-Knopf bleiben immer bedienbar, die Tour sperrt nie. Bei Pflicht-Schritten hoert sie auf den
 * Klick ins Ziel (er landet ganz normal auf der Seite).
 *
 * Leertaste: bei „Kannst du“ und „Gut zu wissen“ blaettert sie die Tour weiter (sonst wuerde sie unbemerkt den gelben Knopf ausloesen); bei
 * „Musst du“ bleibt sie beim Spiel.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { TourSchritt } from "@/lib/tutorial/touren";
import { berechneTourLage, TOUR_FREI_HALTEN, type TourLage, type TourRechteck } from "@/lib/tutorial/tutorial-lage";

const ART_WORT: Record<TourSchritt["art"], string> = { P: "Musst du", K: "Kannst du", I: "Gut zu wissen" };
const ART_KLASSE: Record<TourSchritt["art"], string> = { P: "is-pflicht", K: "is-kann", I: "is-info" };
const LOCH_RAND = 6;

export type TutorialOverlayProps = {
  schritt: TourSchritt;
  /** „Kapitel 2 · Budget-Gespräch“ bzw. „Tour · Training“. */
  wo: string;
  /** Erste-Saison-Tour: der Fuss sagt „Kapitel überspringen“ statt „Tour überspringen“. */
  istKapitel: boolean;
  /** Wie viele Schritte schon gezeigt wurden (Punkte in der Fuss-Leiste). */
  gezeigtImKapitel: ReadonlySet<string>;
  schrittIds: readonly string[];
  /** Nach diesem Schritt kommt hier keiner mehr: der Knopf heisst dann „Fertig“. */
  letzter: boolean;
  onWeiter: () => void;
  onZurueck: () => void;
  onSpaeter: () => void;
  onUeberspringen: () => void;
  onNie: () => void;
  onPause: () => void;
  /** Klick ins Ziel (Pflicht-Schritt): die Tour geht weiter. */
  onZielKlick: () => void;
  hatZurueck: boolean;
};

function messeZiel(auswahl: string): DOMRect | null {
  const el = document.querySelector(auswahl);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  return r;
}

/** Lage der freizuhaltenden Knöpfe (`TOUR_FREI_HALTEN`), außer dem Ziel selbst und dem, was es umschließt. */
function messeFreiHalten(zielAuswahl: string): TourRechteck[] {
  const ziel = document.querySelector(zielAuswahl);
  return TOUR_FREI_HALTEN.flatMap((auswahl) => Array.from(document.querySelectorAll(auswahl)))
    .filter((el) => el !== ziel)
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width >= 1 && r.height >= 1)
    .map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height }));
}

export default function TutorialOverlay(props: TutorialOverlayProps) {
  const { schritt, onWeiter, onZurueck, onSpaeter, onUeberspringen, onNie, onPause, onZielKlick } = props;
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [lage, setLage] = useState<TourLage | null>(null);
  const [nie, setNie] = useState(false);
  const blaseRef = useRef<HTMLDivElement | null>(null);
  const handler = useRef({ onWeiter, onZurueck, onUeberspringen, onZielKlick });
  useEffect(() => {
    handler.current = { onWeiter, onZurueck, onUeberspringen, onZielKlick };
  });

  // Lage des Ziels verfolgen (Animation der Seite, Groessenaenderung, Scrollen in Listen): einmal je Bild messen, nur bei Aenderung neu zeichnen.
  useEffect(() => {
    let alt: DOMRect | null = null;
    let raf = 0;
    document.querySelector(schritt.ziel)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    const lauf = () => {
      const neu = messeZiel(schritt.ziel);
      const geaendert =
        (neu == null) !== (alt == null) ||
        (neu != null && alt != null && (Math.abs(neu.left - alt.left) > 0.5 || Math.abs(neu.top - alt.top) > 0.5 || Math.abs(neu.width - alt.width) > 0.5 || Math.abs(neu.height - alt.height) > 0.5));
      if (geaendert) {
        alt = neu;
        setRect(neu);
      }
      raf = requestAnimationFrame(lauf);
    };
    raf = requestAnimationFrame(lauf);
    return () => cancelAnimationFrame(raf);
  }, [schritt.ziel, schritt.id]);

  useLayoutEffect(() => {
    if (!rect || !blaseRef.current) return;
    const loch = { x: rect.left - LOCH_RAND, y: rect.top - LOCH_RAND, w: rect.width + LOCH_RAND * 2, h: rect.height + LOCH_RAND * 2 };
    const b = { w: blaseRef.current.offsetWidth, h: blaseRef.current.offsetHeight };
    const neu = berechneTourLage(loch, b, window.innerWidth, window.innerHeight, messeFreiHalten(schritt.ziel));
    setLage((alt) => (alt && alt.links === neu.links && alt.oben === neu.oben && alt.seite === neu.seite && alt.pfeil === neu.pfeil ? alt : neu));
  }, [rect, schritt.id, schritt.ziel]);

  // Pflicht-Schritt: auf den Klick ins Ziel hoeren (Erfassungsphase, ohne ihn zu stoppen: die Seite bekommt ihn ganz normal).
  useEffect(() => {
    if (schritt.art !== "P") return undefined;
    const beiKlick = (event: MouseEvent) => {
      const ziel = event.target as Element | null;
      if (ziel && ziel.closest(schritt.ziel)) window.setTimeout(() => handler.current.onZielKlick(), 250);
    };
    document.addEventListener("click", beiKlick, true);
    return () => document.removeEventListener("click", beiKlick, true);
  }, [schritt.art, schritt.ziel, schritt.id]);

  // Tasten: Pfeil rechts/Enter weiter, Pfeil links zurueck, Esc ueberspringen. Die Leertaste schluckt das Overlay.
  useEffect(() => {
    const beiTaste = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const t = event.target as HTMLElement | null;
      const imText = Boolean(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && !t.closest("[data-tut-blase]"));
      if (imText) return;
      if (event.code === "Space") {
        const aufSeitenKnopf = Boolean(t && t.closest("button, a, [role=\"link\"]") && !t.closest("[data-tut-blase]"));
        if (schritt.art === "P" || aufSeitenKnopf) return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) handler.current.onWeiter();
        return;
      }
      const aufKnopf = Boolean(t && t.closest("button, a") && !t.closest("[data-tut-blase]"));
      if (event.key === "ArrowRight" || (event.key === "Enter" && !aufKnopf)) {
        if (schritt.art !== "P") {
          event.preventDefault();
          event.stopPropagation();
          handler.current.onWeiter();
        }
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        event.stopPropagation();
        handler.current.onZurueck();
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        handler.current.onUeberspringen();
      }
    };
    window.addEventListener("keydown", beiTaste, true);
    return () => window.removeEventListener("keydown", beiTaste, true);
  }, [schritt.art, schritt.id]);

  if (!rect || typeof document === "undefined") return null;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const lx = Math.max(0, rect.left - LOCH_RAND);
  const ly = Math.max(0, rect.top - LOCH_RAND);
  const lr = Math.min(vw, rect.right + LOCH_RAND);
  const lb = Math.min(vh, rect.bottom + LOCH_RAND);
  const klasse = ART_KLASSE[schritt.art];
  const nummer = props.schrittIds.indexOf(schritt.id) + 1;

  return createPortal(
    <div className={`tut-wurzel tut-tour ${klasse}`} data-testid="tutorial-overlay" data-tutorial-schritt={schritt.id} data-tutorial-art={schritt.art}>
      <div className="tut-ring" data-testid="tutorial-rahmen" style={{ left: lx, top: ly, width: lr - lx, height: lb - ly }} />
      <div
        ref={blaseRef}
        className={`tut-blase p-${lage?.seite ?? "rechts"}`}
        data-tut-blase=""
        data-testid="tutorial-blase"
        role="dialog"
        aria-label={`Tutorial: ${schritt.titel}`}
        style={{ left: lage?.links ?? -9999, top: lage?.oben ?? -9999 }}
      >
        {lage && lage.seite !== "innen" ? (
          <span
            className="tut-pfeil"
            style={lage.seite === "rechts" || lage.seite === "links" ? { top: lage.pfeil } : { left: lage.pfeil }}
          />
        ) : null}
        <div className="tut-kopf">
          <span className="tut-art" data-testid="tutorial-art">{ART_WORT[schritt.art]}</span>
          <span className="tut-wo">{props.wo}</span>
          <button type="button" className="tut-zu" onClick={onPause} aria-label="Tour schließen" title="Schließen (über das Fragezeichen wieder aufrufbar)">×</button>
        </div>
        <h3>{schritt.titel}</h3>
        <dl>
          {schritt.was ? (
            <>
              <dt>Was ist das</dt>
              <dd>{schritt.was}</dd>
            </>
          ) : null}
          <dt>Was tust du</dt>
          <dd>{schritt.tust}</dd>
          <dt>Was bewirkt es</dt>
          <dd>{schritt.wirkt}</dd>
        </dl>
        {schritt.art === "P" ? (
          <div className="tut-warte" data-testid="tutorial-warte"><i />Die Tour wartet auf deinen Klick ins goldene Feld</div>
        ) : null}
        <div className="tut-fuss">
          <div className="tut-punkte" aria-hidden="true">
            {props.schrittIds.map((id) => (
              <i key={id} className={id === schritt.id ? "an" : props.gezeigtImKapitel.has(id) ? "war" : ""} />
            ))}
          </div>
          <span className="tut-nr">{nummer} von {props.schrittIds.length}</span>
          {props.hatZurueck ? <button type="button" className="tut-btn" onClick={onZurueck} data-testid="tutorial-zurueck">Zurück</button> : null}
          {schritt.art === "P" ? (
            <button type="button" className="tut-btn" onClick={onSpaeter} data-testid="tutorial-spaeter" title="Die Tour geht weiter, die Aufgabe bleibt im Taktgeber offen">Später</button>
          ) : (
            <button type="button" className="tut-btn ja" onClick={onWeiter} data-testid="tutorial-weiter">{props.letzter ? "Fertig" : "Nächster Tipp"}</button>
          )}
        </div>
        <div className="tut-ende">
          <button type="button" onClick={onUeberspringen} data-testid="tutorial-ueberspringen">{props.istKapitel ? "Kapitel überspringen" : "Tour überspringen"}</button>
          <label>
            <input
              type="checkbox"
              checked={nie}
              data-testid="tutorial-nie"
              onChange={(e) => {
                setNie(e.target.checked);
                if (e.target.checked) onNie();
              }}
            />
            Tutorial nie wieder zeigen
          </label>
        </div>
      </div>
    </div>,
    document.body,
  );
}
