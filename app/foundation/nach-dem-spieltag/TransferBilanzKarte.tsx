"use client";

/**
 * KARTE „TRANSFER-BILANZ" auf „Nach dem Spieltag" (07.12.), nur an Spieltag 10 (Halbzeit) und 20 (Ende) und nur fuer das aktive Team.
 * Vorlage: public/mockups/transfer-bilanz-vorstand-07-12.html (Ansicht „Meldung und Karte"). Liest den gebuchten Datensatz
 * (`seasonState.transferBilanzen`), rechnet nichts. Ohne Neuzugang oder ohne Bilanz zeigt die Seite nichts.
 */
import type { CSSProperties } from "react";

import { getClassColorToken } from "@/app/foundation/classVisuals";
import { BcIcon } from "@/components/foundation/broadcast";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { transferBilanzFuerAnlass } from "@/lib/board/transfer-bilanz-ziel";
import { transferBilanzAnlassFuer, TRANSFER_BILANZ_STUFEN_WORT } from "@/lib/board/transfer-bilanz";
import { vorzeichen } from "@/lib/board/transfer-bilanz-texte";

const FARBE: Record<string, string> = { yellow: "var(--bereich-soc)", blue: "var(--bereich-men)", green: "var(--bereich-spe)", red: "var(--bereich-pow)" };
const de = (x: number, nk = 1) => x.toFixed(nk).replace(".", ",");

export default function TransferBilanzKarte({
  gameState,
  teamId,
  matchdayId,
  onOeffne,
}: {
  gameState: GameState;
  teamId: string;
  matchdayId: string;
  onOeffne?: () => void;
}) {
  const anlass = transferBilanzAnlassFuer(gameState, matchdayId);
  if (!anlass) return null;
  const b = transferBilanzFuerAnlass(gameState, teamId, anlass);
  if (!b || b.zeilen.length === 0) return null;
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const zeigen = b.zeilen.slice(0, 6);
  return (
    <section className="nds-tb" data-testid="nds-transfer-bilanz" aria-label="Transfer-Bilanz des Vorstands">
      <header>
        <BcIcon name="bank" />
        <h3>{anlass === "halbzeit" ? "Transfer-Bilanz zur Halbzeit" : "Schlussbilanz der Neuzugänge"}</h3>
        <span className={`nds-tb__st u${b.gesamt.stufe}`}>{TRANSFER_BILANZ_STUFEN_WORT[b.gesamt.stufe]}</span>
      </header>
      <p>
        Der Vorstand bewertet {b.zeilen.length === 1 ? "deinen" : "deine"} <b>{b.zeilen.length === 1 ? "Neuzugang" : `${b.zeilen.length} Neuzugänge`}</b>: {b.gesamt.einsaetze} Einsätze, {de(b.gesamt.pp, 1)} PP, Wertzuwachs{" "}
        <b className={b.gesamt.wertzuwachs > 0 ? "plus" : b.gesamt.wertzuwachs < 0 ? "minus" : ""}>{vorzeichen(b.gesamt.wertzuwachs, 2)} C</b>.
      </p>
      <div className="nds-tb__reihe">
        {zeigen.map((z) => {
          const p = spieler.get(z.playerId);
          const bild = p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null;
          return (
            <span key={z.playerId} style={{ "--kf": FARBE[getClassColorToken(z.className) ?? ""] ?? "#9aa7ba" } as CSSProperties} title={z.playerName}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {bild ? <img src={bild} alt="" /> : null}
              <em>
                <b>{z.playerName.replace(/^Blood Cook /, "")}</b>
                <i className={`nds-tb__st u${z.stufe}`}>{TRANSFER_BILANZ_STUFEN_WORT[z.stufe]}</i>
              </em>
            </span>
          );
        })}
      </div>
      {onOeffne ? (
        <button type="button" onClick={onOeffne}>
          Bilanz ansehen
        </button>
      ) : null}
    </section>
  );
}
