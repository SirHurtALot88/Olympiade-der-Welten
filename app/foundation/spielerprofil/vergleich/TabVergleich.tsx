"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import ClassIcon from "@/app/foundation/ClassIcon";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { NETZ_DISZIPLIN_IDS, type NetzGruppeId } from "@/lib/foundation/disziplin-netz-modell";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { achseVonKategorie, baueLigaFelder } from "@/lib/foundation/spielerprofil-modell";
import { baueAbsolutFelder } from "@/lib/foundation/spielerprofil-start-modell";
import { baueLeistungStart } from "@/lib/foundation/spielerprofil-leistung-modell";
import { leseZuletztAngesehen } from "@/lib/foundation/zuletzt-angesehen-spieler";
import { useSpielerprofilModell, type SpielerprofilModell } from "../use-spielerprofil-modell";
import { seiteAusProfil, useNetzReferenz } from "../start/StartNetz";
import type { ProfilSkala, StartFelder } from "../start/start-felder";
import { GegnerWahl } from "./GegnerWahl";
import { VergleichListen, kurz, type Spieler } from "./VergleichListen";
import { VergleichNetz } from "./VergleichNetz";
import "./vergleich.css";

/**
 * REITER „VERGLEICH“ im Spielerprofil (Chris, 20.12.: „mach oben einen eigenen Vergleichsreiter, wie es beim Fußballmanager auch ist“).
 * Oben das große Netz mit beiden Spielern übereinander, darunter die Listen im direkten Vergleich (Attribute, Disziplinen, Leistung,
 * Vertrag und Markt). Der Gegner kommt aus „Zuletzt angesehen“ oder dem eigenen Kader; ohne Wahl steht der zuletzt Angesehene bzw.
 * der stärkste Kollege bereit. REINE ANZEIGE, Nebel wie im Profil (der Gegner wird mit denselben Sichtrechten geladen).
 */

function Kopfkarte({ seite, data, modell, titel, kinder }: { seite: "a" | "b"; data: PlayerDetailDrawerData; modell: SpielerprofilModell; titel: string; kinder?: React.ReactNode }) {
  const bild = getPlayerPortraitBrowserUrl(data.playerId, data.portraitUrl, null);
  return (
    <div className={`vgl-karte is-${seite}`} data-testid={`vergleich-karte-${seite}`}>
      <div className="vgl-karte__bild">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {bild ? <img src={bild} alt="" /> : <span aria-hidden />}
      </div>
      <div className="vgl-karte__text">
        <small>{titel}</small>
        <h3>{data.name}</h3>
        <div className="vgl-karte__zeile">
          <ClassIcon classNameValue={data.className} />
          <span>{[data.race, data.teamName ?? "Vertragslos"].filter(Boolean).join(" · ")}</span>
        </div>
        <div className="vgl-karte__linie">
          <u aria-hidden />
          {seite === "a" ? "helle Linie" : "violett gestrichelt"}
          {modell.nebel ? <em> · im Nebel</em> : null}
        </div>
        {kinder}
      </div>
    </div>
  );
}

/**
 * Vergleichsfelder für die Stufenfarben. Anders als auf der Startseite immer für alle 20 Disziplinen: im Nebel kennt das Profil des
 * offenen Spielers nur wenige Disziplinen, der Gegner soll aber trotzdem überall seine Farbe bekommen.
 */
function useVergleichFelder(a: PlayerDetailDrawerData, modellA: SpielerprofilModell, skala: ProfilSkala): StartFelder {
  const kontext = useFoundationStateOptional();
  const gameState = modellA.gameState;
  const bezug = a.teamId ?? kontext?.activeManagerTeamId ?? null;
  const ovrVon = useMemo(() => {
    const karte = gameState ? getCachedPlayerRatingContractMap(gameState) : null;
    return (id: string) => karte?.get(id)?.ovrNormalized;
  }, [gameState]);
  const liga = useMemo(() => (gameState ? baueLigaFelder(gameState, bezug, NETZ_DISZIPLIN_IDS, ovrVon) : null), [gameState, bezug, ovrVon]);
  const absolut = useMemo(() => (skala === "absolut" && gameState ? baueAbsolutFelder(gameState, NETZ_DISZIPLIN_IDS, ovrVon) : null), [skala, gameState, ovrVon]);
  return useMemo<StartFelder>(
    () =>
      skala === "absolut"
        ? { skala, feldName: "Absolut", ovr: absolut?.ovr, disziplin: (id) => absolut?.disziplinen.get(id) }
        : { skala, feldName: liga?.name ?? "Liga", ovr: liga?.ovr, disziplin: (id) => liga?.disziplinen.get(id) },
    [skala, absolut, liga],
  );
}

