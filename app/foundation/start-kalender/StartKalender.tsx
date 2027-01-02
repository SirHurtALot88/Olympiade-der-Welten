"use client";

/**
 * STARTSEITE MIT KALENDER (27.12., P8; Vorlage: das freigegebene Saison-Mockup, Ansichten 2 und 3). Nur Spiele mit
 * Saisonkalender; alle anderen behalten `HomeModern`. Zwei Sichten: „Start“ (Kalender, nächstes Spiel, was dich braucht) und
 * „Deine Woche“ (die drei Karten groß, daneben die Assistentin). Nichts hier rechnet Spielwerte, alles kommt von außen.
 */
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { AnsageListe, type AnsageAnzeige } from "@/app/foundation/start-kalender/Ansage";
import Herausforderung from "@/app/foundation/start-kalender/Herausforderung";
import GeldKacheln from "@/app/foundation/start-kalender/GeldKacheln";
import { DuellDisziplin, DuellKopf, groesseVon, Sicherheit, URTEIL_WORT, VorschauFuss } from "@/app/foundation/start-kalender/GegnerVorschau";
import { KalenderWochen } from "@/app/foundation/start-kalender/KalenderWochen";
import { Bild, punkteText } from "@/app/foundation/start-kalender/teile";
import { BalkenSchild, PaarListe } from "@/app/foundation/season-v2/saisonstand/PaarListe";
import { PaarTip } from "@/app/foundation/season-v2/saisonstand/SpielTip";
import { PlatzWechsel, RangKaestchen } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { TipInhalt, Tz } from "@/app/foundation/bestenliste/teile";
import { SaisonLauf } from "@/app/foundation/start-kalender/SaisonLauf";
import type { KartenAktion, KartenInhalt } from "@/app/foundation/start-kalender/karten-inhalt";
import type { AngestossenZeile } from "@/lib/foundation/start-kalender/angestossen";
import type { GegnerVorschau } from "@/lib/foundation/start-kalender/gegner-vorschau";
import type { HerausforderungKarte } from "@/lib/herausforderung/anzeige";
import type { StartKalenderModell } from "@/lib/foundation/start-kalender/modell";
import { zonenKlasse, ZONEN_WORT, type LigaZeile, type NaechsterSpieltag, type StartseiteDaten } from "@/lib/foundation/startseite-modern";
import type { StartseiteNeu, StartSpieler } from "@/lib/foundation/startseite-neu";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

import "@/app/foundation/bestenliste/bestenliste.css";
import "@/app/foundation/season-v2/saisonstand-neu.css";
import "./start-kalender.css";

export type StartSicht = "start" | "woche";

