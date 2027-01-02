"use client";

/**
 * DAS GESPRAECH NACH EINER KARTE (Regel `kartenStrafen`, Skizze `strafen-persoenlichkeit-29-12/skizze-gespraech.png`): der Brief auf dem
 * Platz `karte` als eigene Seite. Links wer, in der Mitte die vier Antworten, rechts worum es geht. Gebucht wird wie jeder Brief.
 */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import GrossesPortraet from "@/app/foundation/spielerprofil/GrossesPortraet";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState, KartenAntwort, Player, Team } from "@/lib/data/olyDataTypes";
import { istOffen } from "@/lib/ereignisse/buch";
import { folgenMarkenVon } from "@/lib/ereignisse/texte";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";
import { pronomen } from "@/lib/text/pronomen";

import HausregelSchalter from "./HausregelSchalter";
import { antwortHinweis, antwortTitel, geld, HALTUNG_KOPF, KARTE_NAME, kartenLage, karteVon, REAKTION, strafeErklaerung, ZITAT } from "./karten-modell";
import "@/components/foundation/broadcast/broadcast.css";
import "./gespraech.css";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { useZuBeiTeamseite } from "@/app/foundation/verhandlung/use-zu-bei-teamseite";

export default function KartenGespraechFenster({
  eintrag,
  gameState,
  spieler,
  team,
  wappen,
  schreibgeschuetzt,
  onAntwort,
  onClose,
}: {
  eintrag: EreignisEintrag;
  gameState: GameState;
  spieler: Player;
  team: Team | null;
  wappen: string | null;
  schreibgeschuetzt: boolean;
  onAntwort: (eintragId: string, optionId: string) => unknown;
  onClose: () => void;
}) {
  const offen = istOffen(eintrag);
  const [wahl, setWahl] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      // Die Seite liegt ueber allem: keine Taste darf darunter „Weiter“ oder das Postfach bedienen.
      e.stopPropagation();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [onClose]);
  useZuBeiTeamseite(onClose);

  const lage = kartenLage(gameState, eintrag, spieler);
  const haltung = karteVon(eintrag)?.haltung ?? "normal";
  if (typeof document === "undefined" || !lage) return null;

  const p = pronomen(spieler);
  const optionen = eintrag.optionen ?? [];
  const bisSpieltag = eintrag.fristSpieltage == null ? null : eintrag.spieltag + eintrag.fristSpieltage;
  const gegeben = eintrag.antwort?.optionId as KartenAntwort | undefined;
  const alter = alterVonSpieler(gameState, spieler.id);
  const bild = getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath);
  const standard = lage.gebucht === "spieler" ? `${p.er} zahlt selbst` : "der Klub zahlt";

  async function sende() {
    if (!wahl) return;
    setLaeuft(true);
    setFehler(false);
    const ergebnis = (await onAntwort(eintrag.id, wahl)) as { ok?: boolean } | undefined;
    if (ergebnis && ergebnis.ok === false) setFehler(true);
    setLaeuft(false);
  }

  const zeilen: Array<{ label: string; wert: string; schlecht?: boolean; tipp?: string[] }> = [
    { label: KARTE_NAME[lage.art], wert: geld(lage.strafeCent), schlecht: true, tipp: strafeErklaerung(lage) },
    { label: "Karten in der Saison", wert: String(lage.kartenSaison) },
    { label: "Strafen in der Saison", wert: geld(lage.strafenSaisonCent) },
    ...(lage.gehalt != null ? [{ label: "Gehalt je Saison", wert: `${lage.gehalt.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C` }] : []),
    ...(lage.gesperrt ? [{ label: "Gesperrt", wert: "1 Spieltag", schlecht: true }] : []),
    { label: "Moral", wert: String(lage.moral), schlecht: lage.moral < 40 },
  ];

  return createPortal(
    <div className="bc gz gz-karte" role="dialog" aria-modal="true" aria-label={`Strafe für ${spieler.name}`} data-testid="karten-gespraech">
      <header className="gz-kopf">
        <TeamLink id={team?.teamId} als="span" className="durch-link"><OptimizedMediaImage src={wappen} alt={team?.name ?? ""} className="gz-wappen" fallback={<span />} /></TeamLink>
        <div>
          <small>Nach Spieltag {eintrag.spieltag - 1}</small>
          <h2>Strafe für <SpielerLink id={spieler.id} als="span">{spieler.name}</SpielerLink></h2>
        </div>
        <div className="gz-spaeter">
          <button type="button" onClick={onClose} data-testid="gespraech-schliessen">
            {offen ? "Später" : "Fertig"}
          </button>
          {offen && bisSpieltag != null ? <small>Offen bis Spieltag {bisSpieltag}</small> : null}
        </div>
      </header>

      <aside className="gz-wer">
        <div className="gz-portraet">
          <SpielerLink id={spieler.id} als="span" className="durch-link"><GrossesPortraet className="gz-gross" ersatzKlasse="gz-gross gz-ersatz" url={bild} name={spieler.name} testId="gespraech-portraet" /></SpielerLink>
          <div className="gz-name">
            <b><SpielerLink id={spieler.id} als="span">{spieler.name}</SpielerLink></b>
            <span>{[spieler.className, alter != null ? `${alter} Jahre` : null].filter(Boolean).join(", ")}</span>
          </div>
        </div>
        <p className="gz-art">
          <b>{HALTUNG_KOPF[haltung]}</b>
        </p>
        {/* Nach der Antwort passt der erste Satz nicht mehr; was folgt, steht in der Mitte. */}
        {offen ? <blockquote>{ZITAT[haltung]}</blockquote> : null}
      </aside>

      <main className="gz-mitte">
        <h3>{offen ? `Was sagst du ${p.ihm}?` : "Deine Antwort"}</h3>
        {offen ? (
          <>
            <div className="gz-optionen" role="radiogroup" aria-label="Antworten">
              {optionen.map((o) => {
                const id = o.id as KartenAntwort;
                const klub = karteVon(eintrag, o.id)?.zahler === "klub";
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={wahl === o.id}
                    className={`gz-option gz-preis${wahl === o.id ? " gz-gewaehlt" : ""}`}
                    onClick={() => setWahl(o.id)}
                    disabled={schreibgeschuetzt || laeuft}
                    data-bc-tip={antwortHinweis(id, spieler, lage.strafeCent)}
                    data-testid={`gespraech-option-${o.id}`}
                  >
                    <span>
                      <b>{antwortTitel(id, spieler)}</b>
                      <small>{`${p.Er} ${REAKTION[id][haltung]}`}</small>
                    </span>
                    <span className="gz-kostet">{klub ? `Klub ${geld(lage.strafeCent)}` : `${p.Er} ${geld((id === "klubstrafe" ? 2 : 1) * lage.strafeCent)}`}</span>
                  </button>
                );
              })}
            </div>
            <footer>
              <span data-testid="gespraech-ohne-antwort">
                {fehler
                  ? "Das hat nicht geklappt. Schließe das Gespräch und öffne es noch einmal."
                  : `Ohne Antwort gilt die Hausregel: ${standard}.`}
              </span>
              <button type="button" className="gz-ok" onClick={() => void sende()} disabled={!wahl || laeuft || schreibgeschuetzt} data-testid="gespraech-antworten">
                So machen wir es
              </button>
            </footer>
          </>
        ) : (
          <div className="gz-ergebnis" data-testid="gespraech-ergebnis">
            <div className="gz-option gz-ohne-folge gz-gewaehlt">
              <span>
                <b>{gegeben ? antwortTitel(gegeben, spieler) : "Keine Antwort"}</b>
                {gegeben ? <small>{antwortHinweis(gegeben, spieler, lage.strafeCent)}</small> : null}
              </span>
            </div>
            <h4>{eintrag.antwort?.von === "frist" ? "Die Frist ist abgelaufen, es galt die Hausregel" : "Das ist passiert"}</h4>
            <div className="gz-marken">
              {eintrag.antwort?.wirkung.length ? (
                folgenMarkenVon(eintrag.antwort.wirkung).map((m) => (
                  <i key={m.text} className={`gz-marke-${m.ton}`}>
                    {m.text}
                  </i>
                ))
              ) : (
                <span>Nichts hat sich geändert.</span>
              )}
            </div>
          </div>
        )}
        <div className="gz-hausregel">
          <HausregelSchalter teamId={eintrag.teamId} />
          <small>{offen ? "Gilt auch für diese Karte, solange du nicht geantwortet hast." : "Gilt für die nächsten Karten."}</small>
        </div>
      </main>

      <aside className="gz-worum">
        <section className="gz-block">
          <h3>Worum es geht</h3>
          {zeilen.map((z) => (
            <div key={z.label} className={`gz-zeile${z.tipp ? " gz-mit-tipp" : ""}`} tabIndex={z.tipp ? 0 : undefined}>
              <span>{z.label}</span>
              <strong className={z.schlecht ? "gz-schlecht" : ""}>{z.wert}</strong>
              {z.tipp ? (
                <div className="gz-erklaert" role="tooltip" data-testid="strafe-erklaerung">
                  <b>So entsteht die Strafe</b>
                  {z.tipp.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </section>
      </aside>
    </div>,
    document.body,
  );
}
