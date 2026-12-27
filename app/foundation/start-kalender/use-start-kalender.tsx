"use client";

/**
 * Die Startseite mit Kalender (P8) an die App-Schale angeschlossen: Sicht („Start“ / „Deine Woche“), die drei Karten samt Merker,
 * und was die eine Kopfzeile (Titel, Woche, „Weiter“) solange zeigt. Ohne Saisonkalender oder auf fremden Teams: `null`.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { AssistentinKarte } from "@/app/foundation/assistentin/AssistentinKarte";
import { bucheAntwort, type AntwortWege } from "@/app/foundation/inbox-v2/PostfachModern";
import { baueKartenInhalt, type KartenAktion, type KartenInhalt } from "@/app/foundation/start-kalender/karten-inhalt";
import StartKalender, { type StartSicht } from "@/app/foundation/start-kalender/StartKalender";
import { assistentinLage } from "@/lib/assistent/assistent-stand";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel, getTeamLogoModel } from "@/lib/data/mediaAssets";
import { FACILITY_CATALOG_BY_ID, type FacilityId } from "@/lib/facilities/facility-catalog";
import { dreiKartenFuer } from "@/lib/foundation/drei-karten";
import { baueAngestossen, type AngestossenZeile } from "@/lib/foundation/start-kalender/angestossen";
import { kartenMerkerVon } from "@/lib/foundation/start-kalender/merker";
import { baueStartKalender } from "@/lib/foundation/start-kalender/modell";
import type { StartseiteDaten } from "@/lib/foundation/startseite-modern";
import type { StartseiteNeu } from "@/lib/foundation/startseite-neu";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import type { SaisonVerlauf } from "@/lib/season/saisonstand-modern-logik";

export type StartKalenderEingabe = {
  /** Die Startseite ist offen und zeigt ein eigenes Team. Ob es einen Kalender gibt, prüft der Hook selbst. */
  offen: boolean;
  gameState: GameState;
  teamId: string | null;
  saveId: string;
  roomContext: unknown;
  schreibgeschuetzt: boolean;
  startseite: (StartseiteDaten & { neu: StartseiteNeu }) | null;
  verlauf: SaisonVerlauf | null;
  items: GameInboxItem[];
  /** „Weiter“ ohne die liegengelassenen Meldungen (`weiterImKalender` aus dem Scope). */
  weiter: { globalNextDisabled: boolean; globalNextLabel: string; globalNextTitle: string; globalNextStatusClass: string; pflicht: boolean; ausloesen: () => void };
  speichereMerker: (teamId: string, merker: NonNullable<ReturnType<typeof dreiKartenFuer>>["merker"]) => void;
  wege: AntwortWege & {
    onEreignisAntwort: (eintragId: string, optionId: string) => Promise<{ ok: boolean }>;
    onGelesen: (teamId: string, itemIds: string[]) => void;
    onPostfach: (item: GameInboxItem) => void;
  };
  onAnsicht: (ansicht: AngestossenZeile["ansicht"] | "lineup" | "ausruestung" | "seasonV2") => void;
  onSpieler: (playerId: string) => void;
  onTeam: (teamId: string) => void;
  onNeuLaden: () => Promise<unknown>;
};

export type StartKalenderAnschluss = {
  seite: ReactNode;
  breadcrumb: { group: string; view: string };
  saisonKopf: { klein: string; gross: string; striche: string[] };
  /** `null`: die Schale zeigt ihren eigenen Weiter-Knopf (etwas Dringendes wartet). */
  /** `zuKarten`: der Knopf führt nur zu den Karten; er hält nichts auf und springt nicht an den Ablauf vorbei. */
  takt: { label: string; title: string; statusClass: string; onClick: () => void; gesperrt?: boolean; zuKarten?: boolean } | null;
};

const PAUSEN_NAME = { preseason: "Preseason", winterpause: "Winterpause", postseason: "Postseason" } as const;

