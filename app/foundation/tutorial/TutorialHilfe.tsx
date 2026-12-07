"use client";

/**
 * TUTORIAL: „?“-KNOPF IM REGIEBAND MIT MENUE (Empfehlung 5: direkt links neben dem gelben WEITER, auf jeder Seite an derselben Stelle).
 * Die Zahl am Knopf sind die Seiten-Touren, die der Manager noch nicht gesehen hat. Das Menue ist eine Ueberlagerung unter dem Knopf.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { SEITEN_TOUR_TITEL, type TutorialSeite } from "@/lib/tutorial/touren";
import type { TutorialMenueZeile } from "@/lib/tutorial/tutorial-logik";

import "./tutorial.css";

export type TutorialHilfeProps = {
  offen: boolean;
  onOffen: (offen: boolean) => void;
  neu: number;
  haupt: { text: string; detail: string; art: "fortsetzen" | "starten" | "neu" };
  onHaupt: () => void;
  /** Titel und Zahl der Schritte der Seiten-Tour der offenen Seite, falls es eine gibt. */
  dieSeite: { seite: TutorialSeite; schritte: number } | null;
  onDieSeite: () => void;
  zeilen: TutorialMenueZeile[];
  onZeile: (zeile: TutorialMenueZeile) => void;
  seitenTouren: boolean;
  onSeitenTouren: (an: boolean) => void;
  onZuruecksetzen: () => void;
  laeuft: boolean;
  onBeenden: () => void;
};

export default function TutorialHilfe(props: TutorialHilfeProps) {
  const knopf = useRef<HTMLButtonElement | null>(null);
  const menue = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ rechts: number; oben: number } | null>(null);

  useEffect(() => {
    if (!props.offen) return undefined;
    const ort = () => {
      const r = knopf.current?.getBoundingClientRect();
      if (r) setPos({ rechts: Math.max(12, window.innerWidth - r.right), oben: r.bottom + 8 });
    };
    ort();
    const aussen = (event: MouseEvent) => {
      const ziel = event.target as Node;
      if (menue.current?.contains(ziel) || knopf.current?.contains(ziel)) return;
      props.onOffen(false);
    };
    const taste = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        props.onOffen(false);
        knopf.current?.focus();
      }
    };
    document.addEventListener("mousedown", aussen);
    window.addEventListener("keydown", taste, true);
    window.addEventListener("resize", ort);
    return () => {
      document.removeEventListener("mousedown", aussen);
      window.removeEventListener("keydown", taste, true);
      window.removeEventListener("resize", ort);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.offen]);

  return (
    <span className="tut-wurzel tut-hilfe" data-tutorial-hilfe="">
      <button
        ref={knopf}
        type="button"
        className="tut-hilfe-knopf"
        data-testid="tutorial-hilfe-knopf"
        data-tutorial="tutorial.hilfe"
        aria-haspopup="menu"
        aria-expanded={props.offen}
        title="Hilfe und Touren"
        aria-label={props.neu > 0 ? `Hilfe und Touren, ${props.neu} neu` : "Hilfe und Touren"}
        onClick={() => props.onOffen(!props.offen)}
      >
        ?{props.neu > 0 ? <em>{props.neu}</em> : null}
      </button>
      {props.offen && pos && typeof document !== "undefined"
        ? createPortal(
            <div className="tut-wurzel" data-tutorial-overlay="">
              <div ref={menue} className="tut-menue" role="menu" data-testid="tutorial-menue" style={{ right: pos.rechts, top: pos.oben }}>
                <button type="button" role="menuitem" className="tut-zeile haupt" onClick={props.onHaupt} data-testid="tutorial-menue-haupt">
                  {props.haupt.text}
                  <small>{props.haupt.detail}</small>
                </button>
                {props.laeuft ? (
                  <button type="button" role="menuitem" className="tut-zeile" onClick={props.onBeenden} data-testid="tutorial-menue-beenden">
                    Erste-Saison-Tour beenden
                  </button>
                ) : null}
                {props.dieSeite ? (
                  <>
                    <h4>Diese Seite</h4>
                    <button type="button" role="menuitem" className="tut-zeile" onClick={props.onDieSeite} data-testid="tutorial-menue-seite">
                      <i>▸</i>Tour „{SEITEN_TOUR_TITEL[props.dieSeite.seite]}“ zeigen
                      <small>{props.dieSeite.schritte} {props.dieSeite.schritte === 1 ? "Schritt" : "Schritte"}</small>
                    </button>
                  </>
                ) : null}
                <h4>Alle Seiten-Touren</h4>
                {props.zeilen.map((z) => (
                  <button
                    key={z.seite}
                    type="button"
                    role="menuitem"
                    className={`tut-zeile${z.gesehen ? "" : " neu"}`}
                    disabled={!z.ansicht}
                    onClick={() => props.onZeile(z)}
                    title={z.ansicht ? "Seite öffnen und Tour zeigen" : "Diese Seite hängt am Ablauf: die Tour kommt beim Besuch"}
                  >
                    <i>{z.gesehen ? "✓" : ""}</i>
                    {SEITEN_TOUR_TITEL[z.seite]}
                    <small>{z.gesehen ? "gesehen" : `neu · ${z.schritte} ${z.schritte === 1 ? "Schritt" : "Schritte"}`}</small>
                  </button>
                ))}
                <hr />
                <button type="button" role="menuitemcheckbox" aria-checked={props.seitenTouren} className="tut-zeile" onClick={() => props.onSeitenTouren(!props.seitenTouren)} data-testid="tutorial-menue-seitentouren">
                  Touren beim ersten Besuch zeigen
                  <span className={`tut-schalter${props.seitenTouren ? " an" : ""}`} />
                </button>
                <button type="button" role="menuitem" className="tut-zeile" onClick={props.onZuruecksetzen} data-testid="tutorial-menue-zuruecksetzen">
                  Alle Touren zurücksetzen
                  <small>nur für dich</small>
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </span>
  );
}
