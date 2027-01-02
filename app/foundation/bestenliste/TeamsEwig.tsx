"use client";

/**
 * BESTENLISTE, Teams ewig: je Liga eine eigene ewige Tabelle (Chris, 22.12.), Kopfkacheln und Top 25 je Disziplin über alle Teams.
 * Vorlage: public/mockups/bestenlisten-22-12/ewig-teams.html (PR 3062).
 */
import { useMemo, type ReactNode } from "react";

import {
  AchsenStrich,
  ACHSE_FARBE,
  Chips,
  DisziplinBild,
  Kachel,
  Medaille,
  Pokal,
  S,
  Spaltenkopf,
  TipInhalt,
  Tz,
  naechsterSort,
  oderStrich,
  sortiere,
  z,
  type Sort,
  type Spalte,
  WappenLink,
} from "@/app/foundation/bestenliste/teile";
import { PlatzLegende } from "@/app/foundation/bestenliste/SpielerEwig";
import { BL_ACHSE_LABEL } from "@/lib/foundation/bestenlisten/saisons";
import type { BlDisziplin } from "@/lib/foundation/bestenlisten/spieler-modell";
import { summiereTeam, type BlLiga, type BlTeam, type BlTeamModell, type BlTeamSumme } from "@/lib/foundation/bestenlisten/team-modell";
import { leereTeamPlaetze, teamMedaillenPunkte, zaehleTeamPlatz, type TeamPlaetze } from "@/lib/foundation/medaillen-punkte";
import { TeamLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Props = { modell: BlTeamModell; disziplinen: BlDisziplin[]; ownTeamId: string | null };
type Zeile = { team: BlTeam; s: BlTeamSumme };

const FARBE_MEDAILLE = ["gold", "silber", "bronze"] as const;
const rangHeute = (t: BlTeam) => t.saisons.find((s) => s.laufend)?.rang ?? 99;
const gleichstand = (a: Zeile, b: Zeile) => b.s.punkte - a.s.punkte || b.s.titel - a.s.titel || rangHeute(a.team) - rangHeute(b.team) || b.s.pp - a.s.pp;
const saisonWort = (n: number) => (n === 1 ? "Saison" : "Saisons");

export default function TeamsEwig({ modell, disziplinen, ownTeamId }: Props) {
  const { teams, saisons, zweiLigen } = modell;
  const eigeneLiga = teams.find((t) => t.teamId === ownTeamId)?.ligaHeute ?? null;
  const [liga, setLiga] = useSeitenStand<BlLiga>("bl:teamsEwig:liga", eigeneLiga ?? 1);
  const [sort, setSort] = useSeitenStand<Sort>("bl:teamsEwig:sort", { k: "punkte", d: -1 });
  const [disziplin, setDisziplin] = useSeitenStand<string | null>("bl:teamsEwig:disziplin", null);
  const [dwert, setDwert] = useSeitenStand<"pp" | "mp">("bl:teamsEwig:dwert", "pp");

  const ligaWahl = zweiLigen ? liga : null;
  const ligaName = zweiLigen ? `Liga ${liga}` : "alle Teams";
  const anteilLaufend = saisons.gespielt / saisons.spieltageJeSaison;
  const abgeschlossen = saisons.liste.filter((s) => !s.laufend).length;
  const saisonNummern = useMemo(() => Array.from({ length: saisons.aktuelleNr }, (_, i) => i + 1), [saisons.aktuelleNr]);
  const jeSaisonFeld = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of teams) for (const s of t.saisons) m.set(`${s.nr}:${s.liga}`, (m.get(`${s.nr}:${s.liga}`) ?? 0) + 1);
    return m;
  }, [teams]);

  const zeilen = useMemo<Zeile[]>(
    () => teams.map((team) => ({ team, s: summiereTeam(team, ligaWahl, anteilLaufend) })).filter((x) => x.s.saisons > 0),
    [teams, ligaWahl, anteilLaufend],
  );
  const hatEnde = abgeschlossen > 0;

  // Gleichstand: Titel, dann die heutige Tabellenordnung (sonst stünde ein Team hier anders als im Saisonstand), dann PP.
  const nachPunkte = useMemo(() => [...zeilen].sort(gleichstand), [zeilen]);
  const platzNachPunkte = new Map(nachPunkte.map((x, i) => [x.team.teamId, i + 1] as const));

  const WERTE: Record<string, (x: Zeile) => number | string | null> = {
    name: (x) => x.team.name,
    saisons: (x) => x.s.saisons,
    punkte: (x) => x.s.punkte,
    schnitt: (x) => x.s.schnitt,
    s3: (x) => x.s.bilanz?.[0] ?? null,
    s2: (x) => x.s.bilanz?.[1] ?? null,
    u: (x) => x.s.bilanz?.[2] ?? null,
    n: (x) => x.s.bilanz?.[3] ?? null,
    titel: (x) => x.s.titel,
    auf: (x) => x.s.aufstiege,
    ab: (x) => x.s.abstiege,
    beste: (x) => (x.s.beste ? -x.s.beste.rang * 1000 + x.s.beste.punkte : null),
    pp: (x) => x.s.pp,
    mp: (x) => (hatEnde ? x.s.medaillenPunkte : null),
    gold: (x) => (hatEnde ? x.s.plaetze.gold : null),
    silber: (x) => (hatEnde ? x.s.plaetze.silber : null),
    bronze: (x) => (hatEnde ? x.s.plaetze.bronze : null),
    top5: (x) => (hatEnde ? x.s.plaetze.top5 : null),
    top10: (x) => (hatEnde ? x.s.plaetze.top10 : null),
  };
  const liste = sortiere(zeilen, WERTE[sort.k] ?? WERTE.punkte!, sort.d, gleichstand);

  const nennt = (x: Zeile) => `${x.team.name}`;
  const spalten: Spalte[] = [
    { k: "rang", kopf: "#", breite: "1.9em", art: "mi", titel: "Platz", erklaerung: "Die Zahl folgt der Sortierung.", sortierbar: false },
    { k: "name", kopf: "Team", breite: "minmax(9em, 1fr)", art: "li", titel: "Team" },
    { k: "liga", kopf: "Liga", breite: "2.4em", art: "mi", titel: "Liga heute", sortierbar: false },
    { k: "saisons", kopf: "Sais.", breite: "2.4em", titel: "Saisons in dieser Liga" },
    { k: "punkte", kopf: "Punkte", breite: "3.8em", titel: "Tabellenpunkte", erklaerung: `Nur die Saisons in ${ligaName}.` },
    { k: "schnitt", kopf: "Ø Sais.", breite: "3.4em", titel: "Ø Punkte je Saison", erklaerung: "Tabellenpunkte geteilt durch die Saisons. Die laufende Saison zählt nur mit ihrem gespielten Teil, nach 5 von 20 Spieltagen also als 0,25 Saisons." },
    { k: "s3", kopf: "3P", breite: "2.5em", titel: "Siege mit 3 Punkten" },
    { k: "s2", kopf: "2P", breite: "2.5em", titel: "Siege mit 2 Punkten" },
    { k: "u", kopf: "U", breite: "2.3em", titel: "Unentschieden" },
    { k: "n", kopf: "N", breite: "2.5em", titel: "Niederlagen" },
    { k: "verlauf", kopf: saisonNummern.length > 1 ? `${S(saisonNummern[0]!)} bis ${S(saisonNummern[saisonNummern.length - 1]!)}` : "Verlauf", breite: "5.6em", art: "mi", titel: "Platz je Saison", erklaerung: "Höher ist besser. Hell: diese Liga, dunkel: die andere, Gold: Meister.", sortierbar: false },
    { k: "titel", kopf: <Pokal />, breite: "2.3em", titel: "Titel", erklaerung: `So oft Erster am Saisonende in ${ligaName}.` },
    { k: "auf", kopf: <span className="hoch">▲</span>, breite: "2.2em", titel: "Aufstiege" },
    { k: "ab", kopf: <span className="runter">▼</span>, breite: "2.2em", titel: "Abstiege" },
    { k: "beste", kopf: "Bestes Jahr", breite: "6em", titel: "Beste Saison", erklaerung: "Bester Platz, bei Gleichstand mehr Punkte." },
    { k: "pp", kopf: "PP", breite: "3.8em", titel: "Player Points", erklaerung: "Beide Ligen." },
    { k: "mp", kopf: "Med.-Pkt.", breite: "3.8em", titel: "Medaillenpunkte", erklaerung: "Platz je Disziplin am Saisonende, beide Ligen." },
    { k: "gold", kopf: <Medaille farbe="gold" />, breite: "2.2em", titel: "Gold" },
    { k: "silber", kopf: <Medaille farbe="silber" />, breite: "2.2em", titel: "Silber" },
    { k: "bronze", kopf: <Medaille farbe="bronze" />, breite: "2.2em", titel: "Bronze" },
    { k: "top5", kopf: "Top 5", breite: "2.7em", titel: "Top 5" },
    { k: "top10", kopf: "Top 10", breite: "2.7em", titel: "Top 10" },
  ];
  const raster = spalten.map((s) => s.breite).join(" ");

  const saisonZeilen = (t: BlTeam, wert: (s: BlTeam["saisons"][number]) => ReactNode, nurLiga = true) =>
    t.saisons.filter((s) => !nurLiga || ligaWahl == null || s.liga === ligaWahl).map((s) => ({ l: `${S(s.nr)}${s.laufend ? " läuft" : ""}${zweiLigen && s.liga ? ` · Liga ${s.liga}` : ""}`, w: wert(s) }));
  const tipSaisons = (t: BlTeam, titel: string, wert: (s: BlTeam["saisons"][number]) => ReactNode, gesamt: ReactNode, nurLiga = true) => (
    <TipInhalt titel={`${titel} · ${t.name}`} zeilen={[...saisonZeilen(t, wert, nurLiga), { l: "Zusammen", w: gesamt, summe: true }]} />
  );
  const top6 = (l: Zeile[], titel: string, wert: (x: Zeile) => ReactNode, fuss?: string) => (
    <TipInhalt titel={titel} zeilen={l.slice(0, 6).map((x, i) => ({ l: `${i + 1}. ${nennt(x)}`, w: wert(x) }))} fuss={fuss} />
  );

  const beste = useMemo(
    () =>
      teams
        .flatMap((t) => t.saisons.filter((s) => !s.laufend && s.liga === ligaWahl).map((s) => ({ t, s })))
        .sort((a, b) => (a.s.rang ?? 99) - (b.s.rang ?? 99) || b.s.punkte - a.s.punkte),
    [teams, ligaWahl],
  );
  const meisteBeste = [...beste].sort((a, b) => b.s.punkte - a.s.punkte);
  const nachTitel = [...zeilen].sort((a, b) => b.s.titel - a.s.titel || b.s.punkte - a.s.punkte);
  const nachPp = [...zeilen].sort((a, b) => b.s.pp - a.s.pp);
  const nachMp = [...zeilen].sort((a, b) => b.s.medaillenPunkte - a.s.medaillenPunkte || b.s.plaetze.gold - a.s.plaetze.gold);
  const nachGold = [...zeilen].sort((a, b) => b.s.plaetze.gold - a.s.plaetze.gold || b.s.plaetze.silber - a.s.plaetze.silber);
  const meine = zeilen.find((x) => x.team.teamId === ownTeamId);
  const mein = teams.find((t) => t.teamId === ownTeamId);
  const meineSumme = mein ? summiereTeam(mein, ligaWahl, anteilLaufend) : null;

  const wappen = (t: BlTeam | undefined) => <WappenLink team={t} teamId={t?.teamId} className="bl-pt" />;
  const fuehrend = nachPunkte[0];
  const meister = nachTitel[0];
  const rekord = meisteBeste[0];
  const pp = nachPp[0];
  const mp = nachMp[0];
  const gold = nachGold[0];

  // Top 25 je Disziplin über alle Teams: PP aller Saisons, Medaillen der abgeschlossenen.
  const disz = disziplinen.find((d) => d.id === disziplin) ?? disziplinen.find((d) => teams.some((t) => t.saisons.some((s) => s.ppDisz.get(d.id)))) ?? disziplinen[0];
  const feld = useMemo(() => {
    if (!disz) return [] as Array<{ t: BlTeam; pp: number; p: TeamPlaetze; mp: number; beste: { nr: number; platz: number } | null }>;
    return teams
      .map((t) => {
        const p = leereTeamPlaetze();
        let summe = 0;
        let bestes: { nr: number; platz: number } | null = null;
        for (const s of t.saisons) {
          summe += s.ppDisz.get(disz.id) ?? 0;
          const platz = s.platzDisz.get(disz.id);
          if (platz == null) continue;
          zaehleTeamPlatz(p, platz);
          if (!bestes || platz < bestes.platz) bestes = { nr: s.nr, platz };
        }
        return { t, pp: Math.round(summe * 10) / 10, p, mp: teamMedaillenPunkte(p), beste: bestes };
      })
      .filter((x) => x.pp > 0)
      .sort((a, b) => (dwert === "mp" ? b.mp - a.mp : 0) || b.pp - a.pp)
      .slice(0, 25);
  }, [teams, disz, dwert]);
  const t25Spalten = "1.6em minmax(7em, 1fr) 3.4em 1.6em 1.6em 1.6em 2.4em 2.6em 3.2em 4.2em";

  if (zeilen.length === 0) {
    return <div className="bl-leer">Noch keine Tabelle. Sobald der erste Spieltag gespielt ist, füllt sie sich.</div>;
  }

  return (
    <>
      <section className="bl-kacheln">
        <Kachel
          titel={`Ewige Tabelle · ${ligaName}`}
          voll
          wert={<>{saisons.liste.length} <small>{saisons.liste.length === 1 ? "Saison" : "Saisons"}</small></>}
          unter={`${zeilen.length} Teams`}
          inhalt={<TipInhalt titel="Was hier zählt" zeilen={[{ l: "Abgeschlossene Saisons", w: abgeschlossen }, { l: "Teams in dieser Tabelle", w: zeilen.length }]} fuss={zweiLigen ? `Punkte und Bilanz zählen nur die Saisons in ${ligaName}. Player Points und Medaillen beide Ligen.` : undefined} />}
        />
        <Kachel
          titel={ligaWahl === 2 ? "Meiste Titel · Liga 2" : "Rekordmeister"}
          bild={meister && meister.s.titel > 0 ? wappen(meister.team) : null}
          wert={meister && meister.s.titel > 0 ? <>{meister.s.titel} <small>×</small></> : "–"}
          unter={meister && meister.s.titel > 0 ? <em><TeamLink id={meister.team.teamId}>{meister.team.name}</TeamLink></em> : "nach dem ersten Saisonende"}
          inhalt={top6(nachTitel.filter((x) => x.s.titel > 0), "Titel", (x) => `${x.s.titel} ×`)}
        />
        <Kachel
          titel="Meiste Tabellenpunkte"
          bild={wappen(fuehrend?.team)}
          wert={fuehrend ? z(fuehrend.s.punkte, 0) : "–"}
          unter={fuehrend ? <><em><TeamLink id={fuehrend.team.teamId}>{fuehrend.team.name}</TeamLink></em> · {fuehrend.s.saisons} {saisonWort(fuehrend.s.saisons)}</> : null}
          inhalt={top6(nachPunkte, "Meiste Tabellenpunkte", (x) => z(x.s.punkte, 0), `Nur die Saisons in ${ligaName}.`)}
        />
        <Kachel
          titel="Beste Saison"
          bild={rekord ? wappen(rekord.t) : null}
          wert={rekord ? <>{z(rekord.s.punkte, 0)} <small>Pkt.</small></> : "–"}
          unter={rekord ? <><em><TeamLink id={rekord.t.teamId}>{rekord.t.name}</TeamLink></em> · {S(rekord.s.nr)}</> : "nach dem ersten Saisonende"}
          inhalt={rekord ? <TipInhalt titel="Beste Saisons" zeilen={meisteBeste.slice(0, 6).map((x, i) => ({ l: `${i + 1}. ${x.t.name} · ${S(x.s.nr)} · Platz ${x.s.rang ?? "–"}`, w: z(x.s.punkte, 0) }))} /> : null}
        />
        <Kachel
          titel="Meiste Player Points"
          bild={wappen(pp?.team)}
          wert={pp ? z(pp.s.pp) : "–"}
          unter={pp ? <em><TeamLink id={pp.team.teamId}>{pp.team.name}</TeamLink></em> : null}
          inhalt={top6(nachPp, "Meiste Player Points", (x) => z(x.s.pp), "Beide Ligen.")}
        />
        <Kachel
          titel="Meiste Medaillenpunkte"
          bild={hatEnde ? wappen(mp?.team) : null}
          wert={hatEnde && mp ? z(mp.s.medaillenPunkte) : "–"}
          unter={hatEnde && mp ? <em><TeamLink id={mp.team.teamId}>{mp.team.name}</TeamLink></em> : "nach dem ersten Saisonende"}
          inhalt={hatEnde ? top6(nachMp, "Meiste Medaillenpunkte", (x) => z(x.s.medaillenPunkte), "Platz je Disziplin am Saisonende.") : null}
        />
        <Kachel
          titel="Meiste Goldmedaillen"
          bild={hatEnde && gold && gold.s.plaetze.gold > 0 ? wappen(gold.team) : null}
          wert={hatEnde && gold && gold.s.plaetze.gold > 0 ? <>{gold.s.plaetze.gold} <small>×</small></> : "–"}
          unter={hatEnde && gold && gold.s.plaetze.gold > 0 ? <em><TeamLink id={gold.team.teamId}>{gold.team.name}</TeamLink></em> : "nach dem ersten Saisonende"}
          inhalt={hatEnde ? top6(nachGold.filter((x) => x.s.plaetze.gold > 0), "Meiste Goldmedaillen", (x) => `${x.s.plaetze.gold} ×`) : null}
        />
        <Kachel
          titel={mein?.name ?? "Mein Team"}
          mein
          bild={wappen(mein)}
          wert={meine ? <>{platzNachPunkte.get(meine.team.teamId)}. <small>{z(meine.s.punkte, 0)} Pkt.</small></> : "–"}
          unter={meine ? `${meine.s.saisons} ${saisonWort(meine.s.saisons)} in ${ligaName}` : zweiLigen ? `noch nie in Liga ${liga}` : "noch keine Wertung"}
          inhalt={meineSumme && mein ? <TipInhalt titel={mein.name} zeilen={saisonZeilen(mein, (s) => (s.rang ? `Platz ${s.rang} · ${z(s.punkte, 0)} Pkt.` : "–"))} /> : null}
        />
      </section>
      <div className="bl-haupt bl-haupt--teams">
        <section className="bl-tafel">
          <header>
            <h2>Ewige Tabelle {ligaName}</h2>
            <small>{zweiLigen ? `nur die Saisons in Liga ${liga} · ` : ""}{zeilen.length} Teams</small>
            <Chips<string>
              label="Wertung"
              wahl={["punkte", "titel", "pp", "mp"].includes(sort.k) ? sort.k : "punkte"}
              setze={(k) => setSort({ k, d: -1 })}
              optionen={[{ id: "punkte", text: "Tabellenpunkte" }, { id: "titel", text: "Titel" }, { id: "pp", text: "Player Points" }, { id: "mp", text: "Medaillen" }]}
            />
            {zweiLigen ? <Chips<"1" | "2"> label="Tabelle" wahl={String(liga) as "1" | "2"} setze={(v) => setLiga(Number(v) as BlLiga)} optionen={[{ id: "1", text: "Liga 1" }, { id: "2", text: "Liga 2" }]} /> : null}
          </header>
          <PlatzLegende team />
          <div className="bl-roll" style={{ ["--sp" as string]: raster }}>
            <div className="bl-lk bl-gr bl-ul">
              <span className="leer" style={{ gridColumn: "span 2" }} />
              <span style={{ gridColumn: "span 9" }}>Tabelle der {zweiLigen ? `Liga ${liga}` : "Liga"}</span>
              <span style={{ gridColumn: "span 4" }}>Titel, Auf, Ab</span>
              <span style={{ gridColumn: "span 7" }}>Punkte, Medaillen · beide Ligen</span>
            </div>
            <Spaltenkopf spalten={spalten} sort={sort} onSort={(k) => setSort((alt) => naechsterSort(alt, k, k === "name"))} />
            <div className="bl-lr">
              {liste.map((x, i) => {
                const { team: t, s } = x;
                const an = (k: string) => (sort.k === k ? " sortsp" : "");
                const bi = (k: 0 | 1 | 2 | 3) => (s.bilanz ? oderStrich(s.bilanz[k]) : "–");
                const medaillen = (n: number) => (hatEnde ? oderStrich(n) : "–");
                return (
                  <div className={`bl-lz${t.teamId === ownTeamId ? " mein" : ""}`} key={t.teamId}>
                    <span className="mi"><span className={`bl-rg r${i + 1}`}>{i + 1}</span></span>
                    <Tz className={`li${an("name")}`} inhalt={<TipInhalt titel={t.name} zeilen={[{ l: "Heute", w: t.ligaHeute ? `Liga ${t.ligaHeute}` : "–" }, { l: "Saisons in dieser Tabelle", w: s.saisons }]} />} ausrichtung="links">
                      <WappenLink team={t} teamId={t.teamId} />
                      <span className="bl-nm"><TeamLink id={t.teamId}>{t.name}</TeamLink></span>
                    </Tz>
                    <span className="mi">{t.ligaHeute ? <span className={`bl-lg l${t.ligaHeute}`}>{t.ligaHeute}</span> : "–"}</span>
                    <span className={an("saisons")}>{s.saisons}</span>
                    <Tz className={`staerke${an("punkte")}`} inhalt={tipSaisons(t, "Tabellenpunkte", (y) => z(y.punkte, 0), z(s.punkte, 0))}>{z(s.punkte, 0)}</Tz>
                    <Tz className={an("schnitt")} inhalt={<TipInhalt titel={`Ø Punkte je Saison · ${t.name}`} zeilen={[{ l: "Tabellenpunkte", w: z(s.punkte, 0) }, { l: "geteilt durch Saisons", w: z(t.saisons.filter((y) => ligaWahl == null || y.liga === ligaWahl).reduce((a, y) => a + (y.laufend ? anteilLaufend : 1), 0), 2) }, { l: "Ø je Saison", w: z(s.schnitt, 1), summe: true }]} fuss={t.saisons.some((y) => y.laufend && (ligaWahl == null || y.liga === ligaWahl)) ? `Die laufende Saison zählt mit ${saisons.gespielt} von ${saisons.spieltageJeSaison} Spieltagen.` : undefined} />}>{z(s.schnitt, 1)}</Tz>
                    <Tz className={an("s3")} inhalt={tipSaisons(t, "Bilanz 3P-2P-U-N", (y) => (y.bilanz ? y.bilanz.join("-") : "–"), s.bilanz ? s.bilanz.join("-") : "–")}>{bi(0)}</Tz>
                    <span className={an("s2")}>{bi(1)}</span>
                    <span className={an("u")}>{bi(2)}</span>
                    <span className={an("n")}>{bi(3)}</span>
                    <Tz className="mi" inhalt={<TipInhalt titel={`Weg durch die Ligen · ${t.name}`} zeilen={saisonZeilen(t, (y) => (y.rang ? <>Platz {y.rang}{y.aufstieg ? <span className="hoch"> ▲</span> : null}{y.abstieg ? <span className="runter"> ▼</span> : null}</> : "–"), false)} />}>
                      <span className="bl-vl" style={{ gridTemplateColumns: `repeat(${saisonNummern.length}, minmax(0, 0.55em))` }}>
                        {saisonNummern.map((nr) => {
                          const y = t.saisons.find((q) => q.nr === nr);
                          if (!y?.rang) return <i key={nr} className="leer" />;
                          const n = jeSaisonFeld.get(`${nr}:${y.liga}`) ?? y.rang;
                          const art = y.laufend ? "lauf" : y.meister && y.liga === ligaWahl ? "bst" : y.liga !== ligaWahl ? "andere" : "";
                          return <i key={nr} className={art} style={{ height: `${Math.max(8, Math.round(((n - y.rang + 1) / n) * 100))}%` }} />;
                        })}
                      </span>
                    </Tz>
                    <Tz className={an("titel")} inhalt={<TipInhalt titel={`Titel · ${t.name}`} zeilen={t.saisons.filter((y) => y.meister && (ligaWahl == null || y.liga === ligaWahl)).map((y) => ({ l: S(y.nr), w: "Meister" }))} fuss={s.titel ? undefined : "Noch kein Titel."} />}>{oderStrich(s.titel)}</Tz>
                    <span className={`${an("auf")}${s.aufstiege ? " hoch" : ""}`}>{oderStrich(s.aufstiege)}</span>
                    <span className={`${an("ab")}${s.abstiege ? " runter" : ""}`}>{oderStrich(s.abstiege)}</span>
                    <span className={an("beste")}>{s.beste ? <>{s.beste.rang}.<small>{S(s.beste.nr)} · {z(s.beste.punkte, 0)}</small></> : "–"}</span>
                    <Tz className={an("pp")} inhalt={tipSaisons(t, "Player Points", (y) => z(y.pp), z(s.pp), false)}>{z(s.pp)}</Tz>
                    <Tz
                      className={`punkte${an("mp")}`}
                      inhalt={hatEnde ? <TipInhalt titel={`Medaillenpunkte · ${t.name}`} zeilen={[...FARBE_MEDAILLE.map((f) => ({ l: <><Medaille farbe={f} />{f === "gold" ? "Gold" : f === "silber" ? "Silber" : "Bronze"}</>, w: s.plaetze[f] })), { l: "Platz 4 und 5", w: s.plaetze.top5 - s.plaetze.gold - s.plaetze.silber - s.plaetze.bronze }, { l: "Platz 6 bis 10", w: s.plaetze.top10 - s.plaetze.top5 }, { l: "Platz 11 bis 20", w: s.plaetze.top20 - s.plaetze.top10 }, { l: "Medaillenpunkte", w: z(s.medaillenPunkte), summe: true }]} /> : null}
                    >
                      {hatEnde ? z(s.medaillenPunkte) : "–"}
                    </Tz>
                    <span className={an("gold")}>{medaillen(s.plaetze.gold)}</span>
                    <span className={an("silber")}>{medaillen(s.plaetze.silber)}</span>
                    <span className={an("bronze")}>{medaillen(s.plaetze.bronze)}</span>
                    <span className={an("top5")}>{medaillen(s.plaetze.top5)}</span>
                    <span className={an("top10")}>{medaillen(s.plaetze.top10)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        <section className="bl-tafel bl-t25">
          <header>
            <h2>Top 25 je Disziplin</h2>
            <small>alle Teams</small>
            <Chips<"pp" | "mp"> wahl={dwert} setze={setDwert} optionen={[{ id: "pp", text: "Player Points" }, { id: "mp", text: "Medaillen" }]} />
          </header>
          <div className="bl-dw">
            {disziplinen.map((d) => (
              <Tz key={d.id} className={`bl-dk${d.id === disz?.id ? " an" : ""}`} style={{ ["--bf" as string]: ACHSE_FARBE[d.achse] }} onClick={() => setDisziplin(d.id)} inhalt={<TipInhalt titel={d.name} zeilen={[{ l: "Bereich", w: BL_ACHSE_LABEL[d.achse] }]} />}>
                <DisziplinBild id={d.id} name={d.name} />
              </Tz>
            ))}
          </div>
          {disz ? (
            <div className="bl-dtitel" style={{ ["--bf" as string]: ACHSE_FARBE[disz.achse] }}>
              <DisziplinBild id={disz.id} name={disz.name} />
              <b>{disz.name}</b>
              <span><AchsenStrich achse={disz.achse} />Saisonwertung über alle Teams</span>
              <span className="bz">{BL_ACHSE_LABEL[disz.achse]}</span>
            </div>
          ) : null}
          <div className="bl-roll" style={{ ["--sp" as string]: t25Spalten }}>
            <div className="bl-lk bl-kp">
              <span className="mi starr">#</span>
              <span className="li starr">Team</span>
              <span className={`starr${dwert === "pp" ? " sort" : ""}`}>PP</span>
              <span className="starr"><Medaille farbe="gold" /></span>
              <span className="starr"><Medaille farbe="silber" /></span>
              <span className="starr"><Medaille farbe="bronze" /></span>
              <span className="starr">Top 5</span>
              <span className="starr">Top 10</span>
              <span className={`starr${dwert === "mp" ? " sort" : ""}`}>Med.</span>
              <span className="starr">Bestes</span>
            </div>
            <div className="bl-lr">
              {feld.map((x, i) => (
                <div className={`bl-lz${x.t.teamId === ownTeamId ? " mein" : ""}`} key={x.t.teamId}>
                  <span className="mi"><span className={`bl-rg r${i + 1}`}>{i + 1}</span></span>
                  <span className="li"><WappenLink team={x.t} teamId={x.t.teamId} /><span className="bl-nm"><TeamLink id={x.t.teamId}>{x.t.name}</TeamLink></span></span>
                  <Tz className={`staerke${dwert === "pp" ? " sortsp" : ""}`} inhalt={<TipInhalt titel={`${disz!.name} · ${x.t.name}`} zeilen={[...x.t.saisons.filter((y) => y.ppDisz.get(disz!.id)).map((y) => ({ l: `${S(y.nr)}${y.laufend ? " läuft" : ""}${y.platzDisz.get(disz!.id) ? ` · Platz ${y.platzDisz.get(disz!.id)}` : ""}`, w: z(y.ppDisz.get(disz!.id)) })), { l: "Zusammen", w: z(x.pp), summe: true }]} />}>{z(x.pp)}</Tz>
                  <span>{hatEnde ? oderStrich(x.p.gold) : "–"}</span>
                  <span>{hatEnde ? oderStrich(x.p.silber) : "–"}</span>
                  <span>{hatEnde ? oderStrich(x.p.bronze) : "–"}</span>
                  <span>{hatEnde ? oderStrich(x.p.top5) : "–"}</span>
                  <span>{hatEnde ? oderStrich(x.p.top10) : "–"}</span>
                  <span className={`punkte${dwert === "mp" ? " sortsp" : ""}`}>{hatEnde ? z(x.mp) : "–"}</span>
                  <span>{x.beste ? <>{x.beste.platz}.<small>{S(x.beste.nr)}</small></> : "–"}</span>
                </div>
              ))}
              {feld.length === 0 ? <div className="bl-leer">Noch keine Punkte in dieser Disziplin.</div> : null}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