export type StartKalenderProps = {
  /** Die Zeile „Was ansteht“ ganz oben. */
  oben?: ReactNode;
  sicht: StartSicht;
  onSicht: (sicht: StartSicht) => void;
  modell: StartKalenderModell;
  eigenesTeam: { name: string; logoUrl: string | null; logoInitials: string };
  naechstes: NaechsterSpieltag | null;
  /** Gegnervorschau zum nächsten Spiel; `zuletzt` sind die Tagespunkte des Gegners, ältester zuerst. */
  vorschau: (GegnerVorschau & { zuletzt: number[]; eigeneForm: number[] }) | null;
  /** Der letzte gewertete Spieltag samt bestem eigenem Spieler; `null` vor dem ersten. */
  letztes: (NonNullable<StartseiteDaten["letzterSpieltag"]> & { spieler: StartseiteDaten["spielerDesTages"] }) | null;
  /** Kurzfassung für eine kommende Kalenderwoche (Wochennummer), `null` ohne Gegner. */
  kurzVorschau: (wochenNr: number) => GegnerVorschau | null;
  aufstellung: Record<string, StartSpieler[]>;
  /** Kasse und Sponsorziel wie auf der Finanz- und Sponsorseite; `null`, solange die Startdaten fehlen. */
  geld: Pick<StartseiteNeu, "kasse" | "sponsor" | "sponsorNachDraft"> | null;
  onKasse: () => void;
  onSponsor: () => void;
  ligaName: string;
  tabelle: LigaZeile[];
  /** Offene Minuskarten ab der Rückrunde (`dringend`: heute muss eine liegen); `null` sonst. */
  minusWarnung?: { satz: string; dringend: boolean } | null;
  karten: KartenInhalt[];
  /** Plätze, die diese Woche schon eine Karte hatten und jetzt leer sind. */
  erledigtePlaetze: number;
  angestossen: AngestossenZeile[];
  spielerBild: (playerId: string) => { src: string | null; kuerzel: string };
  assistentin: { bild: string | null; satz: string; ruhen: string[]; fragt?: boolean } | null;
  assistentinKarte: ReactNode;
  /** `null`: diese Woche gibt es keine Ansage (kein Spieltag, oder das Spiel kennt sie nicht). */
  ansage: AnsageAnzeige | null;
  /** Die Herausforderung, an der ein eigener Spieler beteiligt ist, `null` ohne. */
  herausforderung: { karte: HerausforderungKarte; onAntwort: (antwort: "staerken" | "bremsen" | null) => void } | null;
  /** Kalender läuft seit dieser Woche bis heute („Die Saison läuft“), `null` = keine Einblendung. */
  laufVon: number | null;
  onLaufEnde: () => void;
  meldung: string | null;
  gesperrt: boolean;
  onAktion: (aktion: KartenAktion, inhalt: KartenInhalt) => void;
  onAnsicht: (ansicht: AngestossenZeile["ansicht"] | "lineup" | "ausruestung" | "seasonV2") => void;
  onSpieler: (playerId: string) => void;
  /** Einsatzliste mit dieser Disziplin öffnen. */
  onAufstellen: (seite: "d1" | "d2") => void;
  onTeam: (teamId: string) => void;
};

const ENTWURF_BREITE = 116;
const ENTWURF_HOEHE = 62.5;

/** Die Seite füllt die Höhe der Shell, die Schrift wächst mit Breite und Höhe (wie die Startseite ohne Kalender). */
function useVolleFlaeche(ref: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const messe = () => {
      if (window.matchMedia("(max-width: 760px)").matches) {
        el.style.removeProperty("--sk-u");
        el.style.removeProperty("--sk-h");
        return;
      }
      const breite = el.parentElement?.clientWidth ?? window.innerWidth;
      const oben = el.getBoundingClientRect().top;
      const hoehe = Math.max(480, window.innerHeight - oben - 4);
      el.style.setProperty("--sk-u", `${Math.min(34, Math.max(10.5, Math.min(breite / ENTWURF_BREITE, hoehe / ENTWURF_HOEHE))).toFixed(2)}px`);
      el.style.setProperty("--sk-h", `${Math.floor(hoehe)}px`);
      const ueber = document.documentElement.scrollHeight - window.innerHeight;
      if (ueber > 0) el.style.setProperty("--sk-h", `${Math.max(480, Math.floor(hoehe - ueber))}px`);
    };
    messe();
    const beobachter = new ResizeObserver(messe);
    if (el.parentElement) beobachter.observe(el.parentElement);
    window.addEventListener("resize", messe);
    return () => {
      beobachter.disconnect();
      window.removeEventListener("resize", messe);
    };
  }, [ref]);
}

