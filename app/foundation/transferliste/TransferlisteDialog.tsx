"use client";

import { frischVerlaengertText, istFrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { pronomen } from "@/lib/text/pronomen";
import { useEffect, useRef, useState } from "react";

import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { BcMoralGesicht } from "@/components/foundation/broadcast/BcMoralGesicht";
import type { GameState } from "@/lib/data/olyDataTypes";
import { preisText, transferlisteStandFuer } from "@/lib/foundation/transferliste-anzeige";
import { abloeseFuer } from "@/lib/market/abloese-modell";
import type { ListenVorschau } from "@/lib/market/listen-reaktion";
import { auslandsAngeboteFuer } from "@/lib/resolve/auslands-angebote";
import { gueltigerWunschpreis } from "@/lib/market/transferliste";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import "./transferliste.css";
import { SpielerLink } from "@/components/foundation/broadcast";

export type TransferlisteAktion = "setzen" | "preis" | "entfernen";

const FEHLER: Record<string, string> = {
  regel_aus: "Die Transferliste ist in diesem Spielstand nicht eingeschaltet.",
  spieler_nicht_im_team: "Der Spieler gehört nicht (mehr) zu diesem Team.",
  unverkaeuflich: "Der Spieler ist unverkäuflich.",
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

/** `gesicht`: Moralwert, dessen Gesichtsausdruck und Farbe die Reaktion zeigt (ohne Zahl). */
const REAKTION: Record<ListenVorschau["art"], { gesicht: number; wort: string; vorher: string; nachher: string }> = {
  gekraenkt: { gesicht: 15, wort: "gekränkt", vorher: "wäre gekränkt", nachher: "ist gekränkt" },
  erfreut: { gesicht: 85, wort: "erfreut", vorher: "würde sich freuen", nachher: "freut sich" },
  gelassen: { gesicht: 50, wort: "gelassen", vorher: "nimmt es gelassen", nachher: "nimmt es gelassen" },
};

/** „So nimmt er es auf“: vor dem Klick die Vorschau, danach der Stand. */
function ListenReaktionKasten({ vorschau, name, gender, gelistet }: { vorschau: ListenVorschau; name: string; gender?: string | null; gelistet: boolean }) {
  const r = REAKTION[vorschau.art];
  const punkte = `${vorschau.punkte > 0 ? "+" : "−"}${Math.abs(vorschau.punkte).toLocaleString("de-DE", { maximumFractionDigits: 1 })}`;
  const folge =
    vorschau.art === "gekraenkt"
      ? `Das sitzt auch noch einige Spieltage, wenn du ${pronomen(gender).ihn} wieder herunternimmst.`
      : vorschau.art === "erfreut"
        ? "Die Freude verfliegt, wenn länger nichts passiert."
        : "";
  return (
    <div className={`tl-reaktion is-${vorschau.art}`} data-testid="transferliste-reaktion" data-art={vorschau.art}>
      <BcMoralGesicht wert={r.gesicht} mitZahl={false} groesse={42} titel={r.wort} />
      <div>
        <b>
          {name} {gelistet ? r.nachher : r.vorher}
        </b>
        <span>
          {vorschau.warum.charAt(0).toUpperCase() + vorschau.warum.slice(1)} · Stimmung {punkte}. {folge}
        </span>
        {vorschau.unruhe > 0 ? (
          <span className="tl-unruhe">
            {vorschau.gelistet} von {vorschau.kader} {gelistet ? "stehen" : "stünden dann"} auf der Liste: die Kabine wird unruhig.
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** AUFSTAND (31.12.): wer sich wehren wird und wer an ihm haengt, VOR dem Klick. */
function AufstandWarnung({ aufstand, gameState, gender }: { aufstand: NonNullable<ListenVorschau["aufstand"]>; gameState: GameState; gender?: string | null }) {
  const p = pronomen(gender);
  const rebell = aufstand.typ === "rebell";
  return (
    <>
      <div className={`tl-aufstand is-${aufstand.typ}`} data-testid="transferliste-aufstand" data-typ={aufstand.typ}>
        <b>{rebell ? "Vorsicht, Wortführer" : `${p.Er} hängt am Klub`}</b>
        <span>
          {rebell
            ? `${p.Er} hat Gewicht in der Kabine und lässt sich nicht still abschieben. ${p.Er} wird gekränkt sein und kann sich wehren.`
            : `${p.Er} wird gekränkt sein und um ein Gespräch bitten.`}
        </span>
      </div>
      {aufstand.freunde.length ? (
        <div className="tl-freunde">
          <small>An {p.ihm} hängen</small>
          <ul>
            {aufstand.freunde.map((f) => {
              const s = gameState.players.find((x) => x.id === f.id);
              const bild = getPlayerPortraitBrowserUrl(f.id, s?.portraitUrl ?? null, s?.portraitPath ?? null);
              return (
                <li key={f.id}>
                  <SpielerLink id={f.id} als="span" className="durch-link"><OptimizedMediaImage src={bild} alt={f.name} className="tl-bild" width={96} height={96} /></SpielerLink>
                  <b><SpielerLink id={f.id} als="span">{f.name}</SpielerLink></b>
                  <span>{f.bund ? "Bund" : "Freund"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </>
  );
}

/**
 * DAS FENSTER ZUR TRANSFERLISTE (22.12., Chris: auf die Liste mit oder ohne Wunschpreis), von Profil, Kurzprofil und Teamansicht.
 * Anhaltspunkte sind Marktwert und die uebliche Abloese (mit der die KI-Klubs rechnen, wenn kein Preis genannt ist).
 */
export function TransferlisteDialog({
  gameState,
  playerId,
  onSchreiben,
  ladeVorschau,
  onClose,
}: {
  gameState: GameState;
  playerId: string;
  onSchreiben: (playerId: string, aktion: TransferlisteAktion, wunschpreis: number | null) => Promise<{ ok: boolean; reason: string | null }>;
  /** Wie nimmt der Spieler es auf? (Vom Server; `null` = in diesem Spielstand keine Reaktion.) */
  ladeVorschau?: (playerId: string) => Promise<ListenVorschau | null>;
  onClose: () => void;
}) {
  const stand = transferlisteStandFuer(gameState, playerId);
  const [eingabe, setEingabe] = useState(() => (stand?.wunschpreis != null ? alsEingabe(stand.wunschpreis) : ""));
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [vorschau, setVorschau] = useState<ListenVorschau | null>(null);

  // Nur einmal je Fenster (das Fenster hat je Spieler einen eigenen `key`).
  const lader = useRef(ladeVorschau);
  useEffect(() => {
    let weg = false;
    void lader.current?.(playerId).then((v) => {
      if (!weg) setVorschau(v);
    });
    return () => {
      weg = true;
    };
  }, [playerId]);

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

  const warnt = !stand.gelistet && vorschau?.aufstand?.typ === "rebell";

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
    else setFehler(istFrischVerlaengertGrund(ergebnis.reason) ? `${frischVerlaengertText(ergebnis.reason)}.` : FEHLER[ergebnis.reason ?? ""] ?? "Das hat nicht geklappt. Bitte noch einmal versuchen.");
  }

  const vorschlaege: Array<{ name: string; wert: number | null }> = [
    ...(ueblich != null ? [{ name: "Verkaufswert", wert: ueblich }] : []),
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
          <h3><SpielerLink id={spieler.id} als="span">{spieler.name}</SpielerLink></h3>
        </header>
        <dl className="tl-werte">
          <div>
            <dt>Marktwert</dt>
            <dd className="bc-t">{marktwert > 0 ? preisText(marktwert) : "—"}</dd>
          </div>
          <div title="Die Ablöse, mit der die KI-Klubs ohne Wunschpreis rechnen (Vertrag, Stärke, Nachfrage).">
            <dt>Verkaufswert heute</dt>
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
        {vorschau?.aufstand ? <AufstandWarnung aufstand={vorschau.aufstand} gameState={gameState} gender={spieler.gender} /> : null}
        {vorschau ? <ListenReaktionKasten vorschau={vorschau} gender={spieler.gender} name={spieler.name} gelistet={stand.gelistet} /> : null}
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
          <button type="submit" className={`tl-knopf is-haupt${warnt ? " is-trotzdem" : ""}`} disabled={laeuft} data-testid="transferliste-speichern">
            {stand.gelistet ? "Preis speichern" : warnt ? "Trotzdem auf die Liste" : "Auf die Liste setzen"}
          </button>
        </footer>
      </form>
    </div>
  );
}
