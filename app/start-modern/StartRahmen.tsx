"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import type { StartAnsicht } from "./start-modern-model";

import "./start-modern.css";
import "./start-modern-app.css";

/**
 * RAHMEN DER STARTSEITE (30.11., Mockup neues-spiel-modern-30-11.html): Icon-Schiene vor dem Spiel, Kopf mit den drei Reitern
 * (Spielstaende, Neues Spiel, Online-Raum), Arbeitsflaeche und optionales Dock. Dieselbe Huelle nutzt der Warteraum.
 */

const ICONS: Record<string, ReactNode> = {
  saves: (
    <>
      <path d="M4 4h13l3 3v13H4z" />
      <path d="M8 4v6h8V4M8 20v-6h8v6" />
    </>
  ),
  neu: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  raum: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2 20c0-4 3-6 7-6s7 2 7 6" />
      <circle cx="18" cy="9" r="2.5" />
      <path d="M17 14c3 0 5 2 5 5" />
    </>
  ),
  zahn: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" />
    </>
  ),
  aus: <path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9" />,
  weiter: <path d="M9 5l7 7-7 7" />,
};

export function Ico({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="sm-i" viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

const TITEL: Record<StartAnsicht, { h1: string; sub: ReactNode }> = {
  start: {
    h1: "Wie möchtest du spielen?",
    sub: (
      <>
        Weiterspielen, einen Spielstand wählen, ein <b>neues Spiel</b> einrichten oder einen <b>Online-Raum</b> öffnen.
      </>
    ),
  },
  neu: {
    h1: "Neues Spiel einrichten",
    sub: <>Der einzige Weg zu einem neuen Spielstand. Der aktive Spielstand bleibt erhalten.</>,
  },
  raum: {
    h1: "Online-Raum",
    sub: <>Erstelle einen Raum und teile den Code, oder tritt mit einem Code bei.</>,
  },
};

export type StartRahmenProps = {
  ansicht: StartAnsicht;
  /** Ueberschreibt Titel und Untertitel (Warteraum). */
  titel?: { h1: string; sub: ReactNode };
  anmeldeName: string | null;
  onAnsicht: (a: StartAnsicht) => void;
  onAbmelden?: () => void;
  /** Hauptknopf rechts im Kopf (Spielstaende: Weiterspielen). */
  cta?: ReactNode;
  /** Ansicht, die im Reiter markiert wird, wenn `ansicht` selbst keiner ist (Warteraum haengt unter "Online-Raum"). */
  children: ReactNode;
  dock?: ReactNode;
  meldung?: { text: string; art: "g" | "w" | "a" } | null;
};

export function StartRahmen(p: StartRahmenProps) {
  const titel = p.titel ?? TITEL[p.ansicht];
  const reiter: Array<[StartAnsicht, string, string]> = [
    ["start", "Spielstände", "fortsetzen · kopieren · löschen"],
    ["neu", "Neues Spiel", "Modus · Klubs · Regeln"],
    ["raum", "Online-Raum", "erstellen · beitreten"],
  ];
  return (
    <div className="sm" data-testid="start-modern" data-ansicht={p.ansicht}>
      <div className="sm-app">
        <div className="sm-railplatz">
          <nav className="sm-rail" aria-label="Einstieg">
            <div className="sm-logo">O</div>
            <div className="sm-grp">Einstieg</div>
            {reiter.map(([id, name]) => (
              <button
                key={id}
                type="button"
                className={`sm-railknopf${p.ansicht === id ? " sm-an" : ""}`}
                onClick={() => p.onAnsicht(id)}
                aria-label={name}
              >
                <Ico name={id === "start" ? "saves" : id === "neu" ? "neu" : "raum"} />
                <span className="sm-n">{name}</span>
              </button>
            ))}
            <span className="sm-luecke" />
            <Link href="/foundation?view=teamSettings" className="sm-railknopf" aria-label="Einstellungen">
              <Ico name="zahn" />
              <span className="sm-n">Einstellungen</span>
            </Link>
            {p.onAbmelden ? (
              <button type="button" className="sm-railknopf" onClick={p.onAbmelden} aria-label="Abmelden">
                <Ico name="aus" />
                <span className="sm-n">Abmelden</span>
              </button>
            ) : null}
          </nav>
        </div>
        <main className="sm-main">
          <header className="sm-hero">
            <div className="sm-hk">
              <em>Olympiade der Welten</em>
              <h1>{titel.h1}</h1>
              <span>{titel.sub}</span>
            </div>
            <div className="sm-reiter" role="tablist" aria-label="Einstieg">
              {reiter.map(([id, name, klein]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={p.ansicht === id}
                  className={p.ansicht === id ? "sm-an" : undefined}
                  onClick={() => p.onAnsicht(id)}
                  data-testid={`start-reiter-${id}`}
                >
                  <strong>{name}</strong>
                  <small>{klein}</small>
                </button>
              ))}
            </div>
            <div className="sm-cta">
              {p.anmeldeName ? (
                <span className="sm-wer">
                  <i>{p.anmeldeName.slice(0, 1).toUpperCase()}</i>Angemeldet als <b>{p.anmeldeName}</b>
                </span>
              ) : null}
              {p.cta}
            </div>
          </header>
          {p.meldung ? (
            <div className={`sm-meldleiste sm-${p.meldung.art}`} role="status" data-testid="start-meldung">
              {p.meldung.text}
            </div>
          ) : null}
          {p.children}
          {p.dock}
        </main>
      </div>
    </div>
  );
}