function Kalender({ modell, offeneKarten, kurzVorschau, tabelle }: { modell: StartKalenderModell; offeneKarten: number; kurzVorschau: StartKalenderProps["kurzVorschau"]; tabelle: LigaZeile[] }) {
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const zelle = modell.zellen.find((z) => z.nr === (gewaehlt ?? modell.aktuellNr)) ?? modell.zellen[0];
  // Nur auf Klick: eine kommende Woche zeigt die Gegnervorschau in Kurzform (die laufende steht schon groß darunter).
  const kurzNr = zelle?.stand === "kommt" && zelle.gegner ? zelle.nr : null;
  const kurz = useMemo(() => (kurzNr == null ? null : kurzVorschau(kurzNr)), [kurzNr, kurzVorschau]);
  const kurzRang = kurz ? tabelle.find((z) => z.teamId === kurz.gegnerTeamId)?.rang : null;
  return (
    <section className="skal-tafel skal-kalender" data-testid="start-kalender" aria-label="Dein Kalender">
      <header>
        <h2>Dein Kalender</h2>
        <small>Klick eine Woche an</small>
        <span className="skal-countdown">{modell.countdown}</span>
      </header>
      <KalenderWochen zellen={modell.zellen} wahlNr={zelle?.nr} offeneKarten={offeneKarten} onWahl={setGewaehlt} />
      {zelle ? (
        <div className="skal-auskunft" data-testid="start-wochenauskunft">
          <b>{zelle.titel}</b>
          {zelle.auskunft.map((text, i) =>
            // Die Disziplin-Namen stehen bei der Vorschau schon mit den Rängen dahinter.
            kurz && i === 1 ? null : <span key={text}>{text}</span>,
          )}
          {kurzRang != null ? <span>Zurzeit {kurzRang}. der Liga</span> : null}
          {kurz?.disziplinen.map((d) => (
            <span key={d.disciplineId} data-testid="kurzvorschau-diszi">
              {d.name}: du Rang {d.rangEigen ?? "offen"}, sie Rang {d.rangGegner ?? "offen"}{d.urteil && d.urteil !== "offen" ? <i className={`is-${d.urteil}`}> {URTEIL_WORT[d.urteil]}</i> : null}
            </span>
          ))}
          {kurz?.star ? (
            <span data-testid="kurzvorschau-star">
              Pass auf: <SpielerLink id={kurz.star.playerId}>{kurz.star.name}</SpielerLink> ({kurz.star.disziplinName})
            </span>
          ) : null}
          {zelle.nr === modell.aktuellNr && offeneKarten > 0 ? <span className="is-gold">{offeneKarten === 1 ? "Eine Karte wartet auf dich" : `${offeneKarten} Karten warten auf dich`}</span> : null}
        </div>
      ) : null}
    </section>
  );
}

const rangZeile = (rang: number | null | undefined, punkte: number | null | undefined, liga?: string) =>
  [rang != null ? `${rang}.${liga ? ` in ${liga}` : ""}` : null, punkte != null ? `${punkteText(punkte)} Punkte` : null].filter(Boolean).join(" · ");

