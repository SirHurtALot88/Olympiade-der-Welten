"use client";

/**
 * EREIGNIS-BRIEF im Postfach (22.12., Vorlage public/mockups/ereignis-katalog-21-12.html). Zeigt genau den Eintrag aus dem Ereignisbuch;
 * die Folgen-Schilder kommen aus `wirkungFuer`, also aus derselben Funktion, die bucht.
 */
import { Fragment, type CSSProperties, type ReactNode } from "react";

import { NamenLink } from "@/components/foundation/broadcast";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { istBezahlbar, wirkungFuer, zusageFenster } from "@/lib/ereignisse/anwenden";
import { aktuellerSpieltag, ereignisEintraege, istOffen } from "@/lib/ereignisse/buch";
import { folgenMarkenVon } from "@/lib/ereignisse/texte";
import type { EreignisEbene, EreignisEintrag } from "@/lib/ereignisse/typen";

import ZusageDisziplinen from "./ZusageDisziplinen";

export const EREIGNIS_EBENE_WORT: Record<EreignisEbene, string> = { spieler: "Spieler", team: "Team", liga: "Liga", welt: "Welt" };

const ABSENDER_WORT: Record<EreignisEintrag["absender"], string> = { kabine: "Kabine", vorstand: "Vorstand", fanblock: "Fanblock", liga_zeitung: "Liga-Zeitung" };

const VON_WEM = { mensch: "Deine Antwort", ki: "Die KI hat geantwortet", frist: "Die Frist ist abgelaufen" } as const;

/** Wie die anderen Klubs derselben Lage geantwortet haben (erst nach der eigenen Antwort sichtbar). */
function ligaAntworten(gameState: GameState, eintrag: EreignisEintrag) {
  const laenge = gameState.season.matchdayIds?.length || 20;
  const haelfte = (t: number) => (t <= Math.floor(laenge / 2) ? 1 : 2);
  const gleiche = ereignisEintraege(gameState).filter(
    (e) => e.katalogNr === eintrag.katalogNr && !e.nachtrag && e.seasonId === eintrag.seasonId && haelfte(e.spieltag) === haelfte(eintrag.spieltag) && e.antwort,
  );
  const jeOption = (eintrag.optionen ?? []).map((o) => ({ id: o.id, label: o.label, zahl: gleiche.filter((e) => e.antwort!.optionId === o.id).length }));
  return { summe: gleiche.length, jeOption };
}

function merktText(eintrag: EreignisEintrag): string {
  const z = eintrag.zusage;
  if (z?.bedingung === "pause") {
    if (z.status === "offen") return `Zusage für Spieltag ${z.bisSpieltag}: nicht aufstellen.`;
    if (z.status === "gehalten") return "Zusage gehalten.";
    if (z.status === "gebrochen") return "Zusage gebrochen, der Einsatz fand trotzdem statt.";
  }
  if (z) {
    const stand = `${z.stand} von ${z.einsaetze} Einsätzen`;
    if (z.status === "offen") return `Zusage bis Spieltag ${z.bisSpieltag}: ${stand}.`;
    if (z.status === "gehalten") return "Zusage gehalten.";
    if (z.status === "gebrochen") return `Zusage gebrochen (${stand}).`;
    return "Die Zusage ist entfallen: Verletzung, Sperre, Abgang oder keine Gelegenheit.";
  }
  const w = eintrag.wette;
  if (w) {
    const was = w.art === "rang" ? `Zusage Rang ${w.zielRang} nach Spieltag ${w.bisSpieltag}` : `Versprechen: ein Neuer${w.minStaerke ? ` ab Stärke ${w.minStaerke}` : ""} bis Spieltag ${w.bisSpieltag}`;
    return w.status === "offen" ? `${was}.` : `${was}: ${w.status}.`;
  }
  if (eintrag.optionen?.some((o) => o.geste)) return "Dieselbe nette Geste wirkt beim zweiten Mal halb, beim dritten Mal ein Viertel.";
  if (eintrag.optionen?.some((o) => o.folgen.some((f) => f.art === "zusage" || f.art === "bleibt"))) return "Ein Versprechen zählt: gebrochen wiegt schwerer als gehalten.";
  return "Die Antwort steht im Ereignisbuch.";
}

