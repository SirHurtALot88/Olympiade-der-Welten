"use client";

import { useMemo, useState } from "react";

import { NETZ_DISZIPLIN_IDS } from "@/lib/foundation/disziplin-netz-modell";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { baueLigaFelder } from "@/lib/foundation/spielerprofil-modell";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { baueAbsolutFelder } from "@/lib/foundation/spielerprofil-start-modell";
import { ligaFeldJeKader } from "@/lib/foundation/team-seite-modell";
import { leseZuletztAngesehen } from "@/lib/foundation/zuletzt-angesehen-spieler";
import { useSpielerprofilModell, type SpielerprofilModell } from "../use-spielerprofil-modell";
import type { ProfilSkala, StartFelder } from "../start/start-felder";
import { baueAuswertung } from "./auswertung";
import { GegnerWahl } from "./GegnerWahl";
import { useGegnerDaten } from "./use-gegner-daten";
import { baueDisziplinen, baueVergleichSpieler, kurzName } from "./vergleich-daten";
import { VergleichDisziplinen } from "./VergleichDisziplinen";
import { SpielerKarte, Urteil } from "./VergleichKopf";
import { VergleichNetzAttribute } from "./VergleichNetzAttribute";
import { VergleichPreis, VergleichWirkung } from "./VergleichPreis";
import "./vergleich.css";

/**
 * REITER „VERGLEICH“ im Spielerprofil (Neubau 23.12. nach `public/mockups/profil-rest-22-12/vergleich.html`): zwei oder drei Spieler,
 * Kern ist der Beitrag zu unserer Startreihe und was er kostet. Der erste Gegner kommt aus „Zuletzt angesehen“ oder dem eigenen Kader,
 * der dritte wird gewählt. REINE ANZEIGE, Nebel wie im Profil (jeder Spieler wird mit denselben Sichtrechten geladen).
 */

const STAERKE_FELD_MIN = 30;

/** Vergleichsfelder für die Stufenfarben, immer für alle 20 Disziplinen (im Nebel kennt das Profil des offenen Spielers nur wenige). */
function useVergleichFelder(a: PlayerDetailDrawerData, modellA: SpielerprofilModell, skala: ProfilSkala): StartFelder {
  const kontext = useFoundationStateOptional();
  const gameState = modellA.gameState;
  // „Wer hilft uns“: gemessen wird immer an der Liga unseres Klubs, auch bei Fremden aus einer anderen Liga.
  const bezug = kontext?.activeManagerTeamId ?? a.teamId ?? null;
  const ovrVon = useMemo(() => {
    const karte = gameState ? getCachedPlayerRatingContractMap(gameState) : null;
    return (id: string) => karte?.get(id)?.ovrNormalized;
  }, [gameState]);
  const liga = useMemo(() => (gameState ? baueLigaFelder(gameState, bezug, NETZ_DISZIPLIN_IDS, ovrVon) : null), [gameState, bezug, ovrVon]);
  const absolut = useMemo(() => (skala === "absolut" && gameState ? baueAbsolutFelder(gameState, NETZ_DISZIPLIN_IDS, ovrVon) : null), [skala, gameState, ovrVon]);
  // Stärke: ohne genug bekannte Attribute (Scouting-Nebel) gibt es kein Feld; dann färbt die feste Skala, gleich für alle.
  const staerke = useMemo(() => {
    const karte = gameState ? staerkeSkalaFuer(gameState) : null;
    if (!gameState || !karte) return undefined;
    const feld = skala === "absolut" ? karte.feld : ligaFeldJeKader(gameState, bezug ?? "", (id) => karte.jeSpieler.get(id));
    return feld.length >= STAERKE_FELD_MIN ? feld : undefined;
  }, [gameState, bezug, skala]);
  return useMemo<StartFelder>(
    () =>
      skala === "absolut"
        ? { skala, feldName: "Absolut", ovr: absolut?.ovr, staerke, disziplin: (id) => absolut?.disziplinen.get(id) }
        : { skala, feldName: liga?.name ?? "Liga", ovr: liga?.ovr, staerke, disziplin: (id) => liga?.disziplinen.get(id) },
    [skala, absolut, liga, staerke],
  );
}

