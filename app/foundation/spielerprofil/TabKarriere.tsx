"use client";

import { NamenText } from "@/app/foundation/shared/NamenText";
import { KlassenwechselListe } from "@/app/foundation/spielerprofil/karriere/Klassenwechsel";
import { useMemo } from "react";

import { LeidenAkte } from "@/components/foundation/leiden";
import { VerletzungsSchadenAkte } from "@/components/foundation/verletzung/VerletzungsSchadenAkte";
import { potenzialSaetzeFuer, verletzungsSchaedenFuer } from "@/lib/verletzung/verletzungs-schaden-anzeige";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { leidenAnsichtFuer } from "@/lib/leiden/leiden-ansicht";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { summe } from "@/lib/foundation/spielerprofil-karriere-anzeige";
import { Tafel } from "./bausteine";
import { AwardsTafel } from "./karriere/AwardsTafel";
import { DisziplinenTafel } from "./karriere/Disziplinen";
import { KarriereKopf } from "./karriere/Kopf";
import { SaisonTabelle } from "./karriere/SaisonTabelle";
import { sichtZeilen } from "./karriere/sicht";
import { useKarriereDaten } from "./karriere/use-karriere-daten";
import { VerlaufTafel } from "./karriere/Verlauf";
import { VerletzungenTafel } from "./karriere/Verletzungen";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import "./karriere/karriere.css";

/** Bis zu so vielen Saisons ist die Tabelle kurz: dann stehen die Disziplinen links über die ganze Höhe und die Awards groß. */
export const HOCH_BIS_SAISONS = 3;

/**
 * Raster unter der Tabelle. „hoch“: links die Disziplinen, rechts Verlauf, darunter Awards. „breit“: alles nebeneinander.
 * Verletzungen und Geschichte bekommen nur dann eine Spalte, wenn es sie gibt.
 */
export function unterenRaster(hoch: boolean, verletzungen: boolean, geschichte: boolean, klassen = false): { gridTemplateColumns: string; gridTemplateRows: string; gridTemplateAreas: string } {
  const zusatz = [verletzungen ? "verl" : null, klassen ? "klassen" : null, geschichte ? "story" : null].filter(Boolean) as string[];
  if (hoch) {
    const spalten = ["29em", "minmax(0, 1fr)", ...zusatz.map(() => "minmax(0, 21em)")];
    const oben = ["disz", "verlauf", ...zusatz.map(() => "verlauf")].join(" ");
    const unten = ["disz", "awards", ...zusatz].join(" ");
    return { gridTemplateColumns: spalten.join(" "), gridTemplateRows: "15.5em minmax(0, 1fr)", gridTemplateAreas: `"${oben}" "${unten}"` };
  }
  const basis = verletzungen ? ["1.1fr", "1.24fr", "1.78fr"] : ["1.3fr", "1.3fr", "2.3fr"];
  const spalten = [...basis, ...zusatz.map(() => "0.8fr")].map((x) => `minmax(0, ${x})`);
  return { gridTemplateColumns: spalten.join(" "), gridTemplateRows: "minmax(0, 1fr)", gridTemplateAreas: `"${["verlauf", "disz", "awards", ...zusatz].join(" ")}"` };
}

/**
 * REITER „KARRIERE“ (23.12.), nach `public/mockups/karriereseite-23-12.html` (Doku `docs/design/karriereseite-23-12.md`):
 * Kopf mit dem Weg, eine Zeile je Saison, darunter Verlauf, Disziplinen, Awards und (falls vorhanden) Verletzungen.
 * Die Awards ersetzen den früheren Reiter „Awards“. Fehlt ein Wert, steht „–“, nie 0.
 */
