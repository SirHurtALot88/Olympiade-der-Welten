"use client";

/**
 * TUTORIAL: DER HAKEN FUER DIE SHELL (Konzept `docs/design/tutorial-konzept-07-12.md`). Liefert den „?“-Knopf (fuer das Regieband) und
 * die Ueberlagerung (Start-Fenster, Blase, Abschluss-Fenster). Alle Entscheidungen stehen in `lib/tutorial/tutorial-logik.ts`.
 *
 *  - Mehrspieler: der Stand liegt je BESITZER im Spielstand; das aktive Team kommt vom Aufrufer (`activeManagerTeamId`), nie `teams[0]`.
 *  - Delegation: Bereiche, die das aktive Team an die KI abgegeben hat, lassen die Tour aus (`isBereichDelegiert`).
 *  - Der Spieltag wartet nie auf eine Tour: die Tour liest den Spielstand und schreibt nur `tutorialStand`.
 *  - Notbremse: `OLY_TUTORIAL=aus` (Server). Die Seite fragt einmal `GET /api/team-settings/tutorial`; bis zur Antwort bleibt alles zu.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { buildTeamControlSettingsMap, resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import {
  ankerSelektor,
  anwendbareSchritte,
  baueSpielstandSicht,
  schrittZaehlung,
  seitenTourFuerSeite,
  standErsteTourFertig,
  standErsteTourFortsetzen,
  standErsteTourStarten,
  standErsteTourZurueckstellen,
  standNie,
  standSchrittErledigt,
  standSeiteGesehen,
  standSeitenTourenUmschalten,
  standZuruecksetzen,
  startFensterFaellig,
  tutorialHauptEintrag,
  tutorialMenueZeilen,
  waehleAutoLauf,
  zahlUngeseheneTouren,
  type TutorialFlowSicht,
  type TutorialMenueZeile,
} from "@/lib/tutorial/tutorial-logik";
import { istNeuesSpiel, tutorialBesitzerFuerTeam, tutorialStandFuer, type TutorialStand } from "@/lib/tutorial/tutorial-stand";
import { HILFE_SCHRITT_ID, TUTORIAL_KAPITEL, schrittFuerId, SEITEN_TOUR_TITEL, type TutorialSchritt, type TutorialSeite } from "@/lib/tutorial/touren";

import TutorialHilfe from "./TutorialHilfe";
import TutorialLauf from "./TutorialLauf";
import { TutorialEndeFenster, TutorialStartFenster, type TutorialErledigtZeile } from "./TutorialFenster";

export type UseTutorialInput = {
  gameState: GameState;
  /** Aktives Team des angemeldeten Managers (`activeManagerTeamId`). */
  teamId: string | null;
  /** Die Seite, auf der der Spieler gerade ist (`seiteFuerAnsicht`, Budget- und Draft-Tor eingerechnet). */
  seite: TutorialSeite | null;
  readOnly: boolean;
  /** Das Team hat seine Budget-Vereinbarung gestempelt (`lesBudgetVereinbarung`). */
  budgetUnterschrieben: boolean;
  flow: TutorialFlowSicht | null;
  teamName: string | null;
  teamLogoSrc: string | null;
  /** Neuen Stand lokal setzen und (entprellt) an den Server schicken. */
  onSpeichern: (teamId: string, stand: TutorialStand) => void;
  /** Eine Ansicht oeffnen (fuer die Zeilen im Menue). */
  onOeffneAnsicht: (ansicht: string) => void;
};

type Lauf = { modus: "erste" | "seite"; seite: TutorialSeite; ids: string[]; index: number; vonHand: boolean };

let serverAktivCache: boolean | null = null;
let serverAktivFrage: Promise<boolean> | null = null;