export function useStartKalender(eingabe: StartKalenderEingabe): StartKalenderAnschluss | null {
  const { gameState, teamId, items, speichereMerker } = eingabe;
  const kalender = useMemo(() => (eingabe.offen && teamId ? kalenderFuer(gameState) : null), [eingabe.offen, gameState, teamId]);
  const [gewaehlt, setGewaehlt] = useState<{ woche: number; sicht: StartSicht }>({ woche: 0, sicht: "start" });
  const [beschaeftigt, setBeschaeftigt] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const woche = kalender?.aktuell.nr ?? 0;
  // Eine neue Woche beginnt wieder auf der Startsicht.
  const sicht: StartSicht = gewaehlt.woche === woche ? gewaehlt.sicht : "start";
  const setSicht = (naechste: StartSicht) => setGewaehlt({ woche, sicht: naechste });

  const merker = teamId ? kartenMerkerVon(gameState, teamId) : null;
  const auswahl = useMemo(
    () => (kalender && teamId ? dreiKartenFuer({ gameState, teamId, items, merker }) : null),
    [kalender, gameState, teamId, items, merker],
  );

  const neuerMerker = auswahl?.merker ?? null;
  const merkerText = neuerMerker && (Object.keys(neuerMerker.vergeben).length > 0 || neuerMerker.gezeigt) ? JSON.stringify(neuerMerker) : null;
  useEffect(() => {
    if (!teamId || !merkerText || eingabe.schreibgeschuetzt || merkerText === JSON.stringify(merker)) return;
    speichereMerker(teamId, JSON.parse(merkerText));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur wenn sich die Auswahl aendert
  }, [merkerText, teamId]);

  const startseite = eingabe.startseite;
  const modell = useMemo(
    () =>
      kalender && teamId
        ? baueStartKalender({
            gameState,
            teamId,
            kalender,
            verlauf: eingabe.verlauf,
            teamFuer: (id) => {
              const team = gameState.teams.find((t) => t.teamId === id);
              if (!team) return { name: id, logoUrl: null, logoInitials: "?" };
              const logo = getTeamLogoModel(team);
              return { name: team.name, logoUrl: logo.src, logoInitials: logo.initials };
            },
          })
        : null,
    [kalender, gameState, teamId, eingabe.verlauf],
  );

  if (!kalender || !teamId || !auswahl || !modell) return null;
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return null;

  const spieltag = kalender.aktuell.spieltag;
  const belegt = new Set<string>();
  const karten = auswahl.karten
    .map((karte) => {
      const inhalt = baueKartenInhalt({ gameState, teamId, karte, items, belegt });
      if (inhalt?.bild.src) belegt.add(inhalt.bild.src);
      return inhalt;
    })
    .filter((k): k is KartenInhalt => k != null);
  const erledigtePlaetze = Object.keys(auswahl.merker.vergeben).length - karten.length;

  const spielerName = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;
  const lage = assistentinLage(gameState, teamId, { spieler: spielerName, gebaeude: (id) => FACILITY_CATALOG_BY_ID[id as FacilityId]?.label ?? id });
  const logo = getTeamLogoModel(team);
  const gesperrt = eingabe.schreibgeschuetzt || beschaeftigt;

  /** „Für später aufheben“ und „Verstanden“: der Platz bleibt diese Woche leer, die Sache liegt im Postfach bzw. auf ihrer Seite. */
  const legeWeg = (inhalt: KartenInhalt) =>
    speichereMerker(teamId, { ...auswahl.merker, vergeben: { ...auswahl.merker.vergeben, [inhalt.karte.bereich]: "-" } });

  async function aktion(wahl: KartenAktion, inhalt: KartenInhalt) {
    setMeldung(null);
    if (wahl.art === "postfach") return eingabe.wege.onPostfach(wahl.item);
    if (wahl.art === "truhe") return eingabe.onAnsicht("ausruestung");
    if (wahl.art === "aufheben") return legeWeg(inhalt);
    if (gesperrt) return;
    setBeschaeftigt(true);
    try {
      if (wahl.art === "ereignis") {
        const ergebnis = await eingabe.wege.onEreignisAntwort(wahl.eintragId, wahl.optionId);
        if (!ergebnis.ok) setMeldung("Das hat nicht geklappt. Im Postfach steht der Brief noch.");
        return;
      }
      const gebucht = bucheAntwort(wahl.item, wahl.antwort, teamId!, eingabe.wege);
      const ergebnis = await gebucht?.buchung;
      if (ergebnis && !ergebnis.ok) setMeldung("Das hat nicht geklappt. Im Postfach steht die Meldung noch.");
      else if (ergebnis && gebucht?.marke) eingabe.wege.onGelesen(gebucht.marke.teamId, [gebucht.marke.id]);
    } finally {
      setBeschaeftigt(false);
    }
  }

  const seite = (
    <StartKalender
      sicht={sicht}
      onSicht={setSicht}
      modell={modell}
      eigenesTeam={{ name: team.name, logoUrl: logo.src, logoInitials: logo.initials }}
      naechstes={startseite?.naechster ?? null}
      aufstellung={startseite?.neu.aufstellung ?? {}}
      ligaName={startseite?.ligaName ?? ""}
      tabelle={startseite?.zeilen ?? []}
      karten={karten}
      erledigtePlaetze={erledigtePlaetze}
      angestossen={baueAngestossen(gameState, teamId, new Set(karten.map((k) => k.karte.schluessel)))}
      spielerBild={(id) => {
        const player = gameState.players.find((p) => p.id === id);
        const bild = player ? getPlayerPortraitMediaModel(player) : null;
        return { src: bild?.src ?? null, kuerzel: bild?.initials ?? "?" };
      }}
      assistentin={lage ? { bild: assistentinPortrait(gameState), satz: lage.satz, ruhen: lage.ruhen } : null}
      assistentinKarte={
        lage ? (
          <AssistentinKarte
            key={teamId}
            gameState={gameState}
            team={team}
            saveId={eingabe.saveId}
            roomContext={eingabe.roomContext}
            gesperrt={eingabe.schreibgeschuetzt}
            onGespeichert={eingabe.onNeuLaden}
            onFehler={setMeldung}
          />
        ) : null
      }
      meldung={meldung}
      gesperrt={gesperrt}
      onAktion={(wahl, inhalt) => void aktion(wahl, inhalt)}
      onAnsicht={eingabe.onAnsicht}
      onSpieler={eingabe.onSpieler}
      onTeam={eingabe.onTeam}
    />
  );

  const wocheArt = kalender.aktuell.art;
  const wochenName = wocheArt === "spieltag" ? `Spieltag ${spieltag}` : `${PAUSEN_NAME[wocheArt]} ${kalender.aktuell.imBlock}`;
  const saisonNr = Number(/(\d+)\s*$/.exec(gameState.season.id)?.[1] ?? 1);
  const { weiter } = eingabe;
  return {
    seite,
    breadcrumb: sicht === "woche" ? { group: `Vor ${wochenName}`, view: "Deine Woche" } : { group: `Woche von ${wochenName}`, view: "Start" },
    saisonKopf: {
      klein: `Saison ${saisonNr} · ${wochenName}`,
      gross: `Woche ${woche} / ${kalender.wochen.length}`,
      striche: kalender.wochen.map((w) => `${w.art !== "spieltag" ? "is-pause " : ""}${w.nr < woche ? "is-gespielt" : w.nr === woche ? "is-jetzt" : ""}`),
    },
    takt: weiter.pflicht
      ? null
      : sicht === "start" && karten.length > 0
        ? { label: karten.length === 1 ? "1 Karte" : `${karten.length} Karten`, title: "Springt zum nächsten Ereignis", statusClass: "is-ready", onClick: () => setSicht("woche"), zuKarten: true }
        : {
            label: weiter.globalNextLabel,
            title: karten.length > 0 ? "Offene Karten kannst du liegen lassen" : weiter.globalNextTitle,
            statusClass: weiter.globalNextStatusClass,
            onClick: weiter.ausloesen,
            gesperrt: weiter.globalNextDisabled,
          },
  };
}