export function TabKarriere({ data, modell, charakterReiter = false }: { data: PlayerDetailDrawerData; modell?: SpielerprofilModell; charakterReiter?: boolean }) {
  const { daten, fehler } = useKarriereDaten(data.playerId);
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const staerkeVerdeckt = Boolean(modell?.nebel || modell?.spannen);
  const alterVerdeckt = Boolean(modell && modell.gameState && modell.alter == null);
  const gehaltVerdeckt = data.attributeVisibility !== "exact";
  const staerkeSpanne = modell?.spannen?.staerke ?? null;
  const zeilen = useMemo(
    () =>
      daten
        ? sichtZeilen(daten.zeilen, {
            staerkeVerdeckt,
            alterVerdeckt,
            gehaltVerdeckt,
            staerkeSpanne,
            marktwertSpanne: (wert, laeuft) => modell?.marktwertSpanneSaison(wert, laeuft) ?? null,
          })
        : [],
    [daten, staerkeVerdeckt, alterVerdeckt, gehaltVerdeckt, staerkeSpanne, modell],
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

  const hoch = new Set(zeilen.map((z) => z.saisonNr)).size <= HOCH_BIS_SAISONS;
  const fremd = Boolean(modell?.fremdesTeam || modell?.nebel || data.attributeVisibility !== "exact");
  // Leiden stehen mit den Verletzungen: Anlass, Wirkung und Behandlung im Klartext.
  const mitLeiden = leidenAnsichtFuer(modell?.gameState, data.playerId, betrachterTeamId).art !== "nichts";
  const schaeden = verletzungsSchaedenFuer(modell?.gameState, data.playerId, betrachterTeamId);
  const potenzialSaetze = potenzialSaetzeFuer(modell?.gameState, data.playerId, betrachterTeamId);
  const mitSchaden = schaeden.length > 0 || potenzialSaetze.length > 0;
  const mitVerletzungen = daten.verletzungen.length > 0 || mitLeiden || mitSchaden;
  // Die Geschichte steht im Reiter Charakter; nur wenn es den nicht gibt, hier.
  const geschichte = charakterReiter ? null : (daten.geschichte ?? data.flavorDe);
  const heute = daten.weg[daten.weg.length - 1];
  const klassenWechsel = data.classHistory.filter((e) => e.reason === "klassen_ausgleich");

  return (
    <div className="spr-tab kr" data-testid="spielerprofil-tab-karriere">
      <KarriereKopf data={data} daten={daten} alter={modell?.alter ?? zeilen[zeilen.length - 1]?.alter ?? null} />
      <Tafel
        titel="Saison für Saison"
        klein={zeilen.length === 1 ? (zeilen[0]!.laeuft ? "die laufende Saison" : undefined) : "neueste oben · unterstrichen ist der Bestwert der Laufbahn"}
        rechts={<span className="kr-schild">Alle Spieler · beide Ligen</span>}
        testId="spielerprofil-karriere-tabelle-saisons"
        className="kr-tabelle"
      >
        <SaisonTabelle daten={daten} zeilen={zeilen} staerkeFeld={modell?.staerkeFelder?.absolut} />
      </Tafel>
      <div className={`kr-unten ${hoch ? "is-hoch" : "is-breit"}`} style={unterenRaster(hoch, mitVerletzungen, Boolean(geschichte), klassenWechsel.length > 0)} data-testid="karriere-unten">
        <VerlaufTafel zeilen={zeilen} spieltage={daten.spieltage} gewertet={daten.gewerteterSpieltag} vertragBis={heute?.vertragBis ?? null} fremd={fremd} gross={hoch} wechsel={daten.wechsel} />
        <DisziplinenTafel daten={daten} zeilen={zeilen} />
        <AwardsTafel playerId={data.playerId} name={data.name} geschlecht={data.gender} sds={summe(zeilen, (z) => z.sds).wert} zeilen={hoch ? 2 : 3} />
        {mitVerletzungen ? <VerletzungenTafel daten={daten} zeilen={zeilen} leiden={mitLeiden || mitSchaden ? (
          <>
            <VerletzungsSchadenAkte schaeden={schaeden} saetze={potenzialSaetze} />
            {mitLeiden ? <LeidenAkte gameState={modell?.gameState} playerId={data.playerId} viewerTeamId={betrachterTeamId} /> : null}
          </>
        ) : undefined} /> : null}
        {klassenWechsel.length ? (
          <Tafel titel="Klassenwechsel" testId="spielerprofil-klassen" className="kr-klassen-tafel" koerperClass="kr-scroll">
            <KlassenwechselListe eintraege={klassenWechsel} />
          </Tafel>
        ) : null}
        {geschichte ? (
          <Tafel titel="Geschichte" testId="spielerprofil-geschichte" className="kr-story" koerperClass="kr-scroll">
            <div className="spr-story"><NamenText text={geschichte} selbstId={data.playerId} /></div>
          </Tafel>
        ) : null}
      </div>
    </div>
  );
}
