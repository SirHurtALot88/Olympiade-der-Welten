"use client";

/**
 * EINSTELLUNGEN im neuen Stil (29.11.). Vorlage: public/mockups/einstellungen-modern-18-11.html, Bau docs/design/seiten-formbilanz-scouting-einstellungen-29-11.md.
 * Neu gebaut, nicht in die alte Seite eingehaengt (Chris, 18.11.): sie loest `FoundationTeamSettingsNewLook` (2962 Zeilen) ab.
 *
 * Reiter MEIN PASSWORT (27.12., eigenes Passwort ändern) und: MITSPIELER (Delegation je Besitzer und Bereich, `lib/foundation/team-delegation.ts`), SPIELREGELN (Scouting-Nebel, feste Regeln des
 * Spielstands) und TEAM-PROFIL (Werkzeug: Identitaets-Rohwerte je Team). SPIELSTAENDE und NEUES SPIEL sind seit 30.11. die Startseite (`app/HomePageClient.tsx`,
 * `app/start-modern/`), nicht mehr hier.
 *
 * Schreibwege nur ueber BESTEHENDE Routen hinter `authorizeServerRoomWrite`:
 * `/api/team-settings/control` (Delegation, Besitzer oder Host), `/api/team-settings/identity` ueber `saveTeamSettings`, und fuer den
 * Nebel-Schalter die neue Host-Route `/api/team-settings/regeln` (Aktion `spielregel_update`). Mehrspieler: nichts ist auf Chris verdrahtet, Besitzer
 * und Teams kommen aus den Team-Steuerungs-Einstellungen des Spielstands.
 */
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { KI_STUFEN, KI_STUFE_LABEL, KI_STUFE_TEXT, kiSpielStufeFuer, kiStufenMenschen, type KiStufe } from "@/lib/resolve/ki-stufen";
import { useEffect, useMemo, useState } from "react";

