"use client";

/**
 * TUTORIAL: START- UND ABSCHLUSS-FENSTER (Mockup `public/mockups/tutorial-07-12.html`, Ansichten `start` und `ende`).
 * Start: Legende der drei Rahmen, zehn Kapitel, „Tutorial starten / Später / Nie“. Wer schon einmal „fertig“ oder „nie“ hatte,
 * bekommt es klein („Tour noch einmal? Ja / Nein“, Empfehlung 1). Abschluss: was erledigt wurde, Hinweis auf das „?“.
 * Jede Taste ausser den Knoepfen bleibt beim Spiel; die Fenster tragen `role="dialog"`, damit die Leertaste des Taktgebers ruht.
 */
import { createPortal } from "react-dom";
import { useEffect, useRef } from "react";

import { TUTORIAL_KAPITEL } from "@/lib/tutorial/touren";

import "./tutorial.css";

type Gemeinsam = { managerName: string | null; teamName: string | null; teamLogoSrc: string | null };

function Kopf({ titel, text, logo, name }: { titel: string; text: string; logo: string | null; name: string | null }) {
  return (
    <header>
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt={name ? `${name} Wappen` : ""} />
      ) : null}
      <div>
        <h2 id="tut-fenster-titel">{titel}</h2>
        <p>{text}</p>
      </div>
    </header>
  );
}

function useFenster(onEsc: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>("button.ja");
    el?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Space" && !(event.target as HTMLElement | null)?.closest?.("[data-tutorial-overlay]")) {
        event.preventDefault();
        event.stopImmediatePropagation();
      } else if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onEsc();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onEsc]);
  return ref;
}

export function TutorialStartFenster(
  props: Gemeinsam & {
    schritte: number;
    /** Der Manager hatte die Tour schon einmal fertig oder auf „nie“: kleine Nachfrage statt des grossen Fensters. */
    kurz: boolean;
    onStarten: () => void;
    onSpaeter: () => void;
    onNie: () => void;
  },
) {
  const ref = useFenster(props.onSpaeter);
  if (typeof document === "undefined") return null;
  const name = props.managerName ?? "Manager";
  return createPortal(
    <div className="tut-wurzel" data-tutorial-overlay="">
      <div className="tut-vorhang" data-testid="tutorial-start-fenster">
        <div ref={ref} className={`tut-fenster${props.kurz ? " is-klein" : ""}`} role="dialog" aria-modal="true" aria-labelledby="tut-fenster-titel">
          {props.kurz ? (
            <>
              <Kopf titel="Tour noch einmal?" text={`Neues Spiel, ${name}. Die Erste-Saison-Tour kennst du schon.`} logo={props.teamLogoSrc} name={props.teamName} />
              <div className="tut-in">
                <div className="tut-wahl zwei">
                  <button type="button" className="ja" onClick={props.onStarten} data-testid="tutorial-start-ja">
                    <b>Ja</b>
                    <small>{props.schritte} Schritte über die erste Saison</small>
                  </button>
                  <button type="button" onClick={props.onNie} data-testid="tutorial-start-nie">
                    <b>Nein</b>
                    <small>keine Tour, das ? bleibt</small>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <Kopf
                titel={`Willkommen, ${name}`}
                text={props.teamName ? `Deine erste Saison mit ${props.teamName}. Soll ich dich einmal durchführen?` : "Deine erste Saison. Soll ich dich einmal durchführen?"}
                logo={props.teamLogoSrc}
                name={props.teamName}
              />
              <div className="tut-in">
                <p>Die Tour läuft neben dem echten Spiel her. Sie zeigt dir auf jeder Seite, was du anklicken musst, was du anklicken kannst und was dein Klick auslöst. Du spielst dabei ganz normal weiter.</p>
                <div className="tut-leg">
                  <div className="l1"><b>Musst du</b>Goldener Rahmen, der pulsiert. Ohne diesen Klick geht die Saison nicht weiter.</div>
                  <div className="l2"><b>Kannst du</b>Gestrichelter Rahmen. Hilft dir, ist aber freiwillig.</div>
                  <div className="l3"><b>Gut zu wissen</b>Dünne Linie. Nur lesen, nichts anklicken.</div>
                </div>
                <div className="tut-kap">
                  {TUTORIAL_KAPITEL.map((k) => (
                    <span key={k.nr}><b>{k.nr}</b>{k.titel}</span>
                  ))}
                </div>
                <div className="tut-wahl">
                  <button type="button" className="ja" onClick={props.onStarten} data-testid="tutorial-start-ja">
                    <b>Tutorial starten</b>
                    <small>{props.schritte} Schritte über die erste Saison</small>
                  </button>
                  <button type="button" onClick={props.onSpaeter} data-testid="tutorial-start-spaeter">
                    <b>Später</b>
                    <small>wartet im Regieband hinter dem ?</small>
                  </button>
                  <button type="button" onClick={props.onNie} data-testid="tutorial-start-nie">
                    <b>Nie</b>
                    <small>keine Tour, keine Hinweise</small>
                  </button>
                </div>
              </div>
              <footer>Gilt nur für dich. Die anderen Manager entscheiden beim eigenen Login selbst. Bereiche, die du an die KI abgegeben hast, lässt die Tour aus.</footer>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export type TutorialErledigtZeile = { text: string; erledigt: boolean };

export function TutorialEndeFenster(
  props: Gemeinsam & {
    zeilen: TutorialErledigtZeile[];
    onOk: () => void;
    onNochmal: () => void;
    onSeitenTourenAus: () => void;
  },
) {
  const ref = useFenster(props.onOk);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="tut-wurzel" data-tutorial-overlay="">
      <div className="tut-vorhang" data-testid="tutorial-ende-fenster">
        <div ref={ref} className="tut-fenster" role="dialog" aria-modal="true" aria-labelledby="tut-fenster-titel">
          <Kopf titel="Das war die Tour" text="Ab hier führt dich der gelbe Knopf oben rechts durch jeden Spieltag." logo={props.teamLogoSrc} name={props.teamName} />
          <div className="tut-in">
            {props.zeilen.length > 0 ? (
              <div className="tut-erl">
                {props.zeilen.map((z) => (
                  <span key={z.text} className={z.erledigt ? "" : "offen"}>{z.text}</span>
                ))}
              </div>
            ) : null}
            <p>
              Neue Seiten zeigen dir beim ersten Besuch eine kurze Tour. Alles lässt sich jederzeit über das <b style={{ color: "var(--tut-gold)" }}>?</b> im Regieband wieder aufrufen.
            </p>
            <div className="tut-wahl">
              <button type="button" className="ja" onClick={props.onOk} data-testid="tutorial-ende-ok">
                <b>Los geht&apos;s</b>
                <small>zurück ins Spiel</small>
              </button>
              <button type="button" onClick={props.onNochmal} data-testid="tutorial-ende-nochmal">
                <b>Noch einmal</b>
                <small>Tour von vorn</small>
              </button>
              <button type="button" onClick={props.onSeitenTourenAus} data-testid="tutorial-ende-aus">
                <b>Seiten-Touren aus</b>
                <small>keine Hinweise mehr</small>
              </button>
            </div>
          </div>
          <footer>Dein Fortschritt steht im Spielstand unter deinem Namen und reist mit, egal an welchem Rechner du dich anmeldest.</footer>
        </div>
      </div>
    </div>,
    document.body,
  );
}
