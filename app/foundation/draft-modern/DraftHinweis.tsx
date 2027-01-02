"use client";

/**
 * DRAFT-HINWEIS im App-Rahmen (19.11., Chris: „man sollte erst seine office sachen etc klären dürfen und sich zurecht finden
 * bevor man direkt in den draft rein geht“ und „wenn man beim draft woanders drauf geht muss klar sein wie man wieder zum draft
 * zurückkehrt“). Steht über jeder Ansicht, solange ein Draft läuft und die Draft-Seite nicht offen ist.
 *
 * Er fragt `GET /api/draft` selbst nach (alle 4 s) und zeigt: Pick-Stand, ob man dran ist — und, solange die Startwahl offen
 * ist, die zwei Knöpfe „Draft spielen“ (öffnet die Draft-Seite bei Pick 1) und „Selbst kaufen“ (die KI pickt sofort durch, danach
 * kauft man im Transfermarkt aus dem Rest). Der Draft-Zustand liegt im Spielstand: nichts davon geht beim Verlassen verloren.
 *
 * 21.11. (Chris hat die Wahl nicht gesehen): solange die Startwahl offen ist, legt sich ZUSÄTZLICH ein Dialog über die ganze
 * Seite (`StartWahlDialog`) — kurze Erklärung beider Wege, zwei große Knöpfe. „Erst Office ansehen“ schließt ihn nur bis zum
 * nächsten Laden der Seite; der Hinweis oben bleibt, und die Wahl bleibt offen, bis sie getroffen ist.
 */
