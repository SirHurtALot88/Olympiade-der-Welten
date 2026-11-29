"use client";

/**
 * EINSTELLUNGEN im neuen Stil (29.11.). Vorlage: public/mockups/einstellungen-modern-18-11.html, Bau docs/design/seiten-formbilanz-scouting-einstellungen-29-11.md.
 * Neu gebaut, nicht in die alte Seite eingehaengt (Chris, 18.11.): sie loest `FoundationTeamSettingsNewLook` (2962 Zeilen) ab.
 *
 * Fuenf Reiter: SPIELSTAENDE (Liste, Laden, Duplizieren, Sichern, Loeschen, Gefahrenzone Season-Start-Reset), NEUES SPIEL (Modus, Name, Sandbox, Klub-Raster
 * mit Besitzer, Vorschau, Anlegen), MITSPIELER (Delegation je Besitzer und Bereich, `lib/foundation/team-delegation.ts`), SPIELREGELN (Scouting-Nebel,
 * feste Regeln des Spielstands) und TEAM-PROFIL (Werkzeug: Identitaets-Rohwerte je Team).
 *
 * Schreibwege nur ueber BESTEHENDE Routen hinter `authorizeServerRoomWrite`: `runSaveAction` (Save-API), `runNewGameSetup` (/api/new-game),
 * `/api/team-settings/control` (Delegation, Besitzer oder Host), `/api/team-settings/identity` ueber `saveTeamSettings`, und fuer den
 * Nebel-Schalter die neue Host-Route `/api/team-settings/regeln` (Aktion `spielregel_update`). Mehrspieler: nichts ist auf Chris verdrahtet, Besitzer
 * und Teams kommen aus den Team-Steuerungs-Einstellungen des Spielstands.
 */
import { useEffect, useMemo, useState } from "react";