export default function EreignisBrief({
  eintrag,
  gameState,
  spieler,
  team,
  portrait,
  symbol,
  zeit,
  schreibgeschuetzt,
  onAntwort,
  onOpenPlayer,
  onOpenTeam,
  fuss,
}: {
  eintrag: EreignisEintrag;
  gameState: GameState;
  spieler: Player | null;
  team: Team | null;
  portrait: string | null;
  symbol: ReactNode;
  zeit: string;
  schreibgeschuetzt: boolean;
  onAntwort: (eintragId: string, optionId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  fuss: ReactNode;
}) {
  const offen = istOffen(eintrag);
  const gewaehlt = eintrag.antwort?.optionId ?? null;
  const restFrist = eintrag.fristSpieltage == null ? null : Math.max(0, eintrag.spieltag + eintrag.fristSpieltage - aktuellerSpieltag(gameState));
  const standard = eintrag.optionen?.find((o) => o.id === eintrag.standardOptionId);
  const liga = eintrag.ebene === "liga" || eintrag.ebene === "welt";
  const antworten = liga && !offen ? ligaAntworten(gameState, eintrag) : null;

  return (
    <>
      <header className={`ibx-bk${eintrag.pflicht && offen ? " ibx-ev-pflicht" : ""}`}>
        <span className="ibx-gr2">
          <OptimizedMediaImage src={portrait} alt="" className="ibx-ev-portraet" fallback={symbol} />
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="ibx-mks">
            <span className={`ibx-mk ibx-ev-${eintrag.ebene}`}>{EREIGNIS_EBENE_WORT[eintrag.ebene]}</span>
            {eintrag.pflicht ? <span className={`ibx-mk ${offen ? "ibx-halt" : "ibx-krit"}`}>Pflicht</span> : null}
            {liga ? <span className="ibx-mk">Geht an alle Klubs</span> : null}
          </div>
          <h3 data-testid="postfach-brief-titel">{eintrag.titel}</h3>
          <div className="ibx-von">
            <span>
              Von <b>{ABSENDER_WORT[eintrag.absender]}</b>
            </span>
            {spieler ? (
              <span>
                ·{" "}
                <b>
                  {onOpenPlayer ? (
                    <NamenLink onOpen={() => onOpenPlayer(spieler.id)} titel={`${spieler.name} · Spielerprofil öffnen`} testId="postfach-brief-spieler-name">
                      {spieler.name}
                    </NamenLink>
                  ) : (
                    spieler.name
                  )}
                </b>
              </span>
            ) : null}
            {team ? (
              <span>
                ·{" "}
                {onOpenTeam ? (
                  <NamenLink onOpen={() => onOpenTeam(team.teamId)} titel={`${team.name} · Teamseite öffnen`} testId="postfach-brief-team-name">
                    {team.name}
                  </NamenLink>
                ) : (
                  team.name
                )}
              </span>
            ) : null}
            <span>· {zeit}</span>
          </div>
        </div>
      </header>
      <div className="ibx-pb ibx-sc" style={{ gap: 0 }} data-testid="ereignis-brief" data-ereignis={eintrag.katalogNr} data-offen={offen ? "1" : "0"}>
        {(eintrag.text ?? []).map((absatz) => (
          <p key={absatz} className="ibx-txt ibx-ev-txt" data-testid="postfach-brief-text">
            {absatz}
          </p>
        ))}
        {eintrag.kacheln?.length ? (
          <div className={eintrag.kacheln.length > 2 ? "ibx-kas3" : "ibx-kas2"} data-testid="postfach-brief-kacheln">
            {eintrag.kacheln.map((k) => (
              <div key={k.label} className="ibx-fk">
                <span>{k.label}</span>
                <strong className="ibx-t">{k.wert}</strong>
              </div>
            ))}
          </div>
        ) : null}

        {eintrag.art === "bericht" ? null : (
          <>
            <div className="ibx-ab">
              <b>Deine Optionen</b>
              <span>Was hier steht, passiert genau so.</span>
            </div>
            {(eintrag.optionen ?? []).map((option) => {
              const istGewaehlt = gewaehlt === option.id;
              const wirkung = istGewaehlt ? eintrag.antwort!.wirkung : wirkungFuer(gameState, eintrag, option);
              const bezahlbar = !offen || istBezahlbar(gameState, eintrag.teamId, option);
              // Antwort mit Einsatz-Zusage: welche Disziplinen die zugesagten Spieltage betreffen (offen: ab heute; gewaehlt: solange die Zusage laeuft).
              const zusageFolge = wirkung.find((f) => f.art === "zusage");
              const fenster =
                zusageFolge?.art !== "zusage" || zusageFolge.bedingung === "pause"
                  ? null
                  : offen
                    ? {
                        playerId: zusageFolge.spielerId,
                        einsaetze: zusageFolge.einsaetze,
                        disziplinId: zusageFolge.disziplinId,
                        ...(zusageFolge.nurSpieltag ? { abSpieltag: zusageFolge.nurSpieltag, bisSpieltag: zusageFolge.nurSpieltag } : zusageFenster(gameState, zusageFolge.spieltage)),
                      }
                    : istGewaehlt && eintrag.zusage?.status === "offen"
                      ? { playerId: eintrag.zusage.spielerId, einsaetze: eintrag.zusage.einsaetze, disziplinId: eintrag.zusage.disziplinId, abSpieltag: eintrag.zusage.abSpieltag, bisSpieltag: eintrag.zusage.bisSpieltag }
                      : null;
              return (
                <Fragment key={option.id}>
                  <button
                    type="button"
                    className={`ibx-wahl${istGewaehlt ? " ibx-ev-gewaehlt" : ""}${!offen && !istGewaehlt ? " ibx-ev-aus" : ""}`}
                    onClick={() => offen && onAntwort(eintrag.id, option.id)}
                    disabled={!offen || schreibgeschuetzt || !bezahlbar}
                    data-testid={`ereignis-option-${option.id}`}
                  >
                    <b>
                      {option.label}
                      {offen && restFrist != null && option.id === eintrag.standardOptionId ? <span className="ibx-mk">Gilt ohne Antwort</span> : null}
                      {!bezahlbar ? <span className="ibx-mk ibx-krit">Kasse reicht nicht</span> : null}
                    </b>
                    <small>{option.detail}</small>
                    <span className="ibx-fo">
                      {folgenMarkenVon(wirkung).map((m) => (
                        <i key={m.text} className={`ibx-${m.ton}`}>
                          {m.text}
                        </i>
                      ))}
                    </span>
                    <span className="ibx-ar">{istGewaehlt ? "Gewählt" : offen ? "Wählen ›" : ""}</span>
                  </button>
                  {fenster ? <ZusageDisziplinen gameState={gameState} teamId={eintrag.teamId} {...fenster} /> : null}
                </Fragment>
              );
            })}
          </>
        )}

        {eintrag.art === "bericht" && eintrag.antwort?.wirkung.length ? (
          <div className="ibx-wahl ibx-ev-gewaehlt" data-testid="ereignis-bericht-wirkung">
            <b>Schon gebucht</b>
            <span className="ibx-fo">
              {folgenMarkenVon(eintrag.antwort.wirkung).map((m) => (
                <i key={m.text} className={`ibx-${m.ton}`}>
                  {m.text}
                </i>
              ))}
            </span>
          </div>
        ) : null}

        {!offen && eintrag.art !== "bericht" && eintrag.antwort ? (
          <div className="ibx-ev-buch" data-testid="ereignis-eingetragen">
            Eingetragen ins Ereignisbuch, Spieltag {eintrag.antwort.spieltag}: „{eintrag.optionen?.find((o) => o.id === gewaehlt)?.label ?? "Ohne Folge verfallen"}“ · {VON_WEM[eintrag.antwort.von]}
          </div>
        ) : null}

        {antworten && antworten.summe > 0 ? (
          <div className="ibx-ev-antworten" data-testid="ereignis-liga-antworten">
            <span>So antwortete die Liga ({antworten.summe} {antworten.summe === 1 ? "Klub" : "Klubs"})</span>
            <div className="ibx-ev-leiste">
              {antworten.jeOption
                .filter((o) => o.zahl > 0)
                .map((o, i) => (
                  <i key={o.id} style={{ flexGrow: o.zahl, "--ev-i": i } as CSSProperties}>
                    {o.label} {o.zahl}
                  </i>
                ))}
            </div>
          </div>
        ) : null}

        {eintrag.art === "bericht" ? null : (
          <div className="ibx-kas3 ibx-ev-merk">
            <div className="ibx-fk">
              <span>{eintrag.pflicht ? "Pflicht-Brief" : "Frist"}</span>
              <small>
                {eintrag.pflicht
                  ? offen
                    ? "Keine Frist und keine stille Antwort. „Weiter“ geht erst wieder, wenn du geantwortet hast."
                    : "Abgehandelt. „Weiter“ ist wieder frei."
                  : offen
                    ? `Noch ${restFrist} Spieltag${restFrist === 1 ? "" : "e"}. Sonst gilt „${standard?.label ?? "Abwarten"}“.`
                    : "Erledigt."}
              </small>
            </div>
            <div className="ibx-fk">
              <span>Das merkt sich</span>
              <small>{merktText(eintrag)}</small>
            </div>
            <div className="ibx-fk">
              <span>Wer es sieht</span>
              <small>{liga ? "Alle Klubs bekommen diesen Brief, jeder antwortet für sich." : "Nur du."}</small>
            </div>
          </div>
        )}
      </div>
      {fuss}
    </>
  );
}
