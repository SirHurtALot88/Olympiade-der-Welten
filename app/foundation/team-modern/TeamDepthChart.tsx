"use client";

import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { useMemo, useState, type CSSProperties } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import type { GameState } from "@/lib/data/olyDataTypes";
import {
  baueDepthChart,
  berechneEngstellenSchwellen,
  DEPTH_PLAETZE,
  MUEDE_AB,
  sortiereReihen,
  type DepthReihe,
  type NebelStufe,
  type ReihenSortierung,
  type TeamRangZeile,
} from "@/lib/foundation/team-seite-modell";
import { buildSeasonDisciplinePlayerCountMap } from "@/lib/season/season-discipline-schedule";
import { de } from "../transfermarkt-modern/tm-format";

type Portrait = { src: string | null; previewSrc?: string | null; thumbSrc?: string | null; initials: string } | null;

type Props = {
  gameState: GameState;
  teamId: string;
  eigenesTeam: boolean;
  ligaName: string | null;
  rangLiga: ReadonlyMap<string, TeamRangZeile>;
  rangAlle: ReadonlyMap<string, TeamRangZeile>;
  stufeVon: (playerId: string) => NebelStufe;
  portraitVon: (playerId: string) => Portrait;
  onOpenSpieler: (playerId: string) => void;
};

const KURZ: Record<string, string> = {
  basketball: "BAS",
  battlefield: "BF",
  breaking: "BRE",
  climbing: "CLI",
  eiskunstlauf: "EIS",
  fechten: "FEC",
  football: "FOO",
  gewichtheben: "GEW",
  hockey: "HOC",
  "i-spy": "ISP",
  "mini-dm": "MDM",
  showcase: "SHO",
  "speed-schach": "SCH",
  spurt: "SPU",
  staffel: "STA",
  "takeshis-castle": "TAK",
  tdm: "TDM",
  tennis: "TEN",
  "time-trial": "TT",
  wettessen: "WET",
};
const kurz = (id: string, name: string) => KURZ[id] ?? name.slice(0, 3).toUpperCase();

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

export default function TeamDepthChart({ gameState, teamId, eigenesTeam, ligaName, rangLiga, rangAlle, stufeVon, portraitVon, onOpenSpieler }: Props) {
  const [fokus, setFokus] = useState<string | null>(null);
  const [reihenArt, setReihenArt] = useState<ReihenSortierung>("achse");

  const modell = useMemo(() => {
    const plaetze = buildSeasonDisciplinePlayerCountMap(gameState);
    const schwellen = berechneEngstellenSchwellen({ gameState, plaetze });
    return baueDepthChart({ gameState, teamId, plaetze, schwellen, rangLiga, rangAlle, stufeVon });
  }, [gameState, teamId, rangLiga, rangAlle, stufeVon]);

  const fokusSpieler = fokus ? modell.tragende.find((t) => t.playerId === fokus) ?? null : null;
  const engAnzahl = modell.engstellen.length;
  const ligaText = ligaName ?? "Liga";

  function zelle(r: DepthReihe, i: number) {
    const z = r.zellen[i];
    const einsatz = i < r.plaetze;
    const grenze = i === r.plaetze - 1 && r.plaetze < DEPTH_PLAETZE ? " grenze" : "";
    if (!z) {
      return (
        <span key={i} className={`tsm-dz leer${einsatz ? " start" : ""}${grenze}`}>
          {einsatz ? "unbesetzt" : "–"}
        </span>
      );
    }
    const klasse = z.farbe === "elite" ? "e" : z.farbe === "gut" ? "g" : z.farbe === "mittel" ? "m" : z.farbe === "schwach" ? "s" : z.farbe === "sehrSchwach" ? "r" : "";
    return (
      <button
        key={i}
        type="button"
        className={`tsm-dz ${klasse}${einsatz ? "" : " bank"}${grenze}${fokus === z.playerId ? " fokus" : ""}`}
        data-testid="depth-zelle"
        data-player-id={z.playerId}
        title={`${z.name} · ${r.name} ${z.text}${z.ligaRang != null ? ` · Liga-Rang #${z.ligaRang} von ${z.ligaGroesse}` : ""} · ${einsatz ? `Einsatzplatz ${i + 1}` : "Bank"}${z.muede ? ` · müde (Belastung ${Math.round(z.belastung ?? 0)})` : ""}`}
        onClick={() => setFokus((alt) => (alt === z.playerId ? null : z.playerId))}
        onDoubleClick={() => onOpenSpieler(z.playerId)}
      >
        <Por portrait={portraitVon(z.playerId)} name={z.name} />
        <span className="w">
          <b className="bc-t">{z.text}</b>
          <span>{z.name}</span>
        </span>
        {z.muede ? <u title="müde" /> : null}
      </button>
    );
  }

  return (
    <div className={`tsm-dc${fokus ? " fok" : ""}`} data-testid="team-depth" data-fokus={fokus ?? undefined}>
      <SeitenInfo seite="team.tiefe" />
      {modell.tafeln.map((t) => (
        <section key={t.achse} className={`tsm-pan tsm-dq a-${t.achse}`} data-testid={`depth-tafel-${t.achse}`}>
          <header className="tsm-pk">
            <h2>{t.name}</h2>
            <span className="tsm-tag">
              {t.kuerzel} · {t.reihen.length} Disziplinen
            </span>
            {t.duennAnzahl > 0 ? <span className="tsm-tag w">{t.duennAnzahl} dünn</span> : <span className="tsm-tag g">tief genug</span>}
            <span className="tsm-spc" />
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
                                return r.zellen[i]?.farbe === "elite" ? "e" : r.zellen[i] && r.zellen[i]!.wert >= r.schwelle ? "f" : "";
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
                        <i className="tsm-kurz">{kurz(r.disziplinId, r.name)}</i>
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
                    {r.fehlt.length > 0 ? <small className="bc-minus">ohne {r.fehlt[0]!.name} (verl.)</small> : null}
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
            <span className={`tsm-tag ${engAnzahl ? "w" : "g"}`}>
              {engAnzahl} von {modell.disziplinAnzahl}
            </span>
          </header>
          <div className="tsm-pb tsm-pb-eng">
            {engAnzahl === 0 ? (
              <span className="tsm-hin">Jeder Einsatzplatz ist mit einem fähigen Spieler (relativ zum Liga-Schnitt der Disziplin) besetzbar.</span>
            ) : (
              <>
                {modell.engstellen.slice(0, 6).map((r) => (
                  <div key={r.disziplinId} className="tsm-eng">
                    <span className={`tsm-dtag a-${r.achse}`}>{kurz(r.disziplinId, r.name)}</span>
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
              <span className="r" title={`Belastung (ab ${MUEDE_AB} müde)`}>
                Belast.
              </span>
            </div>
            {modell.tragende.map((t) => {
              const sichtbar = stufeVon(t.playerId) >= 2 || eigenesTeam;
              return (
                <button key={t.playerId} type="button" className={`tsm-trg${fokus === t.playerId ? " an" : ""}`} onClick={() => setFokus((alt) => (alt === t.playerId ? null : t.playerId))} onDoubleClick={() => onOpenSpieler(t.playerId)}>
                  <Por portrait={portraitVon(t.playerId)} name={t.name} />
                  <span>
                    {t.name}
                    {t.verletzt ? <small className="bc-minus"> verl.</small> : null}
                  </span>
                  <b className="bc-t st">{t.start}</b>
                  <b className="bc-t">{t.top6}</b>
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
