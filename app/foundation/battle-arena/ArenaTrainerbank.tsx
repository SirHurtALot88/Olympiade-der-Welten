"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { readFoundationRoomContextFromLocation, withRoomContextBody } from "@/lib/room/foundation-room-context-client";

import "./arena-trainerbank.css";

/**
 * TRAINERBANK (30.12., docs/regeln/eingriffe-zurufe.md): die Knoepfe fuer Zurufe im laufenden Spiel. Gemeinsam fuer alle Disziplinen: was zu rufen ist,
 * sagt der Motor (`window.__arena.zurufStand()`); ohne Anschluss oder Regel erscheint nichts. Gerufen wird im Motor (`zuruf`), gespeichert ueber
 * `/api/arena/zurufe` genau der Eintrag, den der Motor zurueckgibt (gezeigt = gebucht). `speichern` = false: Probe im Arena-Reiter, zaehlt nicht.
 */
type Ruf = { seite: number; e: number; t: number; art: "zuruf" | "haltung" | "uebernahme"; befehl: string; n?: string | null };
type Figur = { n: string; kraft?: number; lage?: string; fertig?: boolean; raus?: boolean; befehle: Record<string, { hoert: string; grund: string | null }> };
type Seite = { seite: number; name: string; vorrat: number; sperreS: number; haltung: string; mensch: boolean; figuren: Figur[] };
type Stand =
  | { an: false }
  | {
      an: true;
      disziplin: string;
      abschnittName: string;
      fertig: boolean;
      befehle: Record<string, string>;
      haltungen: Record<string, string> | null;
      vorratMax: number;
      seiten: Seite[];
    };
type Motor = {
  zurufStand?: () => Stand;
  zuruf?: (seite: number, ruf: { art: Ruf["art"]; befehl?: string; n?: string | null }) => { ruf?: Ruf; fehler?: string };
  zurufeSetzen?: (liste: Ruf[]) => { neu: number; neuBauen: boolean };
};

const motor = () => (window as unknown as { __arena?: Motor }).__arena;
const BEFEHL_TASTEN = ["q", "w", "e", "r"];
const ERKLAERUNG: Record<string, string> = {
  angriff: "Der Fahrer tritt sofort an. Mit Kraft zahlt es sich aus, müde oder gleich nach dem Start bricht er ein.",
  feld: "Der Fahrer ruht sich in der Gruppe aus. Ein Müder tankt Kraft, ein Frischer verliert Zeit.",
  opfern: "Der Fahrer arbeitet für den Kapitän. Das hilft nur, wenn er selbst Kraft hat und der Kapitän nah ist.",
  risiko: "Alles auf eine Karte. Mit Nerven und Kraft schneller, sonst rutscht er und verliert Zeit.",
  kapitaen: "Alle fahren für den Kapitän (Grundeinstellung).",
  tempo: "Das Team drückt aufs Tempo und verbraucht mehr Kraft.",
  frei: "Jeder fährt für sich: mehr Angriffe, keine Führungsarbeit.",
};

