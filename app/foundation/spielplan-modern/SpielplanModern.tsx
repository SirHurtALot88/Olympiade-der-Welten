"use client";

/**
 * SPIELPLAN im neuen Stil (29.11.). Vorlage: public/mockups/spielplan-modern-24-11.html, Erklaerung docs/design/spieler-teams-modern-24-11.md
 * (Spielplan, Abschnitt 6a und 7), Bau docs/design/spielplan-seite-bau-29-11.md. Neu gebaut, nicht in die alte Seite eingehaengt (Chris, 18.11.):
 * sie loest `FoundationDiszisNewLook`, `FoundationDiszisPanel` und `FoundationDiszisHost` (View `diszis`) ab.
 *
 * Drei Ansichten: SAISON (Leiste der 20 Spieltage, ein Spieltag vollstaendig, rechts der Weg des Blick-Teams), KALENDER (16 Teams x 20 Spieltage)
 * und DISZIPLINEN (Konfiguration der Saison). Reine Leseseite, kein Schreibweg. Gerechnet wird in `lib/foundation/spielplan-modell.ts`.
 * Mehrspieler: das Betrachter-Team kommt als `ownTeamId` (= `activeManagerTeamId`), nie fest verdrahtet.
 * URL-Schalter beim Oeffnen: `?ansicht=saison|kalender|disziplinen`, `st=1..20`, `liga=1|2`, `blick=<Teamcode>`, `d=<Disziplin-Id>` (oder 0..19), `achse=pow|spe|men|soc`.
 */