function Inhalt({ a, modellA, b, skala, gegnerWahl }: { a: PlayerDetailDrawerData; modellA: SpielerprofilModell; b: PlayerDetailDrawerData; skala: ProfilSkala; gegnerWahl: React.ReactNode }) {
  const modellB = useSpielerprofilModell(b);
  const felder = useVergleichFelder(a, modellA, skala);
  const referenz = useNetzReferenz(a, modellA, felder, true);
  const [aktivId, setAktiv] = useState<NetzGruppeId | null>(null);
  const leistungVon = (data: PlayerDetailDrawerData, modell: SpielerprofilModell) => {
    if (!modell.gameState) return null;
    const kategorie = new Map(data.disciplineValues.map((zeile) => [zeile.id, zeile.category] as const));
    return baueLeistungStart(modell.gameState, data.playerId, (id) => achseVonKategorie(kategorie.get(id)));
  };
  const spielerA = useMemo<Spieler>(() => ({ data: a, modell: modellA, leistung: leistungVon(a, modellA) }), [a, modellA]);
  const spielerB = useMemo<Spieler>(() => ({ data: b, modell: modellB, leistung: leistungVon(b, modellB) }), [b, modellB]);
  const seiteA = useMemo(() => seiteAusProfil(a, modellA), [a, modellA]);
  const seiteB = useMemo(() => seiteAusProfil(b, modellB), [b, modellB]);
  if (!referenz) return null;
  return (
    <>
      <div className="vgl-kopf">
        <Kopfkarte seite="a" data={a} modell={modellA} titel="Dieses Profil" />
        <VergleichNetz a={seiteA} b={seiteB} referenz={referenz} felder={felder} aktivId={aktivId} setAktiv={setAktiv} />
        <Kopfkarte seite="b" data={b} modell={modellB} titel="Gegen" kinder={gegnerWahl} />
      </div>
      <VergleichListen a={spielerA} b={spielerB} felder={felder} aktivId={aktivId} />
    </>
  );
}

export function TabVergleich({
  data,
  modell,
  skala,
  gegnerId,
  onGegner,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  skala: ProfilSkala;
  gegnerId: string | null;
  onGegner: (id: string) => void;
}) {
  const kontext = useFoundationStateOptional();
  const kontextRef = useRef(kontext);
  useEffect(() => {
    kontextRef.current = kontext;
  });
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

  const [geladen, setGeladen] = useState<{ id: string; data: PlayerDetailDrawerData } | null>(null);
  const [fehler, setFehler] = useState<{ id: string } | null>(null);
  useEffect(() => {
    if (!wahlId) return;
    let abgebrochen = false;
    void (async () => {
      const k = kontextRef.current;
      if (!k) return;
      try {
        // Derselbe Weg wie beim Öffnen eines Profils: fremde Attribute werden vom Server nachgeladen, die Sichtbarkeit richtet sich nach dem Manager.
        const { buildHydratedPlayerDrawerData } = await import("@/lib/foundation/build-hydrated-player-drawer-data");
        const ergebnis = await buildHydratedPlayerDrawerData({
          gameState: k.gameState,
          playerId: wahlId,
          source: k.readMeta.source,
          manageableTeamIds: k.foundationManageableTeamIds,
          saveId: k.activeSaveId,
        });
        if (abgebrochen) return;
        if (ergebnis) setGeladen({ id: wahlId, data: ergebnis });
        else setFehler({ id: wahlId });
      } catch {
        if (!abgebrochen) setFehler({ id: wahlId });
      }
    })();
    return () => {
      abgebrochen = true;
    };
  }, [wahlId]);

  const gegner = geladen && geladen.id === wahlId ? geladen.data : null;
  const wahl = gameState ? (
    <GegnerWahl
      gameState={gameState}
      betrachterTeamId={betrachterTeamId}
      ausser={data.playerId}
      gegnerId={wahlId}
      onWaehle={onGegner}
      beschriftung={gegner ? "Anderen wählen" : "Spieler wählen"}
    />
  ) : null;

  return (
    <div className="spr-tab spr-t-vergleich" data-testid="spielerprofil-tab-vergleich" data-gegner={wahlId ?? ""}>
      {gegner ? (
        <Inhalt a={data} modellA={modell} b={gegner} skala={skala} gegnerWahl={wahl} />
      ) : (
        <div className="vgl-leerseite" data-testid="vergleich-leer">
          <h3>{kurz(data.name)} vergleichen</h3>
          <p>
            {!wahlId
              ? "Noch kein anderer Spieler zur Auswahl. Öffne ein paar Profile, dann erscheinen sie hier unter „Zuletzt angesehen“."
              : fehler && fehler.id === wahlId
                ? "Der Spieler konnte nicht geladen werden."
                : "Der Vergleichsspieler wird geladen …"}
          </p>
          {wahl}
        </div>
      )}
    </div>
  );
}
