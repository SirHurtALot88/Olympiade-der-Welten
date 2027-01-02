"use client";

import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { useMemo, type CSSProperties } from "react";
import type { SeitenKopfZeile } from "@/app/foundation/shell/FoundationSeitenKennzahlen";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { NamenLink } from "@/components/foundation/broadcast/NamenLink";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { stufe7GrenzenAusFeld, stufenKlasse } from "@/lib/foundation/stufen-farbe";
import { baueTeamPpEinsaetze, type SpielerPpEinsaetze } from "@/lib/foundation/team-pp-einsaetze";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  baueDepthChart,
  berechneEngstellenSchwellen,
  DEPTH_PLAETZE,
  MUEDE_AB,
  sortiereReihen,
  TEAM_ACHSEN,
  type DepthReihe,
  type NebelStufe,
  type ReihenSortierung,
  type TeamRangZeile,
} from "@/lib/foundation/team-seite-modell";
import { buildSeasonDisciplinePlayerCountMap } from "@/lib/season/season-discipline-schedule";
import { de } from "../transfermarkt-modern/tm-format";
import { disziplinKuerzelVon } from "@/lib/ui/disziplin-kuerzel";
import { verletztHinweis } from "@/lib/verletzung/verletzungs-anzeige";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

type Portrait = { src: string | null; previewSrc?: string | null; thumbSrc?: string | null; initials: string } | null;

type Props = {
  gameState: GameState;
  teamId: string;
  eigenesTeam: boolean;
  ligaName: string | null;
  rangLiga: ReadonlyMap<string, TeamRangZeile>;
  rangAlle: ReadonlyMap<string, TeamRangZeile>;
  stufeVon: (playerId: string) => NebelStufe;
  /** Spannen-Spiel: Disziplin-Spannen fremder Spieler. */
  spanneVon?: (playerId: string, disziplinId: string) => { von: number; bis: number } | null;
  portraitVon: (playerId: string) => Portrait;
  onOpenSpieler: (playerId: string) => void;
  /** Kennzahlen der Seite in der zweiten Kopfzeile; ohne sie stehen die Zahlen auf der Seite. */
  kopfZeile?: SeitenKopfZeile;
};

export const kurz = (id: string, name: string) => disziplinKuerzelVon(id, name);

function Por({ portrait, name }: { portrait: Portrait; name: string }) {
  const src = portrait?.thumbSrc ?? portrait?.previewSrc ?? portrait?.src ?? null;
  const buchstabe = <b>{name.slice(0, 1)}</b>;
  // Chris 19.12.: Bank-Zellen zeigten nur den Buchstaben. Zentraler Bild-Baustein mit Ersatz statt rohem <img>; nicht lazy: es sind
  // nur wenige verschiedene Porträts, aber über hundert Zellen, und ein verspätet geladenes Bild bleibt sonst leer.
  return (
    <span className="tsm-por" aria-hidden="true">
      {src ? <OptimizedMediaImage src={src} alt="" className="" loading="eager" fallback={buchstabe} /> : buchstabe}
    </span>
  );
}

const ACHSE_KLASSE: Record<string, string> = { pow: "a-pow", spe: "a-spe", men: "a-men", soc: "a-soc" };
const zahl1 = (x: number) => de(x, 1);

/** PP mit Hover: Aufteilung auf die vier Bereiche, Balken in der Bereichsfarbe (Chris 18.12.). */
function PpZelle({ pp, name }: { pp: SpielerPpEinsaetze | null; name: string }) {
  const hat = pp != null && pp.einsaetze > 0;
  const max = pp ? Math.max(0, ...TEAM_ACHSEN.map((a) => pp.achsen[a.key])) : 0;
  const karte = hat ? (
    <>
      <div className="bc-hk__kopf">
        <b>{name}</b>
        <span>PP nach Bereich</span>
        <span className="bc-t">{zahl1(pp.pp)}</span>
      </div>
      {TEAM_ACHSEN.map((a) => (
        <div key={a.key} className={`bc-hk__zeile breit ${ACHSE_KLASSE[a.key]}`}>
          <span className="bc-t">{a.kuerzel}</span>
          <span>{a.name}</span>
          <span className="bc-hk__balken">
            <i style={{ width: `${max > 0 ? Math.max(pp.achsen[a.key] > 0 ? 3 : 0, (pp.achsen[a.key] / max) * 100) : 0}%` }} />
          </span>
          <span className="bc-t">{zahl1(pp.achsen[a.key])}</span>
        </div>
      ))}
    </>
  ) : null;
  return (
    <HoverKarte<HTMLSpanElement> inhalt={karte}>
      {(p) => (
        <b className={`bc-t tsm-pz${pp?.ppFarbe ? ` ${stufenKlasse(pp.ppFarbe)}` : ""}`} {...p} data-testid="depth-pp">
          {hat ? zahl1(pp.pp) : "–"}
        </b>
      )}
    </HoverKarte>
  );
}