function frageServerAktiv(): Promise<boolean> {
  if (serverAktivCache != null) return Promise.resolve(serverAktivCache);
  if (!serverAktivFrage) {
    serverAktivFrage = fetch("/api/team-settings/tutorial", { cache: "no-store" })
      .then((antwort) => (antwort.ok ? antwort.json() : { aktiv: false }))
      .then((daten: { aktiv?: boolean }) => {
        serverAktivCache = daten.aktiv === true;
        return serverAktivCache;
      })
      .catch(() => {
        serverAktivFrage = null;
        return false;
      });
  }
  return serverAktivFrage;
}

function leseFrueher(ownerId: string | null): boolean {
  if (!ownerId) return false;
  try {
    return window.localStorage.getItem(`oly-tutorial-frueher:${ownerId}`) != null;
  } catch {
    return false;
  }
}

function merkeFrueher(ownerId: string | null, wert: string) {
  if (!ownerId) return;
  try {
    window.localStorage.setItem(`oly-tutorial-frueher:${ownerId}`, wert);
  } catch {
    /* ohne Speicher bleibt es beim grossen Fenster */
  }
}

function ankerDa(anker: string): boolean {
  if (typeof document === "undefined") return false;
  const el = document.querySelector(ankerSelektor(anker));
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 1 && r.height > 1;
}

