"use client";

import { useMemo } from "react";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { Tafel } from "./bausteine";
import { DisziplinenTafel } from "./karriere/Disziplinen";
import { KarriereKopf } from "./karriere/Kopf";
import { SaisonTabelle } from "./karriere/SaisonTabelle";
import { sichtZeilen } from "./karriere/sicht";
import { SpieltageTafel, StationenTafel, VerletzungenTafel } from "./karriere/Tafeln";
import { useKarriereDaten } from "./karriere/use-karriere-daten";
import { VerlaufTafel } from "./karriere/Verlauf";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import "./karriere/karriere.css";

/**
 * REITER „KARRIERE“ (22.12.), nach `public/mockups/karriereseite-22-12.html` (Doku `docs/design/karriereseite-22-12.md`):
 * Laufbahn gesamt, eine Zeile je Saison mit allem, was gespeichert ist, darunter Verlauf, Disziplinen, Verletzungen und Stationen.
 * In der ersten Saison steht statt des Verlaufs „Spieltag für Spieltag“. Fehlt ein Wert, steht „–“, nie 0.
 */
export function TabKarriere({ data, modell, charakterReiter = false }: { data: PlayerDetailDrawerData; modell?: SpielerprofilModell; charakterReiter?: boolean }) {
  const { daten, fehler } = useKarriereDaten(data.playerId);
  const staerkeVerdeckt = Boolean(modell?.nebel || modell?.spannen);
  const alterVerdeckt = Boolean(modell && modell.gameState && modell.alter == null);
  const gehaltVerdeckt = data.attributeVisibility !== "exact";
  const zeilen = useMemo(
    () =>
      daten
        ? sichtZeilen(daten.zeilen, {
            staerkeVerdeckt,
            alterVerdeckt,
            gehaltVerdeckt,
            marktwertSpanne: (wert, laeuft) => modell?.marktwertSpanneSaison(wert, laeuft) ?? null,
          })
        : [],
    [daten, staerkeVerdeckt, alterVerdeckt, gehaltVerdeckt, modell],
  );

  if (!daten) {
    return (
      <div className="spr-tab kr is-laden" data-testid="spielerprofil-tab-karriere">
        <Tafel titel="Karriere">
          <div className="kr-leer" data-testid="karriere-laden">
            {fehler ?? "Die Laufbahn wird geladen …"}
          </div>
        </Tafel>
      </div>
    );
  }

  const stationen = daten.stationen.map((s) => (s.gehaltText && !gehaltVerdeckt ? { ...s, zusatz: [s.zusatz, s.gehaltText].filter(Boolean).join(" · ") } : { ...s, gehaltText: null }));
  // Erste Saison: es gibt noch nichts zu vergleichen.
  const erste = new Set(zeilen.map((z) => z.saisonNr)).size <= 1;
  // Die Geschichte steht in der ersten Saison hier, danach im Reiter Charakter (fehlt dieser, bleibt sie hier).
  const geschichte = daten.ersteSaison || !charakterReiter ? (daten.geschichte ?? data.flavorDe) : null;

  return (
    <div className={`spr-tab kr${erste ? " is-erste" : ""}`} data-testid="spielerprofil-tab-karriere">
      <KarriereKopf data={data} daten={daten} zeilen={zeilen} alter={modell?.alter ?? zeilen[zeilen.length - 1]?.alter ?? null} />
      <Tafel
        titel="Saison für Saison"
        klein={zeilen.length === 1 ? (zeilen[0]!.laeuft ? "die laufende Saison" : undefined) : "neueste oben · unterstrichen ist der Bestwert der Laufbahn"}
        rechts={<span className="kr-schild">Alle Spieler · beide Ligen</span>}
        testId="spielerprofil-karriere-tabelle-saisons"
        className="kr-tabelle"
      >
        <SaisonTabelle daten={daten} zeilen={zeilen} verdecktStaerke={staerkeVerdeckt} />
      </Tafel>
      {erste ? <SpieltageTafel daten={daten} /> : null}
      <div className={`kr-unten${erste ? (geschichte ? " is-vier" : " is-drei") : geschichte ? " is-fuenf" : ""}`}>
        {erste ? null : <VerlaufTafel zeilen={zeilen} />}
        <DisziplinenTafel daten={daten} zeilen={zeilen} />
        <VerletzungenTafel daten={daten} zeilen={zeilen} />
        <StationenTafel daten={{ ...daten, stationen }} mitMedaillen={erste} />
        {geschichte ? (
          <Tafel titel="Geschichte" testId="spielerprofil-geschichte" className="kr-story" koerperClass="kr-scroll">
            <div className="spr-story">{geschichte}</div>
          </Tafel>
        ) : null}
      </div>
    </div>
  );
}
