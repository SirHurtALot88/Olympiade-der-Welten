"use client";

/**
 * FORM-BILANZ im Taktik-Bereich (29.11.). Vorlage: public/mockups/form-bilanz-28-11.html (Chris am 29.11.: „Form-Bilanz gehört in den
 * Taktik-Reiter“), Erklaerung docs/design/form-last-kadergroesse-28-11.md Abschnitt 4, Bau docs/design/seiten-formbilanz-scouting-einstellungen-29-11.md.
 *
 * Reine Leseseite fuer EIN Team (das aktive Manager-Team, nie ein festes): woher die Form kommt (Leistung, Verletzung, Training,
 * Erschoepfung, Zug zur Mitte, je Spieler und gegen das Liga-Mittel der KI-Teams), die Spieler mit Form-Kurve, und was hilft.
 * Gerechnet wird in `lib/foundation/form-bilanz-modell.ts` aus dem gebuchten Form-Verlauf (gezeigt = gebucht). Was die Engine nicht
 * kennt (Mockup: „grosse Tage voll“, Vergleich Regel v1/v2 an einem Saisonverlauf), steht nicht hier, sondern in der Bau-Doku.
 */
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { useContext, useMemo, useState } from "react";

import { getClassIconSrc } from "@/app/foundation/classVisuals";
import { klassenKartenfarbe } from "@/app/foundation/KlassenFarbTag";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  FORM_URSACHEN,
  baueFormBilanz,
  type FormBilanz,
  type FormBilanzKadertiefe,
  type FormBilanzSpieler,
  type FormTag,
  type FormTeile,
  type FormUrsache,
} from "@/lib/foundation/form-bilanz-modell";
import { FORM_STUFEN_ANZEIGE, formToStufe } from "@/lib/morale/form-moral-modifikator";

import "./form-bilanz.css";
import { BcReiterKachel, BcReiterZeile, SpielerLink } from "@/components/foundation/broadcast";
import { TaktikReiter, TaktikWechselKontext } from "@/app/foundation/shared/TaktikReiter";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { tastenReiter } from "@/lib/foundation/tastatur-fenster";

export type FormBilanzModernProps = {
  gameState: GameState;
  /** Aktives Manager-Team (`activeManagerTeamId`). */
  teamId: string | null;
};

type SpielerSort = "name" | "eins" | "verl" | "ende";
type TiefeSort = "kader" | "teams" | "eins" | "form" | "verl";

const de = (v: number, nk = 1) => (Math.round(v * 10 ** nk) / 10 ** nk).toLocaleString("de-DE", { minimumFractionDigits: nk, maximumFractionDigits: nk });
const vz = (v: number) => `${v > 0.5 ? "+" : v < -0.5 ? "−" : "±"}${Math.abs(Math.round(v)).toLocaleString("de-DE")}`;
const klasseVon = (v: number) => (v > 0.5 ? "plus" : v < -0.5 ? "minus" : "null");

const KURZ: Record<FormUrsache, string> = {
  leistung: "Leistung",
  verletzung: "Verletzung",
  training: "Training",
  erschoepfung: "Erschöpfung",
  mitte: "Zug zur Mitte",
  gelenkt: "Gelenkt",
};

/* ------------------------------------------------------------------ Bausteine */

