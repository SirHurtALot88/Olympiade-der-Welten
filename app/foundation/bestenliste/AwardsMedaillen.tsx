"use client";

/**
 * BESTENLISTE, Awards: Disziplin-Medaillen mit Preisgeld. Links der Medaillenspiegel je Liga mit dem Geld, rechts das Podium aller
 * zwanzig Disziplinen. Abgeschlossene Saisons zeigen die gebuchte Vergabe, die laufende den Stand, als wäre heute Schluss
 * (gerechnet mit derselben Funktion wie die Buchung). Löst die alte Medaillen-Sicht aus `LeadersModern` ab.
 */

import {
  AchsenStrich,
  ACHSE_FARBE,
  Chips,
  DisziplinBild,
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
  type TeamKurz,
  WappenLink,
} from "@/app/foundation/bestenliste/teile";
import type { BlAwardSaison } from "@/lib/foundation/bestenlisten/awards-modell";
import type { BlDisziplin } from "@/lib/foundation/bestenlisten/spieler-modell";
import { LEADERS_PRAEMIE } from "@/lib/foundation/leaders-modern";
import { PODEST_PUNKTE, PODEST_PUNKTE_TEXT, podestPunkte } from "@/lib/foundation/medaillen-punkte";
import { TeamLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

const MED = ["gold", "silber", "bronze"] as const;

type Props = {
  saison: BlAwardSaison;
  disziplinen: BlDisziplin[];
  teams: Map<string, TeamKurz>;
  /** Liga je Team in dieser Saison (leer ohne zwei Ligen). */
  ligaVonTeam: Map<string, 1 | 2>;
  zweiLigen: boolean;
  ownTeamId: string | null;
  /** Gewertete Spieltage der laufenden Saison. */
  spieltag: number;
};

type Zeile = { teamId: string; name: string; g: number; s: number; b: number; geld: number; farbe: number; disz: Array<{ d: BlDisziplin; platz: 1 | 2 | 3 }> };

export default function AwardsMedaillen({ saison, disziplinen, teams, ligaVonTeam, zweiLigen, ownTeamId, spieltag }: Props) {
  const eigeneLiga = (ownTeamId ? ligaVonTeam.get(ownTeamId) : null) ?? 1;
  const [liga, setLiga] = useSeitenStand<1 | 2>("bl:medaillen:liga", eigeneLiga);
  const [sort, setSort] = useSeitenStand<Sort>("bl:medaillen:sort", { k: "rang", d: 1 });
  const vergabe = saison.medaillen;
  const teamName = (id: string) => teams.get(id)?.name ?? id;

  if (!vergabe) {
    return (
      <div className="bl-leer" data-testid="bl-medaillen-leer">
        {saison.laufend ? "Dieser Spielstand vergibt keine Disziplin-Medaillen." : `In Saison ${saison.nr} wurden keine Medaillen vergeben.`}
      </div>
    );
  }

  const inLiga = vergabe.medaillen.filter((m) => !zweiLigen || m.liga === liga);
  const teamIds = new Set<string>(inLiga.map((m) => m.teamId));
  for (const [id, l] of ligaVonTeam) if (l === liga) teamIds.add(id);
  if (!zweiLigen) for (const id of teams.keys()) teamIds.add(id);
  const zeilen: Zeile[] = [...teamIds].map((teamId) => {
    const eigene = inLiga.filter((m) => m.teamId === teamId);
    return {
      teamId,
      name: teamName(teamId),
      g: eigene.filter((m) => m.platz === 1).length,
      s: eigene.filter((m) => m.platz === 2).length,
      b: eigene.filter((m) => m.platz === 3).length,
      geld: eigene.reduce((a, m) => a + m.geld, 0),
      farbe: vergabe.geldJeTeam[teamId]?.farbe ?? 0,
      disz: disziplinen.flatMap((d) => eigene.filter((m) => m.disziplinId === d.id).map((m) => ({ d, platz: m.platz }))),
    };
  });
  const punkte = (x: Zeile) => podestPunkte(x.g, x.s, x.b);
  const nachRang = [...zeilen].sort((a, b) => punkte(b) - punkte(a) || b.g - a.g || b.s - a.s || a.name.localeCompare(b.name, "de"));
  const rang = new Map(nachRang.map((x, i) => [x.teamId, i + 1] as const));
  const WERT: Record<string, (x: Zeile) => string | number> = {
    rang: (x) => rang.get(x.teamId)!, team: (x) => x.name, g: (x) => x.g, s: (x) => x.s, b: (x) => x.b, punkte, geld: (x) => x.geld, farbe: (x) => x.farbe,
  };
  const liste = sortiere(zeilen, WERT[sort.k] ?? WERT.rang!, sort.d, (a, b) => rang.get(a.teamId)! - rang.get(b.teamId)!);
  const hatFarbe = vergabe.farbMeister.length > 0;
  const praemie = LEADERS_PRAEMIE[zweiLigen ? liga : 1];

  const spalten: Spalte[] = [
    { k: "rang", kopf: "#", breite: "2em", art: "mi", titel: "Rang", erklaerung: `Nach Punkten (${PODEST_PUNKTE_TEXT}), bei Gleichstand nach Gold, dann Silber.` },
    { k: "team", kopf: "Team", breite: "minmax(9em, 14em)", art: "li", titel: "Team" },
    { k: "g", kopf: <Medaille farbe="gold" />, breite: "2.4em", titel: `Gold · ${PODEST_PUNKTE.gold} Punkte` },
    { k: "s", kopf: <Medaille farbe="silber" />, breite: "2.4em", titel: `Silber · ${PODEST_PUNKTE.silber} Punkte` },
    { k: "b", kopf: <Medaille farbe="bronze" />, breite: "2.4em", titel: `Bronze · ${PODEST_PUNKTE.bronze} Punkt` },
    { k: "punkte", kopf: "Punkte", breite: "3.8em", titel: "Medaillen-Punkte", erklaerung: `${PODEST_PUNKTE_TEXT}.` },
    { k: "geld", kopf: "Preisgeld", breite: "5em", titel: "Preisgeld der Medaillen", erklaerung: `Je Medaille Gold ${z(praemie[0])} C, Silber ${z(praemie[1])} C, Bronze ${z(praemie[2])} C. Geteilte Medaillen teilen das Geld.` },
    ...(hatFarbe ? [{ k: "farbe", kopf: "Farb-M.", breite: "4em", titel: "Farb-Meister-Geld" }] : []),
    { k: "disz", kopf: "Medaillen in", breite: "minmax(6em, 1fr)", art: "li" as const, titel: "Disziplinen mit Medaille", sortierbar: false },
  ];

  const summeGeld = zeilen.reduce((a, x) => a + x.geld, 0);
  const offen = saison.laufend && !saison.medaillenGebucht ? disziplinen.filter((d) => (saison.gespieltJeDisziplin?.[d.id] ?? 0) < 2).length : 0;

  return (
    <div className="bl-haupt bl-haupt--medaillen">
      <section className="bl-tafel" data-testid="bl-medaillenspiegel" style={{ ["--sp" as string]: spalten.map((s) => s.breite).join(" ") }}>
        <header>
          <h2>Medaillen und Preisgeld</h2>
          <small>
            {saison.laufend && !saison.medaillenGebucht ? `Stand nach Spieltag ${spieltag} · noch nicht ausgezahlt` : `Saison ${saison.nr} · ausgezahlt`} · {z(summeGeld)} C · {PODEST_PUNKTE_TEXT}
          </small>
          {zweiLigen ? <Chips label="Liga" wahl={String(liga)} setze={(w) => setLiga(Number(w) as 1 | 2)} optionen={[{ id: "1", text: "Liga 1" }, { id: "2", text: "Liga 2" }]} /> : null}
        </header>
        <div className="bl-roll">
          <Spaltenkopf spalten={spalten} sort={sort} onSort={(k) => setSort((a) => naechsterSort(a, k, k === "rang" || k === "team"))} />
          <div className="bl-lr bl-lr--fuellt">
            {liste.map((x) => (
              <div key={x.teamId} className={`bl-lz${x.teamId === ownTeamId ? " mein" : ""}`} data-testid="bl-medaillen-zeile">
                <span className="mi"><span className={`bl-rg r${rang.get(x.teamId)}`}>{rang.get(x.teamId)}</span></span>
                <span className="li"><WappenLink team={teams.get(x.teamId)} teamId={x.teamId} /><span className="bl-nm"><TeamLink id={x.teamId}>{x.name}</TeamLink></span></span>
                <span>{oderStrich(x.g)}</span>
                <span>{oderStrich(x.s)}</span>
                <span>{oderStrich(x.b)}</span>
                <span className="staerke">{oderStrich(punkte(x))}</span>
                <Tz
                  className={x.geld ? "punkte" : undefined}
                  inhalt={
                    <TipInhalt
                      titel={`Preisgeld · ${x.name}`}
                      zeilen={[
                        ...inLiga.filter((m) => m.teamId === x.teamId).sort((a, b) => a.platz - b.platz).map((m) => ({ l: <><Medaille farbe={MED[m.platz - 1]!} />{disziplinen.find((d) => d.id === m.disziplinId)?.name ?? m.disziplinId}{m.geteilt ? " (geteilt)" : ""}</>, w: `${z(m.geld, 2)} C` })),
                        { l: "Zusammen", w: `${z(x.geld, 2)} C`, summe: true },
                      ]}
                      fuss={saison.laufend && !saison.medaillenGebucht ? "Wäre heute Schluss. Ausgezahlt wird am Saisonende." : undefined}
                    />
                  }
                >
                  {x.geld ? `${z(x.geld)} C` : <span className="bl-m0">–</span>}
                </Tz>
                {hatFarbe ? <span>{x.farbe ? `${z(x.farbe)} C` : <span className="bl-m0">–</span>}</span> : null}
                <span className="li bl-dzl">
                  {x.disz.sort((a, b) => a.platz - b.platz).map(({ d, platz }) => (
                    <Tz key={d.id} inhalt={<TipInhalt titel={d.name} zeilen={[{ l: x.name, w: ["Gold", "Silber", "Bronze"][platz - 1] }]} />}>
                      <DisziplinBild id={d.id} name={d.name} />
                      <Medaille farbe={MED[platz - 1]!} />
                    </Tz>
                  ))}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="bl-tafel" data-testid="bl-podien">
        <header>
          <h2>Podium je Disziplin</h2>
          <small>{zweiLigen ? `Liga ${liga} · ` : ""}Ergebnispunkte der Saison{offen ? ` · ${offen} Disziplinen noch offen` : ""}</small>
        </header>
        <div className="bl-podien">
          {disziplinen.map((d) => {
            const podium = inLiga.filter((m) => m.disziplinId === d.id).sort((a, b) => a.platz - b.platz || b.wert - a.wert);
            const n = saison.gespieltJeDisziplin?.[d.id] ?? 0;
            return (
              <div key={d.id} className={`bl-pod${podium.some((m) => m.teamId === ownTeamId) ? " mein" : ""}`} style={{ ["--bf" as string]: ACHSE_FARBE[d.achse] }}>
                <div className="bl-pod-kopf">
                  <AchsenStrich achse={d.achse} />
                  <DisziplinBild id={d.id} name={d.name} />
                  <b>{d.name}</b>
                  {saison.laufend && !saison.medaillenGebucht ? <small>{n >= 2 ? "fertig" : `${n}/2`}</small> : null}
                </div>
                {podium.length ? (
                  <>
                    {podium.slice(0, 3).map((m) => (
                      <Tz
                        key={m.teamId}
                        className={`bl-pod-z${m.teamId === ownTeamId ? " mein" : ""}`}
                        inhalt={<TipInhalt titel={`${d.name} · ${["Gold", "Silber", "Bronze"][m.platz - 1]}`} zeilen={[{ l: teamName(m.teamId), w: `${z(m.wert)} Ergebnispunkte` }, { l: "Preisgeld", w: `${z(m.geld, 2)} C` }]} fuss={m.geteilt ? "Geteilte Medaille, das Geld wird geteilt." : undefined} />}
                      >
                        <Medaille farbe={MED[m.platz - 1]!} />
                        <WappenLink team={teams.get(m.teamId)} teamId={m.teamId} />
                        <span><TeamLink id={m.teamId}>{teamName(m.teamId)}</TeamLink></span>
                      </Tz>
                    ))}
                    {podium.length > 3 ? (
                      <Tz
                        className={`bl-pod-mehr${podium.slice(3).some((m) => m.teamId === ownTeamId) ? " mein" : ""}`}
                        inhalt={
                          <TipInhalt
                            titel={`${d.name} · alle Medaillen`}
                            zeilen={podium.map((m) => ({ l: <><Medaille farbe={MED[m.platz - 1]!} />{teamName(m.teamId)}</>, w: `${z(m.wert)} · ${z(m.geld, 2)} C` }))}
                            fuss="Ergebnispunkte und Preisgeld. Geteilte Medaillen teilen das Geld."
                          />
                        }
                      >
                        +{podium.length - 3} weitere
                      </Tz>
                    ) : null}
                  </>
                ) : (
                  <div className="bl-pod-leer">noch nicht gespielt</div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
