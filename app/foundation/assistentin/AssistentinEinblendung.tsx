"use client";

/**
 * Die Assistentin als Einblendung unten rechts (27.12.): Porträt, ein Satz, die Knöpfe. Weggeklickt bleibt ein kleines Symbol
 * am Rand mit der Zahl neuer Anliegen; das merkt sich der Browser je Spielstand und Team. Sie klappt nie von selbst wieder auf.
 * Regeln und Sätze: `lib/assistent/einblendung.ts`.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { ErzaehlMir } from "@/app/foundation/assistentin/ErzaehlMir";
import { bedienbares, freierAbstand } from "@/app/foundation/assistentin/freier-platz";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { assistentinPortrait } from "@/lib/assistent/assistentin-portraet";
import { EINBLENDUNG_LEER, anliegenFuer, einblendungGibtEs, ergaenze, leseEinblendungMerker, mitEinsatzliste, type Anliegen, type EinblendungMerker, type EinblendungZiel } from "@/lib/assistent/einblendung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getPlayerPortraitMediaModel } from "@/lib/data/mediaAssets";
import { abonniereEinsatzlisteLuecken, getEinsatzlisteLuecken } from "@/lib/foundation/einsatzliste-luecken-store";
import { oeffneAngebotsTisch } from "@/lib/foundation/angebots-tisch-ruf";
import { angebotsTischAktivFuer } from "@/lib/resolve/angebots-tisch";
import { withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { formatRoomWriteErrorCode } from "@/lib/room/parse-room-write-context";

import "./einblendung.css";

/** Höher als so weit vom unteren Rand rückt die Karte nicht; das Symbol darf weiter nach oben. */
const KARTE_HOECHSTENS = 220;
const SYMBOL_BIS_ANTEIL = 0.7;

type Platz = { ansicht: string; karte: number | null; symbol: number | null };

/**
 * Misst, solange die Seite offen ist, wo Karte und Symbol nichts verdecken. `karte: null` in einem gemessenen Platz: kein Platz,
 * sie bleibt beim Symbol. Vor der ersten Messung ist alles `null`.
 */
function useFreierPlatz(ansicht: string) {
  const [platz, setPlatz] = useState<Platz | null>(null);
  const karteRef = useRef<HTMLElement | null>(null);
  // Die letzte bekannte Größe: ist kein Platz, steht die Karte nicht im Baum und wird trotzdem weiter gesucht.
  const groesse = useRef<{ breite: number; hoehe: number } | null>(null);
  useEffect(() => {
    const miss = () => {
      const karte = karteRef.current;
      if (karte) groesse.current = { breite: karte.offsetWidth, hoehe: karte.offsetHeight };
      const schrift = Math.min(20, Math.max(14, window.innerWidth * 0.0042 + 7));
      const fenster = { breite: window.innerWidth, hoehe: window.innerHeight };
      const belegt = bedienbares(document);
      const neu: Platz = {
        ansicht,
        karte: groesse.current
          ? freierAbstand({ ...groesse.current, rechts: 0.9 * schrift, ab: Math.round(0.9 * schrift), bis: KARTE_HOECHSTENS, fenster, belegt })
          : null,
        symbol: freierAbstand({ breite: 3.2 * schrift, hoehe: 3.6 * schrift, rechts: 0, ab: Math.round(4.5 * schrift), bis: fenster.hoehe * SYMBOL_BIS_ANTEIL, fenster, belegt }),
      };
      setPlatz((alt) => (alt && alt.ansicht === neu.ansicht && alt.karte === neu.karte && alt.symbol === neu.symbol ? alt : neu));
    };
    // Die Seiten laden nach; deshalb wird nachgemessen, solange sie offen ist.
    const erst = window.setTimeout(miss, 60);
    const dann = window.setInterval(miss, 700);
    window.addEventListener("resize", miss);
    return () => {
      window.clearTimeout(erst);
      window.clearInterval(dann);
      window.removeEventListener("resize", miss);
    };
  }, [ansicht]);
  return { karteRef, platz: platz?.ansicht === ansicht ? platz : null };
}

const MERKER_EREIGNIS = "oly:assistentin-merker";

function abonniere(melde: () => void) {
  window.addEventListener("storage", melde);
  window.addEventListener(MERKER_EREIGNIS, melde);
  return () => {
    window.removeEventListener("storage", melde);
    window.removeEventListener(MERKER_EREIGNIS, melde);
  };
}

function lies(schluessel: string): string {
  try {
    return window.localStorage.getItem(schluessel) ?? "";
  } catch {
    return "";
  }
}

