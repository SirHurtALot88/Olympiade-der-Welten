"use client";

import { gebuchteSiegPunkte } from "@/lib/foundation/siegpunkte-je-einsatz";
import { useMemo, useState } from "react";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import {
  baueDisziplinenModell,
  fasseZusammen,
  sortiereZeilen,
  type SortSchluessel,
} from "@/lib/foundation/spielerprofil-disziplinen-modell";
import type { NetzGruppeId } from "@/lib/foundation/disziplin-netz-modell";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { ProfilKopf } from "./gemeinsam/ProfilKopf";
import { disziplinText } from "./stufen-anzeige";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import { DisziplinNetz } from "./disziplinen/DisziplinNetz";
import { DisziplinTabelle, type Sortierung } from "./disziplinen/DisziplinTabelle";
import type { HoverKontext } from "./disziplinen/hover";
import { disziplinKacheln } from "./disziplinen/kacheln";
import { EignungTafel, KaderTafel } from "./disziplinen/RechteTafeln";
import "./disziplinen/disziplinen.css";

/**
 * Reiter „Disziplinen“ (Mockup `public/mockups/profilseiten-22-12/disziplinen.html`): Eignung und Erfolg in allen 20 Disziplinen, Netz der acht
 * Ecken, „Eignung in X“ und die Rangliste im Kader. Die Rechnung liegt React-frei in `lib/foundation/spielerprofil-disziplinen-modell.ts`,
 * das auch die Sichtbarkeit (Scouting-Nebel, Spannen) regelt. Reine Anzeige.
 */
export function TabDisziplinen({
  data,
  modell,
  startDisziplin,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  startDisziplin?: string | null;
}) {
  const kontext = useFoundationStateOptional();
  const aktivTeam = kontext?.activeManagerTeamId ?? null;
  const dm = useMemo(
    () =>
      baueDisziplinenModell({
        data,
        gameState: modell.gameState,
        nebel: modell.nebel,
        nebelBreite: modell.nebelBreite,
        spannen: modell.spannen,
        raenge: modell.raenge,
        liga: modell.liga,
        werte: modell.werte,
        eigen: Boolean(data.teamId && data.teamId === aktivTeam),
        bezugTeamId: aktivTeam,
        wertText: (id, wert) => disziplinText(modell, id, wert, 1),
      }),
    [data, modell, aktivTeam],
  );
  const zusammenfassung = useMemo(() => fasseZusammen(dm), [dm]);
  const [wahl, setWahl] = useState<string | null>(startDisziplin ?? null);
  const [ecke, setEcke] = useState<NetzGruppeId | null>(null);
  const [sortierung, setSortierung] = useState<Sortierung>({ k: "wert", umgekehrt: false });
  const ktx: HoverKontext = useMemo(() => {
    const gameState = modell.gameState;
    const spieltag = gameState?.matchdayState?.matchdayId ?? null;
    return {
      modell: dm,
      name: data.name,
      liga: modell.liga?.name ?? "Liga",
      teams: gameState?.teams.length ?? 0,
      siegPunkte: (slots, id) => (!gameState ? 2 : id ? gebuchteSiegPunkte(gameState, spieltag, id, slots) : siegPunkteFuer(gameState, spieltag, slots)),
    };
  }, [dm, data.name, modell.gameState, modell.liga]);
  const zeile = dm.zeilen.find((z) => z.id === wahl) ?? sortiereZeilen(dm.zeilen, "wert")[0] ?? null;
  const sortiere = (k: SortSchluessel) => setSortierung((s) => ({ k, umgekehrt: s.k === k ? !s.umgekehrt : false }));

  return (
    <div className="spd" data-testid="spielerprofil-tab-disziplinen">
      <ProfilKopf data={data} modell={modell} kacheln={disziplinKacheln(ktx, zusammenfassung)} />
      {zeile ? (
        <div className="spd-haupt">
          <DisziplinTabelle
            ktx={ktx}
            zusammenfassung={zusammenfassung}
            sortierung={sortierung}
            onSortiere={sortiere}
            gewaehlt={zeile.id}
            onWaehle={setWahl}
            ecke={ecke}
          />
          <div className="spd-rechts">
            <DisziplinNetz ktx={ktx} gewaehlt={ecke} gruppeDerWahl={zeile.gruppe} onEcke={(id) => setEcke((a) => (a === id ? null : id))} />
            <div className="spd-zwei">
              <EignungTafel ktx={ktx} zeile={zeile} />
              <KaderTafel ktx={ktx} zeile={zeile} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
