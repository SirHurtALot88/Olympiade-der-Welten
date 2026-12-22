"use client";

import { useEffect, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { preisText, transferlisteStandFuer } from "@/lib/foundation/transferliste-anzeige";
import { abloeseFuer } from "@/lib/market/abloese-modell";
import { auslandsAngeboteFuer } from "@/lib/resolve/auslands-angebote";
import { gueltigerWunschpreis } from "@/lib/market/transferliste";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import "./transferliste.css";

export type TransferlisteAktion = "setzen" | "preis" | "entfernen";

const FEHLER: Record<string, string> = {
  regel_aus: "Die Transferliste ist in diesem Spielstand nicht eingeschaltet.",
  spieler_nicht_im_team: "Der Spieler gehört nicht (mehr) zu diesem Team.",
  unverkaeuflich: "Unverkäuflich: Project Suicide gibt Nula nie her.",
  not_available: "Dieses Team kannst du hier nicht steuern.",
};

/** Eingabe „12,5“ oder „12.5“ zu einer Zahl; leer = Preis offen. `undefined` = keine gueltige Zahl. */
export function wunschpreisAusEingabe(text: string): number | null | undefined {
  const roh = text.trim().replace(/\s*c$/i, "").replace(",", ".");
  if (roh === "") return null;
  const zahl = Number(roh);
  return gueltigerWunschpreis(zahl) ?? undefined;
}

const alsEingabe = (wert: number) => (Math.round(wert * 10) / 10).toLocaleString("de-DE", { maximumFractionDigits: 1, useGrouping: false });

/**
 * DAS FENSTER ZUR TRANSFERLISTE (22.12., Chris: auf die Liste mit oder ohne Wunschpreis), von Profil, Kurzprofil und Teamansicht.
 * Anhaltspunkte sind Marktwert und die uebliche Abloese (mit der die KI-Klubs rechnen, wenn kein Preis genannt ist).
 */
export function TransferlisteDialog({
  gameState,
  playerId,
  onSchreiben,
  onClose,
}: {
  gameState: GameState;
  playerId: string;
  onSchreiben: (playerId: string, aktion: TransferlisteAktion, wunschpreis: number | null) => Promise<{ ok: boolean; reason: string | null }>;
  onClose: () => void;
}) {
  const stand = transferlisteStandFuer(gameState, playerId);
  const [eingabe, setEingabe] = useState(() => (stand?.wunschpreis != null ? alsEingabe(stand.wunschpreis) : ""));
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onClose]);

  const spieler = gameState.players.find((p) => p.id === playerId);
  const roster = gameState.rosters.find((r) => r.playerId === playerId);
  if (!stand || !spieler || !roster) return null;

  // Im Browser fehlt das Marktwert-Buch: der gezeigte Wert kommt vom Server (`marktwertAnzeige`), dieselbe Zahl wie in der Vertragsliste.
  const marktwert = spieler.marktwertAnzeige?.von ?? marktwertFuer(gameState, spieler);
  const auslandBietet = Boolean(gameState.schattenWelt) && auslandsAngeboteFuer(gameState) === "neu";
  const abloese = abloeseFuer(gameState, spieler, roster, { ohneStempel: true, marktwert: spieler.marktwertAnzeige?.von });
  const ueblich = abloese && !abloese.abloesefrei ? abloese.richtpreis : null;
  const preis = wunschpreisAusEingabe(eingabe);
  const vielZuHoch = typeof preis === "number" && marktwert > 0 && preis > marktwert * 1.5;
  const guenstig = typeof preis === "number" && ueblich != null && preis < ueblich * 0.85;

  async function schreibe(aktion: TransferlisteAktion) {
    if (preis === undefined && aktion !== "entfernen") {
      setFehler("Bitte eine Zahl eingeben, zum Beispiel 12,5. Leer heißt: Preis offen.");
      return;
    }
    setLaeuft(true);
    setFehler(null);
    const ergebnis = await onSchreiben(playerId, aktion, preis ?? null);
    setLaeuft(false);
    if (ergebnis.ok) onClose();
    else setFehler(FEHLER[ergebnis.reason ?? ""] ?? "Das hat nicht geklappt. Bitte noch einmal versuchen.");
  }

  const vorschlaege: Array<{ name: string; wert: number | null }> = [
    ...(ueblich != null ? [{ name: "Üblich", wert: ueblich }] : []),
    ...(marktwert > 0 ? [{ name: "Marktwert", wert: marktwert }, { name: "+25 %", wert: marktwert * 1.25 }] : []),
    { name: "Preis offen", wert: null },
  ];

  return (
    <div className="tl-schleier" data-testid="transferliste-dialog" onClick={onClose}>
      <form
        className="tl-fenster bc"
        role="dialog"
        aria-modal="true"
        aria-label={`Transferliste: ${spieler.name}`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void schreibe(stand.gelistet ? "preis" : "setzen");
        }}
      >
        <header>
          <small>{stand.gelistet ? "Steht auf der Transferliste" : "Auf die Transferliste"}</small>
          <h3>{spieler.name}</h3>
        </header>
        <dl className="tl-werte">
          <div>
            <dt>Marktwert</dt>
            <dd className="bc-t">{marktwert > 0 ? preisText(marktwert) : "—"}</dd>
          </div>
          <div title="Die Ablöse, mit der die KI-Klubs ohne Wunschpreis rechnen (Vertrag, Stärke, Nachfrage).">
            <dt>Übliche Ablöse</dt>
            <dd className="bc-t">{abloese?.abloesefrei ? "ablösefrei" : ueblich != null ? preisText(ueblich) : "—"}</dd>
          </div>
        </dl>
        <label className="tl-eingabe">
          <span>Wunschpreis (freiwillig)</span>
          <span className="tl-feld">
            <input
              type="text"
              inputMode="decimal"
              autoFocus
              value={eingabe}
              placeholder="offen"
              onChange={(e) => setEingabe(e.target.value)}
              data-testid="transferliste-wunschpreis"
            />
            <b>C</b>
          </span>
        </label>
        <div className="tl-vorschlaege">
          {vorschlaege.map((v) => (
            <button key={v.name} type="button" onClick={() => setEingabe(v.wert == null ? "" : alsEingabe(v.wert))}>
              {v.name}
              {v.wert != null ? <em>{preisText(v.wert)}</em> : null}
            </button>
          ))}
        </div>
        <p className={`tl-hinweis${vielZuHoch ? " is-warn" : ""}`}>
          {vielZuHoch
            ? "Weit über dem Marktwert: die meisten Klubs werden nicht bieten."
            : guenstig
              ? "Günstig: das lockt mehr Klubs an."
              : preis === null
                ? "Ohne Preis bieten die Klubs nach ihrer eigenen Schätzung."
                : "Die Klubs rechnen mit deinem Preis."}{" "}
          KI-Klubs bieten in den Transferfenstern.{auslandBietet ? " Auslandsklubs melden sich bis zur Saisonmitte." : ""} Über jedes Angebot entscheidest du selbst.
        </p>
        {fehler ? <p className="tl-fehler">{fehler}</p> : null}
        <footer>
          {stand.gelistet ? (
            <button type="button" className="tl-knopf is-weg" disabled={laeuft} onClick={() => void schreibe("entfernen")} data-testid="transferliste-entfernen">
              Von der Liste nehmen
            </button>
          ) : null}
          <span style={{ flex: 1 }} />
          <button type="button" className="tl-knopf" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="tl-knopf is-haupt" disabled={laeuft} data-testid="transferliste-speichern">
            {stand.gelistet ? "Preis speichern" : "Auf die Liste setzen"}
          </button>
        </footer>
      </form>
    </div>
  );
}
