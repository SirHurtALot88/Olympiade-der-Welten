"use client";

/**
 * SCOUT-PLAN (Chris, 22.12.; Mockup `public/mockups/scouting-neu-22-12.html`, erste Scheibe): bis zu drei eigene Suchprofile, Punkte
 * verteilen, live geschätzte Trefferzahl und die Scout-Mappe. Nur in Spielen mit Stempel `scoutKraft`.
 *
 * Alles, was ein fremder Spieler zeigt, kommt fertig als Spanne vom Server (`/api/scouting/plan`); hier wird nur angezeigt. Die Profile
 * selbst sind die Aufträge des Teams im Spielstand (`scoutAuftraegeByTeamId`), geändert über `onAendern`.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState, ScoutAuftrag, ScoutProfilAlter, ScoutProfilArt, ScoutProfilSuche, ScoutAuftragAchse, Team } from "@/lib/data/olyDataTypes";
import { buildScoutFertigMeldungen } from "@/lib/foundation/inbox-scout-fertig";
import { leseFavoritenIds } from "@/lib/merkliste/spieler-favoriten";
import { aendereScoutAuftrag, beendeScoutAuftrag, legeScoutAuftragAn, scoutAuftragStand, scoutProfilSignatur, setzeScoutProfil } from "@/lib/scouting/scout-auftraege";
import { SCOUT_KRAFT_ANTEIL, SCOUT_KRAFT_PROFILE_MAX, SCOUT_KRAFT_REGLER } from "@/lib/scouting/scout-kraft-zahlen";
import type { ScoutPlanAnsicht, ScoutPlanBericht } from "@/lib/scouting/scout-plan-ansicht";

import ProfilAnsicht from "./ProfilAnsicht";
import MappeAnsicht from "./MappeAnsicht";
import { BcIcon, BcReiter, BcReiterKachel, BcReiterZeile } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { tastenReiter } from "@/lib/foundation/tastatur-fenster";
import "./scout-plan.css";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

export type ScoutPlanProps = {
  gameState: GameState;
  saveId: string;
  team: Team | null;
  kannSchreiben: boolean;
  onAendern: (aenderung: (aktuell: GameState) => GameState) => void;
  onNeuLaden: () => Promise<unknown> | void;
  onInboxGelesen: (teamId: string, itemIds: string[], gelesen: boolean) => unknown;
  /** Solange ein Draft offen ist: führt ans Draft-Brett (Merkliste-Filter an). `null`: keiner offen. */
  onInDenDraft?: (() => void) | null;
  onOpenPlayer: (playerId: string) => void;
  /** Rechte Spalte der Mappe: Profil (Überblick) und der Weg in den Transfermarkt. */
  onOpenProfil: (playerId: string) => void;
  onOpenMarkt: ((playerId: string) => void) | null;
  /** Reiter „Merkliste“ in derselben Zeile (Chris 02.01.: nie Reiter in Reitern); ohne ihn fehlt der Reiter. */
  merkliste?: { aktiv: boolean; inhalt: ReactNode; onOeffnen: () => void; onSchliessen: () => void };
  mitRaum: <T extends Record<string, unknown>>(body: T) => Record<string, unknown>;
};

export type ProfilStand = {
  /** `null` = noch nicht gespeichert (leeres Profil, das erst mit der ersten Auswahl entsteht). */
  id: string | null;
  profil: ScoutProfilSuche;
  anteil: number;
  breite: number;
  ziel: "halb" | "ganz";
};

export const NEUES_PROFIL: ProfilStand = { id: null, profil: { fitAb: 0 }, anteil: SCOUT_KRAFT_ANTEIL.normal, breite: SCOUT_KRAFT_REGLER.standard, ziel: "ganz" };

const vonAuftrag = (a: ScoutAuftrag): ProfilStand => ({
  id: a.id,
  profil: a.filter.profil ?? {},
  anteil: a.anteil ?? SCOUT_KRAFT_ANTEIL.normal,
  breite: a.breite ?? SCOUT_KRAFT_REGLER.standard,
  ziel: a.ziel ?? "ganz",
});

