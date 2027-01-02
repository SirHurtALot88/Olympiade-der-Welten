"use client";

/**
 * TUTORIAL-HOST (13.12.): der „?“-Knopf im Regieband (links neben dem gelben WEITER) plus alles, was dahinter liegt: Start-Fenster, Touren,
 * Abschluss-Fenster, Hilfe-Menue. Mehrspieler: der Stand haengt am BESITZER des aktiven Teams (`activeManagerTeamId`, nie `teams[0]`), geschrieben wird nur
 * ueber den Server-Schreibweg (`/api/team-settings/tutorial` hinter `authorizeServerRoomWrite`). Delegierte Bereiche fallen aus der Tour.
 *
 * Ein Tutorial haelt nie einen Spieltag auf: es liest Ansicht, Ziel und Spielstand, schreibt nur `seasonState.tutorialStand`, und jeder Schritt hat ein
 * „Spaeter“. Notbremse: `OLY_TUTORIAL=aus` (Server) laesst den Host nichts rendern.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { GameState } from "@/lib/data/olyDataTypes";
import { alleZielKennungen } from "@/lib/tutorial/touren";
import {
  findeSeitenTour,
  istKapitelDurch,
  istKapitelVerlassen,
  istSchrittEntfallen,
  istSeitenTourDurchKapitelAbgedeckt,
  ansichtKanonisch,
  naechsterGeeigneterSchritt,
  waehleErsteSaisonSchritt,
  zaehleErsteSaisonSchritte,
  zaehleUngeseheneTouren,
  ohneKalenderSchritt,
  seitenTourenFuer,
  type TutorialUmfeld,
} from "@/lib/tutorial/tutorial-logik";
import {
  istFrischerAnfang,
  seitenTourenAutomatisch,
  tutorialBesitzerFuerTeam,
  tutorialStandFuer,
  type TutorialAktion,
} from "@/lib/tutorial/tutorial-stand";
import { KAPITEL, SEITEN_TOUREN, schritteDerSeitenTour, type Kapitel, type SeitenTour, type TourSchritt } from "@/lib/tutorial/touren";
import TutorialOverlay from "@/app/foundation/tutorial/TutorialOverlay";
import "@/app/foundation/tutorial/tutorial.css";

export type TutorialHostProps = {
  gameState: GameState;
  activeView: string;
  activeManagerTeamId: string | null | undefined;
  readOnly: boolean;
  /** Schreibweg: lokal sofort setzen, Server bestaetigt (`/api/team-settings/tutorial`). */
  onAktion: (teamId: string, aktion: TutorialAktion) => void | Promise<void>;
};

type Manuell = { art: "erste" } | { art: "seite"; tourId: string } | null;

let schalterCache: Promise<boolean> | null = null;
/** Notbremse `OLY_TUTORIAL=aus`: der Server sagt, ob das Tutorial geladen werden darf. Fehler = an (nie wegen eines Netzfehlers verstecken). */
function ladeSchalter(): Promise<boolean> {
  if (!schalterCache) {
    schalterCache = fetch("/api/team-settings/tutorial", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { aktiv: true }))
      .then((j: { aktiv?: boolean }) => j.aktiv !== false)
      .catch(() => true);
  }
  return schalterCache;
}

function zielDa(auswahl: string): boolean {
  try {
    const el = document.querySelector(auswahl);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 1 && r.height >= 1;
  } catch {
    return false;
  }
}

function sitzungsSchluessel(besitzer: string) {
  return `oly-tutorial-gezeigt:${besitzer}`;
}

function ladeGezeigt(besitzer: string): Record<string, string[]> {
  try {
    return JSON.parse(window.sessionStorage.getItem(sitzungsSchluessel(besitzer)) ?? "{}") as Record<string, string[]>;
  } catch {
    return {};
  }
}

