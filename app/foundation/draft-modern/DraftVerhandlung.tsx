"use client";

/**
 * DRAFT-PICK AM VERHANDLUNGSTISCH (Chris 24.12., Stempel `draftVerhandlung`, Doku `docs/regeln/draft-verhandlung.md`).
 *
 * Kein zweites Fenster: derselbe `VerhandlungsTisch` wie beim Kaufen und Verlängern. Der Server erkennt den laufenden Draft und rechnet
 * Vorschau und Buchung mit dem Draft-Preis als Ablöse (`/api/transfermarkt/buy`); hier werden nur die Anzeigedaten zusammengestellt.
 */
import { createPortal } from "react-dom";

import type { FoundationMarketV2ShellHostProps } from "@/app/foundation/transfermarkt-v2/FoundationMarketV2ShellHost";
import { MARKT_ACHSEN } from "@/lib/market/transfermarkt-sicht";
import VerhandlungsTisch from "@/app/foundation/transfermarkt-modern/VerhandlungsTisch";
import { kandidatSpanne } from "@/app/foundation/shared/mein-kader-daten";
import { einsatzlisteKulisseBild } from "@/lib/lineups/einsatzliste-kulisse-bild";
import { officialDisciplineWeightLabels, officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { mitWunschDerSpalte } from "@/lib/market/tisch-budget";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { wirkungMitKandidat } from "@/lib/market/transfermarkt-kaderstaerke";
import { spalteDisziplin, stufenKlasseFuerSichtWert, stufenKlasseFuer } from "@/lib/foundation/stufen-farbe";
import type { DraftKontext } from "./draft-kontext";
import { DraftSteckbriefSpalte } from "./DraftSteckbriefSpalte";
import "@/app/foundation/transfermarkt-modern/transfermarkt-modern.css";

export function DraftVerhandlungsTisch({
  k,
  hostProps,
  playerId,
  onSchliessen,
  onAbgeschlossen,
}: {
  k: DraftKontext;
  hostProps: FoundationMarketV2ShellHostProps;
  playerId: string;
  onSchliessen: () => void;
  onAbgeschlossen: () => void;
}) {
  const { gameState, activeSaveId, roomContext } = hostProps;
  const mein = k.ansicht.mein;
  const z = k.zeilenById.get(playerId);
  if (!mein || !z) return null;
  const { item, sicht } = z;
  const team = gameState.teams.find((t) => t.teamId === mein.teamId) ?? null;
  const kader = gameState.rosters.filter((r) => r.teamId === mein.teamId);
  const disziplinNamen = officialDisciplineWeightLabels as Record<string, string>;
  const eignung = sicht.disziplinen[k.disziplin];
  // Dieselbe Liga-Farbe wie in der Zeile im Draft-Brett.
  const eignungFarbe = stufenKlasseFuerSichtWert(eignung, spalteDisziplin(k.disziplin), k.stufenSchwellen);
  const umschichten = k.umschichten;
  // Am `body`, nicht in der Draft-Seite: deren Stile (`.drf .seg`, `.drf .dlg`) würden sonst die Knöpfe im Tisch abschneiden.
  return createPortal(
    <div className="tmk tmk-tisch-host" data-testid="draft-verhandlungs-tisch">
      <VerhandlungsTisch
        modus="kauf"
        draftPick
        achsen={MARKT_ACHSEN.map((x) => ({ label: x.toUpperCase(), anzeige: sicht.achsen[x].anzeige, exakt: sicht.achsen[x].exakt, stufe: stufenKlasseFuer(sicht.achsen[x].summe, x, k.stufenSchwellen) }))}
        draftSpalte={(steckbrief) => (
          <DraftSteckbriefSpalte steckbrief={steckbrief} note={k.scoutNoten?.get(playerId)} sicht={sicht} vorbereitung={k.vorbereitung} disziplinNamen={disziplinNamen} />
        )}
        saveId={activeSaveId}
        seasonId={gameState.season.id}
        teamId={mein.teamId}
        teamName={team?.name ?? team?.shortCode ?? ""}
        source={hostProps.readMetaSource}
        controlMode="manual"
        roomContext={roomContext}
        playerId={playerId}
        fit={item.fit ?? null}
        mercenary={Boolean(item.mercenary)}
        name={item.name}
        geschlecht={item.gender}
        klasse={item.className}
        rasse={item.race}
        bildUrl={k.portrait(playerId)}
        kulisseUrl={einsatzlisteKulisseBild(k.disziplin)}
        disziplinName={disziplinNamen[k.disziplin] ?? k.disziplin}
        eignungText={eignung ? <>Eignung <span className={eignungFarbe}>{eignung.text}</span> in {disziplinNamen[k.disziplin] ?? k.disziplin}</> : null}
        wirkungen={k.vorbereitung ? officialDisciplineWeightOrder.map((d) => wirkungMitKandidat(k.vorbereitung!, d, kandidatSpanne(sicht, d))) : []}
        disziplinNamen={disziplinNamen}
        cash={team?.cash ?? mein.kasse}
        teamGehalt={kader.reduce((summe, r) => summe + Math.max(0, r.salary ?? 0), 0)}
        kader={mein.kader}
        kaderMin={k.ansicht.regeln.minKader}
        gesperrtGrund={null}
        geld={mitWunschDerSpalte(baueGeldFreigabe(gameState, mein.teamId), mein.geld?.weicheGrenze ? mein.geld.empfohlen : null, mein.budget ? mein.budget.gehalt.ausgegeben : mein.gehaltTopf.ausgegeben)}
        onVorstandAktion={
          umschichten
            ? async (eingabe) =>
                eingabe.aktion === "umschichten" && eingabe.betrag != null
                  ? { reason: null, ...(await umschichten(eingabe.betrag)) }
                  : { ok: false, reason: null, meldung: "" }
            : null
        }
        darfVerwalten
        onSchliessen={onSchliessen}
        onAbgeschlossen={async () => onAbgeschlossen()}
      />
    </div>,
    document.body,
  );
}