export default function ScoutPlanSeite(props: ScoutPlanProps) {
  const { gameState, saveId, team, kannSchreiben, onAendern, mitRaum } = props;
  const teamId = team?.teamId ?? "";
  const stand = useMemo(() => (teamId ? scoutAuftragStand(gameState, teamId) : null), [gameState, teamId]);
  const eigene = useMemo(() => (stand?.auftraege ?? []).filter((a) => a.quelle === "mensch"), [stand]);
  const profile: ProfilStand[] = eigene.length > 0 ? eigene.map(vonAuftrag) : [NEUES_PROFIL];

  const [reiter, setReiter] = useSeitenStand<"profil" | "mappe">("scoutPlan:reiter", "profil");
  const [aktiv, setAktiv] = useSeitenStand("scoutPlan:aktiv", 0);
  const [filter, setFilter] = useSeitenStand<string>("mappe:filter", "alle");
  const [, setSeite] = useSeitenStand("mappe:seite", 0);
  const [gewaehlt, setGewaehlt] = useSeitenStand<string | null>("scoutPlan:gewaehlt", null);
  const [ansicht, setAnsicht] = useState<ScoutPlanAnsicht | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const index = Math.min(aktiv, profile.length - 1);

  // Profile als Text: ändert sich nur, wenn sich eine Suche ändert (dann neu rechnen).
  const profilSchluessel = JSON.stringify(profile.map(({ profil, anteil, breite }) => ({ profil, anteil, breite })));
  const wissenSchluessel = gameState.seasonState.scoutWissen?.gelaufen ?? "";
  const vorDraftSchluessel = gameState.seasonState.scoutWissen?.vorDraft?.[teamId] ?? "";
  const favoritenSchluessel = [...leseFavoritenIds(gameState, { teamId })].sort().join(",");

  const koerper = useCallback(
    (extra: Record<string, unknown>) =>
      JSON.stringify(mitRaum({ saveId, teamId, profile: (JSON.parse(profilSchluessel) as Array<Record<string, unknown>>).map((p, i) => ({ ...p, id: profile[i]?.id ?? undefined, ziel: profile[i]?.ziel })), ...extra })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mitRaum, saveId, teamId, profilSchluessel],
  );

  useEffect(() => {
    if (!teamId) return;
    const abbruch = new AbortController();
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const antwort = await fetch("/api/scouting/plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: koerper({ aktion: "ansicht", mappe: true }),
            signal: abbruch.signal,
          });
          const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; ansicht?: ScoutPlanAnsicht; error?: string };
          // 23.12.: eine abgelöste Anfrage (mehrere Sterne nacheinander) darf keine Fehlerzeile setzen.
          if (abbruch.signal.aborted) return;
          if (!antwort.ok || !daten.success || !daten.ansicht) {
            setFehler(daten.error ?? "Die Ansicht konnte nicht geladen werden.");
            return;
          }
          setFehler(null);
          setAnsicht(daten.ansicht);
        } catch (e) {
          if (!abbruch.signal.aborted) setFehler(e instanceof Error ? e.message : "Die Ansicht konnte nicht geladen werden.");
        }
      })();
    }, 200);
    return () => {
      clearTimeout(timer);
      abbruch.abort();
    };
  }, [teamId, koerper, wissenSchluessel, vorDraftSchluessel, favoritenSchluessel]);

  // Akten (24.12.: „es dauert immer, bis der Scout die Akte holt“): getrennt von der Ansicht, je Spieler gemerkt, die sichtbaren Zeilen im
  // Voraus. Jede Akte gehört zu der Ansicht, mit der sie geholt wurde; nach einer neuen Ansicht wird sie neu geholt und bis dahin weiter gezeigt.
  const [akten, setAkten] = useState<Record<string, ScoutPlanBericht>>({});
  const geladenZu = useRef(new Map<string, ScoutPlanAnsicht>());
  const unterwegs = useRef(new Map<string, ScoutPlanAnsicht>());
  const holeAkten = useCallback(
    async (ids: string[], stand: ScoutPlanAnsicht) => {
      const fehlen = ids.filter((id) => geladenZu.current.get(id) !== stand && unterwegs.current.get(id) !== stand);
      if (fehlen.length === 0) return;
      for (const id of fehlen) unterwegs.current.set(id, stand);
      try {
        const antwort = await fetch("/api/scouting/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: koerper({ aktion: "akten", akten: fehlen }),
        });
        const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; akten?: ScoutPlanBericht[]; error?: string };
        if (!antwort.ok || !daten.success || !daten.akten) {
          setFehler(daten.error ?? "Die Akte konnte nicht geladen werden.");
          return;
        }
        const neu = daten.akten;
        for (const bericht of neu) geladenZu.current.set(bericht.spieler.id, stand);
        setAkten((alt) => ({ ...alt, ...Object.fromEntries(neu.map((bericht) => [bericht.spieler.id, bericht])) }));
      } catch (e) {
        setFehler(e instanceof Error ? e.message : "Die Akte konnte nicht geladen werden.");
      } finally {
        for (const id of fehlen) if (unterwegs.current.get(id) === stand) unterwegs.current.delete(id);
      }
    },
    [koerper],
  );

  // Der gewählte Spieler sofort, die übrigen sichtbaren gleich danach in einer Anfrage.
  const voraus = reiter === "profil" ? (ansicht?.profile[index]?.vorschau.map((s) => s.id) ?? []).join(",") : "";
  useEffect(() => {
    // Nur die Suchprofile zeigen die Akte in der Seite; die Mappe öffnet dafür den Bericht im Spielerprofil.
    if (ansicht && gewaehlt && reiter === "profil") void holeAkten([gewaehlt], ansicht);
  }, [ansicht, gewaehlt, holeAkten, reiter]);
  useEffect(() => {
    if (!ansicht || !voraus) return;
    const timer = setTimeout(() => void holeAkten(voraus.split(","), ansicht), 150);
    return () => clearTimeout(timer);
  }, [ansicht, voraus, holeAkten]);
  const ansichtMitAkte = ansicht ? { ...ansicht, bericht: (gewaehlt ? akten[gewaehlt] : null) ?? null } : null;

  /** Speichert das Profil Nummer `i` (legt es bei der ersten Änderung an). */
  const speichere = useCallback(
    (i: number, neu: ProfilStand) => {
      if (!kannSchreiben) return;
      onAendern((aktuell) => {
        const filter = { auchAndereTeams: true, profil: neu.profil };
        const alt = scoutAuftragStand(aktuell, teamId).auftraege.filter((a) => a.quelle === "mensch")[i];
        let next = aktuell;
        let id = alt?.id;
        if (!alt) {
          const angelegt = legeScoutAuftragAn(next, teamId, { bereich: { art: "offen" }, filter });
          if (!angelegt.ok) return aktuell;
          next = angelegt.gameState;
          id = angelegt.auftragId;
        } else if (JSON.stringify(alt.filter.profil ?? {}) !== JSON.stringify(neu.profil)) {
          const geaendert = aendereScoutAuftrag(next, teamId, alt.id, { bereich: { art: "offen" }, filter });
          if (!geaendert.ok) return aktuell;
          next = geaendert.gameState;
        }
        const eingestellt = setzeScoutProfil(next, teamId, id!, { anteil: neu.anteil, breite: neu.breite, ziel: neu.ziel });
        return eingestellt.ok ? eingestellt.gameState : next;
      });
    },
    [kannSchreiben, onAendern, teamId],
  );

  const dazu = (vorlage: ProfilStand) => {
    if (!kannSchreiben || profile.length >= SCOUT_KRAFT_PROFILE_MAX) return;
    onAendern((aktuell) => {
      let next = aktuell;
      // Ein noch nicht gespeichertes erstes Profil entsteht zuerst, sonst nähme das neue seinen Platz.
      if (eigene.length === 0) {
        const erstes = legeScoutAuftragAn(next, teamId, { bereich: { art: "offen" }, filter: { auchAndereTeams: true, profil: profile[0]!.profil } });
        if (erstes.ok) next = erstes.gameState;
      }
      const angelegt = legeScoutAuftragAn(next, teamId, { bereich: { art: "offen" }, filter: { auchAndereTeams: true, profil: vorlage.profil } });
      if (!angelegt.ok) return next;
      const eingestellt = setzeScoutProfil(angelegt.gameState, teamId, angelegt.auftragId, { anteil: vorlage.anteil, breite: vorlage.breite, ziel: vorlage.ziel });
      return eingestellt.ok ? eingestellt.gameState : angelegt.gameState;
    });
    setAktiv(profile.length);
  };

  const weg = (i: number) => {
    const id = profile[i]?.id;
    if (!kannSchreiben || !id) return;
    onAendern((aktuell) => {
      const ergebnis = beendeScoutAuftrag(aktuell, teamId, id);
      return ergebnis.ok ? ergebnis.gameState : aktuell;
    });
    setAktiv(0);
  };

  /** „Scout wählt selbst“: ohne eigene Profile sieht sich der Scout allgemein um. */
  const scoutWaehlt = () => {
    if (!kannSchreiben) return;
    onAendern((aktuell) =>
      eigene.reduce((s, a) => {
        const ergebnis = beendeScoutAuftrag(s, teamId, a.id);
        return ergebnis.ok ? ergebnis.gameState : s;
      }, aktuell),
    );
    setAktiv(0);
  };

  const losschicken = async (ohneProfile: boolean) => {
    if (!kannSchreiben || laeuft) return;
    setLaeuft(true);
    try {
      const antwort = await fetch("/api/scouting/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: koerper({ aktion: "vor_draft", mappe: true, ...(ohneProfile ? { profile: [] } : {}) }),
      });
      const daten = (await antwort.json().catch(() => ({}))) as { success?: boolean; error?: string; ansicht?: ScoutPlanAnsicht };
      if (!antwort.ok || !daten.success) {
        setFehler(daten.error ?? "Die Scouts konnten nicht losziehen.");
        return;
      }
      if (daten.ansicht) setAnsicht(daten.ansicht);
      await props.onNeuLaden();
      setReiter("mappe");
      setGewaehlt(null);
    } finally {
      setLaeuft(false);
    }
  };

  // Fertige Suchprofile (Postfach-Meldung): dieselbe Ableitung wie im Postfach.
  const meldungen = useMemo(
    () => (team ? buildScoutFertigMeldungen({ saveId, gameState, team, controlMode: "manual", createdAt: "" }).filter((m) => m.severity === "critical") : []),
    [gameState, saveId, team],
  );
  const fertigeProfile = eigene.flatMap((a, i) => {
    const eintrag = gameState.seasonState.scoutWissen?.fertig?.[teamId]?.[a.id];
    return meldungen.length > 0 && eintrag && eintrag.saisonId === gameState.season.id && eintrag.sig === scoutProfilSignatur(a) ? [{ nummer: i, leer: eintrag.grund === "leer", ziel: a.ziel ?? "ganz" }] : [];
  });
  const meldungGelesen = () => void props.onInboxGelesen(teamId, meldungen.map((m) => m.itemId), true);

  const vorDraftOffen = Boolean(ansicht?.vorDraft.moeglich && !ansicht.vorDraft.gelaufen);
  const reiterRef = useRef<HTMLDivElement>(null);

  if (!team) return <section className="scoutplan" data-testid="scout-plan"><p className="sp-leer">Kein Team ausgewählt.</p></section>;

  const mappeAlle = ansicht?.mappe ?? null;
  const inGanzerMappe = mappeAlle?.filter((s) => !s.weltstar && (eigene.length === 0 || s.profile.length > 0)).length;
  const weltstars = mappeAlle?.filter((s) => s.weltstar).length;
  const merklisteAktiv = Boolean(props.merkliste?.aktiv);
  const zeigeMappe = (ziel: string) => {
    props.merkliste?.onSchliessen();
    setFilter(ziel);
    setSeite(0);
    setReiter("mappe");
  };

  // EINE Reiter-Zeile (Chris 02.01.): Suchprofile, Mappe, Weltstars und Merkliste nebeneinander, die Scout-Kraft als Kästchen.
  const zeile = (
    <div className="bc sp-reiterzeile" {...tastenReiter()}>
      <BcReiterZeile wappen={getStaticTeamLogoUrl(teamId) ?? team.logoPath ?? null} wappenAlt={team.name}>
        <BcReiter testId="scout-reiter-profile" symbol={<BcIcon name="liste" />} aktiv={!merklisteAktiv && reiter === "profil"} onClick={() => { props.merkliste?.onSchliessen(); setReiter("profil"); }} titel="Suchprofile" wert={eigene.length} wertNote={`von ${SCOUT_KRAFT_PROFILE_MAX}`} titelAttr={`${team.name}: ${ansicht?.vorDraft.moeglich ? "vor dem Draft" : "in der Saison"}`} />
        <BcReiter testId="scout-reiter-mappe" symbol={<BcIcon name="karte" />} aktiv={!merklisteAktiv && reiter === "mappe" && filter !== "welt"} onClick={() => zeigeMappe("alle")} titel="Mappe" wert={inGanzerMappe ?? "…"} wertNote="Spieler" titelAttr="Die Spieler aus deinen Suchprofilen." />
        <BcReiter testId="scout-reiter-welt" symbol={<BcIcon name="krone" />} aktiv={!merklisteAktiv && reiter === "mappe" && filter === "welt"} onClick={() => zeigeMappe("welt")} titel="Weltstars" wert={weltstars ?? "…"} wertNote="Spieler" />
        {props.merkliste ? (
          <BcReiter testId="scout-reiter-merkliste" symbol={<BcIcon name="info" />} aktiv={merklisteAktiv} onClick={props.merkliste.onOeffnen} titel="Merkliste" wert={leseFavoritenIds(gameState, { teamId }).size} wertNote="★ Favoriten" titelAttr="Ein Stern, eine Liste: Mappe, Draft, Markt und Profil." />
        ) : null}
        <BcReiterKachel testId="scout-kraft" titel={vorDraftOffen ? "Scout-Kraft vor dem Draft" : "Scout-Kraft"} wert={(ansicht?.punkte ?? 0).toLocaleString("de-DE")} wertNote={vorDraftOffen ? "Punkte" : "Punkte je Spieltag"} />
      </BcReiterZeile>
    </div>
  );

  if (merklisteAktiv) {
    return (
      <div data-testid="scout-plan">
        {zeile}
        {props.merkliste!.inhalt}
      </div>
    );
  }

  return (
    <section className="scoutplan" data-testid="scout-plan" data-reiter={reiter} ref={reiterRef}>
      {zeile}

      {fehler ? <p className="sp-fehler" role="alert">{fehler}</p> : null}

      {!ansichtMitAkte ? (
        <p className="sp-leer">Der Scout sortiert seine Zettel …</p>
      ) : reiter === "profil" ? (
        <ProfilAnsicht
          ansicht={ansichtMitAkte}
          teamName={team.name}
          profile={profile}
          index={index}
          kannSchreiben={kannSchreiben}
          fertige={fertigeProfile}
          onGelesen={meldungGelesen}
          onIndex={setAktiv}
          onSpeichern={speichere}
          onDazu={dazu}
          onWeg={weg}
          onScoutWaehlt={scoutWaehlt}
          onLosschicken={(ohne) => void losschicken(ohne)}
          laeuft={laeuft}
          gewaehlt={gewaehlt}
          onGewaehlt={setGewaehlt}
          onOpenPlayer={props.onOpenPlayer}
        />
      ) : (
        <MappeAnsicht
          ansicht={ansichtMitAkte}
          profile={eigene.map((a) => vonAuftrag(a).profil)}
          onProfilAendern={(i) => {
            setAktiv(i);
            setReiter("profil");
          }}
          gewaehlt={gewaehlt}
          onGewaehlt={setGewaehlt}
          filter={filter}
          onFilter={setFilter}
          gameState={gameState}
          teamId={teamId}
          saveId={saveId}
          onInDenDraft={props.onInDenDraft ?? null}
          kannSchreiben={kannSchreiben}
          onAendern={onAendern}
          onOpenPlayer={props.onOpenPlayer}
          onOpenProfil={props.onOpenProfil}
          onOpenMarkt={props.onOpenMarkt}
        />
      )}
    </section>
  );
}

export function spielerBild(spieler: { id: string; portraitUrl: string | null; portraitPath: string | null }): string | undefined {
  return getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath) ?? undefined;
}

export type { ScoutProfilAlter, ScoutProfilArt, ScoutAuftragAchse };
