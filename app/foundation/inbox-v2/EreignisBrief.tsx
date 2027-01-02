"use client";

/**
 * EREIGNIS-BRIEF im Postfach (22.12., Vorlage public/mockups/ereignis-katalog-21-12.html). Zeigt genau den Eintrag aus dem Ereignisbuch;
 * die Folgen-Schilder kommen aus `wirkungFuer`, also aus derselben Funktion, die bucht.
 * Vor der Wahl steht nichts, was Plus oder Minus verraet (Chris 23.12., lib/ereignisse/vor-der-wahl.ts); danach zeigt der Brief,
 * was die Antwort wirklich bewirkt hat.
 */
import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { NamenLink } from "@/components/foundation/broadcast";
import AufschubKnopf, { versprechenAusGespraech } from "@/app/foundation/gespraech/AufschubKnopf";
import GespraechFenster from "@/app/foundation/gespraech/GespraechFenster";
import KartenGespraechFenster from "@/app/foundation/gespraech/KartenGespraechFenster";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState, Player, Team } from "@/lib/data/olyDataTypes";
import { istBezahlbar, wirkungFuer, zusageFenster } from "@/lib/ereignisse/anwenden";
import { aktuellerSpieltag, ereignisEintraege, istOffen } from "@/lib/ereignisse/buch";
import { kassenKachel } from "@/lib/ereignisse/helfer";
import { kartenMoral } from "@/lib/ereignisse/karten-gespraech";
import { folgenMarkenVon } from "@/lib/ereignisse/texte";
import { pronomen } from "@/lib/text/pronomen";
import type { EreignisEbene, EreignisEintrag, EreignisFolge } from "@/lib/ereignisse/typen";
import SpielerNamenText from "@/app/foundation/inbox-v2/SpielerNamenText";
import { gemischteOptionen, markenVorDerWahl, textVorDerWahl } from "@/lib/ereignisse/vor-der-wahl";

import TippBrief from "./TippBrief";
import ZusageDisziplinen from "./ZusageDisziplinen";

export const EREIGNIS_EBENE_WORT: Record<EreignisEbene, string> = { spieler: "Spieler", team: "Team", liga: "Liga", welt: "Welt" };

const ABSENDER_WORT: Record<EreignisEintrag["absender"], string> = { kabine: "Kabine", vorstand: "Vorstand", fanblock: "Fanblock", liga_zeitung: "Liga-Zeitung" };

const VON_WEM = { mensch: "Deine Antwort", ki: "Die KI hat geantwortet", frist: "Die Frist ist abgelaufen" } as const;
const WER_GEWAEHLT = { mensch: "Deine Wahl", ki: "Die KI hat gewählt", frist: "Die Frist ist abgelaufen, es galt" } as const;

/** Wirkt eine Geste schwaecher als im Brief vorgesehen (Gewoehnung), steht das als Grund dabei. */
function abgeschwaecht(vorgesehen: EreignisFolge[], gebucht: EreignisFolge[]): boolean {
  const plus = (folgen: EreignisFolge[]) => folgen.reduce((s, f) => s + (f.art === "moral" && f.punkte > 0 ? f.punkte : f.art === "fans" && f.prozent > 0 ? f.prozent : 0), 0);
  return plus(gebucht) < plus(vorgesehen) - 0.01;
}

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

