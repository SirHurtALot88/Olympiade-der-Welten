"use client";

/** Rechte Spalte des Reiters Entwicklung (Entwurf §5): Verlauf der Saison, Alter, Potenzial, Was wäre wenn, Was es bringt. */
import { useState, type CSSProperties, type ReactNode } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { alterZukunftFuer, lernBand, wissenHerkunft } from "@/lib/alter/alter-wissen";
import { lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { baueBereichsPotenzial } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { alterFaktor } from "@/lib/training/wachstums-formel";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { Panel, Tipp, de, ton, vz, type TippZeile } from "./bausteine";
import type { DisziplinZeile, EntwicklungsModell, WasWaereZeile } from "./entwicklung-modell";

/* ---------- Verlauf ---------- */

export function VerlaufSaison({ modell, data }: { modell: EntwicklungsModell; data: PlayerDetailDrawerData }) {
  const saeulen = modell.verlauf;
  const historie = (data.trainingHistoryRows ?? []).slice(-6).reverse();
  const hoch = Math.max(0.05, ...saeulen.map((s) => (s.training ?? 0) + s.dritte * (modell.formel ? 1 : 0) + Math.max(0, s.leistung)));
  const tief = Math.max(0, ...saeulen.map((s) => (modell.formel ? s.abbau : s.abbau) + Math.max(0, -s.leistung)));
  const gesamt = hoch + tief || 1;
  const nullLinie = (tief / gesamt) * 100;
  const staerken = saeulen.map((s) => s.staerke).filter((w): w is number => w != null);
  const stMin = Math.min(...staerken, modell.staerkeStart ?? Infinity) - 0.4;
  const stMax = Math.max(...staerken, modell.staerkeStart ?? -Infinity) + 0.4;
  const yVon = (w: number) => 100 - ((w - stMin) / (stMax - stMin || 1)) * 100;
  const punkte = saeulen.map((s, i) => (s.staerke == null ? null : { x: ((i + 0.5) / saeulen.length) * 100, y: yVon(s.staerke), prognose: s.prognose, w: s.staerke }));
  const linie = (nur: boolean) => {
    const p = punkte.filter((q): q is NonNullable<typeof q> => q != null && (nur ? true : !q.prognose));
    return p.map((q) => `${q.x},${q.y}`).join(" ");
  };
  const letzteGebucht = [...punkte].reverse().find((q) => q && !q.prognose) ?? null;
  const letzte = [...punkte].reverse().find((q) => q) ?? null;
  return (
    <Panel
      titel="Verlauf der Saison"
      className="ew-verlauf"
      testId="entwicklung-verlauf"
      klein={
        !modell.eigen ? null : <span className="ew-leg">
          <span><i className="is-t" />Training</span>
          <span><i className="is-l" />Leistung</span>
          {modell.formel ? <span><i className="is-g" />Grund</span> : null}
          <span><i className="is-ab" />Abbau</span>
          <span><i className="is-st" />Schnitt</span>
        </span>
      }
      rechts={
        <Tipp titel="Frühere Saisons" ausrichtung="rechts" zeilen={historie.map((z): TippZeile => [`${z.seasonId.replace(/^season-/i, "S")} · ${z.trainingClass ?? "–"} · ${z.trainingMode ?? "–"}`, vz(z.netSetpoints)])} text={historie.length === 0 ? "Noch kein abgeschlossenes Trainingsjahr." : "Attributpunkte netto je Saison."} className="ew-knopf" testId="spielerprofil-trainingsverlauf">
          Frühere Saisons
        </Tipp>
      }
    >
      {!modell.eigen || saeulen.length === 0 ? (
        <div className="ew-leer">{modell.eigen ? "Noch kein gebuchter Spieltag in dieser Saison." : "Den Trainingsverlauf eines fremden Spielers siehst du nicht."}</div>
      ) : (
        <div className="ew-vg" style={{ gridTemplateColumns: `repeat(${saeulen.length}, minmax(0, 1fr))` }}>
          {saeulen.map((s) => (
            <Tipp
              key={s.nummer}
              titel={`Spieltag ${s.nummer}${s.prognose ? " · Prognose" : ""}`}
              zeilen={
                s.training == null
                  ? []
                  : [
                      ["Training", vz(s.training, 2)],
                      ["Leistung", vz(s.leistung, 2)],
                      ...(modell.formel ? ([["Grundentwicklung", vz(s.dritte, 2)]] as TippZeile[]) : []),
                      ["Abbau", vz(-s.abbau, 2)],
                      ["Attribut-Schnitt danach", de(s.staerke)],
                    ]
              }
              text={s.training == null ? "Kein Training an diesem Spieltag." : undefined}
              className={`ew-s${s.prognose ? " is-offen" : ""}${s.heute ? " is-heute" : ""}`}
            >
              <span className="ew-raum">
                <span className="ew-oben" style={{ height: `${100 - nullLinie}%`, bottom: `${nullLinie}%` }}>
                  {s.training != null ? <i className="is-t" style={{ height: `${(s.training / hoch) * 100}%` }} /> : null}
                  {s.leistung > 0 ? <i className="is-l" style={{ height: `${(s.leistung / hoch) * 100}%` }} /> : null}
                  {modell.formel && s.dritte > 0 ? <i className="is-g" style={{ height: `${(s.dritte / hoch) * 100}%` }} /> : null}
                </span>
                {tief > 0 ? (
                  <span className="ew-unten" style={{ height: `${nullLinie}%` }}>
                    {s.leistung < 0 ? <i className="is-l" style={{ height: `${(-s.leistung / tief) * 100}%` }} /> : null}
                    {s.abbau > 0 ? <i className="is-ab" style={{ height: `${(s.abbau / tief) * 100}%` }} /> : null}
                  </span>
                ) : null}
              </span>
              <span className="ew-nr">{s.nummer}</span>
            </Tipp>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={linie(true)} className="ew-linie is-prognose" />
            <polyline points={linie(false)} className="ew-linie" />
          </svg>
          {modell.staerkeStart != null ? <span className="ew-marke" style={{ left: "2.5%", top: `calc(var(--ew-oben) + ${yVon(modell.staerkeStart) / 100} * var(--ew-hoehe))` }}>{de(modell.staerkeStart)}</span> : null}
          {letzteGebucht ? <span className="ew-marke is-gruen" style={{ left: `${letzteGebucht.x}%`, top: `calc(var(--ew-oben) + ${letzteGebucht.y / 100} * var(--ew-hoehe))` }}>{de(letzteGebucht.w)}</span> : null}
          {letzte && letzte.prognose ? <span className="ew-marke is-gruen" style={{ left: `${Math.min(96, letzte.x)}%`, top: `calc(var(--ew-oben) + ${letzte.y / 100} * var(--ew-hoehe))` }}>{de(letzte.w)}</span> : null}
        </div>
      )}
    </Panel>
  );
}

/* ---------- Alter ---------- */

const ALTER_VON = 18;
const ALTER_BIS = 36;
const ALTER_REIHE = Array.from({ length: ALTER_BIS - ALTER_VON + 1 }, (_, i) => ALTER_VON + i);

export function AlterTafel({ modell, ew, data }: { modell: SpielerprofilModell; ew: EntwicklungsModell; data: PlayerDetailDrawerData }) {
  const gameState = modell.gameState;
  const alter = modell.alter;
  const lauf = gameState ? lebenslaufFuerSpieler(gameState, data.playerId) : null;
  const zukunft = gameState && ew.eigen ? alterZukunftFuer(gameState, data.playerId) : null;
  if (alter == null || !lauf) {
    return (
      <Panel titel="Alter" className="ew-alter" testId="entwicklung-alter">
        <div className="ew-leer">In diesem Spielstand gibt es noch kein Alter.</div>
      </Panel>
    );
  }
  const wort = ew.eigen ? (modell.alterWorte.verlauf?.wort ?? null) : (modell.alterWorte.verlauf?.wort ?? null);
  const abbau = zukunft?.abbau ?? null;
  const abbauText = abbau ? (abbau.laeuft ? "Abbau läuft" : `Abbau etwa ab ${abbau.von} bis ${abbau.bis}`) : null;
  const klein = [wort, abbauText].filter(Boolean).join(" · ");

  const saeule = (a: number) => {
    const vergangen = a <= alter;
    if (!ew.formel) return { mitte: 0.6, unten: null as number | null, oben: null as number | null };
    if (ew.eigen && vergangen) return { mitte: alterFaktor(a, lauf.verlauf, "normal"), unten: null, oben: null };
    if (ew.eigen && zukunft) {
      const b = lernBand(zukunft.verlauf, a, zukunft.wissen.klarheit);
      return b;
    }
    return { mitte: alterFaktor(a, "regel", "normal"), unten: null, oben: null };
  };
  const werte = ALTER_REIHE.map(saeule);
  const max = Math.max(...werte.map((w) => w.oben ?? w.mitte), 0.1);
  const jetzt = werte[Math.max(0, Math.min(ALTER_REIHE.length - 1, alter - ALTER_VON))]!;

  return (
    <Panel titel="Alter" klein={klein} className="ew-alter" testId="entwicklung-alter">
      {!ew.formel ? <span className="ew-ak__leg">18–23 Wachstum · 24–29 Hochphase · rot: Abbau, geschätzt</span> : null}
      <div className="ew-ak">
        {ALTER_REIHE.map((a, i) => {
          const w = werte[i]!;
          const ich = a === Math.max(ALTER_VON, Math.min(ALTER_BIS, alter));
          const ab = abbau ? a >= abbau.mitte : a >= 30;
          const jung = !ew.formel && a <= 23;
          const zukunftsBand = w.oben != null;
          const phase = a <= 23 ? "Wachstum" : a <= 29 ? "Hochphase" : "Abbau";
          return (
            <Tipp
              key={a}
              titel={`${a} Jahre${ich ? " · heute" : ""}`}
              zeilen={
                !ew.formel
                  ? [["Phase", phase]]
                  : zukunftsBand
                    ? [["Altersfaktor etwa", `× ${de(w.unten, 2)} bis ${de(w.oben, 2)}`]]
                    : [[ew.eigen ? "Altersfaktor" : "Normaler Verlauf", `× ${de(w.mitte, 2)}`]]
              }
              text={zukunftsBand && zukunft ? wissenHerkunft(zukunft.wissen) : ew.formel && !ew.eigen ? "Bei fremden Spielern kennt man nur das Alter. Die Kurve zeigt den normalen Verlauf." : undefined}
              className={`ew-s${ich ? " is-ich" : ""}${ab ? " is-ab" : ""}${jung ? " is-jung" : ""}${zukunftsBand ? " is-zukunft" : ""}`}
            >
              <span className="ew-raum">
                {zukunftsBand ? <i className="ew-band" style={{ bottom: `${(w.unten! / max) * 100}%`, height: `${((w.oben! - w.unten!) / max) * 100}%` }} /> : null}
                <i className="ew-bar" style={{ height: `${(w.mitte / max) * 100}%` }} />
                {ich && ew.formel && ew.eigen ? <b style={{ bottom: `${(jetzt.mitte / max) * 100}%` }}>× {de(jetzt.mitte, 2)}</b> : null}
              </span>
              <span className="ew-nr">{a % 3 === 0 || ich ? a : " "}</span>
            </Tipp>
          );
        })}
      </div>
    </Panel>
  );
}

/* ---------- Potenzial ---------- */

const POT_VON = 20;
const POT_BIS = 100;
const px = (v: number) => Math.max(0, Math.min(100, ((v - POT_VON) / (POT_BIS - POT_VON)) * 100));

export function PotenzialTafel({ modell, ew, data }: { modell: SpielerprofilModell; ew: EntwicklungsModell; data: PlayerDetailDrawerData }) {
  const sp = modell.staerkePotenzial;
  const bereiche = baueBereichsPotenzial(data.attributeCeilingPreview);
  const zeilen: Array<{ id: string; label: string; achse: string | null; heute: number | null; max: number | null; bis: number | null }> = [
    { id: "staerke", label: "Stärke", achse: null, heute: sp.staerke, max: sp.potenzial, bis: sp.potenzialBis },
    ...bereiche.map((b) => ({ id: b.id, label: b.label, achse: b.id, heute: modell.nebel ? null : b.heute, max: b.max, bis: b.maxBis })),
  ];
  const spanne = modell.nebel || data.scoutSpannen;
  const r = ew.rechnung;
  const klein = spanne ? "Spanne aus dem Scouting" : r && r.potenzialWert != null ? `Potenzialbremse × ${de(r.potenzialHeute, 2)}` : "bis zur Obergrenze";
  return (
    <Panel titel="Potenzial" klein={klein} className="ew-potenzial" testId="entwicklung-potenzial">
      <div className="ew-pt">
        <span />
        <span />
        <span className="ew-kopfz">Jetzt</span>
        <span className="ew-kopfz">Möglich</span>
        {zeilen.map((z) => {
          const text = z.max == null ? "–" : z.bis != null ? `${de(z.max, 0)}–${de(z.bis, 0)}` : de(z.max, 0);
          const heute = z.id === "staerke" && spanne ? (modell.spannen?.staerke ? `${modell.spannen.staerke.von}–${modell.spannen.staerke.bis}` : modell.potenzialReiter.staerke) : z.heute != null ? de(z.heute, z.id === "staerke" ? 0 : 1) : "–";
          const moeglich = z.id === "staerke" && spanne ? (modell.potenzialReiter.potenzial ?? "?") : text;
          return (
            <div key={z.id} className="ew-pt__z" style={z.achse ? ({ "--ax": `var(--spr-${z.achse})` } as CSSProperties) : undefined}>
              <span className={`ew-lab${z.achse ? " is-achse" : ""}`}>{z.label}</span>
              <span className="ew-spur">
                {z.heute != null ? <i className="alt" style={{ left: 0, width: `${px(z.heute)}%` }} /> : null}
                {z.heute != null && z.max != null && z.bis == null ? <i className="kommt" style={{ left: `${px(z.heute)}%`, width: `${Math.max(0, px(z.max) - px(z.heute))}%` }} /> : null}
                {z.max != null && z.bis == null && !(z.id === "staerke" && spanne) ? <u style={{ left: `${px(z.max)}%` }} /> : null}
                {z.max != null && z.bis != null ? <u className="band" style={{ left: `${px(z.max)}%`, width: `${px(z.bis) - px(z.max)}%` }} /> : null}
              </span>
              <b>{heute}</b>
              <span className="ew-moe">{moeglich}</span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

/* ---------- Was wäre, wenn ---------- */

type Sortierung<K extends string> = { id: K; ab: boolean } | null;

function sortiert<T, K extends string>(zeilen: T[], s: Sortierung<K>, wert: (z: T, id: K) => number | string | null): T[] {
  if (!s) return zeilen;
  return [...zeilen].sort((a, b) => {
    const va = wert(a, s.id);
    const vb = wert(b, s.id);
    if (va == null) return vb == null ? 0 : 1;
    if (vb == null) return -1;
    const d = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "de");
    return s.ab ? -d : d;
  });
}

function Kopf<K extends string>({ spalten, s, setze }: { spalten: Array<{ id: K; name: ReactNode; li?: boolean }>; s: Sortierung<K>; setze: (s: Sortierung<K>) => void }) {
  return (
    <div className="ew-mz is-kopf">
      {spalten.map((sp) => (
        <button type="button" key={sp.id} className={`${sp.li ? "is-li" : ""}${s?.id === sp.id ? (s.ab ? " is-sort" : " is-sort is-hoch") : ""}`} onClick={() => setze(s?.id === sp.id ? { id: sp.id, ab: !s.ab } : { id: sp.id, ab: true })}>
          {sp.name}
        </button>
      ))}
    </div>
  );
}

type WW = "name" | "gesamt" | "training" | "leistung" | "dritte";

export function WasWaereTafel({ modell }: { modell: EntwicklungsModell }) {
  const [s, setze] = useState<Sortierung<WW>>(null);
  const zeilen = sortiert<WasWaereZeile, WW>(modell.wasWaere, s, (z, id) => (id === "name" ? z.name : z[id]));
  const spalten: Array<{ id: WW; name: ReactNode; li?: boolean }> = [
    { id: "name", name: modell.formel ? "Einsatz · Training" : "Intensität", li: true },
    { id: "gesamt", name: "Gesamt" },
    { id: "training", name: <><i className="ew-qs is-t" />Training</> },
    { id: "leistung", name: <><i className="ew-qs is-l" />Leistung</> },
    ...(modell.formel ? [{ id: "dritte" as WW, name: <><i className="ew-qs is-g" />Grund</> }] : []),
  ];
  return (
    <Panel titel="Was wäre, wenn" klein="Attribut-Schnitt je Saison" className="ew-waswaere" testId="entwicklung-was-waere">
      {!modell.eigen ? (
        <div className="ew-leer">Nur bei eigenen Spielern.</div>
      ) : zeilen.length === 0 ? (
        <div className="ew-leer">Ohne Trainingsziel gibt es keine Fälle.</div>
      ) : (
        <div className={`ew-mt is-ww${modell.formel ? "" : " is-alt"}`}>
          <Kopf spalten={spalten} s={s} setze={setze} />
          {zeilen.map((z) => (
            <div key={z.id} className={`ew-mz${z.laeuft ? " is-laeuft" : ""}`}>
              <Tipp titel={z.name} zeilen={[["Gesamt", vz(z.gesamt)], ["Training", vz(z.training)], ["Leistung", vz(z.leistung)], ...(modell.formel ? ([["Grundentwicklung", vz(z.dritte)]] as TippZeile[]) : []), ["Abbau", vz(-z.abbau)]]} text={z.erklaerung} ausrichtung="links" className="is-li">
                {z.name}
              </Tipp>
              <span className={`is-gesamt ${ton(z.gesamt)}`}>{vz(z.gesamt)}</span>
              <span>{de(z.training)}</span>
              <span>{de(z.leistung)}</span>
              {modell.formel ? <span>{de(z.dritte)}</span> : null}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/* ---------- Was es bringt ---------- */

type BZ = "name" | "start" | "jetzt" | "delta" | "rang";

export function BringtTafel({ modell }: { modell: EntwicklungsModell }) {
  const [s, setze] = useState<Sortierung<BZ>>(null);
  const zeilen = sortiert<DisziplinZeile, BZ>(modell.disziplinen, s, (z, id) => (id === "name" ? z.name : id === "rang" ? (z.rangJetzt == null ? null : -z.rangJetzt) : z[id]));
  return (
    <Panel titel="Was es bringt" klein="Eignung seit Saisonstart" className="ew-bringt" testId="entwicklung-was-es-bringt">
      {!modell.eigen ? (
        <div className="ew-leer">Nur bei eigenen Spielern.</div>
      ) : (
        <div className="ew-mt is-dz">
          <Kopf
            spalten={[
              { id: "name" as BZ, name: "Disziplin", li: true },
              { id: "start" as BZ, name: "Start" },
              { id: "jetzt" as BZ, name: "Jetzt" },
              { id: "delta" as BZ, name: "±" },
              { id: "rang" as BZ, name: "im Kader" },
            ]}
            s={s}
            setze={setze}
          />
          {zeilen.map((z) => (
            <div key={z.id} className="ew-mz">
              <span className="is-li">
                <DisziplinIkon disciplineId={z.id} label={z.name} size="1.2em" />
                {z.name}
              </span>
              <span>{de(z.start)}</span>
              <span>
                <b>{de(z.jetzt)}</b>
              </span>
              <span className={ton(z.delta)}>{vz(z.delta)}</span>
              <span>
                {z.rangJetzt == null ? "–" : z.rangStart != null && z.rangStart !== z.rangJetzt ? (
                  <>
                    Nr. {z.rangStart} <i className="ew-pfeil">▸</i> <b>{z.rangJetzt}</b>
                  </>
                ) : (
                  <b>Nr. {z.rangJetzt}</b>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
