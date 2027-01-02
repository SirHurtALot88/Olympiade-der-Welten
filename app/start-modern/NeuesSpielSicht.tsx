"use client";

import { KI_STUFEN, KI_STUFE_LABEL, KI_STUFE_TEXT } from "@/lib/resolve/ki-stufen";
import { useState } from "react";

import { formatCockpitReason } from "@/lib/foundation/tabs/cockpit-ui-helpers";
import { DELEGATION_STUFE_LABEL } from "@/lib/foundation/team-delegation";
import { TEAM_COUNT_TOTAL, ligaGroesseFuerTeamAnzahl } from "@/lib/season/league-split";

import { KlubRaster, Pinsel, type KlubKachel } from "./KlubRaster";
import { KlubSteckbrief } from "./KlubSteckbrief";
import { RegelstandListe } from "./RegelstandListe";
import {
  FLOW_SCHRITTE,
  MAX_KLUBS_JE_MENSCH,
  STUFEN_REIHENFOLGE,
  WER_INFO,
  bereicheDerStufe,
  delegationSatz,
  mitMenschGm,
  teamIdsVon,
  type MenschWer,
} from "./start-modern-model";
import type { NeuesSpielZustand } from "./use-neues-spiel";

/** `klubs` = null, solange die Vorschau lädt: dann steht keine Zahl da statt der alten 32. */
const modiFuer = (klubs: number | null): Array<{ id: "manager" | "battle"; name: string; tag: string; text: string }> => [
  {
    id: "manager",
    name: "Manager Mode",
    tag: klubs == null ? "… Klubs" : `${klubs} Klubs`,
    text: `Alle ${klubs == null ? "" : `${klubs} `}Klubs in einem Rangraum: eine Tabelle, jede Disziplin über die Punkteformel.`,
  },
  {
    id: "battle",
    name: "Battle Mode",
    tag: klubs == null ? "2 Ligen" : `2 × ${ligaGroesseFuerTeamAnzahl(klubs)}`,
    text: "Zwei getrennte Ligen: eigene Tabelle, eigener Spielplan, Duelle in der Arena, Kosten liga-intern.",
  },
];

const MENSCHEN: MenschWer[] = ["chris", "franky", "ramona"];