import { useCallback, useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { baueSpielplanModell, SP_ACHSEN, type SpAchse } from "@/lib/foundation/spielplan-modell";

import SpielplanDisziplinen from "./SpielplanDisziplinen";
import SpielplanKalender from "./SpielplanKalender";
import SpielplanSaison from "./SpielplanSaison";
import { Wappen, type SpAnsicht, type SpKontext } from "./spielplan-teile";
import { tagespunkteMaxJeSpieltag } from "@/lib/season/saisonstand-modern-logik";
import { ligaGroesseFuer } from "@/lib/season/league-split";
import { useWeltWahl } from "@/lib/foundation/welt-wahl";
import { weltKontinente, weltTabelle, type WeltId } from "@/lib/schatten/schatten-anzeige";
import WeltSpielplan from "@/app/foundation/welt-ansicht/WeltSpielplan";
import "./spielplan-modern.css";
import { DisziplinIkon, getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { TeamLink } from "@/components/foundation/broadcast";

export type SpielplanModernProps = {
  gameState: GameState;
  /** Aktives Manager-Team (`activeManagerTeamId`), nie ein festes Team. */
  ownTeamId: string | null;
  saveId: string | null;
  /** Lazy Uebersicht je Spieltag (`seasonV2Spieltage`), dieselbe Quelle wie der Saisonstand; ohne sie rechnet die Seite selbst. */
  getUebersicht?: ((matchdayId: string) => unknown) | null;
  onOpenTeam?: (teamId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
  onNavigate?: (ziel: "lineup" | "matchdayArena" | "seasonV2") => void;
};

const ANSICHTEN: SpAnsicht[] = ["saison", "kalender", "disziplinen"];

function leseUrl(): URLSearchParams {
  try {
    return typeof window === "undefined" ? new URLSearchParams() : new URLSearchParams(window.location.search);
  } catch {
    return new URLSearchParams();
  }
}

export default function SpielplanModern({ gameState, ownTeamId: ownTeamIdProp, saveId, getUebersicht, onOpenTeam, onOpenPlayer, onNavigate }: SpielplanModernProps) {
  const ownTeamId = useMemo(() => ownTeamIdProp ?? gameState.teams.find((t) => t.humanControlled)?.teamId ?? null, [ownTeamIdProp, gameState.teams]);

  const modell = useMemo(
    () =>
      baueSpielplanModell({
        gameState,
        saveId,
        ownTeamId,
        uebersichtFuer: getUebersicht ? (id) => getUebersicht(id) as ReturnType<typeof import("@/lib/foundation/season-matchday-fixtures-overview").buildSpieltagsUebersicht> : undefined,
      }),
    [gameState, saveId, ownTeamId, getUebersicht],
  );

  /* ---- Startzustand aus der URL (nur beim Oeffnen) */
  const start = useMemo(() => {
    const q = leseUrl();
    const ansichtQ = q.get("ansicht") as SpAnsicht | null;
    const dRoh = q.get("d");
    const disz = dRoh != null ? (modell.disziplinen.find((d) => d.id === dRoh) ?? modell.disziplinen[Number(dRoh)] ?? null) : null;
    const achseQ = q.get("achse");
    const blickQ = q.get("blick");
    const stQ = Number(q.get("st"));
    const ligaQ = Number(q.get("liga"));
    return {
      ansicht: ansichtQ && ANSICHTEN.includes(ansichtQ) ? ansichtQ : "saison",
      st: Number.isFinite(stQ) && stQ >= 1 && stQ <= modell.anzahlTage ? stQ : modell.aktuellerTag,
      d: disz?.id ?? null,
      achse: (SP_ACHSEN as readonly string[]).includes(achseQ ?? "") ? (achseQ as SpAchse) : null,
      blick: blickQ && modell.teamVon.has(blickQ) ? blickQ : null,
      liga: (ligaQ === 1 ? 1 : ligaQ === 2 ? 2 : null) as 1 | 2 | null,
    };
    // Nur der erste Aufbau liest die Adresse; spaetere Klicks gehoeren der Seite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const eigenesTeam = ownTeamId ? modell.teamVon.get(ownTeamId) ?? null : null;
  const ersterTeam = modell.teams.find((t) => t.liga === 1) ?? modell.teams.at(0) ?? null;
  const [ansicht, setAnsicht] = useSeitenStand<SpAnsicht>("spielplan:ansicht", start.ansicht);
  const [st, setSt] = useSeitenStand("spielplan:spieltag", start.st);
  const [dFilter, setDFilter] = useSeitenStand<string | null>("spielplan:disziplin", start.d);
  const [achse, setAchse] = useSeitenStand<SpAchse | null>("spielplan:achse", start.achse);
  const [blickId, setBlickId] = useSeitenStand<string>("spielplan:blick", start.blick ?? eigenesTeam?.teamId ?? ersterTeam?.teamId ?? "");
  const [ligaWahl, setLigaWahl] = useSeitenStand<1 | 2 | null>("spielplan:liga", start.liga);

  // Welt-Auswahl (20.12., nur Anzeige): dieselbe Wahl wie im Saisonstand und in der Bestenliste. Auslandsligen haben Saison-Ansicht und Disziplinen, keinen Kalender.
  const [weltWahl, setzeWeltWahl] = useWeltWahl();
  const kontinente = useMemo(() => weltKontinente(gameState), [gameState]);
  const fremd = kontinente.find((k) => k.id === weltWahl.welt) ?? null;
  const [fremdBlick, setFremdBlick] = useState<string | null>(null);
  const fremdKlubs = useMemo(() => (fremd ? weltTabelle(gameState, fremd.id, weltWahl.stufe).zeilen : []), [gameState, fremd, weltWahl.stufe]);
  const ansichtZeige: SpAnsicht = fremd && ansicht === "kalender" ? "saison" : ansicht;
  const fremdBlickId = fremdKlubs.find((z) => z.klubId === fremdBlick)?.klubId ?? fremdKlubs[0]?.klubId ?? null;
  const blickTeam = modell.teamVon.get(blickId) ?? eigenesTeam ?? ersterTeam;
  const liga: 1 | 2 = ligaWahl ?? blickTeam?.liga ?? eigenesTeam?.liga ?? 1;

  const setLiga = useCallback(
    (l: 1 | 2) => {
      setLigaWahl(l);
      const aktuell = modell.teamVon.get(blickId);
      if (aktuell?.liga !== l) {
        const eigen = eigenesTeam?.liga === l ? eigenesTeam : null;
        const erster = [...modell.teams].filter((t) => t.liga === l).sort((a, b) => (a.tabellenRang ?? 99) - (b.tabellenRang ?? 99) || a.name.localeCompare(b.name, "de"))[0];
        setBlickId((eigen ?? erster)?.teamId ?? blickId);
      }
    },
    [modell, blickId, eigenesTeam],
  );
  const setBlick = useCallback(
    (teamId: string) => {
      setBlickId(teamId);
      const t = modell.teamVon.get(teamId);
      if (t?.liga) setLigaWahl(t.liga);
    },
    [modell],
  );
  const setD = useCallback(
    (id: string | null) => {
      const neu = dFilter === id ? null : id;
      setDFilter(neu);
      if (neu) {
        // Springt zum naechsten Termin der Disziplin (heute oder spaeter), sonst zum ersten.
        const termine = modell.tage.filter((t) => t.slots.some((s) => s.disziplinId === neu));
        const ziel = termine.find((t) => t.nr >= modell.aktuellerTag) ?? termine[0];
        if (ziel && !modell.tage[st - 1]?.slots.some((s) => s.disziplinId === neu)) setSt(ziel.nr);
      }
    },
    [dFilter, modell, st],
  );

  const maxJeSpieltag = useMemo(() => tagespunkteMaxJeSpieltag(gameState), [gameState]);
  const ctx: SpKontext = {
    maxJeSpieltag,
    modell,
    ownTeamId,
    liga,
    blickId: blickTeam?.teamId ?? blickId,
    st: Math.min(Math.max(1, st), Math.max(1, modell.anzahlTage)),
    dFilter,
    setSt,
    setBlick,
    setD,
    ansicht,
    setAnsicht,
    onOpenTeam,
    onOpenPlayer,
    onNavigate,
  };

  const ligaTeams = useMemo(
    () => [...modell.teams].filter((t) => t.liga === liga).sort((a, b) => (a.tabellenRang ?? 99) - (b.tabellenRang ?? 99) || a.name.localeCompare(b.name, "de")),
    [modell.teams, liga],
  );
  const wichtigeDisz = modell.disziplinen;

  /* ---- Eine Kopfzeile: Reiter, Liga, Blick auf (Chris 16.12.: Navigation plus hoechstens eine Reiterzeile). Der Disziplin-Filter wirkt nur im Kalender. */
  const filter =
    ansicht === "disziplinen" ? null : (
      <div className="spl-fbar" role="group" aria-label="Filter" data-testid="spielplan-filter">
        {kontinente.length > 0 ? (
          <>
            <span className="gk">Welt</span>
            <span className="wahl" data-bc-tip="Unsere Olympiade oder einer der vier Auslandskontinente (nur als Zahlen gerechnet, ohne Arena)" tabIndex={0}>
              <select className="spl-sel" aria-label="Welt" value={weltWahl.welt} onChange={(e) => setzeWeltWahl({ welt: e.target.value as WeltId })} data-testid="spielplan-welt-wahl">
                <option value="OLY">Olympiade</option>
                {kontinente.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>
            </span>
          </>
        ) : null}
        {fremd ? (
          <>
            <span className="gk">Liga</span>
            <span className="seg" role="group" aria-label="Auslandsliga">
              {fremd.ligen.map((l) => (
                <button key={l.stufe} type="button" aria-pressed={weltWahl.stufe === l.stufe} className={weltWahl.stufe === l.stufe ? "an" : ""} onClick={() => setzeWeltWahl({ stufe: l.stufe })} data-testid={`spielplan-welt-liga-${l.stufe}`}>
                  {l.name}
                </button>
              ))}
            </span>
            <span className="gk">Blick auf</span>
            <span className="wahl" data-bc-tip="Der Weg dieses Klubs durch die Saison steht links" tabIndex={0}>
              <select className="spl-sel" aria-label="Blick auf einen Klub" value={fremdBlickId ?? ""} onChange={(e) => setFremdBlick(e.target.value)} data-testid="spielplan-welt-blick">
                {fremdKlubs.map((z) => (
                  <option key={z.klubId} value={z.klubId}>
                    {z.name}
                  </option>
                ))}
              </select>
            </span>
          </>
        ) : (
        <>
        <span className="gk">Liga</span>
        <span className="seg" role="group" aria-label="Liga">
          {[1, 2].map((l) => (
            <button key={l} type="button" aria-pressed={liga === l} className={liga === l ? "an" : ""} onClick={() => setLiga(l as 1 | 2)} data-testid={`spielplan-liga-${l}`}>
              {l}
            </button>
          ))}
        </span>
        <span className="gk">Blick auf</span>
        <span className="wahl" data-bc-tip="Dein Team oder ein anderes Team der Liga: sein Weg und seine Spiele werden gezeigt" tabIndex={0}>
          <TeamLink id={blickTeam?.teamId} className="spl-bildlink">
            <Wappen team={blickTeam ?? undefined} klasse="s" />
          </TeamLink>
          <select className="spl-sel" aria-label="Blick auf ein Team" value={ctx.blickId} onChange={(e) => setBlick(e.target.value)} data-testid="spielplan-blick-wahl">
            {ligaTeams.map((t) => (
              <option key={t.teamId} value={t.teamId}>
                {t.name}
                {t.teamId === ownTeamId ? " (du)" : ""}
              </option>
            ))}
          </select>
        </span>
        {ansicht === "kalender" ? (
          <>
            <span className="gk">Disziplin</span>
            <span className="wahl" data-bc-tip="Hebt im Kalender nur die Termine dieser Disziplin hervor" tabIndex={0}>
              {dFilter && getDisciplineIconSrc(dFilter, "") ? <DisziplinIkon disciplineId={dFilter} label="" size="1.3em" rand="0" /> : null}
              <select className="spl-sel" aria-label="Disziplin" value={dFilter ?? ""} onChange={(e) => setD(e.target.value || null)} data-testid="spielplan-disziplin-wahl">
                <option value="">Alle</option>
                {wichtigeDisz.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                    {d.pod ? " (Vierergruppe)" : ""}
                  </option>
                ))}
              </select>
            </span>
          </>
        ) : null}
        </>
        )}
      </div>
    );

  const hero = (
    <header className="spl-kopf" data-testid="spielplan-kopf-kennzahlen">
      <nav className="spl-reiter" role="tablist" aria-label="Ansicht" data-bc-tip={`Spielplan › ${modell.saisonLabel} · ${modell.anzahlTage} Spieltage · 2 × ${ligaGroesseFuer(gameState)} Teams`}>
        {(
          [
            ["saison", "Saison"],
            ["kalender", "Kalender"],
            ["disziplinen", "Disziplinen"],
          ] as Array<[SpAnsicht, string]>
        )
          .filter(([id]) => !fremd || id !== "kalender")
          .map(([id, text]) => (
          <button key={id} type="button" role="tab" aria-selected={ansichtZeige === id} className={ansichtZeige === id ? "is-an" : undefined} onClick={() => setAnsicht(id)} data-testid={`spielplan-ansicht-${id}`}>
            {text}
          </button>
        ))}
      </nav>
      <span className="sp" />
      {filter}
    </header>
  );

  return (
    <section className="bc spl" data-testid="foundation-diszis" id="foundation-diszis" data-ansicht={ansicht}>
      {hero}
      {!fremd && !modell.hatPaarungen && ansicht !== "disziplinen" ? (
        <div className="spl-leer" data-testid="spielplan-leer">
          <h3>Noch kein Saison-Spielplan der Paarungen</h3>
          <p>Dieser Spielstand hat keine Paarungen je Spieltag. Die Disziplinen der Saison stehen in der Ansicht „Disziplinen“.</p>
          <button type="button" className="spl-knopf haupt" onClick={() => setAnsicht("disziplinen")}>
            Disziplinen ansehen
          </button>
        </div>
      ) : (
        <div className="spl-arbeit">
          {fremd && ansicht !== "disziplinen" ? (
            <WeltSpielplan gameState={gameState} kontinent={fremd} stufe={weltWahl.stufe} st={ctx.st} setSt={setSt} blickId={fremdBlickId} setBlick={setFremdBlick} anzahlTage={modell.anzahlTage} onOpenTeam={onOpenTeam} />
          ) : null}
          {!fremd && ansicht === "saison" ? <SpielplanSaison ctx={ctx} gameState={gameState} /> : null}
          {!fremd && ansicht === "kalender" ? <SpielplanKalender ctx={ctx} /> : null}
          {ansicht === "disziplinen" ? <SpielplanDisziplinen ctx={ctx} achse={achse} setAchse={setAchse} /> : null}
        </div>
      )}
    </section>
  );
}