export default function ArenaTrainerbank({
  saveId,
  matchdayId,
  disziplin,
  heimTeamId,
  gastTeamId,
  ownTeamId,
  speichern,
  quickSim,
}: {
  saveId: string | null | undefined;
  matchdayId: string | null | undefined;
  disziplin: string | null | undefined;
  heimTeamId: string;
  gastTeamId: string;
  ownTeamId: string | null;
  speichern: boolean;
  /** Das Spiel wird gerade vorgespult: dann ruft der Co-Trainer (Zuschauen ist kein Zwang). */
  quickSim: boolean;
}) {
  const seite = ownTeamId === heimTeamId ? 0 : ownTeamId === gastTeamId ? 1 : null;
  const [stand, setStand] = useState<Stand>({ an: false });
  const [wahl, setWahl] = useState<string | null>(null);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [offen, setOffen] = useState(true);
  const [gesehen, setGesehen] = useState(false);
  const gemeldetRef = useRef<string | null>(null);
  // Die Schreibwege nacheinander: sonst koennte ein spaeterer Ruf vor einem frueheren ankommen und abgelehnt werden.
  const reiheRef = useRef<Promise<unknown>>(Promise.resolve());
  const speicherbar = speichern && Boolean(saveId) && Boolean(matchdayId) && Boolean(disziplin);

  const sende = useCallback(
    (inhalt: { ruf?: Ruf; fertig?: boolean }) => {
      if (!speicherbar || !ownTeamId) return;
      reiheRef.current = reiheRef.current.then(async () => {
        try {
          const antwort = await fetch("/api/arena/zurufe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(
              withRoomContextBody(
                { saveId, matchdayId, disziplin, teamId: ownTeamId, activeManagerTeamId: ownTeamId, ...inhalt },
                readFoundationRoomContextFromLocation(),
              ),
            ),
          });
          const daten = (await antwort.json().catch(() => ({}))) as { ok?: boolean; meldung?: string };
          if (!antwort.ok || !daten.ok) setHinweis(`Nicht gespeichert: ${daten.meldung ?? "Fehler"}`);
        } catch {
          setHinweis("Nicht gespeichert: keine Verbindung.");
        }
      });
    },
    [speicherbar, ownTeamId, saveId, matchdayId, disziplin],
  );

  const uebernommenRef = useRef<string | null>(null);

  // Stand aus dem Motor lesen
  useEffect(() => {
    const takt = window.setInterval(() => setStand(motor()?.zurufStand?.() ?? { an: false }), 250);
    return () => window.clearInterval(takt);
  }, []);

  // Rufe vom Server holen (zweiter Mensch, Neuladen) und in den Motor geben
  useEffect(() => {
    if (!speicherbar) return;
    let ab = false;
    setGesehen(false);
    const hole = async () => {
      if (!motor()?.zurufStand?.().an) return;
      try {
        const q = new URLSearchParams({ saveId: saveId!, matchdayId: matchdayId!, disziplin: disziplin!, teamIds: `${heimTeamId},${gastTeamId}` });
        const daten = (await (await fetch(`/api/arena/zurufe?${q}`, { cache: "no-store" })).json()) as { ok?: boolean; teams?: Array<{ liste: Omit<Ruf, "seite">[]; fertig?: boolean }> };
        if (ab || !daten.ok || !daten.teams) return;
        const liste = daten.teams.flatMap((team, i) => team.liste.map((r) => ({ ...r, seite: i })));
        if (seite != null && daten.teams[seite]?.fertig) setGesehen(true);
        const gesetzt = liste.length ? motor()?.zurufeSetzen?.(liste) : null;
        if (gesetzt?.neuBauen) setHinweis("Neue Zurufe vom Gegner: zum Nachsehen das Rennen neu öffnen.");
      } catch {
        // naechster Versuch
      }
    };
    void hole();
    const takt = window.setInterval(() => void hole(), 3000);
    return () => {
      ab = true;
      window.clearInterval(takt);
    };
  }, [speicherbar, saveId, matchdayId, disziplin, heimTeamId, gastTeamId, seite]);

  // Ende gesehen: danach gilt kein Ruf mehr
  useEffect(() => {
    const schluessel = `${matchdayId}|${disziplin}|${ownTeamId}`;
    if (stand.an && stand.fertig && seite != null && gemeldetRef.current !== schluessel) {
      gemeldetRef.current = schluessel;
      sende({ fertig: true });
    }
  }, [stand, seite, matchdayId, disziplin, ownTeamId, sende]);

  const mein = stand.an && seite != null ? stand.seiten[seite] : null;

  // Wer zuschaut, coacht selbst: sonst verbraucht der Co-Trainer die drei Zurufe, bevor man den ersten geben kann. Einmal je Spiel; wird vorgespult,
  // bekommt der Co-Trainer das Rufen zurueck. Ein Spiel wartet dabei nie.
  useEffect(() => {
    if (!stand.an || !mein || stand.fertig || gesehen) return;
    const schluessel = `${matchdayId}|${disziplin}|${ownTeamId}|${quickSim ? "co" : "selbst"}`;
    if (uebernommenRef.current === schluessel) return;
    uebernommenRef.current = schluessel;
    if (quickSim ? mein.mensch : !mein.mensch) {
      const ergebnis = motor()?.zuruf?.(mein.seite, { art: "uebernahme", befehl: quickSim ? "co" : "selbst" });
      if (ergebnis?.ruf) sende({ ruf: ergebnis.ruf });
    }
  }, [stand, mein, gesehen, quickSim, matchdayId, disziplin, ownTeamId, sende]);
  const figur = mein ? (mein.figuren.find((f) => f.n === wahl && !f.fertig && !f.raus) ?? mein.figuren.find((f) => !f.fertig && !f.raus) ?? null) : null;
  const gesperrt = gesehen || (stand.an && stand.fertig);

  const rufe = useCallback(
    (art: Ruf["art"], befehl?: string, n?: string | null) => {
      if (seite == null || gesperrt) return;
      const ergebnis = motor()?.zuruf?.(seite, { art, befehl, n });
      if (!ergebnis) return;
      if (ergebnis.fehler) setHinweis(ergebnis.fehler);
      else if (ergebnis.ruf) {
        setHinweis(null);
        sende({ ruf: ergebnis.ruf });
      }
    },
    [seite, gesperrt, sende],
  );

  useEffect(() => {
    if (!stand.an || !mein) return;
    const taste = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
      const ziel = ev.target as HTMLElement | null;
      if (ziel && (ziel.tagName === "INPUT" || ziel.tagName === "SELECT" || ziel.tagName === "TEXTAREA")) return;
      const nr = Number(ev.key);
      if (Number.isInteger(nr) && nr >= 1 && nr <= mein.figuren.length) {
        setWahl(mein.figuren[nr - 1]!.n);
        return;
      }
      const i = BEFEHL_TASTEN.indexOf(ev.key.toLowerCase());
      const befehl = i >= 0 ? Object.keys(stand.befehle)[i] : undefined;
      if (befehl && figur) rufe("zuruf", befehl, figur.n);
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [stand, mein, figur, rufe]);

  // Nach dem Rennen ist nichts mehr zu rufen: das Feld läge sonst über Endstand und Ligatabelle (Probelauf 30.12.).
  if (!stand.an || !mein || stand.fertig) return null;
  return (
    <div className="oly-trainerbank" data-testid="arena-trainerbank" data-offen={offen ? "1" : "0"}>
      <button type="button" className="tb-kopf" onClick={() => setOffen((o) => !o)} title={offen ? "Einklappen" : "Ausklappen"}>
        <b>Zurufe</b>
        <span className="tb-vorrat" aria-label={`Noch ${mein.vorrat} von ${stand.vorratMax} Zurufen`}>
          {Array.from({ length: stand.vorratMax }, (_, i) => (
            <i key={i} data-voll={i < mein.vorrat ? "1" : "0"} />
          ))}
        </span>
        <small>{gesperrt ? "Rennen vorbei" : mein.sperreS > 0 ? `wieder in ${mein.sperreS} s` : speichern ? "bereit" : "Probe, zählt nicht"}</small>
      </button>
      {offen ? (
        <>
          <div className="tb-fahrer">
            {mein.figuren.map((f, i) => (
              <button type="button" key={f.n} data-wahl={figur?.n === f.n ? "1" : "0"} disabled={f.fertig || f.raus} onClick={() => setWahl(f.n)} title={`Taste ${i + 1}`}>
                <b>{f.n}</b>
                <small>{f.fertig ? "im Ziel" : f.raus ? "raus" : `Kraft ${f.kraft ?? 0} %`}</small>
              </button>
            ))}
          </div>
          {figur?.lage ? <div className="tb-lage">{figur.n}: Kraft {figur.kraft ?? 0} % · {figur.lage}</div> : null}
          <div className="tb-befehle">
            {Object.entries(stand.befehle).map(([id, wort], i) => {
              const lage = figur?.befehle[id];
              return (
                <button
                  type="button"
                  key={id}
                  data-befehl={id}
                  disabled={!figur || gesperrt || Boolean(lage?.grund)}
                  onClick={() => figur && rufe("zuruf", id, figur.n)}
                  title={`${ERKLAERUNG[id] ?? ""} Taste ${BEFEHL_TASTEN[i]?.toUpperCase()}. ${lage?.grund ? `Geht gerade nicht: ${lage.grund}.` : ""}`}
                >
                  <b>{wort}</b>
                  <small>{lage?.grund ?? lage?.hoert ?? ""}</small>
                </button>
              );
            })}
          </div>
          {stand.haltungen ? (
            <div className="tb-haltung" role="group" aria-label="Team-Haltung">
              {Object.entries(stand.haltungen).map(([id, wort]) => (
                <button type="button" key={id} data-wahl={mein.haltung === id ? "1" : "0"} disabled={gesperrt} onClick={() => rufe("haltung", id)} title={ERKLAERUNG[id]}>
                  {wort}
                </button>
              ))}
            </div>
          ) : null}
          <div className="tb-fuss">
            <span>{stand.abschnittName}</span>
            <button
              type="button"
              disabled={gesperrt}
              onClick={() => rufe("uebernahme", mein.mensch ? "co" : "selbst")}
              title="Umschalten: rufst du selbst oder der Co-Trainer? Er nutzt denselben Vorrat."
            >
              {mein.mensch ? "Du coachst · Co-Trainer rufen lassen" : "Co-Trainer ruft · selbst coachen"}
            </button>
          </div>
          {hinweis ? <p className="tb-hinweis">{hinweis}</p> : null}
        </>
      ) : null}
    </div>
  );
}
