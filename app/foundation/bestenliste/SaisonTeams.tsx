"use client";

/**
 * BESTENLISTE, Teams in der laufenden Saison: die heutige Tabelle mit denselben Spalten wie die ewige, dazu Player Points je Bereich
 * und die Disziplin-Medaillen, wie sie heute ausfielen. Aufbau wie die ewige Ansicht: Kopfkacheln, Tabelle, Tafel je Disziplin.
 */
import { useMemo, type ReactNode } from "react";

import {
  AchsenStrich,
  ACHSE_FARBE,
  Chips,
  DisziplinBild,
  Kachel,
  Medaille,
  Spaltenkopf,
  TipInhalt,
  Tz,
  naechsterSort,
  oderStrich,
  sortiere,
  z,
  type Sort,
  type Spalte,
  letzteSpieltage,
  WappenLink,
} from "@/app/foundation/bestenliste/teile";
import { PlatzLegende } from "@/app/foundation/bestenliste/SpielerEwig";
import { leereTeamPlaetze, teamMedaillenPunkte, zaehleTeamPlatz } from "@/lib/foundation/medaillen-punkte";
import { BL_ACHSEN, BL_ACHSE_LABEL } from "@/lib/foundation/bestenlisten/saisons";
import type { BlSaisonTeam } from "@/lib/foundation/bestenlisten/saison-modell";
import type { BlDisziplin } from "@/lib/foundation/bestenlisten/spieler-modell";
import type { BlLiga } from "@/lib/foundation/bestenlisten/team-modell";
import { TeamLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Props = { zeilen: BlSaisonTeam[]; disziplinen: BlDisziplin[]; zweiLigen: boolean; ownTeamId: string | null; saisonNr: number; gespielt: number; spieltageGesamt: number };

export default function SaisonTeams({ zeilen, disziplinen, zweiLigen, ownTeamId, saisonNr, gespielt, spieltageGesamt }: Props) {
  const eigene = zeilen.find((x) => x.team.teamId === ownTeamId)?.saison.liga ?? 1;
  const [liga, setLiga] = useSeitenStand<BlLiga>("bl:saisonTeams:liga", eigene);
  const [sort, setSort] = useSeitenStand<Sort>("bl:saisonTeams:sort", { k: "punkte", d: -1 });
  const [disziplin, setDisziplin] = useSeitenStand<string | null>("bl:saisonTeams:disziplin", null);
  const feld = useMemo(() => (zweiLigen ? zeilen.filter((x) => x.saison.liga === liga) : zeilen), [zeilen, zweiLigen, liga]);

  const WERTE: Record<string, (x: BlSaisonTeam) => number | string | null> = {
    name: (x) => x.team.name,
    punkte: (x) => x.saison.punkte,
    s3: (x) => x.saison.bilanz?.[0] ?? null,
    s2: (x) => x.saison.bilanz?.[1] ?? null,
    u: (x) => x.saison.bilanz?.[2] ?? null,
    n: (x) => x.saison.bilanz?.[3] ?? null,
    pp: (x) => x.saison.pp,
    pow: (x) => x.achsen.pow,
    spe: (x) => x.achsen.spe,
    men: (x) => x.achsen.men,
    soc: (x) => x.achsen.soc,
    mp: (x) => x.medaillenPunkte,
    gold: (x) => x.plaetze.gold,
    silber: (x) => x.plaetze.silber,
    bronze: (x) => x.plaetze.bronze,
    top5: (x) => x.plaetze.top5,
    top10: (x) => x.plaetze.top10,
  };
  const liste = sortiere(feld, WERTE[sort.k] ?? WERTE.punkte!, sort.d, (a, b) => (a.saison.rang ?? 99) - (b.saison.rang ?? 99) || b.saison.pp - a.saison.pp);

  const spalten: Spalte[] = [
    { k: "rang", kopf: "#", breite: "1.9em", art: "mi", titel: "Platz", erklaerung: "Die Zahl folgt der Sortierung.", sortierbar: false },
    { k: "name", kopf: "Team", breite: "minmax(9em, 1fr)", art: "li", titel: "Team" },
    { k: "punkte", kopf: "Punkte", breite: "4em", titel: "Tabellenpunkte" },
    { k: "s3", kopf: "3P", breite: "3em", titel: "Siege mit 3 Punkten" },
    { k: "s2", kopf: "2P", breite: "3em", titel: "Siege mit 2 Punkten" },
    { k: "u", kopf: "U", breite: "3em", titel: "Unentschieden" },
    { k: "n", kopf: "N", breite: "3em", titel: "Niederlagen" },
    { k: "pp", kopf: "PP", breite: "4.2em", titel: "Player Points" },
    ...BL_ACHSEN.map((a) => ({ k: a, kopf: <><AchsenStrich achse={a} />{BL_ACHSE_LABEL[a]}</>, breite: "3.8em", titel: `Player Points in ${BL_ACHSE_LABEL[a]}` })),
    { k: "mp", kopf: "Med.-Pkt.", breite: "4.2em", titel: "Medaillenpunkte", erklaerung: "Platz je Disziplin nach PP, Stand heute. Gebucht wird am Saisonende." },
    { k: "gold", kopf: <Medaille farbe="gold" />, breite: "2.6em", titel: "Gold" },
    { k: "silber", kopf: <Medaille farbe="silber" />, breite: "2.6em", titel: "Silber" },
    { k: "bronze", kopf: <Medaille farbe="bronze" />, breite: "2.6em", titel: "Bronze" },
    { k: "top5", kopf: "Top 5", breite: "3.2em", titel: "Top 5" },
    { k: "top10", kopf: "Top 10", breite: "3.2em", titel: "Top 10" },
  ];
  const raster = spalten.map((s) => s.breite).join(" ");

  // Die Besten je Disziplin (diese Saison, alle Teams) mit dem Platz derselben Disziplin über alle Saisons.
  const disz = disziplinen.find((d) => d.id === disziplin) ?? disziplinen.find((d) => zeilen.some((x) => x.saison.ppDisz.get(d.id))) ?? disziplinen[0];
  const dfeld = useMemo(() => {
    if (!disz) return [];
    const ewig = zeilen
      .map((x) => ({ id: x.team.teamId, pp: x.team.saisons.reduce((a, y) => a + (y.ppDisz.get(disz.id) ?? 0), 0) }))
      .sort((a, b) => b.pp - a.pp);
    const ewigPlatz = new Map(ewig.map((x, i) => [x.id, i + 1] as const));
    const heute = zeilen
      .map((x) => ({ x, pp: Math.round((x.saison.ppDisz.get(disz.id) ?? 0) * 10) / 10 }))
      .filter((r) => r.pp > 0)
      .sort((a, b) => b.pp - a.pp);
    let platz = 0;
    return heute
      .map((r, i) => {
        if (i === 0 || r.pp !== heute[i - 1]!.pp) platz = i + 1;
        const p = leereTeamPlaetze();
        zaehleTeamPlatz(p, platz);
        return { ...r, platz, mp: teamMedaillenPunkte(p), ewig: ewigPlatz.get(r.x.team.teamId) ?? null };
      })
      .slice(0, 25);
  }, [zeilen, disz]);
  const t25Spalten = "1.6em minmax(7em, 1fr) 2.2em 3.6em 2.8em 3em";

  const spitze = [...feld].sort((a, b) => (a.saison.rang ?? 99) - (b.saison.rang ?? 99) || b.saison.pp - a.saison.pp);
  const siege = (x: BlSaisonTeam) => (x.saison.bilanz ? x.saison.bilanz[0] + x.saison.bilanz[1] : 0);
  const nachSiegen = [...feld].sort((a, b) => siege(b) - siege(a) || b.saison.punkte - a.saison.punkte);
  const nachPp = [...zeilen].sort((a, b) => b.saison.pp - a.saison.pp);
  const nachMp = [...zeilen].sort((a, b) => b.medaillenPunkte - a.medaillenPunkte || b.plaetze.gold - a.plaetze.gold);
  const nachGold = [...zeilen].sort((a, b) => b.plaetze.gold - a.plaetze.gold || b.plaetze.silber - a.plaetze.silber);
  const nachForm = [...zeilen].sort((a, b) => b.form - a.form);
  const meine = zeilen.find((x) => x.team.teamId === ownTeamId);
  const meinPlatz = meine?.saison.rang ?? null;
  const meineSpitze = meine ? zeilen.filter((x) => x.saison.liga === meine.saison.liga).reduce((a, x) => Math.max(a, x.saison.punkte), 0) : 0;
  const ligaName = zweiLigen ? ` · Liga ${liga}` : "";
  const top6 = (l: BlSaisonTeam[], titel: string, wert: (x: BlSaisonTeam) => ReactNode, fuss?: string) => (
    <TipInhalt titel={titel} zeilen={l.slice(0, 6).map((x, i) => ({ l: `${i + 1}. ${x.team.name}`, w: wert(x) }))} fuss={fuss} />
  );
  const wappen = (x: BlSaisonTeam | undefined) => (x ? <WappenLink team={x.team} teamId={x.team.teamId} className="bl-pt" /> : null);
  const fuehrend = spitze[0];
  const sieger = nachSiegen[0];
  const pp = nachPp[0];
  const mp = nachMp[0];
  const gold = nachGold[0];
  const form = nachForm[0];

  if (zeilen.length === 0 || gespielt === 0) {
    return <div className="bl-leer">Saison {saisonNr} hat noch keinen gebuchten Spieltag. Danach steht hier die Tabelle.</div>;
  }

  return (
    <>
      <section className="bl-kacheln">
        <Kachel titel={`Saison ${saisonNr} · ${gespielt >= spieltageGesamt ? "abgeschlossen" : "läuft"}`} voll wert={<>{gespielt} <small>von {spieltageGesamt} Spieltagen</small></>} unter={`${zeilen.length} Teams`} />
        <Kachel titel={`Tabellenführer${ligaName}`} bild={wappen(fuehrend)} wert={fuehrend ? <>{z(fuehrend.saison.punkte, 0)} <small>Pkt.</small></> : "–"} unter={fuehrend ? <em><TeamLink id={fuehrend.team.teamId}>{fuehrend.team.name}</TeamLink></em> : null} inhalt={top6(spitze, "Tabellenpunkte", (x) => z(x.saison.punkte, 0))} />
        <Kachel titel={`Meiste Siege${ligaName}`} bild={wappen(sieger)} wert={sieger ? z(siege(sieger), 0) : "–"} unter={sieger ? <em><TeamLink id={sieger.team.teamId}>{sieger.team.name}</TeamLink></em> : null} inhalt={top6(nachSiegen, "Siege", (x) => z(siege(x), 0), "3-Punkte- und 2-Punkte-Siege zusammen.")} />
        <Kachel titel="Meiste Player Points" bild={wappen(pp)} wert={pp ? z(pp.saison.pp) : "–"} unter={pp ? <em><TeamLink id={pp.team.teamId}>{pp.team.name}</TeamLink></em> : null} inhalt={top6(nachPp, "Meiste Player Points", (x) => z(x.saison.pp), "Beide Ligen.")} />
        <Kachel titel="Meiste Medaillenpunkte" bild={wappen(mp)} wert={mp ? z(mp.medaillenPunkte) : "–"} unter={mp ? <em><TeamLink id={mp.team.teamId}>{mp.team.name}</TeamLink></em> : null} inhalt={top6(nachMp, "Meiste Medaillenpunkte", (x) => z(x.medaillenPunkte), "Platz je Disziplin, Stand heute. Gebucht wird am Saisonende.")} />
        <Kachel titel="Meiste Goldmedaillen" bild={gold && gold.plaetze.gold > 0 ? wappen(gold) : null} wert={gold && gold.plaetze.gold > 0 ? <>{gold.plaetze.gold} <small>×</small></> : "–"} unter={gold && gold.plaetze.gold > 0 ? <em><TeamLink id={gold.team.teamId}>{gold.team.name}</TeamLink></em> : "noch keine"} inhalt={top6(nachGold.filter((x) => x.plaetze.gold > 0), "Goldmedaillen", (x) => `${x.plaetze.gold} ×`, "Stand heute.")} />
        <Kachel titel="In Form" bild={wappen(form)} wert={form ? z(form.form) : "–"} unter={form ? <><em><TeamLink id={form.team.teamId}>{form.team.name}</TeamLink></em> · {letzteSpieltage(Math.min(3, gespielt))}</> : null} inhalt={top6(nachForm, "Player Points der letzten 3 Spieltage", (x) => z(x.form))} />
        <Kachel titel={meine?.team.name ?? "Mein Team"} mein bild={wappen(meine)} wert={meine && meinPlatz ? <>{meinPlatz}. <small>{z(meine.saison.punkte, 0)} Pkt.</small></> : "–"} unter={meine ? `${zweiLigen ? `Liga ${meine.saison.liga} · ` : ""}${z(meineSpitze - meine.saison.punkte, 0)} Pkt. zur Spitze` : "ohne Wertung"} />
      </section>
      <div className="bl-haupt bl-haupt--teams">
      <section className="bl-tafel">
        <header>
          <h2>{zweiLigen ? `Tabelle Liga ${liga}` : "Tabelle"}</h2>
          <small>Saison {saisonNr} · Stand heute, nach {gespielt} {gespielt === 1 ? "Spieltag" : "Spieltagen"}</small>
          <Chips<string>
            label="Wertung"
            wahl={["punkte", "pp", "mp"].includes(sort.k) ? sort.k : "punkte"}
            setze={(k) => setSort({ k, d: -1 })}
            optionen={[{ id: "punkte", text: "Tabellenpunkte" }, { id: "pp", text: "Player Points" }, { id: "mp", text: "Medaillen" }]}
          />
          {zweiLigen ? <Chips<"1" | "2"> label="Tabelle" wahl={String(liga) as "1" | "2"} setze={(v) => setLiga(Number(v) as BlLiga)} optionen={[{ id: "1", text: "Liga 1" }, { id: "2", text: "Liga 2" }]} /> : null}
        </header>
        <PlatzLegende team />
        <div className="bl-roll" style={{ ["--sp" as string]: raster }}>
          <Spaltenkopf spalten={spalten} sort={sort} onSort={(k) => setSort((alt) => naechsterSort(alt, k, k === "name"))} />
          <div className="bl-lr">
            {liste.map((x, i) => {
              const an = (k: string) => (sort.k === k ? " sortsp" : "");
              const bi = (k: 0 | 1 | 2 | 3) => (x.saison.bilanz ? oderStrich(x.saison.bilanz[k]) : "–");
              return (
                <div className={`bl-lz${x.team.teamId === ownTeamId ? " mein" : ""}`} key={x.team.teamId}>
                  <span className="mi"><span className={`bl-rg r${i + 1}`}>{i + 1}</span></span>
                  <span className={`li${an("name")}`}><WappenLink team={x.team} teamId={x.team.teamId} /><span className="bl-nm"><TeamLink id={x.team.teamId}>{x.team.name}</TeamLink></span></span>
                  <span className={`staerke${an("punkte")}`}>{z(x.saison.punkte, 0)}</span>
                  <span className={an("s3")}>{bi(0)}</span>
                  <span className={an("s2")}>{bi(1)}</span>
                  <span className={an("u")}>{bi(2)}</span>
                  <span className={an("n")}>{bi(3)}</span>
                  <Tz className={an("pp")} inhalt={<TipInhalt titel={`Player Points · ${x.team.name}`} zeilen={[...BL_ACHSEN.map((a) => ({ l: <><AchsenStrich achse={a} />{BL_ACHSE_LABEL[a]}</>, w: z(x.achsen[a]) })), { l: "Zusammen", w: z(x.saison.pp), summe: true }]} />}>{z(x.saison.pp)}</Tz>
                  {BL_ACHSEN.map((a) => <span key={a} className={an(a)}>{x.achsen[a] ? z(x.achsen[a]) : <span className="bl-m0">–</span>}</span>)}
                  <span className={`punkte${an("mp")}`}>{z(x.medaillenPunkte)}</span>
                  <span className={an("gold")}>{oderStrich(x.plaetze.gold)}</span>
                  <span className={an("silber")}>{oderStrich(x.plaetze.silber)}</span>
                  <span className={an("bronze")}>{oderStrich(x.plaetze.bronze)}</span>
                  <span className={an("top5")}>{oderStrich(x.plaetze.top5)}</span>
                  <span className={an("top10")}>{oderStrich(x.plaetze.top10)}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <section className="bl-tafel bl-t25">
        <header>
          <h2>Die Besten je Disziplin</h2>
          <small>diese Saison · alle Teams</small>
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
            <span><AchsenStrich achse={disz.achse} />Saison {saisonNr}</span>
            <span className="bz">{BL_ACHSE_LABEL[disz.achse]}</span>
          </div>
        ) : null}
        <div className="bl-roll" style={{ ["--sp" as string]: t25Spalten }}>
          <div className="bl-lk bl-kp">
            <span className="mi starr">#</span>
            <span className="li starr">Team</span>
            <span className="mi starr">Liga</span>
            <span className="starr sort">PP</span>
            <span className="starr">Med.</span>
            <span className="starr">Ewig</span>
          </div>
          <div className="bl-lr">
            {dfeld.map((r) => (
              <div className={`bl-lz${r.x.team.teamId === ownTeamId ? " mein" : ""}`} key={r.x.team.teamId}>
                <span className="mi"><span className={`bl-rg r${r.platz}`}>{r.platz}</span></span>
                <span className="li"><WappenLink team={r.x.team} teamId={r.x.team.teamId} /><span className="bl-nm"><TeamLink id={r.x.team.teamId}>{r.x.team.name}</TeamLink></span></span>
                <span className="mi">{r.x.saison.liga ? <span className={`bl-lg l${r.x.saison.liga}`}>{r.x.saison.liga}</span> : "–"}</span>
                <span className="staerke sortsp">{z(r.pp)}</span>
                <span className="punkte">{z(r.mp)}</span>
                <span>{r.ewig ? `${r.ewig}.` : "–"}</span>
              </div>
            ))}
            {dfeld.length === 0 ? <div className="bl-leer">Noch keine Punkte in dieser Disziplin.</div> : null}
          </div>
        </div>
      </section>
      </div>
    </>
  );
}
