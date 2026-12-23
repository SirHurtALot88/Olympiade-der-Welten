"use client";

import { useMemo, useState } from "react";

import { FOUNDATION_SAVE_MODE_OPTIONS, normalizeFoundationSaveMode, type FoundationSaveMode } from "@/lib/persistence/foundation-save-mode";
import { resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import type { SaveSummary } from "@/lib/persistence/types";
import { formatGermanDateTime } from "@/lib/utils/format-datetime";

import { TEAM_COUNT_TOTAL } from "@/lib/season/league-split";
import { Ico } from "./StartRahmen";
import { OnlineRaumKarte, type OnlineRaumProps } from "./OnlineRaumKarte";
import { RegelstandListe } from "./RegelstandListe";
import type { Regelstand } from "@/lib/game/neues-spiel-regelstand";
import {
  FLOW_SCHRITTE,
  filtereSpielstaende,
  menschenTeamAnzahl,
  saisonSpieltagText,
  sortiereSpielstaende,
  spielstandMarken,
  type SpielstandSpalte,
  type Uebersicht,
} from "./start-modern-model";

export type ResetVorschau = {
  dryRun: boolean;
  executed: boolean;
  summary?: {
    currentTransfers: number;
    resetTransfers: number;
    currentRosterEntries: number;
    resetRosterEntries: number;
    currentMatchdayResults: number;
    resetMatchdayResults: number;
    currentStoredLineups: number;
    resetStoredLineups: number;
  };
};

export type SpielstaendeSichtProps = {
  uebersicht: Uebersicht | null;
  /** Der Server hat geantwortet (auch mit Fehler): erst dann gilt "kein Spielstand". */
  geladen: boolean;
  busy: boolean;
  /** Schreibsperre (nur Lesen). */
  gesperrt: boolean;
  /** Regelstand neuer Spiele (aus dem Trockenlauf des Anlege-Wegs). */
  regelstand: Regelstand | null;
  online: OnlineRaumProps;
  resetVorschau: ResetVorschau | null;
  resetBusy: boolean;
  onWeiter: () => void;
  /** Beschriftung fuer den aktiven Spielstand: „Weiterspielen“, bei offenem Raum „Zurück in den Raum“. */
  weiterText?: string;
  onNeu: () => void;
  onAktivieren: (s: SaveSummary) => void;
  onKlonen: (s: SaveSummary) => void;
  onSnapshot: (s: SaveSummary) => void;
  onLoeschen: (ids: string[]) => void;
  onSichern: () => void;
  onDuplizieren: () => void;
  onResetPruefen: () => void;
  onResetAusfuehren: () => void;
};

const SPALTEN: Array<[SpielstandSpalte, string]> = [
  ["name", "Spielstand"],
  ["modus", "Modus"],
  ["saison", "Saison · Spieltag"],
  ["menschen", "Menschen"],
  ["zeit", "Zuletzt gespeichert"],
];

function zeitText(iso: string): string {
  return formatGermanDateTime(iso);
}

const createdByLabel = (s: SaveSummary) => resolveOwnerDisplayLabel(s.createdBy);

export function SpielstaendeSicht(p: SpielstaendeSichtProps) {
  const [bereich, setBereich] = useState<FoundationSaveMode>("all");
  const [spalte, setSpalte] = useState<SpielstandSpalte>("zeit");
  const [absteigend, setAbsteigend] = useState(true);
  const [mehrfach, setMehrfach] = useState(false);
  const [wahl, setWahl] = useState<Set<string>>(new Set());
  const [zeile, setZeile] = useState<string | null>(null);
  const [warnungenOffen, setWarnungenOffen] = useState(false);

  const alle = useMemo(() => p.uebersicht?.saves ?? [], [p.uebersicht]);
  const aktivId = p.uebersicht?.activeSaveId ?? null;
  const liste = useMemo(
    () => sortiereSpielstaende(filtereSpielstaende(alle, bereich), spalte, absteigend),
    [alle, bereich, spalte, absteigend],
  );
  const aktiv = alle.find((s) => s.saveId === aktivId) ?? null;
  const gewaehlt = alle.find((s) => s.saveId === (zeile ?? aktivId)) ?? aktiv;
  const detail = p.uebersicht?.aktiv ?? null;
  const gesperrt = p.gesperrt || p.busy;

  function sortiere(s: SpielstandSpalte) {
    if (s === spalte) setAbsteigend((a) => !a);
    else {
      setSpalte(s);
      setAbsteigend(true);
    }
  }

  function loescheEinzeln(s: SaveSummary) {
    if (gesperrt || s.saveId === aktivId) return;
    if (!window.confirm(`Spielstand „${s.name}“ endgültig für alle am Tisch löschen? Das kann nicht rückgängig gemacht werden.`)) return;
    p.onLoeschen([s.saveId]);
  }

  function loescheAuswahl() {
    const ids = [...wahl].filter((id) => id !== aktivId);
    if (ids.length === 0 || gesperrt) return;
    if (!window.confirm(`${ids.length} Spielstände endgültig löschen? Das kann nicht rückgängig gemacht werden.`)) return;
    p.onLoeschen(ids);
    setWahl(new Set());
    setMehrfach(false);
  }

  const besitz = (() => {
    if (!detail) return null;
    const namen = (ids: string[]) => ids.join(" · ");
    return [
      detail.chris.length ? { k: "c", text: `Chris · ${namen(detail.chris)}` } : null,
      detail.franky.length ? { k: "f", text: `Franky · ${namen(detail.franky)}` } : null,
      detail.ramona.length ? { k: "r", text: `Ramona · ${namen(detail.ramona)}` } : null,
      { k: "k", text: `KI ${detail.kiAnzahl}` },
    ].filter((x): x is { k: string; text: string } => x != null);
  })();

  const reset = p.resetVorschau?.dryRun ? p.resetVorschau.summary : null;
  const imp = p.uebersicht?.importStatus ?? null;

  return (
    <div className="sm-sicht sm-an sm-s-start" data-testid="start-spielstaende">
      <div className="sm-links">
        <section className="sm-pan">
          <header>
            <h2>Spielstände</h2>
            <small>
              {liste.length} von {alle.length} · Klick auf eine Zeile wählt, Spaltenkopf sortiert
            </small>
            <div className="sm-re">
              <select
                className="sm-fd sm-bereich"
                value={bereich}
                title="Save-Bereich"
                data-testid="foundation-save-mode-select"
                onChange={(e) => setBereich(normalizeFoundationSaveMode(e.target.value))}
              >
                {FOUNDATION_SAVE_MODE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="sm-btn sm-klein"
                onClick={() => {
                  setMehrfach((m) => !m);
                  setWahl(new Set());
                }}
                data-testid="start-mehrfach"
              >
                {mehrfach ? "Mehrfachauswahl beenden" : "Mehrere auswählen"}
              </button>
              {mehrfach ? (
                <button type="button" className="sm-btn sm-klein sm-rot" disabled={wahl.size === 0 || gesperrt} onClick={loescheAuswahl} data-testid="start-mehr-loeschen">
                  Ausgewählte löschen ({wahl.size})
                </button>
              ) : null}
            </div>
          </header>
          <div className="sm-in sm-tabelle">
            <table data-testid="start-spielstand-tabelle">
              <thead>
                <tr>
                  {mehrfach ? <th className="sm-fix" /> : null}
                  {SPALTEN.map(([id, name]) => (
                    <th
                      key={id}
                      className={spalte === id ? `sm-s${absteigend ? "" : " sm-auf"}` : undefined}
                      onClick={() => sortiere(id)}
                      aria-sort={spalte === id ? (absteigend ? "descending" : "ascending") : "none"}
                    >
                      {name}
                    </th>
                  ))}
                  <th className="sm-fix sm-z">Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {!p.geladen ? (
                  <tr>
                    <td colSpan={7} className="sm-leise sm-pad">
                      Spielstände werden geladen …
                    </td>
                  </tr>
                ) : liste.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="sm-acht sm-pad">
                      Keine Spielstände in diesem Bereich. Wechsle den Bereich oder richte ein neues Spiel ein.
                    </td>
                  </tr>
                ) : (
                  liste.map((s) => {
                    const akt = s.saveId === aktivId;
                    const battle = s.scenarioMeta?.gameMode === "battle";
                    const menschen = menschenTeamAnzahl(s);
                    const marken = spielstandMarken(s);
                    return (
                      <tr
                        key={s.saveId}
                        className={(zeile ?? aktivId) === s.saveId ? "sm-wahl" : undefined}
                        onClick={(e) => {
                          if ((e.target as HTMLElement).closest("button, input")) return;
                          setZeile(s.saveId);
                        }}
                        data-testid="start-spielstand-zeile"
                        title={`Save-ID: ${s.saveId}`}
                      >
                        {mehrfach ? (
                          <td>
                            <input
                              type="checkbox"
                              checked={wahl.has(s.saveId)}
                              disabled={akt}
                              title={akt ? "Der aktive Spielstand lässt sich nicht löschen." : undefined}
                              onChange={(e) =>
                                setWahl((alt) => {
                                  const neu = new Set(alt);
                                  if (e.target.checked) neu.add(s.saveId);
                                  else neu.delete(s.saveId);
                                  return neu;
                                })
                              }
                            />
                          </td>
                        ) : null}
                        <td>
                          <span className="sm-nm">{s.name}</span> {akt ? <span className="sm-tag sm-g">Aktiv</span> : null}
                          <div className="sm-leise sm-zweit">
                            {(FOUNDATION_SAVE_MODE_OPTIONS.find((o) => o.value === s.saveMode)?.label ?? "Custom")} ·{" "}
                            <span title="Das ist die Urheberschaft — wer zuletzt gespeichert hat, steht in „Zuletzt gespeichert“.">
                              angelegt von {createdByLabel(s) ?? "Urheber unbekannt"}
                            </span>{" "}
                            {marken.map((m) => (
                              <span key={m.text} className={`sm-tag${m.art ? ` sm-${m.art}` : ""}`}>
                                {m.text}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          <span className={`sm-tag${battle ? " sm-go" : ""}`}>{battle ? "Battle Mode" : "Manager Mode"}</span>
                        </td>
                        <td className="sm-t">{saisonSpieltagText(s, akt ? detail?.spieltagAnzahl : undefined)}</td>
                        <td className="sm-t">
                          {menschen == null ? (
                            <span className="sm-leise">—</span>
                          ) : (
                            <span className="sm-bes">
                              <b className="sm-c">{menschen} bei Menschen</b>
                              <b className="sm-k">KI {Math.max(0, (s.scenarioMeta?.teamCount ?? TEAM_COUNT_TOTAL) - menschen)}</b>
                            </span>
                          )}
                        </td>
                        <td className="sm-t">{zeitText(s.updatedAt)}</td>
                        <td className="sm-z">
                          {akt ? (
                            <button type="button" className="sm-btn sm-klein" onClick={p.onWeiter}>
                              {p.weiterText ?? "Weiterspielen"}
                            </button>
                          ) : (
                            <button type="button" className="sm-btn sm-klein" disabled={gesperrt} onClick={() => p.onAktivieren(s)}>
                              Aktivieren
                            </button>
                          )}{" "}
                          <button type="button" className="sm-btn sm-klein" disabled={gesperrt} onClick={() => p.onKlonen(s)}>
                            Klonen
                          </button>{" "}
                          <button type="button" className="sm-btn sm-klein" disabled={gesperrt} onClick={() => p.onSnapshot(s)}>
                            Snapshot
                          </button>
                          {mehrfach ? null : (
                            <>
                              {" "}
                              <button
                                type="button"
                                className="sm-btn sm-klein sm-rot"
                                disabled={gesperrt || akt}
                                title={akt ? "Der aktive Spielstand lässt sich nicht löschen." : undefined}
                                onClick={() => loescheEinzeln(s)}
                              >
                                Löschen
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
        <section className="sm-pan">
          <header>
            <h2>Neues Spiel</h2>
            <small>ein Weg: Modus, Klubs, Mitspieler, Regeln, dann acht Schritte bis Spieltag 1</small>
          </header>
          <div className="sm-in sm-teaser">
            <button type="button" className="sm-btn sm-haupt" onClick={p.onNeu} data-testid="solo-new-game">
              Neues Spiel einrichten <Ico name="weiter" />
            </button>
            <div className="sm-schritte">
              {FLOW_SCHRITTE.map((f) => (
                <div key={f.stepId}>
                  <strong>{f.titel}</strong>
                  {f.text}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="sm-rechts">
        <section className="sm-pan sm-aktiv">
          <header>
            <h2>Aktiver Spielstand</h2>
            <small>hier geht es weiter</small>
          </header>
          <div className="sm-in">
            {aktiv ? (
              <>
                <h3>{aktiv.name}</h3>
                <div className="sm-zl">
                  <span className={`sm-tag${aktiv.scenarioMeta?.gameMode === "battle" ? " sm-go" : ""}`}>
                    {aktiv.scenarioMeta?.gameMode === "battle" ? "Battle Mode" : "Manager Mode"}
                  </span>
                  <span className="sm-t">{saisonSpieltagText(aktiv, detail?.spieltagAnzahl)}</span>
                  <span>·</span>
                  <span className="sm-t">gespeichert {zeitText(aktiv.updatedAt)}</span>
                </div>
                <div className="sm-zl" data-testid="game-mode-ownership-readonly">
                  <span className="sm-bes">
                    {(besitz ?? []).map((b) => (
                      <b key={b.k} className={`sm-${b.k}`}>
                        {b.text}
                      </b>
                    ))}
                  </span>
                  <span className="sm-tag" title="Quelle des Spielstands">
                    Server · SQLite
                  </span>
                </div>
                <p className="sm-leise sm-hinweis">Festgelegt beim Anlegen des Spielstands unter „Neues Spiel“. Die Delegation ändern die Einstellungen.</p>
                <div className="sm-wz">
                  <button type="button" className="sm-btn sm-haupt sm-hoch" onClick={p.onWeiter} data-testid="solo-continue">
                    {p.weiterText ?? "Weiterspielen"} <Ico name="weiter" />
                  </button>
                  <button type="button" className="sm-btn sm-hoch" onClick={p.onNeu}>
                    Neues Spiel
                  </button>
                </div>
              </>
            ) : (
              <p className="sm-leise">{p.geladen ? "Noch kein aktiver Spielstand. Richte ein neues Spiel ein oder aktiviere einen Spielstand aus der Liste." : "Lädt …"}</p>
            )}
          </div>
        </section>

        <OnlineRaumKarte {...p.online} />

        <section className="sm-pan">
          <header>
            <h2>Werkzeuge</h2>
            <small>{gewaehlt ? `für „${gewaehlt.name}“` : "für den gewählten Spielstand"}</small>
          </header>
          <div className="sm-in">
            <div className="sm-wz">
              <button type="button" className="sm-btn sm-klein" disabled={gesperrt || !aktivId} onClick={p.onSichern} data-testid="einstellungen-sichern" title="Legt eine Sicherung des AKTIVEN Spielstands daneben an; du spielst normal weiter.">
                Manuell speichern
              </button>
              <button type="button" className="sm-btn sm-klein" disabled={gesperrt || !gewaehlt} onClick={p.onDuplizieren}>
                Duplizieren
              </button>
              <button type="button" className="sm-btn sm-klein" disabled={gesperrt || !gewaehlt} onClick={() => gewaehlt && p.onSnapshot(gewaehlt)}>
                Snapshot
              </button>
              <button type="button" className="sm-btn sm-klein" disabled={p.resetBusy || p.gesperrt || !aktivId} onClick={p.onResetPruefen}>
                {p.resetBusy ? "Prüft …" : "Saisonstart-Reset prüfen"}
              </button>
            </div>
            <div className="sm-gefahr" data-testid="einstellungen-gefahrenzone">
              <strong>Gefahrenzone</strong> · setzt den AKTIVEN Spielstand auf den Saisonstart zurück. Erst prüfen, dann wird „ausführen“ frei.
              {reset ? (
                <div className="sm-t sm-resetinfo" data-testid="einstellungen-reset-feed">
                  Transfers {reset.currentTransfers} → {reset.resetTransfers} · Kader {reset.currentRosterEntries} → {reset.resetRosterEntries} ·
                  gebuchte Ergebnisse {reset.currentMatchdayResults} → {reset.resetMatchdayResults} · Einsatzlisten {reset.currentStoredLineups} →{" "}
                  {reset.resetStoredLineups}
                </div>
              ) : null}
              <div className="sm-gz-knopf">
                <button
                  type="button"
                  className="sm-btn sm-klein sm-rot"
                  disabled={p.resetBusy || p.gesperrt || !reset}
                  title={reset ? "Setzt den aktiven Spielstand hart auf den Saisonstart zurück." : "Bitte zuerst prüfen."}
                  onClick={p.onResetAusfuehren}
                >
                  Saisonstart-Reset ausführen
                </button>
              </div>
            </div>
            {imp ? (
              <>
                <div className="sm-imp" data-testid="einstellungen-importstatus">
                  <div>
                    <strong className="sm-t">{imp.spieler}</strong>
                    <small>Spieler importiert</small>
                  </div>
                  <div>
                    <strong className="sm-t">{imp.teams}</strong>
                    <small>Teams</small>
                  </div>
                  <div>
                    <strong className="sm-t">{imp.gemappt}</strong>
                    <small>Kaderplätze gemappt</small>
                  </div>
                  <div>
                    <strong className={`sm-t${imp.warnungen.length ? " sm-acht" : ""}`}>{imp.warnungen.length}</strong>
                    <small>
                      {imp.warnungen.length ? (
                        <button type="button" className="sm-link" aria-expanded={warnungenOffen} onClick={() => setWarnungenOffen((o) => !o)} data-testid="einstellungen-import-warnungen-toggle">
                          {warnungenOffen ? "Warnungen einklappen" : "Warnungen zeigen"}
                        </button>
                      ) : (
                        "Warnungen"
                      )}
                    </small>
                  </div>
                </div>
                {warnungenOffen ? (
                  <ul className="sm-warnliste">
                    {imp.warnungen.slice(0, 25).map((w, i) => (
                      <li key={`${w.type}-${i}`}>{w.message}</li>
                    ))}
                    {imp.warnungen.length > 25 ? <li>… und {imp.warnungen.length - 25} weitere. Reine Diagnose.</li> : null}
                  </ul>
                ) : null}
              </>
            ) : null}
          </div>
        </section>

        <section className="sm-pan">
          <header>
            <h2>Regelstand neuer Spiele</h2>
            <small>ab Saison 1 · {p.regelstand?.modus === "manager" ? "Manager Mode" : "Battle Mode"}</small>
          </header>
          <div className="sm-in">
            {p.regelstand ? (
              <RegelstandListe regelstand={p.regelstand} kompakt />
            ) : (
              <p className="sm-leise sm-klein-text">
                Der Regelstand wird mit „Neues Spiel“ gelesen.{" "}
                <button type="button" className="sm-link" onClick={p.onNeu}>
                  Jetzt öffnen
                </button>
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
