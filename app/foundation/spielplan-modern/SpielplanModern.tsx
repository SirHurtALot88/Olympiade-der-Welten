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
import { Wappen, kuerzelVon, type SpAnsicht, type SpKontext } from "./spielplan-teile";
import "./spielplan-modern.css";
import { DisziplinIkon, getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";

export type SpielplanModernProps = {
  gameState: GameState;
  /** Aktives Manager-Team (`activeManagerTeamId`), nie ein festes Team. */
  ownTeamId: string | null;
  saveId: string | null;
  /** Lazy Uebersicht je Spieltag (`seasonV2Spieltage`), dieselbe Quelle wie der Saisonstand; ohne sie rechnet die Seite selbst. */
  getUebersicht?: ((matchdayId: string) => unknown) | null;
  onOpenTeam?: (teamId: string) => void;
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

export default function SpielplanModern({ gameState, ownTeamId: ownTeamIdProp, saveId, getUebersicht, onOpenTeam, onNavigate }: SpielplanModernProps) {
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
  const [ansicht, setAnsicht] = useState<SpAnsicht>(start.ansicht);
  const [st, setSt] = useState(start.st);
  const [dFilter, setDFilter] = useState<string | null>(start.d);
  const [achse, setAchse] = useState<SpAchse | null>(start.achse);
  const [blickId, setBlickId] = useState<string>(start.blick ?? eigenesTeam?.teamId ?? ersterTeam?.teamId ?? "");
  const [ligaWahl, setLigaWahl] = useState<1 | 2 | null>(start.liga);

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

  const ctx: SpKontext = {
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
    onNavigate,
  };

  /* ---- Kopf */
  const naechster = modell.tage[modell.aktuellerTag - 1] ?? null;
  const blickWege = modell.wege.get(ctx.blickId) ?? [];
  const wNext = blickWege[modell.aktuellerTag - 1];
  const gegnerNext = wNext?.gegnerId ? modell.teamVon.get(wNext.gegnerId) : undefined;
  const eigen = ctx.blickId === ownTeamId;

  const ligaTeams = useMemo(
    () => [...modell.teams].filter((t) => t.liga === liga).sort((a, b) => (a.tabellenRang ?? 99) - (b.tabellenRang ?? 99) || a.name.localeCompare(b.name, "de")),
    [modell.teams, liga],
  );
  const wichtigeDisz = modell.disziplinen;

  /* ---- Eine Kopfzeile: Reiter, Liga, Blick auf, Disziplin (Chris 16.12.: Navigation plus höchstens eine Reiterzeile), rechts die Kennzahlen */
  const filter =
    ansicht === "disziplinen" ? null : (
      <div className="spl-fbar" role="group" aria-label="Filter" data-testid="spielplan-filter">
        <span className="gk">Liga</span>
        <span className="seg" role="group" aria-label="Liga">
          {[1, 2].map((l) => (
            <button key={l} type="button" aria-pressed={liga === l} className={liga === l ? "an" : ""} onClick={() => setLiga(l as 1 | 2)} data-testid={`spielplan-liga-${l}`}>
              {l}
            </button>
          ))}
        </span>
        <span className="gk">Blick auf</span>
        <span className="wahl" data-bc-tip="Dein Team oder ein anderes Team der Liga: sein Weg und seine Spiele werden hervorgehoben" tabIndex={0}>
          <Wappen team={blickTeam ?? undefined} klasse="s" />
          <select className="spl-sel" aria-label="Blick auf ein Team" value={ctx.blickId} onChange={(e) => setBlick(e.target.value)} data-testid="spielplan-blick-wahl">
            {ligaTeams.map((t) => (
              <option key={t.teamId} value={t.teamId}>
                {t.name}
                {t.teamId === ownTeamId ? " (du)" : ""}
              </option>
            ))}
          </select>
        </span>
        <span className="gk">Disziplin</span>
        <span className="wahl" data-bc-tip="Zeigt in der Leiste der Spieltage nur die Termine dieser Disziplin" tabIndex={0}>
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
      </div>
    );

  const hero = (
    <header className="spl-kopf" data-testid="spielplan-kopf-kennzahlen">
      <nav className="spl-reiter" role="tablist" aria-label="Ansicht" data-bc-tip={`Spielplan › ${modell.saisonLabel} · ${modell.anzahlTage} Spieltage · 2 × 16 Teams`}>
        {(
          [
            ["saison", "Saison"],
            ["kalender", "Kalender"],
            ["disziplinen", "Disziplinen"],
          ] as Array<[SpAnsicht, string]>
        ).map(([id, text]) => (
          <button key={id} type="button" role="tab" aria-selected={ansicht === id} className={ansicht === id ? "is-an" : undefined} onClick={() => setAnsicht(id)} data-testid={`spielplan-ansicht-${id}`}>
            {text}
          </button>
        ))}
      </nav>
      {filter}
      <div className="spl-kpis">
        <div>
          <small>Als Nächstes</small>
          <strong className="bc-t">ST {modell.aktuellerTag}</strong>
          <span>{naechster ? naechster.slots.map((s) => kuerzelVon(s.disziplinId, s.name)).join(" + ") : "–"}</span>
        </div>
        <div>
          <small>{eigen ? "Dein Gegner" : `Gegner ${blickTeam?.kuerzel ?? ""}`}</small>
          <strong className="bc-t">{gegnerNext?.kuerzel ?? (wNext?.nurGruppen ? "Gruppen" : "–")}</strong>
          <span>{wNext ? (wNext.heim ? "Heim" : "Auswärts") : ""}</span>
        </div>
        <div>
          <small>Gewertet</small>
          <strong className="bc-t">{modell.gewertetAnzahl}</strong>
          <span>von {modell.anzahlTage}</span>
        </div>
        <div>
          <small>Punkte</small>
          <strong className="bc-t">{blickTeam?.tabellenPunkte ?? "–"}</strong>
          <span>{blickTeam?.tabellenRang != null ? `${blickTeam.tabellenRang}. Liga ${blickTeam.liga}` : "noch keine Wertung"}</span>
        </div>
      </div>
    </header>
  );

  return (
    <section className="bc spl" data-testid="foundation-diszis" id="foundation-diszis" data-ansicht={ansicht}>
      {hero}
      {!modell.hatPaarungen && ansicht !== "disziplinen" ? (
        <div className="spl-leer" data-testid="spielplan-leer">
          <h3>Noch kein Saison-Spielplan der Paarungen</h3>
          <p>Dieser Spielstand hat keine Paarungen je Spieltag. Die Disziplinen der Saison stehen in der Ansicht „Disziplinen“.</p>
          <button type="button" className="spl-knopf haupt" onClick={() => setAnsicht("disziplinen")}>
            Disziplinen ansehen
          </button>
        </div>
      ) : (
        <div className="spl-arbeit">
          {ansicht === "saison" ? <SpielplanSaison ctx={ctx} gameState={gameState} /> : null}
          {ansicht === "kalender" ? <SpielplanKalender ctx={ctx} /> : null}
          {ansicht === "disziplinen" ? <SpielplanDisziplinen ctx={ctx} achse={achse} setAchse={setAchse} /> : null}
        </div>
      )}
    </section>
  );
}
