"use client";

/**
 * BESTENLISTE, ENTWICKLUNG (Chris, 26.12.): die 20 größten Auf- und Absteiger bei den Attributen über Liga 1 und 2.
 * Die Zahlen sind für alle aufgedeckt; einzelne Attributwerte werden hier nicht gezeigt. Rechnung: `entwicklung-modell.ts`.
 */
import { useMemo } from "react";

import {
  Chips,
  KlassenBild,
  Portrait,
  Spaltenkopf,
  TipInhalt,
  Tz,
  naechsterSort,
  sortiere,
  z,
  type Sort,
  type Spalte,
  type TeamKurz,
  WappenLink,
} from "@/app/foundation/bestenliste/teile";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueEntwicklungsRangliste, entwicklungsListen, type EntwicklungsZeile } from "@/lib/foundation/bestenlisten/entwicklung-modell";
import { TeamLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Props = {
  gameState: GameState;
  teams: Map<string, TeamKurz>;
  zweiLigen: boolean;
  ownTeamId: string | null;
  saisonNr: number;
  gespielt: number;
  spieltageGesamt: number;
  onSpieler?: (spielerId: string) => void;
};

type Zeige = "alle" | "1" | "2";

const mitVorzeichen = (wert: number) => `${wert > 0 ? "+" : ""}${z(wert)}`;
const farbe = (wert: number) => (wert > 0 ? "hoch" : wert < 0 ? "runter" : "");

export default function Entwicklung({ gameState, teams, zweiLigen, ownTeamId, saisonNr, gespielt, spieltageGesamt, onSpieler }: Props) {
  const [zeige, setZeige] = useSeitenStand<Zeige>(`bl:entwicklung:zeige`, "alle");
  const rangliste = useMemo(() => baueEntwicklungsRangliste(gameState), [gameState]);
  const listen = useMemo(() => entwicklungsListen(rangliste, zeige === "alle" ? null : (Number(zeige) as 1 | 2)), [rangliste, zeige]);

  if (rangliste.length === 0) {
    return <div className="bl-leer">Saison {saisonNr} hat noch keinen gebuchten Spieltag. Danach steht hier, wer sich am stärksten verändert hat.</div>;
  }

  return (
    <>
      <div className="bl-ew-kopf">
        <span>
          Veränderung der Attribute seit Saisonstart, nach {gespielt} von {spieltageGesamt} Spieltagen. Ohne Prognose.
          {" "}
          <small>{listen.gewertet} Spieler gewertet.</small>
        </span>
        {zweiLigen ? (
          <Chips<Zeige>
            label="Zeige"
            wahl={zeige}
            setze={setZeige}
            optionen={[{ id: "alle", text: "Alle" }, { id: "1", text: "Liga 1" }, { id: "2", text: "Liga 2" }]}
          />
        ) : null}
      </div>
      <div className="bl-haupt bl-haupt--entwicklung">
        <Liste titel="Top 20" art="auf" zeilen={listen.auf} teams={teams} zweiLigen={zweiLigen} ownTeamId={ownTeamId} onSpieler={onSpieler} />
        <Liste titel="Bottom 20" art="ab" zeilen={listen.ab} teams={teams} zweiLigen={zweiLigen} ownTeamId={ownTeamId} onSpieler={onSpieler} />
      </div>
    </>
  );
}

function Liste({
  titel,
  art,
  zeilen,
  teams,
  zweiLigen,
  ownTeamId,
  onSpieler,
}: {
  titel: string;
  art: "auf" | "ab";
  zeilen: EntwicklungsZeile[];
  teams: Map<string, TeamKurz>;
  zweiLigen: boolean;
  ownTeamId: string | null;
  onSpieler?: (spielerId: string) => void;
}) {
  // Beide Listen beginnen mit dem stärksten Ausschlag: oben der größte Zuwachs, unten der größte Verlust.
  const [sort, setSort] = useSeitenStand<Sort>(`bl:entwicklung:${art}:sort`, { k: "rang", d: art === "auf" ? 1 : -1 });
  const teamName = (id: string) => teams.get(id)?.name ?? id;
  const werte: Record<string, (x: EntwicklungsZeile) => number | string | null> = {
    rang: (x) => x.rang,
    name: (x) => x.name,
    team: (x) => teamName(x.teamId),
    liga: (x) => x.liga,
    schnitt: (x) => x.schnitt,
  };
  const liste = sortiere(zeilen, werte[sort.k] ?? werte.rang!, sort.d, (a, b) => a.rang - b.rang);

  const spalten: Spalte[] = [
    { k: "rang", kopf: "#", breite: "3em", art: "mi", titel: "Platz", erklaerung: "Platz unter allen Gewerteten, 1 = größter Zuwachs." },
    { k: "name", kopf: "Spieler", breite: "minmax(10em, 1fr)", art: "li", titel: "Spieler" },
    { k: "team", kopf: "Team", breite: "minmax(9em, 0.8fr)", art: "li", titel: "Team" },
    ...(zweiLigen ? [{ k: "liga", kopf: "Liga", breite: "2.8em", art: "mi" as const, titel: "Liga" }] : []),
    { k: "schnitt", kopf: "Ø je Attribut", breite: "7.5em", titel: "Ø je Attribut", erklaerung: "Seit Saisonstart, im Schnitt der zwölf Attribute. Die Summe steht beim Überfahren der Zahl." },
  ];

  return (
    <section className="bl-tafel" data-testid={`bl-entwicklung-${art}`}>
      <header>
        <h2>{titel}</h2>
        <small>{art === "auf" ? "größter Zuwachs" : "größter Verlust"}</small>
      </header>
      <div className="bl-roll" style={{ ["--sp" as string]: spalten.map((s) => s.breite).join(" ") }}>
        <Spaltenkopf spalten={spalten} sort={sort} onSort={(k) => setSort((alt) => naechsterSort(alt, k, k !== "schnitt"))} />
        <div className="bl-lr bl-lr--fuellt">
          {liste.map((x) => (
            <div className={`bl-lz${x.teamId === ownTeamId ? " mein" : ""}`} key={x.playerId} data-testid="bl-entwicklung-zeile">
              <span className="mi"><span className="bl-rg">{x.rang}</span></span>
              <span className="li klick" onClick={onSpieler ? () => onSpieler(x.playerId) : undefined}>
                <Portrait s={x} />
                <span className="bl-nm">{x.name}</span>
                <KlassenBild klasse={x.klasse} />
              </span>
              <span className="li bl-ew-team">
                <WappenLink team={teams.get(x.teamId)} teamId={x.teamId} />
                <span><TeamLink id={x.teamId}>{teamName(x.teamId)}</TeamLink></span>
              </span>
              {zweiLigen ? <span className="mi">{x.liga ? <span className={`bl-lg l${x.liga}`}>{x.liga}</span> : "–"}</span> : null}
              <Tz
                className="bl-ew-wert"
                inhalt={<TipInhalt titel={x.name} zeilen={[{ l: "Alle zwölf Attribute zusammen", w: mitVorzeichen(x.summe) }]} fuss="Seit Saisonstart, ohne Prognose." />}
              >
                <b className={farbe(x.schnitt)}>{mitVorzeichen(x.schnitt)}</b>
              </Tz>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