import { FOUNDATION_SAVE_MODE_OPTIONS } from "@/app/foundation/foundation-page-client-exports";
import type { FoundationShellRouterBodyProps } from "@/app/foundation/foundation-shell-router-body-props";
import type { MappingWarning, Team, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import {
  DELEGATION_BEREICHE,
  DELEGATION_BEREICH_LABEL,
  DELEGATION_STUFEN,
  DELEGATION_STUFE_LABEL,
  resolveTeamDelegation,
} from "@/lib/foundation/team-delegation";
import { getGameModeOwnershipLimits, resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import { withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { formatRoomWriteErrorCode } from "@/lib/room/parse-room-write-context";
import { LEAGUE_SIZE, buildInitialLeagueAssignment } from "@/lib/season/league-split";
import type { SaveSummary } from "@/lib/persistence/types";
import { formatGermanDateTime, formatGermanSaveTimestamp } from "@/lib/utils/format-datetime";

import "./einstellungen-modern.css";

/** Die Seite liest ihre Daten und Handler aus dem Render-Scope der Shell (lose typisiert, wie alle Seiten im Router-Body). */
export type EinstellungenModernProps = FoundationShellRouterBodyProps;

type Reiter = "spielstaende" | "neu" | "mitspieler" | "regeln" | "profil";
const REITER: ReadonlyArray<{ id: Reiter; label: string }> = [
  { id: "spielstaende", label: "Spielstände" },
  { id: "neu", label: "Neues Spiel" },
  { id: "mitspieler", label: "Mitspieler und Delegation" },
  { id: "regeln", label: "Spielregeln" },
  { id: "profil", label: "Team-Profil" },
];

const IMPORT_WARNINGS_DISPLAY_CAP = 25;
const MENSCH_KURZ: Record<string, string> = { chris: "C", franky: "F", ramona: "R", ai: "KI" };

function leseReiterAusUrl(): Reiter {
  try {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("ansicht") ?? q.get("tab");
    if (t === "neu" || t === "mitspieler" || t === "regeln" || t === "profil" || t === "spielstaende") return t;
    if (t === "control") return "mitspieler";
    if (t === "team" || t === "strategy") return "profil";
  } catch {
    // ohne Adresse (SSR, Vorschau)
  }
  return "spielstaende";
}

function Logo({ team, klein = false }: { team: Team; klein?: boolean }) {
  const src = getTeamLogoBrowserUrl(team.teamId, team.logoPath ?? null) ?? undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={`ein-lg${klein ? " k" : ""}`} src={src} alt="" loading="lazy" />
  );
}

function Besitzer({ wer, gross = false }: { wer: string; gross?: boolean }) {
  return (
    <span className={`ein-mn ${wer}${gross ? " g" : ""}`} title={wer === "ai" ? "KI" : resolveOwnerDisplayLabel(`${wer}_local`) ?? wer}>
      {MENSCH_KURZ[wer] ?? "?"}
    </span>
  );
}

export default function EinstellungenModern(props: EinstellungenModernProps) {
  const {
    activeSaveId,
    activeSaveName,
    activeSaveSummary,
    activeSaveIsInCurrentMode,
    applyNewGamePreset,
    buildTeamIdentityDraftMap,
    changeFoundationSaveMode,
    clampIdentityValue,
    exportSelectedTeamSettingsJson,
    formatCockpitReason,
    foundationSaveMode,
    formatFoundationSaveModeLabel,
    formatScenarioTypeLabel,
    freshSeasonStartMessage,
    gameState,
    getBusyActionReason,
    getReadOnlyActionReason,
    isSaveBusy,
    loadSave,
    newGameBusy,
    newGameChrisTeamIds = [],
    newGameError,
    newGameFrankyTeamIds = [],
    newGameLeagueOverride,
    newGameMode,
    newGamePreview,
    newGamePresetId,
    newGameRamonaTeamIds = [],
    newGameSandbox,
    newGameSaveName,
    newGameSuccess,
    normalizeFoundationSaveMode,
    readMeta,
    resolveFoundationSaveMode,
    resolvedTeamControlSettings,
    roomContext,
    runNewGameSetup,
    runSaveAction,
    runSeasonStartReset,
    saveSummaries = [],
    saveTeamSettings,
    seasonStartResetBusy,
    seasonStartResetFeed,
    selectNewGameMode,
    selectTeamSettingsTeam,
    selectedIdentityDraft,
    selectedTeam,
    selectedTeamId,
    setNewGamePreview,
    setNewGameSandbox,
    setNewGameSaveName,
    setTeamIdentityDraft,
    setTeamIdentityMessage,
    teamControlMessage,
    teamIdentityFieldLabels = [],
    teamIdentityMessage,
    toggleNewGameTeam,
    updateTeamIdentityDraft,
  } = props;
  const gs = gameState;

  const [reiter, setReiter] = useState<Reiter>(leseReiterAusUrl);
  const [bereich, setBereich] = useState<"online" | "test">("online");
  const [gewaehltSave, setGewaehltSave] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; art: "g" | "w" } | null>(null);
  const [schreibt, setSchreibt] = useState(false);
  const [wartetAufAnlage, setWartetAufAnlage] = useState(false);
  const [importWarnungenOffen, setImportWarnungenOffen] = useState(false);

  // Neues Spiel ist eine freie Klubwahl (bis zu 4 Klubs je Mensch), nicht an einen vorab gewaehlten Solo-Preset gebunden: einmalig auf "custom"
  // normalisieren, damit `toggleNewGameTeam` die volle Besitz-Grenze nutzt (Absicht der alten Seite, Fund Generalprobe).
  useEffect(() => {
    if (newGamePresetId !== "custom") applyNewGamePreset("custom");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gesperrt = Boolean(readMeta?.readOnly);
  const teams: Team[] = gs.teams;
  const nebelAus = gs.scenarioMeta?.scoutingNebelAus === true;

  /* ---------------------------------------------------------------- Spielstaende */
  const istTest = (s: SaveSummary) => String(s.scenarioMeta?.scenarioType ?? "").startsWith("sandbox") || s.scenarioMeta?.isStableTestPoint === true || s.scenarioMeta?.allowTestWrites === true;
  const saves = useMemo(() => {
    const liste = (saveSummaries as SaveSummary[]).filter((s) => (bereich === "test" ? istTest(s) : !istTest(s)));
    return [...liste].sort((a, b) => (a.saveId === activeSaveId ? -1 : b.saveId === activeSaveId ? 1 : b.updatedAt.localeCompare(a.updatedAt)));
  }, [saveSummaries, bereich, activeSaveId]);
  const detailSave: SaveSummary | null =
    (saveSummaries as SaveSummary[]).find((s) => s.saveId === (gewaehltSave ?? activeSaveId)) ?? (saves[0] ?? null);
  const detailAktiv = detailSave?.saveId === activeSaveId;

  const createdByLabel = (s: SaveSummary) => resolveOwnerDisplayLabel(s.createdBy);

  async function loeschen(s: SaveSummary) {
    if (isSaveBusy || gesperrt || s.saveId === activeSaveId) return;
    if (!window.confirm(`Spielstand „${s.name}“ endgültig für alle am Tisch löschen? Das kann nicht rückgängig gemacht werden.`)) return;
    await runSaveAction({ action: "delete", saveIds: [s.saveId] });
    setMeldung({ text: `„${s.name}“ gelöscht.`, art: "g" });
    setGewaehltSave(null);
  }

  const menschTeams = useMemo(() => {
    const jeBesitzer = new Map<string, Team[]>();
    for (const t of teams) {
      const c: TeamControlSettings | undefined = resolvedTeamControlSettings?.[t.teamId];
      if (!c || c.controlMode !== "manual") continue;
      const id = c.ownerId ?? "unbekannt";
      jeBesitzer.set(id, [...(jeBesitzer.get(id) ?? []), t]);
    }
    return jeBesitzer;
  }, [teams, resolvedTeamControlSettings]);
  const kiAnzahl = teams.length - [...menschTeams.values()].reduce((a, l) => a + l.length, 0);

  const spielstaende = (
    <div className="ein-arbeit zwei" data-testid="einstellungen-spielstaende">
      <section className="ein-pan" aria-label="Spielstände">
        <div className="ein-pk">
          <h2>Spielstände</h2>
          <small>liegen auf dem Server, für alle am Tisch dieselben</small>
          <span className="sp" />
          <span className="ein-seg" role="group" aria-label="Bereich">
            <button type="button" className={bereich === "online" ? "an" : ""} onClick={() => setBereich("online")}>
              Spielstände
            </button>
            <button type="button" className={bereich === "test" ? "an" : ""} onClick={() => setBereich("test")}>
              Tests und Sandbox
            </button>
          </span>
          <button type="button" className="ein-kn gold" onClick={() => setReiter("neu")} data-testid="einstellungen-neues-spiel">
            + Neues Spiel
          </button>
        </div>
        <div className="ein-pb eng" data-testid="einstellungen-save-liste">
          {saves.length === 0 ? (
            <div className="ein-leer">
              <b>Keine Spielstände in diesem Bereich</b>
              <span>Wechsle den Bereich oder starte ein neues Spiel.</span>
            </div>
          ) : (
            saves.map((s) => {
              const akt = s.saveId === activeSaveId;
              const m = s.scenarioMeta;
              return (
                <div
                  key={s.saveId}
                  role="button"
                  tabIndex={0}
                  className={`ein-sv${akt ? " akt" : ""}${detailSave?.saveId === s.saveId ? " sel" : ""}`}
                  onClick={() => setGewaehltSave(s.saveId)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setGewaehltSave(s.saveId);
                    }
                  }}
                  data-testid="einstellungen-save-zeile"
                >
                  <span className="nm">
                    <b>
                      {s.name}
                      {akt ? <span className="ein-mk g">Aktiv</span> : null}
                      {String(m?.scenarioType ?? "").startsWith("sandbox") ? <span className="ein-mk a">Sandbox</span> : null}
                      {m?.isStableTestPoint ? <span className="ein-mk p">Stable Testpoint</span> : null}
                    </b>
                    <small>
                      {formatFoundationSaveModeLabel(s.saveMode ?? resolveFoundationSaveMode(s))} · {formatScenarioTypeLabel(m?.scenarioType)}
                    </small>
                  </span>
                  <span className="wo">
                    <small>{m?.activeSeasonId ?? "—"}</small>
                    <b className="bc-t">{m?.activeMatchday ? `Spieltag ${m.activeMatchday}` : "Draft"}</b>
                  </span>
                  <span className="wann">
                    <small>zuletzt gespeichert</small>
                    <span className="bc-t">{formatGermanDateTime(s.updatedAt)}</span>
                    <small title="Das ist die Urheberschaft — wer zuletzt gespeichert hat, steht in „Update“.">
                      angelegt von {createdByLabel(s) ?? "Urheber unbekannt"}
                    </small>
                  </span>
                  <span className="ak">
                    {!akt ? (
                      <button
                        type="button"
                        className="ein-kn"
                        disabled={isSaveBusy || gesperrt}
                        onClick={(e) => {
                          e.stopPropagation();
                          void runSaveAction({ action: "activate", saveId: s.saveId });
                        }}
                      >
                        Laden
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="ein-ib"
                      title="Duplizieren"
                      aria-label="Duplizieren"
                      disabled={isSaveBusy || gesperrt}
                      onClick={(e) => {
                        e.stopPropagation();
                        void runSaveAction({ action: "clone", sourceSaveId: s.saveId, name: `${s.name} Kopie` });
                      }}
                    >
                      ⧉
                    </button>
                    <button
                      type="button"
                      className="ein-ib r"
                      title={akt ? "Der aktive Spielstand lässt sich nicht löschen" : "Löschen"}
                      aria-label="Löschen"
                      disabled={isSaveBusy || gesperrt || akt}
                      onClick={(e) => {
                        e.stopPropagation();
                        void loeschen(s);
                      }}
                    >
                      ✕
                    </button>
                  </span>
                </div>
              );
            })
          )}
          <p className="ein-hinw">Gespielt und gespeichert wird nur auf dem Server. Einen neuen Spielstand gibt es ausschließlich über „Neues Spiel“.</p>
        </div>
      </section>

      <section className="ein-pan" aria-label="Spielstand-Details">
        <div className="ein-pk">
          <h2>{detailSave?.name ?? activeSaveName}</h2>
          <span className="sp" />
          {detailAktiv ? (
            <span className="ein-mk g">Aktiv</span>
          ) : detailSave ? (
            <button type="button" className="ein-kn gold" disabled={isSaveBusy || gesperrt} onClick={() => void runSaveAction({ action: "activate", saveId: detailSave.saveId })}>
              Laden
            </button>
          ) : null}
        </div>
        <div className="ein-pb">
          {detailSave ? (
            <>
              <div className="ein-kas3">
                <div className="ka" data-testid="foundation-active-game-mode">
                  <small>Modus</small>
                  <strong>{formatFoundationSaveModeLabel(detailSave.saveMode ?? resolveFoundationSaveMode(detailSave))}</strong>
                  <small>{formatScenarioTypeLabel(detailSave.scenarioMeta?.scenarioType)}</small>
                </div>
                <div className="ka">
                  <small>Stand</small>
                  <strong className="bc-t">
                    {detailSave.scenarioMeta?.activeSeasonId ?? "—"} · {detailSave.scenarioMeta?.activeMatchday || "Draft"}
                  </strong>
                  <small>{detailSave.scenarioMeta?.gamePhase ?? "season_active"}</small>
                </div>
                <div className="ka">
                  <small>Scouting-Nebel</small>
                  <strong>{detailAktiv ? (nebelAus ? "aus" : "an") : "—"}</strong>
                  <small>Spielregel</small>
                </div>
              </div>
              {detailAktiv ? (
                <>
                  <div className="ein-ab">
                    <b>Wer steuert was</b>
                    <span>Festgelegt beim Anlegen des Spielstands unter „Neues Spiel“</span>
                  </div>
                  <div data-testid="game-mode-ownership-readonly" className="ein-readonly">
                  {[...menschTeams.entries()].map(([ownerId, liste]) => (
                    <div key={ownerId} className="ein-platz">
                      <Besitzer wer={ownerId === "ramona_local" ? "ramona" : ownerId.startsWith("franky") ? "franky" : "chris"} />
                      <span>
                        <b>{resolveOwnerDisplayLabel(ownerId) ?? ownerId}</b>
                        <small>{liste.map((t) => t.name).join(" · ")}</small>
                      </span>
                      <span className="lgs">
                        {liste.slice(0, 4).map((t) => (
                          <Logo key={t.teamId} team={t} klein />
                        ))}
                      </span>
                    </div>
                  ))}
                  <div className="ein-platz">
                    <Besitzer wer="ai" />
                    <span>
                      <b>KI</b>
                      <small>{kiAnzahl} Teams, automatisch</small>
                    </span>
                    <button type="button" className="ein-lk" onClick={() => setReiter("mitspieler")}>
                      Delegation ›
                    </button>
                  </div>
                  </div>
                </>
              ) : (
                <p className="ein-hinw">Besitzer und Teams stehen erst nach dem Laden zur Verfügung.</p>
              )}
              <div className="ein-ab">
                <b>Sichern</b>
              </div>
              <div className="ein-reihe">
                <button
                  type="button"
                  className="ein-kn"
                  disabled={isSaveBusy || gesperrt || !activeSaveId}
                  title="Legt eine Sicherung des AKTUELLEN Spielstands daneben an; du spielst normal weiter."
                  onClick={() => void runSaveAction({ action: "clone", sourceSaveId: activeSaveId, name: `Sicherung ${formatGermanSaveTimestamp()}` }, { stayOnCurrentSave: true })}
                  data-testid="einstellungen-sichern"
                >
                  Manuell sichern
                </button>
                <button type="button" className="ein-kn" disabled={isSaveBusy || gesperrt} onClick={() => void runSaveAction({ action: "clone", sourceSaveId: detailSave.saveId, name: `${detailSave.name} Kopie` })}>
                  Duplizieren
                </button>
                <label className="ein-sel">
                  <span>Bereich</span>
                  <select
                    data-testid="foundation-save-mode-select"
                    value={foundationSaveMode}
                    disabled={isSaveBusy || gesperrt}
                    onChange={(e) => changeFoundationSaveMode(normalizeFoundationSaveMode(e.target.value))}
                  >
                    {FOUNDATION_SAVE_MODE_OPTIONS.map((o: { value: string; label: string }) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {!activeSaveIsInCurrentMode ? <p className="ein-hinw">Der aktive Spielstand liegt außerhalb des gewählten Bereichs.</p> : null}
              {detailAktiv && gs.mappingReport ? (
                <>
                  <div className="ein-ab">
                    <b>Importstatus</b>
                    <span>Daten-Mapping beim Import</span>
                  </div>
                  <div className="ein-kas3 vier" data-testid="einstellungen-importstatus">
                    <div className="ka">
                      <small>Spieler</small>
                      <strong className="bc-t">{gs.mappingReport.importedPlayerCount}</strong>
                    </div>
                    <div className="ka">
                      <small>Teams</small>
                      <strong className="bc-t">{gs.mappingReport.teamCount}</strong>
                    </div>
                    <div className="ka">
                      <small>Gemappt</small>
                      <strong className="bc-t">{gs.mappingReport.matchedRosterCount}</strong>
                    </div>
                    <div className="ka">
                      <small>Warnungen</small>
                      <strong className="bc-t">{gs.mappingReport.warnings.length}</strong>
                    </div>
                  </div>
                  {gs.mappingReport.warnings.length > 0 ? (
                    <>
                      <button type="button" className="ein-lk" aria-expanded={importWarnungenOffen} onClick={() => setImportWarnungenOffen((o) => !o)} data-testid="einstellungen-import-warnungen-toggle">
                        {importWarnungenOffen ? "Warnungen einklappen" : `${gs.mappingReport.warnings.length} Warnungen anzeigen`}
                      </button>
                      {importWarnungenOffen ? (
                        <>
                          <p className="ein-hinw">Meldungen aus dem Daten-Mapping beim Import (Rohdaten → Spielstand), z. B. Spieler ohne Teamzuordnung oder unbekannte Team-Codes. Reine Diagnose, keine Spielaktion nötig.</p>
                          <ul className="ein-warn">
                            {gs.mappingReport.warnings.slice(0, IMPORT_WARNINGS_DISPLAY_CAP).map((w: MappingWarning, i: number) => (
                              <li key={`${w.type}-${i}`}>{w.message}</li>
                            ))}
                          </ul>
                          {gs.mappingReport.warnings.length > IMPORT_WARNINGS_DISPLAY_CAP ? <p className="ein-hinw">… und {gs.mappingReport.warnings.length - IMPORT_WARNINGS_DISPLAY_CAP} weitere.</p> : null}
                        </>
                      ) : null}
                    </>
                  ) : null}
                </>
              ) : null}
              <div className="ein-gz" data-testid="einstellungen-gefahrenzone">
                <b>⚠ Gefahrenzone</b>
                <div className="rw">
                  <span>
                    Saison neu starten
                    <small>Season-Start-Reset des AKTIVEN Spielstands: Transfers, Kader, Ergebnisse und Einsatzlisten dieser Saison zurück auf den Saisonstart. Erst prüfen, dann ausführen.</small>
                  </span>
                  <button type="button" className="ein-kn" disabled={seasonStartResetBusy || gesperrt} onClick={() => void runSeasonStartReset(false)}>
                    {seasonStartResetBusy ? "Lädt …" : "Prüfen"}
                  </button>
                  <button
                    type="button"
                    className="ein-kn rot"
                    disabled={seasonStartResetBusy || gesperrt || !seasonStartResetFeed || !seasonStartResetFeed.dryRun}
                    title={!seasonStartResetFeed || !seasonStartResetFeed.dryRun ? "Bitte zuerst prüfen." : "Setzt den aktiven Spielstand hart auf den Saisonstart zurück."}
                    onClick={() => {
                      if (!seasonStartResetFeed) return;
                      if (window.confirm("Aktiven Spielstand jetzt hart auf den Saisonstart zurücksetzen?")) void runSeasonStartReset(true);
                    }}
                  >
                    Zurücksetzen
                  </button>
                </div>
                {seasonStartResetFeed ? (
                  <p className="ein-hinw" data-testid="einstellungen-reset-feed">
                    {seasonStartResetFeed.dryRun ? "Prüfung: " : "Ausgeführt: "}
                    {seasonStartResetFeed.summary?.currentTransfers ?? 0} Transfers, {seasonStartResetFeed.summary?.currentResults ?? 0} Ergebnisse würden zurückgesetzt.
                  </p>
                ) : null}
                {freshSeasonStartMessage ? <p className="ein-hinw">{freshSeasonStartMessage}</p> : null}
                <div className="rw">
                  <span>
                    Spielstand löschen
                    <small>Endgültig, für alle am Tisch. Der aktive Spielstand lässt sich nicht löschen.</small>
                  </span>
                  <span />
                  <button type="button" className="ein-kn rot" disabled={isSaveBusy || gesperrt || detailAktiv} onClick={() => void loeschen(detailSave)}>
                    Löschen
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="ein-leer">
              <b>Kein Spielstand gewählt</b>
            </div>
          )}
        </div>
      </section>
    </div>
  );

  /* ---------------------------------------------------------------- Neues Spiel */
  // 19.11., Chris: im Battle Mode sind auch Liga-2-Klubs fuer Spieler waehlbar, keine Sperre im Raster.
  const isNewGameTeamSelectable = (_teamId: string) => true;
  const limits = getGameModeOwnershipLimits(newGamePresetId);
  const liga = useMemo(() => newGameLeagueOverride ?? buildInitialLeagueAssignment(teams), [newGameLeagueOverride, teams]);
  const ligaTeams = (l: "liga1" | "liga2") => [...teams].filter((t) => isNewGameTeamSelectable(t.teamId) && (liga[t.teamId] ?? "liga1") === l).sort((a, b) => (b.budget ?? 0) - (a.budget ?? 0) || a.shortCode.localeCompare(b.shortCode));
  const ownerVon = (id: string): "chris" | "franky" | "ramona" | null =>
    newGameChrisTeamIds.includes(id) ? "chris" : newGameFrankyTeamIds.includes(id) ? "franky" : newGameRamonaTeamIds.includes(id) ? "ramona" : null;
  const menschGesamt = newGameChrisTeamIds.length + newGameFrankyTeamIds.length + newGameRamonaTeamIds.length;

  async function legeAn() {
    if (newGameBusy || gesperrt || wartetAufAnlage || newGameChrisTeamIds.length === 0) return;
    if (newGamePreview && newGamePreview.blockers.length === 0) {
      await runNewGameSetup(false);
      return;
    }
    setWartetAufAnlage(true);
    await runNewGameSetup(true);
  }
  // Vorschau fertig und ohne Blocker: anlegen (wie bisher, Absicht erhalten: Ein-Klick-Weg Preview -> Create).
  useEffect(() => {
    if (!wartetAufAnlage || newGameBusy) return;
    setWartetAufAnlage(false);
    if (newGamePreview && newGamePreview.blockers.length === 0) void runNewGameSetup(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wartetAufAnlage, newGameBusy, newGamePreview, newGameError]);

  const kachel = (t: Team) => {
    const w = ownerVon(t.teamId);
    const knopf = (wer: "chris" | "franky" | "ramona") => {
      const mein = w === wer;
      const fremd = w != null && !mein;
      const grenze = wer === "chris" ? limits.chrisMax : wer === "franky" ? limits.frankyMax : limits.ramonaMax;
      const n = wer === "chris" ? newGameChrisTeamIds.length : wer === "franky" ? newGameFrankyTeamIds.length : newGameRamonaTeamIds.length;
      return (
        <button
          key={wer}
          type="button"
          className={`ein-mn ${wer} s${mein ? " an" : ""}`}
          aria-pressed={mein}
          disabled={newGameBusy || gesperrt || fremd || (!mein && (grenze === 0 || n >= grenze))}
          title={fremd ? "Dieser Klub gehört schon jemand anderem: erst dort freigeben." : mein ? "Klub wieder der KI geben" : `Klub für ${wer === "chris" ? "Chris" : wer === "franky" ? "Franky" : "Ramona"} steuern`}
          onClick={() => toggleNewGameTeam(wer, t.teamId)}
          data-testid={`neues-spiel-${wer}-${t.teamId}`}
        >
          {MENSCH_KURZ[wer]}
        </button>
      );
    };
    return (
      <div key={t.teamId} className={`ein-kl ${w ?? ""}`} title={t.name} data-testid="neues-spiel-klub">
        <Logo team={t} />
        <b>{t.name}</b>
        <span className="wm">{(["chris", "franky", "ramona"] as const).map(knopf)}</span>
      </div>
    );
  };

  const neuesSpiel = (
    <div className="ein-arbeit drei" data-testid="einstellungen-neues-spiel-reiter">
      <span data-testid="new-game-setup-wizard" hidden />
      <section className="ein-pan" aria-label="Neues Spiel">
        <div className="ein-pk">
          <h2>Neues Spiel</h2>
          <small>der einzige Weg zu einem neuen Spielstand</small>
        </div>
        <div className="ein-pb">
          <div className="ein-ab">
            <b>1 · Modus</b>
          </div>
          <div data-testid="new-game-mode-picker" className="ein-modi">
          {(["manager", "battle"] as const).map((m) => (
            <button
              key={m}
              type="button"
              className={`ein-mo${newGameMode === m ? " an" : ""}`}
              disabled={newGameBusy || gesperrt}
              onClick={() => selectNewGameMode(m)}
              data-testid={m === "manager" ? "new-game-mode-manager" : "new-game-mode-battle"}
            >
              <b>
                {m === "manager" ? "Manager Mode" : "Battle Mode"} {m === "manager" ? <span className="ein-mk g">Standard</span> : null}
              </b>
              <small>
                {m === "manager"
                  ? "Tabelle, ein Feld, jede Disziplin wird über die Punkteformel ausgewertet. So läuft die Olympiade bisher."
                  : "Zwei getrennte Ligen, Duelle Team gegen Team in der Arena. Sieg 2, Remis 1, Niederlage 0 je Disziplin."}
              </small>
            </button>
          ))}
          </div>
          <p className="ein-hinw">Der Modus lässt sich nach dem Anlegen nicht mehr ändern.</p>
          <div className="ein-ab">
            <b>2 · Wer spielt mit</b>
          </div>
          {(
            [
              ["chris", "Chris", newGameChrisTeamIds.length, limits.chrisMax],
              ["franky", "Franky", newGameFrankyTeamIds.length, limits.frankyMax],
              ["ramona", "Ramona", newGameRamonaTeamIds.length, limits.ramonaMax],
            ] as const
          ).map(([wer, name, n, max]) => (
            <div key={wer} className="ein-platz">
              <Besitzer wer={wer} />
              <span>
                <b>{name}</b>
                <small>{wer === "ramona" ? "startet in der Halbautomatik" : wer === "franky" ? "online, eigener Login" : "1 bis 4 Klubs"}</small>
              </span>
              <b className={`bc-t zl ${wer}`}>
                {n} / {max}
              </b>
            </div>
          ))}
          <p className="ein-hinw">Im Klub-Raster wählst du je Klub mit C, F oder R den Besitzer; ein zweiter Klick gibt ihn an die KI zurück.</p>
          <div className="ein-ab">
            <b>3 · Name</b>
          </div>
          <input
            className="ein-feld"
            type="text"
            value={newGameSaveName ?? ""}
            placeholder="Name des Spielstands"
            disabled={newGameBusy || gesperrt}
            onChange={(e) => {
              setNewGameSaveName(e.target.value);
              setNewGamePreview(null);
            }}
            data-testid="neues-spiel-name"
          />
          <label className="ein-platz klick">
            <input
              type="checkbox"
              checked={Boolean(newGameSandbox)}
              disabled={newGameBusy || gesperrt}
              onChange={(e) => {
                setNewGameSandbox(e.target.checked);
                setNewGamePreview(null);
              }}
              data-testid="neues-spiel-sandbox"
            />
            <span>
              <b>Als Sandbox markieren</b>
              <small>Testsave, landet unter „Tests und Sandbox“</small>
            </span>
            <span />
          </label>
        </div>
      </section>

      <section className="ein-pan" aria-label="Klubs">
        <div className="ein-pk">
          <h2>Wähle die Klubs</h2>
          <small>{teams.length} Teams · wer keinen Besitzer hat, spielt die KI</small>
        </div>
        <div className="ein-pb" data-testid="new-game-ownership-picker">
          {(["liga1", "liga2"] as const).map((l) => {
            const liste = ligaTeams(l);
            return (
              <div key={l}>
                <div className="ein-lh">
                  <b>{l === "liga1" ? "Liga 1" : "Liga 2"}</b>
                  <span>
                    {liste.length} Teams · {liste.filter((t) => ownerVon(t.teamId)).length} von Menschen
                  </span>
                  <i />
                </div>
                <div className="ein-kr">{liste.map(kachel)}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="ein-pan" aria-label="Vorschau">
        <div className="ein-pk">
          <h2>Vorschau</h2>
        </div>
        <div className="ein-pb">
          <div className="ein-kas2">
            <div className="ka">
              <small>Menschen</small>
              <strong className="bc-t">{menschGesamt}</strong>
              <small>Klubs</small>
            </div>
            <div className="ka">
              <small>KI</small>
              <strong className="bc-t">{teams.length - menschGesamt}</strong>
              <small>Klubs</small>
            </div>
          </div>
          <div className="ein-vt" aria-hidden="true">
            <i className="chris" style={{ width: `${(newGameChrisTeamIds.length / Math.max(1, teams.length)) * 100}%` }} />
            <i className="franky" style={{ width: `${(newGameFrankyTeamIds.length / Math.max(1, teams.length)) * 100}%` }} />
            <i className="ramona" style={{ width: `${(newGameRamonaTeamIds.length / Math.max(1, teams.length)) * 100}%` }} />
          </div>
          <div className="ein-ab">
            <b>Liga-Zuordnung</b>
          </div>
          <p className="ein-txt">
            Liga 1: <b>{ligaTeams("liga1").length} / {LEAGUE_SIZE}</b> · Liga 2: <b>{ligaTeams("liga2").length} / {LEAGUE_SIZE}</b>.{" "}
            {newGameMode === "battle" ? "Im Battle Mode spielt jede Liga ihre eigene Runde." : "Auf- und Abstieg am Saisonende."}
          </p>
          {newGamePreview ? (
            <>
              <div className="ein-ab">
                <b>Prüfung</b>
                <span className={newGamePreview.blockers.length ? "minus" : "plus"}>{newGamePreview.blockers.length ? "blockiert" : "bereit"}</span>
              </div>
              <div className="ein-pt">
                <b>Saison</b>
                <span>
                  {newGamePreview.seasonSetup.seasonId} · {newGamePreview.seasonSetup.matchdayCount} Spieltage
                </span>
              </div>
              <div className="ein-pt">
                <b>Spieler</b>
                <span>
                  {newGamePreview.baseline.baselineCount} von {newGamePreview.baseline.playerCount} auf Ursprung
                </span>
              </div>
              {newGamePreview.blockers.map((b: string) => (
                <p key={b} className="ein-hinw minus">
                  {formatCockpitReason(b)}
                </p>
              ))}
              {newGamePreview.warnings.length > 0 ? (
                <p className="ein-hinw">Hinweise: {newGamePreview.warnings.map((reason: string) => formatCockpitReason(reason)).join(" · ")}</p>
              ) : null}
            </>
          ) : null}
          {newGameChrisTeamIds.length === 0 ? (
            <p className="ein-hinw minus" data-testid="new-game-needs-own-team">
              <b>Noch kein eigener Klub gewählt.</b> Tipp im Raster das C an dem Klub an, den du steuern willst.
            </p>
          ) : null}
          {newGameError ? <p className="ein-hinw minus">{newGameError}</p> : null}
          {newGameSuccess ? <p className="ein-hinw plus">{newGameSuccess}</p> : null}
          <div className="ein-reihe fuss">
            <button type="button" className="ein-kn" disabled={newGameBusy || gesperrt} onClick={() => void runNewGameSetup(true)} data-testid="neues-spiel-pruefen">
              {newGameBusy && !wartetAufAnlage ? "Prüft …" : "Setup prüfen"}
            </button>
            <button
              type="button"
              className="ein-kn gold gross"
              disabled={newGameBusy || gesperrt || wartetAufAnlage || newGameChrisTeamIds.length === 0}
              title={gesperrt ? getReadOnlyActionReason("ein neues Spiel") : newGameBusy ? getBusyActionReason("Das New-Game-Setup") : undefined}
              onClick={() => void legeAn()}
              data-testid="neues-spiel-anlegen"
            >
              {wartetAufAnlage ? "Prüft und legt an …" : newGameBusy ? "Arbeitet …" : "Spiel anlegen ›"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );

  /* ---------------------------------------------------------------- Mitspieler / Delegation */
  async function schreibeDelegation(team: Team, stufe: keyof typeof DELEGATION_STUFEN, bereicheWahl: Record<string, "selbst" | "ki">) {
    if (schreibt || gesperrt) return;
    setSchreibt(true);
    try {
      const c = resolvedTeamControlSettings?.[team.teamId] as TeamControlSettings | undefined;
      const body = withRoomContextBody(
        { saveId: activeSaveId, teamId: team.teamId, control: { delegation: { stufe, bereiche: bereicheWahl } }, activeManagerTeamId: team.teamId, controlMode: c?.controlMode ?? null },
        roomContext,
      );
      const response = await fetch("/api/team-settings/control", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        setMeldung({ text: formatRoomWriteErrorCode(payload.error) ?? "Delegation konnte nicht gespeichert werden.", art: "w" });
        return;
      }
      setMeldung({ text: `Delegation für ${team.name} gespeichert.`, art: "g" });
      await loadSave(activeSaveId, foundationSaveMode, { compactInitial: false });
    } catch (e) {
      setMeldung({ text: e instanceof Error ? e.message : "Delegation konnte nicht gespeichert werden.", art: "w" });
    } finally {
      setSchreibt(false);
    }
  }

  const mitspieler = (
    <div className="ein-arbeit drei" data-testid="einstellungen-mitspieler" style={{ gridTemplateColumns: `repeat(${Math.min(4, Math.max(2, menschTeams.size + 1))}, minmax(0, 1fr))` }}>
      {[...menschTeams.entries()].map(([ownerId, liste]) => {
        const wer = ownerId === "ramona_local" ? "ramona" : ownerId.startsWith("franky") ? "franky" : "chris";
        return (
          <section key={ownerId} className="ein-pan" aria-label={resolveOwnerDisplayLabel(ownerId) ?? ownerId} data-testid="einstellungen-besitzer">
            <div className="ein-mh">
              <Besitzer wer={wer} gross />
              <div>
                <h3>{resolveOwnerDisplayLabel(ownerId) ?? ownerId}</h3>
                <small>{liste.length} {liste.length === 1 ? "Klub" : "Klubs"}</small>
              </div>
            </div>
            <div className="ein-pb">
              {liste.map((team) => {
                const c = resolvedTeamControlSettings?.[team.teamId] as TeamControlSettings;
                const d = resolveTeamDelegation(c);
                const mehrere = liste.length > 1;
                return (
                  <div key={team.teamId} className="ein-tm" data-testid="einstellungen-delegation-team">
                    <div className="ein-tmk">
                      <Logo team={team} klein />
                      <b>{team.name}</b>
                      <small>{DELEGATION_STUFE_LABEL[d.stufe]}{d.ausVoreinstellung ? " (Voreinstellung)" : ""}</small>
                    </div>
                    <div className="ein-seg gr" role="group" aria-label={`Stufe ${team.name}`}>
                      {(Object.keys(DELEGATION_STUFEN) as Array<keyof typeof DELEGATION_STUFEN>).map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={d.stufe === s ? "an" : ""}
                          disabled={schreibt || gesperrt}
                          onClick={() => void schreibeDelegation(team, s, {})}
                          data-testid={`delegation-stufe-${s}`}
                        >
                          {DELEGATION_STUFE_LABEL[s]}
                        </button>
                      ))}
                    </div>
                    <div className="ein-ab">
                      <b>Je Bereich</b>
                      <span>{DELEGATION_BEREICHE.filter((b) => d.bereiche[b] === "ki").length} von {DELEGATION_BEREICHE.length} bei der KI</span>
                    </div>
                    {DELEGATION_BEREICHE.map((b) => {
                      const ki = d.bereiche[b] === "ki";
                      return (
                        <button
                          key={b}
                          type="button"
                          className="ein-be"
                          disabled={schreibt || gesperrt}
                          onClick={() => {
                            const naechste = { ...d.bereiche, [b]: ki ? "selbst" : "ki" } as Record<string, "selbst" | "ki">;
                            void schreibeDelegation(team, d.stufe, naechste);
                          }}
                          data-testid={`delegation-bereich-${b}`}
                        >
                          <span>
                            <b>{DELEGATION_BEREICH_LABEL[b]}</b>
                            <small>{ki ? "die KI erledigt das, der Mensch überschreibt jederzeit" : `entscheidet ${resolveOwnerDisplayLabel(ownerId) ?? "der Mensch"} selbst`}</small>
                          </span>
                          <span className={`wl${ki ? " ki" : ""}`}>
                            {ki ? "KI" : "selbst"}
                            <span className={`ein-sw${ki ? " an" : ""}`} />
                          </span>
                        </button>
                      );
                    })}
                    {mehrere ? <hr /> : null}
                  </div>
                );
              })}
              <p className="ein-hinw">Ein Schalter je Bereich geht der Stufe vor. Grundsatz: der Mensch überschreibt, die KI respektiert das.</p>
            </div>
          </section>
        );
      })}
      <section className="ein-pan" aria-label="Am Tisch">
        <div className="ein-pk">
          <h2>Am Tisch</h2>
          <small>Spieltag {gs.season.currentMatchday}</small>
        </div>
        <div className="ein-pb">
          <div className="ein-vt" aria-hidden="true">
            {[...menschTeams.entries()].map(([id, l]) => (
              <i key={id} className={id === "ramona_local" ? "ramona" : id.startsWith("franky") ? "franky" : "chris"} style={{ width: `${(l.length / Math.max(1, teams.length)) * 100}%` }} />
            ))}
          </div>
          <p className="ein-txt">
            <b>{teams.length - kiAnzahl} Klubs</b> bei {menschTeams.size} Menschen, <b>{kiAnzahl}</b> bei der KI. Wer welchen Klub hat, steht seit dem Anlegen fest.
          </p>
          <div className="ein-ab">
            <b>So läuft ein Spieltag</b>
          </div>
          {[
            ["Spieltagswechsel", "die KI stellt für ihre Teams und für alle delegierten Bereiche ein."],
            ["Menschen", "stellen ihre Klubs selbst auf; Taktgeber und Inbox zeigen nur die eigenen."],
            ["Start", "die KI füllt nur noch Lücken. Kein vollständiger Entwurf wird überschrieben."],
            ["Ergebnis", "für alle gleich."],
          ].map(([k, t], i) => (
            <div key={k} className="ein-abl">
              <i>{i + 1}</i>
              <span>
                <b>{k}:</b> {t}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );

  /* ---------------------------------------------------------------- Spielregeln */
  async function setzeNebel(aus: boolean) {
    if (schreibt || gesperrt || nebelAus === aus) return;
    setSchreibt(true);
    try {
      const body = withRoomContextBody({ saveId: activeSaveId, scoutingNebelAus: aus, activeManagerTeamId: selectedTeamId ?? null }, roomContext);
      const response = await fetch("/api/team-settings/regeln", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        setMeldung({ text: formatRoomWriteErrorCode(payload.error) ?? "Spielregel konnte nicht gespeichert werden.", art: "w" });
        return;
      }
      setMeldung({ text: aus ? "Scouting-Nebel aus: alle Werte sind jetzt exakt." : "Scouting-Nebel wieder an.", art: "g" });
      await loadSave(activeSaveId, foundationSaveMode, { compactInitial: false });
    } catch (e) {
      setMeldung({ text: e instanceof Error ? e.message : "Spielregel konnte nicht gespeichert werden.", art: "w" });
    } finally {
      setSchreibt(false);
    }
  }
  const meta = gs.scenarioMeta;
  const regeln = (
    <div className="ein-arbeit zwei" data-testid="einstellungen-regeln">
      <section className="ein-pan" aria-label="Spielregeln">
        <div className="ein-pk">
          <h2>Spielregeln</h2>
          <small>gelten für diesen Spielstand und für alle am Tisch</small>
          <span className="sp" />
          <span className="ein-mk">nur der Host stellt um</span>
        </div>
        <div className="ein-pb eng">
          <div className="ein-lh">
            <b>Schalter</b>
            <span>jederzeit umstellbar</span>
            <i />
          </div>
          <div className="ein-rg sel">
            <span>
              <b>Scouting-Nebel</b>
              <small>Fremde Spieler zeigen Stufen statt exakter Werte, bis sie gescoutet sind.</small>
            </span>
            <span className={`wert${nebelAus ? "" : " an"}`}>{nebelAus ? "aus" : "an"}</span>
            <button type="button" className={`ein-sw${nebelAus ? "" : " an"}`} aria-pressed={!nebelAus} aria-label="Scouting-Nebel" disabled={schreibt || gesperrt} onClick={() => void setzeNebel(!nebelAus)} data-testid="regel-nebel" />
          </div>
          <div className="ein-lh" style={{ marginTop: "0.9em" }}>
            <b>Fest seit dem Anlegen</b>
            <span>nur über ein neues Spiel</span>
            <i />
          </div>
          {[
            ["Spielmodus", "Beim Anlegen gewählt, danach fest.", formatFoundationSaveModeLabel(meta?.saveMode ?? resolveFoundationSaveMode(activeSaveSummary ?? { saveId: activeSaveId }))],
            ["Liga-Aufteilung", "Zwei Ligen zu je 16 Teams, Auf- und Abstieg am Saisonende.", "2 × 16"],
            ["Sitze am Tisch", "Beim Anlegen festgelegt, Delegation jederzeit änderbar.", `${menschTeams.size} ${menschTeams.size === 1 ? "Mensch" : "Menschen"}`],
            ["Sandbox / Testsave", "Markiert den Spielstand als Test; er liegt unter „Tests und Sandbox“.", String(meta?.scenarioType ?? "").startsWith("sandbox") ? "ja" : "nein"],
            ["Test-Schreibzugriffe", "Diagnose-Werkzeuge dürfen in diesen Spielstand schreiben. Nur für Testsaves.", meta?.allowTestWrites ? "erlaubt" : "gesperrt"],
          ].map(([k, t, w]) => (
            <div key={k} className="ein-rg">
              <span>
                <b>{k}</b>
                <small>{t}</small>
              </span>
              <span className="wert">{w}</span>
              <span className="schloss" aria-hidden="true">🔒</span>
            </div>
          ))}
        </div>
      </section>
      <section className="ein-pan" aria-label="Scouting-Nebel">
        <div className="ein-pk">
          <h2>Scouting-Nebel</h2>
          <span className="sp" />
          <span className={`ein-mk ${nebelAus ? "g" : "p"}`}>{nebelAus ? "aus" : "an"}</span>
        </div>
        <div className="ein-pb">
          <p className="ein-txt">
            Mit Nebel kennst du von fremden Spielern nur Stufen (10er, 5er, exakt). Scouting Office und Wunschliste machen sie schärfer. <b>Ohne Nebel</b> sind alle Werte sofort exakt, und es wird nach ihnen sortiert. Gedacht für Tests und für Runden, in denen niemand scouten will. Der Marktwert ist immer exakt sichtbar.
          </p>
          <div className="ein-ab">
            <b>Was sich ändert</b>
          </div>
          {[
            ["Transfermarkt", "exakte Werte, Sortierung nach ihnen"],
            ["Scouting", "Slots und Tempo haben keine Wirkung, die Wunschliste bleibt als Merkliste"],
            ["Spielerprofil", "fremde Spieler wie eigene: alle Attribute, alle Traits"],
            ["KI-Teams", "unverändert, sie kaufen nach ihren eigenen Regeln"],
          ].map(([k, t]) => (
            <div key={k} className="ein-pt">
              <b>{k}</b>
              <span>{t}</span>
            </div>
          ))}
          <p className="ein-hinw">Betrifft alle am Tisch. Ein Wechsel mitten in der Saison deckt alles auf; was einmal gesehen wurde, lässt sich nicht zurücknehmen.</p>
        </div>
      </section>
    </div>
  );

  /* ---------------------------------------------------------------- Team-Profil (Werkzeug) */
  const ident = selectedIdentityDraft as Record<string, number | string | null> | null | undefined;
  const profil = (
    <div className="ein-arbeit zwei" data-testid="einstellungen-profil">
      <section className="ein-pan" aria-label="Team wählen">
        <div className="ein-pk">
          <h2>Team-Profil</h2>
          <small>Werkzeug: Identitäts-Rohwerte je Team</small>
        </div>
        <div className="ein-pb eng">
          {[...teams]
            .sort((a, b) => a.name.localeCompare(b.name, "de"))
            .map((t) => (
              <button key={t.teamId} type="button" className={`ein-tz${t.teamId === selectedTeamId ? " an" : ""}`} onClick={() => selectTeamSettingsTeam(t.teamId)}>
                <Logo team={t} klein />
                <b>{t.name}</b>
                <small>{t.shortCode}</small>
              </button>
            ))}
        </div>
      </section>
      <section className="ein-pan" aria-label="Identität">
        <div className="ein-pk">
          <h2>{selectedTeam?.name ?? "Kein Team"}</h2>
          <span className="sp" />
          <button type="button" className="ein-kn" onClick={exportSelectedTeamSettingsJson} disabled={!selectedTeam}>
            Export JSON
          </button>
          <button
            type="button"
            className="ein-kn"
            disabled={gesperrt}
            onClick={() => {
              setTeamIdentityDraft(buildTeamIdentityDraftMap(gs.teams, gs.teamIdentities));
              setTeamIdentityMessage("Nicht gespeicherte Änderungen wurden verworfen.");
            }}
          >
            Verwerfen
          </button>
          <button type="button" className="ein-kn gold" disabled={gesperrt} onClick={() => void saveTeamSettings()} data-testid="profil-speichern">
            Speichern
          </button>
        </div>
        <div className="ein-pb">
          {teamIdentityMessage ? <p className="ein-hinw plus">{teamIdentityMessage}</p> : null}
          {teamControlMessage ? <p className="ein-hinw plus">{teamControlMessage}</p> : null}
          {selectedTeam && ident ? (
            <div className="ein-felder">
              {teamIdentityFieldLabels.map((f: { key: string; label: string }) => (
                <label key={f.key} className="ein-sel">
                  <span>{f.label}</span>
                  <input
                    type="number"
                    min={0}
                    max={f.key === "playerMin" || f.key === "playerOpt" ? 32 : 20}
                    step={f.key === "playerMin" || f.key === "playerOpt" ? 1 : 0.5}
                    disabled={gesperrt}
                    value={(ident[f.key] as number | undefined) ?? 0}
                    onChange={(e) => {
                      const v = clampIdentityValue(Number(e.target.value), f.key);
                      updateTeamIdentityDraft(selectedTeam.teamId, (cur: Record<string, unknown>) => ({ ...cur, [f.key]: v }));
                    }}
                  />
                </label>
              ))}
            </div>
          ) : (
            <p className="ein-hinw">Wähle links ein Team.</p>
          )}
          <p className="ein-hinw">Die Strategie-Profile (Lore/Bias für KI-Erklärungen), die KI-Automatik je Team und die AI-Preseason-Diagnose sind Werkzeuge ohne Wirkung für Spieler und stehen nicht mehr in den Einstellungen.</p>
        </div>
      </section>
    </div>
  );

  return (
    <section className="bc ein" id="foundation-team-settings" data-testid="foundation-team-settings" data-ansicht={reiter}>
      <header className="ein-kopf" data-testid="einstellungen-kopf">
        <span className="ein-dach">
          Einstellungen › {activeSaveName} · {formatScenarioTypeLabel(activeSaveSummary?.scenarioMeta?.scenarioType ?? gs.scenarioMeta?.scenarioType)}
        </span>
        <nav className="ein-reiter" role="tablist" aria-label="Bereich">
          {REITER.map((r) => (
            <button key={r.id} type="button" role="tab" aria-selected={reiter === r.id} className={reiter === r.id ? "is-an" : undefined} onClick={() => setReiter(r.id)} data-testid={`einstellungen-reiter-${r.id}`}>
              {r.label}
            </button>
          ))}
        </nav>
        <div className="ein-kpis">
          <div>
            <small>Spielstände</small>
            <strong className="bc-t">{saveSummaries.length}</strong>
          </div>
          <div>
            <small>Menschen</small>
            <strong className="bc-t">{menschTeams.size}</strong>
          </div>
          <div>
            <small>Klubs bei Menschen</small>
            <strong className="bc-t">{teams.length - kiAnzahl}</strong>
          </div>
          <div>
            <small>Nebel</small>
            <strong className={`bc-t${nebelAus ? " gold" : ""}`}>{nebelAus ? "aus" : "an"}</strong>
          </div>
        </div>
      </header>
      {meldung ? (
        <div className={`ein-meld ${meldung.art}`} role="status" data-testid="einstellungen-meldung">
          {meldung.text}
          <button type="button" aria-label="Schließen" onClick={() => setMeldung(null)}>
            ✕
          </button>
        </div>
      ) : null}
      {reiter === "spielstaende" ? spielstaende : null}
      {reiter === "neu" ? neuesSpiel : null}
      {reiter === "mitspieler" ? mitspieler : null}
      {reiter === "regeln" ? regeln : null}
      {reiter === "profil" ? profil : null}
    </section>
  );
}
