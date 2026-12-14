"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

import { de1, type HudZfEinblender, type HudZfEintrag, type HudZfStand } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";

/**
 * ZEITFAHR-ANZEIGE, SCHEIBEN 2 UND 3 (14.12., Entwurf docs/design/zeitfahren-anzeige-13-12.md 3.4 bis 3.6, Mockup public/mockups/zeitfahren-anzeige-13-12.html):
 * Einblender für Rennmomente, Balken „gegen die Uhr“, Gesamttabelle (Tab, Regie, Endstand) mit der Kette im Endstand.
 * Reine Anzeige: alle Zahlen kommen fertig aus der Engine (`stand.zf`), nichts wird hier gerechnet außer Summen zur Beschriftung.
 */

export function zfZeitText(sek: number): string {
  const m = Math.floor(sek / 60);
  const r = sek - m * 60;
  return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1).replace(".", ",")}`;
}

const ART_KLASSE: Record<HudZfEinblender["art"], string> = { zz: "zz", best: "best", knapp: "knapp", letzter: "letzter", fest: "fest" };

/** Einblender eines Rennmoments (oben in der Mitte unter dem Rangband). */
export function ZfEinblenderKarte({ e, portrait, teamKurz }: { e: HudZfEinblender; portrait: ReactNode; teamKurz: string }) {
  const [erste, ...rest] = e.zeilen;
  const gross = e.art === "letzter" || e.art === "fest";
  return (
    <div className={`hud zfeinb auf ${ART_KLASSE[e.art]} ${e.seite ? "g" : ""}`} data-testid="arena-zf-einblender" data-art={e.art} key={e.id}>
      {portrait}
      <div className="zfe-text">
        <h4>
          {e.kopf}
          {!gross && erste ? <> · <b className="t">{erste[1]}</b></> : null}
        </h4>
        <p>{e.titel}{gross ? null : <small> · {teamKurz}</small>}</p>
      </div>
      <dl className="zfe-zeilen">
        {(gross ? e.zeilen : rest).map(([l, r], i) => (
          <div key={i}>
            <dt>{l}</dt>
            <dd className="t">{r}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** „Gegen die Uhr“: liegt der Fahrende vor oder hinter der Bestzeit, solange der Geist mitläuft. */
export function ZfGegenDieUhr({ n, abstand, fahrer, zeit }: { n: string; abstand: number | null; fahrer: string | null; zeit: number }) {
  const vor = abstand != null && abstand < 0;
  const breite = abstand == null ? 50 : Math.max(6, Math.min(94, 50 + (abstand / 3) * 44));
  return (
    <div className="hud zfuhr glas" data-testid="arena-zf-gegen-die-uhr">
      <span className="zfu-k">Gegen die Uhr</span>
      <span className="zfu-bar" aria-hidden="true">
        <i className={vor ? "vor" : "nach"} style={{ left: vor ? `${breite}%` : "50%", width: `${Math.abs(breite - 50)}%` }} />
        <u />
      </span>
      <span className="zfu-t">
        {fahrer ? <b>{fahrer}</b> : null}
        {abstand == null ? " liegt noch ohne Hochrechnung" : <> liegt <b className={`t ${vor ? "zf-vor" : "zf-nach"}`}>{de1(Math.abs(abstand))} s {vor ? "vor" : "hinter"}</b></>} der Bestzeit von <b>{n}</b> ({zfZeitText(zeit)}). Der Geist läuft mit.
      </span>
    </div>
  );
}

type TabellenProps = {
  zf: HudZfStand;
  /** Teamnamen und Kürzel je Seite. */
  teamName: [string, string];
  teamKurz: [string, string];
  portrait: (n: string, seite: number) => ReactNode;
  impact: (n: string, seite: number) => number | null;
  /** Endstand: ohne „kursiv = Hochrechnung“, optional mit Kette darüber. */
  ende?: boolean;
  kette?: ReactNode;
  titel?: ReactNode;
  tab?: boolean;
};

function Zelle({ v, kursiv }: { v: string; kursiv?: boolean }) {
  return <span className={`t ${kursiv ? "k" : ""}`}>{v}</span>;
}

/** Gesamttabelle des Zeitfahrens: Platz, Fahrer, Messpunkte, Zeit, Abstände, Punkte, Impact, darunter je Team die Rechnung. */
export function ZfGesamtTabelle({ zf, teamName, teamKurz, portrait, impact, ende, kette, titel, tab }: TabellenProps) {
  const imZiel = zf.reihe.filter((r) => r.art === "ziel").length;
  // Alle Tabellen sind sortierbar (Klick auf die Spalte); Standard ist der Platz, Rang 1 zuerst.
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 }>({ k: "pl", dir: 1 });
  const wert = (r: HudZfEintrag, k: string): number | string => {
    switch (k) {
      case "fa": return r.n;
      case "tm": return r.seite;
      case "nr": return r.nr;
      case "m1": return r.mp[0] ?? 1e9;
      case "m2": return r.mp[1] ?? 1e9;
      case "zt": return r.zeit ?? 1e9;
      case "ze": return r.zumErsten ?? 1e9;
      case "zv": return r.zumVorder ?? 1e9;
      case "pu": return r.punkte;
      case "im": return impact(r.n, r.seite) ?? -1;
      default: return r.platz ?? 1e9;
    }
  };
  const reihe = [...zf.reihe].sort((a, b) => {
    const x = wert(a, sort.k), y = wert(b, sort.k);
    const c = typeof x === "string" || typeof y === "string" ? String(x).localeCompare(String(y), "de") : x - y;
    return (c || (a.platz ?? 99) - (b.platz ?? 99)) * (c ? sort.dir : 1);
  });
  const kopf = (k: string, text: string, standardAb = 1 as 1 | -1) => (
    <span key={k} className={sort.k === k ? "so" : ""} data-so={k} onClick={() => setSort((alt) => (alt.k === k ? { k, dir: (alt.dir * -1) as 1 | -1 } : { k, dir: standardAb }))} title="Klick sortiert die Spalte">
      {text}
      {sort.k === k ? (sort.dir > 0 ? " ▲" : " ▼") : ""}
    </span>
  );
  const spalten = "calc(2.2*var(--r)) minmax(0,1.9fr) calc(3.6*var(--r)) calc(4*var(--r)) repeat(2,calc(5*var(--r))) calc(5.6*var(--r)) calc(5*var(--r)) calc(5.4*var(--r)) calc(4.6*var(--r)) calc(3.6*var(--r))";
  const bester = (k: number) => zf.mpBest[k]?.zeit ?? null;
  const summe = (seite: number) => zf.reihe.filter((r) => r.seite === seite).sort((a, b) => b.punkte - a.punkte);
  const zeile = (r: HudZfEintrag) => {
    const imp = impact(r.n, r.seite);
    const mp = (k: number) => {
      const t = r.mp[k] ?? null;
      if (t == null) return <Zelle v="–" />;
      const b = bester(k);
      return (
        <span className="t">
          {zfZeitText(t)}
          {b != null && Math.abs(t - b) < 0.05 ? <i className="pkt" title="beste Zeit an diesem Messpunkt" /> : null}
        </span>
      );
    };
    const hoch = r.art === "faehrt";
    return (
      <div key={`${r.seite}|${r.n}`} className={`zt-z ${r.seite ? "g" : ""} ${r.fokus ? "fokus" : ""} ${r.art}`} data-testid="arena-zf-tabelle-zeile">
        <span className="t pl">{r.platz ?? "–"}</span>
        <span className="fa">
          {portrait(r.n, r.seite)}
          <b>{r.n}</b>
        </span>
        <span className={`tm ${r.seite ? "g" : ""}`}>{teamKurz[r.seite]}</span>
        <Zelle v={String(r.nr)} />
        {mp(0)}
        {mp(1)}
        <Zelle v={r.zeit == null ? (r.art === "wartet" ? "Rampe" : "–") : `${hoch ? "~" : ""}${zfZeitText(r.zeit)}`} kursiv={hoch} />
        <Zelle v={r.zumErsten == null ? "–" : r.zumErsten === 0 ? "–" : `+${de1(r.zumErsten)}`} />
        <Zelle v={r.zumVorder == null ? "" : `+${de1(r.zumVorder)}`} />
        <Zelle v={`${r.platz ? "" : "~"}${de1(r.punkte)}`} kursiv={hoch || !r.platz} />
        <Zelle v={imp == null ? "–" : de1(imp)} />
      </div>
    );
  };
  return (
    <div className={`zftab-i ${ende ? "ende" : ""}`} data-testid="arena-zf-tabelle" style={{ ["--zfs" as string]: spalten } as CSSProperties}>
      <div className="zt-k">
        <h3>{titel ?? "Gesamttabelle"}</h3>
        <small>
          {imZiel} von {zf.reihe.length} im Ziel{ende ? "" : " · kursiv = Hochrechnung"}
        </small>
        <span className="x" />
        {tab ? <kbd>Tab</kbd> : null}
      </div>
      {kette}
      <div className="zt-kopf">
        {kopf("pl", "Pl.")}
        {kopf("fa", "Fahrer")}
        {kopf("tm", "Team")}
        {kopf("nr", "Start-Nr.")}
        {kopf("m1", "Messpunkt 1")}
        {kopf("m2", "Messpunkt 2")}
        {kopf("zt", "Zeit")}
        {kopf("ze", "Zum Ersten")}
        {kopf("zv", "Zum Vordermann")}
        {kopf("pu", "Punkte", -1)}
        {kopf("im", "Impact", -1)}
      </div>
      <div className="zt-liste">{reihe.map(zeile)}</div>
      <div className="zt-teams">
        {([0, 1] as const).map((s) => (
          <div key={s} className={`zt-team ${s ? "g" : ""}`}>
            <b>{teamName[s]}</b>
            <strong className="t">{de1(zf.seiten[s])}</strong>
            <span className="t">= {summe(s).map((r) => de1(r.punkte)).join(" + ")}</span>
          </div>
        ))}
      </div>
      <p className="zt-erkl">
        So wird gerechnet: Der Platz bringt die Punkte (Platz 1 = {zf.reihe.length}, letzter Platz = 1). Ein Fünftel davon hängt am Zeitabstand: wer dicht am Vordermann bleibt, verliert weniger als einen ganzen Punkt, wer weit zurückliegt, mehr. Der Punkt <i className="pkt" /> = beste Zeit an diesem Messpunkt.
        {ende ? " Der Sieg in einer Disziplin mit sechs Plätzen bringt 3 Liga-Punkte." : " Solange jemand fährt, ist der Team-Score ein Zwischenstand."}
      </p>
    </div>
  );
}

/** Die sechs Felder der Kette im Endstand: Zeit, Platz, Punkte, Team-Score, Ergebnis, Liga. */
export function ZfEndKette({ felder }: { felder: Array<{ nr: number; kopf: string; text: string; hell?: boolean }> }) {
  return (
    <div className="zt-kette" data-testid="arena-zf-kette">
      {felder.map((f) => (
        <div key={f.nr} className={f.hell ? "hell" : ""}>
          <small>
            {f.nr} · {f.kopf}
          </small>
          <b>{f.text}</b>
        </div>
      ))}
    </div>
  );
}