function NaechstesSpiel({ props }: { props: StartKalenderProps }) {
  const { naechstes, eigenesTeam } = props;
  const gegner = naechstes?.gegner ?? null;
  const eigen = props.tabelle.find((z) => z.istEigen);
  const ruhen = props.assistentin?.ruhen ?? [];
  // Die Vorschau nur auf der Startsicht; in „Deine Woche“ ist die Spalte dafür zu schmal.
  const vorschau = props.sicht === "start" ? props.vorschau : null;
  const grafisch = Boolean(vorschau && naechstes && gegner);
  const groesse = naechstes ? groesseVon(naechstes, props.tabelle.length) : 0;
  return (
    <section className={`skal-tafel skal-spiel${grafisch ? " is-vorschau" : ""}`} data-testid="start-naechstes-spiel" aria-label="Nächstes Spiel">
      <header>
        <h2>Nächstes Spiel</h2>
        {naechstes ? <small>Spieltag {naechstes.nummer}{naechstes.heim == null ? "" : naechstes.heim ? " · Heim" : " · Auswärts"}</small> : null}
        {grafisch && vorschau ? <Sicherheit pct={vorschau.treffsicherheitPct} vermutung={vorschau.vermutung} /> : null}
      </header>
      {!naechstes ? (
        <p className="skal-still">Diese Saison steht kein Spiel mehr an.</p>
      ) : (
        <>
          {grafisch && vorschau && gegner ? (
            <DuellKopf
              eigen={{ ...eigenesTeam, rang: eigen?.rang ?? null, punkte: eigen?.punkte ?? null, form: vorschau.eigeneForm }}
              gegner={{ ...gegner, form: vorschau.zuletzt }}
              groesse={groesse}
              ligaName={props.ligaName}
              onGegner={() => props.onTeam(gegner.teamId)}
            />
          ) : (
            <div className="skal-duell">
              <div className="skal-seite">
                <Bild src={eigenesTeam.logoUrl} kuerzel={eigenesTeam.logoInitials} className="skal-wappen" />
                <b>{eigenesTeam.name}</b>
                <small>{rangZeile(eigen?.rang, eigen?.punkte)}</small>
              </div>
              <span>gegen</span>
              {gegner ? (
                <button type="button" className="skal-seite" onClick={() => props.onTeam(gegner.teamId)} aria-label={`Teamprofil ${gegner.name}`}>
                  <Bild src={gegner.logoUrl} kuerzel={gegner.logoInitials} className="skal-wappen" />
                  <b>{gegner.name}</b>
                  <small>{rangZeile(gegner.rang, gegner.punkte)}</small>
                </button>
              ) : (
                <div className="skal-seite">
                  <span className="skal-wappen skal-leer">?</span>
                </div>
              )}
            </div>
          )}
          <div className="skal-diszis">
            {naechstes.karten.map((karte, index) =>
              grafisch ? (
                <DuellDisziplin
                  key={karte.disciplineId}
                  karte={karte}
                  d={vorschau?.disziplinen.find((d) => d.disciplineId === karte.disciplineId)}
                  eigene={props.aufstellung[karte.disciplineId] ?? []}
                  groesse={groesse}
                  starId={vorschau?.star?.playerId ?? null}
                  spielerBild={props.spielerBild}
                  onSpieler={props.onSpieler}
                  onAufstellen={() => props.onAufstellen(index === 0 ? "d1" : "d2")}
                />
              ) : (
                <div key={karte.disciplineId} className="skal-diszi">
                  <p>
                    <b>
                      <DisziplinIkon disciplineId={karte.disciplineId} label={karte.name} size="1.5em" rand="0.4em" />
                      {karte.name}
                    </b>
                    <small>
                      {[karte.plaetze != null ? `${karte.plaetze} Plätze` : null, `${karte.siegPunkte} Punkte für den Sieg`].filter(Boolean).join(" · ")}
                    </small>
                  </p>
                  <div className="skal-reihe">
                    {(props.aufstellung[karte.disciplineId] ?? []).slice(0, 8).map((s) => (
                      <button type="button" key={s.playerId} title={s.name} onClick={() => props.onSpieler(s.playerId)}>
                        <Bild src={s.bild} kuerzel={s.name.slice(0, 1)} className="skal-kopf" />
                      </button>
                    ))}
                    {(props.aufstellung[karte.disciplineId] ?? []).length === 0 ? <span className="skal-still">noch keine Aufstellung</span> : null}
                  </div>
                </div>
              ),
            )}
          </div>
          {grafisch && vorschau ? (
            <VorschauFuss v={vorschau} ansage={props.ansage?.gegner ?? null} ruhen={ruhen} />
          ) : (
            <>
              {ruhen.length > 0 ? <p className="skal-still">Deine Assistentin schont: {ruhen.slice(0, 3).join(", ")}{ruhen.length > 3 ? ` und ${ruhen.length - 3} weitere` : ""}.</p> : null}
              {props.ansage?.gegner && props.sicht === "start" ? <p className="skal-gegneransage">{props.ansage.gegner}</p> : null}
            </>
          )}
          <div className="skal-knoepfe">
            {props.ansage && props.sicht === "start" ? (
              <button type="button" className="skal-knopf is-gold" data-testid="start-ansage-machen" onClick={() => props.onSicht("woche")}>
                {ansageKnopfText(props.ansage)}
              </button>
            ) : null}
            <button type="button" className="skal-knopf" onClick={() => props.onAnsicht("lineup")}>
              Einsatzliste ansehen
            </button>
          </div>
        </>
      )}
      {props.minusWarnung ? (
        <p className={props.minusWarnung.dringend ? "skal-minus is-dringend" : "skal-still skal-minus"} data-testid="start-minuskarten">
          Minuskarten: {props.minusWarnung.satz}
        </p>
      ) : null}
    </section>
  );
}