import { MACH_DU_OEFFNEN } from "@/app/foundation/assistentin/mach-du-modell";
import { useCallback, useEffect, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { LigaDraftAnsicht } from "@/lib/draft/liga-draft-ansicht";
import { startSchritteStand } from "@/lib/board/start-schritte";
import { canOwnerManageTeam, getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { StartSchrittKette, StartZielZeile } from "@/app/foundation/start-ziele/StartZielLeiste";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { budgetWartetText, ersterEigenerPickText, fehlerText, MASKOTTCHEN_ERKLAERUNG, naechsterPickText, draftAntwortFehler, SERVER_WEG, wiederholeWennServerWeg } from "./draft-format";
import { baueDraftLeseParameter, baueDraftPostKoerper } from "./draft-protokoll";
import { weitereKlubsHinweis } from "./draft-eigener-zug";
import { kiFortschrittText, taktFortschritt, type KiFortschritt } from "./ki-fortschritt";
import { pausiereStandAbgleich } from "@/lib/foundation/stand-abgleich";
import { SCHRITT_KNOPF, SCHRITT_NAME, anderesOffenesTeam, eigeneOffenText, startOffen, wartetAufText, type StartSchrittOffen, type TeamOffen } from "./start-offen";
import "./draft-hinweis.css";

/** Dialog der Startwahl (21.11.): modal, unübersehbar, beide Wege in zwei Sätzen. Reine Anzeige; die Wahl trifft der Aufrufer. */
export function StartWahlDialog({
  nr,
  teams,
  maxRunden,
  busy,
  fehler,
  onWahl,
  onSpaeter,
  onScouting,
  ziele,
  meinPick,
  weitereKlubs,
  sonderPick,
}: {
  /** `ersterEigenerPickText`: wann man selbst das erste Mal zieht. */
  meinPick?: string | null;
  /** Mehrere eigene Klubs: die Wahl gilt für alle. */
  weitereKlubs?: string | null;
  /** 1 = Runde 1 hat einen Pick mehr als Teams (Nula für P-S, Sonderregel). */
  sonderPick?: boolean;
  /** START-ZIELE (22.12.): Schritt 3, ueberspringbar. */
  onScouting?: () => void;
  /** START-ZIELE: Kette und Vorstandsziele ueber der Wahl. */
  ziele?: React.ReactNode;
  nr: string;
  teams: number;
  maxRunden: number;
  busy: boolean;
  fehler: string | null;
  onWahl: (wahl: "spielen" | "selbst") => void;
  onSpaeter: () => void;
}) {
  return (
    <div className="drf-wahl-schleier" role="dialog" aria-modal="true" aria-labelledby="drf-wahl-titel" data-testid="draft-startwahl-dialog">
      <div className="drf-wahl-karte">
        <small>Saisonstart · Kader aufbauen</small>
        <h2 id="drf-wahl-titel">Wie baust du deinen Kader auf?</h2>
        {ziele}
        <p data-testid="draft-startwahl-text">
          Dein Team ist noch leer. {meinPick ? <><strong>{meinPick}.</strong> </> : null}
          Jede Runde beginnt beim schwächsten Team; solange alle Kader leer sind, zieht mit mehr Kasse später.{" "}
          {meinPick ? null : <>Der Draft steht bei {nr}. </>}
          {meinPick ? <>Runde 1 hat {teams} Picks, es gibt bis zu {maxRunden} Runden. </> : <>Runde 1 hat {teams} Picks (bis zu {maxRunden} Runden). </>}{sonderPick ? <span data-testid="draft-maskottchen-hinweis">Einer davon steht schon fest: {MASKOTTCHEN_ERKLAERUNG} </span> : null}Noch ist nichts
          gepickt, und kein KI-Team pickt, bevor du gewählt hast.
        </p>
        {weitereKlubs ? <p data-testid="draft-startwahl-klubs"><strong>{weitereKlubs}</strong></p> : null}
        <div className="drf-wahl-optionen">
          <button type="button" className="drf-wahl-opt haupt" disabled={busy} onClick={() => onWahl("spielen")} data-testid="draft-startwahl-spielen">
            <b>Draft spielen</b>
            <span>Reihum, Pick für Pick: Du siehst jeden KI-Pick und wählst bei deinem Zug einen Spieler. „Vor zu meinem Pick“ rechnet die KI bis zu dir durch.</span>
            <em>Für alle, die Spannung und Konkurrenz um die Besten wollen.</em>
          </button>
          <button type="button" className="drf-wahl-opt" disabled={busy} onClick={() => onWahl("selbst")} data-testid="draft-startwahl-selbst">
            <b>Selbst kaufen</b>
            <span title="Die KI-Teams kaufen ihre ganzen Kader, bevor du drankommst. Spieler von deiner Merkliste können dann weg sein. Danach wählst du ohne Reihenfolge aus dem Rest.">Die KI-Teams kaufen zuerst, auch Spieler deiner Merkliste (einige Minuten). Dann nimmst du dir den Rest, ohne Reihenfolge.</span>
            <em>Für alle, die in Ruhe auswählen und verhandeln wollen.</em>
          </button>
        </div>
        {fehler ? <p className="drf-wahl-fehler" role="alert">{fehler}</p> : null}
        {onScouting ? (
          <button type="button" className="drf-wahl-spaeter" disabled={busy} onClick={onScouting} data-testid="draft-startwahl-scouting">
            Erst Suchprofile fürs Scouting anlegen
          </button>
        ) : null}
        <button type="button" className="drf-wahl-spaeter" disabled={busy} onClick={onSpaeter} data-testid="draft-startwahl-spaeter">
          Erst das Office ansehen
        </button>
      </div>
    </div>
  );
}

/** START-ZIELE (22.12.): vor der Draft-Wahl kommen Vorstand und Sponsor. Ein Dialog, ein Knopf zum naechsten offenen Schritt. */
export function StartSchritteDialog({
  gameState,
  teamId,
  vorstandOffen,
  onSchritt,
  onSpaeter,
  offenText,
  sponsorNachDraft = false,
}: {
  gameState: GameState;
  teamId: string;
  vorstandOffen: boolean;
  /** 24.12.: Reihenfolge Vorstand, Scouting, Draft, Sponsor. */
  sponsorNachDraft?: boolean;
  /** Mehrere eigene Teams: was insgesamt noch fehlt. */
  offenText?: string | null;
  onSchritt: () => void;
  onSpaeter: () => void;
}) {
  return (
    <div className="drf-wahl-schleier" role="dialog" aria-modal="true" aria-labelledby="drf-schritte-titel" data-testid="start-schritte-dialog">
      <div className="drf-wahl-karte">
        <small>Saisonstart · vor dem Draft</small>
        <h2 id="drf-schritte-titel">{vorstandOffen ? "Erst zum Vorstand" : "Jetzt den Sponsor wählen"}</h2>
        <StartSchrittKette aktiv={vorstandOffen ? "vorstand" : "sponsor"} fertig={{ vorstand: !vorstandOffen }} sponsorNachDraft={sponsorNachDraft} />
        <StartZielZeile gameState={gameState} teamId={teamId} />
        <p>
          {vorstandOffen && sponsorNachDraft
            ? "Der Vorstand hat dir ein Rangziel und ein Bereichsziel gesetzt und will mit dir über das Budget reden. Danach kannst du Suchprofile fürs Scouting anlegen und gehst in den Draft. Den Sponsor wählst du nach dem Draft, wenn er deinen Kader kennt."
            : vorstandOffen
            ? "Der Vorstand hat dir ein Rangziel und ein Bereichsziel gesetzt und will mit dir über das Budget reden. Danach wählst du den Sponsor, kannst Suchprofile fürs Scouting anlegen und gehst in den Draft."
            : "Dein Budget steht. Die Sponsoren zeigen, was sie verlangen und was sie zahlen. Danach kommen Scouting und Draft."}
        </p>
        {offenText ? <p data-testid="start-offen-text">{offenText}</p> : null}
        <button type="button" className="drf-wahl-opt haupt" onClick={onSchritt} data-testid="start-schritte-weiter">
          <b>{vorstandOffen ? "Zum Vorstand" : "Sponsor wählen"}</b>
        </button>
        {vorstandOffen ? (
          <button
            type="button"
            className="drf-wahl-spaeter"
            data-testid="start-schritte-mach-du"
            onClick={() => {
              onSpaeter();
              window.dispatchEvent(new Event(MACH_DU_OEFFNEN));
            }}
          >
            Mach du: die Assistentin übernimmt das
          </button>
        ) : null}
        <button type="button" className="drf-wahl-spaeter" onClick={onSpaeter} data-testid="start-schritte-spaeter">
          Erst das Office ansehen
        </button>
      </div>
    </div>
  );
}

/** 23.12.: Das aktive Team ist fertig, ein anderes eigenes Team nicht. Ein Knopf wechselt dorthin. */
export function TeamOffenDialog({ team, offenText, onWeiter, onSpaeter }: { team: TeamOffen; offenText: string; onWeiter: () => void; onSpaeter: () => void }) {
  return (
    <div className="drf-wahl-schleier" role="dialog" aria-modal="true" aria-labelledby="drf-teamoffen-titel" data-testid="start-team-offen-dialog">
      <div className="drf-wahl-karte">
        <small>Saisonstart · vor dem Draft</small>
        <h2 id="drf-teamoffen-titel">Noch nicht alle Teams sind bereit</h2>
        <p data-testid="start-offen-text">{offenText} Erst wenn bei jedem unterschrieben ist, beginnt der Draft.</p>
        <button type="button" className="drf-wahl-opt haupt" onClick={onWeiter} data-testid="start-team-offen-weiter">
          <b>Weiter zu {team.name}: {SCHRITT_NAME[team.fehlt[0]!]}</b>
        </button>
        <button type="button" className="drf-wahl-spaeter" onClick={onSpaeter} data-testid="start-team-offen-spaeter">
          Erst das Office ansehen
        </button>
      </div>
    </div>
  );
}

export function DraftHinweis({
  saveId,
  teamId,
  roomContext,
  onOeffnen,
  gameState,
  onSchritt,
  ownerId,
  onTeamSchritt,
  ohneDialog = false,
  nurBalken = false,
}: {
  saveId: string;
  /** Der Mensch an diesem Bildschirm: welche Teams sind seine? */
  ownerId: string | null | undefined;
  /** 23.12.: wechselt zu einem anderen eigenen Team und auf dessen offenen Schritt. */
  onTeamSchritt: (teamId: string, schritt: StartSchrittOffen) => void;
  /** START-ZIELE: auf der Sponsoren- oder Scouting-Seite ist man schon beim Schritt, da legt sich kein Dialog darueber. */
  ohneDialog?: boolean;
  /** 24.12.: im Spielerprofil liegt kein Dialog darueber (er verdeckte das Profil aus der Scout-Mappe); der Balken oben bleibt. */
  nurBalken?: boolean;
  teamId: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  onOeffnen: () => void;
  gameState: GameState;
  /** START-ZIELE: fuehrt zum Vorstand (Budget-Gespraech), zur Sponsorenseite oder zu den Suchprofilen. */
  onSchritt: (schritt: "vorstand" | "sponsor" | "scouting") => void;
}) {
  const [ansicht, setAnsicht] = useState<LigaDraftAnsicht | null>(null);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /** „Spaeter“ gilt je Phase: nach Vorstand und Sponsor meldet sich die Draft-Wahl wieder. */
  const [spaeterPhase, setSpaeterPhase] = useState<string | null>(null);
  const [rechnet, setRechnet] = useState(false);
  const [fortschritt, setFortschritt] = useState<KiFortschritt | null>(null);

  const lade = useCallback(async () => {
    try {
      const parameter = baueDraftLeseParameter({ saveId, teamId, roomContext, vorschau: 0, verlauf: 1 });
      const antwort = await fetch(`/api/draft?${parameter.toString()}`, { cache: "no-store" });
      if (!antwort.ok) return;
      const daten = (await antwort.json()) as { ansicht?: LigaDraftAnsicht | null; hintergrundLaeuft?: boolean };
      setAnsicht(daten.ansicht ?? null);
      setRechnet(Boolean(daten.hintergrundLaeuft));
    } catch {
      /* nächster Takt */
    }
  }, [saveId, teamId, roomContext]);

  useEffect(() => {
    // Rechnet die KI gerade (nach „Selbst kaufen“), fragt der Hinweis nur den Fortschritt ab und laedt am Ende die Sicht neu.
    if (rechnet) return taktFortschritt({ saveId, ms: 1500, beiFortschritt: setFortschritt, beiEnde: () => void lade() });
    void lade();
    const id = window.setInterval(() => void lade(), 4000);
    return () => window.clearInterval(id);
  }, [lade, rechnet, saveId]);

  // Jeder Schub des Laufs schreibt den Spielstand: ohne Pause laedt die Shell ihn jedes Mal ganz nach (15 MB) und haengt.
  useEffect(() => (rechnet ? pausiereStandAbgleich() : undefined), [rechnet]);

  const teamName = (id: string) => gameState.teams.find((team) => team.teamId === id)?.name ?? id;

  const waehle = async (wahl: "spielen" | "selbst") => {
    if (!teamId || !ansicht) return;
    setBusy(true);
    setFehler(null);
    const koerper = JSON.stringify(baueDraftPostKoerper({ saveId, teamId, aktion: "startwahl", stand: ansicht.stand, roomContext, extra: { wahl } }));
    const sendeWahl = async () => {
      try {
        const antwort = await fetch("/api/draft", { method: "POST", headers: { "content-type": "application/json" }, body: koerper });
        const daten = (await antwort.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          ansicht?: LigaDraftAnsicht | null;
          wartetAuf?: string[];
        };
        const success = antwort.ok && daten.success !== false;
        return { ...daten, success, error: success ? undefined : draftAntwortFehler(antwort.status, daten.error) };
      } catch {
        return { success: false, error: SERVER_WEG, ansicht: undefined, wartetAuf: undefined };
      }
    };
    try {
      // Fällt der Klick in einen Neustart (24.12.), geht die Wahl von selbst noch einmal raus, bis der Server wieder da ist.
      const daten = await wiederholeWennServerWeg(sendeWahl, {
        beimWarten: () => setFehler("Der Server startet gerade neu. Deine Wahl geht gleich automatisch noch einmal raus."),
      });
      setFehler(null);
      if (!daten.success) {
        // BUDGET-TOR (07.12., Chris: „schon hängen wir vorm draft“): Saison 1 wartet auf die Budget-Unterschrift. Fehlt die eigene,
        // öffnet der Hinweis den Draft-Bereich — dort steht das Budget-Gespräch als Tor vor dem ersten Pick. Fehlen nur andere,
        // sagt er, auf wen er wartet, statt einen Fehlercode zu zeigen.
        if (daten.error === "budget_vereinbarung_fehlt") {
          const wartet = Array.isArray(daten.wartetAuf) ? daten.wartetAuf : [];
          if (wartet.includes(teamId)) {
            onOeffnen();
            return;
          }
          setFehler(budgetWartetText(wartet.map(teamName)));
          return;
        }
        if (daten.error === "sponsor_wahl_fehlt") {
          const wartet = Array.isArray(daten.wartetAuf) ? daten.wartetAuf : [];
          if (wartet.includes(teamId)) {
            onSchritt("sponsor");
            return;
          }
          setFehler(`Der Draft wartet auf die Sponsorwahl von ${wartet.map(teamName).join(", ")}.`);
          return;
        }
        setFehler(fehlerText(daten.error));
        return;
      }
      if (daten.ansicht) setAnsicht(daten.ansicht);
      if (wahl === "selbst") setRechnet(true);
      if (wahl === "spielen") onOeffnen();
    } finally {
      setBusy(false);
    }
  };

  if (!ansicht || ansicht.status === "fertig") return null;
  const mein = ansicht.mein;
  const offen = mein?.startWahl === "offen";
  const nr = naechsterPickText(ansicht);
  const meinPick = ersterEigenerPickText(ansicht);
  const dran = Boolean(mein?.amZug && !ansicht.wartetAufStart);
  const start = startSchritteStand(gameState, teamId);
  // 23.12.: der Draft wartet auf ALLE Menschen-Teams. Fehlt beim aktiven nichts mehr, zeigt der Hinweis auf das naechste eigene bzw. den Mitspieler.
  const offenStand = startOffen(gameState, ownerId, teamId);
  const anderesTeam = anderesOffenesTeam(offenStand, teamId);
  const aktivEigen = Boolean(teamId) && canOwnerManageTeam(getTeamControlSettings(gameState, teamId!), ownerId ?? undefined);
  const startSchritt = !aktivEigen ? null : start?.vorstandOffen ? "vorstand" : start?.sponsorOffen ? "sponsor" : null;
  const wartetNurAufAndere = offenStand.eigene.length === 0 && offenStand.fremde.length > 0;
  const mehrereOffen = offenStand.eigene.length > 1;
  const gesperrt = Boolean(anderesTeam) || wartetNurAufAndere;
  const scoutingDran = Boolean(start && !startSchritt && !gesperrt && offen);
  const phase = startSchritt ?? (anderesTeam ? `team:${anderesTeam.teamId}` : "wahl");
  const spaeter = ohneDialog || nurBalken || spaeterPhase === phase;
  // START-ZIELE: auf der Seite des Schritts traegt deren Leiste Kette und Knopf, ein zweiter Balken waere doppelt.
  if (ohneDialog) return null;
  const text = startSchritt
    ? `${startSchritt === "vorstand"
        ? start?.sponsorNachDraft
          ? "Erst zum Vorstand: Ziele ansehen und Budget unterschreiben. Danach Scouting und Draft, der Sponsor kommt nach dem Draft."
          : "Erst zum Vorstand: Ziele ansehen und Budget unterschreiben. Danach Sponsor, Scouting und Draft."
        : "Jetzt den Sponsor wählen. Danach Scouting und Draft."}${mehrereOffen ? ` ${eigeneOffenText(offenStand)}` : ""}`
    : anderesTeam
    ? eigeneOffenText(offenStand)
    : wartetNurAufAndere
    ? wartetAufText(offenStand)
    : rechnet && !offen
    ? `Die KI-Teams kaufen gerade ihre Kader, das dauert einige Minuten. ${fortschritt ? `${kiFortschrittText(fortschritt, teamName)}. ` : ""}Du kannst dich solange umsehen oder neu laden.`
    : offen
    ? `${meinPick ?? `Der Draft steht bei ${nr}`} (bis zu ${ansicht.regeln.maxRunden} Runden, Runde 1 mit ${ansicht.teams.length + ansicht.anzeigeVersatz} Picks). Noch ist nichts gepickt. Richte erst dein Office ein, dann entscheidest du:`
    : ansicht.wartetAufStart
      ? "Du hast gewählt — der Draft startet, sobald alle Mitspieler gewählt haben."
      : mein?.status === "nachzug"
        ? "Die KI-Teams sind durch — du kaufst jetzt aus dem Rest."
        : dran
          ? `Du bist dran (${nr}). Kein Zeitlimit.`
          : `${nr} · der Draft pausiert, solange du nicht auf der Draft-Seite bist — dort geht er genau hier weiter.`;

  return (
    <>
    {startSchritt && teamId && !spaeter ? (
      <StartSchritteDialog
        gameState={gameState}
        teamId={teamId}
        vorstandOffen={startSchritt === "vorstand"}
        sponsorNachDraft={start?.sponsorNachDraft}
        offenText={mehrereOffen ? eigeneOffenText(offenStand) : null}
        onSchritt={() => {
          setSpaeterPhase(phase);
          onSchritt(startSchritt);
        }}
        onSpaeter={() => setSpaeterPhase(phase)}
      />
    ) : anderesTeam && !spaeter ? (
      <TeamOffenDialog
        team={anderesTeam}
        offenText={eigeneOffenText(offenStand)}
        onWeiter={() => {
          setSpaeterPhase(phase);
          onTeamSchritt(anderesTeam.teamId, anderesTeam.fehlt[0]!);
        }}
        onSpaeter={() => setSpaeterPhase(phase)}
      />
    ) : offen && !startSchritt && !gesperrt && !spaeter ? (
      <StartWahlDialog
        nr={nr}
        teams={ansicht.teams.length + ansicht.anzeigeVersatz}
        maxRunden={ansicht.regeln.maxRunden}
        meinPick={meinPick}
        weitereKlubs={weitereKlubsHinweis(ansicht, teamId)}
        sonderPick={ansicht.anzeigeVersatz === 1}
        busy={busy}
        fehler={fehler}
        onWahl={(wahl) => void waehle(wahl)}
        onSpaeter={() => setSpaeterPhase(phase)}
        onScouting={
          scoutingDran
            ? () => {
                setSpaeterPhase(phase);
                onSchritt("scouting");
              }
            : undefined
        }
        ziele={
          start && teamId ? (
            <>
              <StartSchrittKette aktiv="draft" fertig={{ vorstand: true, sponsor: !start?.sponsorNachDraft }} sponsorNachDraft={start?.sponsorNachDraft} />
              <StartZielZeile gameState={gameState} teamId={teamId} />
            </>
          ) : null
        }
      />
    ) : null}
    <div className={`drf-hinweis${dran ? " dran" : ""}`} role="status" aria-live="polite" data-testid="draft-hinweis">
      <span className="drf-hinweis-ic" aria-hidden>◆</span>
      <div className="drf-hinweis-text">
        <strong>{startSchritt || anderesTeam ? "Vor dem Draft" : offen || wartetNurAufAndere ? "Draft wartet" : "Liga-Draft"}</strong>
        <span>{text}</span>
        {fehler ? <em>{fehler}</em> : null}
      </div>
      <div className="drf-hinweis-knoepfe">
        {startSchritt ? (
          <button type="button" className="drf-hinweis-knopf haupt" onClick={() => onSchritt(startSchritt)} data-testid="draft-hinweis-schritt">
            {SCHRITT_KNOPF[startSchritt]}
          </button>
        ) : anderesTeam ? (
          <button type="button" className="drf-hinweis-knopf haupt" onClick={() => onTeamSchritt(anderesTeam.teamId, anderesTeam.fehlt[0]!)} data-testid="draft-hinweis-team">
            Weiter zu {anderesTeam.name}
          </button>
        ) : offen && !wartetNurAufAndere ? (
          <>
            <button type="button" className="drf-hinweis-knopf haupt" disabled={busy} onClick={() => void waehle("spielen")} data-testid="draft-hinweis-spielen">Draft spielen</button>
            <button type="button" className="drf-hinweis-knopf" onClick={onOeffnen} title="Die Draft-Seite ansehen, ohne zu wählen" data-testid="draft-hinweis-zum-draft">Zum Draft</button>
            <button type="button" className="drf-hinweis-knopf" disabled={busy} onClick={() => void waehle("selbst")} title="Die KI-Teams kaufen zuerst ihre Kader, auch Spieler deiner Merkliste. Danach kaufst du aus dem Rest." data-testid="draft-hinweis-selbst">Selbst kaufen</button>
          </>
        ) : (
          <button type="button" className="drf-hinweis-knopf haupt" onClick={onOeffnen} data-testid="draft-hinweis-zum-draft">Zum Draft</button>
        )}
      </div>
    </div>
    </>
  );
}