/** Die drei Spalten des Reiters "Neues Spiel" (Mockup): Modus und Einstellungen, Klubs, Besitz mit Regelstand und Pruefung. */
export function NeuesSpielSicht({ z, gesperrt }: { z: NeuesSpielZustand; gesperrt: boolean }) {
  const battle = z.modus === "battle";
  const vorschau = z.vorschau;
  // Alle Werte mit General Manager: beim eigenen Klub mit dem eigenen.
  const teams = mitMenschGm(vorschau?.teams ?? [], z.besitz);
  const klubs: KlubKachel[] = teams.map((t) => ({
    teamId: t.teamId,
    name: t.name,
    budget: t.budget,
    startkasse: t.startkasse ?? t.budget,
    startRank: t.startRank,
    ausrichtung: t.ausrichtung,
    schwerpunkt: t.schwerpunkt,
  }));
  const liga = battle ? (z.ligaOverride ?? vorschau?.ligaByTeamId ?? null) : null;
  const liga1 = liga ? Object.values(liga).filter((l) => l === "liga1").length : 0;
  const ligaGroesse = ligaGroesseFuerTeamAnzahl(vorschau?.teams.length || TEAM_COUNT_TOTAL);
  const schief = battle && liga != null && liga1 !== ligaGroesse;
  const keinKlub = z.zahlen.chris === 0;
  const sperre = gesperrt || z.busy;

  // Klub-Steckbrief: die Maus zeigt, der Klick merkt sich den Klub; ohne beides der erste eigene.
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [gezeigt, setGezeigt] = useState<string | null>(null);
  const [rechts, setRechts] = useState<"wer" | "regeln">("wer");
  const eigene = MENSCHEN.flatMap((w) => teamIdsVon(z.besitz, w));
  const steckId = gezeigt ?? gewaehlt ?? eigene[0] ?? null;
  const steckTeam = teams.find((t) => t.teamId === steckId) ?? null;

  const staffelSpanne = (() => {
    const aufschlaege = (vorschau?.teams ?? []).map((t) => (t.startkasse ?? t.budget) - t.budget);
    if (aufschlaege.length === 0) return null;
    return { min: Math.min(...aufschlaege), max: Math.max(...aufschlaege), summe: aufschlaege.reduce((a, b) => a + b, 0) / (battle ? 2 : 1) };
  })();

  return (
    <div className="sm-sicht sm-an sm-s-neu" data-testid="new-game-setup-wizard">
      <div className="sm-sp sm-sp-links">
        <section className="sm-pan">
          <header>
            <h2>1 · Modus</h2>
            <small>gilt dauerhaft für diesen Spielstand</small>
          </header>
          <div className="sm-in sm-modus" data-testid="new-game-mode-picker" role="radiogroup" aria-label="Spielmodus">
            {modiFuer(vorschau?.teams.length || null).map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={z.modus === m.id}
                className={z.modus === m.id ? "sm-an" : undefined}
                disabled={sperre}
                onClick={() => z.setModus(m.id)}
                data-testid={m.id === "manager" ? "new-game-mode-manager" : "new-game-mode-battle"}
              >
                <strong>{m.name}</strong>
                <span className={`sm-tag${z.modus === m.id ? " sm-go" : ""}`}>{m.tag}</span>
                <p>{m.text}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="sm-pan">
          <header>
            <h2>2 · Spielstand</h2>
          </header>
          <div className="sm-in">
            <label className="sm-f">
              <span>Name</span>
              <input
                className="sm-fd"
                value={z.name}
                placeholder="Optional, sonst automatisch"
                disabled={sperre}
                onChange={(e) => z.setName(e.target.value)}
                data-testid="neues-spiel-name"
              />
            </label>
            <label className="sm-f sm-ohne-rand">
              <span>Schnellwahl</span>
              <span className="sm-seg" role="group" aria-label="Schnellwahl">
                {(
                  [
                    ["solo", "Solo 1 Team"],
                    ["online", "Online 4v4"],
                    ["frei", "Eigene Auswahl"],
                  ] as const
                ).map(([id, text]) => (
                  <button key={id} type="button" className={z.schnell === id ? "sm-an" : undefined} disabled={sperre} onClick={() => z.waehleSchnell(id)} data-testid={`neues-spiel-schnell-${id}`}>
                    {text}
                  </button>
                ))}
              </span>
            </label>
          </div>
        </section>

        <section className="sm-pan">
          <header>
            <h2>3 · Einstellungen</h2>
            <small>stehen danach im Spielstand</small>
          </header>
          <div className="sm-in">
            <div className="sm-sch">
              <div>
                <strong>Fog of War (Scouting-Nebel)</strong>
                <small>
                  {z.nebelAus
                    ? "Aus: alle Spieler gelten als voll gescoutet (Testzwecke, Spielbeginn)."
                    : "An: ungescoutete Spieler zeigen grobe Bereiche, auch beim Marktwert. Scouten macht sie enger."}
                </small>
              </div>
              <button
                type="button"
                className={`sm-kipp${z.nebelAus ? "" : " sm-an"}`}
                role="switch"
                aria-checked={!z.nebelAus}
                aria-label="Fog of War"
                disabled={sperre}
                onClick={() => z.setNebelAus(!z.nebelAus)}
                data-testid="neues-spiel-nebel"
              />
            </div>
            <div className="sm-sch sm-untereinander">
              <div>
                <strong>KI-Schwierigkeit</strong>
                <small>{KI_STUFE_TEXT[z.kiStufe]} Werte und Geld sind auf allen Stufen gleich.</small>
              </div>
              <span className="sm-seg" role="group" aria-label="KI-Schwierigkeit">
                {KI_STUFEN.map((stufe) => (
                  <button key={stufe} type="button" className={z.kiStufe === stufe ? "sm-an" : ""} disabled={sperre} onClick={() => z.setKiStufe(stufe)} data-testid={`neues-spiel-ki-stufe-${stufe}`}>
                    {KI_STUFE_LABEL[stufe]}
                  </button>
                ))}
              </span>
            </div>
            <div className="sm-sch">
              <div>
                <strong>Nur zum Ausprobieren (Testspiel)</strong>
                <small>Marke „Testspiel“ in der Liste, Prüfwerkzeuge dürfen darin Dinge verändern. Für ein richtiges Spiel aus lassen.</small>
              </div>
              <button
                type="button"
                className={`sm-kipp${z.sandbox ? " sm-an" : ""}`}
                role="switch"
                aria-checked={z.sandbox}
                aria-label="Testspiel"
                disabled={sperre}
                onClick={() => z.setSandbox(!z.sandbox)}
                data-testid="neues-spiel-sandbox"
              />
            </div>
            <div className="sm-sch">
              <div>
                <strong>Startkasse</strong>
                <small>
                  {staffelSpanne ? (
                    <>
                      Staffel plus Kader-Regel: Platz {klubs.length} <b className="sm-t sm-creme">+{staffelSpanne.min} C</b>, Platz 1{" "}
                      <b className="sm-t sm-creme">+{staffelSpanne.max} C</b>. Budget-Rang, Liga-Split und Draft-Stufen rechnen weiter mit dem
                      Budget ohne Aufschlag.
                    </>
                  ) : (
                    "Wird mit dem Modus gelesen …"
                  )}
                </small>
              </div>
              <span className="sm-tag sm-g">fest</span>
            </div>
            <div className="sm-sch">
              <div>
                <strong>Saison</strong>
                <small>
                  Saison 1 · {vorschau?.seasonSetup.matchdayCount ?? "…"} Spieltage · alle Spieler auf Ursprungswerten (Baseline)
                </small>
              </div>
              <span className="sm-tag">fest</span>
            </div>
          </div>
        </section>
      </div>

      <section className="sm-pan sm-klubpan">
        <header>
          <h2>4 · Klubs verteilen</h2>
          <small>
            {battle
              ? "Farbe wählen, Klub antippen · ⇄ wechselt die Liga"
              : "Farbe wählen, Klub antippen · der Rest ist KI"}
          </small>
          <div className="sm-re">
            <Pinsel aktuell={z.pinsel} onWahl={z.setPinsel} wer={["chris", "franky", "ramona", "ki"]} />
          </div>
        </header>
        <div className="sm-in sm-klubin">
          {klubs.length === 0 ? (
            <p className="sm-leise sm-pad" data-testid="neues-spiel-klubs-laden">
              {z.fehler ?? `Die Klubs werden geladen …`}
            </p>
          ) : (
            <KlubRaster
              klubs={klubs}
              besitz={z.besitz}
              liga={liga}
              gesperrt={sperre}
              onKlick={(teamId) => {
                setGewaehlt(teamId);
                z.klick(teamId);
              }}
              onZeige={setGezeigt}
              onLiga={z.ligaWechseln}
            />
          )}
        </div>
      </section>

      <div className="sm-sp sm-sp-rechts">
        <KlubSteckbrief
          team={steckTeam}
          alle={teams}
          liga={battle && steckId ? (vorschau?.ligaByTeamId[steckId] ?? null) : null}
          wer={(steckId && z.besitz[steckId]) || "ki"}
          eigene={eigene}
          besitz={z.besitz}
          wirdGerechnet={z.vorschauVeraltet}
          ligaUngleich={schief}
          onWahl={setGewaehlt}
        />

        <section className="sm-pan sm-steuer">
          <header>
            <div className="sm-reiterchen" role="tablist" aria-label="Steuerung und Regeln">
              <button type="button" role="tab" aria-selected={rechts === "wer"} className={rechts === "wer" ? "sm-an" : undefined} onClick={() => setRechts("wer")}>
                Wer steuert was
              </button>
              <button type="button" role="tab" aria-selected={rechts === "regeln"} className={rechts === "regeln" ? "sm-an" : undefined} onClick={() => setRechts("regeln")} data-testid="neues-spiel-reiter-regeln">
                Regelstand
              </button>
            </div>
            <small>
              {rechts === "wer"
                ? `${z.zahlen.chris + z.zahlen.franky + z.zahlen.ramona} bei Menschen · ${z.ki} bei der KI`
                : "alles ab Saison 1"}
            </small>
          </header>
          <div className="sm-in" data-testid="neues-spiel-wer" hidden={rechts !== "wer"}>
            {MENSCHEN.map((w) => {
              const ids = teamIdsVon(z.besitz, w);
              return (
                <div key={w} className="sm-mensch" style={{ ["--fb" as string]: `var(${WER_INFO[w].farbe})` }} data-testid={`neues-spiel-mensch-${w}`}>
                  <i>{WER_INFO[w].kurz}</i>
                  <div>
                    <strong>{WER_INFO[w].name}</strong>{" "}
                    <span className="sm-t sm-leise">
                      {ids.length} / {MAX_KLUBS_JE_MENSCH}
                    </span>
                    {ids.length === 0 ? <small>{w === "chris" ? "noch kein Klub gewählt" : "spielt nicht mit"}</small> : null}
                  </div>
                  {ids.map((teamId) => {
                    const wahl = z.wahlFuer(w, teamId);
                    const satz = delegationSatz(wahl);
                    const name = vorschau?.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
                    const auf = z.offen === teamId;
                    return (
                      <div key={teamId} className="sm-klubwahl" data-testid={`neues-spiel-klubwahl-${teamId}`}>
                        <b title={name}>{name}</b>
                        <span className="sm-seg" role="group" aria-label={`Stufe ${name}`}>
                          {STUFEN_REIHENFOLGE.map((s) => (
                            <button
                              key={s}
                              type="button"
                              className={wahl.stufe === s ? "sm-an" : undefined}
                              disabled={sperre}
                              onClick={() => z.setStufe(w, teamId, s)}
                              data-testid={`neues-spiel-stufe-${teamId}-${s}`}
                            >
                              {DELEGATION_STUFE_LABEL[s]}
                            </button>
                          ))}
                        </span>
                        <p>
                          <span className="sm-se">Selbst:</span> {satz.du}. <span className="sm-ki">KI:</span> {satz.ki}.{" "}
                          <button type="button" className="sm-link" aria-expanded={auf} onClick={() => z.setOffen(auf ? null : teamId)} data-testid={`neues-spiel-bereiche-${teamId}`}>
                            {auf ? "Zuklappen" : "Je Bereich"}
                          </button>
                        </p>
                        {auf ? (
                          <div className="sm-ber">
                            {bereicheDerStufe(wahl.stufe, wahl.bereiche).map((b) => (
                              <button
                                key={b.bereich}
                                type="button"
                                className={b.ki ? "sm-ki" : "sm-se"}
                                disabled={sperre}
                                onClick={() => z.schalteBereich(w, teamId, b.bereich)}
                                data-testid={`neues-spiel-bereich-${teamId}-${b.bereich}`}
                              >
                                {b.label}: {b.ki ? "KI" : "selbst"}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              );
            })}
            <div className="sm-mensch" style={{ ["--fb" as string]: "var(--ki)" }}>
              <i>KI</i>
              <div>
                <strong>KI</strong> <span className="sm-t sm-leise">{z.ki} Teams</span>
                <small>draftet, kauft, stellt auf und baut nach denselben Regeln</small>
              </div>
              <span className="sm-tag">automatisch</span>
            </div>
          </div>
          <div className="sm-in" data-testid="neues-spiel-regeln" hidden={rechts !== "regeln"}>
            <RegelstandListe regelstand={vorschau?.regelstand ?? null} />
          </div>
        </section>


        <section className="sm-pan">
          <header>
            <h2>Prüfung</h2>
            <small>
              {keinKlub ? (
                <span className="sm-tag sm-w">blockiert</span>
              ) : z.geprueft ? (
                <span className="sm-tag sm-g">geprüft · bereit</span>
              ) : (
                <span className="sm-tag sm-a">noch nicht geprüft</span>
              )}
            </small>
          </header>
          <div className="sm-in" data-testid="neues-spiel-pruefung">
            <div className="sm-pruef">
              <div>
                <strong className="sm-t">{z.explizitGeprueft && vorschau ? vorschau.baseline.playerCount.toLocaleString("de-DE") : "–"}</strong>
                <small>Spieler · Baseline</small>
              </div>
              <div>
                <strong className="sm-t">S1 · {vorschau?.seasonSetup.matchdayCount ?? "–"}</strong>
                <small>Saison · Spieltage</small>
              </div>
              <div>
                <strong className="sm-t">
                  {z.zahlen.chris}+{z.zahlen.franky}+{z.zahlen.ramona}+{z.ki}
                </strong>
                <small>C · F · R · KI</small>
              </div>
              <div>
                <strong>{z.zahlen.franky + z.zahlen.ramona > 0 ? "Mehrspieler" : "Solo"}</strong>
                <small>{z.zahlen.franky + z.zahlen.ramona > 0 ? "je Mensch ein Login" : "kein Raum"}</small>
              </div>
            </div>
            {keinKlub ? (
              <p className="sm-meld sm-w" data-testid="new-game-needs-own-team">
                Noch kein eigener Klub gewählt. Ohne eigenes Team wäre der Spielstand reine Zuschauerei.
              </p>
            ) : null}
            {(z.explizitGeprueft ? (vorschau?.blockers ?? []) : []).map((b) => (
              <p key={b} className="sm-meld sm-w">
                {formatCockpitReason(b)}
              </p>
            ))}
            {schief ? (
              <p className="sm-meld sm-a">
                Liga 1 hat {liga1}/{ligaGroesse}, Liga 2 {(liga ? Object.keys(liga).length : 0) - liga1}/{ligaGroesse}. Jede Liga braucht genau {ligaGroesse}, sonst greift beim
                Anlegen wieder die Zuteilung nach Startbudget.
              </p>
            ) : null}
            {z.nebelAus ? <p className="sm-meld sm-a">Fog of War ist aus: alle Werte sind für alle Manager exakt sichtbar.</p> : null}
            {z.explizitGeprueft && vorschau && vorschau.warnings.length > 0 ? (
              <p className="sm-meld sm-a">Hinweise: {vorschau.warnings.map((w) => formatCockpitReason(w)).join(" · ")}</p>
            ) : null}
            {z.hinweis ? <p className="sm-meld sm-a">{z.hinweis}</p> : null}
            {z.fehler ? <p className="sm-meld sm-w" data-testid="neues-spiel-fehler">{z.fehler}</p> : null}
            {z.geprueft && !keinKlub ? <p className="sm-meld sm-g">Trockenlauf ohne Fehler. „Neues Spiel anlegen“ baut genau diesen Stand.</p> : null}
          </div>
        </section>
      </div>

      {z.teamFehlt ? (
        <div
          className="sm-schleier sm-an"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="neues-spiel-team-fehlt-titel"
          data-testid="neues-spiel-team-fehlt"
          onKeyDown={(e) => {
            if (e.key === "Escape") z.schliesseTeamFehlt();
          }}
        >
          <div className="sm-blatt sm-blatt-klein">
            <header>
              <em>Noch kein Team gewählt</em>
              <h2 id="neues-spiel-team-fehlt-titel">Bitte wähle ein Team</h2>
            </header>
            <div className="sm-in">
              <p className="sm-leise sm-blatt-text">Klick in der Mitte auf den Klub, den du spielen möchtest.</p>
            </div>
            <footer>
              <button type="button" className="sm-btn sm-haupt" autoFocus onClick={z.schliesseTeamFehlt} data-testid="neues-spiel-team-fehlt-ok">
                OK
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Dock unten: Status, der Weg danach, Setup pruefen, Anlegen. */
export function NeuesSpielDock({ z, gesperrt }: { z: NeuesSpielZustand; gesperrt: boolean }) {
  const keinKlub = z.zahlen.chris === 0;
  const blocker = z.explizitGeprueft ? (z.vorschau?.blockers ?? []) : [];
  const farbe = keinKlub || blocker.length > 0 ? "var(--warn)" : z.geprueft ? "var(--gut)" : "var(--acht)";
  const menschen = z.zahlen.chris + z.zahlen.franky + z.zahlen.ramona;
  const sperre = gesperrt || z.busy;
  return (
    <footer className="sm-dock sm-an" data-testid="neues-spiel-dock">
      <div className="sm-st" style={{ ["--pk" as string]: farbe }}>
        {keinKlub ? (
          <>
            <b>Noch offen</b> Noch kein eigener Klub gewählt.
          </>
        ) : blocker.length > 0 ? (
          <>
            <b>Blockiert</b> {formatCockpitReason(blocker[0]!)}
          </>
        ) : z.geprueft ? (
          <>
            <b>Bereit</b> {z.modus === "battle" ? "Battle" : "Manager"} Mode · {menschen} Teams bei Menschen · {z.ki} KI
          </>
        ) : (
          <>
            <b>Ungeprüft</b> „Anlegen“ prüft zuerst und legt dann an. Jede Änderung verwirft die Prüfung.
          </>
        )}
      </div>
      <div className="sm-weg">
        <span className="sm-weg-vor">Danach:</span>
        {FLOW_SCHRITTE.map((f) => (
          <span key={f.stepId}>{f.titel}</span>
        ))}
      </div>
      <button type="button" className="sm-btn" disabled={sperre} onClick={() => void z.pruefe()} data-testid="neues-spiel-pruefen">
        {z.busy && !z.explizitGeprueft ? "Prüft …" : "Setup prüfen"}
      </button>
      <button
        type="button"
        className="sm-btn sm-haupt"
        disabled={sperre}
        title={keinKlub ? "Noch kein eigener Klub gewählt." : "Prüft das Setup und legt den Spielstand an."}
        onClick={() => void z.lege()}
        data-testid="neues-spiel-anlegen"
      >
        {z.busy ? "Arbeitet …" : "Neues Spiel anlegen"}
      </button>
    </footer>
  );
}
