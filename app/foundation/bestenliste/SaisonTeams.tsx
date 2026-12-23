"use client";

/**
 * BESTENLISTE, Teams in der laufenden Saison: die heutige Tabelle mit denselben Spalten wie die ewige, dazu Player Points je Bereich
 * und die Disziplin-Medaillen, wie sie heute ausfielen.
 */
import { useMemo, useState } from "react";

import {
  AchsenStrich,
  Chips,
  Medaille,
  Spaltenkopf,
  TipInhalt,
  Tz,
  Wappen,
  naechsterSort,
  oderStrich,
  sortiere,
  z,
  type Sort,
  type Spalte,
} from "@/app/foundation/bestenliste/teile";
import { PlatzLegende } from "@/app/foundation/bestenliste/SpielerEwig";
import { BL_ACHSEN, BL_ACHSE_LABEL } from "@/lib/foundation/bestenlisten/saisons";
import type { BlSaisonTeam } from "@/lib/foundation/bestenlisten/saison-modell";
import type { BlLiga } from "@/lib/foundation/bestenlisten/team-modell";

type Props = { zeilen: BlSaisonTeam[]; zweiLigen: boolean; ownTeamId: string | null; saisonNr: number; gespielt: number };

export default function SaisonTeams({ zeilen, zweiLigen, ownTeamId, saisonNr, gespielt }: Props) {
  const eigene = zeilen.find((x) => x.team.teamId === ownTeamId)?.saison.liga ?? 1;
  const [liga, setLiga] = useState<BlLiga>(eigene);
  const [sort, setSort] = useState<Sort>({ k: "punkte", d: -1 });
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
    { k: "name", kopf: "Team", breite: "minmax(12em, 1fr)", art: "li", titel: "Team" },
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

  if (zeilen.length === 0 || gespielt === 0) {
    return <div className="bl-leer">Saison {saisonNr} hat noch keinen gebuchten Spieltag. Danach steht hier die Tabelle.</div>;
  }

  return (
    <div className="bl-haupt bl-haupt--voll">
      <section className="bl-tafel">
        <header>
          <h2>{zweiLigen ? `Tabelle Liga ${liga}` : "Tabelle"}</h2>
          <small>Saison {saisonNr} · Stand heute, nach {gespielt} Spieltagen</small>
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
                  <span className={`li${an("name")}`}><Wappen team={x.team} /><span className="bl-nm">{x.team.name}</span></span>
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
    </div>
  );
}
