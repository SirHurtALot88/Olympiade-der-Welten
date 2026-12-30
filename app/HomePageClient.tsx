"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { NeuesSpielDock, NeuesSpielSicht } from "@/app/start-modern/NeuesSpielSicht";
import { OnlineRaumKarte, type RaumVerteilung } from "@/app/start-modern/OnlineRaumKarte";
import { SpielstaendeSicht, type ResetVorschau } from "@/app/start-modern/SpielstaendeSicht";
import { StartRahmen, Ico } from "@/app/start-modern/StartRahmen";
import { FLOW_SCHRITTE, type StartAnsicht, type Uebersicht } from "@/app/start-modern/start-modern-model";
import { useNeuesSpiel } from "@/app/start-modern/use-neues-spiel";
import { useMeineRaeume } from "@/app/start-modern/use-meine-raeume";
import type { NewGameSetupApplyResult } from "@/lib/game/new-game-setup-service";
import { SEASON_START_RESET_CONFIRM_TOKEN } from "@/lib/persistence/season-start-reset-contract";
import type { SaveSummary } from "@/lib/persistence/types";
import { formatGermanSaveTimestamp } from "@/lib/utils/format-datetime";
import { getClientSocket } from "@/lib/socket/client";
import type { RoomErrorPayload, RoomJoinedPayload } from "@/types/events";

/**
 * STARTSEITE (30.11., Mockup public/mockups/neues-spiel-modern-30-11.html, Erklaerung docs/design/neues-spiel-modern-30-11.md).
 *
 * Drei Reiter unter einem Kopf: Spielstaende (Liste, aktiver Stand, Online-Raum, Werkzeuge, Regelstand), Neues Spiel (der einzige
 * Weg zu einem neuen Spielstand) und Online-Raum (erstellen und beitreten; der Warteraum selbst liegt unter /room/<Code>).
 *
 * Gelesen wird ueber die leichte Uebersicht (`GET /api/singleplayer-state/uebersicht`), geschrieben nur ueber die vorhandenen Routen:
 * `POST /api/singleplayer-state` (aktivieren, klonen, Snapshot, loeschen), `POST /api/new-game`, den Season-Start-Reset und die
 * Raum-Ereignisse des Sockets. Die dortigen Besitz- und Raumpruefungen bleiben die einzige Schranke.
 */

function storageKey(roomCode: string) {
  // Runtime rejoin token only. This is not team ownership or write authorization.
  return `oly-seat:${roomCode}`;
}

type Meldung = { text: string; art: "g" | "w" | "a" } | null;

function leseAnsichtAusUrl(): StartAnsicht {
  try {
    const v = new URLSearchParams(window.location.search).get("v");
    return v === "neu" || v === "raum" ? v : "start";
  } catch {
    return "start";
  }
}

