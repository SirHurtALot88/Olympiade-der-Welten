"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { installiereRahmenSchreiber, ladeRahmenHerunter, RAHMEN_DAUER_S, type RahmenErgebnis } from "./arena-rahmen";

/**
 * BILDRATEN-ANZEIGE der Arena (Chris 16.12.: „auf meinem PC mit echter Grafikkarte sehen, wie viele Bilder pro Sekunde die Arena schafft“).
 * Taste P schaltet sie ein und aus, der Zustand bleibt im Browser (Standard: aus). Sie gilt für jede Disziplin, weil sie die Bilder
 * der Seite zählt (requestAnimationFrame), nicht die des Motors; reine Anzeige, rührt Wertung und Motor nicht an.
 * RUCKEL-AUFZEICHNER (20.12.): der Knopf „● 60 s“ (oder Umschalt+P) schreibt 60 s lang Bildzeit, Motor-Aufteilung, Simulationstakt und lange
 * Aufgaben mit (arena-rahmen.ts), lädt am Ende eine JSON-Datei herunter und zeigt eine kurze Zusammenfassung. Auch per
 * `window.__arenaRahmen.start(s)` / `.ergebnis()` für Aufnahme-Skripte.
 * Kosten: ein Zeitstempel je Bild, zweimal pro Sekunde Rechnen und Text schreiben (ohne React-Neuzeichnen). Ausgeschaltet läuft nichts.
 */
export const BILDRATE_TASTE = "p";
export const BILDRATE_SPEICHER = "oly.arena-hud.bildrate";
/** Fenster für Durchschnitt und „schlechtester Wert“, in Millisekunden. */
export const BILDRATE_FENSTER_MS = 5000;
/** Wie oft der Text neu geschrieben wird. */
export const BILDRATE_TAKT_MS = 500;
/** Länger als das ohne Bild gilt als Pause (anderer Tab, Fenster verdeckt) und fließt nicht ein. */
const PAUSE_MS = 1000;

export function liesBildrateAn(): boolean {
  try {
    return window.localStorage.getItem(BILDRATE_SPEICHER) === "an";
  } catch {
    return false;
  }
}
function merkeBildrateAn(an: boolean) {
  try {
    window.localStorage.setItem(BILDRATE_SPEICHER, an ? "an" : "aus");
  } catch {
    /* nur eine Bequemlichkeit */
  }
}

export type BildrateWerte = { jetzt: number; mittel: number; schlecht: number };

/**
 * Rechnet aus den Bildzeiten (ms, aufsteigend) die drei Zahlen:
 * jetzt = Bilder der letzten Sekunde, mittel = Durchschnitt des Fensters, schlecht = 1-%-Low (Rate der langsamsten 1 % der Bilder).
 */
export function berechneBildrate(zeiten: readonly number[], ende: number, fenster = BILDRATE_FENSTER_MS): BildrateWerte | null {
  const ab = ende - fenster;
  let von = 0;
  while (von < zeiten.length && zeiten[von]! < ab) von++;
  const n = zeiten.length - von;
  if (n < 3) return null;
  const dauern: number[] = [];
  let letzte1s = 0;
  for (let i = von + 1; i < zeiten.length; i++) {
    const dt = zeiten[i]! - zeiten[i - 1]!;
    if (dt <= PAUSE_MS) dauern.push(dt);
    if (zeiten[i]! >= ende - 1000) letzte1s++;
  }
  if (dauern.length < 2) return null;
  const summe = dauern.reduce((a, b) => a + b, 0);
  const sortiert = [...dauern].sort((a, b) => a - b);
  const p99 = sortiert[Math.min(sortiert.length - 1, Math.floor(sortiert.length * 0.99))]!;
  const spanne1s = Math.min(1000, Math.max(1, ende - zeiten[von]!));
  return { jetzt: (letzte1s * 1000) / spanne1s, mittel: (dauern.length * 1000) / summe, schlecht: 1000 / Math.max(p99, 0.001) };
}

const zahl = (v: number) => (v >= 100 ? String(Math.round(v)) : v.toFixed(1).replace(".", ","));
const stufe = (v: number) => (v >= 55 ? "gut" : v >= 30 ? "mittel" : "schlecht");