export function useTutorial(input: UseTutorialInput): { knopf: ReactNode; overlay: ReactNode } {
  const { gameState, teamId, seite, readOnly, budgetUnterschrieben, flow } = input;
  const [serverAktiv, setServerAktiv] = useState<boolean>(serverAktivCache === true);
  useEffect(() => {
    let aktiv = true;
    void frageServerAktiv().then((wert) => {
      if (aktiv) setServerAktiv(wert);
    });
    return () => {
      aktiv = false;
    };
  }, []);

  const ownerId = tutorialBesitzerFuerTeam(gameState, teamId);
  const stand = useMemo(() => tutorialStandFuer(gameState, ownerId), [gameState, ownerId]);
  const standRef = useRef(stand);
  standRef.current = stand;
  const schreibbar = serverAktiv && !readOnly && Boolean(ownerId) && Boolean(teamId);

  const einstellungen = useMemo(() => (teamId ? buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId] ?? null : null), [gameState.teams, gameState.seasonState.teamControlSettings, teamId]);
  const sicht = useMemo(
    () =>
      baueSpielstandSicht({
        gameState,
        teamId,
        flow,
        budgetUnterschrieben,
        bereichDelegiert: (bereich) => isBereichDelegiert(einstellungen, bereich),
      }),
    [gameState, teamId, flow, budgetUnterschrieben, einstellungen],
  );

  const [lauf, setLauf] = useState<Lauf | null>(null);
  const laufRef = useRef<Lauf | null>(null);
  laufRef.current = lauf;
  const ausgelassen = useRef<Set<string>>(new Set());
  const pausiert = useRef<Set<string>>(new Set());
  const [menueOffen, setMenueOffen] = useState(false);
  const [ende, setEnde] = useState(false);
  const [startZu, setStartZu] = useState(false);
  const [wunschSeite, setWunschSeite] = useState<TutorialSeite | null>(null);
  const [, setTakt] = useState(0);

  const aendere = useCallback(
    (fn: (alt: TutorialStand) => TutorialStand) => {
      if (!teamId) return;
      const neu = fn(standRef.current);
      standRef.current = neu;
      input.onSpeichern(teamId, neu);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [teamId, input.onSpeichern],
  );

  // Notbremse oder Besitzer weg: alles zu.
  useEffect(() => {
    if (!schreibbar) setLauf(null);
  }, [schreibbar]);

  // „fertig“ oder „nie“ merken: beim naechsten neuen Spiel fragt das Start-Fenster nur klein nach.
  useEffect(() => {
    if (stand.ersteSaison === "fertig" || stand.ersteSaison === "nie") merkeFrueher(ownerId, stand.ersteSaison);
  }, [stand.ersteSaison, ownerId]);

  const startFenster = schreibbar && !startZu && seite !== "arena" && startFensterFaellig({ stand, neuesSpiel: istNeuesSpiel(gameState), aktiv: true, schreibbar: true });
  const fensterOffen = startFenster || ende;

  // Seitenwechsel: ein offener Pflicht-Schritt, von dem der Spieler weggegangen ist, gilt als erledigt (er hat ihn ja getan).
  const letzteSeite = useRef<TutorialSeite | null>(seite);
  useEffect(() => {
    if (letzteSeite.current === seite) return;
    letzteSeite.current = seite;
    const l = laufRef.current;
    if (!l || l.seite === seite) return;
    const s = schrittFuerId(l.ids[l.index] ?? "");
    if (l.modus === "erste" && s?.art === "pflicht") aendere((alt) => standSchrittErledigt(alt, s.id));
    setLauf(null);
  }, [seite, aendere]);

  // Von selbst starten: die Erste-Saison-Tour oder die Seiten-Tour beim ersten Besuch. Wartet, bis die Seite ihre Anker gezeichnet hat.
  useEffect(() => {
    if (!schreibbar || lauf || fensterOffen || menueOffen) return undefined;
    const wahl = waehleAutoLauf({ seite, stand, sicht, aktiv: true, fensterOffen, ausgelassen: ausgelassen.current, pausiert: pausiert.current });
    if (!wahl) return undefined;
    let versuche = 0;
    const timer = window.setInterval(() => {
      versuche += 1;
      const da = wahl.schritte.some((s) => ankerDa(s.anker) || (s.oeffneVorher != null && ankerDa(s.oeffneVorher)));
      if (da) {
        window.clearInterval(timer);
        setLauf({ modus: wahl.modus, seite: wahl.seite, ids: wahl.schritte.map((s) => s.id), index: 0, vonHand: false });
      } else if (versuche > 16) {
        window.clearInterval(timer);
      }
    }, 300);
    return () => window.clearInterval(timer);
  }, [schreibbar, lauf, fensterOffen, menueOffen, seite, stand, sicht]);

  // Menue: Seite angesteuert, deren Tour gewuenscht wurde.
  useEffect(() => {
    if (!wunschSeite || !schreibbar || wunschSeite !== seite) return undefined;
    const schritte = seitenTourFuerSeite(wunschSeite, sicht, { vonHand: true });
    const timer = window.setTimeout(() => {
      setWunschSeite(null);
      if (schritte.length > 0) setLauf({ modus: "seite", seite: wunschSeite, ids: schritte.map((s) => s.id), index: 0, vonHand: true });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [wunschSeite, seite, schreibbar, sicht]);

  const schritt: TutorialSchritt | null = lauf ? schrittFuerId(lauf.ids[lauf.index] ?? "") : null;

  const beende = useCallback(
    (l: Lauf) => {
      setLauf(null);
      const mitHilfe = l.modus === "erste" && l.ids[l.ids.length - 1] === HILFE_SCHRITT_ID;
      aendere((alt) => standSeiteGesehen(alt, l.seite));
      if (mitHilfe) {
        aendere((alt) => standErsteTourFertig(standSchrittErledigt(alt, HILFE_SCHRITT_ID)));
        setEnde(true);
      }
    },
    [aendere],
  );

  const weiter = useCallback(
    (markiere: boolean) => {
      const l = laufRef.current;
      if (!l) return;
      const id = l.ids[l.index];
      if (l.modus === "erste" && markiere && id) aendere((alt) => standSchrittErledigt(alt, id));
      if (l.index + 1 >= l.ids.length) beende(l);
      else setLauf({ ...l, index: l.index + 1 });
    },
    [aendere, beende],
  );

  const zurueck = useCallback(() => {
    const l = laufRef.current;
    if (l && l.index > 0) setLauf({ ...l, index: l.index - 1 });
  }, []);

  const ueberspringen = useCallback(
    (nie: boolean) => {
      const l = laufRef.current;
      if (!l) return;
      setLauf(null);
      if (nie) {
        aendere(standNie);
        return;
      }
      if (l.modus === "erste") aendere((alt) => standSeiteGesehen(standErsteTourFertig(alt), l.seite));
      else aendere((alt) => standSeiteGesehen(alt, l.seite));
    },
    [aendere],
  );

  const pausieren = useCallback(() => {
    const l = laufRef.current;
    if (!l) return;
    pausiert.current.add(l.seite);
    setLauf(null);
    if (l.modus === "erste") aendere(standErsteTourZurueckstellen);
  }, [aendere]);

  const zielFehlt = useCallback(() => {
    const l = laufRef.current;
    if (!l) return;
    const id = l.ids[l.index];
    if (id && id !== HILFE_SCHRITT_ID) ausgelassen.current.add(id);
    setTakt((n) => n + 1);
    if (l.index + 1 >= l.ids.length) {
      setLauf(null);
      if (l.modus === "seite" && !l.vonHand) aendere((alt) => standSeiteGesehen(alt, l.seite));
    } else {
      setLauf({ ...l, index: l.index + 1 });
    }
  }, [aendere]);

  // Pflicht-Schritt erledigt, weil der Spielstand es sagt: weiter.
  useEffect(() => {
    if (!lauf || !schritt || lauf.vonHand || !schritt.pflichtId) return undefined;
    if (!sicht.pflichtErledigt(schritt.pflichtId)) return undefined;
    const timer = window.setTimeout(() => weiter(true), 500);
    return () => window.clearTimeout(timer);
  }, [lauf, schritt, sicht, weiter]);

  // ---------------------------------------------------------------- Menue
  const menueZeilen: TutorialMenueZeile[] = useMemo(() => tutorialMenueZeilen(stand, sicht), [stand, sicht]);
  const neu = useMemo(() => zahlUngeseheneTouren(stand, sicht), [stand, sicht]);
  const haupt = useMemo(() => tutorialHauptEintrag(stand, sicht), [stand, sicht]);
  const dieSeite = useMemo(() => {
    if (!seite || seite === "draft-hinweis") return null;
    const n = seitenTourFuerSeite(seite, sicht, { vonHand: true }).length;
    return n > 0 ? { seite, schritte: n } : null;
  }, [seite, sicht]);

  const onHaupt = () => {
    setMenueOffen(false);
    pausiert.current.clear();
    ausgelassen.current.clear();
    if (stand.ersteSaison === "laeuft" || stand.ersteSaison === "spaeter") aendere(standErsteTourFortsetzen);
    else aendere((alt) => standErsteTourStarten({ ...alt, seitenTouren: true }));
  };
  const onDieSeite = () => {
    setMenueOffen(false);
    if (!dieSeite) return;
    const schritte = seitenTourFuerSeite(dieSeite.seite, sicht, { vonHand: true });
    setLauf({ modus: "seite", seite: dieSeite.seite, ids: schritte.map((s) => s.id), index: 0, vonHand: true });
  };
  const onZeile = (zeile: TutorialMenueZeile) => {
    setMenueOffen(false);
    if (!zeile.ansicht) return;
    if (zeile.seite === seite) {
      onDieSeite();
      return;
    }
    setWunschSeite(zeile.seite);
    input.onOeffneAnsicht(zeile.ansicht);
  };

  const knopf = schreibbar ? (
    <TutorialHilfe
      offen={menueOffen}
      onOffen={(offen) => {
        if (offen) setLauf(null);
        setMenueOffen(offen);
      }}
      neu={neu}
      haupt={haupt}
      onHaupt={onHaupt}
      dieSeite={dieSeite}
      onDieSeite={onDieSeite}
      zeilen={menueZeilen}
      onZeile={onZeile}
      seitenTouren={stand.seitenTouren}
      onSeitenTouren={(an) => aendere((alt) => standSeitenTourenUmschalten(alt, an))}
      onZuruecksetzen={() => {
        pausiert.current.clear();
        ausgelassen.current.clear();
        setMenueOffen(false);
        aendere(() => standZuruecksetzen());
      }}
      laeuft={stand.ersteSaison === "laeuft"}
      onBeenden={() => {
        setMenueOffen(false);
        setLauf(null);
        aendere(standErsteTourFertig);
      }}
    />
  ) : null;

  const managerName = resolveOwnerDisplayLabel(ownerId);
  const gesamtErsteTour = anwendbareSchritte(sicht).length;
  const endeZeilen: TutorialErledigtZeile[] = [];
  if (!isBereichDelegiert(einstellungen, "vorstand")) endeZeilen.push({ text: "Budget mit dem Vorstand vereinbart", erledigt: sicht.pflichtErledigt("budget-unterschrieben") });
  if (!isBereichDelegiert(einstellungen, "draft")) endeZeilen.push({ text: "Im Draft gepickt", erledigt: sicht.pflichtErledigt("draft-pick") });
  if (!isBereichDelegiert(einstellungen, "einsatzliste")) endeZeilen.push({ text: "Taktik gesetzt und bestätigt", erledigt: sicht.pflichtErledigt("einsatz-bestaetigt") });
  if (!isBereichDelegiert(einstellungen, "sponsor")) endeZeilen.push({ text: "Sponsor gewählt", erledigt: sicht.pflichtErledigt("sponsor-gewaehlt") });

  let zaehlung = { nr: 0, gesamt: 0 };
  let kapitelText = "";
  if (lauf && schritt) {
    if (lauf.modus === "erste") {
      zaehlung = schrittZaehlung(stand, sicht, schritt.id);
      const kap = TUTORIAL_KAPITEL.find((k) => k.nr === schritt.kapitel);
      kapitelText = schritt.id === HILFE_SCHRITT_ID ? "Zum Schluss" : `Kapitel ${schritt.kapitel} · ${kap?.titel ?? ""}`;
    } else {
      zaehlung = { nr: lauf.index + 1, gesamt: lauf.ids.length };
      kapitelText = `Seiten-Tour · ${SEITEN_TOUR_TITEL[lauf.seite]}`;
    }
  }

  const overlay = schreibbar ? (
    <>
      {startFenster ? (
        <TutorialStartFenster
          managerName={managerName}
          teamName={input.teamName}
          teamLogoSrc={input.teamLogoSrc}
          schritte={gesamtErsteTour}
          kurz={leseFrueher(ownerId)}
          onStarten={() => {
            setStartZu(true);
            aendere((alt) => standErsteTourStarten(alt));
          }}
          onSpaeter={() => {
            setStartZu(true);
            aendere(standErsteTourZurueckstellen);
          }}
          onNie={() => {
            setStartZu(true);
            aendere(standNie);
          }}
        />
      ) : null}
      {ende ? (
        <TutorialEndeFenster
          managerName={managerName}
          teamName={input.teamName}
          teamLogoSrc={input.teamLogoSrc}
          zeilen={endeZeilen}
          onOk={() => setEnde(false)}
          onNochmal={() => {
            setEnde(false);
            pausiert.current.clear();
            ausgelassen.current.clear();
            aendere((alt) => standErsteTourStarten(alt));
          }}
          onSeitenTourenAus={() => {
            setEnde(false);
            aendere((alt) => standSeitenTourenUmschalten(alt, false));
          }}
        />
      ) : null}
      {lauf && schritt && !menueOffen && !fensterOffen ? (
        <TutorialLauf
          schritt={schritt}
          kapitelText={kapitelText}
          nr={zaehlung.nr}
          gesamt={zaehlung.gesamt}
          punkte={lauf.ids.length}
          punktAktuell={lauf.index}
          kannZurueck={lauf.index > 0}
          letzter={lauf.index + 1 >= lauf.ids.length}
          onWeiter={() => weiter(true)}
          onZurueck={zurueck}
          onSpaeter={() => weiter(true)}
          onUeberspringen={ueberspringen}
          onPause={pausieren}
          onZielFehlt={zielFehlt}
          onZielKlick={() => weiter(true)}
        />
      ) : null}
    </>
  ) : null;

  return { knopf, overlay };
}
