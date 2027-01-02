"use client";

/**
 * SPIELERPROFIL, REITER „LEISTUNG“ (diese Saison, Einsatz für Einsatz; Neubau 22.12.). Vorlage
 * `public/mockups/profilseiten-22-12/leistung.html`, Doku `docs/design/profilseiten-22-12.md`. Kopf mit neun Kacheln, links die
 * Tabelle, rechts Verlauf, Kader, Bereiche und Team mit/ohne. Die Daten kommen aus `baueSaisonLeistung`; nur Anzeige.
 */
import { useMemo, useState } from "react";

import { merkeSprung, springe, type ProfilMarke } from "@/lib/foundation/sprung";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { baueSaisonLeistung } from "@/lib/foundation/spielerprofil-leistung-saison";
import { pronomen } from "@/lib/text/pronomen";

import { leerText } from "../ausland-leer";
import { kategorieAchse } from "../bausteine";
import { ProfilKopf } from "../gemeinsam/ProfilKopf";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { AltSaisonAnsicht } from "./AltSaisonAnsicht";
import { EinsatzTabelle } from "./EinsatzTabelle";
import { baueKacheln } from "./kacheln";
import { BereichTafel, KaderTafel, MitOhneTafel } from "./SeitenTafeln";
import { VerlaufTafel } from "./VerlaufTafel";
import "./leistung.css";

export function TabLeistung({
  data,
  modell,
  onOpenPlayer,
  onOpenBestenliste,
  marke,
}: {
  /** Sprung-Karte: Filter bzw. aufzuklappender Spieltag. */
  marke?: ProfilMarke | null;
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  onOpenPlayer?: (playerId: string) => void;
  /** Öffnet die Bestenliste der Liga; fehlt er (z. B. im Draft), fehlt der Knopf. */
  onOpenBestenliste?: () => void;
}) {
  const kontext = useFoundationStateOptional();
  const betrachterTeamId = kontext?.activeManagerTeamId ?? null;
  const saveId = kontext?.activeSaveId ?? null;
  /** Gewählte frühere Saison (Nummer); `null` = die laufende. Gilt nur für den Spieler, für den sie gewählt wurde. */
  const [frueher, setFrueher] = useState<{ playerId: string; nummer: number } | null>(null);
  const gameState = modell.gameState;
  const leistung = useMemo(() => {
    if (!gameState || data.ausland) return null;
    // Aus dem Spielstand, nicht aus `data.disciplineValues`: unter Nebel stehen dort nur die fünf stärksten Disziplinen.
    const achsen = new Map(gameState.disciplines.map((d) => [d.id as string, kategorieAchse(d.category)] as const));
    return baueSaisonLeistung({
      gameState,
      playerId: data.playerId,
      betrachterTeamId,
      nebel: modell.nebel,
      nebelBreite: modell.nebelBreite,
      achseVon: (id) => achsen.get(id) ?? kategorieAchse(null),
      verletzungen: data.injuryHistoryRows,
    });
  }, [gameState, data, betrachterTeamId, modell.nebel, modell.nebelBreite]);

  const laufendNr = gameState ? Number(/(\d+)$/.exec(gameState.season.id)?.[1] ?? 0) : 0;
  const gewaehlt = frueher?.playerId === data.playerId && frueher.nummer < laufendNr ? frueher.nummer : null;
  const namen = new Map((gameState?.disciplines ?? []).map((d) => [d.id as string, d.name] as const));
  const label = (id: string) => {
    const bekannt = modell.disziplinLabel(id);
    return bekannt !== id ? bekannt : namen.get(id) ?? id;
  };
  const saisonWahl =
    laufendNr > 1 ? (
      <label className="spl-saisonwahl">
        Saison
        <select value={gewaehlt ?? laufendNr} onChange={(e) => setFrueher({ playerId: data.playerId, nummer: Number(e.target.value) })} data-testid="spielerprofil-leistung-saison">
          {Array.from({ length: laufendNr }, (_, i) => laufendNr - i).map((n) => (
            <option key={n} value={n}>
              {n === laufendNr ? `${n} (laufend)` : n}
            </option>
          ))}
        </select>
      </label>
    ) : null;

  if (gameState && gewaehlt != null) {
    return (
      <AltSaisonAnsicht
        data={data}
        modell={modell}
        gameState={gameState}
        saveId={saveId}
        betrachterTeamId={betrachterTeamId}
        saisonNr={gewaehlt}
        label={label}
        wahl={saisonWahl}
      />
    );
  }

  if (!gameState || !leistung) {
    return (
      <div className="spr-tab splg splg--leer" data-testid="spielerprofil-tab-leistung">
        <ProfilKopf data={data} modell={modell} kacheln={[]} />
        <section className="spl-tafel">
          {saisonWahl ? <header>{saisonWahl}</header> : null}
          <p className="splg-leer">{leerText(data)}</p>
        </section>
      </div>
    );
  }

  const achsen = new Map(gameState.disciplines.map((d) => [d.id as string, kategorieAchse(d.category)] as const));
  const achseVon = (id: string) => achsen.get(id) ?? kategorieAchse(null);
  const du = pronomen(data.gender);
  const aktuell = gameState.season.isCompleted ? null : gameState.season.currentMatchday ?? null;
  const saisonNr = /\d+/.exec(gameState.season.name ?? gameState.season.id)?.[0];
  const saisonName = saisonNr ? `Saison ${saisonNr}` : "Diese Saison";

  return (
    <div className="spr-tab splg" data-testid="spielerprofil-tab-leistung">
      <ProfilKopf data={data} modell={modell} kacheln={baueKacheln(leistung, data.name, label)} />
      <div className="spl-haupt">
        <EinsatzTabelle
          leistung={leistung}
          gameState={gameState}
          name={data.name}
          saisonName={saisonName}
          aktuellerSpieltag={aktuell}
          label={label}
          eignungsFeld={(id) => modell.liga?.disziplinen.get(id)}
          feldName={modell.liga?.name}
          verletzungen={data.injuryHistoryRows ?? []}
          leer={leerText(data)}
          onOpenBestenliste={onOpenBestenliste}
          wahl={saisonWahl}
          marke={marke}
          achseVon={achseVon}
          onFilterAus={() => merkeSprung(null)}
          onEignung={(disziplinId) => springe({ art: "profil", playerId: data.playerId, reiter: "disciplines", disziplinId })}
        />
        <div className="spl-rechts">
          <VerlaufTafel leistung={leistung} label={label} aktuellerSpieltag={aktuell} />
          <KaderTafel leistung={leistung} gameState={gameState} onOpenPlayer={onOpenPlayer} />
          <div className="spl-unten">
            <BereichTafel leistung={leistung} label={label} />
            <MitOhneTafel leistung={leistung} name={data.name} mit={`Mit ${du.ihm}`} ohne={`Ohne ${du.ihn}`} />
          </div>
        </div>
      </div>
    </div>
  );
}
