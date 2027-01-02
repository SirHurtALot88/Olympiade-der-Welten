"use client";

/**
 * MARKETING-AKTION (26.12., Doku `docs/regeln/marketing-aktionen.md`; Skizze von Chris freigegeben): „Deine Aktion bis Spieltag N“, je Zeile
 * Porträt oder Wappen, Titel, Nutzen grün und Preis rot. Alle Zahlen kommen aus `marketingAngebote`, also aus derselben Funktion, die bucht.
 * Geschrieben wird nur über den Server (`POST /api/marketing`).
 */
import { useMemo, useState } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getPlayerPortraitBrowserUrl, getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, ereignisEintraege } from "@/lib/ereignisse/buch";
import type { EreignisFolge } from "@/lib/ereignisse/typen";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import type { MarketingAktionFn } from "@/lib/marketing/marketing-aktion-typen";
import { marketingAngebote, aktionsLage, werbetopfJeLiga, type MarketingAngebot } from "@/lib/marketing/marketing-aktionen";
import { aktionsGesichter } from "@/lib/marketing/marketing-aktionen-gesichter";
import { AKTIONS_BLOCK_LAENGE, aktionVon, aktionsWahlen, blockDesEintrags, blockEnde, blockStart, topfId } from "@/lib/marketing/marketing-aktionen-buch";
import { SpielerBildLink, TeamBildLink } from "@/app/foundation/shared/ProfilBild";

const MINUS = "−";
const zahl = (x: number, stellen = 1) => Math.abs(x).toLocaleString("de-DE", { maximumFractionDigits: stellen });
const vz = (x: number, stellen = 1) => `${x > 0 ? "+" : x < 0 ? MINUS : "±"}${zahl(x, stellen)}`;

/** Ein Satzteil je Folge; `gut` entscheidet über Grün (Nutzen) oder Rot (Preis). */
function teil(f: EreignisFolge): { text: string; gut: boolean } | null {
  switch (f.art) {
    case "kasse":
      return { text: `${f.betrag > 0 ? MINUS : "+"}${zahl(f.betrag, 2)} C in der Kasse`, gut: f.betrag < 0 };
    case "fans":
      return { text: `Fans ${vz(f.prozent)} %`, gut: f.prozent >= 0 };
    case "moral":
      return {
        text: `${f.spielerIds.length > 1 || f.wer === "Kader" ? "Moral im ganzen Kader" : `Moral ${f.wer}`} ${vz(f.punkte)}${f.grund ? ` (${f.grund})` : ""}`,
        gut: f.punkte >= 0,
      };
    case "vertrauen":
      return { text: `Vertrauen im Vorstand ${vz(f.punkte, 2)}`, gut: f.punkte >= 0 };
    default:
      return null;
  }
}

function Wirkung({ folgen, preisZusatz }: { folgen: EreignisFolge[]; preisZusatz?: string }) {
  const teile = folgen.map(teil).filter((t): t is { text: string; gut: boolean } => t != null);
  const gut = teile.filter((t) => t.gut);
  const preis = teile.filter((t) => !t.gut);
  return (
    <span className="mk-akt-wirk">
      {gut.length ? <span className="mk-akt-gut">{gut.map((t) => t.text).join(" · ")}.</span> : null}{" "}
      <span className={preis.length || preisZusatz ? "mk-akt-preis" : "mk-akt-ohne"}>
        {preis.length ? `${preis.map((t) => t.text).join(" · ")}.` : preisZusatz ? "" : "Diesmal ohne Preis."}
        {preisZusatz ? ` ${preisZusatz}` : ""}
      </span>
    </span>
  );
}

function Bild({ gameState, teamId, spielerId }: { gameState: GameState; teamId: string; spielerId?: string | null }) {
  const spieler = spielerId ? gameState.players.find((p) => p.id === spielerId) : null;
  const src = spieler
    ? getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath)
    : (getStaticTeamLogoUrl(teamId) ?? gameState.teams.find((t) => t.teamId === teamId)?.logoPath ?? null);
  return (
    <span className={`mk-akt-bild${spieler ? "" : " is-wappen"}`}>
      {spieler ? (
        <SpielerBildLink id={spieler.id}>
          <OptimizedMediaImage src={src} alt="" className="mk-akt-img" fallback={<span />} />
        </SpielerBildLink>
      ) : (
        <TeamBildLink id={teamId}>
          <OptimizedMediaImage src={src} alt="" className="mk-akt-img" fallback={<span />} />
        </TeamBildLink>
      )}
    </span>
  );
}

export type AktionAnsichtProps = {
  gameState: GameState;
  teamId: string;
  onAktion?: MarketingAktionFn;
  kannSchreiben: boolean;
  onOpenPlayer?: (playerId: string) => void;
};