export function AssistentinEinblendung(props: {
  gameState: GameState;
  teamId: string;
  saveId: string;
  roomContext: unknown;
  ansicht: string;
  gesperrt: boolean;
  onAnsicht: (ansicht: EinblendungZiel) => void;
  /** Führt zu „Deine Woche“, wo ihre Grenzen stehen. */
  onGrenzen: () => void;
  onSpieler: (playerId: string) => void;
  onTeam: (teamId: string) => void;
  onGespeichert: () => Promise<unknown>;
}) {
  const { gameState, teamId, saveId, ansicht } = props;
  const schluessel = `oly:assistentin:${saveId}:${teamId}`;
  // Auf dem Server gibt es keinen Merker: `null` = noch nichts zeigen, sonst blitzt eine weggeklickte Karte auf.
  const roh = useSyncExternalStore(abonniere, () => lies(schluessel), () => null);
  const [fluechtig, setFluechtig] = useState<EinblendungMerker | null>(null);
  const merker = fluechtig ?? (roh ? leseEinblendungMerker(roh) : EINBLENDUNG_LEER);
  const [schreibt, setSchreibt] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  // Selbst aufgeklappt auf einer Seite ohne eigenes Anliegen: gilt nur bis zum nächsten Seitenwechsel.
  const [geholtAuf, setGeholtAuf] = useState<string | null>(null);

  const gerechnet = useMemo(() => anliegenFuer(gameState, teamId), [gameState, teamId]);
  const einsatzliste = useSyncExternalStore(abonniereEinsatzlisteLuecken, getEinsatzlisteLuecken, () => null);
  const aufTaktik = ansicht === "lineup" || ansicht === "lineupV2";
  const anliegen = mitEinsatzliste(gerechnet, aufTaktik ? einsatzliste : null, gameState.matchdayState?.matchdayId);
  const offen = anliegen.filter((a) => !merker.abgetan.includes(a.schluessel));
  const hier = offen.filter((a) => a.seiten.includes(ansicht));
  const geholt = geholtAuf === ansicht;
  const sortiert = [...hier, ...offen.filter((a) => !a.seiten.includes(ansicht))];
  const gewuenscht = !merker.zu && (hier.length > 0 || geholt);
  const { karteRef, platz } = useFreierPlatz(ansicht);
  // Selbst geholt zeigt sie sich immer; von sich aus nur, wo sie nichts verdeckt.
  const sichtbar = gewuenscht && (geholt || platz == null || platz.karte != null);
  const gemessen = geholt || platz?.karte != null;
  const [wahl, setWahl] = useState<{ ansicht: string; nr: number }>({ ansicht: "", nr: 0 });
  const reihe = geholt || hier.length === 0 ? sortiert : hier;
  const nr = wahl.ansicht === ansicht && reihe.length > 0 ? wahl.nr % reihe.length : 0;
  const jetzt: Anliegen | null = reihe[nr] ?? null;
  const neu = offen.filter((a) => !merker.gesehen.includes(a.schluessel)).length;

  function merke(teil: Partial<EinblendungMerker>) {
    const naechster = { ...merker, ...teil };
    try {
      window.localStorage.setItem(schluessel, JSON.stringify(naechster));
      setFluechtig(null);
      window.dispatchEvent(new Event(MERKER_EREIGNIS));
    } catch {
      setFluechtig(naechster);
    }
  }

  // Was gerade auf dem Schirm steht, ist nicht mehr neu.
  const gezeigt = sichtbar && gemessen && jetzt && roh != null && !merker.gesehen.includes(jetzt.schluessel) ? jetzt.schluessel : null;
  useEffect(() => {
    if (!gezeigt) return;
    try {
      const bisher = leseEinblendungMerker(lies(schluessel));
      window.localStorage.setItem(schluessel, JSON.stringify({ ...bisher, gesehen: ergaenze(bisher.gesehen, [gezeigt]) }));
      window.dispatchEvent(new Event(MERKER_EREIGNIS));
    } catch {
      // Ohne Speicher bleibt die Zahl stehen, sonst ändert sich nichts.
    }
  }, [gezeigt, schluessel]);

  if (roh == null || !einblendungGibtEs(gameState, teamId)) return null;

  const portrait = assistentinPortrait(gameState);
  const bild = portrait ? <OptimizedMediaImage className="asse-portrait" src={portrait} alt="" fallbackLabel="A" loading="eager" /> : <span className="asse-portrait">A</span>;

  if (!sichtbar) {
    return (
      <button
        type="button"
        className="asse-symbol"
        style={platz?.symbol == null ? undefined : { bottom: platz.symbol }}
        data-testid="assistentin-symbol"
        aria-label={neu > 0 ? `Assistentin einblenden, ${neu} neu` : "Assistentin einblenden"}
        title="Deine Assistentin"
        onClick={() => {
          setGeholtAuf(ansicht);
          setWahl({ ansicht, nr: 0 });
          if (merker.zu) merke({ zu: false });
        }}
      >
        {bild}
        {neu > 0 ? <b data-testid="assistentin-neu">{neu}</b> : null}
      </button>
    );
  }

  const gesperrt = props.gesperrt || schreibt;

  async function antworte(hinweis: string, antwort: "so_machen" | "lass_mal" | "doch_nicht") {
    if (gesperrt) return;
    setSchreibt(true);
    setFehler(null);
    try {
      const body = withRoomContextBody(
        { saveId, teamId, hinweis: { schluessel: hinweis, antwort }, activeManagerTeamId: teamId, controlMode: "manual" as const },
        props.roomContext as Parameters<typeof withRoomContextBody>[1],
      );
      const response = await fetch("/api/assistent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        setFehler(
          payload.error === "hinweis_veraltet"
            ? "Die Lage hat sich geändert, schau noch einmal hin."
            : (formatRoomWriteErrorCode(payload.error) ?? "Das konnte nicht gespeichert werden."),
        );
        if (payload.error !== "hinweis_veraltet") return;
      }
      await props.onGespeichert();
    } catch {
      setFehler("Das konnte nicht gespeichert werden.");
    } finally {
      setSchreibt(false);
    }
  }

  const lassMal = (a: Anliegen) => {
    if (a.hinweisSchluessel) void antworte(a.hinweisSchluessel, "lass_mal");
    else merke({ abgetan: ergaenze(merker.abgetan, [a.schluessel]) });
  };

  const player = jetzt?.playerId ? gameState.players.find((p) => p.id === jetzt.playerId) : null;
  const gesicht = player ? getPlayerPortraitMediaModel(player) : null;
  const knopf = jetzt?.knopf;
  // Ohne Angebotstisch führt „Ansehen“ ins Postfach. Auf der Zielseite selbst braucht es den Knopf nicht.
  const ziel: EinblendungZiel | null =
    knopf?.art === "ansicht" ? knopf.ansicht : knopf?.art === "tisch" && !angebotsTischAktivFuer(gameState) ? "inboxV2" : null;
  const zeigeKnopf = knopf && ziel !== ansicht && !(aufTaktik && ziel === "lineup");
  const schreibKnopf = knopf?.art === "so_machen" || knopf?.art === "doch_nicht";

  return (
    <aside ref={karteRef} className="asse" style={{ ...(platz?.karte == null ? null : { bottom: platz.karte }), ...(gemessen ? null : { visibility: "hidden" }) }} aria-label="Deine Assistentin" data-testid="assistentin-einblendung">
      <header>
        <b>Deine Assistentin</b>
        {reihe.length > 1 ? (
          <button type="button" className="asse-weiter" data-testid="assistentin-naechstes" onClick={() => setWahl({ ansicht, nr: nr + 1 })}>
            {nr + 1} von {reihe.length} ›
          </button>
        ) : null}
        <button
          type="button"
          className="asse-zu"
          aria-label="Wegklicken"
          title="Wegklicken"
          data-testid="assistentin-wegklicken"
          onClick={() => {
            setGeholtAuf(null);
            merke({ zu: true, gesehen: ergaenze(merker.gesehen, reihe.map((a) => a.schluessel)) });
          }}
        >
          ✕
        </button>
      </header>
      <div className="asse-kopf">
        {bild}
        <div>
          {jetzt && !jetzt.seiten.includes(ansicht) ? <small className="asse-woanders">Gehört nicht zu dieser Seite:</small> : null}
          <p data-testid="assistentin-angebot">„{jetzt?.satz ?? "Hier habe ich gerade nichts für dich."}“</p>
          {jetzt?.grund ? <small>{jetzt.grund}</small> : null}
          {fehler ? <small className="asse-fehler">{fehler}</small> : null}
        </div>
      </div>
      {jetzt ? (
        <div className="asse-knoepfe">
          {zeigeKnopf ? (
            <button
              type="button"
              className="asse-ja"
              data-testid="assistentin-ja"
              disabled={schreibKnopf && gesperrt}
              onClick={() => {
                if (knopf.art === "so_machen" || knopf.art === "doch_nicht") void antworte(knopf.hinweis, knopf.art);
                else if (knopf.art === "luecken") einsatzliste?.fuellen();
                else if (knopf.art === "andere_disziplin") einsatzliste?.wechseln();
                else if (knopf.art === "karten") einsatzliste?.karten();
                else if (ziel) props.onAnsicht(ziel);
                else if (knopf.art === "tisch") oeffneAngebotsTisch({ angebotId: knopf.angebotId });
              }}
            >
              {knopf.label}
            </button>
          ) : null}
          {player ? (
            <button type="button" className="asse-gesicht" title={player.name} aria-label={`Profil von ${player.name}`} onClick={() => props.onSpieler(player.id)}>
              <OptimizedMediaImage className="asse-gesichtbild" src={gesicht?.src} alt="" fallbackLabel={gesicht?.initials} />
            </button>
          ) : null}
          <button type="button" className="asse-nein" data-testid="assistentin-abtun" disabled={jetzt.hinweisSchluessel != null && gesperrt} onClick={() => lassMal(jetzt)}>
            Lass mal
          </button>
        </div>
      ) : null}
      <ErzaehlMir
        key={teamId}
        gameState={gameState}
        teamId={teamId}
        saveId={saveId}
        roomContext={props.roomContext}
        onSpieler={props.onSpieler}
        onTeam={props.onTeam}
      />
      <button type="button" className="asse-grenzen" data-testid="assistentin-zu-grenzen" onClick={props.onGrenzen}>
        Grenzen einstellen ›
      </button>
    </aside>
  );
}