/** Einsätze mit Hover: PP je Disziplin, die Disziplinen in ihrer Bereichsfarbe (Chris 18.12.). */
function EinsaetzeZelle({ pp, name }: { pp: SpielerPpEinsaetze | null; name: string }) {
  const hat = pp != null && pp.einsaetze > 0;
  const max = pp ? Math.max(0, ...pp.jeDisziplin.map((d) => d.pp)) : 0;
  const karte = hat ? (
    <>
      <div className="bc-hk__kopf">
        <b>{name}</b>
        <span>{pp.einsaetze} Einsätze</span>
        <span className="bc-t">{zahl1(pp.pp)} PP</span>
      </div>
      {pp.jeDisziplin.map((d) => (
        <div key={d.disziplinId} className={`bc-hk__zeile ${ACHSE_KLASSE[d.achse]}`}>
          <span className="bc-t">{d.einsaetze}×</span>
          <span>{d.name}</span>
          <span className="bc-hk__balken">
            <i style={{ width: `${max > 0 ? Math.max(3, (Math.max(0, d.pp) / max) * 100) : 0}%` }} />
          </span>
          <span className="bc-t">{zahl1(d.pp)}</span>
        </div>
      ))}
    </>
  ) : null;
  return (
    <HoverKarte<HTMLSpanElement> inhalt={karte}>
      {(p) => (
        <b className={`bc-t tsm-pz${pp?.einsatzFarbe ? ` ${stufenKlasse(pp.einsatzFarbe)}` : ""}`} {...p} data-testid="depth-einsaetze">
          {pp ? pp.einsaetze : "–"}
        </b>
      )}
    </HoverKarte>
  );
}