function ansageKnopfText(a: AnsageAnzeige): string {
  if (a.gewaehlt === "nichts") return "Heute ohne Ansage";
  return a.gewaehlt ? "Deine Ansage steht" : a.offen ? "Ansage machen" : "Ansage ansehen";
}

/** Linke Spalte von „Deine Woche“: die Ansage, darunter geht es zur Einsatzliste. */
function DeineAnsage({ props, a }: { props: StartKalenderProps; a: AnsageAnzeige }) {
  const n = props.naechstes;
  return (
    <section className="skal-tafel skal-ansagetafel" data-testid="deine-ansage" aria-label="Deine Ansage">
      <header>
        <h2>Deine Ansage</h2>
        <small>eine je Spieltag, wenn du willst</small>
      </header>
      <AnsageListe a={a} />
      <button type="button" className="skal-knopf skal-zurliste" onClick={() => props.onAnsicht("lineup")}>
        Einsatzliste ansehen{n?.gegner ? ` · gegen ${n.gegner.name}` : ""}
      </button>
    </section>
  );
}

/** Das Bild einer Karte: ein Motiv, oder zwei Spieler einander gegenüber mit Namen darunter. */
function KartenBildfeld({ k }: { k: KartenInhalt }) {
  if (k.paar) {
    return (
      <span className="skal-bildfeld is-paar">
        {k.paar.map((p) => (
          <span key={p.name}>
            <Bild src={p.bild.src} kuerzel={p.bild.kuerzel} className="skal-kartenbild is-spieler" />
            <em>{p.name}</em>
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="skal-bildfeld">
      <KartenBildLink bild={k.bild} />
    </span>
  );
}

/** Alle Paarungen des Spieltags, kompakt, das eigene Spiel oben (dieselbe Liste wie im Saisonstand). */
function Paarungen({ props }: { props: StartKalenderProps }) {
  const n = props.naechstes;
  const liga = n?.liga;
  if (!n || !liga || liga.paarungen.length === 0) return null;
  const nachId = new Map(liga.teams.map((t) => [t.id, t] as const));
  const disziplinen = n.karten.map((k) => ({ id: k.disciplineId, name: k.name, kurz: k.name, punkte: k.siegPunkte }));
  return (
    <section className="skal-tafel skal-paartafel" data-testid="start-paarungen" aria-label="Paarungen des Spieltags">
      <header>
        <h2>Spieltag {n.nummer}</h2>
        <BalkenSchild disziplinen={disziplinen} />
      </header>
      <div className="skal-paare">
        <PaarListe
          paarungen={liga.paarungen}
          nachId={nachId}
          groesse={liga.teams.length}
          disziplinen={disziplinen}
          wahlId={props.tabelle.find((z) => z.istEigen)?.teamId ?? null}
          tip={(a, b) => <PaarTip nr={n.nummer} a={a} b={b} disziplinen={disziplinen} />}
          waehle={props.onTeam}
        />
      </div>
    </section>
  );
}

function Braucht({ props }: { props: StartKalenderProps }) {
  return (
    <section className={`skal-tafel skal-braucht${props.karten.length === 0 ? " is-leer" : ""}`} data-testid="start-braucht-dich" aria-label="Das braucht dich">
      <header>
        <h2>Das braucht dich</h2>
        <small>höchstens drei Karten je Spieltag</small>
      </header>
      {props.karten.length === 0 ? (
        <p className="skal-still skal-mitte">{props.erledigtePlaetze > 0 ? "Hier ist alles erledigt. Der Rest steht oben und im Postfach." : "Diese Woche braucht dich nichts."}</p>
      ) : (
        <div className="skal-kurzkarten">
          {props.karten.map((k) => (
            <button type="button" key={k.karte.schluessel} className={`skal-kurz${k.rot ? " is-rot" : ""}`} data-testid={`start-karte-${k.karte.bereich}`} onClick={() => props.onSicht("woche")}>
              <KartenBildfeld k={k} />
              <span className="skal-text">
                <small>{k.kategorie}</small>
                <b>{k.titel}</b>
              </span>
            </button>
          ))}
          {props.karten.length < 3 ? <p className="skal-still skal-mitte">Mehr braucht dich diese Woche nicht.</p> : null}
        </div>
      )}
    </section>
  );
}

const AUSGANG = { plus: ["✓", "Sieg"], acht: ["=", "Remis"], null: ["✕", "Niederlage"], minus: ["✕", "Niederlage"] } as const;

/** Der letzte Spieltag als Bild: beide Wappen, Punkte, je Disziplin ein Zeichen, der beste eigene Spieler. */
function LetztesSpiel({ props, l }: { props: StartKalenderProps; l: NonNullable<StartKalenderProps["letztes"]> }) {
  const gegner = props.tabelle.find((z) => z.teamId === l.gegnerId) ?? null;
  const oeffne = () => props.onAnsicht("seasonV2");
  return (
    <section className="skal-tafel skal-letztes" data-testid="start-letztes-spiel" aria-label="Letztes Spiel">
      <header>
        <h2>Letztes Spiel</h2>
        <small>Spieltag {l.nummer}</small>
        <button type="button" className="skal-mehr" onClick={oeffne}>
          Ergebnis ›
        </button>
      </header>
      <div className="skal-lreihe">
      <button type="button" className="skal-lbild" onClick={oeffne} aria-label={`Ergebnis von Spieltag ${l.nummer} öffnen`}>
        <Bild src={props.eigenesTeam.logoUrl} kuerzel={props.eigenesTeam.logoInitials} className="skal-lwappen" />
        <Tz inhalt={<TipInhalt titel={`Spieltag ${l.nummer}`} zeilen={[{ l: "Deine Punkte", w: `${punkteText(l.punkte)} von ${punkteText(l.moeglich)}` }, ...(gegner ? [{ l: "Gegen", w: gegner.name }] : []), ...(l.gegnerPunkte != null ? [{ l: "Ihre Punkte", w: punkteText(l.gegnerPunkte) }] : [])]} />}>
          <b>{l.gegnerPunkte != null ? `${punkteText(l.punkte)}:${punkteText(l.gegnerPunkte)}` : `${punkteText(l.punkte)} P`}</b>
        </Tz>
        {gegner ? <Bild src={gegner.logoUrl} kuerzel={gegner.logoInitials} className="skal-lwappen" /> : null}
      </button>
        {l.meldungen.map((m) => {
          const [zeichen, wort] = AUSGANG[m.ton];
          return (
            <Tz key={m.id} inhalt={<TipInhalt titel={m.disziplin} zeilen={[{ l: m.text, w: m.ergebnis ?? "" }]} />}>
              <span className={`skal-ldiszi is-${m.ton}`} aria-label={`${m.disziplin}: ${m.ergebnis ? `${wort} ${m.ergebnis}` : m.text}`}>
                <DisziplinIkon disciplineId={m.disciplineId} label={m.disziplin} size="1.4em" rand="0.35em" />
                <i aria-hidden="true">{zeichen}</i>
              </span>
            </Tz>
          );
        })}
        {l.spieler ? (
          <button type="button" className="skal-lstar" data-testid="start-letztes-spieler" title={l.spieler.text} onClick={() => props.onSpieler(l.spieler!.playerId)}>
            <Bild {...props.spielerBild(l.spieler.playerId)} className="skal-kopf" />
            <span>★ {l.spieler.name}</span>
          </button>
        ) : null}
      </div>
    </section>
  );
}

const ZEICHEN: Partial<Record<AngestossenZeile["ansicht"], string>> = { scoutingCenterV2: "⌕", trainingCompact: "▲", inboxV2: "✎" };

function Rechts({ props }: { props: StartKalenderProps }) {
  const { tabelle, assistentin } = props;
  // Sieben Zeilen um das eigene Team (Chris, 02.01.); „ganze Tabelle“ öffnet den Saisonstand.
  const eigene = tabelle.findIndex((z) => z.istEigen);
  const ab = Math.max(0, Math.min(eigene - 3, tabelle.length - 7));
  const zeilen = tabelle.slice(ab, ab + 7);
  return (
    <div className="skal-rechts">
      {assistentin ? (
        <button type="button" className="skal-tafel skal-assi" data-testid="start-assistentin" onClick={() => props.onSicht("woche")}>
          <Bild src={assistentin.bild} kuerzel="A" className="skal-assibild" />
          <span>
            <b>Deine Assistentin</b>
            <small>„{assistentin.satz}“</small>
            <em>{assistentin.fragt ? "Antworten ›" : "Grenzen einstellen ›"}</em>
          </span>
        </button>
      ) : null}
      <section className="skal-tafel skal-laeuft" data-testid="start-angestossen" aria-label="Was du angestoßen hast">
        <header>
          <h2>Was du angestoßen hast</h2>
        </header>
        {props.angestossen.length === 0 ? (
          <p className="skal-still">Gerade läuft nichts.</p>
        ) : (
          <ul>
            {props.angestossen.slice(0, 5).map((zeile) => (
              <li key={zeile.id}>
                <button type="button" onClick={() => props.onAnsicht(zeile.ansicht)}>
                  {zeile.playerId ? <SpielerLink id={zeile.playerId} als="span" className="skal-bildlink"><Bild {...props.spielerBild(zeile.playerId)} className="skal-kopf" /></SpielerLink> : <span className="skal-kopf skal-leer" aria-hidden="true">{ZEICHEN[zeile.ansicht] ?? "·"}</span>}
                  <span>{zeile.text}</span>
                  <em>{zeile.wann}</em>
                </button>
              </li>
            ))}
            {props.angestossen.length > 5 ? <li className="skal-still">und {props.angestossen.length - 5} weitere</li> : null}
          </ul>
        )}
      </section>
      <section className="skal-tafel skal-tabelle" data-testid="start-tabelle" aria-label="Tabelle">
        <header>
          <h2>Tabelle</h2>
          <small>{props.ligaName}</small>
          <button type="button" className="skal-mehr" onClick={() => props.onAnsicht("seasonV2")}>
            ganze Tabelle ›
          </button>
        </header>
        <ul>
          {zeilen.map((z) => {
            const zone = zonenKlasse(z.zone, z.rang, tabelle.length);
            return (
              <li key={z.teamId}>
                <button type="button" className={`${z.istEigen ? "is-ich" : ""}${zone ? ` ssn-z-${zone}` : ""}`} title={zone ? ZONEN_WORT[zone] : undefined} onClick={() => props.onTeam(z.teamId)}>
                  <RangKaestchen rang={z.rang} groesse={tabelle.length} />
                  <PlatzWechsel wechsel={z.bewegung} vorPlatz={z.rang != null && z.bewegung != null ? z.rang + z.bewegung : null} platz={z.rang ?? 0} name={z.name} />
                  <Bild src={z.logoUrl} kuerzel={z.logoInitials} className="skal-zlogo" />
                  <span>{z.name}</span>
                  <b>{punkteText(z.punkte)}</b>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      {props.letztes ? <LetztesSpiel props={props} l={props.letztes} /> : null}
    </div>
  );
}

/** Kartenbild; Spieler- und Team-Bilder führen zum Profil bzw. zur Teamseite (auch innerhalb der klickbaren Kurzkarte). */
function KartenBildLink({ bild }: { bild: KartenInhalt["bild"] }) {
  const el = <Bild src={bild.src} kuerzel={bild.kuerzel} className={`skal-kartenbild is-${bild.art}`} />;
  if (bild.art === "spieler") return <SpielerLink id={bild.id} als="span" className="skal-bildlink">{el}</SpielerLink>;
  if (bild.art === "team") return <TeamLink id={bild.id} als="span" className="skal-bildlink">{el}</TeamLink>;
  return el;
}

function GrossKarte({ inhalt, props }: { inhalt: KartenInhalt; props: StartKalenderProps }) {
  return (
    <article className={`skal-gross${inhalt.rot ? " is-rot" : ""}`} data-testid={`woche-karte-${inhalt.karte.bereich}`}>
      <KartenBildfeld k={inhalt} />
      <div className="skal-text">
        <small>{inhalt.kategorie}</small>
        <h3>{inhalt.titel}</h3>
        <p>{inhalt.satz}</p>
        {inhalt.warnung ? <em data-bc-tip={inhalt.warnungLang ?? undefined}>{inhalt.warnung}</em> : null}
      {inhalt.karte.verfaelltJetzt ? <em>Die Frist läuft mit diesem Spieltag ab.</em> : null}
        <div className="skal-antworten">
          {inhalt.aktionen.map((aktion) => (
            <button
              type="button"
              key={aktion.id}
              className={aktion.art === "antwort" && aktion.antwort.endsWith("gegenfordern") ? "skal-knopf is-gold" : "skal-knopf"}
              title={aktion.hinweis}
              disabled={aktion.gesperrt || (props.gesperrt && aktion.art !== "postfach" && aktion.art !== "truhe")}
              data-testid={`karte-aktion-${aktion.id}`}
              onClick={() => props.onAktion(aktion, inhalt)}
            >
              {aktion.label}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

export default function StartKalender(props: StartKalenderProps) {
  const wurzel = useRef<HTMLDivElement>(null);
  useVolleFlaeche(wurzel);
  return (
    <div className={`skal is-${props.sicht}`} ref={wurzel} data-testid="start-kalender-seite">
      {props.sicht === "start" ? (
        <>
          {props.oben}
          <Kalender modell={props.modell} offeneKarten={props.karten.length} kurzVorschau={props.kurzVorschau} tabelle={props.tabelle} />
          <div className={`skal-raster${props.vorschau ? " is-vorschau" : ""}`}>
            <NaechstesSpiel props={props} />
            <div className={`skal-mitte-spalte${props.herausforderung ? " is-herausforderung" : ""}`}>
              {props.herausforderung ? (
                <Herausforderung
                  k={props.herausforderung.karte}
                  spieltag={props.naechstes?.nummer ?? null}
                  bild={props.spielerBild}
                  gesperrt={props.gesperrt}
                  onAntwort={props.herausforderung.onAntwort}
                  onSpieler={props.onSpieler}
                />
              ) : null}
              <Braucht props={props} />
              <Paarungen props={props} />
              {props.geld ? <GeldKacheln {...props.geld} onKasse={props.onKasse} onSponsor={props.onSponsor} /> : null}
            </div>
            <Rechts props={props} />
          </div>
        </>
      ) : (
        <div className="skal-raster is-woche">
          {props.ansage ? <DeineAnsage props={props} a={props.ansage} /> : <NaechstesSpiel props={props} />}
          <section className="skal-tafel skal-deine" data-testid="deine-woche" aria-label="Deine Woche">
            <header>
              <h2>Das braucht dich</h2>
              <button type="button" className="skal-mehr" onClick={() => props.onSicht("start")}>
                ‹ zum Kalender
              </button>
            </header>
            {props.karten.length === 0 ? (
              <p className="skal-still skal-mitte">{props.erledigtePlaetze > 0 ? "Hier ist alles erledigt. Der Rest steht oben und im Postfach." : "Diese Woche braucht dich nichts."}</p>
            ) : (
              <div className="skal-grosskarten">
                {props.karten.map((inhalt) => (
                  <GrossKarte key={inhalt.karte.schluessel} inhalt={inhalt} props={props} />
                ))}
              </div>
            )}
            {props.meldung ? (
              <p className="skal-meldung" role="status">
                {props.meldung}
              </p>
            ) : null}
          </section>
          <div className="skal-rechts">{props.assistentinKarte}</div>
        </div>
      )}
      {props.laufVon != null ? <SaisonLauf modell={props.modell} von={props.laufVon} onEnde={props.onLaufEnde} /> : null}
    </div>
  );
}