import type { FoundationShellRouterBodyProps } from "@/app/foundation/foundation-shell-router-body-props";
import type { Team, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import {
  DELEGATION_BEREICHE,
  DELEGATION_BEREICH_LABEL,
  DELEGATION_STUFEN,
  DELEGATION_STUFE_LABEL,
  resolveTeamDelegation,
} from "@/lib/foundation/team-delegation";
import { resolveOwnerDisplayLabel } from "@/lib/foundation/team-control-settings";
import { withRoomContextBody } from "@/lib/room/foundation-room-context-client";
import { formatRoomWriteErrorCode } from "@/lib/room/parse-room-write-context";

import { AgentenZugangKarte } from "./AgentenZugangKarte";
import { MeinPasswortKarte } from "./MeinPasswortKarte";
import { ZugaengeKarte } from "./ZugaengeKarte";
import { ligaGroesseFuer } from "@/lib/season/league-split";
import "./einstellungen-modern.css";

/** Die Seite liest ihre Daten und Handler aus dem Render-Scope der Shell (lose typisiert, wie alle Seiten im Router-Body). */
export type EinstellungenModernProps = FoundationShellRouterBodyProps;

type Reiter = "mitspieler" | "regeln" | "passwort" | "profil";
const REITER: ReadonlyArray<{ id: Reiter; label: string }> = [
  { id: "mitspieler", label: "Mitspieler und Delegation" },
  { id: "regeln", label: "Spielregeln" },
  { id: "passwort", label: "Mein Passwort" },
  { id: "profil", label: "Team-Profil" },
];

const MENSCH_KURZ: Record<string, string> = { chris: "C", franky: "F", ramona: "R", ai: "KI" };

function leseReiterAusUrl(): Reiter {
  try {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("ansicht") ?? q.get("tab");
    if (t === "mitspieler" || t === "regeln" || t === "passwort" || t === "profil") return t;
    if (t === "control") return "mitspieler";
    if (t === "team" || t === "strategy") return "profil";
  } catch {
    // ohne Adresse (SSR, Vorschau)
  }
  return "mitspieler";
}

/**
 * ALTE ADRESSEN (30.11.): Spielstaende und "Neues Spiel" wohnen seit der neuen Startseite auf `/` (`app/HomePageClient.tsx`, Reiter
 * Spielstaende, Neues Spiel, Online-Raum). Wer noch einen Link auf `tab=saves`, `ansicht=spielstaende`/`neu` oder `newGame=1` hat, landet dort.
 */
function alteAdresseZiel(): string | null {
  try {
    const q = new URLSearchParams(window.location.search);
    const t = q.get("ansicht") ?? q.get("tab");
    if (q.get("newGame") === "1" || t === "neu") return "/?v=neu";
    if (t === "saves" || t === "spielstaende") return "/";
  } catch {
    // ohne Adresse (SSR, Vorschau)
  }
  return null;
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
    activeManagerTeamId,
    activeSaveId,
    activeSaveName,
    activeSaveSummary,
    buildTeamIdentityDraftMap,
    clampIdentityValue,
    exportSelectedTeamSettingsJson,
    foundationSaveMode,
    formatFoundationSaveModeLabel,
    formatScenarioTypeLabel,
    gameState,
    loadSave,
    readMeta,
    resolveFoundationSaveMode,
    resolvedTeamControlSettings,
    roomContext,
    saveSummaries = [],
    saveTeamSettings,
    selectTeamSettingsTeam,
    selectedIdentityDraft,
    selectedTeam,
    selectedTeamId,
    setTeamIdentityDraft,
    setTeamIdentityMessage,
    teamControlMessage,
    teamIdentityFieldLabels = [],
    teamIdentityMessage,
    updateTeamIdentityDraft,
  } = props;
  const gs = gameState;

  const [reiter, setReiter] = useSeitenStand<Reiter>("einstellungen:reiter", leseReiterAusUrl);
  const [meldung, setMeldung] = useState<{ text: string; art: "g" | "w" } | null>(null);
  const [schreibt, setSchreibt] = useState(false);

  // Alte Links auf Spielstaende / Neues Spiel fuehren zur Startseite (`alteAdresseZiel`).
  useEffect(() => {
    const ziel = alteAdresseZiel();
    if (ziel) window.location.replace(ziel);
  }, []);

  const gesperrt = Boolean(readMeta?.readOnly);
  const teams: Team[] = gs.teams;
  const nebelAus = gs.scenarioMeta?.scoutingNebelAus === true;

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

  const spalten = Math.min(5, Math.max(2, menschTeams.size + 1));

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
    <div className="ein-arbeit drei" data-testid="einstellungen-mitspieler" style={{ gridTemplateColumns: `repeat(${spalten}, minmax(0, 1fr))` }}>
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
            <b>{teams.length - kiAnzahl} {teams.length - kiAnzahl === 1 ? "Klub" : "Klubs"}</b> bei {menschTeams.size === 1 ? "einem Menschen" : `${menschTeams.size} Menschen`}, <b>{kiAnzahl}</b> bei der KI. Wer welchen Klub hat, steht seit dem Anlegen fest.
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
  async function waehleKiStufe(stufe: KiStufe) {
    if (schreibt) return;
    setSchreibt(true);
    try {
      const body = withRoomContextBody({ saveId: activeSaveId, stufe, activeManagerTeamId: activeManagerTeamId ?? selectedTeamId ?? null }, roomContext);
      const response = await fetch("/api/team-settings/ki-stufe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.success) {
        setMeldung({ text: formatRoomWriteErrorCode(payload.error) ?? "Die Wahl konnte nicht gespeichert werden.", art: "w" });
        return;
      }
      const offen = payload.kiStufen?.naechste;
      setMeldung({
        text:
          stufe === kiStufeJetzt
            ? "Es bleibt bei der heutigen Schwierigkeit."
            : offen
              ? `${KI_STUFE_LABEL[stufe]} ist vorgeschlagen und gilt, sobald alle zugestimmt haben.`
              : `${KI_STUFE_LABEL[stufe]} gilt ab sofort.`,
        art: "g",
      });
      await loadSave(activeSaveId, foundationSaveMode, { compactInitial: false });
    } catch (e) {
      setMeldung({ text: e instanceof Error ? e.message : "Die Wahl konnte nicht gespeichert werden.", art: "w" });
    } finally {
      setSchreibt(false);
    }
  }
  const kiStufeJetzt = kiSpielStufeFuer(gs);
  const kiVorschlag: { stufe: KiStufe; zustimmung: string[] } | null = gs.seasonState.kiStufen?.naechste ?? null;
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
            <b>KI-Schwierigkeit</b>
            <span>gilt ab sofort, bei mehreren Managern mit Zustimmung aller</span>
            <i />
          </div>
          <div className="ein-rg sel">
            <span>
              <b>{KI_STUFE_LABEL[kiStufeJetzt]}</b>
              <small>{KI_STUFE_TEXT[kiVorschlag?.stufe ?? kiStufeJetzt]}</small>
              {kiVorschlag ? (
                <small data-testid="regel-ki-stufe-vorschlag">
                  Vorschlag: <b>{KI_STUFE_LABEL[kiVorschlag.stufe]}</b> ({kiVorschlag.zustimmung.length} von {kiStufenMenschen(gs).length} zugestimmt:{" "}
                  {kiVorschlag.zustimmung.map((id: string) => resolveOwnerDisplayLabel(id) ?? id).join(", ")})
                </small>
              ) : null}
            </span>
            <span className="ein-seg" role="group" aria-label="KI-Schwierigkeit">
              {KI_STUFEN.map((stufe) => (
                <button key={stufe} type="button" className={(kiVorschlag?.stufe ?? kiStufeJetzt) === stufe ? "an" : ""} disabled={schreibt} onClick={() => void waehleKiStufe(stufe)} data-testid={`regel-ki-stufe-${stufe}`}>
                  {KI_STUFE_LABEL[stufe]}
                </button>
              ))}
            </span>
          </div>
          <div className="ein-lh" style={{ marginTop: "0.9em" }}>
            <b>Fest seit dem Anlegen</b>
            <span>nur über ein neues Spiel</span>
            <i />
          </div>
          {[
            ["Spielmodus", "Beim Anlegen gewählt, danach fest.", formatFoundationSaveModeLabel(meta?.saveMode ?? resolveFoundationSaveMode(activeSaveSummary ?? { saveId: activeSaveId }))],
            ["Liga-Aufteilung", `Zwei Ligen zu je ${ligaGroesseFuer(gs)} Teams, Auf- und Abstieg am Saisonende.`, `2 × ${ligaGroesseFuer(gs)}`],
            ["Sitze am Tisch", "Beim Anlegen festgelegt, Delegation jederzeit änderbar.", `${menschTeams.size} ${menschTeams.size === 1 ? "Mensch" : "Menschen"}`],
            // Entwickler-Zeilen nur in Test-Spielständen (im normalen Spiel nur Rauschen).
            ...(String(meta?.scenarioType ?? "").startsWith("sandbox") || meta?.allowTestWrites
              ? [
                  ["Sandbox / Testsave", "Markiert den Spielstand als Test; er liegt unter „Tests und Sandbox“.", String(meta?.scenarioType ?? "").startsWith("sandbox") ? "ja" : "nein"],
                  ["Test-Schreibzugriffe", "Diagnose-Werkzeuge dürfen in diesen Spielstand schreiben. Nur für Testsaves.", meta?.allowTestWrites ? "erlaubt" : "gesperrt"],
                ]
              : []),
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
      <ZugaengeKarte />
      <AgentenZugangKarte />
      <section className="ein-pan" aria-label="Scouting-Nebel">
        <div className="ein-pk">
          <h2>Scouting-Nebel</h2>
          <span className="sp" />
          <span className={`ein-mk ${nebelAus ? "g" : "p"}`}>{nebelAus ? "aus" : "an"}</span>
        </div>
        <div className="ein-pb">
          <p className="ein-txt">
            Mit Nebel kennst du von fremden Spielern nur Stufen (10er, 5er, exakt). Scouting-Büro und Merkliste machen sie schärfer. <b>Ohne Nebel</b> sind alle Werte sofort exakt, und es wird nach ihnen sortiert. Gedacht für Tests und für Runden, in denen niemand scouten will. Den Marktwert fremder Spieler siehst du in neuen Spielen nur als Spanne.
          </p>
          <div className="ein-ab">
            <b>Was sich ändert</b>
          </div>
          {[
            ["Transfermarkt", "exakte Werte, Sortierung nach ihnen"],
            ["Scouting", "Slots und Tempo haben keine Wirkung, die Merkliste bleibt, wie sie ist"],
            ["Spielerprofil", "fremde Spieler wie eigene: alle Attribute, alle Wesenszüge"],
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
    <section className="bc einst-seite" id="foundation-team-settings" data-testid="foundation-team-settings" data-ansicht={reiter}>
      <header className="ein-kopf" data-testid="einstellungen-kopf">
        <span className="ein-dach">
          Einstellungen › {activeSaveName} · {formatScenarioTypeLabel(activeSaveSummary?.scenarioMeta?.scenarioType ?? gs.scenarioMeta?.scenarioType)}
        </span>
        <nav className="ein-reiter" role="tablist" aria-label="Bereich">
          {/* Team-Profil ist ein Entwickler-Werkzeug: ohne Knopf, nur ueber die Adresse (`ansicht=profil`). */}
          {REITER.filter((r) => r.id !== "profil" || reiter === "profil").map((r) => (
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
      {reiter === "mitspieler" ? mitspieler : null}
      {reiter === "regeln" ? regeln : null}
      {reiter === "passwort" ? (
        <div className="ein-arbeit zwei" data-testid="einstellungen-passwort">
          <MeinPasswortKarte />
        </div>
      ) : null}
      {reiter === "profil" ? profil : null}
    </section>
  );
}
