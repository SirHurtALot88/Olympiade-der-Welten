"use client";

/**
 * ANSICHT „FANS“ der Marketing-Seite (22.12., docs/design/marketing-preisgeld-konzept-21-12.md, Mockup public/mockups/marketing-preisgeld-21-12.html).
 * Reine Anzeige: Fanbasis je Spieltag, Gruende, Heimspiele, Fans der Liga und das Fanprofil. Alle Zahlen stammen aus `holeArenaStand` und
 * `marketingTeamUebersicht`, denselben Funktionen, die die Buchung lesen. Nichts wird hier gerechnet, was Geld oder Wertung bewegt.
 */

import { useEffect, useMemo, useRef, useState } from "react";

import { heimspieleDerSaison, heimSpieltage, holeArenaStand } from "@/lib/arena/arena-stand";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { gesamtPlaetze } from "@/lib/arena/arena-modell";
import { fanGruendeAnzeige, topstarAnzeige, type FanGrund } from "@/lib/arena/fan-modell";
import type { GameState } from "@/lib/data/olyDataTypes";
import { FANPROFILE, type Fanfarbe } from "@/lib/marketing/marketing-daten";
import type { MarketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { getLeagueOf } from "@/lib/season/league-split";
import { festerEigenerTopf } from "@/lib/sponsors/sponsor-topf-eingaben";
import { TeamLink } from "@/components/foundation/broadcast";

import { C2, FarbeBalken, Liste, MINUS, ganz, tonWort, vz } from "./marketing-bausteine";

/** Ab hier gilt ein Platzbereich als ausverkauft (Anzeige gerundet auf 100 %). */
const AUSVERKAUFT = 0.995;
const HEIMSPIELE_SICHTBAR = 5;

function Kennzahl({ titel, wert, klein, unten, testId }: { titel: string; wert: string; klein?: string; unten: string; testId?: string }) {
  return (
    <div data-testid={testId}>
      <em>{titel}</em>
      <b className="bc-t">{wert}{klein ? <small> {klein}</small> : null}</b>
      <span>{unten}</span>
    </div>
  );
}

/** Fanbasis als Linie je Spieltag. Gezeichnet in echter Pixelgroesse, damit die Schrift nicht verzerrt. */
function FanLinie({ werte, anker, spieltage, heimTage }: { werte: number[]; anker: number; spieltage: number; heimTage: number[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [mass, setMass] = useState({ b: 1100, h: 270, f: 14 });
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const messen = () => {
      const b = el.clientWidth;
      const h = el.clientHeight;
      if (b > 0 && h > 0) setMass({ b, h, f: parseFloat(getComputedStyle(el).fontSize) || 14 });
    };
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { b, h, f } = mass;
  const links = f * 4;
  const rechts = f * 1.2;
  const oben = f * 1.8;
  const unten = f * 3.6;
  const alle = [...werte, anker];
  const roh = Math.max(Math.max(...alle) - Math.min(...alle), 200);
  const schritt = [50, 100, 200, 500, 1000, 2000, 5000].find((s) => roh / s <= 5) ?? 10000;
  const min = Math.floor((Math.min(...alle) - roh * 0.2) / schritt) * schritt;
  const max = Math.ceil((Math.max(...alle) + roh * 0.2) / schritt) * schritt;
  const x = (i: number) => links + (i / Math.max(1, spieltage)) * (b - links - rechts);
  const y = (v: number) => oben + (1 - (v - min) / Math.max(1, max - min)) * (h - oben - unten);
  const letzter = werte.length - 1;
  const linie = werte.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const achsen: number[] = [];
  for (let v = Math.max(0, min); v <= max; v += schritt) achsen.push(v);

  return (
    <div className="mk-linie" ref={box} data-testid="mk-fanlinie">
      <svg width={b} height={h} role="img" aria-label={`Fanbasis je Spieltag, zuletzt ${ganz(werte[letzter] ?? 0)} Fans`}>
        {letzter < spieltage ? (
          <>
            <rect className="mk-l-rest" x={x(letzter)} y={oben} width={Math.max(0, x(spieltage) - x(letzter))} height={h - oben - unten} />
            <text className="mk-l-resttext" x={(x(letzter) + x(spieltage)) / 2} y={oben + f * 1.2} textAnchor="middle">NOCH NICHT GESPIELT</text>
          </>
        ) : null}
        {achsen.map((v) => (
          <g key={v}>
            <line className="mk-l-gitter" x1={links} x2={b - rechts} y1={y(v)} y2={y(v)} />
            <text className="mk-l-achse" x={links - f * 0.6} y={y(v) + f * 0.3} textAnchor="end">{ganz(v)}</text>
          </g>
        ))}
        <line className="mk-l-anker" x1={links} x2={b - rechts} y1={y(anker)} y2={y(anker)} />
        <text className="mk-l-ankertext" x={b - rechts - f * 0.4} y={y(anker) - f * 0.5} textAnchor="end">
          Stammkundschaft {ganz(anker)} · dahin ziehen die Fans langsam zurück
        </text>
        {werte.length > 1 ? <polyline className="mk-l-flaeche" points={`${x(0)},${h - unten} ${linie} ${x(letzter)},${h - unten}`} /> : null}
        {werte.length > 1 ? <polyline className="mk-l-kurve" points={linie} /> : null}
        {werte.map((v, i) => {
          const d = i === 0 ? 0 : v - werte[i - 1]!;
          // Bei vielen Punkten nur jeden zweiten beschriften, sonst ueberlappen die Zahlen.
          const beschriftet = i > 0 && (letzter <= 12 || i === letzter || (letzter - i) % 2 === 0);
          return (
            <g key={i}>
              <circle className="mk-l-punkt" cx={x(i)} cy={y(v)} r={f * 0.36}>
                <title>{`${i === 0 ? "Start" : `Spieltag ${i}`}: ${ganz(v)} Fans`}</title>
              </circle>
              {beschriftet ? (
                <text className={`mk-l-delta ${d < 0 ? "is-ne" : d > 0 ? "is-po" : ""}`} x={x(i)} y={d < 0 ? y(v) + f * 1.6 : y(v) - f * 0.9} textAnchor="middle">
                  {d > 0 ? "+" : d < 0 ? MINUS : "±"}{ganz(Math.abs(d))}
                </text>
              ) : null}
            </g>
          );
        })}
        {Array.from({ length: spieltage + 1 }, (_, i) => (
          <g key={i}>
            <text className={`mk-l-tag${i === letzter ? " is-jetzt" : ""}`} x={x(i)} y={h - unten + f * 1.4} textAnchor={i === 0 ? "start" : i === spieltage ? "end" : "middle"}>
              {i === 0 ? "START" : i}
            </text>
            {heimTage.includes(i) ? (
              <g>
                <rect className="mk-l-heim" x={x(i) - f * 0.7} y={h - unten + f * 1.9} width={f * 1.4} height={f * 1.3} rx={f * 0.25} />
                <text className="mk-l-heimtext" x={x(i)} y={h - unten + f * 2.9} textAnchor="middle">H</text>
              </g>
            ) : null}
          </g>
        ))}
      </svg>
    </div>
  );
}

function GrundBlock({ titel, summe, gruende, neutral = false }: { titel: string; summe: number; gruende: readonly FanGrund[] | undefined; neutral?: boolean }) {
  const liste = fanGruendeAnzeige(gruende, 4);
  const max = Math.max(1, ...liste.map((g) => Math.abs(g.delta)));
  return (
    <div className="mk-gb">
      <div className="mk-gb-kopf"><h4>{titel}</h4><b className="bc-t">{vz(Math.round(summe))} Fans</b></div>
      {liste.length === 0 ? <p className="mk-note">Keine nennenswerten Gründe.</p> : null}
      {liste.map((g) => (
        <div className="mk-gr" key={g.id}>
          {/* Die Saison-Summe behält den Namen des ersten Eintrags („über“ oder „unter“); hier steht er neutral. */}
          <span>{g.id === "erwartung" && neutral ? "Ergebnisse gegen die Erwartung" : g.label}</span>
          <span className="mk-gr-balken"><i className={g.delta < 0 ? "is-ne" : "is-po"} style={{ width: `${(Math.abs(g.delta) / max) * 100}%` }} /></span>
          <b className={`bc-t ${g.delta < 0 ? "bc-delta bc-minus" : "bc-delta bc-plus"}`}>{vz(g.delta)}</b>
        </div>
      ))}
    </div>
  );
}

function FanProfil({ u }: { u: MarketingTeamUebersicht }) {
  const p = u.profil;
  const achse = 50 + p.ton * 50;
  const start = FANPROFILE[u.teamId]?.farbeStart ?? ([5, 5, 5, 5] as Fanfarbe);
  const nachPassung = [...u.zeilen].sort((a, b) => b.ergebnis.passung - a.ergebnis.passung);
  const mittel = u.zeilen.length ? u.zeilen.reduce((s, z) => s + z.ergebnis.passung, 0) / u.zeilen.length : null;
  const faktor = (v: number) => `×${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const namen = (liste: typeof nachPassung) => liste.map((z) => `${z.name} ${faktor(z.ergebnis.passung)}`).join(" · ");
  const lieblinge = nachPassung.filter((z) => z.ergebnis.passung > 1).slice(0, 3);
  const fremde = [...nachPassung].reverse().filter((z) => z.ergebnis.passung < 1).slice(0, 3);
  return (
    <section className="fin-pan mk-profil" aria-label="Deine Fans" data-testid="mk-kontext-fan">
      <div className="fin-pk">
        <h2>Deine Fans</h2>
        <span className="fin-sp" />
        <span className="fin-hin">Wer sie sind</span>
      </div>
      <div className="fin-kb">
        <div className="mk-kopf">
          <h3>{p.zielgruppe}</h3>
          <div className="mk-ton"><u style={{ left: `${achse}%` }} /></div>
          <div className="mk-ton-l">
            <span>Bösewicht</span>
            <span className="mk-ton-wert" data-bc-tip="Schlechte Manieren sind kein schlechtes Marketing: der Ton dreht nur die Richtung, Kante schlägt die brave Mitte.">
              Ton {vz(Math.round(p.ton * 100) / 100)} · {tonWort(p.ton)}
            </span>
            <span>Liebling</span>
          </div>
        </div>
        <Liste titel="Fans mögen" daten={p.mag} art="po" />
        <Liste titel="Fans meiden" daten={p.meidet} art="ne" />
        <div className="mk-liste">
          <h4>Farbe der Fans</h4>
          <FarbeBalken farbe={p.fanfarbe} start={start} />
        </div>
        {mittel != null ? (
          <div className="mk-liste" data-testid="mk-fan-passung">
            <h4>So gut passt dein Kader</h4>
            <div className="mk-zl"><span>Passung im Mittel (1,00 = neutral)</span><b className="bc-t">{faktor(mittel)}</b></div>
            <div className="mk-zl mk-zl-hoch"><span>Lieblinge der Fans</span><b className="bc-t">{lieblinge.length ? namen(lieblinge) : "keine"}</b></div>
            <div className="mk-zl mk-zl-hoch"><span>Passen nicht</span><b className="bc-t">{fremde.length ? namen(fremde) : "keine"}</b></div>
            <p className="mk-note">Die Passung entscheidet, wie viel Werbegeld ein Spieler bringt: Reiter <b>Marketing</b>.</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function MarketingFans({ gameState, teamId, u }: { gameState: GameState; teamId: string; u: MarketingTeamUebersicht }) {
  const aktiv = arenaAktiv(gameState);
  const stand = useMemo(() => holeArenaStand(gameState, teamId), [gameState, teamId]);
  const liga = getLeagueOf(gameState, teamId);
  const rangliste = useMemo(
    () =>
      gameState.teams
        .filter((t) => liga == null || getLeagueOf(gameState, t.teamId) === liga)
        .map((t) => ({ teamId: t.teamId, name: t.name, kurz: t.teamId.replace(/-/g, ""), fans: Math.round(holeArenaStand(gameState, t.teamId).fanbasis) }))
        .sort((a, b) => b.fans - a.fans || a.name.localeCompare(b.name)),
    [gameState, liga],
  );
  const ligaName = liga === "liga1" ? "Liga 1" : liga === "liga2" ? "Liga 2" : "Liga";
  const spieltage = Math.max(1, gameState.season?.matchdayIds?.length ?? 20);
  const heimTage = heimSpieltage(gameState, teamId);
  const fans = Math.round(stand.fanbasis);
  const startFans = Math.round(stand.fanStart ?? stand.fanbasis);
  const delta = fans - startFans;
  const werte = stand.fanVerlauf?.length ? stand.fanVerlauf : [startFans];
  const letzte = stand.fanLetzte;
  const topstar = topstarAnzeige(stand.topstar);
  const letzterSpieltag = letzte && letzte.tag > 0 ? letzte : null;
  const rang = rangliste.findIndex((t) => t.teamId === teamId) + 1;
  const davor = rang > 1 ? rangliste[rang - 2]! : null;
  const plaetze = gesamtPlaetze(stand.plaetze);
  const dauer = stand.dauerkarten?.seasonId === stand.seasonId ? stand.dauerkarten : null;
  const gespielt = stand.heimspiele;
  const sichtbar = gespielt.slice(-HEIMSPIELE_SICHTBAR);
  const heimGesamt = heimspieleDerSaison(gameState, teamId);
  const offen = Math.max(0, heimGesamt - gespielt.length);
  const ticketSumme = gespielt.reduce((s, h) => s + h.tickets, 0) + (dauer?.geld ?? 0);
  const markenFans = festerEigenerTopf(gameState) != null;
  const maxFans = Math.max(1, ...rangliste.map((t) => t.fans));
  const teamName = (id: string | null) => (id ? (gameState.teams.find((t) => t.teamId === id)?.name ?? id) : "—");

  if (!aktiv) {
    return (
      <div className="fin-work mk-fans is-aus" data-testid="mk-fans">
        <section className="fin-pan mk-basis" aria-label="Fanbasis">
          <div className="fin-pk"><h2>Fanbasis</h2></div>
          <div className="fin-kb">
            <div className="fin-leer" data-testid="mk-fans-aus">
              <b>Fans bewegen sich erst ab dem nächsten Saisonwechsel.</b> Bis dahin zählt in diesem Spielstand noch das alte Arena-Gebäude.
            </div>
          </div>
        </section>
        <FanProfil u={u} />
      </div>
    );
  }

  return (
    <div className="fin-work mk-fans" data-testid="mk-fans">
      <section className="fin-pan mk-basis" aria-label="Fanbasis diese Saison">
        <div className="fin-pk">
          <h2>Fanbasis diese Saison</h2>
          <span className="fin-sp" />
          <span className="fin-hin">Stand nach jedem Spieltag · H = Heimspiel</span>
        </div>
        <div className="mk-kz">
          <Kennzahl titel="Fans heute" wert={ganz(fans)} unten={`Start der Saison: ${ganz(startFans)}`} testId="mk-fans-heute" />
          <Kennzahl
            titel="Seit Saisonstart"
            wert={vz(delta)}
            unten={`${startFans > 0 ? `${vz(Math.round((delta / startFans) * 1000) / 10)} %` : "—"}${letzterSpieltag ? ` · letzter Spieltag ${vz(Math.round(letzterSpieltag.delta))}` : ""}`}
          />
          <Kennzahl titel={ligaName} wert={`Platz ${rang}`} klein={`von ${rangliste.length}`} unten={rang === 1 ? "Die meisten Fans der Liga" : `Spitze: ${rangliste[0]!.name} ${ganz(rangliste[0]!.fans)}`} />
          <Kennzahl titel="Stimmung" wert={String(Math.round(stand.stimmung))} klein="von 100" unten="Start 50 · folgt den Ergebnissen" />
          <Kennzahl
            titel="Stadion"
            wert={ganz(plaetze)}
            klein="Plätze"
            unten={`${plaetze > 0 ? ganz((fans / plaetze) * 100) : "—"} Fans je 100 Plätze · ${dauer ? `${ganz(gesamtPlaetze(dauer.plaetze))} Dauerkarten` : "keine Dauerkarten"}`}
          />
        </div>
        <FanLinie werte={werte.map((v) => Math.round(v))} anker={Math.round(stand.fanAnker ?? startFans)} spieltage={spieltage} heimTage={heimTage} />
      </section>

      <section className="fin-pan mk-gruende" aria-label="Warum sich die Fans bewegen">
        <div className="fin-pk">
          <h2>Warum sich die Fans bewegen</h2>
        </div>
        <div className="fin-kb mk-innen">
          {topstar ? <p className="mk-topstar" data-testid="mk-fans-topstar" title={topstar.hover}>{topstar.zeile}</p> : null}
          {letzterSpieltag ? <GrundBlock titel={`Letzter Spieltag (${letzterSpieltag.tag})`} summe={letzterSpieltag.delta} gruende={letzterSpieltag.gruende} /> : null}
          <GrundBlock titel="Saison bisher" summe={delta} gruende={stand.fanBilanz} neutral />
        </div>
      </section>

      <section className="fin-pan mk-stadion" aria-label="Im Stadion">
        <div className="fin-pk">
          <h2>Im Stadion</h2>
          <span className="fin-sp" />
          <span className="fin-hin">Heimspiele</span>
        </div>
        <div className="fin-kb mk-innen">
          <div className="mk-hs mk-hs-kopf"><span>Tag</span><span>Gegner</span><span>Steh</span><span>Sitz</span><span>Loge</span><span>Tickets</span></div>
          {sichtbar.length === 0 ? <p className="mk-note">Noch kein Heimspiel in dieser Saison.</p> : null}
          {sichtbar.map((h) => (
            <div className="mk-hs" key={h.matchdayId}>
              <b className="bc-t mk-hs-tag">{h.matchdayIndex}</b>
              <span className="mk-hs-geg">
                <TeamLink id={h.gegnerId}>{teamName(h.gegnerId)}</TeamLink>
                {h.ereignisse[0] ? <small>{h.ereignisse[0]}</small> : null}
              </span>
              {(["steh", "sitz", "loge"] as const).map((k) => (
                <span key={k} className={`mk-au${h.auslastung[k] >= AUSVERKAUFT ? " is-voll" : ""}`}>
                  <i style={{ width: `${Math.min(100, h.auslastung[k] * 100)}%` }} />
                  <b className="bc-t">{Math.round(h.auslastung[k] * 100)} %</b>
                </span>
              ))}
              <b className="bc-t mk-hs-geld">{C2(h.tickets)}</b>
            </div>
          ))}
          <p className="mk-note mk-hs-rest">
            {gespielt.length > sichtbar.length ? `${gespielt.length - sichtbar.length} frühere Heimspiele zählen unten mit. ` : ""}
            {offen > 0 ? `Noch ${offen} Heimspiele in dieser Saison. ` : "Alle Heimspiele gespielt. "}Grün = ausverkauft.
          </p>
          <div className="mk-unten">
            <div className="mk-zl">
              <span>{dauer ? `Dauerkarten (${Math.round(dauer.anteil * 100)} % der Plätze, ${dauer.heimspiele} Heimspiele)` : "Dauerkarten"}</span>
              <b className="bc-t">{dauer ? C2(dauer.geld) : "noch nicht gewählt"}</b>
            </div>
            <div className="mk-zl is-su"><span>Tickets und Dauerkarten bisher</span><b className="bc-t">{C2(ticketSumme)}</b></div>
            <p className="mk-note">
              Mehr Fans füllen das Stadion.{markenFans ? <> Sie zählen außerdem zu <b>25 %</b> in den Markenwert, nach dem die eigenen Sponsoren verteilt werden.</> : null}
            </p>
          </div>
        </div>
      </section>

      <section className="fin-pan mk-ligafans" aria-label={`Fans in ${ligaName}`}>
        <div className="fin-pk">
          <h2>Fans in {ligaName}</h2>
          <span className="fin-sp" />
          <span className="fin-hin">{rangliste.length} Klubs</span>
        </div>
        <div className="fin-kb mk-innen">
          <div className="mk-saeulen">
            {rangliste.map((t, i) => {
              const ich = t.teamId === teamId;
              const marke = ich || i === 0 || i === rangliste.length - 1;
              return (
                <div key={t.teamId} className={`mk-saeule${ich ? " is-ich" : ""}`} title={`${i + 1}. ${t.name}: ${ganz(t.fans)} Fans`}>
                  <div className="mk-saeule-raum">
                    <i style={{ height: `${(t.fans / maxFans) * 100}%` }}>
                      {marke ? <em className="bc-t">{(t.fans / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })}k</em> : null}
                    </i>
                  </div>
                  <span>{t.kurz}</span>
                </div>
              );
            })}
          </div>
          <p className="mk-note">
            Du liegst mit <b>{ganz(fans)}</b> Fans auf Platz <b>{rang}</b>.
            {davor ? <> Zum Platz davor fehlen {ganz(davor.fans - fans + 1)} Fans (<TeamLink id={davor.teamId}>{davor.name}</TeamLink>).</> : " Mehr Fans hat in deiner Liga niemand."}
          </p>
        </div>
      </section>

      <FanProfil u={u} />
    </div>
  );
}
