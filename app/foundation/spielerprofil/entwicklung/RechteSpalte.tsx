"use client";

/** Rechte Spalte des Reiters Entwicklung (Entwurf §5): Verlauf der Saison, Alter, Potenzial, Was wäre wenn, Was es bringt. */
import { useState, type CSSProperties, type ReactNode } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { alterZukunftFuer, lernBand, wissenHerkunft } from "@/lib/alter/alter-wissen";
import { lebenslaufFuerSpieler, volkWerteFuer } from "@/lib/alter/lebenslauf";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { baueBereichsPotenzial } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { alterFaktor, nachwuchsSchub } from "@/lib/training/wachstums-formel";
import { nachwuchsSchubFuer } from "@/lib/resolve/nachwuchs-schub";
import { PotenzialTendenz } from "../PotenzialTendenz";
import { potenzialUnsicherFuer } from "@/lib/resolve/potenzial-unsicher";
import { spanneText } from "../stufen-anzeige";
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
  const st = (roh: number | null) => (roh == null ? null : modell.relativ(roh));
  const startSt = st(modell.staerkeStart);
  const staerken = saeulen.map((s) => st(s.staerke)).filter((w): w is number => w != null);
  const stMin = Math.min(...staerken, startSt ?? Infinity) - 0.4;
  const stMax = Math.max(...staerken, startSt ?? -Infinity) + 0.4;
  const yVon = (w: number) => 100 - ((w - stMin) / (stMax - stMin || 1)) * 100;
  const punkte = saeulen.map((s, i) => {
    const w = st(s.staerke);
    return w == null ? null : { x: ((i + 0.5) / saeulen.length) * 100, y: yVon(w), prognose: s.prognose, w };
  });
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
          <span><i className="is-ab" />Abbau (unter null)</span>
          <span><i className="is-st" />Stärke</span>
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
        <div className={`ew-vg${tief > 0 ? " hat-abbau" : ""}`} style={{ gridTemplateColumns: `repeat(${saeulen.length}, minmax(0, 1fr))` }}>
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
                      ["Stärke danach", de(st(s.staerke))],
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
          {/* Nulllinie (Chris, 31.12.): darüber Zuwachs, darunter hängt der Abbau. */}
          {tief > 0 ? (
            <span className="ew-null" style={{ top: `calc(var(--ew-oben) + ${1 - nullLinie / 100} * var(--ew-hoehe))` }} data-testid="entwicklung-verlauf-nulllinie">
              <b>0</b>
            </span>
          ) : null}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={linie(true)} className="ew-linie is-prognose" />
            <polyline points={linie(false)} className="ew-linie" />
          </svg>
          {startSt != null ? <span className="ew-marke" style={{ left: "2.5%", top: `calc(var(--ew-oben) + ${yVon(startSt) / 100} * var(--ew-hoehe))` }}>{de(startSt)}</span> : null}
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
  const volkSatz = gameState ? volkWerteFuer(gameState, data.playerId).satz : null;
  const klein = [wort, abbauText, volkSatz].filter(Boolean).join(" · ");

  // Die Säulen rechnen wie die Rechnung darunter, also mit Nachwuchs-Schub. In die Zukunft zählt die Talentart nicht (sie bleibt verborgen), nur die normale.
  const mitSchub = gameState != null && nachwuchsSchubFuer(gameState, null) === "neu";
  const schub = (a: number, talent: string) => (mitSchub ? nachwuchsSchub(a, talent) : 1);
  const saeule = (a: number) => {
    const vergangen = a <= alter;
    if (!ew.formel) return { mitte: 0.6, unten: null as number | null, oben: null as number | null };
    if (ew.eigen && vergangen) return { mitte: alterFaktor(a, lauf.verlauf, "normal") * schub(a, lauf.entwicklung), unten: null, oben: null };
    if (ew.eigen && zukunft) {
      const b = lernBand(zukunft.verlauf, a, zukunft.wissen.klarheit);
      const s = schub(a, "normal");
      return { mitte: b.mitte * s, unten: b.unten != null ? b.unten * s : null, oben: b.oben != null ? b.oben * s : null };
    }
    if (!ew.eigen && !vergangen) {
      const b = lernBand("regel", a, 0);
      const s = schub(a, "normal");
      return { mitte: b.mitte * s, unten: b.unten != null ? b.unten * s : null, oben: b.oben != null ? b.oben * s : null };
    }
    return { mitte: alterFaktor(a, "regel", "normal") * schub(a, "normal"), unten: null, oben: null };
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
              text={zukunftsBand && zukunft ? wissenHerkunft(zukunft.wissen) : ew.formel && !ew.eigen ? (zukunftsBand ? "So verläuft es im Schnitt. Wie es bei diesem Spieler weitergeht, ist offen." : "Bei fremden Spielern kennt man nur das Alter. Die Kurve zeigt den normalen Verlauf.") : undefined}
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
  const spannen = modell.spannen;
  const spanne = Boolean(modell.nebel || data.scoutSpannen);
  // Bereiche stehen wie im Überblick auf der Skala der Stärke, damit sie zur Zeile „Stärke“ passen.
  const rel = (w: number | null) => (w == null ? null : modell.staerkeRelativ(w));
  // UNSICHERES POTENZIAL: „Möglich“ je Bereich aus derselben Schätzspanne wie „Stärke“ (gestauchte Decken wie im Überblick), nie enger oder sicherer als sie.
  const unsicher = Boolean(modell.gameState && potenzialUnsicherFuer(modell.gameState) === "neu");
  const bereiche = unsicher ? sp.bereiche : baueBereichsPotenzial(data.attributeCeilingPreview);
  const bereichIds = ["pow", "spe", "men", "soc"] as const;
  type Zeile = { id: string; label: string; achse: string | null; heute: string; moeglich: string; balkenHeute: number | null; balkenHeuteBis: number | null; balkenMax: number | null; balkenMaxBis: number | null };
  const staerke: Zeile = spanne
    ? {
        id: "staerke",
        label: "Stärke",
        achse: null,
        heute: spannen?.staerke ? spanneText(spannen.staerke) : (modell.potenzialReiter.staerke ?? "?"),
        moeglich: spannen?.potenzial ? spanneText(spannen.potenzial) : (modell.potenzialReiter.potenzial ?? "?"),
        balkenHeute: spannen?.staerke?.von ?? null,
        balkenHeuteBis: spannen?.staerke?.bis ?? null,
        balkenMax: spannen?.potenzial?.von ?? null,
        balkenMaxBis: spannen?.potenzial?.bis ?? null,
      }
    : {
        id: "staerke",
        label: "Stärke",
        achse: null,
        heute: de(sp.staerke, 0),
        moeglich: sp.potenzial == null ? "–" : sp.potenzialBis != null ? `${de(sp.potenzial, 0)}–${de(sp.potenzialBis, 0)}` : de(sp.potenzial, 0),
        balkenHeute: sp.staerke,
        balkenHeuteBis: null,
        balkenMax: sp.potenzial,
        balkenMaxBis: sp.potenzialBis,
      };
  const jeBereich: Zeile[] = spanne
    ? bereichIds.map((id) => {
        const roh = spannen?.attributAchsen[id];
        // Wie im Überblick auf die Skala der Stärke gestreckt.
        const s = roh ? { ...roh, von: Math.round(modell.staerkeRelativ(roh.von)), bis: Math.round(modell.staerkeRelativ(roh.bis)) } : null;
        return { id, label: id.toUpperCase(), achse: id, heute: s ? spanneText(s) : "?", moeglich: "?", balkenHeute: s?.von ?? null, balkenHeuteBis: s?.bis ?? null, balkenMax: null, balkenMaxBis: null };
      })
    : bereiche.map((b) => {
        const heute = rel(b.heute);
        const max = rel(b.max);
        const bis = rel(b.maxBis);
        return { id: b.id, label: b.label, achse: b.id, heute: de(heute, 0), moeglich: max == null ? "–" : bis != null ? `${de(max, 0)}–${de(bis, 0)}` : de(max, 0), balkenHeute: heute, balkenHeuteBis: null, balkenMax: max, balkenMaxBis: bis };
      });
  const r = ew.rechnung;
  const klein = spanne ? "Spannen aus dem Scouting" : unsicher ? "Skala wie Stärke (Welt-Mitte 60), nicht die Attributwerte links" : r && r.potenzialWert != null ? `Potenzialbremse × ${de(r.potenzialHeute, 2)}` : "bis zur Obergrenze";
  return (
    <Panel titel="Potenzial" klein={klein} className="ew-potenzial" testId="entwicklung-potenzial">
      <div className="ew-pt">
        <span />
        <span />
        <span className="ew-kopfz">Jetzt</span>
        <span className="ew-kopfz">Möglich</span>
        {[staerke, ...jeBereich].map((z) => (
          <div key={z.id} className="ew-pt__z" style={z.achse ? ({ "--ax": `var(--spr-${z.achse})` } as CSSProperties) : undefined}>
            <span className={`ew-lab${z.achse ? " is-achse" : ""}`}>{z.label}</span>
            <span className="ew-spur">
              {z.balkenHeute != null && z.balkenHeuteBis == null ? <i className="alt" style={{ left: 0, width: `${px(z.balkenHeute)}%` }} /> : null}
              {z.balkenHeute != null && z.balkenHeuteBis != null ? <u className="band is-jetzt" style={{ left: `${px(z.balkenHeute)}%`, width: `${px(z.balkenHeuteBis) - px(z.balkenHeute)}%` }} /> : null}
              {z.balkenHeute != null && z.balkenHeuteBis == null && z.balkenMax != null && z.balkenMaxBis == null ? <i className="kommt" style={{ left: `${px(z.balkenHeute)}%`, width: `${Math.max(0, px(z.balkenMax) - px(z.balkenHeute))}%` }} /> : null}
              {z.balkenMax != null && z.balkenMaxBis == null ? <u style={{ left: `${px(z.balkenMax)}%` }} /> : null}
              {z.balkenMax != null && z.balkenMaxBis != null ? <u className="band" style={{ left: `${px(z.balkenMax)}%`, width: `${px(z.balkenMaxBis) - px(z.balkenMax)}%` }} /> : null}
            </span>
            <b>{z.heute}</b>
            <span className="ew-moe">{z.moeglich}</span>
          </div>
        ))}
      </div>
      <PotenzialTendenz gameState={modell.gameState} playerId={data.playerId} sichtbar={spanne ? Boolean(spannen?.potenzial || modell.potenzialReiter.potenzial) : sp.potenzial != null} ohneZahl={spanne} />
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
    <Panel titel="Was wäre, wenn" klein={modell.formel ? "Saison im Schnitt, nach Faktoren" : "Saison im Schnitt"} className="ew-waswaere" testId="entwicklung-was-waere">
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
