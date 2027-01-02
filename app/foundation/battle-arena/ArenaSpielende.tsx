"use client";

/* eslint-disable @next/next/no-img-element -- lokale Wappen, Portraits und Icons, wie in den Blaettern des HUD */

import { formatPunkte } from "@/lib/standings/punkte-format";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import "./arena-spielende.css";
import ArenaWarum, { type WarumBrett } from "./ArenaWarum";
import { kennzahlSpalten, sortWertAusText, useMotorDetails, useMotorTabelle, vergleiche } from "./ArenaOverlayBlaetter";

import { getClassColorToken, getClassIconSrc } from "@/app/foundation/classVisuals";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { de1, duellStandText, spanneText, vorzeichen1, type HudMotorDuell } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import type { ArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import { baueGruende, gegnerVergleichFuer, type GrundRoh } from "@/lib/foundation/battle-arena/arena-spielende-gruende";
import { baueWarum, warumPlus, type WarumErgebnis, type WarumSeite } from "@/lib/foundation/battle-arena/arena-warum";
import type { LiveSpieltag, LiveZeile } from "@/lib/foundation/battle-arena/arena-overlay-live";
import {
  filtereVerlauf,
  parseProtokollZeile,
  spielendeUrteil,
  spielerDesSpiels,
  teamHilfeText,
  teamplayerDesSpiels,
  type TeamHilfeWerte,
  weiterAnsicht,
  zeitDerSzene,
  type VerlaufEintrag,
  type VerlaufFilter,
  type WeiterEingabe,
} from "@/lib/foundation/battle-arena/arena-spielende";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";
import { SpielerLink } from "@/components/foundation/broadcast";

/**
 * SPIELENDE DER ARENA (13.12., Mockup public/mockups/arena-spielende-modern-07-12.html, Erklaerung docs/design/arena-spielende-modern-07-12.md).
 * Glas-Tafeln ueber der stehenden Arena (keine eigene Seite), sobald das Spiel zu Ende ist: Ergebnisband, Urteil aus Sicht des gesteuerten
 * Teams, Spielerleistung, Spielverlauf (Szene des Spiels nur als Text), „Fuer den Spieltag“ mit Live-Tabelle. Taste E blendet die Tafeln
 * aus; dann steht die Arena mit Stand und Impact-Leiste des HUD.
 *
 * Reine Anzeige: alles kommt aus dem, was ArenaHudErlebnis ohnehin liest (Motor-Lesesonden, Live-Spieltag, Live-Tabelle, gebuchte PP) --
 * keine zweite Rechenstelle, keine neuen Felder am Motor. Der Hauptknopf „Weiter“ steht in der Kopfleiste der Buehne (`SpielendeWeiterKnopf`).
 */

export type SpielendeSpieler = {
  key: string;
  n: string;
  seite: 0 | 1;
  playerId: string | null;
  portrait: string | null;
  klasse: string | null;
  impact: number;
  erwartung: number;
  erwartungSpanne: [number, number] | null;
  /** Kurzer Satz, wie die Erwartung entsteht: „Eignung 61 = Rang 47 von 128 → üblich 1,9 PP“. */
  erwartungHinweis?: string;
  delta: number;
  nebel: { von: number; bis: number; mitte: number; exakt: boolean } | null;
  gebucht: boolean;
  /** Teamhilfe (Climbing: hochgezogen/angeschoben); fehlt, wenn die Disziplin keine Hilfsaktionen kennt oder nichts passiert ist. */
  team?: TeamHilfeWerte | null;
  /** Gruende fuer das Ergebnis (Verletzung, Kapitaen, Form, Rolle); fehlt ohne gebuchtes Spiel. */
  gruende?: GrundRoh | null;
};

export type SpielendePodTeam = { seite: number; name: string; platz: number | null; anzeige: string; farbe?: string; liga?: number | null };

/** Mehr Marken passen nicht in die Zeile; der Rest steht gesammelt beim „+n“. */
const GRUENDE_SICHTBAR = 2;

const KLASSE_HEX: Record<string, string> = { red: "#ff8b86", green: "#a8e7aa", blue: "#a9ccff", yellow: "#ffd987" };

function Ico({ n }: { n: "stern" | "tab" | "auge" | "vor" | "team" }) {
  const pfad = {
    stern: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z" />,
    tab: <path d="M4 5h16v14H4zM4 10h16M10 5v14" />,
    auge: (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    vor: <path d="M5 12h14M13 6l6 6-6 6" />,
    team: <path d="M8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11a2.5 2.5 0 100-5M17 14c2.8.3 5 2.6 5 6" />,
  }[n];
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      {pfad}
    </svg>
  );
}

function Wappen({ teamId }: { teamId: string }) {
  const url = getStaticTeamLogoUrl(teamId);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" /> : <span className="wapleer" />;
}

function Portrait({ src, name }: { src: string | null; name: string }) {
  const [kaputt, setKaputt] = useState<string | null>(null);
  if (!src || kaputt === src) {
    return <span className="po ini">{name.split(/\s+/).slice(0, 2).map((w) => w[0] ?? "").join("").toUpperCase()}</span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="po" src={src} alt="" loading="lazy" onError={() => setKaputt(src)} />;
}

// ============================================================ Hauptknopf in der Kopfleiste ============================================================

/** Der EINE Hauptknopf (Leertaste) nach dem Spielende: Weiter zu Disziplin 2, Spieltagswertung oder (Mehrspieler) Bereit. */
export function SpielendeWeiterKnopf({ weiter, onZurSeite, unten = false }: { weiter: (WeiterEingabe & { onWeiter: () => void }) | null; onZurSeite: () => void; unten?: boolean }) {
  // `unten`: der zweite Ort auf der Seite unter der Arena (Mehrspieler); eigene Test-Kennungen, ohne den Leertasten-Hinweis.
  const kennung = unten ? "oly-arena-seite" : "oly-arena-buehne";
  const a = weiterAnsicht(weiter);
  // Solange dieser Knopf steht, sagt er selbst, dass gewertet wird; der Toast der Shell wuerde in der Vollflaeche die Kopfleiste
  // verdecken (arena-hud-erlebnis.css).
  useEffect(() => {
    const wurzel = document.documentElement;
    wurzel.dataset.olyArenaEndknopf = "1";
    return () => {
      delete wurzel.dataset.olyArenaEndknopf;
    };
  }, []);
  // „Nochmal buchen“ hoert selbst auf die Leertaste: ohne Spiel im Bild gibt es keinen Arena-Handler, der sie weiterreicht.
  const nochmalPerTaste = a.aktion === "nochmal" && !a.gesperrt && !unten ? weiter?.onWeiter ?? null : null;
  useEffect(() => {
    if (!nochmalPerTaste) return;
    const taste = (ev: KeyboardEvent) => {
      if (ev.code !== "Space" || ev.repeat || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if ((ev.target as HTMLElement | null)?.closest("input,textarea,select,[contenteditable='true']")) return;
      ev.preventDefault();
      nochmalPerTaste();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [nochmalPerTaste]);
  const klick = () => {
    if (a.gesperrt) return;
    if (a.aktion === "bereit") weiter?.onBereit?.();
    else if (a.aktion === "weiter" || a.aktion === "nochmal") weiter?.onWeiter();
    else onZurSeite();
  };
  return (
    <span className="oly-spielende-weiter" data-testid="oly-arena-spielende-weiter-gruppe" data-aktion={a.aktion}>
      {a.marken.length ? (
        <span className="sw-marken" data-testid="oly-arena-spielende-bereit-marken" title="Mitspieler im Raum: weiter geht es, wenn alle bereit sind">
          {a.marken.map((m) => (
            <span key={m.id} className={`sw-marke ${m.bereit ? "bereit" : ""}`}>
              {m.bereit ? <i>✓</i> : null}
              {m.name}
            </span>
          ))}
        </span>
      ) : null}
      {a.satz ? <span className="sw-satz" data-testid="oly-arena-spielende-satz">{a.satz}</span> : null}
      {a.ohneText ? (
        <button type="button" className="sw-ohne" data-testid={`${kennung}-ohne-warten`} onClick={() => weiter?.onOhneWarten?.()}>
          {a.ohneText}
        </button>
      ) : null}
      <button
        type="button"
        className={`sw-haupt ${a.aktion === "bereit" && a.bereitSelbst ? "bereit" : ""}`}
        data-testid={`${kennung}-weiter`}
        data-aktion={a.aktion}
        disabled={a.gesperrt}
        onClick={klick}
        title={weiter?.wartet ? "Die Wertung wird gerade gebucht" : a.gesperrt ? "Der Host steuert die gemeinsame Anzeige" : a.text}
      >
        <span>
          <b>{a.text}</b>
          {a.unter ? <small>{a.unter}</small> : null}
        </span>
        {unten ? null : <kbd>Leertaste</kbd>}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
    </span>
  );
}

// ============================================================ Ansicht ============================================================

export type ArenaSpielendeProps = {
  /** Playoff: eigene Worte in der rechten Spalte statt „Testspiel“. */
  eigenerAnlass?: { klein: string; titel: string; text: string } | null;
  tafeln: boolean;
  onTafeln: (an: boolean) => void;
  ownTeamId: string | null;
  heimTeamId: string;
  gastTeamId: string;
  teamsById: Map<string, GameState["teams"][number]>;
  playersById: Map<string, Player>;
  istKi: (teamId: string) => boolean;
  istPod: boolean;
  podTeams: SpielendePodTeam[] | null;
  /** Seitenstand [heim, gast] im Mass der Buchung; `null` ohne. */
  zahlen: [number, number] | null;
  /** Die grossen Zahlen als Text (auch Zeitmass). */
  zahlText: [string, string];
  discName: string;
  disc: string;
  formatText: string | null;
  massMarke: { zeichen: string; marke: string };
  dauer: string | null;
  spieler: SpielendeSpieler[];
  duelle: HudMotorDuell[] | null;
  liveSpieltag: LiveSpieltag | null;
  liveTabelle: LiveZeile[];
  kontext: ArenaHudKontext | null;
  wurzel: HTMLElement;
  /** Vierergruppe bzw. Spiel ohne Spielerkarten: das bestehende Leistungsblatt des HUD als Inhalt. */
  leistungSlot: ReactNode;
  /** Zeitfahren: Endstand-Tabelle mit der Kette (Zeit, Platz, Punkte, Team-Score, Ergebnis, Liga) als erster Reiter der Spielerleistung. */
  zfEndstand?: ReactNode;
  /** Wiederholung auf dem heutigen Spielstand: ohne gebuchte Punkte. */
  gebuchtZeigen: boolean;
};

type LeistungSort = { spalte: string; richtung: 1 | -1 };

export default function ArenaSpielende(p: ArenaSpielendeProps) {
  const { istPod, kontext } = p;
  const ligaName = kontext?.ligaName ?? null;
  const teamName = (id: string) => p.teamsById.get(id)?.name ?? id;

  // ---- Gruppe: Plaetze und Punkte
  const eigeneGruppe = p.liveSpieltag?.gruppen?.find((g) => g.eigenes) ?? null;
  const podZeilen = useMemo(() => {
    if (!istPod || !p.podTeams) return [];
    return [...p.podTeams]
      .map((t, i) => {
        const teamId = [...p.teamsById.values()].find((x) => x.name === t.name)?.teamId ?? null;
        const punkte = eigeneGruppe?.reihe.find((r) => r.teamId === teamId)?.punkte ?? t.liga ?? null;
        return { ...t, i, teamId, punkte };
      })
      .sort((a, b) => (a.platz ?? 99) - (b.platz ?? 99) || a.i - b.i);
  }, [istPod, p.podTeams, p.teamsById, eigeneGruppe]);

  // ---- Punkte des gesteuerten Teams in dieser Disziplin (gebucht), nie aus einem festen Team
  const punkteEigen = (() => {
    if (!p.ownTeamId || !p.gebuchtZeigen) return null;
    if (istPod) return podZeilen.find((z) => z.teamId === p.ownTeamId)?.punkte ?? null;
    const d = p.liveSpieltag?.duelle.find((x) => x.eigenes && x.punkte);
    if (!d?.punkte) return null;
    return p.ownTeamId === d.heimTeamId ? d.punkte[0] : p.ownTeamId === d.gastTeamId ? d.punkte[1] : null;
  })();
  const urteil = spielendeUrteil({
    ownTeamId: p.ownTeamId,
    heimTeamId: p.heimTeamId,
    gastTeamId: p.gastTeamId,
    zahlen: p.zahlen,
    gruppe: istPod ? podZeilen.filter((z) => z.teamId).map((z) => ({ teamId: z.teamId!, platz: z.platz })) : null,
    punkteEigen,
  });
  const stern = spielerDesSpiels(p.spieler);
  const teamplayer = teamplayerDesSpiels(p.spieler);
  const details = useMotorDetails();

  const marken = (teamId: string | null, sieger: boolean) => (
    <>
      {teamId && teamId === p.ownTeamId ? <span className="marke du">Dein Team</span> : null}
      {sieger ? <span className="marke sieg">Sieger</span> : null}
      {teamId && p.istKi(teamId) ? <span className="marke ki">KI</span> : null}
      {ligaName ? <span className="marke liga">{ligaName}</span> : null}
      {teamId && p.gebuchtZeigen && kontext?.warum?.[teamId]?.karten.length ? (
        <>
          <span className="fkl">Formkarte</span>
          {kontext.warum[teamId]!.karten.map((c, i) => (
            <span key={i} className="marke fk2" style={{ ["--kc" as string]: KLASSE_HEX[c.farbe] ?? "#c9d2e0" } as CSSProperties} title={`${c.spieler}`} data-testid="arena-spielende-formkarte">
              {warumPlus(c.wert, 0)}
            </span>
          ))}
        </>
      ) : null}
    </>
  );
  const icon = getDisciplineIconSrc(p.disc, p.discName);

  const mitte = (
    <div className="mi">
      <span className="dn">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {icon ? <img src={icon} alt="" /> : null}
        Endstand{p.dauer ? (p.disc === "fechten" ? ` · Kampfzeit ${p.dauer}` : ` · ${p.dauer} gespielt`) : ""}
      </span>
      <b>{p.discName}</b>
      {p.formatText ? <small>{p.formatText}</small> : null}
      <span className="mut">
        <span className="mk">
          {p.massMarke.zeichen} {p.massMarke.marke}
        </span>
        {details && details.mutatoren.length ? (
          <>
            Mutator
            {details.mutatoren.map((m) => (
              <em key={m.name}>{traitAnzeige(m.name)}</em>
            ))}
          </>
        ) : null}
      </span>
    </div>
  );

  // ---- Ergebnisband
  let bandOben: ReactNode;
  if (istPod) {
    // GROSSE STAFFEL (Generalprobe 23.12.): 20 Kacheln liefen übereinander und oben aus dem Bild. Im Kopf stehen Platz 1 bis 3
    // und das eigene Team (sonst Platz 4); das ganze Feld steht im Blatt und in der Tabelle darunter.
    const eigeneZeile = podZeilen.find((t) => t.teamId && t.teamId === p.ownTeamId);
    const kopfZeilen =
      podZeilen.length <= 4 ? podZeilen : eigeneZeile && !podZeilen.slice(0, 4).includes(eigeneZeile) ? [...podZeilen.slice(0, 3), eigeneZeile] : podZeilen.slice(0, 4);
    bandOben = (
      <div className="rng">
        {kopfZeilen.map((t) => {
          const farbe = t.farbe ? ({ "--tf": t.farbe } as CSSProperties) : undefined;
          return (
            <div key={t.seite} className={`rf ${t.farbe ? "" : ["heim", "gast", "drei", "vier"][t.seite] ?? "heim"} ${t.teamId && t.teamId === p.ownTeamId ? "ich2" : ""}`} style={farbe} data-testid="arena-spielende-rangfeld">
              <span className="pl">{t.platz != null ? `${t.platz}.` : "–"}</span>
              {t.teamId ? <Wappen teamId={t.teamId} /> : <span className="wapleer" />}
              <div>
                <h2>{t.name}</h2>
                <p>{marken(t.teamId, t.platz === 1)}</p>
              </div>
              <div className="z">
                <b>{t.anzeige || "–"}</b>
                <small>{t.punkte != null ? `${t.punkte > 0 ? "+" : ""}${t.punkte.toLocaleString("de-DE")} Pkt` : ""}</small>
              </div>
            </div>
          );
        })}
        {mitte}
      </div>
    );
  } else {
    const [zh, zg] = p.zahlen ?? [0, 0];
    const siegerSeite = p.zahlen && zh !== zg ? (zh > zg ? 0 : 1) : null;
    const seiteBlock = (seite: 0 | 1) => {
      const teamId = seite === 0 ? p.heimTeamId : p.gastTeamId;
      const re = seite === 1;
      return (
        <div className={`tm ${re ? "re" : ""} ${seite === 0 ? "heim" : "gast"} ${teamId === p.ownTeamId ? "ich2" : ""}`} data-testid="arena-spielende-team">
          <Wappen teamId={teamId} />
          <div>
            <h2>{teamName(teamId)}</h2>
            <p>{marken(teamId, siegerSeite === seite)}</p>
          </div>
        </div>
      );
    };
    bandOben = (
      <div className="sbz">
        {seiteBlock(0)}
        <div className={`pt heim ${siegerSeite === 0 ? "vorn" : ""}`}>{p.zahlText[0]}</div>
        {mitte}
        <div className={`pt gast ${siegerSeite === 1 ? "vorn" : ""}`}>{p.zahlText[1]}</div>
        {seiteBlock(1)}
      </div>
    );
  }

  const streifen = !istPod && p.duelle && p.duelle.length ? p.duelle : null;

  const band = (
    <section className="band glas" data-testid="arena-spielende-band">
      {bandOben}
      <div className="unten">
        <div className={`urt ${urteil.klasse}`} data-testid="arena-spielende-urteil" data-urteil={urteil.art}>
          <h3>{urteil.wort}</h3>
          {urteil.punkteText ? (
            <div className="pk2">
              <b>{urteil.punkteText}</b>
              <small>für {p.ownTeamId ? teamName(p.ownTeamId) : "dein Team"}{p.kontext?.bereitsGewertet ? " gebucht" : ", noch nicht gebucht"}</small>
            </div>
          ) : null}
        </div>
        <div className="ser">
          {streifen ? (
            <>
              <small>Duelle</small>
              {streifen.map((d, i) => {
                const heimGewinnt = d.status === "fertig" && d.punkte != null && d.punkte > 0.5;
                const gastGewinnt = d.status === "fertig" && d.punkte != null && d.punkte < 0.5;
                const f = heimGewinnt ? "heim" : gastGewinnt ? "gast" : "";
                return (
                  <div key={d.brett} className={`${f} ${f ? "voll" : ""}`} title={`${d.a.join(" & ")} gegen ${d.b.join(" & ")}`}>
                    <small>{d.label ?? `Duell ${i + 1}`}</small>
                    <b>{duellStandText(d) ?? "–"}</b>
                  </div>
                );
              })}
            </>
          ) : null}
        </div>
        <div className="rechts">
          {stern ? (
            <div className="sds" data-testid="arena-spielende-spieler-des-spiels">
              <SpielerBildLink id={stern.playerId}>
                <Portrait src={stern.portrait} name={stern.n} />
              </SpielerBildLink>
              <div>
                <small>★ Spieler des Spiels</small>
                <b>
                  <SpielerLink id={stern.playerId}>{stern.n}</SpielerLink>
                </b>
                <span>
                  Impact {de1(stern.impact)} (<i className={stern.delta > 0.04 ? "plus" : stern.delta < -0.04 ? "minus" : "null"}>{vorzeichen1(stern.delta)}</i>)
                </span>
              </div>
            </div>
          ) : null}
          {teamplayer?.team ? (
            <div className="sds tp" data-testid="arena-spielende-teamplayer" title="Die meisten Hilfen im Spiel: am Seil hochgezogen oder angeschoben. Der Helfer zahlt mit Stillstand und Puste.">
              <SpielerBildLink id={teamplayer.playerId}>
                <Portrait src={teamplayer.portrait} name={teamplayer.n} />
              </SpielerBildLink>
              <div>
                <small>
                  <Ico n="team" /> Teamplayer des Spiels
                </small>
                <b>
                  <SpielerLink id={teamplayer.playerId}>{teamplayer.n}</SpielerLink>
                </b>
                <span>{teamHilfeText(teamplayer.team)}</span>
              </div>
            </div>
          ) : null}
          <a className="glas ansehen" data-testid="arena-spielende-arena-ansehen" onClick={() => p.onTafeln(false)} title="Tafeln ausblenden, die stehende Arena ansehen (Taste E)">
            <Ico n="auge" />
            Arena ansehen <kbd>E</kbd>
          </a>
        </div>
      </div>
    </section>
  );

  if (!p.tafeln) {
    return (
      <div className="oly-spielende frei" data-testid="arena-spielende" data-ansicht="arena">
        <div className="platzh">
          <a className="glas" data-testid="arena-spielende-einblenden" onClick={() => p.onTafeln(true)}>
            <Ico n="tab" />
            Ergebnis einblenden <kbd>E</kbd>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="oly-spielende" data-testid="arena-spielende" data-ansicht="ergebnis" data-urteil={urteil.art}>
      <div className="abdunkeln" />
      <main className="erg">
        {band}
        <TafelLeistung p={p} stern={stern?.key ?? null} />
        <TafelVerlauf p={p} warum={warumFuer(p, podZeilen)} />
        {p.liveTabelle.length === 0 ? <TafelDiesesSpiel p={p} stern={stern?.key ?? null} /> : <TafelSpieltag p={p} />}
      </main>
    </div>
  );
}

// ============================================================ Spielerleistung ============================================================

function TafelLeistung({ p, stern }: { p: ArenaSpielendeProps; stern: string | null }) {
  const tabelle = useMotorTabelle();
  const kz = useMemo(() => kennzahlSpalten(tabelle).slice(0, 7), [tabelle]);
  const [tab, setTab] = useState<"zf" | "team" | "alle">(p.zfEndstand ? "zf" : "team");
  const [s, setS] = useState<LeistungSort>({ spalte: "imp", richtung: -1 });
  const mitImpact = !p.istPod && p.spieler.length > 0;

  if (!mitImpact) {
    return (
      <section className="pan" data-testid="arena-spielende-leistung" data-art="slot">
        <div className="pk">
          <h2>Spielerleistung</h2>
          <small>{p.istPod ? `${(p.podTeams?.length ?? 4) > 4 ? `Alle ${p.podTeams!.length} Teams` : "Vierergruppe"} · Klick auf eine Spalte sortiert` : "Wertungstabelle des Spiels"}</small>
        </div>
        <div className="slot">{p.leistungSlot}</div>
      </section>
    );
  }

  const motorZeile = (seite: number, n: string) => tabelle?.zeilen.find((z) => z.seite === seite && z.n === n) ?? null;
  const rangNachImpact = [...p.spieler].sort((a, b) => b.impact - a.impact);
  const zellen = (x: SpielendeSpieler) => {
    const m = motorZeile(x.seite, x.n);
    return kz.map((c) => m?.zellen[c.i] ?? null);
  };
  // Bestwert je Kennzahl ueber alle Spieler des Spiels (Gold)
  const best = kz.map((c) => {
    let mx = Number.NEGATIVE_INFINITY;
    for (const x of p.spieler) {
      const v = sortWertAusText(motorZeile(x.seite, x.n)?.zellen[c.i]);
      if (typeof v === "number" && v > mx) mx = v;
    }
    return mx;
  });
  const wert = (x: SpielendeSpieler, k: string): number | string => {
    if (k === "name") return x.n;
    if (k === "imp") return x.impact;
    if (k === "erw") return x.erwartung;
    if (k === "dif") return x.delta;
    if (k === "eig") return x.nebel ? x.nebel.mitte : -1;
    const i = kz.findIndex((c) => c.id === k);
    return i >= 0 ? sortWertAusText(zellen(x)[i]) : 0;
  };
  const sortiere = (l: SpielendeSpieler[]) => [...l].sort((a, b) => vergleiche(wert(a, s.spalte), wert(b, s.spalte)) * s.richtung || b.impact - a.impact);
  const maxAbw = Math.max(0.5, ...p.spieler.map((x) => Math.abs(x.delta)));
  const festeSpalten: Array<{ id: string; kopf: string; tip: string; w: string }> = [
    { id: "imp", kopf: "Imp", tip: p.spieler.every((x) => x.gebucht) ? "Gebuchte PP des Spielers" : "Spielerwert der Buchung: diese Zahl wird gebucht", w: "3.9" },
    { id: "erw", kopf: "Erw.", tip: "Erwartung: so viele PP bringt ein Spieler mit diesem Rang in der Eignung unter allen Eingesetzten des Spieltags üblicherweise. Mit der Maus über die Zahl: die Rechnung zum Spieler.", w: "3.6" },
    { id: "dif", kopf: "± Erw.", tip: "Impact gegen Erwartung: grün = mehr geliefert als die Eignung erwarten ließ", w: "8" },
    { id: "eig", kopf: "Eig", tip: "Eignung für diese Disziplin", w: "3" },
  ];
  // 22.12. (N12): Die Namensspalte trägt Klasse und Gründe in einer Zeile und braucht eine Mindestbreite; die Zahlenspalten
  // geben dafür nach (3,5 r, mindestens 2,7 r), sonst werden die Marken rechts abgeschnitten.
  const rem = (w: string) => `calc(${w}*var(--r))`;
  // Textspalten (Gegner, Etikett) richten sich nach ihrer längsten Zeile, sonst laufen Namen in die Nachbarspalte.
  // Was sie über 3,5 r hinaus brauchen, gibt die Namensspalte ab. Laufzeiten („4:53,9 min“) und der Stand („nicht im Ziel“)
  // sind länger als eine Zahl und bekommen immer mindestens so viel.
  const mindest: Record<string, number> = { zeit: 5.6, stand: 4.6 };
  const textBreite = kz.map((c) =>
    Math.min(7, Math.max(mindest[c.id] ?? 0, ...p.spieler.map((x) => {
      const text = motorZeile(x.seite, x.n)?.zellen[c.i] ?? "";
      return typeof sortWertAusText(text) === "string" ? text.length * 0.5 : 0;
    }))),
  );
  const mehrBreite = textBreite.reduce((summe, w) => summe + Math.max(0, w - 3.5), 0);
  const kzBreite = (i: number) => (textBreite[i]! > 3.5 ? rem(textBreite[i]!.toFixed(1)) : `minmax(${rem("2.7")},${rem("3.5")})`);
  const nameMin = rem(Math.max(14.5, 18.5 - mehrBreite).toFixed(1));
  const sp = [rem("1.7"), `minmax(${nameMin},1fr)`, ...kz.map((_, i) => kzBreite(i)), ...festeSpalten.map((c) => (c.id === "dif" ? `minmax(${rem("6.4")},${rem(c.w)})` : rem(c.w)))].join(" ");
  const setze = (spalte: string) => setS((alt) => (alt.spalte === spalte ? { spalte, richtung: (alt.richtung * -1) as 1 | -1 } : { spalte, richtung: spalte === "name" ? 1 : -1 }));
  const pfeil = (k: string) => (s.spalte === k ? (s.richtung < 0 ? " ▼" : " ▲") : "");
  const kopfzeile = (
    <div className="tk">
      <span />
      <span className={`li ${s.spalte === "name" ? "so" : ""}`} data-so="name" onClick={() => setze("name")}>
        Spieler{pfeil("name")}
      </span>
      {kz.map((c) => (
        <span key={c.id} data-so={c.id} className={s.spalte === c.id ? "so" : ""} title={c.titel ?? undefined} onClick={() => setze(c.id)}>
          {c.kopf}
          {pfeil(c.id)}
        </span>
      ))}
      {festeSpalten.map((c) => (
        <span key={c.id} data-so={c.id} className={s.spalte === c.id ? "so" : ""} title={c.tip} onClick={() => setze(c.id)}>
          {c.kopf}
          {pfeil(c.id)}
        </span>
      ))}
    </div>
  );

  const zeile = (x: SpielendeSpieler) => {
    const player = x.playerId ? p.playersById.get(x.playerId) : undefined;
    const token = getClassColorToken(x.klasse);
    const kf = token ? KLASSE_HEX[token] : undefined;
    const klassenIcon = getClassIconSrc(x.klasse);
    const grob = !!(x.nebel && !x.nebel.exakt);
    const b = Math.min(50, (Math.abs(x.delta) / maxAbw) * 50);
    const z = zellen(x);
    const rang = rangNachImpact.indexOf(x) + 1;
    const bestImp = x.impact >= Math.max(...p.spieler.map((y) => y.impact));
    const gruende = p.gebuchtZeigen ? baueGruende(x.gruende, gegnerVergleichFuer(x, p.spieler, p.duelle)) : [];
    const dk = x.delta > 0.04 ? "plus" : x.delta < -0.04 ? "minus" : "null";
    return (
      <div key={x.key} className={`tz ${x.seite === 0 ? "heim" : "gast"} ${stern === x.key ? "stern" : ""}`} data-testid="arena-spielende-spieler">
        <span className="nr">{rang}</span>
        <span className="sp1">
          <SpielerBildLink id={x.playerId}>
            <Portrait src={x.portrait} name={x.n} />
          </SpielerBildLink>
          <div>
            <b>
              <u>{teamKurzVon(p, x.seite === 0 ? p.heimTeamId : p.gastTeamId)}</u> <SpielerLink id={x.playerId}>{x.n}</SpielerLink>
              {stern === x.key ? <Ico n="stern" /> : null}
              {x.team?.gegeben ? (
                <em className="hilfe" title={teamHilfeText(x.team)} data-testid="arena-spielende-hilfe-marke">
                  <Ico n="team" />
                  {x.team.gegeben}
                </em>
              ) : null}
            </b>
            {x.klasse || gruende.length ? (
              <small style={{ color: kf }}>
                {x.klasse ? (
                  <span className="kl" title={player?.className ?? undefined}>
                    {klassenIcon ? <img src={klassenIcon} alt="" /> : null}
                    {x.klasse}
                  </span>
                ) : null}
                {gruende.slice(0, GRUENDE_SICHTBAR).map((g) => (
                  <em key={g.id} className={`gr ${g.ton}`} title={g.titel} data-testid="arena-spielende-grund" data-grund={g.id}>
                    {g.text}
                  </em>
                ))}
                {gruende.length > GRUENDE_SICHTBAR ? (
                  <em className="gr neutral" title={gruende.slice(GRUENDE_SICHTBAR).map((g) => `${g.text}: ${g.titel}`).join("\n")} data-testid="arena-spielende-grund" data-grund="mehr">
                    +{gruende.length - GRUENDE_SICHTBAR}
                  </em>
                ) : null}
              </small>
            ) : null}
          </div>
        </span>
        {kz.map((c, i) => {
          const v = sortWertAusText(z[i]);
          const gold = typeof v === "number" && Number.isFinite(v) && v > 0 && v === best[i];
          return (
            <span key={c.id} className={z[i] == null || z[i] === "—" ? "leer" : gold ? "best" : ""}>
              {z[i] == null || z[i] === "—" ? "–" : z[i]}
            </span>
          );
        })}
        <span className={`imp ${bestImp ? "best" : ""}`}>{de1(x.impact)}</span>
        <span className="erw" title={x.erwartungHinweis}>{grob && x.erwartungSpanne ? spanneText(x.erwartungSpanne) : de1(x.erwartung)}</span>
        <span className={`dif ${dk}`}>
          <span>
            {grob ? "≈" : ""}
            {vorzeichen1(x.delta)}
          </span>
          <span className="dfb">
            <i className={x.delta < 0 ? "m" : ""} style={{ [x.delta < 0 ? "right" : "left"]: "50%", width: `${b.toFixed(1)}%` }} />
          </span>
        </span>
        <span className="eig" title={x.erwartungHinweis}>{x.nebel ? (grob ? `${x.nebel.von}–${x.nebel.bis}` : Math.round(x.nebel.mitte)) : "–"}</span>
      </div>
    );
  };

  const teamBlock = (seite: 0 | 1) => {
    const teamId = seite === 0 ? p.heimTeamId : p.gastTeamId;
    const l = p.spieler.filter((x) => x.seite === seite);
    const si = l.reduce((a, x) => a + x.impact, 0);
    const se = l.reduce((a, x) => a + x.erwartung, 0);
    const nebelig = l.some((x) => x.nebel && !x.nebel.exakt);
    const dd = Math.round((si - se) * 10) / 10;
    return (
      <div key={seite} className={`blk ${seite === 0 ? "heim" : "gast"}`}>
        <div className="bk">
          <Wappen teamId={teamId} />
          <b>{p.teamsById.get(teamId)?.name ?? teamId}</b>
          {teamId === p.ownTeamId ? <span className="marke du">Dein Team</span> : null}
          <span className="sp" />
          <small>
            Team-Impact <b>{de1(si)}</b>
            {nebelig ? null : (
              <>
                {" "}
                · Erwartung <b>{de1(se)}</b> · <i className={dd > 0.04 ? "plus" : dd < -0.04 ? "minus" : "null"}>{vorzeichen1(dd)}</i>
              </>
            )}
          </small>
        </div>
        <div className="zl fest">{sortiere(l).map(zeile)}</div>
      </div>
    );
  };

  const beispiel = (() => {
    const mitHinweis = p.spieler.filter((x) => x.erwartungHinweis && x.nebel?.exakt && x.seite === (p.ownTeamId === p.gastTeamId ? 1 : 0));
    const liste = mitHinweis.length ? mitHinweis : p.spieler.filter((x) => x.erwartungHinweis && x.nebel?.exakt);
    // das anschaulichste Beispiel: die höchste Erwartung (nicht die Untergrenze), bei Gleichstand der bessere Impact
    return [...liste].sort((a, b) => b.erwartung - a.erwartung || b.impact - a.impact)[0] ?? null;
  })();
  const legende = [
    ...kz.filter((c) => c.titel).map((c) => [c.kopf, c.titel!] as const),
    ["Imp", "Spielerwert der Buchung"],
    ["Erw.", "übliche PP bei diesem Rang in der Eignung"],
    ["Eig", "Eignung"],
  ];
  return (
    <section className="pan" style={{ ["--sp" as string]: sp } as CSSProperties} data-testid="arena-spielende-leistung" data-art="duell">
      <div className="pk">
        <h2>Spielerleistung</h2>
        <small>Impact gegen Erwartung · Klick auf eine Spalte sortiert · Rang 1 ist der beste</small>
        <span className="sp" />
        <div className="umsch">
          {p.zfEndstand ? <a className={tab === "zf" ? "an" : ""} onClick={() => setTab("zf")}>Zeiten</a> : null}
          <a className={tab === "team" ? "an" : ""} onClick={() => setTab("team")}>Je Team</a>
          <a className={tab === "alle" ? "an" : ""} onClick={() => setTab("alle")}>Alle {p.spieler.length}</a>
        </div>
      </div>
      {tab === "zf" && p.zfEndstand ? (
        <div className="slot">{p.zfEndstand}</div>
      ) : (
        <>
      {kopfzeile}
      <div className={`bloecke ${p.spieler.length > 12 ? "dicht" : ""}`}>
        {tab === "team" ? (
          <>{teamBlock(0)}{teamBlock(1)}</>
        ) : (
          <div className="blk">
            <div className="zl fest">{sortiere(p.spieler).map(zeile)}</div>
          </div>
        )}
      </div>
      <div className="leg">
        {legende.map(([k, t], i) => (
          <span key={k}>
            {i ? " · " : ""}
            <b>{k}</b> {t}
          </span>
        ))}
        {" · "}Gold = Bestwert des Spiels, ★ = Spieler des Spiels.
        {beispiel ? (
          <div className="erk" data-testid="arena-spielende-erwartung-erklaert">
            <b>So entsteht „Erw.“:</b> Alle Eingesetzten des Spieltags (beide Ligen) werden nach Eignung gereiht; je weiter vorn, desto mehr PP sind üblich. Beispiel{" "}
            <b>{beispiel.n}</b>: {beispiel.erwartungHinweis}. Geholt: <b>{de1(beispiel.impact)} PP</b>.
          </div>
        ) : null}
      </div>
        </>
      )}
    </section>
  );
}

// ============================================================ Warum ============================================================

type WarumAnsicht = { daten: WarumErgebnis; links: WarumSeite; rechts: WarumSeite; ichRechts: boolean; schach: boolean; bretter: WarumBrett[] };

/**
 * Die Daten des Reiters „Warum“. Zweikampf: Heim links, Gast rechts. Vierergruppe: das eigene Team (sonst der Sieger) gegen den
 * Sieger (bzw. den Zweiten). Ohne gebuchtes Spiel (Test, Wiederholung auf heutigem Stand) gibt es den Reiter nicht.
 */
function warumFuer(p: ArenaSpielendeProps, podZeilen: Array<{ teamId: string | null; platz: number | null }>): WarumAnsicht | null {
  const warum = p.kontext?.warum;
  if (!p.gebuchtZeigen || !warum) return null;
  const seite = (teamId: string): WarumSeite | null => {
    const daten = warum[teamId];
    return daten ? { teamId, name: p.teamsById.get(teamId)?.name ?? teamId, kurz: teamKurzVon(p, teamId), daten, spieler: daten.spieler } : null;
  };
  let linksId = p.heimTeamId;
  let rechtsId = p.gastTeamId;
  let platz: { eigen: number; von: number } | null = null;
  if (p.istPod) {
    const reihe = podZeilen.filter((z): z is { teamId: string; platz: number | null } => !!z.teamId);
    const eigen = reihe.find((z) => z.teamId === p.ownTeamId) ?? null;
    const erster = eigen ?? reihe[0];
    const zweiter = reihe.find((z) => z.teamId !== erster?.teamId);
    if (!erster || !zweiter) return null;
    linksId = erster.teamId;
    rechtsId = zweiter.teamId;
    if (eigen?.platz != null) platz = { eigen: eigen.platz, von: reihe.length };
  }
  const links = seite(linksId);
  const rechts = seite(rechtsId);
  if (!links || !rechts) return null;
  const ich = p.ownTeamId === linksId ? "links" : p.ownTeamId === rechtsId ? "rechts" : null;
  let ausgang: "links" | "rechts" | "remis" | null = null;
  if (p.istPod) {
    const a = podZeilen.find((z) => z.teamId === linksId)?.platz;
    const b = podZeilen.find((z) => z.teamId === rechtsId)?.platz;
    if (a != null && b != null) ausgang = a === b ? "remis" : a < b ? "links" : "rechts";
  } else if (p.zahlen) {
    const [a, b] = p.zahlen;
    ausgang = a === b ? "remis" : a > b ? "links" : "rechts";
  }
  const daten = baueWarum({ links, rechts, ich, ausgang, platz, disziplin: p.discName });
  if (!daten) return null;
  return { daten, links, rechts, ichRechts: ich === "rechts", schach: istSchach(p.disc), bretter: p.istPod ? [] : bretterFuer(p, links, rechts) };
}

const istSchach = (disc: string) => /schach|chess/i.test(disc);

/** Die Bretter (Duelle) mit Eignung und Ergebnis; Außenseiter nur, wenn das Ergebnis auch bei groben Spannen eindeutig ist. */
function bretterFuer(p: ArenaSpielendeProps, links: WarumSeite, rechts: WarumSeite): WarumBrett[] {
  if (!p.duelle?.length) return [];
  const finde = (s: WarumSeite, n: string) => s.spieler.find((x) => x.name === n)?.eignung ?? null;
  const spanne = (e: ReturnType<typeof finde>) => (e ? (e.exakt ? String(Math.round(e.von)) : `${e.von}–${e.bis}`) : null);
  return p.duelle.flatMap((d, i) => {
    const stand = duellStandText(d, " : ");
    if (!stand) return [];
    const gewL = d.punkte != null && d.punkte > 0.5;
    const gewR = d.punkte != null && d.punkte < 0.5;
    const eL = d.a.length === 1 ? finde(links, d.a[0]!) : null;
    const eR = d.b.length === 1 ? finde(rechts, d.b[0]!) : null;
    const aussenL = !!(gewL && eL && eR && eL.bis < eR.von);
    const aussenR = !!(gewR && eL && eR && eR.bis < eL.von);
    return [
      {
        titel: d.label ?? `${istSchach(p.disc) ? "Brett" : "Duell"} ${i + 1}`,
        stand,
        links: { name: d.a.join(" & "), eignung: spanne(eL), gewonnen: gewL, aussenseiter: aussenL },
        rechts: { name: d.b.join(" & "), eignung: spanne(eR), gewonnen: gewR, aussenseiter: aussenR },
      },
    ];
  });
}

// ============================================================ Spielverlauf ============================================================

function useProtokoll(wurzel: HTMLElement, vierergruppe: boolean) {
  const [daten, setDaten] = useState<{ eintraege: VerlaufEintrag[]; szene: { titel: string | null; satz: string } | null }>({ eintraege: [], szene: null });
  useEffect(() => {
    const lies = () => {
      const quelle = wurzel.querySelector("#protokoll") ?? wurzel.querySelector("#feed") ?? wurzel.querySelector("#mdffaTicker");
      const eintraege: VerlaufEintrag[] = [];
      if (quelle) {
        for (const zeile of Array.from(quelle.children)) {
          const tk = zeile.querySelector(".tk")?.textContent ?? "";
          const text = zeile.querySelector(":scope > span:not(.tk)");
          const e = parseProtokollZeile(tk, text?.className ?? "", text?.textContent ?? zeile.textContent ?? "", vierergruppe);
          if (e) eintraege.push(e);
        }
      }
      const sz = wurzel.querySelector("#eszene .ehzeile");
      let szene: { titel: string | null; satz: string } | null = null;
      if (sz) {
        const titel = sz.querySelector(".eht")?.textContent?.trim() || null;
        const rest = Array.from(sz.children).filter((c) => !c.classList.contains("eht")).map((c) => c.textContent ?? "").join(" ").replace(/\s+/g, " ").trim();
        if (rest) szene = { titel, satz: rest };
      }
      setDaten((alt) => (alt.eintraege.length === eintraege.length && alt.szene?.satz === szene?.satz && alt.eintraege[alt.eintraege.length - 1]?.text === eintraege[eintraege.length - 1]?.text ? alt : { eintraege, szene }));
    };
    lies();
    const uhr = window.setInterval(lies, 1000);
    return () => window.clearInterval(uhr);
  }, [wurzel, vierergruppe]);
  return daten;
}

function TafelVerlauf({ p, warum }: { p: ArenaSpielendeProps; warum: WarumAnsicht | null }) {
  const { eintraege, szene } = useProtokoll(p.wurzel, p.istPod);
  const [filter, setFilter] = useState<VerlaufFilter>("hoch");
  // „Warum“ ist der erste Reiter; ohne Werte dazu bleibt die Tafel der Spielverlauf wie bisher.
  const [tab, setTab] = useState<"warum" | "verlauf">("warum");
  const zeigtWarum = !!warum && tab === "warum";
  const eigeneSeite: 0 | 1 | null = p.istPod ? null : p.ownTeamId === p.heimTeamId ? 0 : p.ownTeamId === p.gastTeamId ? 1 : null;
  const n = {
    hoch: filtereVerlauf(eintraege, "hoch", eigeneSeite).length,
    alles: eintraege.length,
    ich: filtereVerlauf(eintraege, "ich", eigeneSeite).length,
  };
  const liste = filtereVerlauf(eintraege, filter, eigeneSeite);
  const szeneZeit = szene ? zeitDerSzene(eintraege, szene.satz) : null;
  const istSzene = (e: VerlaufEintrag) => !!szene && (e.text.includes(szene.satz) || (szene.satz.includes(" — ") && e.text.includes(szene.satz.slice(szene.satz.lastIndexOf(" — ") + 3))));
  const szeneZeile = szene ? [...liste].reverse().find(istSzene) ?? null : null;
  const filterKnopf = (k: VerlaufFilter, t: string) => (
    <a
      key={k}
      className={!zeigtWarum && filter === k ? "an" : ""}
      onClick={() => {
        setFilter(k);
        setTab("verlauf");
      }}
    >
      {t}
      <i>{n[k]}</i>
    </a>
  );
  return (
    <section className="pan" data-testid="arena-spielende-verlauf">
      <div className="pk">
        <h2>{warum ? "Das Spiel" : "Spielverlauf"}</h2>
        <span className="sp" />
        <div className="umsch">
          {warum ? (
            <a className={zeigtWarum ? "an" : ""} onClick={() => setTab("warum")} data-testid="arena-spielende-reiter-warum">
              Warum
            </a>
          ) : null}
          {filterKnopf("hoch", "Höhepunkte")}
          {filterKnopf("alles", "Alles")}
          {eigeneSeite != null ? filterKnopf("ich", "Dein Team") : null}
        </div>
      </div>
      {zeigtWarum ? (
        <ArenaWarum
          daten={warum.daten}
          links={warum.links}
          rechts={warum.rechts}
          ichRechts={warum.ichRechts}
          bretter={warum.bretter}
          schach={warum.schach}
        />
      ) : null}
      {!zeigtWarum && szene ? (
        <div className="szene" data-testid="arena-spielende-szene">
          <small>Szene des Spiels{szene.titel ? ` · ${szene.titel}` : ""}</small>
          {szeneZeit ? <span className="z">{szeneZeit}</span> : null}
          <b style={szeneZeit ? undefined : { gridColumn: "1 / -1" }}>{szene.satz}</b>
        </div>
      ) : null}
      <div className={`zlist ${filter === "alles" ? "alles" : ""}`} hidden={zeigtWarum}>
        {liste.length ? (
          liste.slice(filter === "alles" ? -250 : undefined).map((e, i) => {
            const teamId = e.seite === 0 ? p.heimTeamId : e.seite === 1 ? p.gastTeamId : null;
            return (
              <div key={`${e.zeit}-${i}`} className={`ze ${e.seite === 0 ? "heim" : e.seite === 1 ? "gast" : ""} ${e.hoch ? "hoch" : ""} ${e === szeneZeile ? "sz" : ""}`}>
                <span className="zt">{e.zeit}</span>
                <span className={`tc ${teamId ? "" : "neutral"}`}>{teamId ? teamKurzVon(p, teamId) : "alle"}</span>
                <span className="tx">
                  <span>{e.text}</span>
                </span>
                <span className="sd" />
              </div>
            );
          })
        ) : (
          <div className="leerhinweis">{eintraege.length ? "In diesem Filter gibt es keine Einträge." : "Noch nichts passiert."}</div>
        )}
      </div>
    </section>
  );
}

function teamKurzVon(p: ArenaSpielendeProps, teamId: string): string {
  return p.teamsById.get(teamId)?.shortCode ?? teamId.slice(0, 3).toUpperCase();
}

// ============================================================ Test ohne Spieltag: die rechte Spalte zeigt das Spiel ============================================================

/**
 * T7 (20.12.): Im Test (Battle Arena ohne Saison) gibt es weder Live-Tabelle noch Spieltag; die rechte Spalte blieb leer
 * („Für den Spieltag“, Tabellenkopf ohne Zeilen). Stattdessen zeigt sie dann das Spiel selbst: Endstand, Dauer, Spieler des Spiels
 * und die besten Leistungen beider Teams. Im Spiel mit Spieltag (Live-Tabelle vorhanden) bleibt `TafelSpieltag` unverändert.
 */
function TafelDiesesSpiel({ p, stern }: { p: ArenaSpielendeProps; stern: string | null }) {
  const teamName = (seite: 0 | 1) => p.teamsById.get(seite === 0 ? p.heimTeamId : p.gastTeamId)?.name ?? (seite === 0 ? "Heim" : "Gast");
  const sterne = p.spieler.find((x) => x.key === stern) ?? null;
  const beste = [...p.spieler].sort((a, b) => b.impact - a.impact).slice(0, 10);
  return (
    <section className="pan" data-testid="arena-spielende-spieltag" data-ansicht="test">
      <div className="pk">
        <h2>Dieses Spiel</h2>
        <span className="sp" />
        <small>{p.eigenerAnlass?.klein ?? "Testspiel · zählt nicht für die Saison"}</small>
      </div>
      <div className={p.dauer ? "bil" : "bil ohne-dauer"}>
        <div>
          <small>Endstand</small>
          <b>
            {/* Hoehenmeter (Mauersturm): die Einheit nur einmal, sonst laeuft die Kachel in die Nachbarkachel */}
            {p.zahlText[0].replace(/ m$/, "")} <i>:</i> {p.zahlText[1].replace(/ m$/, "")}
          </b>
          <em>
            {p.formatText ?? p.discName}
            {p.zahlText[1].endsWith(" m") ? " · Höhenmeter" : ""}
          </em>
        </div>
        {/* Manche Disziplinen führen keine Spieldauer (z. B. Basketball mit Vierteluhr): dann keine leere Kachel. */}
        {p.dauer ? (
          <div>
            <small>{p.disc === "fechten" ? "Kampfzeit" : "Dauer"}</small>
            <b>{p.dauer}</b>
            <em>{p.disc === "fechten" ? "gefochten" : "gespielt"}</em>
          </div>
        ) : null}
        <div>
          <small>Spieler des Spiels</small>
          <b className="dsp-name">{sterne ? sterne.n : "–"}</b>
          <em>{sterne ? `Impact ${de1(sterne.impact)}` : ""}</em>
        </div>
      </div>
      <div className="pk" style={{ height: "calc(2.3*var(--r))" }}>
        <h2 style={{ fontSize: "calc(1.1*var(--r))" }}>Beste Leistungen</h2>
        <span className="sp" />
        <small>Impact gegen Erwartung</small>
      </div>
      <div className="dsp-liste" data-testid="arena-spielende-beste">
        {beste.map((x, i) => (
          <div key={x.key} className={`dsp-zeile s${x.seite}`}>
            <span className="rg">{i + 1}</span>
            <Portrait src={x.portrait} name={x.n} />
            <span className="tx">
              <b>{x.n}</b>
              <small>{teamName(x.seite)}</small>
            </span>
            <span className="im">{de1(x.impact)}</span>
            <span className={x.delta > 0.04 ? "plus" : x.delta < -0.04 ? "minus" : "null"}>{vorzeichen1(x.delta)}</span>
          </div>
        ))}
      </div>
      <div className="nae umbruch">
        <span className="nae-icon"><Ico n="tab" /></span>
        <small>{p.eigenerAnlass ? "Playoff" : "Testspiel"}</small>
        <b>{p.eigenerAnlass?.titel ?? "Ohne Spieltag"}</b>
        <span>{p.eigenerAnlass?.text ?? "Punkte und Tabelle gibt es nur im Spiel mit Spieltag."}</span>
      </div>
    </section>
  );
}

// ============================================================ Fuer den Spieltag ============================================================

function TafelSpieltag({ p }: { p: ArenaSpielendeProps }) {
  const { kontext } = p;
  const [s, setS] = useState<{ spalte: "rg" | "bw" | "tn" | "pk" | "he"; richtung: 1 | -1 }>({ spalte: "rg", richtung: 1 });
  const eigene = p.ownTeamId ? p.liveTabelle.find((z) => z.teamId === p.ownTeamId) ?? null : null;
  const gegner = new Set<string>(p.istPod ? [] : [p.heimTeamId, p.gastTeamId]);
  if (p.istPod) for (const z of p.liveSpieltag?.gruppen?.find((g) => g.eigenes)?.reihe ?? []) gegner.add(z.teamId);
  const wert = (z: LiveZeile): number | string => {
    switch (s.spalte) {
      case "rg":
        return z.platz;
      case "bw":
        return z.rang - z.platz;
      case "tn":
        return z.name;
      case "pk":
        return z.jetzt;
      default:
        return z.plus;
    }
  };
  const zeilen = [...p.liveTabelle].sort((a, b) => {
    // Rang 1 ist der beste: bei Punkten, Bewegung und Heute zuerst der groesste Wert
    const dir = s.spalte === "rg" || s.spalte === "tn" ? s.richtung : -s.richtung;
    return vergleiche(wert(a), wert(b)) * dir || a.platz - b.platz;
  });
  const setze = (spalte: typeof s.spalte) =>
    setS((alt) => (alt.spalte === spalte ? { spalte, richtung: (alt.richtung * -1) as 1 | -1 } : { spalte, richtung: spalte === "tn" || spalte === "rg" ? 1 : -1 }));
  const kopf = (id: typeof s.spalte, t: string, li: boolean, tip: string) => (
    <span key={id} data-lso={id} className={`${li ? "li " : ""}${s.spalte === id ? "so" : ""}`} title={tip} onClick={() => setze(id)}>
      {t}
      {s.spalte === id ? (s.richtung > 0 ? " ▲" : " ▼") : ""}
    </span>
  );
  const nr = kontext?.disziplinNr ?? 1;
  const anzahl = kontext?.disziplinAnzahl ?? 1;
  const urteilWort = spielendeUrteil({
    ownTeamId: p.ownTeamId,
    heimTeamId: p.heimTeamId,
    gastTeamId: p.gastTeamId,
    zahlen: p.zahlen,
    gruppe: p.istPod ? (p.liveSpieltag?.gruppen?.find((g) => g.eigenes)?.reihe ?? []).map((r) => ({ teamId: r.teamId, platz: r.platz })) : null,
    punkteEigen: null,
  }).wort;
  const eigenPunkte = (() => {
    if (!p.ownTeamId) return null;
    if (p.istPod) return p.liveSpieltag?.gruppen?.find((g) => g.eigenes)?.reihe.find((r) => r.teamId === p.ownTeamId)?.punkte ?? null;
    const d = p.liveSpieltag?.duelle.find((x) => x.eigenes && x.punkte);
    if (!d?.punkte) return null;
    return p.ownTeamId === d.heimTeamId ? d.punkte[0] : p.ownTeamId === d.gastTeamId ? d.punkte[1] : null;
  })();
  const bewegung = eigene ? eigene.rang - eigene.platz : 0;
  const naechsteIcon = kontext?.danachName ? getDisciplineIconSrc(null, kontext.danachName) : null;
  const ligaText = kontext?.ligaName ?? "Liga";
  return (
    <section className="pan" data-testid="arena-spielende-spieltag">
      <div className="pk">
        <h2>Für den Spieltag</h2>
        <span className="sp" />
        <small>
          {ligaText}
          {eigene ? (
            <>
              {" · Platz "}
              <b style={{ color: "var(--creme)" }}>{eigene.platz}</b> von {p.liveTabelle.length}
            </>
          ) : null}
        </small>
      </div>
      <div className="bil">
        <div>
          <small>Dieses Spiel</small>
          <b>
            {eigenPunkte != null ? `${eigenPunkte > 0 ? "+" : ""}${formatPunkte(eigenPunkte)}` : "–"} <i>Pkt</i>
          </b>
          <em>
            {urteilWort} in Disziplin {nr}
          </em>
        </div>
        <div>
          <small>Spieltag {kontext?.matchdayNummer ?? ""}</small>
          <b>
            {nr} <i>von {anzahl}</i>
          </b>
          <em>{kontext?.spieltagKomplett ? "komplett gewertet" : nr < anzahl ? `${anzahl - nr} Disziplin${anzahl - nr === 1 ? "" : "en"} noch offen` : "letzte Disziplin"}</em>
        </div>
        <div>
          <small>Tabelle jetzt</small>
          <b>
            {eigene ? `${eigene.platz}.` : "–"}
            {bewegung !== 0 ? <i className={bewegung > 0 ? "plus" : "minus"}> {bewegung > 0 ? "▲" : "▼"}{Math.abs(bewegung)}</i> : null}
          </b>
          <em>{eigene ? `${formatPunkte(eigene.jetzt)} Pkt` : ""}</em>
        </div>
      </div>
      <div className="pk" style={{ height: "calc(2.3*var(--r))" }}>
        <h2 style={{ fontSize: "calc(1.1*var(--r))" }}>Live-Tabelle {ligaText}</h2>
        <span className="sp" />
        <small>Disziplin {kontext?.spieltagKomplett ? anzahl : nr} von {anzahl}{kontext?.spieltagKomplett || kontext?.bereitsGewertet ? " gewertet" : ", noch nicht gebucht"}</small>
      </div>
      <div className="lt" data-testid="arena-spielende-tabelle">
        <div className="tk">
          {kopf("rg", "#", false, "Rang (1 ist der beste)")}
          {kopf("bw", "±", false, "Bewegung gegen die Tabelle vor dem Spieltag")}
          {kopf("tn", "Team", true, "Team")}
          {kopf("pk", "Pkt", false, "Punkte der Saison")}
          {kopf("he", "Heute", false, "Punkte heute (seit dem Stand vor dem Spieltag)")}
        </div>
        <div className="zl">
          {zeilen.map((z) => {
            const bw = z.rang - z.platz;
            return (
              <div key={z.teamId} className={`tz ${z.teamId === p.ownTeamId ? "ich2" : gegner.has(z.teamId) ? "geg" : ""}`}>
                <span className="rg">{z.platz}</span>
                <span className={`bw ${bw > 0 ? "plus" : bw < 0 ? "minus" : "null"}`}>{bw > 0 ? `▲${bw}` : bw < 0 ? `▼${-bw}` : "–"}</span>
                <span className="tn">
                  <Wappen teamId={z.teamId} />
                  <b>{z.name}</b>
                </span>
                <span className="pk3">{formatPunkte(z.jetzt)}</span>
                <span className={z.plus > 0 ? "plus" : "null"}>{z.plus > 0 ? `+${formatPunkte(z.plus)}` : "0"}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="nae">
        {naechsteIcon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={naechsteIcon} alt="" />
        ) : (
          <span className="nae-icon"><Ico n="tab" /></span>
        )}
        <small>{kontext?.danachName ? `Als Nächstes · Disziplin ${Math.min(anzahl, nr + 1)} von ${anzahl}` : "Als Nächstes"}</small>
        <b>{kontext?.danachName ?? "Spieltagswertung"}</b>
        <span>{kontext?.danachName ? `Spieltag ${kontext.matchdayNummer ?? ""}` : `Punkte und Tabelle von Spieltag ${kontext?.matchdayNummer ?? ""}`}</span>
      </div>
    </section>
  );
}