export default function AktionAnsicht({ gameState, teamId, onAktion, kannSchreiben, onOpenPlayer }: AktionAnsichtProps) {
  const lage = useMemo(() => aktionsLage(gameState, teamId), [gameState, teamId]);
  const angebote = useMemo(() => (lage && (lage.offen || lage.gewaehlt) ? marketingAngebote(gameState, teamId) : []), [gameState, teamId, lage]);
  const [gesicht, setGesicht] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const delegiert = isBereichDelegiert(gameState.seasonState.teamControlSettings?.[teamId], "marketing");
  if (!lage) return null;

  const saison = aktuelleSaisonId(gameState);
  const laenge = gameState.season.matchdayIds?.length || 20;
  const letzterBlock = Math.ceil(laenge / AKTIONS_BLOCK_LAENGE);
  const alle = ereignisEintraege(gameState);
  const wahlen = aktionsWahlen(gameState).filter((e) => e.seasonId === saison);
  const topfVon = (block: number) => alle.find((e) => e.id === topfId(saison, block, teamId))?.antwort?.wirkung.reduce((s, f) => s + (f.art === "kasse" ? -f.betrag : 0), 0) ?? null;
  const meine = (block: number) => wahlen.find((e) => e.teamId === teamId && blockDesEintrags(e) === block) ?? null;
  // Frühere Abschnitte, in denen irgendwer gewählt hat (vor dem Start der Aktionen steht nichts).
  const frueher = [...new Set(wahlen.map(blockDesEintrags))].filter((b) => b < lage.block).sort((a, b) => b - a);

  async function waehle(angebot: MarketingAngebot, playerId?: string) {
    if (!onAktion) return;
    setLaeuft(angebot.id);
    setFehler(null);
    const r = await onAktion({ aktion: "marketing_aktion", id: angebot.id, ...(playerId ? { playerId } : {}) });
    setLaeuft(null);
    if (!r.ok) setFehler(r.meldung || "Das hat nicht geklappt.");
  }

  // Gesichter der Kader-Aktionen (nur Anzeige): wer schon als „Gesicht“ oder auf dem Trikot gezeigt wird, kommt nicht noch einmal vor.
  const gezeigt = (id: "gesicht" | "trikot") =>
    lage.gewaehlt && aktionVon(lage.gewaehlt) === id ? lage.gewaehlt.spielerId : angebote.find((a) => a.id === id)?.spielerId;
  const gesichter = aktionsGesichter(gameState, teamId, lage.block, [gezeigt("gesicht"), gezeigt("trikot")].filter((x): x is string => Boolean(x)));

  function zeile(a: MarketingAngebot, verpasst: boolean) {
              const person = a.id === "gesicht" ? (a.spielerWahl?.find((w) => w.playerId === gesicht) ?? a.spielerWahl?.find((w) => w.playerId === a.spielerId) ?? null) : null;
              const folgen = person?.folgen ?? a.folgen;
              const spielerId = person?.playerId ?? a.spielerId ?? gesichter[a.id]?.playerId ?? null;
              return (
                <div key={a.id} className={`mk-akt-zeile${verpasst ? " is-verpasst" : ""}`} data-testid={`mk-aktion-${a.id}`}>
                  <Bild gameState={gameState} teamId={teamId} spielerId={spielerId} />
                  <span className="mk-akt-text">
                    <b>
                      {person ? `${person.name} wird das Gesicht der Stadt` : a.titel}
                      {a.nurJetzt ? <i className="mk-akt-jetzt">nur jetzt</i> : null}
                    </b>
                    <Wirkung folgen={folgen} preisZusatz={person?.preisZusatz ?? a.preisZusatz} />
                    {gesichter[a.id] ? <small>{gesichter[a.id]!.satz}</small> : null}
                    {a.anlass ? <small>{a.anlass}</small> : null}
                    {!verpasst && a.id === "gesicht" && a.spielerWahl ? (
                      <label className="mk-akt-wahl">
                        <span>Wer?</span>
                        <select value={spielerId ?? ""} onChange={(e) => setGesicht(e.target.value)} data-testid="mk-aktion-spieler">
                          {a.spielerWahl.map((w) => (
                            <option key={w.playerId} value={w.playerId}>
                              {w.name} {w.haltung === "mag" ? "· macht das gern" : w.haltung === "stoert" ? "· hat keine Lust" : ""}
                            </option>
                          ))}
                        </select>
                        {onOpenPlayer && spielerId ? (
                          <button type="button" className="mk-akt-profil" onClick={() => onOpenPlayer(spielerId)}>
                            Profil
                          </button>
                        ) : null}
                      </label>
                    ) : null}
                  </span>
                  {verpasst ? null : (
                  <button
                    type="button"
                    className="fin-btn mk-akt-knopf"
                    disabled={!kannSchreiben || !onAktion || laeuft != null}
                    onClick={() => void waehle(a, a.id === "gesicht" ? (spielerId ?? undefined) : undefined)}
                    data-testid={`mk-aktion-waehlen-${a.id}`}
                  >
                    {laeuft === a.id ? "…" : "Wählen"}
                  </button>
                  )}
                </div>
              );
  }

  const gewaehlt = lage.gewaehlt;
  // Stand jetzt: was jeder Klub der eigenen Liga beim Ausgleich dieses Abschnitts zahlt oder bekommt (dieselbe Rechnung wie der Ausgleich).
  const meineLiga = werbetopfJeLiga(gameState, lage.block).find((l) => l.teamIds.includes(teamId));
  const jeKlub = (meineLiga?.centJeKlub[meineLiga.teamIds.indexOf(teamId)] ?? 0) / 100;

  return (
    <div className="fin-work mk-aktion" data-testid="mk-aktion">
      <section className="fin-pan" aria-label="Deine Aktion">
        <div className="fin-pk">
          <h2>Deine Aktion bis Spieltag {lage.bis}</h2>
          <span className="fin-sp" />
          <span className="fin-hin">{gewaehlt ? "Gewählt und fest" : "Eine je Abschnitt, gilt sofort und ist dann fest"}</span>
        </div>
        <div className="fin-kb mk-akt-liste">
          {delegiert && !gewaehlt ? <p className="mk-akt-note">Diesen Bereich hast du an die KI abgegeben. Wählst du selbst vorher, gilt deine Wahl.</p> : null}
          {gewaehlt ? (
            <div className="mk-akt-zeile is-gewaehlt" data-testid="mk-aktion-gewaehlt">
              <Bild gameState={gameState} teamId={teamId} spielerId={gewaehlt.spielerId ?? gesichter[aktionVon(gewaehlt)]?.playerId} />
              <span className="mk-akt-text">
                <b>{gewaehlt.titel}</b>
                <em>Das ist passiert</em>
                {gesichter[aktionVon(gewaehlt)] ? <small>{gesichter[aktionVon(gewaehlt)]!.satz}</small> : null}
                <Wirkung folgen={gewaehlt.antwort?.wirkung ?? []} preisZusatz={gewaehlt.text?.[1]} />
                <small>
                  {gewaehlt.antwort?.von === "ki" ? "Die KI hat gewählt" : "Deine Wahl"} am Spieltag {gewaehlt.spieltag}.
                  {lage.block < letzterBlock ? ` Die nächste Aktion gibt es ab Spieltag ${blockStart(lage.block + 1)}.` : " In dieser Saison war das die letzte."}
                </small>
              </span>
            </div>
          ) : !lage.offen ? (
            <div className="fin-leer">
              <b>Gerade nichts zu wählen.</b> Aktionen gibt es während der laufenden Saison.
            </div>
          ) : (
            angebote.map((a) => zeile(a, false))
          )}
          {gewaehlt && angebote.length ? (
            <>
              <h3 className="mk-akt-rest">Diesmal nicht gewählt</h3>
              {angebote.filter((a) => `MA-${a.id}` !== gewaehlt.katalogNr).map((a) => zeile(a, true))}
            </>
          ) : null}
          {fehler ? <p className="mk-akt-note mk-akt-preis" role="alert">{fehler}</p> : null}
        </div>
      </section>
      <aside className="fin-pan" aria-label="Werbetopf und frühere Aktionen">
        <div className="fin-pk">
          <h2>Werbetopf</h2>
        </div>
        <p className="mk-akt-topf">
          Was Klubs hier zusätzlich holen, zahlen alle aus dem gemeinsamen Werbetopf der Liga. Am Ende des Abschnitts wird ausgeglichen.
        </p>
        <p className="mk-akt-topf" data-testid="mk-aktion-topf-stand">
          {topfVon(lage.block) != null ? (
            <>Dieser Abschnitt ist ausgeglichen: <b>{vz(topfVon(lage.block)!, 2)} C</b>.</>
          ) : jeKlub === 0 ? (
            "Stand jetzt: nichts auszugleichen."
          ) : (
            <>
              Stand jetzt {jeKlub > 0 ? "zahlt" : "bekommt"} jeder Klub deiner Liga am Spieltag {lage.bis} <b>{zahl(jeKlub, 2)} C</b>, egal ob er selbst
              etwas wählt.
            </>
          )}
        </p>
        <div className="fin-pk">
          <h2>Früher gewählt</h2>
        </div>
        <div className="fin-kb mk-akt-frueher" data-testid="mk-aktion-frueher">
          {frueher.length === 0 ? (
            <div className="fin-leer">Noch kein früherer Abschnitt.</div>
          ) : (
            frueher.map((block) => {
              const e = meine(block);
              const topf = topfVon(block);
              return (
                <div key={block} className="mk-akt-alt">
                  <em>
                    Spieltage {blockStart(block)} bis {blockEnde(block, laenge)}
                  </em>
                  <b>{e?.titel ?? "Nichts gewählt"}</b>
                  {e ? <Wirkung folgen={e.antwort?.wirkung ?? []} preisZusatz={e.text?.[1]} /> : null}
                  {topf != null ? (
                    <small>
                      Ausgleich Werbetopf: {vz(topf, 2)} C
                    </small>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