function Inhalt({
  a,
  modellA,
  b,
  c,
  skala,
  betrachterTeamId,
  wahlB,
  wahlC,
}: {
  a: PlayerDetailDrawerData;
  modellA: SpielerprofilModell;
  b: PlayerDetailDrawerData;
  c: PlayerDetailDrawerData | null;
  skala: ProfilSkala;
  betrachterTeamId: string;
  wahlB: React.ReactNode;
  wahlC: React.ReactNode;
}) {
  const modellB = useSpielerprofilModell(b);
  // Der Haken läuft immer (Reihenfolge der Hooks); ohne dritten Spieler wird sein Ergebnis nicht benutzt.
  const modellC = useSpielerprofilModell(c ?? b);
  const felder = useVergleichFelder(a, modellA, skala);
  const gameState = modellA.gameState!;
  const disziplinen = useMemo(() => baueDisziplinen(gameState, betrachterTeamId), [gameState, betrachterTeamId]);
  const spieler = useMemo(() => {
    const liste = [baueVergleichSpieler("a", a, modellA, betrachterTeamId), baueVergleichSpieler("b", b, modellB, betrachterTeamId)];
    if (c) liste.push(baueVergleichSpieler("c", c, modellC, betrachterTeamId));
    return liste;
  }, [a, modellA, b, modellB, c, modellC, betrachterTeamId]);
  const auswertung = useMemo(() => baueAuswertung(disziplinen, spieler), [disziplinen, spieler]);
  const namen = useMemo(() => {
    const karte = new Map(gameState.players.map((p) => [p.id, kurzName(p.name)] as const));
    return (id: string) => karte.get(id) ?? "?";
  }, [gameState]);
  return (
    <>
      <div className="vgl-kopfreihe">
        <SpielerKarte s={spieler[0]!} profil felder={felder} />
        <SpielerKarte s={spieler[1]!} profil={false} felder={felder} aktion={wahlB} />
        {spieler[2] ? (
          <SpielerKarte s={spieler[2]} profil={false} felder={felder} aktion={wahlC} />
        ) : (
          <div className="vgl-karte vgl-karte--frei" data-testid="vergleich-karte-frei">
            <b>+</b>
            <span>Dritten Spieler wählen</span>
            <em>aus Kader, Merkliste oder Suche</em>
            {wahlC}
          </div>
        )}
        <Urteil a={auswertung} />
      </div>
      <div className="vgl-unten">
        <VergleichDisziplinen a={auswertung} felder={felder} namen={namen} />
        <VergleichNetzAttribute a={auswertung} disziplinen={disziplinen} />
        <div className="vgl-rechts">
          <VergleichPreis a={auswertung} />
          <VergleichWirkung a={auswertung} namen={namen} />
        </div>
      </div>
    </>
  );
}

export function TabVergleich({
  data,
  modell,
  skala,
  gegnerId,
  onGegner,
  ownerId,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  skala: ProfilSkala;
  gegnerId: string | null;
  onGegner: (id: string) => void;
  /** Aktiver Manager: seine Merkliste steht in der Auswahl. */
  ownerId?: string | null;
}) {
  const kontext = useFoundationStateOptional();
  const betrachterTeamId = kontext?.activeManagerTeamId ?? null;
  const gameState = modell.gameState;

  // Vorschlag ohne Wahl: der zuletzt angesehene andere Spieler, sonst der stärkste Kollege im eigenen Kader.
  const vorschlag = useMemo(() => {
    if (!gameState) return null;
    const zuletzt = leseZuletztAngesehen(betrachterTeamId).find((id) => id !== data.playerId && gameState.players.some((p) => p.id === id));
    if (zuletzt) return zuletzt;
    const karte = getCachedPlayerRatingContractMap(gameState);
    return (
      gameState.rosters
        .filter((r) => r.teamId === betrachterTeamId && r.playerId !== data.playerId)
        .map((r) => r.playerId)
        .sort((x, y) => (karte.get(y)?.ovrNormalized ?? 0) - (karte.get(x)?.ovrNormalized ?? 0))[0] ?? null
    );
  }, [gameState, betrachterTeamId, data.playerId]);
  const wahlId = gegnerId && gegnerId !== data.playerId ? gegnerId : vorschlag;
  const [drittWahl, setDritt] = useState<string | null>(null);
  const drittId = drittWahl && drittWahl !== data.playerId && drittWahl !== wahlId ? drittWahl : null;

  const { gegner, fehler } = useGegnerDaten(wahlId);
  const { gegner: dritter } = useGegnerDaten(drittId);

  const wahl = (id: string | null, onWaehle: (neu: string) => void, beschriftung: string, ohne: string | null, onLoesche?: () => void) =>
    gameState ? (
      <GegnerWahl
        gameState={gameState}
        betrachterTeamId={betrachterTeamId}
        ausser={data.playerId}
        auchNicht={ohne}
        gegnerId={id}
        onWaehle={onWaehle}
        onLoesche={onLoesche}
        loeschWort={{ titel: "Keinen dritten", unter: "Nur zwei vergleichen" }}
        beschriftung={beschriftung}
        ownerId={ownerId}
        mitSuche
      />
    ) : null;

  return (
    <div className="spr-tab spr-t-vergleich" data-testid="spielerprofil-tab-vergleich" data-gegner={wahlId ?? ""} data-dritter={drittId ?? ""}>
      {gegner && gameState && betrachterTeamId ? (
        <Inhalt
          a={data}
          modellA={modell}
          b={gegner}
          c={dritter}
          skala={skala}
          betrachterTeamId={betrachterTeamId}
          wahlB={wahl(wahlId, onGegner, "Wechseln", drittId)}
          wahlC={wahl(drittId, setDritt, dritter ? "Wechseln" : "Spieler wählen", wahlId, dritter ? () => setDritt(null) : undefined)}
        />
      ) : (
        <div className="vgl-leerseite" data-testid="vergleich-leer">
          <h3>{kurzName(data.name)} vergleichen</h3>
          <p>
            {!betrachterTeamId
              ? "Ohne eigenes Team gibt es keine Startreihe zum Vergleichen."
              : !wahlId
                ? "Noch kein anderer Spieler zur Auswahl. Öffne ein paar Profile, dann erscheinen sie hier unter „Zuletzt angesehen“."
                : fehler
                  ? "Der Spieler konnte nicht geladen werden."
                  : "Der Vergleichsspieler wird geladen …"}
          </p>
          {wahl(wahlId, onGegner, "Spieler wählen", drittId)}
        </div>
      )}
    </div>
  );
}