export default function TeamDepthChart({ gameState, teamId, eigenesTeam, ligaName, rangLiga, rangAlle, stufeVon, spanneVon, portraitVon, onOpenSpieler, kopfZeile }: Props) {
  const [fokus, setFokus] = useSeitenStand<string | null>("team:depthFokus", null);
  const [reihenArt, setReihenArt] = useSeitenStand<ReihenSortierung>("team:depthReihen", "achse");

  const modell = useMemo(() => {
    const plaetze = buildSeasonDisciplinePlayerCountMap(gameState);
    const schwellen = berechneEngstellenSchwellen({ gameState, plaetze });
    return baueDepthChart({ gameState, teamId, plaetze, schwellen, rangLiga, rangAlle, stufeVon, spanneVon });
  }, [gameState, teamId, rangLiga, rangAlle, stufeVon, spanneVon]);

  // Einsätze und PP der laufenden Saison aus dem Punkte-Ledger (gezeigt = gebucht), Stufenfarbe nach Liga-Regel.
  const ppVon = useMemo(() => baueTeamPpEinsaetze(gameState, teamId), [gameState, teamId]);

  // Nebel (Stufe unter 2): die Zelle zeigt nur die Untergrenze; mit vorgerechneten Grenzen statt Feld nennt der Hover keinen Platz (nichts Verdecktes verraten).
  const nebelGrenzen = useMemo(
    () => new Map(modell.tafeln.flatMap((t) => t.reihen).map((r) => [r.disziplinId, stufe7GrenzenAusFeld(r.feld)] as const)),
    [modell],
  );

  const fokusSpieler = fokus ? modell.tragende.find((t) => t.playerId === fokus) ?? null : null;
  const engAnzahl = modell.engstellen.length;
  const ligaText = ligaName ?? "Liga";

  function zelle(r: DepthReihe, i: number) {
    const z = r.zellen[i];
    // Verletzte stehen an ihrer Stelle, belegen aber keinen Einsatzplatz: die Linie folgt dem letzten echten Einsatzplatz.
    const einsatz = z ? z.einsatzplatz : i < r.plaetze;
    const letzterEinsatz = r.zellen.reduce((m, c, k) => (c?.einsatzplatz ? k : m), r.plaetze - 1);
    const grenze = i === letzterEinsatz && r.plaetze < DEPTH_PLAETZE ? " grenze" : "";
    if (!z) {
      return (
        <span key={i} className={`tsm-dz leer${einsatz ? " start" : ""}${grenze}`}>
          {einsatz ? "unbesetzt" : "–"}
        </span>
      );
    }
    const nebel = !z.exakt;
    const hinweis = `${z.name} · ${r.name} · ${z.verletzt ? `${verletztHinweis(gameState, z.playerId, "verletzt, nicht einsetzbar")} (die Bank rückt nach)` : einsatz ? `Einsatzplatz ${i + 1}` : "Bank"}${z.muede ? ` · müde (Belastung ${Math.round(z.belastung ?? 0)})` : ""}`;
    return (
      <button
        key={i}
        type="button"
        className={`tsm-dz${z.stufe === 1 ? " e" : ""}${einsatz || z.verletzt ? "" : " bank"}${z.verletzt ? " verl" : ""}${grenze}${fokus === z.playerId ? " fokus" : ""}`}
        data-testid="depth-zelle"
        data-player-id={z.playerId}
        onClick={() => setFokus((alt) => (alt === z.playerId ? null : z.playerId))}
        onDoubleClick={() => onOpenSpieler(z.playerId)}
      >
        <SpielerBildLink id={z.playerId}><Por portrait={portraitVon(z.playerId)} name={z.name} /></SpielerBildLink>
        <span className="w">
          <WertKaestchen
            wert={z.wert}
            skala="liga"
            {...(nebel ? { grenzen: nebelGrenzen.get(r.disziplinId) ?? null } : { feld: r.feld })}
            feldName={ligaText}
            nebel={nebel}
            text={z.text}
            tip={hinweis}
          />
          <span>
            <NamenLink als="span" onOpen={() => onOpenSpieler(z.playerId)} titel={`${z.name} · Spielerprofil öffnen`} testId="depth-name">
              {z.name}
            </NamenLink>
          </span>
        </span>
        {z.verletzt ? <em className="verl-tag" title={verletztHinweis(gameState, z.playerId, "verletzt")}>verl.</em> : z.muede ? <u title="müde" /> : null}
      </button>
    );
  }

  return (
    <div className={`tsm-dc${fokus ? " fok" : ""}`} data-testid="team-depth" data-fokus={fokus ?? undefined}>
      <SeitenInfo seite="team.tiefe" />
      {kopfZeile?.([
        {
          id: "duenn",
          label: "Dünn besetzt",
          gross: modell.tafeln.reduce((summe, t) => summe + t.duennAnzahl, 0),
          klein: `von ${modell.disziplinAnzahl} Disziplinen`,
          titel: "Disziplinen, in denen die Bank dünn ist, über alle vier Achsen.",
          warnt: modell.tafeln.some((t) => t.duennAnzahl > 0),
          testId: "team-kachel-duenn",
        },
        {
          id: "engstellen",
          label: "Engstellen",
          gross: engAnzahl,
          klein: `von ${modell.disziplinAnzahl} Disziplinen`,
          titel: "Disziplinen, deren Einsatzplätze nicht mit fähigen Spielern besetzbar sind.",
          warnt: engAnzahl > 0,
          testId: "team-kachel-engstellen",
        },
      ])}
      {modell.tafeln.map((t) => (
        <section key={t.achse} className={`tsm-pan tsm-dq a-${t.achse}`} data-testid={`depth-tafel-${t.achse}`}>
          <header className="tsm-pk">
            <h2>{t.name}</h2>
            <span className="tsm-tag">
              {t.kuerzel} · {t.reihen.length} Disziplinen
            </span>
            {t.duennAnzahl > 0 ? <span className="tsm-tag w">{t.duennAnzahl} dünn</span> : <span className="tsm-tag g">tief genug</span>}
            <span className="tsm-spc" />
            <SkalaSchild skala="liga" name={ligaText} />
            <span className="tsm-kz" title="Mittel der besten 6 je Disziplin, gemittelt über die Achse">
              Ø beste 6 <b className="bc-t">{t.mittel != null ? de(t.mittel) : "—"}</b>
            </span>
            <span className="tsm-kz" title={`Rang der Achse in der eigenen Liga, klein gegen alle ${modell.alleGroesse} Teams (Rang 1 ist der beste)`}>
              Rang <b className="bc-t">{t.rangLiga != null ? `${t.rangLiga}.` : "—"}</b> {ligaText}
              {t.rangAlle != null ? <small className="bc-t"> · {t.rangAlle}./{modell.alleGroesse}</small> : null}
            </span>
          </header>
          <div className="tsm-pb">
            <div className="tsm-dr kopf">
              <span>Disziplin · Plätze · Liga-Rang</span>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <span key={n}>{n}</span>
              ))}
            </div>
            {sortiereReihen(t.reihen, reihenArt).map((r) => {
              const pips = Array.from({ length: r.plaetze }, (_, i) => {
                                return r.zellen[i]?.stufe === 1 ? "e" : r.zellen[i] && r.zellen[i]!.wert >= r.schwelle ? "f" : "";
              });
              const icon = getDisciplineIconSrc(r.disziplinId, r.name);
              return (
                <div key={r.disziplinId} className={`tsm-dr${r.duenn ? " duenn" : ""}`} data-testid="depth-reihe" data-disziplin={r.disziplinId} data-duenn={r.duenn ? "1" : "0"}>
                  <div
                    className="tsm-dl"
                    title={`${r.name}: ${r.plaetze} Einsatzplätze, ${r.faehig} mit Eignung ab ${de(r.schwelle)} besetzbar (relativ zum Liga-Schnitt der Disziplin). Kaderstärke (beste 6) ${r.staerke != null ? de(r.staerke) : "—"}, Rang ${r.rangLiga ?? "—"} in ${ligaText}.`}
                  >
                    <b>
                      {icon ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={icon} alt="" width={16} height={16} loading="lazy" />
                      ) : (
                        <i className="tsm-kurz" title={r.name}>{kurz(r.disziplinId, r.name)}</i>
                      )}
                      {r.name}
                    </b>
                    <small>
                      <span className="pl">
                        {pips.map((p, i) => (
                          <i key={i} className={p} />
                        ))}
                      </span>
                      {r.duenn ? <em>{r.faehig} / {r.plaetze} fähig</em> : `${r.faehig} / ${r.plaetze}`} · <b className="bc-t">{r.rangLiga ?? "—"}.</b> Liga
                    </small>
                  </div>
                  {Array.from({ length: DEPTH_PLAETZE }, (_, i) => zelle(r, i))}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <div className="tsm-rechts">
        <section className="tsm-pan tsm-flach" data-testid="depth-engstellen">
          <header className="tsm-pk">
            <h2>Engstellen</h2>
            <span className="tsm-spc" />
            {kopfZeile ? null : (
              <span className={`tsm-tag ${engAnzahl ? "w" : "g"}`}>
                {engAnzahl} von {modell.disziplinAnzahl}
              </span>
            )}
          </header>
          <div className="tsm-pb tsm-pb-eng">
            {engAnzahl === 0 ? (
              <span className="tsm-hin">Jeder Einsatzplatz ist mit einem fähigen Spieler (relativ zum Liga-Schnitt der Disziplin) besetzbar.</span>
            ) : (
              <>
                {modell.engstellen.slice(0, 6).map((r) => (
                  <div key={r.disziplinId} className="tsm-eng">
                    <span className={`tsm-dtag a-${r.achse}`} title={r.name}>{kurz(r.disziplinId, r.name)}</span>
                    <span>{r.name}</span>
                    <span>
                      <b className="bc-t">{r.faehig}</b> / {r.plaetze} fähig
                    </span>
                  </div>
                ))}
                {engAnzahl > 6 ? (
                  <div className="tsm-eng">
                    <span />
                    <span>und {engAnzahl - 6} weitere, rot markiert</span>
                    <span />
                  </div>
                ) : null}
              </>
            )}
          </div>
        </section>

        <section className="tsm-pan tsm-voll" data-testid="depth-tragende">
          <header className="tsm-pk">
            <h2>{fokusSpieler ? fokusSpieler.name : "Tragende Spieler"}</h2>
            <span className="tsm-spc" />
            {fokusSpieler ? (
              <button type="button" className="tsm-link" onClick={() => setFokus(null)}>
                Auswahl lösen
              </button>
            ) : (
              <small className="tsm-u">Klick markiert</small>
            )}
          </header>
          <div className="tsm-pb tsm-pb-trg">
            {fokusSpieler ? (
              <div className="tsm-trg-text" data-testid="depth-fokus-text">
                Steht auf <b className="bc-t">{fokusSpieler.start}</b> Einsatzplätzen und in <b className="bc-t">{fokusSpieler.top6}</b> von {modell.disziplinAnzahl} Disziplinen
                unter den besten 6. Fällt er aus, rückt überall die Bank nach.
              </div>
            ) : null}
            <div className="tsm-trg kopf">
              <span />
              <span>Spieler</span>
              <span className="r" title="Disziplinen mit Einsatzplatz">
                Start
              </span>
              <span className="r" title="Disziplinen unter den besten 6">
                Top 6
              </span>
              <span className="r" title="Gebuchte Einsätze dieser Saison (ein Spieler in einer Disziplin an einem Spieltag); Hover zeigt die PP je Disziplin">
                Eins.
              </span>
              <span className="r" title="Player Points dieser Saison; Hover zeigt die Aufteilung auf POW, SPE, MEN und SOC">
                PP
              </span>
              <span className="r" title={`Belastung (ab ${MUEDE_AB} müde)`}>
                Bel.
              </span>
            </div>
            {modell.tragende.map((t) => {
              const sichtbar = stufeVon(t.playerId) >= 2 || eigenesTeam;
              return (
                <button key={t.playerId} type="button" className={`tsm-trg${fokus === t.playerId ? " an" : ""}${t.verletzt ? " verl" : ""}`} onClick={() => setFokus((alt) => (alt === t.playerId ? null : t.playerId))} onDoubleClick={() => onOpenSpieler(t.playerId)}>
                  <SpielerBildLink id={t.playerId}><Por portrait={portraitVon(t.playerId)} name={t.name} /></SpielerBildLink>
                  <span className="nm">
                    <i>
                      <NamenLink als="span" onOpen={() => onOpenSpieler(t.playerId)} titel={`${t.name} · Spielerprofil öffnen`} testId="depth-trager-name">
                        {t.name}
                      </NamenLink>
                    </i>
                    {t.verletzt ? <em title={verletztHinweis(gameState, t.playerId, "verletzt, nicht einsetzbar")}>verl.</em> : null}
                  </span>
                  <b className="bc-t st">{t.start}</b>
                  <b className="bc-t">{t.top6}</b>
                  <EinsaetzeZelle pp={ppVon.get(t.playerId) ?? null} name={t.name} />
                  <PpZelle pp={ppVon.get(t.playerId) ?? null} name={t.name} />
                  <span className={`bel bc-t${t.muede ? " h" : ""}`}>{sichtbar && t.belastung != null ? Math.round(t.belastung) : "?"}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="tsm-pan tsm-flach">
          <div className="tsm-pb tsm-pb-leg">
            <div className="tsm-chips tsm-reihen">
              <small className="tsm-u">Reihen</small>
              {(
                [
                  ["achse", "Spielplan"],
                  ["staerke", "Liga-Rang"],
                  ["eng", "Engstellen"],
                ] as const
              ).map(([k, text]) => (
                <button key={k} type="button" aria-pressed={reihenArt === k} className={reihenArt === k ? "an" : undefined} onClick={() => setReihenArt(k)} data-testid={`depth-reihen-${k}`}>
                  {text}
                </button>
              ))}
            </div>
            <div className="tsm-leg">
              <span><i style={{ background: "var(--stufe-blau)" }} />Top 10 % der Liga</span>
              <span><i style={{ background: "var(--stufe-gruen)" }} />nächste 20 %</span>
              <span><i style={{ background: "var(--stufe-gelb)" }} />Mittelfeld 40 %</span>
              <span><i style={{ background: "var(--stufe-orange)" }} />nächste 20 %</span>
              <span><i style={{ background: "var(--stufe-rot)" }} />untere 10 %</span>
              <span><i style={{ background: "var(--bc-gold)", width: ".15em" } as CSSProperties} />links davon Einsatzplätze, rechts Bank</span>
              <span><i style={{ background: "var(--bc-acht)", borderRadius: "50%" }} />müde</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
