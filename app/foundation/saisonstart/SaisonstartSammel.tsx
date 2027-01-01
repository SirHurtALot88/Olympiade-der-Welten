"use client";

/**
 * SAISONSTART-SAMMELSCHRITT (25.12.): „Verein“ bzw. „Mannschaft“ in einem Fenster. Je Wahl eine Zeile mit Stand, Vorschlag und einem Satz
 * Grund; „Alle Vorschläge übernehmen“ nimmt alle offenen auf einmal. Derselbe Baustein dient als Fenster (über den „Weiter“-Knopf) und als
 * Halt vor der Arena.
 */
import { useEffect, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  SAISONSTART_SCHRITT_TITEL,
  SAISONSTART_TITEL,
  SAISONSTART_WAHLEN,
  saisonstartEmpfehlung,
  saisonstartStand,
  saisonstartStandText,
  type SaisonstartEmpfehlung,
  type SaisonstartSchritt,
  type SaisonstartWahl,
} from "@/lib/foundation/saisonstart-wahlen";

import "./saisonstart.css";

export type SaisonstartUebernehmenFn = (empfehlung: SaisonstartEmpfehlung, teamId: string) => Promise<{ ok: boolean; meldung: string }>;

export default function SaisonstartSammel({
  schritt,
  gameState,
  teamId,
  onUebernehmen,
  onSelbstWaehlen,
  onSchliessen,
}: {
  schritt: SaisonstartSchritt;
  gameState: GameState;
  teamId: string;
  onUebernehmen: SaisonstartUebernehmenFn;
  onSelbstWaehlen: (art: SaisonstartWahl) => void;
  /** Fehlt beim Halt vor der Arena: dort geht es erst weiter, wenn alles gewählt ist. */
  onSchliessen?: () => void;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    if (!onSchliessen) return;
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") onSchliessen();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [onSchliessen]);

  const zeilen = SAISONSTART_WAHLEN[schritt]
    .map((art) => ({ art, stand: saisonstartStand(gameState, teamId, art) }))
    .filter((z) => z.stand !== "entfaellt")
    .map((z) => ({ ...z, standText: saisonstartStandText(gameState, teamId, z.art), empfehlung: z.stand === "offen" ? saisonstartEmpfehlung(gameState, teamId, z.art) : null }));
  const offene = zeilen.filter((z) => z.empfehlung);
  // Das Training geht nie im Paket mit (Chris, 01.01.): wer es übersieht, trainiert ungewollt nach Vorgabe.
  const imPaket = offene.filter((z) => z.art !== "training");

  async function uebernehmen(liste: SaisonstartEmpfehlung[]) {
    if (laeuft) return;
    setLaeuft(true);
    setFehler(null);
    for (const empfehlung of liste) {
      const r = await onUebernehmen(empfehlung, teamId);
      if (!r.ok) {
        setFehler(`${SAISONSTART_TITEL[empfehlung.art]}: ${r.meldung || "Das hat nicht geklappt."}`);
        break;
      }
    }
    setLaeuft(false);
  }

  return (
    <div className="saisonstart-fenster" data-testid={`saisonstart-${schritt}`} role="dialog" aria-label={`Vor Spieltag 1: ${SAISONSTART_SCHRITT_TITEL[schritt]}`}>
      <div className="saisonstart-kopf">
        Vor Spieltag 1 · {SAISONSTART_SCHRITT_TITEL[schritt]}
        <small>{offene.length > 0 ? `${offene.length} noch offen` : "alles gewählt"}</small>
      </div>
      <div className="saisonstart-zeilen">
        {zeilen.map((z) => (
          <div className="saisonstart-zeile" key={z.art} data-testid={`saisonstart-zeile-${z.art}`} data-stand={z.stand}>
            <div className="saisonstart-was">
              <b>{SAISONSTART_TITEL[z.art]}</b>
              <span>Stand: {z.standText}</span>
            </div>
            <div className="saisonstart-vorschlag">
              {z.empfehlung ? (
                <>
                  <div>
                    Vorschlag: <b>{z.empfehlung.kurz}</b>
                  </div>
                  <p>{z.empfehlung.grund}</p>
                </>
              ) : (
                <div className="saisonstart-fertig">✓ erledigt</div>
              )}
            </div>
            <div className="saisonstart-knoepfe">
              {z.empfehlung ? (
                <button type="button" className="is-ja" disabled={laeuft} onClick={() => void uebernehmen([z.empfehlung!])} data-testid={`saisonstart-${z.art}-uebernehmen`}>
                  Übernehmen
                </button>
              ) : null}
              <button type="button" onClick={() => onSelbstWaehlen(z.art)} data-testid={`saisonstart-${z.art}-selbst`}>
                {z.empfehlung ? "Selbst wählen" : "Ändern"}
              </button>
            </div>
          </div>
        ))}
      </div>
      {fehler ? (
        <p className="saisonstart-fehler" role="status">
          {fehler}
        </p>
      ) : null}
      <div className="saisonstart-fuss">
        {imPaket.length > 0 ? (
          <button type="button" className="is-ja" disabled={laeuft} onClick={() => void uebernehmen(imPaket.map((z) => z.empfehlung!))} data-testid="saisonstart-alle">
            {laeuft ? "Speichert …" : "Alle Vorschläge übernehmen"}
          </button>
        ) : null}
        {onSchliessen ? (
          <button type="button" className={offene.length > 0 ? "" : "is-ja"} onClick={onSchliessen} data-testid="saisonstart-schliessen">
            {offene.length > 0 ? "Später" : "Fertig"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