export function ArenaBildrate() {
  const [an, setAn] = useState(false);
  const jetztRef = useRef<HTMLElement>(null);
  const mittelRef = useRef<HTMLElement>(null);
  const schlechtRef = useRef<HTMLElement>(null);
  const [aufnahmeRest, setAufnahmeRest] = useState(0);
  const [bericht, setBericht] = useState<{ zeilen: string[]; datei: string } | null>(null);
  const letztesErgebnis = useRef<RahmenErgebnis | null>(null);

  // Der Aufzeichner hängt immer an window.__arenaRahmen (inaktiv kostet er nichts), damit Aufnahme-Skripte ihn auch ohne Anzeige nutzen können.
  useEffect(() => {
    installiereRahmenSchreiber();
  }, []);

  const aufzeichnen = useCallback(() => {
    const r = installiereRahmenSchreiber();
    if (r.aktiv) {
      const e = r.stopp();
      setAufnahmeRest(0);
      if (e) {
        letztesErgebnis.current = e;
        setBericht({ zeilen: e.zusammenfassung.text, datei: ladeRahmenHerunter(e) });
      }
      return;
    }
    setBericht(null);
    setAufnahmeRest(RAHMEN_DAUER_S);
    r.start(RAHMEN_DAUER_S, (e) => {
      letztesErgebnis.current = e;
      setAufnahmeRest(0);
      setBericht({ zeilen: e.zusammenfassung.text, datei: ladeRahmenHerunter(e) });
    });
  }, []);

  useEffect(() => {
    if (!aufnahmeRest) return;
    const u = window.setInterval(() => {
      const r = installiereRahmenSchreiber();
      setAufnahmeRest(r.aktiv ? r.rest() : 0);
    }, 1000);
    return () => window.clearInterval(u);
  }, [aufnahmeRest > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // Gemerkter Zustand erst nach dem ersten Zeichnen lesen (Server und Browser zeigen zuerst dasselbe).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAn(liesBildrateAn());
  }, []);

  const umschalten = useCallback(() => {
    setAn((alt) => {
      merkeBildrateAn(!alt);
      return !alt;
    });
  }, []);

  useEffect(() => {
    const taste = (ev: KeyboardEvent) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || ev.key.toLowerCase() !== BILDRATE_TASTE) return;
      const z = ev.target as HTMLElement | null;
      if (z && (z.tagName === "INPUT" || z.tagName === "TEXTAREA" || z.tagName === "SELECT" || z.isContentEditable)) return;
      if (ev.shiftKey) {
        // Umschalt+P: Aufzeichnung starten oder beenden (Anzeige dazu einblenden).
        setAn((alt) => {
          if (!alt) merkeBildrateAn(true);
          return true;
        });
        aufzeichnen();
        return;
      }
      umschalten();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [umschalten, aufzeichnen]);

  useEffect(() => {
    if (!an) return;
    const zeiten: number[] = [];
    let kopf = 0;
    let raf = 0;
    const bild = (ts: number) => {
      // Lange Lücke = Pause (Tab im Hintergrund): Verlauf verwerfen statt als einen riesigen Ausreißer zu zählen.
      if (zeiten.length && ts - zeiten[zeiten.length - 1]! > PAUSE_MS) {
        zeiten.length = 0;
        kopf = 0;
      }
      zeiten.push(ts);
      // Alte Zeitstempel erst gesammelt abschneiden, damit kein Bild ein Array verschiebt.
      while (kopf < zeiten.length && zeiten[kopf]! < ts - BILDRATE_FENSTER_MS - 1000) kopf++;
      if (kopf > 600) {
        zeiten.splice(0, kopf);
        kopf = 0;
      }
      raf = requestAnimationFrame(bild);
    };
    raf = requestAnimationFrame(bild);
    const uhr = window.setInterval(() => {
      const w = berechneBildrate(kopf ? zeiten.slice(kopf) : zeiten, zeiten[zeiten.length - 1] ?? 0);
      const setze = (el: HTMLElement | null, v: number | null) => {
        if (!el) return;
        el.textContent = v == null ? "–" : zahl(v);
        el.dataset.stufe = v == null ? "" : stufe(v);
      };
      setze(jetztRef.current, w?.jetzt ?? null);
      setze(mittelRef.current, w?.mittel ?? null);
      setze(schlechtRef.current, w?.schlecht ?? null);
    }, BILDRATE_TAKT_MS);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(uhr);
    };
  }, [an]);

  if (!an) return null;
  return (
    <div
      className="hud bildrate glas"
      data-testid="arena-bildrate"
      title={
        "Bilder pro Sekunde der Seite (Taste P blendet die Anzeige aus).\n" +
        "jetzt: Bilder in der letzten Sekunde.\n" +
        "Ø 5 s: Durchschnitt der letzten 5 Sekunden.\n" +
        "1 % schlecht: Rate der langsamsten 1 % der Bilder, zeigt Ruckler, die der Durchschnitt versteckt.\n" +
        "Grün ab 55, gelb ab 30, rot darunter."
      }
    >
      <span className="bz-k">FPS</span>
      <b ref={jetztRef} className="bz-w">–</b>
      <span className="bz-k">Ø 5 s</span>
      <b ref={mittelRef} className="bz-w">–</b>
      <span className="bz-k">1 % schlecht</span>
      <b ref={schlechtRef} className="bz-w">–</b>
      <button
        type="button"
        className="bz-rec"
        data-testid="arena-rahmen-knopf"
        data-aktiv={aufnahmeRest > 0 ? "1" : "0"}
        onClick={aufzeichnen}
        title={
          `Ruckel-Aufzeichner (Umschalt+P): schreibt ${RAHMEN_DAUER_S} s lang je Bild die Bildzeit, die längsten Aussetzer mit Ereignis, ` +
          "den Simulationstakt und lange Aufgaben mit und lädt am Ende eine JSON-Datei herunter. Nochmal klicken beendet früher."
        }
      >
        {aufnahmeRest > 0 ? `■ ${aufnahmeRest} s` : `● ${RAHMEN_DAUER_S} s`}
      </button>
      {bericht ? (
        <div className="bz-bericht" data-testid="arena-rahmen-bericht">
          {bericht.zeilen.map((z, i) => (
            <div key={i}>{z}</div>
          ))}
          <div className="bz-datei">Datei: {bericht.datei}</div>
          <button type="button" className="bz-rec" onClick={() => letztesErgebnis.current && ladeRahmenHerunter(letztesErgebnis.current)}>
            nochmal speichern
          </button>
          <button type="button" className="bz-rec" onClick={() => setBericht(null)}>
            schließen
          </button>
        </div>
      ) : null}
    </div>
  );
}