/** Die Tasten, die überall gleich wirken (Chris 02.01.). Arena und Einsatzliste zeigen ihre eigenen selbst. */
const TASTEN_HILFE: ReadonlyArray<readonly [string, string]> = [
  ["Leertaste", "Weiter (der Knopf oben rechts)"],
  ["← →  oder  A D", "Reiter der Seite wechseln; im Kartenraster die Karte daneben"],
  ["↑ ↓  oder  W S", "Zeile in der Liste; im Spielerprofil voriger oder nächster Spieler der Liste"],
  ["Enter", "Gewählte Zeile öffnen"],
  ["Tab", "Zwischen den Fenstern der Seite springen"],
  ["Esc, Rücktaste", "Schließen bzw. zurück"],
  ["Maus Zurück / Vor", "Genau zum Bildschirm davor bzw. wieder vor, mit Reiter und Scrollstand"],
];

export default function TutorialHost(props: TutorialHostProps) {
  const { gameState, activeManagerTeamId, readOnly, onAktion } = props;
  const activeView = ansichtKanonisch(props.activeView);
  const [erlaubt, setErlaubt] = useState<boolean | null>(null);
  const [manuell, setManuell] = useState<Manuell>(null);
  const [pausiert, setPausiert] = useState(false);
  const [fenster, setFenster] = useState<null | "start" | "ende">(null);
  const [menueOffen, setMenueOffen] = useState(false);
  const [, setTick] = useState(0);
  const [version, setVersion] = useState(0);
  const knopfRef = useRef<HTMLButtonElement | null>(null);
  const gezeigtRef = useRef<Record<string, Set<string>>>({});
  const startAnsichtRef = useRef<Record<string, string>>({});
  const abgeschlossenRef = useRef<Set<string>>(new Set());
  const startFensterGesehenRef = useRef(false);
  const gesendetRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let tot = false;
    void ladeSchalter().then((ok) => {
      if (!tot) setErlaubt(ok);
    });
    return () => {
      tot = true;
    };
  }, []);

  const teamId = activeManagerTeamId ?? null;
  const besitzer = tutorialBesitzerFuerTeam(gameState, teamId);
  const stand = tutorialStandFuer(gameState, besitzer);
  const kapitelFertig = useMemo(() => new Set(stand.kapitelFertig), [stand.kapitelFertig]);

  // „Gezeigt“ ist nur Komfort innerhalb der Sitzung (sessionStorage je Besitzer); wahr ist der Stand im Spielstand.
  useEffect(() => {
    gezeigtRef.current = {};
    gesendetRef.current = new Set();
    startAnsichtRef.current = {};
    abgeschlossenRef.current = new Set();
    if (!besitzer || typeof window === "undefined") return;
    for (const [k, ids] of Object.entries(ladeGezeigt(besitzer))) gezeigtRef.current[k] = new Set(ids);
    setVersion((v) => v + 1);
  }, [besitzer]);

  const gezeigtFuer = useCallback((schluessel: string): Set<string> => {
    if (!gezeigtRef.current[schluessel]) gezeigtRef.current[schluessel] = new Set();
    return gezeigtRef.current[schluessel]!;
  }, []);

  const merkeGezeigt = useCallback(
    (schluessel: string, schrittId: string) => {
      if (!besitzer) return;
      gezeigtFuer(schluessel).add(schrittId);
      try {
        const alle: Record<string, string[]> = {};
        for (const [k, v] of Object.entries(gezeigtRef.current)) alle[k] = [...v];
        window.sessionStorage.setItem(sitzungsSchluessel(besitzer), JSON.stringify(alle));
      } catch {
        // Sitzungsablage voll oder gesperrt: egal, die Tour laeuft trotzdem.
      }
      setVersion((v) => v + 1);
    },
    [besitzer, gezeigtFuer],
  );

  // Neu gestartete Tour: die Sitzungsablage haengt am Besitzer, nicht am Spiel; ohne Leeren wuerde ein neues Spiel im selben Tab Schritte auslassen.
  const vergissGezeigt = () => {
    gezeigtRef.current = {};
    if (besitzer && typeof window !== "undefined") window.sessionStorage.removeItem(sitzungsSchluessel(besitzer));
    setVersion((v) => v + 1);
  };

  const schreibe = useCallback(
    (aktion: TutorialAktion) => {
      if (readOnly || !teamId) return;
      void onAktion(teamId, aktion);
    },
    [onAktion, readOnly, teamId],
  );

  const bereit = erlaubt === true && besitzer != null;

  // Takt: Ziele erscheinen und verschwinden mit der Seite; deshalb regelmaessig neu pruefen (billig: ein paar querySelector).
  useEffect(() => {
    if (!bereit) return undefined;
    const id = window.setInterval(() => setTick((t) => t + 1), 400);
    return () => window.clearInterval(id);
  }, [bereit]);

  // Start-Fenster: einmal je Manager, nur am frischen Anfang einer ersten Saison (laufende Spielstaende bekommen es nicht, Konzept Frage 3).
  // Fremde Fenster (Saison-Info, Kader-Wahl, Verhandlung ...) haben Vorrang: Start-Fenster und Schritte warten, bis sie zu sind.
  // Ausnahme fuer Schritte: ein Dialog, der selbst Ziel eines Schritts ist (z. B. die Draft-Startwahl), blockiert den Schritt nicht.
  const alleModale = typeof document !== "undefined" ? Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"], [data-testid="season-briefing-backdrop"]')) : [];
  const zielKennungen = new Set(alleZielKennungen());
  const modalOffen = alleModale.some((e) => !zielKennungen.has(e.getAttribute("data-testid") ?? ""));
  // Ein Dialog, der Ziel eines Schritts ist (Draft-Startwahl), sperrt auch das Start-Fenster nicht: sonst waere sein Schritt vorbei, bevor die Tour laeuft.
  const startFensterFaellig = bereit && !readOnly && !modalOffen && stand.ersteSaison === "offen" && istFrischerAnfang(gameState);
  useEffect(() => {
    if (!startFensterFaellig || startFensterGesehenRef.current || fenster != null) return undefined;
    // Saison-Info und Kader-Wahl haengen sich erst nach dem ersten Zeichnen ein: erst zeigen, wenn zweimal hintereinander kein fremdes Fenster offen ist.
    let frei = 0;
    const ziele = new Set(alleZielKennungen());
    const id = window.setInterval(() => {
      const offen = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"], [data-testid="season-briefing-backdrop"]')).some(
        (e) => !ziele.has(e.getAttribute("data-testid") ?? ""),
      );
      frei = offen ? 0 : frei + 1;
      if (frei >= 3) {
        window.clearInterval(id);
        startFensterGesehenRef.current = true;
        setFenster("start");
      }
    }, 600);
    return () => window.clearInterval(id);
  }, [startFensterFaellig, fenster]);

  // Steht ein Ziel-Dialog offen (Draft-Startwahl), zaehlen nur Ziele in ihm: sonst zeigte die Tour auf etwas hinter seinem Schleier.
  const zielDaHier = (auswahl: string) => {
    if (!zielDa(auswahl)) return false;
    if (alleModale.length === 0) return true;
    const el = document.querySelector(auswahl);
    return alleModale.some((modal) => modal.contains(el));
  };
  const umfeld: TutorialUmfeld | null = bereit && typeof document !== "undefined" ? { activeView, zielDa: zielDaHier, gameState, teamId } : null;
  const ersteLaeuft = manuell?.art === "erste" || (stand.ersteSaison === "laeuft" && manuell == null);
  const darfAuto = bereit && !readOnly && !pausiert && fenster == null && !menueOffen && !modalOffen;
  const darfZeigen = bereit && fenster == null && !menueOffen && !modalOffen && (manuell != null || darfAuto);

  type Wahl =
    | { typ: "erste"; kapitel: Kapitel; schritt: TourSchritt; schrittIds: string[]; schluessel: string }
    | { typ: "seite"; tour: SeitenTour; schritt: TourSchritt; schrittIds: string[]; schluessel: string };

  // `version` haengt hier als Abhaengigkeit, damit „gezeigt“ aus dem Ref neu gelesen wird.
  const wahl: Wahl | null = (() => {
    void version;
    if (!umfeld || !darfZeigen) return null;
    if (manuell?.art === "seite") {
      const tour = SEITEN_TOUREN.find((t) => t.id === manuell.tourId);
      if (!tour) return null;
      const schritte = schritteDerSeitenTour(tour);
      const schluessel = `seite:${tour.id}`;
      const schritt = naechsterGeeigneterSchritt(schritte, gezeigtFuer(schluessel), umfeld);
      return schritt ? { typ: "seite", tour, schritt, schrittIds: schritte.map((s) => s.id), schluessel } : null;
    }
    if (ersteLaeuft) {
      const w = waehleErsteSaisonSchritt(kapitelFertig, gezeigtFuer("erste"), umfeld);
      return w ? { typ: "erste", kapitel: w.kapitel, schritt: w.schritt, schrittIds: w.kapitel.schritte.map((s) => s.id), schluessel: "erste" } : null;
    }
    if (seitenTourenAutomatisch(stand)) {
      const tour = findeSeitenTour(umfeld);
      if (!tour || stand.gesehen.includes(tour.id) || abgeschlossenRef.current.has(tour.id) || istSeitenTourDurchKapitelAbgedeckt(tour, kapitelFertig)) return null;
      const schritte = schritteDerSeitenTour(tour);
      const schluessel = `seite:${tour.id}`;
      const schritt = naechsterGeeigneterSchritt(schritte, gezeigtFuer(schluessel), umfeld);
      return schritt ? { typ: "seite", tour, schritt, schrittIds: schritte.map((s) => s.id), schluessel } : null;
    }
    return null;
  })();

  // Abschluss erkennen: Kapitel durch (alle Schritte gezeigt oder entfallen) bzw. Seite verlassen; Seiten-Tour durch.
  useEffect(() => {
    if (!umfeld || !bereit) return;
    if (wahl) {
      const schluessel = wahl.typ === "erste" ? `kapitel:${wahl.kapitel.id}` : `tour:${wahl.tour.id}`;
      if (!startAnsichtRef.current[schluessel]) startAnsichtRef.current[schluessel] = activeView;
    }
    if (!darfZeigen) return;
    // Erste-Saison-Tour
    if (ersteLaeuft) {
      for (const kapitel of KAPITEL) {
        if (kapitelFertig.has(kapitel.id)) continue;
        const gezeigt = gezeigtFuer("erste");
        const durch = istKapitelDurch(kapitel, gezeigt, umfeld);
        const begonnen = kapitel.schritte.some((s) => gezeigt.has(s.id));
        const start = startAnsichtRef.current[`kapitel:${kapitel.id}`];
        const verlassen = start != null && istKapitelVerlassen(kapitel, gezeigt, start, umfeld);
        if ((durch && begonnen) || verlassen || (durch && !begonnen && kapitel.schritte.every((s) => istSchrittEntfallen(s, umfeld)))) {
          if (!gesendetRef.current.has(kapitel.id)) {
            gesendetRef.current.add(kapitel.id);
            schreibe({ aktion: "kapitel_fertig", kapitelId: kapitel.id });
          }
        }
      }
      const rest = KAPITEL.filter((k) => !kapitelFertig.has(k.id));
      if (rest.length === 0 && stand.ersteSaison === "laeuft") {
        schreibe({ aktion: "fertig" });
        setManuell(null);
        setFenster("ende");
      }
    }
    // Seiten-Touren (automatisch oder von Hand)
    const tourId = manuell?.art === "seite" ? manuell.tourId : wahl?.typ === "seite" ? wahl.tour.id : null;
    const kandidaten = tourId ? SEITEN_TOUREN.filter((t) => t.id === tourId) : [];
    for (const tour of kandidaten) {
      if (abgeschlossenRef.current.has(tour.id)) continue;
      const schritte = schritteDerSeitenTour(tour);
      const gezeigt = gezeigtFuer(`seite:${tour.id}`);
      const durch = schritte.every((s) => gezeigt.has(s.id) || istSchrittEntfallen(s, umfeld));
      const begonnen = schritte.some((s) => gezeigt.has(s.id));
      const start = startAnsichtRef.current[`tour:${tour.id}`];
      const verlassen = begonnen && start != null && start !== activeView && naechsterGeeigneterSchritt(schritte, gezeigt, umfeld) == null;
      if (durch || verlassen) {
        abgeschlossenRef.current.add(tour.id);
        if (!stand.gesehen.includes(tour.id)) schreibe({ aktion: "tour_gesehen", tourId: tour.id });
        if (manuell?.art === "seite" && manuell.tourId === tour.id) setManuell(null);
      }
    }
  });

  // --- Schritt-Aktionen ---
  const schritteVon = (w: Wahl) => (w.typ === "erste" ? w.kapitel.schritte : schritteDerSeitenTour(w.tour));
  // Geschlossen ist geschlossen (23.12., Fund 9 der Bugsuche): steht im Spielstand, nicht nur in der Sitzung.
  const merkeSeitenTourZu = (tourId: string) => {
    abgeschlossenRef.current.add(tourId);
    if (!stand.gesehen.includes(tourId)) schreibe({ aktion: "tour_gesehen", tourId });
  };
  const weiter = () => {
    if (!wahl) return;
    merkeGezeigt(wahl.schluessel, wahl.schritt.id);
    // Seiten-Tour: nach dem letzten hier zeigbaren Schritt („Fertig“/„Später“) ist sie durch, auch wenn ein Schritt gerade kein Ziel hat.
    if (wahl.typ === "seite" && umfeld && naechsterGeeigneterSchritt(schritteVon(wahl), gezeigtFuer(wahl.schluessel), umfeld) == null) {
      merkeSeitenTourZu(wahl.tour.id);
      if (manuell?.art === "seite") setManuell(null);
    }
  };
  const zurueck = () => {
    if (!wahl) return;
    const liste = schritteVon(wahl);
    const gezeigt = gezeigtFuer(wahl.schluessel);
    const i = liste.findIndex((s) => s.id === wahl.schritt.id);
    for (let j = i - 1; j >= 0; j -= 1) {
      if (gezeigt.has(liste[j]!.id) && umfeld && zielDa(liste[j]!.ziel) && !istSchrittEntfallen(liste[j]!, umfeld)) {
        gezeigt.delete(liste[j]!.id);
        setVersion((v) => v + 1);
        return;
      }
    }
  };
  const ueberspringen = () => {
    if (!wahl) return;
    if (wahl.typ === "erste") {
      schreibe({ aktion: "kapitel_fertig", kapitelId: wahl.kapitel.id });
    } else {
      abgeschlossenRef.current.add(wahl.tour.id);
      schreibe({ aktion: "tour_gesehen", tourId: wahl.tour.id });
      if (manuell?.art === "seite") setManuell(null);
    }
    setVersion((v) => v + 1);
  };
  const nie = () => {
    schreibe({ aktion: "nie" });
    setManuell(null);
  };
  const pausieren = () => {
    if (wahl?.typ === "seite") merkeSeitenTourZu(wahl.tour.id);
    else if (wahl?.typ === "erste") schreibe({ aktion: "kapitel_fertig", kapitelId: wahl.kapitel.id });
    setPausiert(true);
    setManuell(null);
  };

  // --- Fenster und Menue ---
  const zaehlung = zaehleErsteSaisonSchritte(gameState, teamId);
  const ungesehen = zaehleUngeseheneTouren(stand.gesehen, kapitelFertig, gameState);
  // Kapitel, die es in diesem Spielstand gibt (die Kalender-Kapitel nur in Spielen mit Saisonkalender).
  const kapitelDesSpiels = KAPITEL.filter((k) => !k.zuletzt && !k.schritte.every((s) => ohneKalenderSchritt(s, gameState)));
  const seitenTourHier = umfeld ? findeSeitenTour(umfeld) : null;

  const [menuePos, setMenuePos] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    if (!menueOffen) return undefined;
    const r = knopfRef.current?.getBoundingClientRect();
    if (r) setMenuePos({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
    const schliesse = (event: Event) => {
      if (event.type === "keydown") {
        if ((event as KeyboardEvent).key === "Escape") setMenueOffen(false);
        return;
      }
      const ziel = event.target as Element | null;
      if (ziel && (ziel.closest("[data-tut-menue]") || ziel.closest('[data-testid="tutorial-hilfe-knopf"]'))) return;
      setMenueOffen(false);
    };
    document.addEventListener("mousedown", schliesse);
    document.addEventListener("keydown", schliesse);
    return () => {
      document.removeEventListener("mousedown", schliesse);
      document.removeEventListener("keydown", schliesse);
    };
  }, [menueOffen]);

  if (erlaubt !== true || !besitzer) return null;

  const starteSeitenTour = (tour: SeitenTour) => {
    gezeigtFuer(`seite:${tour.id}`).clear();
    abgeschlossenRef.current.delete(tour.id);
    startAnsichtRef.current[`tour:${tour.id}`] = activeView;
    setPausiert(false);
    setManuell({ art: "seite", tourId: tour.id });
    setMenueOffen(false);
    setVersion((v) => v + 1);
  };
  const setzeErsteSaisonFort = () => {
    setPausiert(false);
    setMenueOffen(false);
    if (stand.ersteSaison !== "laeuft") schreibe({ aktion: "start" });
    setManuell({ art: "erste" });
  };

  const schalterSeiten = () => schreibe({ aktion: "seitentouren", an: !stand.seitenTouren });

  const kapitelListe = KAPITEL.filter((k) => !k.zuletzt && k.schritte.some((s) => !gameStateDelegiert(s, gameState, teamId)));

  return (
    <>
      <button
        ref={knopfRef}
        type="button"
        className="fb-icon foundation-tab tut-hilfe"
        data-testid="tutorial-hilfe-knopf"
        aria-label="Hilfe und Touren"
        aria-expanded={menueOffen}
        title="Hilfe: Touren und Erklärungen zu dieser Seite"
        onClick={() => setMenueOffen((o) => !o)}
      >
        <b aria-hidden="true">?</b>
        {ungesehen > 0 && stand.seitenTouren ? <span className="tut-marke" data-testid="tutorial-hilfe-zahl">{ungesehen}</span> : null}
      </button>

      {wahl ? (
        <TutorialOverlay
          schritt={wahl.schritt}
          wo={wahl.typ === "erste" ? `Kapitel ${kapitelDesSpiels.findIndex((k) => k.id === wahl.kapitel.id) + 1 || kapitelDesSpiels.length + 1} · ${wahl.kapitel.titel}` : `Tour · ${wahl.tour.titel}`}
          istKapitel={wahl.typ === "erste"}
          schrittIds={wahl.schrittIds}
          gezeigtImKapitel={gezeigtFuer(wahl.schluessel)}
          letzter={umfeld != null && naechsterGeeigneterSchritt(schritteVon(wahl), new Set([...gezeigtFuer(wahl.schluessel), wahl.schritt.id]), umfeld) == null}
          hatZurueck={wahl.schrittIds.some((id) => id !== wahl.schritt.id && gezeigtFuer(wahl.schluessel).has(id))}
          onWeiter={weiter}
          onZurueck={zurueck}
          onSpaeter={weiter}
          onUeberspringen={ueberspringen}
          onNie={nie}
          onPause={pausieren}
          onZielKlick={weiter}
        />
      ) : null}

      {menueOffen && menuePos && typeof document !== "undefined"
        ? createPortal(
            <div className="tut-wurzel">
              <div className="tut-menue" data-tut-menue="" data-testid="tutorial-menue" style={{ top: menuePos.top, right: menuePos.right }}>
                <h4>Diese Seite</h4>
                <button
                  type="button"
                  className="pk haupt"
                  disabled={!seitenTourHier}
                  data-testid="tutorial-menue-seitentour"
                  onClick={() => seitenTourHier && starteSeitenTour(seitenTourHier)}
                >
                  Tour dieser Seite{seitenTourHier ? <small>{schritteDerSeitenTour(seitenTourHier).length} Schritte</small> : <small>gibt es hier nicht</small>}
                </button>
                <hr />
                <h4>Erste Saison</h4>
                <button type="button" className="pk" data-testid="tutorial-menue-erste" onClick={() => (stand.ersteSaison === "laeuft" ? setzeErsteSaisonFort() : (setMenueOffen(false), setFenster("start")))}>
                  {stand.ersteSaison === "laeuft" ? "Erste-Saison-Tour fortsetzen" : stand.ersteSaison === "fertig" ? "Erste-Saison-Tour noch einmal" : "Erste-Saison-Tour starten"}
                  <small>{kapitelDesSpiels.filter((k) => kapitelFertig.has(k.id)).length} von {kapitelDesSpiels.length} Kapiteln</small>
                </button>
                {stand.ersteSaison === "laeuft" ? (
                  <button type="button" className="pk" data-testid="tutorial-menue-beenden" onClick={() => { schreibe({ aktion: "fertig" }); setManuell(null); setMenueOffen(false); }}>
                    Erste-Saison-Tour beenden
                  </button>
                ) : null}
                <hr />
                <details className="tut-tasten" data-testid="tutorial-menue-tasten">
                  <summary>Tasten und Maus</summary>
                  <dl>
                    {TASTEN_HILFE.map(([taste, wirkung]) => (
                      <div key={taste}>
                        <dt>{taste}</dt>
                        <dd>{wirkung}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
                <hr />
                <h4>Alle Touren</h4>
                {seitenTourenFuer(gameState).map((tour) => {
                  const gesehen = stand.gesehen.includes(tour.id) || istSeitenTourDurchKapitelAbgedeckt(tour, kapitelFertig);
                  return (
                    <button key={tour.id} type="button" className={`pk${gesehen ? "" : " neu"}`} data-testid={`tutorial-menue-tour-${tour.id}`} onClick={() => starteSeitenTour(tour)}>
                      <i aria-hidden="true">{gesehen ? "✓" : ""}</i>
                      {tour.titel}
                      <small>{gesehen ? "gesehen" : "neu"}</small>
                    </button>
                  );
                })}
                <hr />
                <button type="button" className="pk" data-testid="tutorial-menue-seitentouren" onClick={schalterSeiten}>
                  Touren beim ersten Besuch zeigen
                  <span className={`tut-schalter${stand.seitenTouren ? " an" : ""}`} aria-hidden="true" />
                </button>
                {stand.ersteSaison !== "nie" ? (
                  <button type="button" className="pk" data-testid="tutorial-menue-nie" onClick={() => { schreibe({ aktion: "nie" }); setManuell(null); setMenueOffen(false); }}>
                    Tutorial nie wieder zeigen
                  </button>
                ) : (
                  <button type="button" className="pk" data-testid="tutorial-menue-wieder" onClick={() => { schreibe({ aktion: "seitentouren", an: true }); schreibe({ aktion: "spaeter" }); setMenueOffen(false); }}>
                    Tutorial wieder einschalten
                  </button>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}

      {fenster === "start" && !modalOffen && typeof document !== "undefined"
        ? createPortal(
            <div className="tut-wurzel">
              <div className="tut-vorhang" data-testid="tutorial-start-vorhang">
                <div className="tut-fenster" role="dialog" aria-label="Tutorial starten" data-testid="tutorial-start">
                  <header>
                    <div>
                      <h2>Willkommen in der Olympiade</h2>
                      <p>Eine kurze Führung durch deine erste Saison. Du kannst sie jederzeit überspringen.</p>
                    </div>
                  </header>
                  <div className="tut-in">
                    <p>
                      Die Tour zeigt dir {zaehlung.schritte} Schritte in {zaehlung.kapitel} Kapiteln, immer dann, wenn du auf der passenden Seite bist. Sie läuft neben dem Spiel her und hält nie einen Spieltag auf.
                    </p>
                    <div className="tut-leg" aria-label="Die drei Rahmen">
                      <div className="l1"><b>Musst du</b>Goldener, pulsierender Rahmen: dieser Klick bringt die Saison weiter.</div>
                      <div className="l2"><b>Kannst du</b>Gestrichelter Rahmen: freiwillig, zum Beispiel Filter oder Vergleich.</div>
                      <div className="l3"><b>Gut zu wissen</b>Dünne helle Linie: nur lesen, zum Beispiel Töpfe und Kosten.</div>
                    </div>
                    <div className="tut-kap">
                      {kapitelListe.map((k, i) => (<span key={k.id}><b>{i + 1}</b>{k.titel}</span>))}
                    </div>
                    <div className="tut-wahl">
                      <button type="button" className="ja" data-testid="tutorial-start-los" onClick={() => { setFenster(null); setPausiert(false); vergissGezeigt(); schreibe({ aktion: "start" }); setManuell({ art: "erste" }); }}>
                        <b>Tutorial starten</b><small>Die Tour begleitet dich durch die Saison</small>
                      </button>
                      <button type="button" data-testid="tutorial-start-spaeter" onClick={() => { setFenster(null); if (stand.ersteSaison === "offen") schreibe({ aktion: "spaeter" }); }}>
                        <b>Später</b><small>Seiten-Touren kommen trotzdem</small>
                      </button>
                      <button type="button" data-testid="tutorial-start-nie" onClick={() => { setFenster(null); schreibe({ aktion: "nie" }); }}>
                        <b>Nie</b><small>Alles ausschalten</small>
                      </button>
                    </div>
                  </div>
                  <footer>Das Fragezeichen oben im Band bleibt immer da: dort startest du jede Tour wieder oder schaltest sie ab.</footer>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {fenster === "ende" && typeof document !== "undefined"
        ? createPortal(
            <div className="tut-wurzel">
              <div className="tut-vorhang" data-testid="tutorial-ende-vorhang">
                <div className="tut-fenster" role="dialog" aria-label="Tutorial abgeschlossen" data-testid="tutorial-ende">
                  <header>
                    <div>
                      <h2>Geschafft</h2>
                      <p>Du hast die Erste-Saison-Tour durch.</p>
                    </div>
                  </header>
                  <div className="tut-in">
                    <div className="tut-erl">
                      {kapitelListe.map((k) => (<span key={k.id}>{k.titel}</span>))}
                    </div>
                    <p>Alles Weitere findest du hinter dem Fragezeichen im Band: Touren je Seite, die Erste-Saison-Tour noch einmal und der Schalter, mit dem du Touren ausschaltest.</p>
                    <div className="tut-wahl" style={{ gridTemplateColumns: "1fr" }}>
                      <button type="button" className="ja" data-testid="tutorial-ende-ok" onClick={() => setFenster(null)}>
                        <b>Fertig</b><small>Viel Erfolg in der Liga</small>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function gameStateDelegiert(schritt: TourSchritt, gameState: GameState, teamId: string | null): boolean {
  return istSchrittEntfallen({ ...schritt, erledigt: undefined }, { gameState, teamId });
}