function merktText(eintrag: EreignisEintrag, quittung?: string): string {
  if (quittung) return quittung;
  if (istOffen(eintrag)) {
    // Vor der Wahl nur, wenn jede Antwort ein Versprechen ist; sonst steht es an der Antwort selbst.
    return eintrag.optionen?.every((o) => o.folgen.some((f) => f.art === "zusage" || f.art === "versprechen" || f.art === "bleibt" || f.art === "wette"))
      ? "Ein Versprechen wird nachgehalten."
      : "Deine Antwort kommt ins Ereignisbuch.";
  }
  const z = eintrag.zusage;
  if (z?.kabine?.art === "getrennt") {
    if (z.status === "offen") return `Zusage bis Spieltag ${z.bisSpieltag}: nicht mit ${z.kabine.partner} in derselben Disziplin.`;
    if (z.status === "gehalten") return "Zusage gehalten.";
    return z.status === "gebrochen" ? "Zusage gebrochen: beide standen in derselben Disziplin." : "Die Zusage ist entfallen.";
  }
  if (z?.kabine?.art === "zusammen") {
    if (z.status === "offen") return `Zusage bis Spieltag ${z.bisSpieltag}: ${z.stand} von ${z.einsaetze} gemeinsamen Einsätzen mit ${z.kabine.partner}.`;
    if (z.status === "gehalten") return "Zusage gehalten.";
    return z.status === "gebrochen" ? "Zusage gebrochen: die gemeinsamen Einsätze kamen nicht." : "Die Zusage ist entfallen.";
  }
  if (z?.kabine?.art === "holen") {
    const k = z.kabine;
    if (z.status === "offen") return k.ziel === "kader" ? `Dein Wort: ${k.freund} kommt ${k.frist}.` : `Erwartet wird ein Angebot für ${k.freund} ${k.frist}.`;
    if (z.status === "gehalten") return `${k.freund} ist da.`;
    if (z.status === "gebrochen") return k.ziel === "kader" ? "Zusage gebrochen." : "Ein Angebot kam nicht.";
    return "Die Zusage ist entfallen.";
  }
  if (z?.bedingung === "pause") {
    if (z.status === "offen") return `Zusage für Spieltag ${z.bisSpieltag}: nicht aufstellen.`;
    if (z.status === "gehalten") return "Zusage gehalten.";
    if (z.status === "gebrochen") return "Zusage gebrochen, der Einsatz fand trotzdem statt.";
  }
  if (z?.gebaeude) {
    if (z.status === "offen") return `Zugesagt: Trainingszentrum auf Stufe ${z.gebaeude.zielStufe}.`;
    if (z.status === "gehalten") return "Zusage gehalten.";
    return z.status === "gebrochen" ? "Zusage gebrochen, der Ausbau kam nicht." : "Die Zusage ist entfallen.";
  }
  if (z?.art === "vertrag") {
    if (z.status === "offen") return `Vertragsgespräch zugesagt bis Spieltag ${z.bisSpieltag}.`;
    if (z.status === "gehalten") return "Zusage gehalten.";
    if (z.status === "gebrochen") return "Zusage gebrochen, das Gespräch kam nicht.";
    return "Die Zusage ist entfallen.";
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
  // Nur was zur gewaehlten Antwort gehoert.
  if (eintrag.antwort?.geste) return "Dieselbe nette Geste wirkt beim zweiten Mal halb, beim dritten Mal ein Viertel.";
  if (eintrag.antwort?.wirkung.some((f) => f.art === "zusage" || f.art === "bleibt")) return "Ein Versprechen zählt: gebrochen wiegt schwerer als gehalten.";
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
  onOeffneAnsicht,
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
  onAntwort: (eintragId: string, optionId: string) => unknown;
  onOpenPlayer?: (playerId: string) => void;
  onOpenTeam?: (teamId: string) => void;
  /** Knopf einer Meldung (`eintrag.knopf`). */
  onOeffneAnsicht?: (ansicht: NonNullable<EreignisEintrag["knopf"]>["ansicht"]) => void;
  fuss: ReactNode;
}) {
  const offen = istOffen(eintrag);
  // Zwei Spieler: beide Porträts einander gegenüber, mit Namen (Chris, 02.01.).
  const partner = eintrag.partnerId ? (gameState.players.find((p) => p.id === eintrag.partnerId) ?? null) : null;
  const gewaehlt = eintrag.antwort?.optionId ?? null;
  // Was aus einem Versprechen wurde, steht am urspruenglichen Brief (29.12.).
  const quittung = ereignisEintraege(gameState).find((e) => e.id === `${eintrag.id}:ende`);
  const ausgang: EreignisFolge | null =
    quittung?.ausgangMoral && eintrag.zusage
      ? ({ art: "moral", spielerIds: [eintrag.zusage.spielerId], punkte: quittung.ausgangMoral, wer: spieler?.name ?? "Spieler" })
      : null;
  const restFrist = eintrag.fristSpieltage == null ? null : Math.max(0, eintrag.spieltag + eintrag.fristSpieltage - aktuellerSpieltag(gameState));
  const standard = eintrag.optionen?.find((o) => o.id === eintrag.standardOptionId);
  const liga = eintrag.ebene === "liga" || eintrag.ebene === "welt";
  const antworten = liga && !offen ? ligaAntworten(gameState, eintrag) : null;
  const gewaehlteOption = eintrag.optionen?.find((o) => o.id === gewaehlt);
  // Eine Rollenwahl ist eine Rangfolge: Reihenfolge von oben nach unten, kompakt, nicht gemischt.
  const rollenWahl = eintrag.katalogNr === "S90";
  const tippBrief = eintrag.tipp != null && eintrag.art === "brief";
  const optionen = rollenWahl ? (eintrag.optionen ?? []) : gemischteOptionen(eintrag.id, eintrag.optionen ?? []);
  const zusage = eintrag.zusage?.status === "offen" ? eintrag.zusage : null;

  // Das Gespraech unter vier Augen hat eine eigene Seite (Lebendige Welt Schritt 5b).
  const kartenGespraech = eintrag.platz === "karte" && Boolean(spieler);
  const gespraech = (kartenGespraech || eintrag.katalogNr === "S91") && eintrag.art !== "bericht" && Boolean(spieler);
  const [gespraechOffen, setGespraechOffen] = useState<string | null>(null);
  const aufschubFuer = gespraech && !kartenGespraech ? versprechenAusGespraech(gameState, eintrag) : eintrag.zusage?.status === "offen" ? eintrag.id : null;

  // Wurde der Brief gerade eben beantwortet, rueckt das Ergebnis in den Blick.
  const ergebnis = useRef<HTMLDivElement>(null);
  const warOffen = useRef<string | null>(null);
  useEffect(() => {
    if (!offen && warOffen.current === eintrag.id) ergebnis.current?.scrollIntoView({ block: "nearest" });
    warOffen.current = offen ? eintrag.id : null;
  }, [offen, eintrag.id]);

  const Fenster = kartenGespraech ? KartenGespraechFenster : GespraechFenster;
  // „Kasse heute“ und (im Karten-Brief) „Moral heute“ sind der Stand von heute, nicht der vom Zustellen (31.12.: −1,1 C bei 10,0 C Kasse).
  const kacheln = eintrag.kacheln?.map((k) => {
    if (k.label === "Kasse heute") return { ...k, wert: kassenKachel(gameState, eintrag.teamId).wert };
    if (k.label === "Moral heute" && kartenGespraech && spieler) return { ...k, wert: String(kartenMoral(gameState, spieler.id, eintrag.teamId)) };
    return k;
  });

  return (
    <>
      <header className={`ibx-bk${eintrag.pflicht && offen ? " ibx-ev-pflicht" : ""}`}>
        <span className={`ibx-gr2${partner && spieler ? " ibx-ev-paar" : ""}`}>
          {partner && spieler ? (
            [spieler, partner].map((p) => (
              <button type="button" key={p.id} onClick={() => onOpenPlayer?.(p.id)} title={`${p.name} · Spielerprofil öffnen`}>
                <OptimizedMediaImage src={getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath)} alt="" className="ibx-ev-portraet" fallback={symbol} />
                <em>{p.name}</em>
              </button>
            ))
          ) : spieler && onOpenPlayer ? (
            <button type="button" className="ibx-bild" onClick={() => onOpenPlayer(spieler.id)} title={`${spieler.name} · Spielerprofil öffnen`} data-testid="postfach-brief-portraet">
              <OptimizedMediaImage src={portrait} alt="" className="ibx-ev-portraet" fallback={symbol} />
            </button>
          ) : (
            <OptimizedMediaImage src={portrait} alt="" className="ibx-ev-portraet" fallback={symbol} />
          )}
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="ibx-mks">
            <span className={`ibx-mk ibx-ev-${eintrag.ebene}`}>{eintrag.platz === "kabine" ? "Kabine" : EREIGNIS_EBENE_WORT[eintrag.ebene]}</span>
            {eintrag.pflicht ? <span className={`ibx-mk ${offen ? "ibx-halt" : "ibx-krit"}`}>Pflicht</span> : null}
            {liga ? <span className="ibx-mk">Geht an alle Klubs</span> : null}
          </div>
          <h3 data-testid="postfach-brief-titel">
            <SpielerNamenText text={quittung?.titel ?? eintrag.titel} spieler={spieler} alle={gameState.players} onOpenPlayer={onOpenPlayer} />
          </h3>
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
            {zeit ? <span>· {zeit}</span> : null}
          </div>
        </div>
      </header>
      <div className="ibx-pb ibx-sc" style={{ gap: 0 }} data-testid="ereignis-brief" data-ereignis={eintrag.katalogNr} data-offen={offen ? "1" : "0"}>
        {quittung ? (
          <p className="ibx-txt ibx-ev-txt" data-testid="postfach-brief-quittung">
            {quittung.text?.[0]}
          </p>
        ) : null}
        {tippBrief ? (
          <TippBrief eintrag={eintrag} gameState={gameState} offen={offen} schreibgeschuetzt={schreibgeschuetzt} onAntwort={onAntwort} onOpenPlayer={onOpenPlayer} />
        ) : null}
        {/* Ist ein Versprechen abgerechnet, faellt die Aufforderung aus seinem Bericht weg. */}
        {(tippBrief || (quittung && eintrag.art === "bericht") ? [] : (eintrag.text ?? [])).map((absatz) => (
          <p key={absatz} className="ibx-txt ibx-ev-txt" data-testid="postfach-brief-text">
            <SpielerNamenText text={offen ? textVorDerWahl(absatz) : absatz} spieler={spieler} alle={gameState.players} onOpenPlayer={onOpenPlayer} />
          </p>
        ))}
        {kacheln?.length && !tippBrief ? (
          <div className={kacheln.length > 3 ? "ibx-kas4" : kacheln.length > 2 ? "ibx-kas3" : "ibx-kas2"} data-testid="postfach-brief-kacheln">
            {kacheln.map((k) => (
              <div key={k.label} className="ibx-fk">
                <span>{k.label}</span>
                <strong className="ibx-t">{k.wert}</strong>
              </div>
            ))}
          </div>
        ) : null}

        {eintrag.vorab?.length ? (
          <div className="ibx-ev-vorab" data-testid="ereignis-vorab">
            <span>Schon passiert</span>
            <span className="ibx-fo">
              {folgenMarkenVon(eintrag.vorab).map((m) => (
                <i key={m.text} className={`ibx-${m.ton}`}>
                  {m.text}
                </i>
              ))}
            </span>
          </div>
        ) : null}

        {eintrag.knopf && onOeffneAnsicht ? (
          <div>
            <button type="button" className="ibx-kn ibx-gold" onClick={() => onOeffneAnsicht(eintrag.knopf!.ansicht)} data-testid="ereignis-knopf">
              {eintrag.knopf.label} ›
            </button>
          </div>
        ) : null}

        {gespraech && offen ? (
          <div style={{ margin: "14px 0" }}>
            <button type="button" className="ibx-kn ibx-gold" onClick={() => setGespraechOffen(eintrag.id)} data-testid="gespraech-oeffnen">
              Gespräch führen ›
            </button>
          </div>
        ) : null}
        {gespraechOffen === eintrag.id && spieler ? (
          <Fenster
            eintrag={eintrag}
            gameState={gameState}
            spieler={spieler}
            team={team}
            wappen={team ? getTeamLogoBrowserUrl(team.teamId, team.logoPath ?? null) : null}
            schreibgeschuetzt={schreibgeschuetzt}
            onAntwort={onAntwort}
            onClose={() => setGespraechOffen(null)}
          />
        ) : null}
        {aufschubFuer ? <AufschubKnopf key={aufschubFuer} eintragId={aufschubFuer} /> : null}

        {eintrag.art === "bericht" || !offen || gespraech || tippBrief ? null : (
          <>
            <div className="ibx-ab">
              <b>Deine Optionen</b>
              <span>Was es bewirkt, siehst du nach deiner Wahl.</span>
            </div>
            {rollenWahl ? (
              <div className="ibx-rollen" role="group" aria-label="Rolle wählen">
                {optionen.map((option) => (
                  <button key={option.id} type="button" className={`ibx-rolle${option.id === eintrag.standardOptionId ? " ibx-passt" : ""}`} onClick={() => onAntwort(eintrag.id, option.id)} disabled={schreibgeschuetzt} data-testid={`ereignis-option-${option.id}`}>
                    <b>{option.label}</b>
                    <small>{option.detail}</small>
                    {option.id === eintrag.standardOptionId ? <span className="ibx-mk">{restFrist != null ? "Empfohlen · gilt ohne Antwort" : "Empfohlen"}</span> : <span />}
                  </button>
                ))}
              </div>
            ) : optionen.map((option) => {
              const wirkung = wirkungFuer(gameState, eintrag, option);
              const marken = markenVorDerWahl(wirkung);
              const detail = textVorDerWahl(option.detail);
              const bezahlbar = istBezahlbar(gameState, eintrag.teamId, option);
              // Antwort mit Einsatz-Zusage: welche Disziplinen die zugesagten Spieltage betreffen (ab heute).
              const zusageFolge = wirkung.find((f) => f.art === "zusage");
              const fenster =
                zusageFolge?.art !== "zusage" || zusageFolge.bedingung === "pause" || zusageFolge.kabine
                  ? null
                  : {
                      playerId: zusageFolge.spielerId,
                      einsaetze: zusageFolge.einsaetze,
                      disziplinId: zusageFolge.disziplinId,
                      ...(zusageFolge.nurSpieltag ? { abSpieltag: zusageFolge.nurSpieltag, bisSpieltag: zusageFolge.nurSpieltag } : zusageFenster(gameState, zusageFolge.spieltage)),
                    };
              return (
                <Fragment key={option.id}>
                  <button type="button" className="ibx-wahl" onClick={() => onAntwort(eintrag.id, option.id)} disabled={schreibgeschuetzt || !bezahlbar} data-testid={`ereignis-option-${option.id}`}>
                    <b>
                      {option.label}
                      {restFrist != null && option.id === eintrag.standardOptionId ? <span className="ibx-mk">Gilt ohne Antwort</span> : null}
                      {!bezahlbar ? <span className="ibx-mk ibx-krit">Kasse reicht nicht</span> : null}
                    </b>
                    {detail ? <small>{detail}</small> : null}
                    {option.satz ? <small><i>{option.satz}</i></small> : null}
                    {marken.length ? (
                      <span className="ibx-fo">
                        {marken.map((m) => (
                          <i key={m.text} className="ibx-n">
                            {m.text}
                          </i>
                        ))}
                      </span>
                    ) : null}
                    <span className="ibx-ar">Wählen ›</span>
                  </button>
                  {fenster ? <ZusageDisziplinen gameState={gameState} teamId={eintrag.teamId} {...fenster} /> : null}
                </Fragment>
              );
            })}
          </>
        )}

        {eintrag.art === "bericht" || offen || !eintrag.antwort ? null : (
          <div ref={ergebnis} className="ibx-ev-ergebnis" data-testid="ereignis-ergebnis">
            <div className="ibx-ab">
              <b>{WER_GEWAEHLT[eintrag.antwort.von]}</b>
            </div>
            <div className="ibx-wahl ibx-ev-gewaehlt">
              <b>{gewaehlteOption?.label ?? "Ohne Folge verfallen"}</b>
              {gewaehlteOption?.detail ? <small>{gewaehlteOption.detail}</small> : null}
              {gewaehlteOption?.satz && eintrag.antwort.von === "mensch" ? <small data-testid="ereignis-satz">{gewaehlteOption.satz}</small> : null}
              {gewaehlteOption?.reaktion ? <p data-testid="ereignis-reaktion">{gewaehlteOption.reaktion.text}</p> : null}
              <span className="ibx-ev-wirkung" data-testid="ereignis-wirkung">
                <span>Das ist passiert</span>
                {eintrag.antwort.wirkung.length ? (
                  <span className="ibx-fo">
                    {folgenMarkenVon(eintrag.antwort.wirkung).map((m) => (
                      <i key={m.text} className={`ibx-${m.ton}`}>
                        {m.text}
                      </i>
                    ))}
                  </span>
                ) : (
                  <em>Diese Antwort hat nichts verändert.</em>
                )}
                {gewaehlteOption?.geste && abgeschwaecht(gewaehlteOption.folgen, eintrag.antwort.wirkung) ? <em>Schwächer als beim ersten Mal: dieselbe Geste nutzt sich ab.</em> : null}
              </span>
            </div>
            {zusage && !zusage.kabine && eintrag.antwort.wirkung.some((f) => f.art === "zusage" && f.bedingung !== "pause") ? (
              <ZusageDisziplinen
                gameState={gameState}
                teamId={eintrag.teamId}
                playerId={zusage.spielerId}
                einsaetze={zusage.einsaetze}
                disziplinId={zusage.disziplinId}
                abSpieltag={zusage.abSpieltag}
                bisSpieltag={zusage.bisSpieltag}
              />
            ) : null}
          </div>
        )}

        {eintrag.art === "bericht" && (eintrag.antwort?.wirkung.length || ausgang) ? (
          <div className="ibx-wahl ibx-ev-gewaehlt" style={ausgang && ausgang.art === "moral" && ausgang.punkte < 0 ? { borderColor: "#ff5a4d" } : undefined} data-testid="ereignis-bericht-wirkung">
            <b>{ausgang ? "Gebucht" : "Schon gebucht"}</b>
            {ausgang ? (
              <span className="ibx-fo">
                {folgenMarkenVon([ausgang]).map((m) => (
                  <i key={m.text} className={`ibx-${m.ton}`}>
                    {m.text}
                  </i>
                ))}
              </span>
            ) : null}
            {eintrag.antwort?.wirkung.length ? (
              ausgang ? (
                <small>Früher, beim Versprechen: {folgenMarkenVon(eintrag.antwort.wirkung).map((m) => m.text).join(", ")}</small>
              ) : (
                <span className="ibx-fo">
                  {folgenMarkenVon(eintrag.antwort.wirkung).map((m) => (
                    <i key={m.text} className={`ibx-${m.ton}`}>
                      {m.text}
                    </i>
                  ))}
                </span>
              )
            ) : null}
          </div>
        ) : null}

        {!offen && eintrag.art !== "bericht" && eintrag.antwort ? (
          <div className="ibx-ev-buch" data-testid="ereignis-eingetragen">
            Eingetragen ins Ereignisbuch, Spieltag {eintrag.antwort.spieltag} · {VON_WEM[eintrag.antwort.von]}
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

        {eintrag.art === "bericht" || (tippBrief && offen) ? null : (
          <div className="ibx-kas3 ibx-ev-merk">
            <div className="ibx-fk">
              <span>{eintrag.pflicht ? "Pflicht-Brief" : "Frist"}</span>
              <small>
                {eintrag.pflicht
                  ? offen
                    ? eintrag.fristSpieltage != null
                      ? "„Weiter“ geht erst wieder, wenn du geantwortet hast. Wird der Spieltag ohne dich gespielt, gilt die vorsichtige Antwort."
                      : "Keine Frist und keine stille Antwort. „Weiter“ geht erst wieder, wenn du geantwortet hast."
                    : "Abgehandelt. „Weiter“ ist wieder frei."
                  : offen
                    ? `Noch ${restFrist} Spieltag${restFrist === 1 ? "" : "e"}. ${
                        kartenGespraech
                          ? `Sonst gilt die Hausregel: ${eintrag.standardOptionId === "selbst" ? `${pronomen(spieler).er} zahlt selbst` : "der Klub zahlt"}.`
                          : `Sonst gilt „${standard?.label ?? "Abwarten"}“.`
                      }`
                    : "Erledigt."}
              </small>
            </div>
            <div className="ibx-fk">
              <span>Das merkt sich</span>
              <small>{merktText(eintrag, quittung?.text?.[0])}</small>
            </div>
            <div className="ibx-fk">
              <span>Wer es sieht</span>
              <small>{liga ? "Alle Klubs bekommen diesen Brief, jeder antwortet für sich." : eintrag.katalogNr === "S92" ? "Die Meldung liest jeder im Arenaboten." : "Nur du."}</small>
            </div>
          </div>
        )}
      </div>
      {fuss}
    </>
  );
}
