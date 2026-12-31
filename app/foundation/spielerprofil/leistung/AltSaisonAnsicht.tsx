"use client";

/** Reiter „Leistung“, frühere Saison: dieselben Kacheln und dieselbe Tabelle wie laufend. Lädt erst, wenn die Saison gewählt ist. */
import { useEffect, useState, type ReactNode } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { AltSaison } from "@/lib/foundation/spielerprofil-einsatz-saison-alt";

import { ProfilKopf } from "../gemeinsam/ProfilKopf";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { EinsatzTabelle } from "./EinsatzTabelle";
import { baueKacheln } from "./kacheln";
import { de } from "./teile";

export function AltSaisonAnsicht({
  data,
  modell,
  gameState,
  saveId,
  betrachterTeamId,
  saisonNr,
  label,
  wahl,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  gameState: GameState;
  saveId: string | null;
  betrachterTeamId: string | null;
  saisonNr: number;
  label: (id: string) => string;
  wahl: ReactNode;
}) {
  const [stand, setStand] = useState<{ fuer: string; daten: AltSaison | null; fehler: boolean }>({ fuer: "", daten: null, fehler: false });
  const anfrage = new URLSearchParams({
    saveId: saveId ?? "",
    playerId: data.playerId,
    seasonId: `season-${saisonNr}`,
    nebel: modell.nebel ? "1" : "0",
    nebelBreite: String(modell.nebelBreite),
    ...(betrachterTeamId ? { teamId: betrachterTeamId } : {}),
  }).toString();

  useEffect(() => {
    let abgebrochen = false;
    void (async () => {
      try {
        const antwort = await fetch(`/api/player/einsatz-saison?${anfrage}`, { cache: "no-store" });
        if (!antwort.ok) throw new Error("fehler");
        const daten = (await antwort.json()) as AltSaison;
        if (!abgebrochen) setStand({ fuer: anfrage, daten, fehler: false });
      } catch {
        if (!abgebrochen) setStand({ fuer: anfrage, daten: null, fehler: true });
      }
    })();
    return () => {
      abgebrochen = true;
    };
  }, [anfrage]);

  const aktuell = stand.fuer === anfrage ? stand : null;
  const daten = aktuell?.daten ?? null;
  const leistung = daten?.leistung ?? null;
  const saisonName = `Saison ${saisonNr}`;
  // Die Hochrechnung gibt es nur in der laufenden Saison.
  const kacheln = leistung ? baueKacheln(leistung, data.name, label).filter((k) => k.id !== "hochrechnung") : [];
  const hinweis = aktuell?.fehler
    ? "Diese Saison konnte nicht geladen werden."
    : !daten
      ? "Lädt …"
      : !leistung
        ? `Für ${saisonName} sind die einzelnen Einsätze nicht gespeichert.${daten.summe ? ` Bekannt sind nur die Summen: ${daten.summe.einsaetze} ${daten.summe.einsaetze === 1 ? "Einsatz" : "Einsätze"}, ${de(daten.summe.pp)} PP.` : ""}`
        : leistung.summe.einsaetze === 0
          ? `Kein Einsatz in ${saisonName}.`
          : null;

  return (
    <div className="spr-tab splg" data-testid="spielerprofil-tab-leistung">
      <ProfilKopf data={data} modell={modell} kacheln={hinweis ? [] : kacheln} />
      {hinweis || !leistung || !daten ? (
        <section className="spl-tafel" data-testid="spielerprofil-einsatz-alt">
          <header>
            <h2>{saisonName}, Einsatz für Einsatz</h2>
            {wahl}
          </header>
          <p className="splg-leer" data-testid="spielerprofil-einsatz-alt-hinweis">{hinweis}</p>
        </section>
      ) : (
        <EinsatzTabelle
          leistung={leistung}
          gameState={gameState}
          name={data.name}
          saisonName={saisonName}
          aktuellerSpieltag={null}
          label={label}
          // Das heutige Liga-Feld passt nicht zu damaligen Werten: Eignung ohne Vergleichsfeld.
          eignungsFeld={() => undefined}
          verletzungen={daten.verletzungen}
          leer=""
          wahl={wahl}
          abgeschlossen
        />
      )}
    </div>
  );
}
