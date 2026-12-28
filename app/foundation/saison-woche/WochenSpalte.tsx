"use client";

/**
 * RECHTE SPALTE jeder Woche ohne Spiel (Bau-Hinweise saisonwochen-26-12, „Gilt für alle fünf“): „Diese Woche“, was die Seite
 * dazwischen zeigt, „Wenn du nichts tust“, auf wen gewartet wird, der KI-Knopf und der eine Knopf.
 */
import type { ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { WochenAufgabe, WochenKnopf, WochenMitspieler } from "@/lib/foundation/saison-woche/wochen-modell";

export type WochenNichtsTun = {
  /** Gesicht der Assistentin (`assistentinPortrait`). */
  bild: string | null;
  /** Ein, zwei Sätze in ihren Worten. */
  satz: string;
};

export default function WochenSpalte({
  aufgaben,
  leerText,
  nichtsTun,
  mitspieler,
  kiKnopf,
  knopf,
  onKnopf,
  laeuft,
  fehler,
  oben,
  children,
}: {
  aufgaben: readonly WochenAufgabe[];
  /** Eigener Satz statt „nichts zu entscheiden“. */
  leerText?: string | null;
  nichtsTun?: WochenNichtsTun | null;
  mitspieler: readonly (WochenMitspieler & { logo: string | null })[];
  /** Fehlt, wenn die KI in dieser Woche nichts übernehmen kann. */
  kiKnopf?: { label?: string; onClick: () => void; gesperrt?: boolean; satz?: string } | null;
  knopf: WochenKnopf;
  onKnopf: () => void;
  laeuft: boolean;
  fehler: string | null;
  /** Kasten der Seite über „Diese Woche“. */
  oben?: ReactNode;
  /** Kästen der Seite zwischen Liste und „Wenn du nichts tust“ (Liga-Neues, Kader, letzte Gelegenheit). */
  children?: ReactNode;
}) {
  return (
    <aside className="dwo-t dwo-spalte" data-testid="wochen-spalte">
      {oben}
      <h2>Diese Woche</h2>
      {aufgaben.length === 0 ? <p className="dwo-nichts">{leerText ?? "Diese Woche ist nichts zu entscheiden."}</p> : null}
      <ul className="dwo-ablauf">
        {aufgaben.map((aufgabe) => (
          <li key={aufgabe.id} className={`is-${aufgabe.stand}`} data-testid={`wochen-aufgabe-${aufgabe.id}`} data-stand={aufgabe.stand}>
            <button type="button" onClick={aufgabe.oeffnen} disabled={!aufgabe.oeffnen}>
              <i aria-hidden="true" />
              <span>
                {aufgabe.titel}
                <small>{aufgabe.hinweis}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="dwo-mittelteil">{children}</div>

      {nichtsTun ? (
        <div data-bauchbinde-frei className="dwo-nix">
          <b>Wenn du nichts tust</b>
          <div>
            {nichtsTun.bild ? <OptimizedMediaImage className="dwo-nix__bild" src={nichtsTun.bild} alt="" fallbackLabel="A" loading="eager" /> : null}
            <p>„{nichtsTun.satz}“</p>
          </div>
        </div>
      ) : null}

      {mitspieler.map((m) => (
        <div key={m.id} className={`dwo-mit is-${m.status}`} data-testid="wochen-mitspieler">
          {m.logo ? <OptimizedMediaImage className="dwo-mit__logo" src={m.logo} alt="" fallbackLabel="?" /> : null}
          <span>
            <b>{m.titel}</b>
            <small>{m.text}</small>
          </span>
        </div>
      ))}

      {kiKnopf ? (
        <button type="button" className="dwo-kn" onClick={kiKnopf.onClick} disabled={kiKnopf.gesperrt || laeuft || knopf.art !== "weiter"}>
          {kiKnopf.label ?? "Die KI soll das machen"}
        </button>
      ) : null}
      {kiKnopf?.satz && knopf.art === "weiter" ? (
        <p className="dwo-kisatz" data-testid="wochen-ki-satz">
          {kiKnopf.satz}
        </p>
      ) : null}
      {fehler ? <p className="dwo-fehler" role="alert">{fehler}</p> : null}
      <button
        type="button"
        className={`dwo-haupt${knopf.art === "warten" ? " is-leise" : ""}`}
        data-testid="wochen-knopf"
        data-art={knopf.art}
        onClick={onKnopf}
        disabled={laeuft || knopf.art === "gesperrt"}
      >
        {knopf.label}
      </button>
    </aside>
  );
}