function Balken({ zeilen, max }: { zeilen: Array<{ id: string; name: string; unter?: string; w: number; liga?: number | null }>; max: number }) {
  return (
    <div className="fbz-ursachen">
      {zeilen.map((r) => {
        const breite = Math.min(50, (Math.abs(r.w) / max) * 50);
        return (
          <div key={r.id} className="fbz-ur" data-ursache={r.id}>
            <div className="nm">
              {r.name}
              {r.unter ? <small>{r.unter}</small> : null}
            </div>
            <div className="bk">
              <i className={r.w >= 0 ? "p" : "n"} style={{ width: `${breite}%` }} />
              {r.liga != null ? (
                <u style={{ left: `calc(50% + ${Math.max(-50, Math.min(50, (r.liga / max) * 50))}% - 1px)` }} title={`Liga ${vz(r.liga)}`} />
              ) : null}
            </div>
            <div className={`wz bc-t ${klasseVon(r.w)}`}>
              {vz(r.w)}
              {r.liga != null ? <small>Liga {vz(r.liga)}</small> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Kurve({ tage, hoch = false }: { tage: FormTag[]; hoch?: boolean }) {
  const h = hoch ? 120 : 40;
  const breit = hoch ? 400 : 220;
  const n = tage.length;
  if (n === 0) return <div className="fbz-kurve-leer" />;
  const dx = n > 1 ? breit / (n - 1) : breit;
  const y = (f: number) => h - 4 - (f / 100) * (h - 8);
  const punkte = tage.map((t, i) => `${n > 1 ? i * dx : breit / 2},${y(t.form)}`).join(" ");
  return (
    <svg className={hoch ? "fbz-kurve" : "fbz-spark"} viewBox={`0 0 ${breit} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <rect x="0" y={y(57.5)} width={breit} height={y(42.5) - y(57.5)} fill="rgba(255,255,255,.04)" />
      {tage.map((t, i) => (t.verletzt || t.gesperrt ? <rect key={`v${i}`} x={i * dx - dx / 2} y="0" width={dx} height={h} fill="rgba(255,96,88,.20)" /> : null))}
      <line x1="0" x2={breit} y1={y(50)} y2={y(50)} stroke="rgba(244,230,196,.25)" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      <polyline fill="none" stroke="var(--bc-creme)" strokeWidth={hoch ? 2 : 1.6} vectorEffect="non-scaling-stroke" points={punkte} />
      {tage.map((t, i) => (t.ueberlastung > 0 ? <rect key={`u${i}`} x={i * dx - 1.2} y={h - 4} width="2.4" height="4" fill="var(--bc-acht)" /> : null))}
      {hoch
        ? tage.map((t, i) =>
            t.eingesetzt ? <circle key={`p${i}`} cx={i * dx} cy={y(t.form)} r="2.2" fill="var(--bc-creme)" vectorEffect="non-scaling-stroke" /> : null,
          )
        : null}
    </svg>
  );
}

function hauptgrund(s: FormBilanzSpieler): { text: string; klasse: string } {
  const kand = (["leistung", "verletzung", "training", "erschoepfung"] as const).map((k) => [k, s.teile[k]] as const);
  const neg = [...kand].sort((a, b) => a[1] - b[1])[0];
  const pos = [...kand].sort((a, b) => b[1] - a[1])[0];
  const w = Math.abs(neg[1]) >= Math.abs(pos[1]) ? neg : pos;
  if (Math.abs(w[1]) < 1) return { text: "ohne Ausschlag", klasse: "" };
  const klasse = w[0] === "verletzung" ? "v" : w[0] === "training" ? "u" : w[1] > 0 ? "l" : "hart";
  return { text: `${KURZ[w[0]]} ${vz(w[1])}`, klasse };
}

/* ------------------------------------------------------------------ Seite */

export default function FormBilanzModern({ gameState, teamId }: FormBilanzModernProps) {
  const zurTaktik = useContext(TaktikWechselKontext);
  const eigenesTeamId = useMemo(() => teamId ?? gameState.teams.find((t) => t.humanControlled)?.teamId ?? null, [teamId, gameState.teams]);
  const bilanz: FormBilanz | null = useMemo(() => (eigenesTeamId ? baueFormBilanz(gameState, eigenesTeamId) : null), [gameState, eigenesTeamId]);
  const team = gameState.teams.find((t) => t.teamId === eigenesTeamId);

  const [sortKey, setSortKey] = useState<SpielerSort>("ende");
  const [sortAuf, setSortAuf] = useState(true);
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [tiefeSort, setTiefeSort] = useState<TiefeSort>("kader");
  const [tiefeAuf, setTiefeAuf] = useState(true);

  const spieler = bilanz?.spieler ?? [];
  const liste = useMemo(() => {
    const wert = (s: FormBilanzSpieler) =>
      sortKey === "name" ? s.name : sortKey === "eins" ? s.einsaetze : sortKey === "verl" ? s.verletzungsTage : s.formEnde;
    return [...spieler].sort((a, b) => {
      const x = wert(a);
      const y = wert(b);
      const d = typeof x === "string" ? x.localeCompare(y as string, "de") : (x as number) - (y as number);
      return (sortAuf ? d : -d) || a.name.localeCompare(b.name, "de");
    });
  }, [spieler, sortKey, sortAuf]);
  const aktiv = spieler.find((s) => s.playerId === gewaehlt) ?? liste[0] ?? null;

  const klickSort = (k: SpielerSort) => {
    if (k === sortKey) setSortAuf((a) => !a);
    else {
      setSortKey(k);
      setSortAuf(k === "ende" || k === "name");
    }
  };
  const klickTiefe = (k: TiefeSort) => {
    if (k === tiefeSort) setTiefeAuf((a) => !a);
    else {
      setTiefeSort(k);
      setTiefeAuf(k === "kader");
    }
  };

  // Reiter-Zeile wie auf allen Seiten: Wappen, Taktik, Form-Bilanz, dahinter die Kennzahlen.
  const kopf = (kacheln: React.ReactNode) => (
    <BcReiterZeile wappen={eigenesTeamId ? getStaticTeamLogoUrl(eigenesTeamId) ?? team?.logoPath ?? null : null} wappenAlt={team?.name}>
      <div className="fbz-reiter" {...tastenReiter()}>
        <TaktikReiter aktiv="formBilanz" onWahl={(id) => (id === "lineup" ? zurTaktik?.() : undefined)} />
      </div>
      {kacheln}
    </BcReiterZeile>
  );

  if (!bilanz || !bilanz.hatVerlauf || spieler.length === 0) {
    return (
      <section className="bc fbz" data-testid="form-bilanz" id="form-bilanz">
        {kopf(null)}
        <div className="fbz-leer" data-testid="form-bilanz-leer">
          <h3>Noch keine Form-Bilanz</h3>
          <p>
            Die Bilanz zerlegt den gebuchten Form-Verlauf der laufenden Saison. Er beginnt mit dem ersten gewerteten Spieltag; bis dahin gibt es nichts zu erklären.
          </p>
        </div>
      </section>
    );
  }

  const { eigen, liga } = bilanz;
  const teile = (t: FormTeile | undefined, k: FormUrsache) => t?.[k] ?? 0;
  // „Selbst gelenkt“ nur in Spielen, in denen ein Hebel gewirkt hat (ältere Spiele sehen aus wie vorher).
  const ursachen = FORM_URSACHEN.filter((u) => u.id !== "gelenkt" || teile(eigen.teileJeSpieler, u.id) !== 0 || teile(liga?.teileJeSpieler, u.id) !== 0);
  const ursachenZeilen = ursachen.map((u) => ({
    id: u.id,
    name: u.name,
    unter:
      u.id === "verletzung"
        ? `${eigen.verletzungsFaelleGesamt} ${eigen.verletzungsFaelleGesamt === 1 ? "Fall" : "Fälle"}, ${spieler.reduce((a, s) => a + s.verletzungsTage, 0)} Spieltage verletzt oder gesperrt`
        : u.id === "training"
          ? `${spieler.reduce((a, s) => a + s.ueberlastTage, 0)} Spieltage mit Abzug`
          : u.id === "erschoepfung"
            ? `${spieler.reduce((a, s) => a + s.bremsenErschoepfung, 0)} Einsätze gebremst`
            : u.id === "leistung"
              ? "Rang der Leistung minus erwarteter Rang"
              : u.id === "gelenkt"
                ? "Lieblingsdisziplin, Frische, Pause, Formwoche"
                : "mit und ohne Einsatz",
    w: teile(eigen.teileJeSpieler, u.id),
    liga: liga ? teile(liga.teileJeSpieler, u.id) : null,
  }));
  const maxUrsache = Math.max(40, ...ursachenZeilen.flatMap((r) => [Math.abs(r.w), Math.abs(r.liga ?? 0)]).map((v) => Math.ceil(v / 10) * 10));
  const restTeam = eigen.teileJeSpieler.rest;

  /* Satz in Klartext, nur aus den Zahlen dieses Teams. */
  const lw = teile(eigen.teileJeSpieler, "leistung");
  const ll = liga ? teile(liga.teileJeSpieler, "leistung") : null;
  const verlust = ursachenZeilen
    .filter((r) => r.id !== "leistung" && r.id !== "mitte" && r.w <= -2)
    .sort((a, b) => a.w - b.w)
    .slice(0, 2);
  const satz = (
    <>
      Gespielt habt ihr{" "}
      <b>{lw > 3 ? "besser als erwartet" : lw < -3 ? "schlechter als erwartet" : "so wie erwartet"}</b> ({vz(lw)}
      {ll != null ? `, Liga ${vz(ll)}` : ""}).{" "}
      {verlust.length > 0 ? (
        <>
          Die Form verloren habt ihr an{" "}
          {verlust.map((r, i) => (
            <span key={r.id}>
              {i > 0 ? " und " : ""}
              <b>{r.id === "verletzung" ? "Verletzungen" : r.id === "training" ? "zu hartem Training" : "Erschöpfung"}</b> ({vz(r.w)}
              {r.liga != null ? `, Liga ${vz(r.liga)}` : ""})
            </span>
          ))}
          . Der Zug zur Mitte gleicht einen Teil wieder aus.
        </>
      ) : (
        <>Verletzungen, Training und Erschöpfung haben die Form kaum gedrückt.</>
      )}
    </>
  );

  const v2 = bilanz.regel === "v2";
  const stufeEnde = formToStufe(eigen.formEnde);
  const kpiEnde = eigen.formEnde;

  const tiefe = [...bilanz.kadertiefe].sort((a, b) => {
    const w = (g: FormBilanzKadertiefe) =>
      tiefeSort === "kader" ? Number(g.id.split("-")[0]) : tiefeSort === "teams" ? g.teams : tiefeSort === "eins" ? g.einsaetzeJeSpieler : tiefeSort === "form" ? g.formMittel : g.verletzungsFaelleJeTeam;
    return tiefeAuf ? w(a) - w(b) : w(b) - w(a);
  });
  const kopfT = (k: TiefeSort, text: string, links = false) => (
    <th className={links ? "l" : ""}>
      <button type="button" className={tiefeSort === k ? "is-an" : ""} onClick={() => klickTiefe(k)}>
        {text}
        {tiefeSort === k ? (tiefeAuf ? " ▲" : " ▼") : ""}
      </button>
    </th>
  );
  const kopfS = (k: SpielerSort, text: string, rechts = false) => (
    <button type="button" className={`${sortKey === k ? "is-an" : ""}${rechts ? " r" : ""}`} onClick={() => klickSort(k)} data-testid={`form-bilanz-sort-${k}`}>
      {text}
      {sortKey === k ? (sortAuf ? " ▲" : " ▼") : ""}
    </button>
  );

  const tipps: Array<{ key: string; kopf: string; chip: string; chipKlasse: string; text: React.ReactNode }> = [];
  if (aktiv) {
    if (aktiv.teile.verletzung <= -10)
      tipps.push({
        key: "verl",
        kopf: "Verletzungen",
        chip: vz(aktiv.teile.verletzung),
        chipKlasse: "v",
        text: v2 ? (
          <>
            {aktiv.verletzungsFaelle} {aktiv.verletzungsFaelle === 1 ? "Verletzung" : "Verletzungen"}, {aktiv.verletzungsTage} Spieltage verletzt oder gesperrt. Seit Form-Regel v2 kostet <b>jede Verletzung einmal −10</b>; die Folgetage laufen wie Ruhetage zur Mitte.
          </>
        ) : (
          <>
            {aktiv.verletzungsTage} Spieltage mit Status verletzt oder in Erholung, je −10. Unter Form-Regel v1 kostet eine Verletzung <b>rund 30 Punkte</b>; v2 greift ab dem nächsten Saisonwechsel.
          </>
        ),
      });
    if (aktiv.teile.training <= -5)
      tipps.push({
        key: "train",
        kopf: "Training",
        chip: vz(aktiv.teile.training),
        chipKlasse: "u",
        text: (
          <>
            Trainingsstufe <b>{aktiv.trainingsStufe ?? "mittel"}</b>: an {aktiv.ueberlastTage} Spieltagen Formabzug wegen Überlastung. <b>Auf „leicht“</b>, solange die Erschöpfung über 50 liegt.
          </>
        ),
      });
    if (aktiv.einsaetze >= Math.max(3, Math.round(aktiv.tage * 0.75)))
      tipps.push({
        key: "rot",
        kopf: "Rotation",
        chip: `${aktiv.einsaetze} von ${aktiv.tage}`,
        chipKlasse: "",
        text: (
          <>
            Mehr Einsätze heißt mehr Erschöpfung und mehr Verletzungsrisiko. <b>Ein Spieltag Pause</b> zieht die Form nur 15 % zur Mitte, kostet also wenig.
          </>
        ),
      });
    if (aktiv.teile.leistung >= 20 && aktiv.leistung != null && aktiv.erwartung != null)
      tipps.push({
        key: "lauf",
        kopf: "Läuft",
        chip: vz(aktiv.teile.leistung),
        chipKlasse: "l",
        text: (
          <>
            Spielt klar über seiner Eignung (Leistung {Math.round(aktiv.leistung)} gegen Erwartung {Math.round(aktiv.erwartung)}). Einsetzen.
          </>
        ),
      });
  }

  return (
    <section className="bc fbz" data-testid="form-bilanz" id="form-bilanz">
      {kopf(
        <div className="fbz-kacheln" data-testid="form-bilanz-kopf">
          <BcReiterKachel titel="Form Ø Saison" wert={de(eigen.formMittel, 0)} wertNote={liga ? `Liga ${de(liga.formMittel, 0)}` : undefined} />
          <BcReiterKachel titel="Form am Ende" wert={<span className={stufeEnde < 0 ? "is-minus" : stufeEnde > 0 ? "plus" : undefined}>{de(kpiEnde, 0)}</span>} wertNote={liga ? `Liga ${de(liga.formEnde, 0)}` : undefined} />
          <BcReiterKachel titel="Spieltage mit ▼" wert={<span className={liga && eigen.anteilSchlecht > liga.anteilSchlecht + 0.03 ? "is-minus" : undefined}>{de(eigen.anteilSchlecht * 100, 0)} %</span>} wertNote={liga ? `Liga ${de(liga.anteilSchlecht * 100, 0)} %` : undefined} />
          <BcReiterKachel titel="Einsätze je Spieler" wert={de(eigen.einsaetzeJeSpieler)} wertNote={liga ? `Liga ${de(liga.einsaetzeJeSpieler)}` : undefined} />
        </div>,
      )}

      <div className="fbz-arbeit">
        <section className="fbz-pan" aria-label="Woher die Form kommt">
          <div className="fbz-pk">
            <h2>Woher die Form kommt</h2>
            <span className="hin">Formpunkte je Spieler, ganze Saison</span>
          </div>
          <div className="fbz-pb">
            <Balken zeilen={ursachenZeilen} max={maxUrsache} />
            {Math.abs(restTeam) >= 1 ? (
              <p className="fbz-rest" data-testid="form-bilanz-rest">
                Nicht zugeordnet (Rundung, Grenze 0 und 100): {vz(restTeam)} je Spieler.
              </p>
            ) : null}
            <div className="fbz-satz" data-testid="form-bilanz-satz">
              {satz}
            </div>
            <ul className="fbz-regeln" data-testid="form-bilanz-regeln">
              <li>
                <span className="n">1</span>
                <span>
                  <b>Leistung gegen Erwartung.</b> Jeder Einsatz zieht die Form 30 % Richtung Ziel: besser als die Eignung erwarten lässt → hoch, schlechter → runter.
                  {v2 ? " Die Erwartung ist die übliche Leistung bei dieser Eignung (ohne Zug zur Mitte)." : ""}
                </span>
              </li>
              <li>
                <span className="n">2</span>
                <span>
                  <b>Kein Einsatz</b> zieht 15 % zurück zur Mitte (50).
                </span>
              </li>
              <li>
                <span className="n">3</span>
                <span>
                  <b>Erschöpfung über 60</b> drückt das Ziel, bis −15 bei 100.
                </span>
              </li>
              <li>
                <span className="n">4</span>
                <span>
                  <b>Verletzung</b> −10 {v2 ? "einmal je Verletzung, am ersten gesperrten Spieltag" : "je Spieltag mit Status verletzt oder in Erholung (rund −30 je Verletzung)"}.
                </span>
              </li>
              <li>
                <span className="n">5</span>
                <span>
                  <b>Training „mittel“ oder „hart“</b> ab Erschöpfung 50 kostet 1 bis 3 Punkte je Spieltag, „leicht“ nichts.
                </span>
              </li>
            </ul>
          </div>
          <div className="fbz-leg">
            <span>
              <i style={{ background: "var(--bc-creme)" }} />
              Strich = Liga-Mittel ({bilanz.kiTeams} KI-Teams)
            </span>
            <span>Form-Regel {bilanz.regel}</span>
          </div>
        </section>

        <section className="fbz-pan fbz-pan-mitte" aria-label="Spieler">
          <div className="fbz-pk">
            <h2>Spieler</h2>
            <span className="hin">Kurve: {bilanz.spieltage} Spieltage · Punkt = Einsatz · rot = verletzt · gelb = Training zu hart</span>
          </div>
          <div className="fbz-th">
            <span />
            {kopfS("name", "Spieler")}
            <span>Training</span>
            {kopfS("eins", "Eins.", true)}
            {kopfS("verl", "Verl.", true)}
            <span>Form-Verlauf</span>
            {kopfS("ende", "Ende", true)}
            <span>Hauptgrund</span>
          </div>
          <div className="fbz-tl" data-testid="form-bilanz-liste">
            {liste.map((s) => {
              const f = klassenKartenfarbe(s.className);
              const ik = getClassIconSrc(s.className);
              const pl = gameState.players.find((p) => p.id === s.playerId);
              const st = formToStufe(s.formEnde);
              const g = hauptgrund(s);
              return (
                <button
                  key={s.playerId}
                  type="button"
                  className={`fbz-tz${aktiv?.playerId === s.playerId ? " gew" : ""}`}
                  style={{ ["--pc" as string]: f?.farbe ?? "var(--bc-leise)" }}
                  onClick={() => setGewaehlt(s.playerId)}
                  data-testid="form-bilanz-zeile"
                  data-player-id={s.playerId}
                >
                  <span className="por">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <SpielerLink id={s.playerId} als="span" className="durch-link"><img src={getPlayerPortraitBrowserUrl(s.playerId, pl?.portraitUrl, pl?.portraitPath) ?? undefined} alt="" loading="lazy" /></SpielerLink>
                  </span>
                  <span className="nmz">
                    <b><SpielerLink id={s.playerId} als="span">{s.name}</SpielerLink></b>
                    <span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {ik ? <img src={ik} alt="" /> : null}
                      <KlassenFarbTag className={s.className} mitAchse={false} />
                    </span>
                  </span>
                  <span className={`chip ${s.trainingsStufe === "hart" ? "hart" : ""}`}>{s.trainingsStufe ?? "–"}</span>
                  <span className="r bc-t">
                    {s.einsaetze}/{s.tage}
                  </span>
                  <span className={`r bc-t ${s.verletzungsTage ? "minus" : "null"}`}>{s.verletzungsTage || "–"}</span>
                  <Kurve tage={s.verlauf} />
                  <span className="fz">
                    <strong className={`bc-t ${st < 0 ? "minus" : st > 0 ? "plus" : ""}`}>{Math.round(s.formEnde)}</strong>
                    <small>
                      {FORM_STUFEN_ANZEIGE[st]} · Ø {Math.round(s.formMittel)}
                    </small>
                  </span>
                  <span>
                    <span className={`chip ${g.klasse}`}>{g.text}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="fbz-pan" aria-label="Was hilft">
          <div className="fbz-pk">
            <h2>Was hilft</h2>
            <span className="hin">{aktiv?.name ?? ""}</span>
          </div>
          <div className="fbz-pb fbz-det" data-testid="form-bilanz-detail">
            {aktiv ? (
              <>
                <h3><SpielerLink id={aktiv.playerId} als="span">{aktiv.name}</SpielerLink></h3>
                <div className="unter">
                  Form Ø <b className="bc-t">{de(aktiv.formMittel)}</b> · Ende <b className="bc-t">{de(aktiv.formEnde)}</b> {FORM_STUFEN_ANZEIGE[formToStufe(aktiv.formEnde)]}
                  {aktiv.leistung != null && aktiv.erwartung != null ? ` · Leistung ${Math.round(aktiv.leistung)} gegen Erwartung ${Math.round(aktiv.erwartung)}` : ""}
                </div>
                <Kurve tage={aktiv.verlauf} hoch />
                <Balken
                  zeilen={ursachen.map((u) => ({ id: u.id, name: KURZ[u.id], w: aktiv.teile[u.id] }))}
                  max={Math.max(90, ...ursachen.map((u) => Math.ceil(Math.abs(aktiv.teile[u.id]) / 10) * 10))}
                />
                <div className="fbz-hebel">
                  {tipps.map((t) => (
                    <div key={t.key} className="hb">
                      <div className="kopf">
                        <b>{t.kopf}</b>
                        <span className={`chip ${t.chipKlasse}`}>{t.chip}</span>
                      </div>
                      <p>{t.text}</p>
                    </div>
                  ))}
                  {bilanz.kadertiefe.length > 1 ? (
                    <div className="hb" data-testid="form-bilanz-kadertiefe">
                      <div className="kopf">
                        <b>Kadertiefe</b>
                        <span className="chip">Team</span>
                      </div>
                      <p>Mittel über alle Teams der Saison, gruppiert nach Kadergröße (nur Gruppenwerte, keine fremden Einzelzahlen):</p>
                      <table className="tab2">
                        <thead>
                          <tr>
                            {kopfT("kader", "Kader", true)}
                            {kopfT("teams", "Teams")}
                            {kopfT("eins", "Einsätze/Sp.")}
                            {kopfT("form", "Form Ø")}
                            {kopfT("verl", "Verl.-Fälle")}
                          </tr>
                        </thead>
                        <tbody>
                          {tiefe.map((g) => (
                            <tr key={g.id} className={g.eigen ? "du" : ""}>
                              <td>
                                {g.label}
                                {g.eigen ? " (ihr)" : ""}
                              </td>
                              <td className="bc-t">{g.teams}</td>
                              <td className="bc-t">{de(g.einsaetzeJeSpieler)}</td>
                              <td className="bc-t">{de(g.formMittel, 0)}</td>
                              <td className="bc-t">{de(g.verletzungsFaelleJeTeam)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </section>
      </div>
    </section>
  );
}
