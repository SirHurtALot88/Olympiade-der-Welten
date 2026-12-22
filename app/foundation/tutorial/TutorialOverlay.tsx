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

type Seite = "rechts" | "links" | "unten" | "oben" | "innen";

type Lage = { links: number; oben: number; seite: Seite; pfeil: number };

const ART_WORT: Record<TourSchritt["art"], string> = { P: "Musst du", K: "Kannst du", I: "Gut zu wissen" };
const ART_KLASSE: Record<TourSchritt["art"], string> = { P: "is-pflicht", K: "is-kann", I: "is-info" };
const LOCH_RAND = 6;
const LUECKE = 18;
const RAND = 12;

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

function berechneLage(loch: { x: number; y: number; w: number; h: number }, b: { w: number; h: number }, vw: number, vh: number): Lage {
  const raum = {
    rechts: vw - (loch.x + loch.w) - LUECKE - RAND,
    links: loch.x - LUECKE - RAND,
    unten: vh - (loch.y + loch.h) - LUECKE - RAND,
    oben: loch.y - LUECKE - RAND,
  };
  const passt = (s: keyof typeof raum) => (s === "rechts" || s === "links" ? raum[s] >= b.w : raum[s] >= b.h);
  // Ziele im oberen Band (gelber Knopf, Fragezeichen, Saison-Chip): die Blase kommt darunter, nicht davor.
  const imBand = loch.y + loch.h < vh * 0.16;
  const reihenfolge: Array<keyof typeof raum> = imBand ? ["unten", "links", "rechts", "oben"] : ["rechts", "links", "unten", "oben"];
  const wahl = reihenfolge.find(passt);
  const cx = loch.x + loch.w / 2;
  const cy = loch.y + loch.h / 2;
  const klemmeX = (x: number) => Math.max(RAND, Math.min(vw - b.w - RAND, x));
  const klemmeY = (y: number) => Math.max(RAND, Math.min(vh - b.h - RAND, y));
  if (!wahl) {
    // Das Ziel fuellt fast den Schirm: Blase in die Ecke, die am weitesten vom Ziel liegt, ohne Pfeil.
    const links = cx > vw / 2 ? RAND * 2 : vw - b.w - RAND * 2;
    const oben = cy > vh / 2 ? RAND * 2 : vh - b.h - RAND * 2;
    return { links: klemmeX(links), oben: klemmeY(oben), seite: "innen", pfeil: 0 };
  }
  if (wahl === "rechts" || wahl === "links") {
    const oben = klemmeY(cy - b.h / 2);
    const links = wahl === "rechts" ? loch.x + loch.w + LUECKE : loch.x - LUECKE - b.w;
    return { links, oben, seite: wahl, pfeil: Math.max(18, Math.min(b.h - 30, cy - oben - 9)) };
  }
  const links = klemmeX(cx - b.w / 2);
  const oben = wahl === "unten" ? loch.y + loch.h + LUECKE : loch.y - LUECKE - b.h;
  return { links, oben, seite: wahl, pfeil: Math.max(18, Math.min(b.w - 30, cx - links - 9)) };
}

export default function TutorialOverlay(props: TutorialOverlayProps) {
  const { schritt, onWeiter, onZurueck, onSpaeter, onUeberspringen, onNie, onPause, onZielKlick } = props;
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [lage, setLage] = useState<Lage | null>(null);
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
    const neu = berechneLage(loch, b, window.innerWidth, window.innerHeight);
    setLage((alt) => (alt && alt.links === neu.links && alt.oben === neu.oben && alt.seite === neu.seite && alt.pfeil === neu.pfeil ? alt : neu));
  }, [rect, schritt.id]);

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
          <button type="button" className="tut-zu" onClick={onPause} aria-label="Tour pausieren" title="Pausieren (im Fragezeichen wieder aufnehmen)">×</button>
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
            <button type="button" className="tut-btn ja" onClick={onWeiter} data-testid="tutorial-weiter">{props.letzter ? "Fertig" : "Weiter"}</button>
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
