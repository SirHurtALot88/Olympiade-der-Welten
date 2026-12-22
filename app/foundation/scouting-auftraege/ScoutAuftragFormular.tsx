"use client";

/**
 * Formular „Neuer Auftrag“ bzw. „Auftrag ändern“ (Mockup `scouting-auftraege-13-12.html`, Ansicht „neu“): Mitte = vier Schritte
 * (Suchbereich, Stärken, Filter, Wer), rechts = Vorschau (Suchfeld, Tempo, Kosten, Platz). Die Vorschau zählt nur öffentliche Kriterien
 * (`scoutSuchfeldGroesse`): eine verdeckte Stärke ändert die Zahl nie, sonst ließe sich der Nebel durch Probieren lüften.
 * Reine Anzeige und Eingabe; gespeichert wird in `ScoutAuftraegeSeite`.
 */
import { useMemo } from "react";

import type { GameState, ScoutAuftragStaerke, ScoutStaerkeStufe } from "@/lib/data/olyDataTypes";
import { scoutAuftragStand } from "@/lib/scouting/scout-auftraege";
import {
  auftragTitel,
  scoutDauer,
  SCOUT_ACHSEN_NAME,
  SCOUT_ATTRIBUT_NAME,
  SCOUT_STUFE_NAME,
  type ScoutAuftraegeAnsicht,
  type ScoutEntwurf,
} from "@/lib/scouting/scout-auftraege-ansicht";
import { SCOUT_STAERKEN_MAX, SCOUT_STAERKE_SCHWELLE, SCOUT_VORSCHAU_SPIELTAGE } from "@/lib/scouting/scout-auftrag-tabelle";

type Props = {
  gameState: GameState;
  teamId: string;
  modell: ScoutAuftraegeAnsicht;
  entwurf: ScoutEntwurf;
  onEntwurf: (entwurf: ScoutEntwurf) => void;
  aendereId: string | null;
  meldung: string | null;
  onStart: () => void;
  onAbbrechen: () => void;
  suchfeld: number;
};

const ACHSEN = ["pow", "spe", "men", "soc"] as const;
const STUFEN = ["solide", "stark", "spitze"] as const;

function umschalten(liste: string[], wert: string): string[] {
  return liste.includes(wert) ? liste.filter((x) => x !== wert) : [...liste, wert];
}

function Wahl({ an, onClick, children, farbe, titel, testid }: { an: boolean; onClick: () => void; children: React.ReactNode; farbe?: string; titel?: string; testid?: string }) {
  return (
    <button type="button" className={`sau-w${an ? " an" : ""}${farbe ? ` ${farbe}` : ""}`} aria-pressed={an} title={titel} onClick={onClick} data-testid={testid}>
      {children}
    </button>
  );
}

function gleicheStaerke(a: ScoutAuftragStaerke, b: ScoutAuftragStaerke): boolean {
  if (a.art !== b.art) return false;
  if (a.art === "achse" && b.art === "achse") return a.achse === b.achse;
  if (a.art === "disziplin" && b.art === "disziplin") return a.disziplinId === b.disziplinId;
  if (a.art === "attribut" && b.art === "attribut") return a.attribut === b.attribut;
  return false;
}