export default function HomePage({ authEnabled = false }: { authEnabled?: boolean }) {
  const router = useRouter();
  const [ansicht, setAnsichtRoh] = useState<StartAnsicht>("start");
  const [uebersicht, setUebersicht] = useState<Uebersicht | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [aktionBusy, setAktionBusy] = useState(false);
  const [meldung, setMeldung] = useState<Meldung>(null);
  const [resetVorschau, setResetVorschau] = useState<ResetVorschau | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  // Online-Raum (unveraendert: Socket-Ereignisse createRoom / joinRoom / roomJoined / roomError).
  const [roomCode, setRoomCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [preset, setPreset] = useState<RaumVerteilung | null>(null);
  const [raumBusy, setRaumBusy] = useState(false);
  const [socketState, setSocketState] = useState<"connecting" | "connected" | "offline">("connecting");
  // Phase-1-Login: mit Session kommt der Anzeigename von dort statt aus einem frei editierbaren Feld.
  const [sessionDisplayName, setSessionDisplayName] = useState<string | null>(null);

  const neu = useNeuesSpiel({
    laden: ansicht === "neu",
    onAngelegt: () => {
      /* Das Blatt "Spielstand angelegt" zeigt `neu.angelegt`; die Liste wird beim Verlassen neu gelesen. */
    },
  });

  const setAnsicht = useCallback((a: StartAnsicht) => {
    setAnsichtRoh(a);
    try {
      const url = new URL(window.location.href);
      if (a === "start") url.searchParams.delete("v");
      else url.searchParams.set("v", a);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* Adressleiste ist nur Komfort. */
    }
  }, []);

  useEffect(() => {
    setAnsichtRoh(leseAnsichtAusUrl());
  }, []);

  useEffect(() => {
    if (!authEnabled) return undefined;
    let cancelled = false;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : { user: null }))
      .then((payload: { user: { displayName: string } | null }) => {
        if (cancelled || !payload.user) return;
        setSessionDisplayName(payload.user.displayName);
        setDisplayName(payload.user.displayName);
      })
      .catch(() => {
        /* Login ist optional - ohne Session bleibt der freie Name erhalten. */
      });
    return () => {
      cancelled = true;
    };
  }, [authEnabled]);

  const ladeUebersicht = useCallback(async () => {
    try {
      const response = await fetch("/api/singleplayer-state/uebersicht", { cache: "no-store" });
      if (response.ok) setUebersicht((await response.json()) as Uebersicht);
      else setMeldung({ text: "Die Spielstände konnten nicht gelesen werden.", art: "w" });
    } catch {
      setMeldung({ text: "Die Spielstände konnten nicht gelesen werden.", art: "w" });
    } finally {
      setGeladen(true);
    }
  }, []);

  useEffect(() => {
    void ladeUebersicht();
  }, [ladeUebersicht]);

  useEffect(() => {
    const socket = getClientSocket();
    function handleConnect() {
      setSocketState("connected");
      setMeldung((current) => (current?.text === "Verbindung zum Spiel-Server verloren. Bitte erneut versuchen." ? null : current));
    }
    function handleDisconnect() {
      setSocketState("offline");
      setRaumBusy(false);
    }
    function handleConnectError() {
      setSocketState("offline");
      setRaumBusy(false);
      setMeldung({ text: "Verbindung zum Spiel-Server verloren. Bitte erneut versuchen.", art: "w" });
    }
    function handleJoined(payload: RoomJoinedPayload) {
      localStorage.setItem(storageKey(payload.roomCode), payload.seatToken);
      setRaumBusy(false);
      router.push(`/room/${payload.roomCode}`);
    }
    function handleError(payload: RoomErrorPayload) {
      setMeldung({ text: payload.message, art: "w" });
      setRaumBusy(false);
    }
    setSocketState(socket.connected ? "connected" : "connecting");
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("roomJoined", handleJoined);
    socket.on("roomError", handleError);
    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("roomJoined", handleJoined);
      socket.off("roomError", handleError);
    };
  }, [router]);

  useEffect(() => {
    if (!raumBusy) return undefined;
    const timeout = window.setTimeout(() => {
      setRaumBusy(false);
      setMeldung({ text: "Keine Antwort vom Spiel-Server. Bitte erneut versuchen.", art: "w" });
    }, 8000);
    return () => window.clearTimeout(timeout);
  }, [raumBusy]);

  const aktiveId = uebersicht?.activeSaveId ?? null;

  /* ---------------------------------------------------------------- Spielstand-Aktionen */
  async function schreibe(body: Record<string, unknown>): Promise<{ ok: boolean; daten: Record<string, unknown> }> {
    const response = await fetch("/api/singleplayer-state?source=sqlite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const daten = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: response.ok, daten };
  }

  async function aktion(titel: string, lauf: () => Promise<string | null>) {
    if (aktionBusy) return;
    setAktionBusy(true);
    setMeldung(null);
    try {
      const text = await lauf();
      if (text) setMeldung({ text, art: "g" });
    } catch {
      setMeldung({ text: `${titel} ist fehlgeschlagen. Bitte erneut versuchen.`, art: "w" });
    } finally {
      await ladeUebersicht();
      setAktionBusy(false);
    }
  }

  const aktivieren = (s: SaveSummary) =>
    aktion("Aktivieren", async () => {
      const r = await schreibe({ action: "activate", saveId: s.saveId });
      if (!r.ok) throw new Error("activate");
      setResetVorschau(null);
      return `„${s.name}“ ist jetzt der aktive Spielstand.`;
    });

  const klonen = (s: SaveSummary) =>
    aktion("Klonen", async () => {
      const r = await schreibe({ action: "clone", sourceSaveId: s.saveId, name: `${s.name} Kopie` });
      if (!r.ok) throw new Error("clone");
      setResetVorschau(null);
      return `Kopie „${s.name} Kopie“ angelegt und aktiviert.`;
    });

  // Sicherungen entstehen ohne Wechsel (`activate: false`): der aktive Spielstand bleibt, es gibt keinen Zwischenzustand.
  const snapshot = (s: SaveSummary) =>
    aktion("Snapshot", async () => {
      const r = await schreibe({ action: "snapshot", sourceSaveId: s.saveId, name: `${s.name} Snapshot`, activate: false });
      if (!r.ok) throw new Error("snapshot");
      return `Snapshot von „${s.name}“ angelegt, der aktive Spielstand bleibt.`;
    });

  const sichern = () =>
    aktion("Sichern", async () => {
      const quelle = uebersicht?.saves.find((s) => s.saveId === aktiveId);
      if (!aktiveId) return null;
      const r = await schreibe({ action: "clone", sourceSaveId: aktiveId, name: `Sicherung ${formatGermanSaveTimestamp()}`, activate: false });
      if (!r.ok) throw new Error("sicherung");
      return `Sicherung von „${quelle?.name ?? "aktivem Spielstand"}“ angelegt, du spielst normal weiter.`;
    });

  const duplizieren = () => {
    const ziel = uebersicht?.saves.find((s) => s.saveId === aktiveId);
    if (ziel) void klonen(ziel);
  };

  const loeschen = (ids: string[]) =>
    aktion("Löschen", async () => {
      const r = await schreibe({ action: "delete", saveIds: ids });
      if (!r.ok) throw new Error("delete");
      const geloescht = (r.daten.deletedSaveIds as string[] | undefined)?.length ?? 0;
      const blockiert = (r.daten.blockedSaveIds as Array<{ reason: string }> | undefined) ?? [];
      if (blockiert.length > 0) {
        setMeldung({ text: `${geloescht} gelöscht, ${blockiert.length} nicht: ${blockiert[0]!.reason}`, art: "a" });
        return null;
      }
      return `${geloescht} Spielstand${geloescht === 1 ? "" : "stände"} gelöscht.`;
    });

  async function resetLauf(ausfuehren: boolean) {
    const aktiv = uebersicht?.aktiv;
    if (!aktiv || resetBusy) return;
    setResetBusy(true);
    try {
      const response = await fetch(
        `/api/singleplayer-state/season-start-reset?${new URLSearchParams({ saveId: aktiv.saveId, seasonId: aktiv.saisonId, source: "sqlite" }).toString()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dryRun: !ausfuehren, confirmToken: ausfuehren ? SEASON_START_RESET_CONFIRM_TOKEN : undefined }),
        },
      );
      const payload = (await response.json()) as ResetVorschau & { error?: string };
      if (!response.ok) {
        setMeldung({ text: payload.error ?? "Der Saisonstart-Reset ist fehlgeschlagen.", art: "w" });
        return;
      }
      setResetVorschau(payload);
      if (ausfuehren && payload.executed) {
        setMeldung({ text: "Der aktive Spielstand wurde auf den Saisonstart zurückgesetzt.", art: "g" });
        setResetVorschau(null);
        await ladeUebersicht();
      }
    } catch {
      setMeldung({ text: "Der Saisonstart-Reset ist fehlgeschlagen.", art: "w" });
    } finally {
      setResetBusy(false);
    }
  }

  function resetAusfuehren() {
    if (!window.confirm("Aktiven Spielstand jetzt hart auf den Saisonstart zurücksetzen?")) return;
    void resetLauf(true);
  }

  /* ---------------------------------------------------------------- Raum und Sonstiges */
  async function abmelden() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/login");
    }
  }

  // Zurueck in den Raum (23.12.): ist der aktive Spielstand an einen Raum gebunden, fuehrt „Weiterspielen“ dorthin — ohne Raum
  // liesse sich dort nicht abgeben.
  const meineRaeume = useMeineRaeume();
  const raumDesAktiven = meineRaeume.find((raum) => raum.saveId === aktiveId) ?? null;
  const weiter = () => router.push(raumDesAktiven ? `/room/${raumDesAktiven.roomCode}` : "/foundation");
  const anmeldeName = sessionDisplayName;

  // Vorbelegung: die Klubs des Spielstands bleiben. Ein Preset würde sie beim Spielstart überschreiben.
  const verteilung: RaumVerteilung = preset ?? (aktiveId ? "stand" : "chris_1_rest_ai");
  const onlineProps = {
    verbindung: socketState,
    busy: raumBusy,
    anzeigename: displayName,
    anzeigenameFest: Boolean(sessionDisplayName),
    onAnzeigename: setDisplayName,
    preset: verteilung,
    mitStand: Boolean(aktiveId),
    onPreset: setPreset,
    code: roomCode,
    onCode: setRoomCode,
    onErstellen: () => {
      setMeldung(null);
      setRaumBusy(true);
      getClientSocket().emit("createRoom", { displayName, preset: verteilung === "stand" ? undefined : verteilung, saveId: aktiveId ?? undefined });
    },
    onBeitreten: () => {
      setMeldung(null);
      setRaumBusy(true);
      getClientSocket().emit("joinRoom", { roomCode, displayName });
    },
  } as const;

  const cta =
    ansicht === "start" && aktiveId && !raumDesAktiven ? (
      <button type="button" className="sm-btn sm-haupt" onClick={weiter} data-testid="solo-continue-kopf">
        Weiterspielen <Ico name="weiter" />
      </button>
    ) : null;

  return (
    <StartRahmen
      ansicht={ansicht}
      anmeldeName={anmeldeName}
      onAnsicht={(a) => {
        setAnsicht(a);
        setMeldung(null);
      }}
      onAbmelden={authEnabled ? () => void abmelden() : undefined}
      cta={cta}
      meldung={meldung}
      dock={ansicht === "neu" && !neu.angelegt ? <NeuesSpielDock z={neu} gesperrt={false} /> : undefined}
    >
      {meineRaeume.map((raum) => (
        <div key={raum.roomCode} className="sm-raumzurueck" data-testid="start-raum-zurueck">
          <span>
            <strong>Dein Online-Raum {raum.roomCode} läuft noch</strong>
            {raum.mit.length > 0 ? ` mit ${raum.mit.join(" und ")}` : ""}.
          </span>
          <a className="sm-btn sm-haupt" href={`/room/${raum.roomCode}`}>
            Zurück in den Raum <Ico name="weiter" />
          </a>
        </div>
      ))}
      {ansicht === "start" ? (
        <SpielstaendeSicht
          uebersicht={uebersicht}
          geladen={geladen}
          busy={aktionBusy}
          gesperrt={false}
          regelstand={neu.vorschau?.regelstand ?? null}
          online={onlineProps}
          resetVorschau={resetVorschau}
          resetBusy={resetBusy}
          onWeiter={weiter}
          weiterText={raumDesAktiven ? "Zurück in den Raum" : "Weiterspielen"}
          onNeu={() => setAnsicht("neu")}
          onAktivieren={(s) => void aktivieren(s)}
          onKlonen={(s) => void klonen(s)}
          onSnapshot={(s) => void snapshot(s)}
          onLoeschen={(ids) => void loeschen(ids)}
          onSichern={() => void sichern()}
          onDuplizieren={duplizieren}
          onResetPruefen={() => void resetLauf(false)}
          onResetAusfuehren={resetAusfuehren}
        />
      ) : null}
      {ansicht === "neu" ? <NeuesSpielSicht z={neu} gesperrt={false} /> : null}
      {ansicht === "raum" ? (
        <div className="sm-sicht sm-an sm-s-raumstart" data-testid="start-raum">
          <OnlineRaumKarte {...onlineProps} gross />
          <section className="sm-pan">
            <header>
              <h2>So läuft ein Online-Raum</h2>
              <small>Gastgeber und Mitspieler</small>
            </header>
            <div className="sm-in">
              <ol className="sm-ablauf">
                <li>Der Gastgeber erstellt den Raum und wählt die Team-Verteilung. Der Raum nimmt den aktiven Spielstand mit, sonst entsteht beim Start ein frischer.</li>
                <li>Der Mitspieler tritt mit dem Raum-Code (oder dem Einladungslink) bei.</li>
                <li>Im Warteraum meldet jeder „Bereit“, der Gastgeber verteilt bei Bedarf die Teams neu und startet das Spiel.</li>
                <li>Danach geht es über „Zum Spiel“ in die Saison, in der jeder seine Teams spielt. Die Teams der KI laufen automatisch.</li>
              </ol>
              <p className="sm-leise sm-hinweis">Ein Spielstand mit eigenen Klubs für Franky und Ramona entsteht unter „Neues Spiel“; der Raum ist für das gemeinsame Spielen eines Spielstands.</p>
            </div>
          </section>
        </div>
      ) : null}
      {neu.angelegt ? <AngelegtBlatt ergebnis={neu.angelegt} onZu={() => { neu.schliesseBlatt(); void ladeUebersicht(); setAnsicht("start"); }} onWeiter={(id) => router.push(`/foundation?saveId=${encodeURIComponent(id)}&view=home`)} /> : null}
    </StartRahmen>
  );
}

function AngelegtBlatt({ ergebnis, onZu, onWeiter }: { ergebnis: NewGameSetupApplyResult; onZu: () => void; onWeiter: (saveId: string) => void }) {
  return (
    <div className="sm-schleier sm-an" role="dialog" aria-modal="true" aria-label="Spielstand angelegt" data-testid="neues-spiel-angelegt">
      <div className="sm-blatt">
        <header>
          <em>Spielstand angelegt</em>
          <h2>{ergebnis.save.name}</h2>
        </header>
        <div className="sm-in">
          <p className="sm-leise sm-blatt-text">
            Der Spielstand ist aktiv, der vorherige bleibt in der Liste. Die KI-Teams bereiten sich im Hintergrund vor. Dein Weg zum ersten Spieltag:
          </p>
          <div className="sm-schritte">
            {FLOW_SCHRITTE.map((f) => (
              <div key={f.stepId}>
                <strong>{f.titel}</strong>
                {f.text}
              </div>
            ))}
          </div>
        </div>
        <footer>
          <button type="button" className="sm-btn" onClick={onZu}>
            Zurück zur Spielstandwahl
          </button>
          <button type="button" className="sm-btn sm-haupt" onClick={() => onWeiter(ergebnis.save.saveId)} data-testid="neues-spiel-zur-saison-info">
            Zur Saison-Info <Ico name="weiter" />
          </button>
        </footer>
      </div>
    </div>
  );
}
