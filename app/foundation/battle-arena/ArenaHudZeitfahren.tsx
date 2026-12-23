"use client";

import { Fragment, useState, type CSSProperties, type ReactNode } from "react";

import { de1, type HudZfEinblender, type HudZfRolle, type HudZfEintrag, type HudZfEtappe, type HudZfGruppe, type HudZfRundfahrt, type HudZfStand, type HudZfTafel } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";

/**
 * ZEITFAHR-ANZEIGE, SCHEIBEN 2 UND 3 (14.12., Entwurf docs/design/zeitfahren-anzeige-13-12.md 3.4 bis 3.6, Mockup public/mockups/zeitfahren-anzeige-13-12.html):
 * Einblender für Rennmomente, Balken „gegen die Uhr“, Gesamttabelle (Tab, Regie, Endstand) mit der Kette im Endstand.
 * Reine Anzeige: alle Zahlen kommen fertig aus der Engine (`stand.zf`), nichts wird hier gerechnet außer Summen zur Beschriftung.
 */

export function zfZeitText(sek: number): string {
  const zehntel = Math.round(sek * 10) / 10;
  const m = Math.floor(zehntel / 60);
  const r = zehntel - m * 60;
  return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1).replace(".", ",")}`;
}

export const ZF_ROLLEN_FARBE = { kap: "#f2c230", berg: "#e5534b", sprint: "#4cc36a", spez: "#ffffff" } as const;

/** Name mit farbigem Rahmen links und rechts (Chris 14.12.): Kapitän gelb, Bergfahrer rot, Sprinter grün, Spezialist für schlechten Untergrund weiß. Ohne Rolle nur der Name. */
export function ZfName({ n, rolle, klasse, pers }: { n: string; rolle?: HudZfRolle | null; klasse?: string; pers?: string }) {
  if (!rolle || (!rolle.kap && !rolle.typ)) return <b className={klasse} title={pers ? `Typ: ${pers}` : undefined}>{n}</b>;
  const typFarbe = rolle.typ ? ZF_ROLLEN_FARBE[rolle.typ] : null;
  const links = rolle.kap ? ZF_ROLLEN_FARBE.kap : typFarbe;
  const rechts = typFarbe ?? ZF_ROLLEN_FARBE.kap;
  const text = [rolle.kap ? "Kapitän" : null, rolle.typ === "berg" ? "Bergfahrer" : rolle.typ === "sprint" ? "Sprinter" : rolle.typ === "spez" ? "Spezialist für schlechten Untergrund" : null, pers ? `Typ: ${pers}` : null].filter(Boolean).join(" · ");
  return (
    <b className={`zfn ${klasse ?? ""}`} style={{ ["--rl" as string]: links, ["--rr" as string]: rechts } as CSSProperties} title={text} data-testid="arena-zf-rahmen" data-rolle={`${rolle.kap ? "kap" : ""}${rolle.kap && rolle.typ ? "+" : ""}${rolle.typ ?? ""}`}>
      {n}
    </b>
  );
}

const ART_KLASSE: Record<HudZfEinblender["art"], string> = { zz: "zz", best: "best", knapp: "knapp", letzter: "letzter", fest: "fest", angriff: "angriff", freund: "freund", rivale: "rivale", schiri: "schiri" };

/** Einblender eines Rennmoments (oben in der Mitte unter dem Rangband). */
export function ZfEinblenderKarte({ e, portrait, teamKurz }: { e: HudZfEinblender; portrait: ReactNode; teamKurz: string }) {
  const [erste, ...rest] = e.zeilen;
  const gross = e.art === "letzter" || e.art === "fest";
  return (
    <div className={`hud zfeinb auf ${ART_KLASSE[e.art]} ${e.seite ? "g" : ""}`} data-testid="arena-zf-einblender" data-art={e.art} key={e.id} title={e.zeilen.map(([l, r]) => `${l}: ${r}`).join(" · ")}>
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
      <span className="zfu-t" title="Der Geist der Bestzeit läuft mit.">
        {fahrer ? <b>{fahrer}</b> : null}
        {abstand == null ? " liegt noch ohne Hochrechnung" : <> liegt <b className={`t ${vor ? "zf-vor" : "zf-nach"}`}>{de1(Math.abs(abstand))} s {vor ? "vor" : "hinter"}</b></>} der Bestzeit von <b>{n}</b> ({zfZeitText(zeit)})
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

function Zelle({ v, kursiv, gleich }: { v: string; kursiv?: boolean; gleich?: string }) {
  return (
    <span className={`t ${kursiv ? "k" : ""}`} title={gleich ? `Zeitgleich mit ${gleich}` : undefined}>
      {v}
      {gleich ? <i className="zgl" aria-label="zeitgleich">=</i> : null}
    </span>
  );
}

/** Wer ist in dieser Etappe auf die Zehntel zeitgleich mit `r`? (Anzeige: die Zeit steht auf eine Zehntelsekunde gerundet, die Wertung entscheidet genauer.) Leer = niemand. */
export function zfZeitgleichMit(reihe: HudZfEintrag[], r: HudZfEintrag, k: number, laufend: number | null): string[] {
  const t = r.etappen?.[k];
  if (t == null) return [];
  const text = zfZeitText(t);
  // In der Etappe, die gerade läuft, zählen nur echte Zielzeiten (keine Hochrechnung)
  return reihe.filter((o) => o !== r && o.etappen?.[k] != null && (laufend !== k + 1 || o.art === "ziel") && zfZeitText(o.etappen[k]!) === text).map((o) => o.n);
}

/** Gesamttabelle des Zeitfahrens: Platz, Fahrer, Messpunkte, Zeit, Abstände, Punkte, Impact, darunter je Team die Rechnung. */
export function ZfGesamtTabelle({ zf, teamName, teamKurz, portrait, impact, ende, kette, titel, tab }: TabellenProps) {
  const imZiel = zf.reihe.filter((r) => r.art === "ziel").length;
  const rf = zf.rundfahrt ?? null;
  // Alle Tabellen sind sortierbar (Klick auf die Spalte); Standard ist der Platz, Rang 1 zuerst.
  const [sort, setSort] = useState<{ k: string; dir: 1 | -1 }>({ k: "pl", dir: 1 });
  const wert = (r: HudZfEintrag, k: string): number | string => {
    switch (k) {
      case "fa": return r.n;
      case "tm": return r.seite;
      case "nr": return rf ? (r.etappen?.[0] ?? 1e9) : r.nr;
      case "m1": return rf ? (r.etappen?.[1] ?? 1e9) : (r.mp[0] ?? 1e9);
      case "m2": return rf ? (r.etappen?.[2] ?? 1e9) : (r.mp[1] ?? 1e9);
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
    const etappe = (k: number) => {
      const t = r.etappen?.[k] ?? null;
      return t == null ? "–" : `${hoch && rf?.etappe === k + 1 ? "~" : ""}${zfZeitText(t)}`;
    };
    // Gleichstand (Zehntel) in einer gelaufenen Etappe: kleine Marke „=“, Hover nennt den Namen; nur nach dem Ziel, nie bei Hochrechnung
    const gleichMit = (k: number) => (r.art === "ziel" || (rf && rf.etappe > k + 1) ? zfZeitgleichMit(zf.reihe, r, k, rf?.etappe ?? null).join(" und ") : "");
    return (
      <div key={`${r.seite}|${r.n}`} className={`zt-z ${r.seite ? "g" : ""} ${r.fokus ? "fokus" : ""} ${r.art}`} data-testid="arena-zf-tabelle-zeile">
        <span className="t pl">{r.platz ?? "–"}</span>
        <span className="fa">
          {portrait(r.n, r.seite)}
          <ZfName n={r.n} rolle={r.rolle} pers={r.pers} />
        </span>
        <span className={`tm ${r.seite ? "g" : ""}`}>{teamKurz[r.seite]}</span>
        {rf ? <Zelle v={etappe(0)} kursiv={rf.etappe === 1 && hoch} gleich={gleichMit(0)} /> : <Zelle v={String(r.nr)} />}
        {rf ? <Zelle v={etappe(1)} kursiv={rf.etappe === 2 && hoch} gleich={gleichMit(1)} /> : mp(0)}
        {rf ? <Zelle v={etappe(2)} kursiv={rf.etappe === 3 && hoch} gleich={gleichMit(2)} /> : mp(1)}
        <Zelle v={r.zeit == null ? (r.art === "wartet" ? "Rampe" : rf?.offen ? "offen" : "–") : `${hoch ? "~" : ""}${zfZeitText(r.zeit)}`} kursiv={hoch} />
        <Zelle v={r.zumErsten == null ? "–" : r.zumErsten === 0 ? "–" : `+${de1(r.zumErsten)}`} />
        <Zelle v={r.zumVorder == null ? "" : `+${de1(r.zumVorder)}`} />
        <Zelle v={`${r.platz ? "" : "~"}${de1(r.punkte)}`} kursiv={hoch || !r.platz} />
        <Zelle v={imp == null ? "–" : de1(imp)} />
      </div>
    );
  };
  // Erklaersatz nur noch als Hover (HUD-Runde 1, Punkt 5): kein Dauertext im Bild.
  const erklText = `${
    rf
      ? `So wird gerechnet: Es zählt die Gesamtzeit aller drei Etappen, ohne Bonussekunden. Ihr Platz bringt die Punkte (Platz 1 = ${zf.reihe.length}, letzter Platz = 1), ein Fünftel davon hängt am Zeitabstand. Ein Etappensieg ist nur eine Ehrung und bringt keine Punkte. Ein „=“ hinter einer Zeit heißt: auf die Zehntelsekunde zeitgleich, die Reihenfolge entscheidet die genauere Zeit.${rf.offen ? " Noch ist nichts gelaufen: die Gesamtwertung ist offen." : ""}`
      : `So wird gerechnet: Der Platz bringt die Punkte (Platz 1 = ${zf.reihe.length}, letzter Platz = 1). Ein Fünftel davon hängt am Zeitabstand: wer dicht am Vordermann bleibt, verliert weniger als einen ganzen Punkt, wer weit zurückliegt, mehr. Der Punkt in der Zeile ist die beste Zeit an diesem Messpunkt.`
  }${ende ? " Der Sieg in einer Disziplin mit sechs Plätzen bringt 3 Liga-Punkte." : " Solange jemand fährt, ist der Team-Score ein Zwischenstand."}`;
  return (
    <div className={`zftab-i ${ende ? "ende" : ""}`} data-testid="arena-zf-tabelle" style={{ ["--zfs" as string]: spalten } as CSSProperties}>
      <div className="zt-k">
        <h3>{titel ?? "Gesamttabelle"}</h3>
        <small title={ende ? undefined : "Kursiv = Hochrechnung"}>
          {imZiel} von {zf.reihe.length} im Ziel
        </small>
        <span className="x" />
        {tab ? <kbd>Tab</kbd> : null}
      </div>
      {kette}
      <div className="zt-kopf">
        {kopf("pl", "Pl.")}
        {kopf("fa", "Fahrer")}
        {kopf("tm", "Team")}
        {kopf("nr", rf ? "Etappe 1" : "Start-Nr.")}
        {kopf("m1", rf ? "Etappe 2" : "Messpunkt 1")}
        {kopf("m2", rf ? "Etappe 3" : "Messpunkt 2")}
        {kopf("zt", rf ? "Gesamtzeit" : "Zeit")}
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
      <p className="zt-erkl" title={erklText} tabIndex={0}>
        <i>i</i> So wird gerechnet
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

/* ====================================================================================================================
 * RUNDFAHRT, ANZEIGE R2 (14.12., docs/design/zeitfahren-rundfahrt-14-12.md Abschnitt 2a und R2, Mockup public/mockups/zeitfahren-rundfahrt-14-12.html Szene „tafel“):
 * „Etappe x von 3“, die drei Etappen als Leiste, die Etappentafel zwischen den Etappen und der Endstand mit Gesamtzeit und Etappensiegern.
 * Reine Anzeige: alle Zahlen kommen fertig aus der Engine (`stand.zf.rundfahrt`, arena-engine/61-12). Etappensieg ist nur eine Ehrung, keine Punkte (Chris, 14.12.).
 * ==================================================================================================================== */

const GEBIET_NAME: Record<string, string> = { hoellenschlund: "Höllenschlund", frostpass: "Frostpass", wuestenpfad: "Wüstenpfad", moorwald: "Moorwald" };
const TYP_NAME: Record<string, string> = { klassisch: "Klassisch", flach: "Flach", bergig: "Bergig", kopfstein: "Kopfstein", dirt: "Dirt" };
const gebietName = (g: string) => GEBIET_NAME[g] ?? g;
const typName = (t: string) => TYP_NAME[t] ?? t;
/** „Zeitfahren · Frostpass“ bzw. „Bergig · Moorwald“: die Art zuerst, wenn es das Zeitfahren ist, sonst der Belag. */
export function zfEtappeKurz(e: { art: string; typ: string; gebiet: string }): string {
  return `${e.art === "zeitfahren" ? "Zeitfahren" : typName(e.typ)} · ${gebietName(e.gebiet)}`;
}
/** Satz zum Profil einer Etappe: „zwei Berge, ein Hügel, Bergankunft“. */
export function zfProfilText(e: HudZfEtappe): string {
  const z = (n: number, eins: string, viele: string) => (n === 1 ? `ein ${eins}` : `${n} ${viele}`);
  if (e.typ === "bergig") {
    const teile = [e.berge ? z(e.berge, "Berg", "Berge") : "", e.huegel ? z(e.huegel, "Hügel", "Hügel") : ""].filter(Boolean);
    return `${teile.join(", ")}${e.bergankunft ? ", Bergankunft" : e.abfahrtZiel ? ", Abfahrt ins Ziel" : ""}`;
  }
  if (e.typ === "flach") return "flach, auf Tempo";
  if (e.typ === "kopfstein") return "Kopfsteinpflaster, wellig";
  if (e.typ === "dirt") return "Dirt, Staub und Schotter";
  return "Hügel und Brücke";
}

/** „Etappe 2 von 3“ mit den drei Etappen davor, darauf und danach. Sitzt im Wertungsband des Standes. */
export function ZfEtappenLeiste({ rf }: { rf: HudZfRundfahrt }) {
  // Solange die Etappentafel steht, ist die Engine schon bei der nächsten Etappe, die Tafel spricht aber von der gelaufenen: die Leiste folgt der Tafel (Etappenwechsel ohne Versatz zwischen Text und Bild).
  const tafel = rf.tafel;
  const nr = tafel ? tafel.nr : rf.etappe;
  const stufe = (e: { nr: number; stufe?: "fertig" | "laeuft" | "offen" }) => (tafel ? (e.nr <= tafel.nr ? "fertig" : "offen") : e.stufe ?? "offen");
  return (
    <span className="zfrf" data-testid="arena-zf-etappenleiste" title={rf.modus === "solo" ? "Es zählen die Punkte: Platz 1 bekommt 12, Platz 12 einen Punkt." : "Es zählt die Gesamtzeit aller Etappen. Wer im Feld zusammen ins Ziel kommt, hat die gleiche Zeit."}>
      <b className="zfrf-x">Etappe {nr} von {rf.von}{tafel ? " · gelaufen" : ""}</b>
      {rf.modus ? <b className="zfrf-m" data-testid="arena-zf-modus">{rf.modus === "solo" ? "Solo" : "Team"}</b> : null}
      {rf.satz.map((e) => (
        <span key={e.nr} className={`zfrf-e ${stufe(e)}`} title={`Etappe ${e.nr}: ${zfEtappeKurz(e)} · ${zfProfilText(e)}`}>
          <i>{e.nr}</i>
          {zfEtappeKurz(e)}
        </span>
      ))}
    </span>
  );
}

/** Kleines Höhenprofil der nächsten Etappe (Metern, 300×64); ohne Berge eine ruhige Linie, damit der Belag trotzdem als Streifen zu sehen ist. */
function MiniProfil({ e }: { e: HudZfEtappe }) {
  const w = 300, h = 64;
  const linie = e.profil ?? [[0, 0], [1, 0]];
  const mx = Math.max(6, ...linie.map((p) => p[1]));
  const y = (m: number) => h - 8 - (m / mx) * (h - 20);
  const pfad = linie.map((p, i) => `${i ? "L" : "M"}${(p[0] * w).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={`${pfad} L${w} ${h} L0 ${h} Z`} fill="rgba(244,230,196,.22)" stroke="none" />
      <path d={pfad} fill="none" stroke="#f4e6c4" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

type TafelProps = {
  tafel: HudZfTafel;
  teamName: [string, string];
  portrait: (n: string, seite: number) => ReactNode;
  onWeiter: () => void;
};

/** Etappentafel: nach jeder Etappe, vor der nächsten. Die Tafel hält das Rennen kurz an, „Weiter“ geht sofort. */
export function ZfEtappenTafel({ tafel, teamName, portrait, onWeiter }: TafelProps) {
  const sechs = <T,>(l: T[]) => l.slice(0, 6);
  const e0 = tafel.etappe[0], g0 = tafel.punkte?.[0] ?? tafel.gesamt[0];
  const nach = tafel.naechste;
  return (
    <div className="hud zftafel" data-testid="arena-zf-etappentafel" data-etappe={tafel.nr}>
      <div className="zftafel-w glas">
        <div className="tk">
          <div>
            <small>Rundfahrt · Etappe {tafel.nr} von {tafel.von} ist gelaufen</small>
            <b>{zfEtappeKurz(tafel)}</b>
          </div>
          <span className="x" />
          <span className="tst">Zwischenstand nach Etappe {tafel.nr}</span>
        </div>
        <div className="tg">
          <div className="ts">
            <h4>Etappe {tafel.nr} <small>Die ersten sechs</small></h4>
            {sechs(tafel.etappe).map((r) => (
              <div key={`${r.seite}|${r.n}`} className={`tz ${r.seite ? "g" : ""}`}>
                <i className="t">{r.platz}</i>
                {portrait(r.n, r.seite)}
                <span><b>{r.n}</b>{teamName[r.seite]}</span>
                <em className="t">{zfZeitText(r.zeit)}</em>
                <u className="t">{r.platz === 1 ? "Sieg" : zfZeitText(r.zeit) === zfZeitText(tafel.etappe[0]!.zeit) ? "zeitgleich" : `+${de1(r.ab)}`}</u>
              </div>
            ))}
          </div>
          <div className="ts">
            <h4>Gesamtwertung <small>nach {tafel.nr} von {tafel.von} Etappen{tafel.punkte ? " · Punkte" : ""}</small></h4>
            {tafel.punkte ? sechs(tafel.punkte).map((r) => (
              <div key={`${r.seite}|${r.n}`} className={`tz ${r.seite ? "g" : ""}`} data-testid="arena-zf-tafel-punkte">
                <i className="t">{r.platz}</i>
                {portrait(r.n, r.seite)}
                <span><b>{r.n}</b>{teamName[r.seite]}</span>
                <em className="t">{r.punkte} P</em>
                <u className="t">{r.platz === 1 ? "Führt" : `−${tafel.punkte![0]!.punkte - r.punkte}`}</u>
              </div>
            )) : sechs(tafel.gesamt).map((r) => {
              const v = r.vorher == null ? 0 : r.vorher - r.platz;
              return (
                <div key={`${r.seite}|${r.n}`} className={`tz ${r.seite ? "g" : ""}`}>
                  <i className="t">{r.platz}</i>
                  {portrait(r.n, r.seite)}
                  <span><b>{r.n}</b>{teamName[r.seite]}</span>
                  <em className="t">{zfZeitText(r.zeit)}</em>
                  <u className="t">{r.platz === 1 ? "Führt" : `+${de1(r.ab)}`}</u>
                  <s className={v > 0 ? "plus" : v < 0 ? "minus" : "null"}>{v > 0 ? `▲${v}` : v < 0 ? `▼${-v}` : "·"}</s>
                </div>
              );
            })}
          </div>
          <div className="ts re">
            <h4>Ehrungen <small>ohne Extrapunkte</small></h4>
            {e0 ? (
              <div className="eh">
                {portrait(e0.n, e0.seite)}
                <span><small>Etappensieg</small><b>{e0.n}</b></span>
              </div>
            ) : null}
            {g0 ? (
              <div className="eh gelb">
                {portrait(g0.n, g0.seite)}
                <span><small>Führt die Gesamtwertung</small><b>{g0.n}</b></span>
              </div>
            ) : null}
          </div>
        </div>
        {nach ? (
          <div className="tn">
            <div className="tv">
              <small>Als Nächstes · Etappe {nach.nr} von {tafel.von}</small>
              <b>{zfEtappeKurz(nach)}</b>
              <p>{zfProfilText(nach)}</p>
            </div>
            <div className="tp">
              <MiniProfil e={nach} />
              <small>{nach.art === "zeitfahren" ? "Zeitfahren" : typName(nach.typ)} · {gebietName(nach.gebiet)}</small>
            </div>
            <button type="button" className="weiter" onClick={onWeiter} data-testid="arena-zf-tafel-weiter">
              Weiter zu Etappe {nach.nr} <kbd>{Math.ceil(tafel.rest)} s</kbd>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Endstand der Rundfahrt: Gesamtsieger und je Etappe der Etappensieger (nur Ehrung), darüber der Tabelle im Spielende-Fenster. Zeitgleich auf die Zehntel steht dabei. */
export function ZfRundfahrtEnde({ rf, zf, portrait }: { rf: HudZfRundfahrt; zf: HudZfStand; portrait: (n: string, seite: number) => ReactNode }) {
  const erster = zf.reihe.find((r) => r.platz === 1) ?? zf.reihe[0];
  const zweiter = zf.reihe.find((r) => r.platz === 2);
  const solo = rf.modus === "solo";
  const gesamtGleich = !solo && erster?.zeit != null && zweiter?.zeit != null && zfZeitText(zweiter.zeit) === zfZeitText(erster.zeit);
  return (
    <div className="zfrf-ende" data-testid="arena-zf-rundfahrt-ende">
      <div className="eh gelb">
        {erster ? portrait(erster.n, erster.seite) : null}
        <span>
          <small>Gesamtsieg nach {rf.von} Etappen</small>
          <b className="nz"><span className="nm">{erster?.n}</span>{erster?.zeit != null ? <> · <i className="t">{zfZeitText(erster.zeit)}</i></> : null}</b>
          {gesamtGleich ? (
            <em className="t gl" data-testid="arena-zf-gleichstand">zeitgleich mit {zweiter!.n} · genauere Zeit entscheidet</em>
          ) : zweiter?.zumErsten ? <em className="t">{de1(zweiter.zumErsten)} s vor {zweiter.n}</em> : null}
        </span>
      </div>
      {rf.satz.map((e, i) => {
        const w = rf.sieger[i];
        const gleich = w ? zf.reihe.filter((r) => r.n !== w.n && r.etappen?.[i] != null && zfZeitText(r.etappen[i]!) === zfZeitText(w.zeit)).map((r) => r.n) : [];
        return (
          <div key={e.nr} className="eh">
            {w ? portrait(w.n, w.seite) : null}
            <span>
              <small>Etappe {e.nr} · {zfEtappeKurz(e)}</small>
              <b className="nz">{w ? <><span className="nm">{w.n}</span> · <i className="t">{zfZeitText(w.zeit)}</i></> : "–"}</b>
              {gleich.length ? <em className="t gl" data-testid="arena-zf-gleichstand">zeitgleich mit {gleich.join(" und ")}</em> : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Kurzer Hinweis in der Gruppenleiste (nur Anzeige): wo Freunde oder Rivale in derselben Gruppe fahren, steht das Paar („Camille + Orinex“, × bei Rivalen), höchstens eines; sonst leer. Den Typ jedes Fahrers nennt der Hover am Punkt (die Leiste bleibt einzeilig). */
export function zfGruppenPaar(g: HudZfGruppe): string {
  const ms = g.mitglieder;
  let beste: { text: string; stark: number } | null = null;
  for (const m of ms) for (const b of m.bz ?? []) {
    if (!ms.some((x) => x.n === b.n)) continue;
    const stark = b.wort === "Bund" || b.wort === "Erzfeind" ? 2 : 1;
    if (!beste || stark > beste.stark) beste = { text: `${m.n} ${b.art === "freund" ? "+" : "×"} ${b.n}`, stark };
  }
  return beste?.text ?? "";
}

/**
 * RUNDFAHRT, FELD-ETAPPE (R7, 15.12., Mockup public/mockups/zeitfahren-rundfahrt-14-12.html „Gruppenleiste“): die Gruppen auf der Strecke von vorn nach hinten (Spitze, Hauptfeld, Verfolger, Abgehängt)
 * mit Punkten in Teamfarbe (weißer Ring = Angriff, kleiner Keil = führt, Pfeil = löst gerade ab) und dem Abstand zwischen zwei Gruppen in Sekunden. Reine Anzeige, die Engine rechnet (`stand.zf.feld`).
 */
export function ZfGruppenLeiste({ feld, rollen }: { feld: HudZfGruppe[]; rollen?: Map<number, HudZfRolle | null> }) {
  const klasse = (g: HudZfGruppe) => (g.name === "Spitze" || g.name === "Spitzengruppe" ? "spitze" : g.name === "Abgehängt" ? "hinten" : g.name === "Nachzügler" ? "nach" : g.name === "Verfolger" ? "verf" : "feld");
  const eng = feld.length >= 5;
  const kurz = (n: string) => (!eng ? n : n === "Spitzengruppe" ? "Spitze" : n === "Verfolger" ? "Verf." : n === "Abgehängt" ? "Abg." : n === "Nachzügler" ? "Nachz." : n);
  // Rolle je Fahrer (Kapitän, Bergfahrer, Sprinter, Spezialist): ein Buchstabe im Punkt, Farbe wie der Rahmen am Namen (ZF_ROLLEN_FARBE), Name im Hover
  const rolleVon = (id: number) => {
    const r = rollen?.get(id);
    if (!r || (!r.kap && !r.typ)) return null;
    const buchstabe = r.kap ? "K" : r.typ === "berg" ? "B" : r.typ === "sprint" ? "S" : "U";
    const farbe = r.kap ? ZF_ROLLEN_FARBE.kap : ZF_ROLLEN_FARBE[r.typ!];
    const text = [r.kap ? "Kapitän" : null, r.typ === "berg" ? "Bergfahrer" : r.typ === "sprint" ? "Sprinter" : r.typ === "spez" ? "Spezialist für schlechten Untergrund" : null].filter(Boolean).join(" · ");
    return { buchstabe, farbe, text };
  };
  const gibtRollen = !!rollen && feld.some((g) => g.mitglieder.some((m) => rolleVon(m.id)));
  return (
    <div className={`zfgl${eng ? " eng" : ""}`} data-testid="arena-zf-gruppen" title="Gruppen auf der Strecke, von vorn nach hinten; die Zahl dazwischen ist der Abstand in Sekunden. Buchstabe im Punkt: K Kapitän, B Bergfahrer, S Sprinter, U Spezialist für schlechten Untergrund.">
      {feld.map((g, i) => (
        <Fragment key={`${g.name}|${g.mitglieder[0]?.id ?? i}`}>
          {i > 0 ? <span className="lue t" title={`${g.abM.toLocaleString("de-DE", { maximumFractionDigits: 1 })} m`}>{de1(g.ab)} s</span> : null}
          <div className={`gr ${klasse(g)}`} title={g.mitglieder.map((m) => `${m.n}${m.aus ? " löst ab" : m.fuehrt ? " führt" : ""}`).join(" · ")}>
            <small>{kurz(g.name)} · {g.n}</small>
            <div className="dots">
              {g.mitglieder.map((m) => {
                const ro = rolleVon(m.id);
                const bz = m.bz ?? [];
                const bzArt = bz.some((b) => b.art === "rivale") ? (bz.some((b) => b.art === "freund") ? "beide" : "rivale") : bz.length ? "freund" : undefined;
                const bzText = bz.map((b) => `${b.n} (${{ Freund: "Freunde", Bund: "Bundgenossen", Rivale: "Rivalen", Erzfeind: "Erzfeinde" }[b.wort] ?? b.wort})`).join(", ");
                return (
                  <i
                    key={m.id}
                    className={`${m.seite ? "g" : ""} ${m.angriff ? "att" : ""} ${m.fuehrt ? "fh" : ""} ${m.aus ? "aus" : ""} ${ro ? "rl" : ""}`}
                    style={ro ? ({ ["--rc" as string]: ro.farbe } as CSSProperties) : undefined}
                    data-rolle={ro?.buchstabe}
                    data-bz={bzArt}
                    title={`${m.n}${m.pers ? ` · Typ: ${m.pers}` : ""}${ro ? ` · ${ro.text}` : ""}${bzText ? ` · in der Gruppe: ${bzText}` : ""}${m.aus ? " löst ab" : m.fuehrt ? " führt" : ""} · Kraft ${m.kraft} %`}
                  >
                    {ro?.buchstabe}
                  </i>
                );
              })}
            </div>
            <b>{g.mitglieder.some((m) => m.aus) ? `${g.mitglieder.find((m) => m.aus)?.n} löst ab` : g.n <= 3 ? g.mitglieder.map((m) => m.n).join(" · ") : `vorn: ${g.mitglieder[0].n}`}</b>
            {zfGruppenPaar(g) ? <em className="pw" data-testid="arena-zf-gruppe-paar">{zfGruppenPaar(g)}</em> : null}
          </div>
        </Fragment>
      ))}
      {gibtRollen ? (
        <span className="leg" data-testid="arena-zf-rollen-legende" aria-hidden="true">
          {([["K", ZF_ROLLEN_FARBE.kap, "Kapitän"], ["B", ZF_ROLLEN_FARBE.berg, "Berg"], ["S", ZF_ROLLEN_FARBE.sprint, "Sprint"], ["U", ZF_ROLLEN_FARBE.spez, "Untergrund"]] as const).map(([b, f, t]) => (
            <em key={b} style={{ ["--rc" as string]: f } as CSSProperties}><i>{b}</i>{t}</em>
          ))}
        </span>
      ) : null}
    </div>
  );
}
