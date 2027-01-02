"use client";

/**
 * BESTENLISTE, Spieler ewig: Kopfkacheln, ewige Rangliste (die ersten 100) und Top 25 je Disziplin.
 * Vorlage: public/mockups/bestenlisten-22-12/ewig-spieler.html (PR 3062).
 */
import { useMemo } from "react";

import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { AWARD_PUNKTE, SPIELER_PUNKTE } from "@/lib/foundation/medaillen-punkte";
import type { BlAchse } from "@/lib/foundation/bestenlisten/saisons";
import { BL_ACHSEN, BL_ACHSE_LABEL } from "@/lib/foundation/bestenlisten/saisons";
import type { BlDisziplin, BlSpieler, BlSpielerModell, BlSpielerSaison, BlZelle } from "@/lib/foundation/bestenlisten/spieler-modell";
import type { TeamKurz } from "@/app/foundation/bestenliste/teile";
import {
  AchsenStrich,
  ACHSE_FARBE,
  Chips,
  DisziplinBild,
  Kachel,
  Krone,
  Medaille,
  Pokal,
  S,
  Spaltenkopf,
  TipInhalt,
  Tz,
  Wappen,
  Wer,
  naechsterSort,
  oderStrich,
  sortiere,
  z,
  type Sort,
  type Spalte,
  type TipZeile,
  WappenLink,
  PortraitLink,
} from "@/app/foundation/bestenliste/teile";
import { SpielerLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Props = {
  modell: BlSpielerModell;
  teams: Map<string, TeamKurz>;
  ownTeamId: string | null;
  onSpieler?: (spielerId: string) => void;
};

type Zeige = "alle" | "aktiv" | "frueher" | "mein";
type Wertung = "pp" | "mp";

const LEGENDE_AWARDS = AWARD_PUNKTE.map((a) => ({ l: a.kurz, w: a.punkte }));

export function PlatzLegende({ team = false }: { team?: boolean }) {
  return (
    <div className="bl-leg">
      <span className="bl-ul">Plätze</span>
      <span><Medaille farbe="gold" />Gold <b>5</b></span>
      <span><Medaille farbe="silber" />Silber <b>3</b></span>
      <span><Medaille farbe="bronze" />Bronze <b>1</b></span>
      <span>Platz 4 bis {team ? 5 : 10} <b>0,5</b></span>
      <span>Platz {team ? "6 bis 10" : "11 bis 25"} <b>0,2</b></span>
      <span>Platz {team ? "11 bis 20" : "26 bis 50"} <b>0,1</b></span>
      {team ? <span className="bl-leise">je Disziplin und Saison, über alle Teams</span> : (
        <>
          <span className="bl-ul">Awards</span>
          <span>MVP <b>10</b></span>
          <span>Bester je Bereich <b>5</b></span>
          <span>Aufsteiger <b>5</b></span>
          <span>All-Star (alle drei Teams) <b>3</b></span>
        </>
      )}
    </div>
  );
}

const platzZeilen = (p: { gold: number | null; silber: number | null; bronze: number | null; top10: number | null; top25: number | null; top50: number | null }): TipZeile[] => {
  const medaillen = (p.gold ?? 0) + (p.silber ?? 0) + (p.bronze ?? 0);
  const stufen: Array<[string, number | null, number, "gold" | "silber" | "bronze" | null]> = [
    ["Gold", p.gold, SPIELER_PUNKTE.gold, "gold"],
    ["Silber", p.silber, SPIELER_PUNKTE.silber, "silber"],
    ["Bronze", p.bronze, SPIELER_PUNKTE.bronze, "bronze"],
    ["Platz 4 bis 10", p.top10 == null ? null : p.top10 - medaillen, SPIELER_PUNKTE.top10, null],
    ["Platz 11 bis 25", p.top25 == null || p.top10 == null ? null : p.top25 - p.top10, SPIELER_PUNKTE.top25, null],
    ["Platz 26 bis 50", p.top50 == null || p.top25 == null ? null : p.top50 - p.top25, SPIELER_PUNKTE.top50, null],
  ];
  return stufen.map(([name, n, wert, farbe]) => ({
    l: <>{farbe ? <Medaille farbe={farbe} /> : null}{name} · {n == null ? "–" : n} × {z(wert, wert < 1 ? 1 : 0)}</>,
    w: n == null ? "–" : z(Math.max(0, n) * wert),
  }));
};

/** Disziplinen mit Werten, absteigend. */
function jeDisziplin(s: BlSpieler, disziplinen: BlDisziplin[]): Array<[BlDisziplin, BlZelle]> {
  return disziplinen.flatMap((d) => (s.disz.get(d.id)?.e ? [[d, s.disz.get(d.id)!] as [BlDisziplin, BlZelle]] : [])).sort((a, b) => b[1].pp - a[1].pp);
}

type TipCtx = { teams: Map<string, TeamKurz>; disziplinen: BlDisziplin[] };

const teamName = (ctx: TipCtx, id: string | null) => (id ? (ctx.teams.get(id)?.name ?? id) : "–");
const saisonTip = (ctx: TipCtx, s: BlSpieler, titel: string, wert: (x: BlSpielerSaison) => React.ReactNode, gesamt: React.ReactNode, fuss?: string) => (
  <TipInhalt
    titel={`${titel} · ${s.name}`}
    zeilen={[
      ...s.saisons.map((x) => ({ l: `${S(x.nr)}${x.laufend ? " läuft" : ""} · ${teamName(ctx, x.teamId)}`, w: wert(x) })),
      { l: "Alle Saisons", w: gesamt, summe: true },
    ]}
    fuss={fuss}
  />
);

function TipWer({ ctx, s, rang }: { ctx: TipCtx; s: BlSpieler; rang: { pp: number; mp: number } }) {
  const stand =
    s.status === "beendet" ? s.lebenGesamt > 1 ? `${s.leben}. Leben, endete nach ${S(s.bis)}` : `Karriere beendet nach ${S(s.bis)}`
    : s.status === "ausland" ? "heute im Ausland"
    : s.status === "vereinslos" ? "ohne Verein"
    : `aktiv bei ${teamName(ctx, s.teamId)}`;
  return (
    <TipInhalt
      titel={s.name}
      zeilen={[
        { l: "Klasse", w: s.klasse || "–" },
        { l: "Volk", w: s.volk || "–" },
        { l: "Gewertet", w: s.von === s.bis ? S(s.von) : `${S(s.von)} bis ${S(s.bis)}` },
        { l: "Stand", w: stand },
        { l: "Rang Player Points", w: `${rang.pp}.` },
        { l: "Rang Medaillen und Awards", w: `${rang.mp}.` },
      ]}
      fuss={s.lebenGesamt > 1 ? "Jedes Leben ist ein eigener Eintrag." : s.status === "ausland" ? "Gewertet werden nur die Einsätze in der Olympiade." : undefined}
    />
  );
}

function TipStationen({ ctx, s }: { ctx: TipCtx; s: BlSpieler }) {
  const stationen: Array<{ teamId: string; von: number; bis: number; e: number; pp: number }> = [];
  for (const x of s.saisons) {
    for (const t of x.teams) {
      const letzte = stationen.find((st) => st.teamId === t.teamId && st.bis >= x.nr - 1);
      if (letzte) {
        letzte.bis = x.nr;
        letzte.e += t.e;
        letzte.pp += t.pp;
      } else stationen.push({ teamId: t.teamId, von: x.nr, bis: x.nr, e: t.e, pp: t.pp });
    }
  }
  return (
    <TipInhalt
      titel={`Stationen · ${s.name}`}
      zeilen={[
        ...stationen.map((st) => ({
          l: <><Wappen team={ctx.teams.get(st.teamId)} /> {teamName(ctx, st.teamId)} · {st.von === st.bis ? S(st.von) : `${S(st.von)} bis ${S(st.bis)}`} · {st.e} Einsätze</>,
          w: `${z(st.pp)} PP`,
        })),
        { l: "Alle Stationen", w: `${z(s.pp)} PP`, summe: true },
      ]}
    />
  );
}

function TipPunkteHerkunft({ ctx, s }: { ctx: TipCtx; s: BlSpieler }) {
  const je = jeDisziplin(s, ctx.disziplinen);
  const rest = je.slice(7);
  return (
    <TipInhalt
      titel={`Player Points · ${s.name}`}
      zeilen={[
        ...je.slice(0, 7).map(([d, c]) => ({ l: <><AchsenStrich achse={d.achse} />{d.name} · {c.e} Einsätze · Ø {z(c.pp / c.e, 2)}</>, w: z(c.pp) })),
        ...(rest.length ? [{ l: `${rest.length} weitere Disziplinen · ${rest.reduce((a, [, c]) => a + c.e, 0)} Einsätze`, w: z(rest.reduce((a, [, c]) => a + c.pp, 0)) }] : []),
        { l: "Alle Disziplinen", w: z(s.pp), summe: true },
      ]}
    />
  );
}

function TipPunkteWertung({ s }: { s: BlSpieler }) {
  const awards = AWARD_PUNKTE.map((a) => ({ a, n: s.awards.filter((x) => x.punkte > 0 && x.awardId === a.awardId).length })).filter((x) => x.n > 0);
  return (
    <TipInhalt
      titel={`Medaillen und Awards · ${s.name}`}
      zeilen={[
        ...platzZeilen(s.plaetze),
        { l: "Aus den Plätzen", w: z(s.mp), summe: true },
        ...awards.map(({ a, n }) => ({ l: `${a.kurz} · ${n} × ${a.punkte}`, w: z(n * a.punkte) })),
        { l: "Aus den Awards", w: awards.length ? z(s.awardPunkte) : "–", summe: true },
        { l: "Punkte gesamt", w: z(s.punkte), summe: true },
      ]}
      fuss="Jeder Einsatz zählt einmal, in seiner besten Stufe."
    />
  );
}

function TipMedaille({ ctx, s, art, name }: { ctx: TipCtx; s: BlSpieler; art: "gold" | "silber" | "bronze"; name: string }) {
  const je = ctx.disziplinen.flatMap((d) => {
    const saisons = s.saisons.filter((x) => (x.disz.get(d.id)?.plaetze[art] ?? 0) > 0);
    const n = saisons.reduce((a, x) => a + (x.disz.get(d.id)!.plaetze[art] ?? 0), 0);
    return n ? [{ d, n, saisons }] : [];
  }).sort((a, b) => b.n - a.n);
  return (
    <TipInhalt
      titel={`${name} · ${s.name}`}
      zeilen={
        je.length
          ? [
              ...je.map(({ d, n, saisons }) => ({ l: <><AchsenStrich achse={d.achse} />{d.name}</>, w: <>{n} × <small>{saisons.map((x) => S(x.nr)).join(", ")}</small></> })),
              { l: "Alle Disziplinen", w: `${je.reduce((a, x) => a + x.n, 0)} ×`, summe: true },
            ]
          : [{ l: s.plaetze[art] == null ? "Nicht gespeichert" : "Noch keine", w: "–" }]
      }
    />
  );
}

function TipAwards({ s }: { s: BlSpieler }) {
  const n = new Map<string, { name: string; punkte: number; saisons: number[] }>();
  for (const a of s.awards) {
    const x = n.get(a.awardId) ?? { name: a.name, punkte: a.punkte, saisons: [] };
    x.saisons.push(a.nr);
    n.set(a.awardId, x);
  }
  const liste = [...n.values()].sort((a, b) => b.saisons.length - a.saisons.length);
  return (
    <TipInhalt
      titel={`Awards · ${s.name}`}
      zeilen={
        liste.length
          ? [
              ...liste.map((x) => ({ l: `${x.name}${x.punkte ? ` · je ${x.punkte} Punkte` : " · ohne Punkte"}`, w: <>{x.saisons.length} × <small>{x.saisons.map(S).join(", ")}</small></> })),
              { l: "Awards gesamt", w: s.awards.length, summe: true },
            ]
          : [{ l: "Noch kein Award", w: "–" }]
      }
    />
  );
}

function TipTitel({ ctx, s }: { ctx: TipCtx; s: BlSpieler }) {
  return (
    <TipInhalt
      titel={`Meisterschale · ${s.name}`}
      zeilen={
        s.meisterschalen.length
          ? s.meisterschalen.map((t) => ({ l: <><Wappen team={ctx.teams.get(t.teamId)} /> {S(t.nr)} · {teamName(ctx, t.teamId)}</>, w: "Meister" }))
          : [{ l: "Noch kein Titel", w: "–" }]
      }
    />
  );
}

const top6 = (liste: BlSpieler[], titel: string, wert: (s: BlSpieler) => React.ReactNode, ctx: TipCtx, fuss?: string) => (
  <TipInhalt
    titel={titel}
    zeilen={liste.slice(0, 6).map((s, i) => ({ l: `${i + 1}. ${s.name}${s.lebenGesamt > 1 ? ` (${s.leben}. Leben)` : ""} · ${teamName(ctx, s.teamId)}`, w: wert(s) }))}
    fuss={fuss}
  />
);

export default function SpielerEwig({ modell, teams, ownTeamId, onSpieler }: Props) {
  const [sort, setSort] = useSeitenStand<Sort>("bl:spielerEwig:sort", { k: "pp", d: -1 });
  const [zeige, setZeige] = useSeitenStand<Zeige>("bl:spielerEwig:zeige", "alle");
  const [bereich, setBereich] = useSeitenStand<BlAchse | "alle">("bl:spielerEwig:bereich", "alle");
  const [disziplin, setDisziplin] = useSeitenStand<string | null>("bl:spielerEwig:disziplin", null);
  const [dwert, setDwert] = useSeitenStand<"pp" | "mp" | "schnitt">("bl:spielerEwig:dwert", "pp");

  const { spieler, disziplinen, saisons } = modell;
  const ctx = useMemo<TipCtx>(() => ({ teams, disziplinen }), [teams, disziplinen]);
  const istMein = (s: BlSpieler) => s.status === "aktiv" && s.teamId === ownTeamId;

  const basis = useMemo(() => {
    const nachPp = [...spieler].sort((a, b) => b.pp - a.pp || a.name.localeCompare(b.name, "de"));
    const nachMp = [...spieler].sort((a, b) => b.punkte - a.punkte || (b.plaetze.gold ?? 0) - (a.plaetze.gold ?? 0) || b.pp - a.pp);
    const rang = new Map<string, { pp: number; mp: number }>();
    nachPp.forEach((s, i) => rang.set(s.key, { pp: i + 1, mp: 0 }));
    nachMp.forEach((s, i) => (rang.get(s.key)!.mp = i + 1));
    const beste = spieler
      .flatMap((s) => s.saisons.filter((x) => !x.laufend).map((x) => ({ s, x })))
      .sort((a, b) => b.x.pp - a.x.pp);
    const mindestEinsaetze = Math.min(60, Math.max(3, Math.round(0.35 * (saisons.liste.length - 1) * saisons.spieltageJeSaison + 0.35 * saisons.gespielt)));
    const schnitt = spieler.filter((s) => s.e >= mindestEinsaetze).sort((a, b) => b.schnitt - a.schnitt);
    return {
      nachPp,
      nachMp,
      rang,
      beste,
      schnitt,
      mindestEinsaetze,
      meistGold: [...spieler].sort((a, b) => (b.plaetze.gold ?? 0) - (a.plaetze.gold ?? 0) || (b.plaetze.silber ?? 0) - (a.plaetze.silber ?? 0)),
      meistEins: [...spieler].sort((a, b) => b.e - a.e || b.pp - a.pp),
      alleSchnitte: spieler.filter((s) => s.e > 0).map((s) => s.schnitt),
      maxSaison: Math.max(1, ...spieler.flatMap((s) => s.saisons.map((x) => x.pp))),
    };
  }, [spieler, saisons]);

  const WERTE: Record<string, (s: BlSpieler) => number | null> = {
    sais: (s) => s.saisons.length,
    eins: (s) => s.e,
    pp: (s) => s.pp,
    schnitt: (s) => s.schnitt,
    beste: (s) => s.beste?.pp ?? null,
    mp: (s) => s.punkte,
    gold: (s) => s.plaetze.gold,
    silber: (s) => s.plaetze.silber,
    bronze: (s) => s.plaetze.bronze,
    top10: (s) => s.plaetze.top10,
    top25: (s) => s.plaetze.top25,
    top50: (s) => s.plaetze.top50,
    sds: (s) => s.sds,
    awards: (s) => s.awards.length,
    titel: (s) => s.meisterschalen.length,
  };

  const liste = useMemo(() => {
    const sortiert = sortiere(spieler, (s) => (sort.k === "name" ? s.name : (WERTE[sort.k]?.(s) ?? null)), sort.d, (a, b) => b.pp - a.pp || a.name.localeCompare(b.name, "de"));
    return sortiert
      .map((s, i) => ({ s, rang: i + 1 }))
      .filter(({ s }) =>
        zeige === "aktiv" ? s.status === "aktiv" : zeige === "frueher" ? s.status !== "aktiv" : zeige === "mein" ? s.status === "aktiv" && s.teamId === ownTeamId : true,
      )
      .filter(({ s }) => bereich === "alle" || s.achse === bereich)
      .slice(0, 100);
    // WERTE hängt nur an den Zeilen selbst.
  }, [spieler, sort, zeige, bereich, ownTeamId]); // eslint-disable-line react-hooks/exhaustive-deps

  const saisonNummern = useMemo(() => Array.from({ length: saisons.aktuelleNr }, (_, i) => i + 1), [saisons.aktuelleNr]);

  const spalten: Spalte[] = [
    { k: "rang", kopf: "#", breite: "1.9em", art: "mi", titel: "Rang", erklaerung: "Die Zahl folgt der Sortierung.", sortierbar: false },
    { k: "name", kopf: "Spieler", breite: "minmax(9em, 1fr)", art: "li", titel: "Spieler", erklaerung: "Ein Schild zeigt ein früheres Leben oder einen Wechsel ins Ausland." },
    { k: "teams", kopf: "Teams", breite: "4.4em", art: "li", titel: "Teams", erklaerung: "Alle Stationen, das heutige oder letzte Team vorn.", sortierbar: false },
    { k: "sais", kopf: "Sais.", breite: "2.4em", titel: "Saisons" },
    { k: "eins", kopf: "Eins.", breite: "2.7em", titel: "Einsätze", erklaerung: "Höchstens einer je Spieltag." },
    { k: "pp", kopf: "Gesamt", breite: "4.2em", titel: "Player Points gesamt", erklaerung: "Alle Saisons, beide Ligen." },
    { k: "schnitt", kopf: "Ø Eins.", breite: "3.5em", titel: "Ø je Einsatz", erklaerung: "Player Points geteilt durch Einsätze." },
    { k: "beste", kopf: "Beste Saison", breite: "5em", titel: "Beste Saison", erklaerung: "Die Saison mit den meisten Player Points." },
    { k: "verlauf", kopf: saisonNummern.length > 1 ? `${S(saisonNummern[0]!)} bis ${S(saisonNummern[saisonNummern.length - 1]!)}` : "Verlauf", breite: "5.6em", art: "mi", titel: "Verlauf", erklaerung: "Player Points je Saison. Gold ist die beste, gestreift die laufende.", sortierbar: false },
    { k: "mp", kopf: "Punkte", breite: "4em", titel: "Punkte aus Medaillen und Awards" },
    { k: "gold", kopf: <Medaille farbe="gold" />, breite: "2.3em", titel: "Gold", erklaerung: "Platz 1 im Starterfeld eines Spieltags, beide Ligen." },
    { k: "silber", kopf: <Medaille farbe="silber" />, breite: "2.3em", titel: "Silber", erklaerung: "Platz 2 im Starterfeld eines Spieltags." },
    { k: "bronze", kopf: <Medaille farbe="bronze" />, breite: "2.3em", titel: "Bronze", erklaerung: "Platz 3 im Starterfeld eines Spieltags." },
    { k: "top10", kopf: "Top 10", breite: "2.9em", titel: "Top 10", erklaerung: "Einsätze unter den ersten 10, Medaillen zählen mit." },
    { k: "top25", kopf: "Top 25", breite: "2.9em", titel: "Top 25" },
    { k: "top50", kopf: "Top 50", breite: "2.9em", titel: "Top 50" },
    { k: "sds", kopf: "★", breite: "2.2em", titel: "Spieler des Spieltags", erklaerung: "So oft mit den meisten Player Points aller Spieler an einem Spieltag, beide Disziplinen zusammen." },
    { k: "awards", kopf: <Krone />, breite: "2.2em", titel: "Gewonnene Awards", erklaerung: "Siege bei den Awards am Saisonende und jede All-Star-Nominierung. Punkte geben MVP, Bester je Bereich, Aufsteiger und All-Star; Allrounder, Fan-Liebling und die übrigen zählen nur hier." },
    { k: "titel", kopf: <Pokal />, breite: "2.2em", titel: "Meisterschalen", erklaerung: "So oft Meister mit dem Team, für das der Spieler in der Saison gespielt hat." },
  ];
  const raster = spalten.map((s) => s.breite).join(" ");

  const beste = basis.nachPp[0];
  const nachPunkte = basis.nachMp[0];
  const gold = basis.meistGold[0];
  const eins = basis.meistEins[0];
  const rekord = basis.beste[0];
  const schnitt = basis.schnitt[0];
  const meine = basis.nachPp.filter(istMein);
  const eigenes = ownTeamId ? teams.get(ownTeamId) : undefined;
  const abgeschlossen = saisons.liste.filter((s) => !s.laufend).length;
  const spanne = (s: BlSpieler) => (s.von === s.bis ? S(s.von) : `${S(s.von)} bis ${S(s.bis)}`);

  const disz = disziplinen.find((d) => d.id === disziplin) ?? disziplinen.find((d) => spieler.some((s) => s.disz.get(d.id)?.e)) ?? disziplinen[0];
  const top = useMemo(() => {
    if (!disz) return { zeilen: [] as Array<{ s: BlSpieler; c: BlZelle }>, mindest: 1 };
    const feld = spieler.flatMap((s) => (s.disz.get(disz.id)?.e ? [{ s, c: s.disz.get(disz.id)! }] : []));
    const mindest = Math.min(8, Math.max(1, Math.ceil(Math.max(0, ...feld.map((x) => x.c.e)) / 2)));
    const taugt = dwert === "schnitt" ? feld.filter((x) => x.c.e >= mindest) : feld;
    const wert = (x: { c: BlZelle }) => (dwert === "pp" ? x.c.pp : dwert === "mp" ? x.c.mp : x.c.pp / x.c.e);
    return { zeilen: taugt.sort((a, b) => wert(b) - wert(a) || b.c.pp - a.c.pp).slice(0, 25), mindest };
  }, [spieler, disz, dwert]);
  const teamZahl = teams.size;
  const t25Spalten = "1.6em minmax(7em, 1fr) 1.6em 2.2em 3.2em 2.8em 1.6em 1.6em 1.6em 2.6em 3.2em";

  const oeffne = (s: BlSpieler) => (onSpieler ? () => onSpieler(s.playerId) : undefined);

  if (spieler.length === 0) {
    return <div className="bl-leer">Noch keine Wertung. Sobald der erste Spieltag gespielt ist, füllt sich die Liste.</div>;
  }

  return (
    <>
      <section className="bl-kacheln">
        <Kachel
          titel="Ewige Wertung"
          voll
          wert={<>{saisons.liste.length} <small>{saisons.liste.length === 1 ? "Saison" : "Saisons"}</small></>}
          unter={`${spieler.length.toLocaleString("de-DE")} Spieler`}
          inhalt={
            <TipInhalt
              titel="Was hier zählt"
              zeilen={[
                { l: "Abgeschlossene Saisons", w: abgeschlossen },
                ...(saisons.liste.some((s) => s.laufend) ? [{ l: `Laufende Saison ${saisons.aktuelleNr}`, w: `${saisons.gespielt} von ${saisons.spieltageJeSaison} Spieltagen` }] : []),
                { l: "Spieler mit Einsatz", w: spieler.length.toLocaleString("de-DE") },
              ]}
              fuss="Beide Ligen. Die laufende Saison zählt nach jedem Spieltag mit."
            />
          }
        />
        <Kachel
          titel="Meiste Player Points"
          bild={beste ? <PortraitLink s={beste} playerId={beste.playerId} /> : null}
          wert={beste ? z(beste.pp) : "–"}
          unter={beste ? <><em><SpielerLink id={beste.playerId}>{beste.name}</SpielerLink></em> · {beste.e} Einsätze</> : null}
          inhalt={top6(basis.nachPp, "Meiste Player Points", (s) => z(s.pp), ctx)}
        />
        <Kachel
          titel="Medaillen und Awards"
          bild={nachPunkte ? <PortraitLink s={nachPunkte} playerId={nachPunkte.playerId} /> : null}
          wert={nachPunkte ? z(nachPunkte.punkte) : "–"}
          unter={nachPunkte ? <><em><SpielerLink id={nachPunkte.playerId}>{nachPunkte.name}</SpielerLink></em> · {nachPunkte.plaetze.gold ?? 0} Gold</> : null}
          inhalt={top6(basis.nachMp, "Meiste Punkte aus Medaillen und Awards", (s) => <>{z(s.punkte)} <small>{z(s.mp)} + {s.awardPunkte}</small></>, ctx, LEGENDE_AWARDS.map((a) => `${a.l} ${a.w}`).join(", "))}
        />
        <Kachel
          titel="Meiste Goldmedaillen"
          bild={gold && (gold.plaetze.gold ?? 0) > 0 ? <PortraitLink s={gold} playerId={gold.playerId} /> : null}
          wert={gold && (gold.plaetze.gold ?? 0) > 0 ? <>{gold.plaetze.gold} <small>×</small></> : "–"}
          unter={gold && (gold.plaetze.gold ?? 0) > 0 ? <em><SpielerLink id={gold.playerId}>{gold.name}</SpielerLink></em> : "noch kein Gold"}
          inhalt={top6(basis.meistGold.filter((s) => (s.plaetze.gold ?? 0) > 0), "Meiste Goldmedaillen", (s) => `${s.plaetze.gold} ×`, ctx, "Gold = Platz 1 im Starterfeld eines Spieltags.")}
        />
        <Kachel
          titel="Meiste Einsätze"
          bild={eins ? <PortraitLink s={eins} playerId={eins.playerId} /> : null}
          wert={eins ? eins.e : "–"}
          unter={eins ? <><em><SpielerLink id={eins.playerId}>{eins.name}</SpielerLink></em> · {spanne(eins)}</> : null}
          inhalt={top6(basis.meistEins, "Meiste Einsätze", (s) => s.e, ctx, "Höchstens ein Einsatz je Spieltag.")}
        />
        <Kachel
          titel="Beste Saison aller Zeiten"
          bild={rekord ? <PortraitLink s={rekord.s} playerId={rekord.s.playerId} /> : null}
          wert={rekord ? <>{z(rekord.x.pp)} <small>PP</small></> : "–"}
          unter={rekord ? <><em><SpielerLink id={rekord.s.playerId}>{rekord.s.name}</SpielerLink></em> · {S(rekord.x.nr)}</> : "nach dem ersten Saisonende"}
          inhalt={
            rekord ? (
              <TipInhalt titel="Beste Saisons aller Zeiten" zeilen={basis.beste.slice(0, 6).map(({ s, x }, i) => ({ l: `${i + 1}. ${s.name} · ${S(x.nr)} · ${teamName(ctx, x.teamId)}`, w: z(x.pp) }))} fuss="Nur abgeschlossene Saisons." />
            ) : null
          }
        />
        <Kachel
          titel="Bester Schnitt je Einsatz"
          bild={schnitt ? <PortraitLink s={schnitt} playerId={schnitt.playerId} /> : null}
          wert={schnitt ? z(schnitt.schnitt, 2) : "–"}
          unter={schnitt ? <><em><SpielerLink id={schnitt.playerId}>{schnitt.name}</SpielerLink></em> · ab {basis.mindestEinsaetze} Einsätzen</> : `ab ${basis.mindestEinsaetze} Einsätzen`}
          inhalt={top6(basis.schnitt, "Bester Schnitt je Einsatz", (s) => z(s.schnitt, 2), ctx, `Gewertet ab ${basis.mindestEinsaetze} Einsätzen.`)}
        />
        <Kachel
          titel={eigenes?.name ?? "Mein Team"}
          mein
          bild={<WappenLink team={eigenes} teamId={ownTeamId} className="bl-pt" />}
          wert={meine[0] ? <>{basis.rang.get(meine[0].key)!.pp}. <small><SpielerLink id={meine[0].playerId}>{meine[0].name}</SpielerLink></small></> : "–"}
          unter={meine[0] ? `${meine.filter((s) => basis.rang.get(s.key)!.pp <= 100).length} Spieler unter den ersten 100` : "noch keine Einsätze"}
          inhalt={
            meine.length ? (
              <TipInhalt titel={`${eigenes?.name ?? "Mein Team"} in der ewigen Wertung`} zeilen={meine.slice(0, 7).map((s) => ({ l: `${basis.rang.get(s.key)!.pp}. ${s.name}`, w: `${z(s.pp)} PP` }))} />
            ) : null
          }
        />
      </section>
      <div className="bl-haupt">
        <section className="bl-tafel">
          <header>
            <h2>Ewige Rangliste</h2>
            <small>beide Ligen · die ersten 100</small>
            <Chips<Wertung>
              label="Wertung"
              wahl={sort.k === "mp" ? "mp" : "pp"}
              setze={(w) => setSort({ k: w, d: -1 })}
              optionen={[{ id: "pp", text: "Player Points" }, { id: "mp", text: "Medaillen und Awards" }]}
            />
            <Chips<Zeige>
              label="Zeige"
              wahl={zeige}
              setze={setZeige}
              optionen={[{ id: "alle", text: "Alle" }, { id: "aktiv", text: "Aktive" }, { id: "frueher", text: "Ehemalige" }, { id: "mein", text: "Mein Team" }]}
            />
            <Chips<BlAchse | "alle">
              wahl={bereich}
              setze={setBereich}
              optionen={[{ id: "alle", text: "Alle" }, ...BL_ACHSEN.map((a) => ({ id: a, text: <><AchsenStrich achse={a} />{BL_ACHSE_LABEL[a]}</> }))]}
            />
          </header>
          <PlatzLegende />
          <div className="bl-roll" style={{ ["--sp" as string]: raster }}>
            <div className="bl-lk bl-gr bl-ul">
              <span className="leer" style={{ gridColumn: "span 5" }} />
              <span style={{ gridColumn: "span 4" }}>Player Points</span>
              <span style={{ gridColumn: "span 7" }}>Punkte und Plätze je Spieltag</span>
              <span style={{ gridColumn: "span 3" }}>Ehrungen</span>
            </div>
            <Spaltenkopf spalten={spalten} sort={sort} onSort={(k) => setSort((alt) => naechsterSort(alt, k, k === "name"))} />
            <div className="bl-lr">
              {liste.map(({ s, rang }) => {
                const an = (k: string) => (sort.k === k ? " sortsp" : "");
                const stationen = [...new Set([...s.saisons].reverse().flatMap((x) => x.teams.map((t) => t.teamId)))];
                const vorn = s.teamId ? [s.teamId, ...stationen.filter((t) => t !== s.teamId)] : stationen;
                const wappen = vorn.slice(0, 3);
                return (
                  <div className={`bl-lz${istMein(s) ? " mein" : ""}${s.status !== "aktiv" ? " alt" : ""}`} key={s.key}>
                    <span className="mi"><span className={`bl-rg r${rang}`}>{rang}</span></span>
                    <Tz className={`li klick${an("name")}`} inhalt={<TipWer ctx={ctx} s={s} rang={basis.rang.get(s.key)!} />} onClick={oeffne(s)} ausrichtung="links">
                      <Wer s={s} />
                    </Tz>
                    <Tz className="li" inhalt={<TipStationen ctx={ctx} s={s} />}>
                      <span className="bl-stat">
                        {wappen.map((t, i) => <WappenLink key={t} team={teams.get(t)} teamId={t} className={i ? "bl-wp frueher" : "bl-wp"} />)}
                        {vorn.length > 3 ? <i>+{vorn.length - 3}</i> : null}
                      </span>
                    </Tz>
                    <Tz className={an("sais")} inhalt={<TipInhalt titel={`Saisons · ${s.name}`} zeilen={[{ l: "Erste Saison", w: S(s.von) }, { l: "Letzte Saison", w: S(s.bis) }, { l: "Saisons", w: s.saisons.length, summe: true }]} />}>{s.saisons.length}</Tz>
                    <Tz className={an("eins")} inhalt={saisonTip(ctx, s, "Einsätze je Saison", (x) => x.e, s.e)}>{s.e}</Tz>
                    <Tz className={`staerke${an("pp")}`} inhalt={<TipPunkteHerkunft ctx={ctx} s={s} />}>{z(s.pp)}</Tz>
                    <Tz className={an("schnitt")} inhalt={saisonTip(ctx, s, "Ø je Einsatz", (x) => z(x.e ? x.pp / x.e : null, 2), z(s.schnitt, 2))}>
                      <WertKaestchen wert={s.schnitt} feld={basis.alleSchnitte} skala="absolut" text={z(s.schnitt, 2)} ohneHover />
                    </Tz>
                    <Tz className={an("beste")} inhalt={<TipInhalt titel={`Beste Saisons · ${s.name}`} zeilen={[...s.saisons].sort((a, b) => b.pp - a.pp).slice(0, 4).map((x, i) => ({ l: `${i + 1}. ${S(x.nr)}${x.laufend ? " läuft" : ""} · ${teamName(ctx, x.teamId)} · ${x.e} Einsätze`, w: z(x.pp) }))} />}>
                      {s.beste ? <>{z(s.beste.pp)}<small>{S(s.beste.nr)}</small></> : "–"}
                    </Tz>
                    <Tz className="mi" inhalt={saisonTip(ctx, s, "Player Points je Saison", (x) => z(x.pp), z(s.pp))}>
                      <span className="bl-vl" style={{ gridTemplateColumns: `repeat(${saisonNummern.length}, minmax(0, 0.55em))` }}>
                        {saisonNummern.map((nr) => {
                          const x = s.saisons.find((y) => y.nr === nr);
                          if (!x) return <i key={nr} className="leer" />;
                          const art = x.laufend ? "lauf" : s.beste?.nr === nr ? "bst" : "";
                          return <i key={nr} className={art} style={{ height: `${Math.max(8, Math.round((x.pp / basis.maxSaison) * 100))}%` }} />;
                        })}
                      </span>
                    </Tz>
                    <Tz className={`punkte${an("mp")}`} inhalt={<TipPunkteWertung s={s} />}>{z(s.punkte)}</Tz>
                    <Tz className={an("gold")} inhalt={<TipMedaille ctx={ctx} s={s} art="gold" name="Gold" />}>{s.plaetze.gold == null ? "–" : oderStrich(s.plaetze.gold)}</Tz>
                    <Tz className={an("silber")} inhalt={<TipMedaille ctx={ctx} s={s} art="silber" name="Silber" />}>{s.plaetze.silber == null ? "–" : oderStrich(s.plaetze.silber)}</Tz>
                    <Tz className={an("bronze")} inhalt={<TipMedaille ctx={ctx} s={s} art="bronze" name="Bronze" />}>{s.plaetze.bronze == null ? "–" : oderStrich(s.plaetze.bronze)}</Tz>
                    {(["top10", "top25", "top50"] as const).map((k) => (
                      <Tz
                        key={k}
                        className={an(k)}
                        inhalt={saisonTip(ctx, s, `Top ${k.slice(3)}`, (x) => (x.plaetze[k] == null ? "–" : <>{x.plaetze[k]} <small>von {x.e}</small></>), s.plaetze[k] ?? "–", "Die besseren Plätze zählen mit.")}
                      >
                        {s.plaetze[k] == null ? "–" : oderStrich(s.plaetze[k])}
                      </Tz>
                    ))}
                    <Tz className={an("sds")} inhalt={saisonTip(ctx, s, "Spieler des Spieltags", (x) => (x.sds == null ? "–" : `${x.sds} ×`), s.sds == null ? "–" : `${s.sds} ×`)}>{s.sds == null ? "–" : oderStrich(s.sds)}</Tz>
                    <Tz className={an("awards")} inhalt={<TipAwards s={s} />}>{oderStrich(s.awards.length)}</Tz>
                    <Tz className={an("titel")} inhalt={<TipTitel ctx={ctx} s={s} />}>{oderStrich(s.meisterschalen.length)}</Tz>
                  </div>
                );
              })}
              {liste.length === 0 ? <div className="bl-leer">Kein Spieler in dieser Auswahl.</div> : null}
            </div>
          </div>
        </section>
        <section className="bl-tafel bl-t25">
          <header>
            <h2>Top 25 je Disziplin</h2>
            <small>alle Saisons</small>
            <Chips<"pp" | "mp" | "schnitt">
              wahl={dwert}
              setze={setDwert}
              optionen={[{ id: "pp", text: "Player Points" }, { id: "mp", text: "Medaillen" }, { id: "schnitt", text: "Ø je Einsatz" }]}
            />
          </header>
          <div className="bl-dw">
            {disziplinen.map((d) => (
              <Tz
                key={d.id}
                className={`bl-dk${d.id === disz?.id ? " an" : ""}`}
                style={{ ["--bf" as string]: ACHSE_FARBE[d.achse] }}
                onClick={() => setDisziplin(d.id)}
                inhalt={<TipInhalt titel={d.name} zeilen={[{ l: "Bereich", w: BL_ACHSE_LABEL[d.achse] }, ...(d.spielerJeTeam ? [{ l: "Plätze je Team", w: d.spielerJeTeam }, { l: "Starter je Spieltag", w: d.spielerJeTeam * teamZahl }] : [])]} />}
              >
                <DisziplinBild id={d.id} name={d.name} />
              </Tz>
            ))}
          </div>
          {disz ? (
            <div className="bl-dtitel" style={{ ["--bf" as string]: ACHSE_FARBE[disz.achse] }}>
              <DisziplinBild id={disz.id} name={disz.name} />
              <b>{disz.name}</b>
              <span>
                {disz.spielerJeTeam ? `${disz.spielerJeTeam * teamZahl} Starter je Spieltag` : ""}
                {dwert === "schnitt" ? ` · ab ${top.mindest} Einsätzen` : ""}
              </span>
              <span className="bz">{BL_ACHSE_LABEL[disz.achse]}</span>
            </div>
          ) : null}
          <div className="bl-roll" style={{ ["--sp" as string]: t25Spalten }}>
            <div className="bl-lk bl-kp">
              <span className="mi starr">#</span>
              <span className="li starr">Spieler</span>
              <span className="starr" />
              <span className="starr">Eins.</span>
              <span className={`starr${dwert === "pp" ? " sort" : ""}`}>PP</span>
              <span className={`starr${dwert === "schnitt" ? " sort" : ""}`}>Ø</span>
              <span className="starr"><Medaille farbe="gold" /></span>
              <span className="starr"><Medaille farbe="silber" /></span>
              <span className="starr"><Medaille farbe="bronze" /></span>
              <span className="starr">Top 10</span>
              <span className={`starr${dwert === "mp" ? " sort" : ""}`}>Punkte</span>
            </div>
            <div className="bl-lr">
              {disz
                ? top.zeilen.map(({ s, c }, i) => (
                    <div className={`bl-lz${istMein(s) ? " mein" : ""}${s.status !== "aktiv" ? " alt" : ""}`} key={s.key}>
                      <span className="mi"><span className={`bl-rg r${i + 1}`}>{i + 1}</span></span>
                      <Tz className="li klick" inhalt={<TipWer ctx={ctx} s={s} rang={basis.rang.get(s.key)!} />} onClick={oeffne(s)} ausrichtung="links"><Wer s={s} /></Tz>
                      <Tz className="mi" inhalt={<TipStationen ctx={ctx} s={s} />}><WappenLink team={s.teamId ? teams.get(s.teamId) : undefined} teamId={s.teamId} /></Tz>
                      <span>{c.e}</span>
                      <Tz className={`staerke${dwert === "pp" ? " sortsp" : ""}`} inhalt={<TipInhalt titel={`${disz.name} · ${s.name}`} zeilen={[...s.saisons.filter((x) => x.disz.get(disz.id)?.e).map((x) => ({ l: `${S(x.nr)} · ${teamName(ctx, x.teamId)} · ${x.disz.get(disz.id)!.e} Einsätze`, w: z(x.disz.get(disz.id)!.pp) })), { l: `${c.e} Einsätze`, w: z(c.pp), summe: true }]} />}>{z(c.pp)}</Tz>
                      <span className={dwert === "schnitt" ? "sortsp" : ""}>{z(c.pp / c.e, 2)}</span>
                      <span>{c.plaetze.gold == null ? "–" : oderStrich(c.plaetze.gold)}</span>
                      <span>{c.plaetze.silber == null ? "–" : oderStrich(c.plaetze.silber)}</span>
                      <span>{c.plaetze.bronze == null ? "–" : oderStrich(c.plaetze.bronze)}</span>
                      <span>{c.plaetze.top10 == null ? "–" : oderStrich(c.plaetze.top10)}</span>
                      <Tz className={`punkte${dwert === "mp" ? " sortsp" : ""}`} inhalt={<TipInhalt titel={`Medaillenpunkte · ${s.name} in ${disz.name}`} zeilen={[...platzZeilen(c.plaetze), { l: "Medaillenpunkte", w: z(c.mp), summe: true }]} />}>{z(c.mp)}</Tz>
                    </div>
                  ))
                : null}
              {top.zeilen.length === 0 ? <div className="bl-leer">Noch keine Einsätze in dieser Disziplin.</div> : null}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