export default function ScoutAuftragFormular({ gameState, teamId, modell, entwurf, onEntwurf, aendereId, meldung, onStart, onAbbrechen, suchfeld }: Props) {
  const set = (teil: Partial<ScoutEntwurf>) => onEntwurf({ ...entwurf, ...teil });
  const klassen = useMemo(() => [...new Set(gameState.players.map((p) => p.className).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de")), [gameState.players]);
  const rassen = useMemo(() => [...new Set(gameState.players.map((p) => p.race).filter(Boolean))].sort((a, b) => a.localeCompare(b, "de")), [gameState.players]);
  const disziplinen = useMemo(() => [...gameState.disciplines].sort((a, b) => (a.displayOrder ?? a.originalOrder ?? 0) - (b.displayOrder ?? b.originalOrder ?? 0)), [gameState.disciplines]);

  const keinBereich = entwurf.achsen.length + entwurf.klassen.length + entwurf.rassen.length + entwurf.disziplinen.length === 0;
  const achseAn = (a: (typeof ACHSEN)[number]) => entwurf.achsen.some((x) => x.achse === a);
  const schalteAchse = (a: (typeof ACHSEN)[number]) => set({ achsen: achseAn(a) ? entwurf.achsen.filter((x) => x.achse !== a) : [...entwurf.achsen, { achse: a, ab: 60 }] });
  const setzeAb = (a: (typeof ACHSEN)[number], ab: number) => set({ achsen: entwurf.achsen.map((x) => (x.achse === a ? { ...x, ab } : x)) });

  const stand = scoutAuftragStand(gameState, teamId);
  const automatik = [...stand.auftraege].reverse().find((a) => a.quelle !== "mensch");
  const voll = !aendereId && stand.auftraege.length >= modell.plaetze;
  const ersetzt = voll ? automatik : undefined;
  const keinPlatz = voll && !ersetzt;
  // Gratis ist der erste laufende Auftrag; ohne den bearbeiteten (bzw. ersetzten) und ohne pausierte läuft sonst schon einer.
  const andere = stand.auftraege.filter((a) => a.id !== aendereId && a.id !== ersetzt?.id && !a.pausiert);
  const gratis = andere.length === 0;
  const tempo = (aendereId ? modell.karten.find((k) => k.id === aendereId)?.tempo : undefined) ?? modell.tempo;
  const dauer = scoutDauer(suchfeld, tempo);

  const staerkeAn = (s: ScoutAuftragStaerke) => entwurf.staerken.some((x) => gleicheStaerke(x, s));
  const schalteStaerke = (s: ScoutAuftragStaerke) => {
    if (staerkeAn(s)) set({ staerken: entwurf.staerken.filter((x) => !gleicheStaerke(x, s)) });
    else if (entwurf.staerken.length < SCOUT_STAERKEN_MAX) set({ staerken: [...entwurf.staerken, s] });
  };
  const stufeVon = (s: ScoutAuftragStaerke): ScoutStaerkeStufe | null => (s.art === "achse" ? null : s.stufe);
  const setzeStufe = (s: ScoutAuftragStaerke, stufe: ScoutStaerkeStufe) =>
    set({ staerken: entwurf.staerken.map((x) => (gleicheStaerke(x, s) && x.art !== "achse" ? { ...x, stufe } : x)) });
  const voll2 = entwurf.staerken.length >= SCOUT_STAERKEN_MAX;
  const dName = (id: string) => gameState.disciplines.find((d) => d.id === id)?.name ?? id;
  const staerkeName = (s: ScoutAuftragStaerke) => (s.art === "achse" ? SCOUT_ACHSEN_NAME[s.achse] : s.art === "disziplin" ? dName(s.disziplinId) : SCOUT_ATTRIBUT_NAME[s.attribut] ?? s.attribut);

  const mw = (text: string, schluessel: "marktwertVon" | "marktwertBis" | "gehaltBis", label: string) => (
    <label className="sau-feld">
      <span>{label}</span>
      <input type="text" inputMode="decimal" value={text} placeholder="egal" onChange={(e) => set({ [schluessel]: e.target.value } as Partial<ScoutEntwurf>)} data-testid={`sau-${schluessel}`} />
      <em>C</em>
    </label>
  );

  return (
    <>
      <section className="scm-pan" aria-label={aendereId ? "Auftrag ändern" : "Neuer Auftrag"} data-testid="sau-formular">
        <div className="scm-pk">
          <h2>{aendereId ? "Auftrag ändern" : "Neuer Auftrag"}</h2>
          <small>Was soll dein Scout suchen?</small>
          <span className="sp" />
          <button type="button" className="scm-lk" onClick={onAbbrechen}>Zurück zu den Funden ›</button>
        </div>
        <div className="scm-pb sau-form">
          <div className="sau-schritt">
            <i>1</i>
            <div>
              <h4>Suchbereich <small>beliebig kombinierbar: zwischen den Zeilen gilt UND, innerhalb einer Zeile ODER (bei den Achsen müssen alle erreicht sein)</small></h4>
              <div className="sau-unter">
                <Wahl an={keinBereich} onClick={() => set({ achsen: [], klassen: [], rassen: [], disziplinen: [] })} testid="sau-bereich-alle" titel="Kein Kriterium: der Scout sucht unter allen Spielern">
                  <b>Alle</b> <small>alle Spieler</small>
                </Wahl>
                <span className="sau-hinweis">{keinBereich ? "Nichts gewählt = Alle. Wähle unten ein oder mehrere Kriterien." : "Mehrere Kriterien einschränken die Suche gemeinsam."}</span>
              </div>
              <div className="sau-unter">
                <span className="sau-lab">Achse</span>
                <div className="sau-wahl kl">
                  {ACHSEN.map((a) => (
                    <Wahl key={a} an={achseAn(a)} farbe={a} onClick={() => schalteAchse(a)} testid={`sau-achse-${a}`}>{SCOUT_ACHSEN_NAME[a]}</Wahl>
                  ))}
                  {entwurf.achsen.map((x) => (
                    <label key={x.achse} className="sau-feld"><span>{SCOUT_ACHSEN_NAME[x.achse]} ab</span><input type="number" min={0} max={100} value={x.ab} onChange={(e) => setzeAb(x.achse, Math.max(0, Math.min(100, Number(e.target.value) || 0)))} data-testid={`sau-ab-${x.achse}`} /></label>
                  ))}
                </div>
              </div>
              <div className="sau-unter">
                <span className="sau-lab">Klasse</span>
                <div className="sau-wahl kl">{klassen.map((k) => <Wahl key={k} an={entwurf.klassen.includes(k)} onClick={() => set({ klassen: umschalten(entwurf.klassen, k) })} testid={`sau-klasse-${k}`}>{k}</Wahl>)}</div>
              </div>
              <div className="sau-unter">
                <span className="sau-lab">Rasse</span>
                <div className="sau-wahl kl">{rassen.map((r) => <Wahl key={r} an={entwurf.rassen.includes(r)} onClick={() => set({ rassen: umschalten(entwurf.rassen, r) })} testid={`sau-rasse-${r}`}>{r}</Wahl>)}</div>
              </div>
              <div className="sau-unter">
                <span className="sau-lab">Disziplin</span>
                <div className="sau-wahl kl">
                  {disziplinen.map((d) => <Wahl key={d.id} an={entwurf.disziplinen.includes(d.id)} onClick={() => set({ disziplinen: umschalten(entwurf.disziplinen, d.id) })} testid={`sau-disziplin-${d.id}`}>{d.name}</Wahl>)}
                </div>
              </div>
              {entwurf.disziplinen.length > 0 ? (
                <div className="sau-unter" data-testid="sau-disziplin-stufe">
                  <span className="sau-lab">Stufe</span>
                  <div className="sau-wahl">
                    {STUFEN.map((s) => <Wahl key={s} an={entwurf.stufe === s} onClick={() => set({ stufe: s })}>{SCOUT_STUFE_NAME[s]} <small>ab {SCOUT_STAERKE_SCHWELLE[s]}</small></Wahl>)}
                  </div>
                  <span className="sau-hinweis">Disziplinen liegen im Nebel, der Scout prüft sie beim Sichten.</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="sau-schritt">
            <i>2</i>
            <div>
              <h4>Stärken <small>bis zu zwei, der Scout prüft sie beim Sichten ({entwurf.staerken.length} von {SCOUT_STAERKEN_MAX})</small></h4>
              <div className="sau-unter">
                <span className="sau-lab">Achse</span>
                <div className="sau-wahl kl">
                  {ACHSEN.map((a) => {
                    const s: ScoutAuftragStaerke = { art: "achse", achse: a, ab: 60 };
                    const an = staerkeAn(s);
                    return <Wahl key={a} an={an} farbe={a} onClick={() => schalteStaerke(s)} titel={!an && voll2 ? "Schon zwei Stärken gewählt" : undefined}>{SCOUT_ACHSEN_NAME[a]} <small>ab 60</small></Wahl>;
                  })}
                </div>
              </div>
              <div className="sau-unter">
                <span className="sau-lab">Disziplin</span>
                <div className="sau-wahl kl">
                  {disziplinen.map((d) => {
                    const s: ScoutAuftragStaerke = { art: "disziplin", disziplinId: d.id, stufe: "stark" };
                    return <Wahl key={d.id} an={staerkeAn(s)} onClick={() => schalteStaerke(s)} titel={!staerkeAn(s) && voll2 ? "Schon zwei Stärken gewählt" : undefined}>{d.name}</Wahl>;
                  })}
                </div>
              </div>
              <div className="sau-unter">
                <span className="sau-lab">Attribut</span>
                <div className="sau-wahl kl">
                  {Object.keys(SCOUT_ATTRIBUT_NAME).map((attribut) => {
                    const s = { art: "attribut", attribut, stufe: "stark" } as ScoutAuftragStaerke;
                    return <Wahl key={attribut} an={staerkeAn(s)} onClick={() => schalteStaerke(s)} titel={!staerkeAn(s) && voll2 ? "Schon zwei Stärken gewählt" : undefined}>{SCOUT_ATTRIBUT_NAME[attribut]}</Wahl>;
                  })}
                </div>
              </div>
              {entwurf.staerken.filter((s) => s.art !== "achse").map((s, i) => (
                <div key={i} className="sau-unter" data-testid="sau-staerke-stufe">
                  <span className="sau-lab">{staerkeName(s)}</span>
                  <div className="sau-wahl">
                    {STUFEN.map((stufe) => <Wahl key={stufe} an={stufeVon(s) === stufe} onClick={() => setzeStufe(s, stufe)}>{SCOUT_STUFE_NAME[stufe]} <small>ab {SCOUT_STAERKE_SCHWELLE[stufe]}</small></Wahl>)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="sau-schritt">
            <i>3</i>
            <div>
              <h4>Filter <small>Gehalt ist genau bekannt, beim Marktwert zählt die Zahl, die du siehst (bei einer Spanne der untere Wert)</small></h4>
              <div className="sau-unter">
                {mw(entwurf.marktwertVon, "marktwertVon", "Marktwert von")}
                {mw(entwurf.marktwertBis, "marktwertBis", "bis")}
                {mw(entwurf.gehaltBis, "gehaltBis", "Gehalt je Saison bis")}
              </div>
              <div className="sau-unter">
                <span className="sau-lab">Wer?</span>
                <Wahl an={!entwurf.auchAndereTeams} onClick={() => set({ auchAndereTeams: false })} testid="sau-wer-frei">Nur freie Spieler</Wahl>
                <Wahl an={entwurf.auchAndereTeams} onClick={() => set({ auchAndereTeams: true })} testid="sau-wer-alle">Auch Spieler anderer Teams</Wahl>
                <span className="sau-hinweis">Kasse {modell.kasse.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="scm-pan" aria-label="Vorschau" data-testid="sau-vorschau">
        <div className="scm-pk">
          <h2>Vorschau</h2>
          <span className="sp" />
          <span className="scm-mk g">{aendereId ? "Platz bleibt" : keinPlatz ? "kein Platz frei" : `Platz ${Math.min(stand.auftraege.length + (ersetzt ? 0 : 1), modell.plaetze)} von ${modell.plaetze}`}</span>
        </div>
        <div className="scm-pb">
          <div className="sau-vor">
            <span className="sau-gk">Suchfeld</span>
            <strong className="bc-t" data-testid="sau-suchfeld">{suchfeld} <small>{entwurf.auchAndereTeams ? "Spieler" : "freie Spieler"}</small></strong>
            <p>Gezählt nur nach dem, was jeder sieht: <b>Achse, Klasse, Rasse, Marktwert, Gehalt</b>. Ob einer eine Disziplin oder ein Attribut wirklich hat, findet der Scout erst beim Sichten heraus.</p>
          </div>
          {modell.punkte ? null : <div className="sau-zwei">
            <div className="sau-vor"><span className="sau-gk">Tempo</span><strong className="bc-t">{tempo} <small>je Spieltag</small></strong><p>{modell.trupp.aktiv ? `${tempo / modell.trupp.sichtungenJeScout} von ${modell.trupp.frei + (aendereId ? (modell.karten.find((k) => k.id === aendereId)?.scouts ?? 0) : 0)} freien Scouts` : `Büro ${modell.buero > 0 ? `Stufe ${modell.buero}` : "nicht gebaut"}`}</p></div>
            <div className="sau-vor" data-testid="sau-dauer-vorschau">
              <span className="sau-gk">Nach {SCOUT_VORSCHAU_SPIELTAGE} Spieltagen</span>
              <strong className="bc-t">{dauer.nachFuenf} <small>gesichtet</small></strong>
              <p>{dauer.langer ? "Die vielversprechendsten zuerst; das ganze Suchfeld dauert länger als eine Saison." : `Das ganze Suchfeld ist in etwa ${dauer.spieltage} Spieltagen durch.`}</p>
            </div>
          </div>}
          <div className="sau-vor" data-testid="sau-kosten">
            <span className="sau-gk">Kosten</span>
            <strong className="bc-t">{modell.punkte ? "keine" : modell.trupp.aktiv ? "im Trupp" : gratis ? "gratis" : `${modell.gebuehrJeSpieltag.toLocaleString("de-DE", { minimumFractionDigits: 2 })} C`} {gratis || modell.trupp.aktiv || modell.punkte ? null : <small>je Spieltag</small>}</strong>
            <p>{modell.punkte ? "Kein Preis je Auftrag. Dein Chefscout verteilt jeden Spieltag seine Scout-Punkte auf deine Aufträge." : modell.trupp.aktiv ? `Kein Preis je Auftrag. Dein Trupp hat ${modell.trupp.groesse} Scouts: bis ${modell.trupp.gratisBis} gratis${modell.trupp.gebuehrJeSpieltag > 0 ? `, darüber ${modell.trupp.gebuehrJeScout.toLocaleString("de-DE", { minimumFractionDigits: 2 })} C je Scout und Spieltag (jetzt ${modell.trupp.gebuehrJeSpieltag.toLocaleString("de-DE", { minimumFractionDigits: 2 })} C)` : ""}.` : gratis ? "Der erste laufende Auftrag ist immer gratis, auch ohne Scouting-Büro." : `Etwa ${modell.gebuehrJeSaison.toLocaleString("de-DE", { minimumFractionDigits: 1 })} C je Saison. Je höher das Büro, desto günstiger. Reicht die Kasse nicht, ruht der Auftrag an dem Spieltag.`}</p>
          </div>
          {ersetzt ? <div className="sau-hinw" data-testid="sau-ersetzt">Alle Plätze sind belegt. Der neue Auftrag <b>ersetzt „{auftragTitel(gameState, ersetzt)}“</b> {ersetzt.quelle === "chefscout" ? "vom Chefscout" : "der KI"}. Dessen Funde verschwinden, das Wissen bleibt.</div> : null}
          {aendereId ? <div className="sau-hinw">Beim Ändern fangen Sichtungen und Funde dieses Auftrags neu an. „Passt nicht“ bleibt gemerkt.</div> : null}
          {keinPlatz ? <div className="sau-hinw warn" data-testid="sau-kein-platz">Alle Plätze sind mit deinen eigenen Aufträgen belegt. Beende einen Auftrag oder baue das Scouting-Büro aus.</div> : null}
          {meldung ? <div className="sau-hinw warn">{meldung}</div> : null}
          <div className="sau-knoepfe zwei">
            <button type="button" className="scm-kn gold" disabled={keinPlatz} onClick={onStart} data-testid="sau-start">{aendereId ? "Änderung speichern" : "Auftrag starten"}</button>
            <button type="button" className="scm-kn" onClick={onAbbrechen} data-testid="sau-abbrechen">Abbrechen</button>
          </div>
        </div>
      </section>
    </>
  );
}
