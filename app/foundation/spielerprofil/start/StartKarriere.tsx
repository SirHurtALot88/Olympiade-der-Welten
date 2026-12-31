"use client";

import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { PLATZ_ERKLAERUNG, type KarriereStart, type KarriereStation } from "@/lib/foundation/spielerprofil-leistung-modell";
import { Tafel, marktwertGeld, zahl } from "../bausteine";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { AwardZeichen, KarteZeichen, MedaillenReihe, StationsZeichen, VerletztZeichen, ZeitstrafeZeichen } from "./Zeichen";

/**
 * OVR in unserer Liga als kleine Linie (Chris, 20.12.): ein Punkt je Saison mit gespeichertem Wert, ungekappt (über 100 und unter 0 möglich).
 * Saisons ohne gespeicherten Wert fehlen in der Linie (nichts wird erfunden); die Tabelle zeigt dort einen Strich.
 */
function OvrLinie({ punkte }: { punkte: KarriereStart["ovrVerlauf"] }) {
  if (punkte.length < 2) return null;
  const breite = 120;
  const hoehe = 26;
  const werte = punkte.map((p) => p.wert);
  const tief = Math.min(...werte);
  const hoch = Math.max(...werte);
  const spanne = hoch - tief || 1;
  const x = (i: number) => 3 + (i * (breite - 6)) / (punkte.length - 1);
  const y = (w: number) => 3 + (1 - (w - tief) / spanne) * (hoehe - 6);
  const bahn = punkte.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(p.wert).toFixed(1)}`).join(" ");
  return (
    <svg className="sps-ovrlinie" viewBox={`0 0 ${breite} ${hoehe}`} role="img" aria-label={`OVR in unserer Liga, ${punkte.length} Saisons`} data-testid="spielerprofil-ovr-linie">
      <path d={bahn} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      {punkte.map((p, i) => (
        <circle key={p.seasonId} cx={x(i)} cy={y(p.wert)} r={i === punkte.length - 1 ? 2.4 : 1.6} fill="currentColor">
          <title>{`${p.name}: ${zahl(p.wert, 0)}`}</title>
        </circle>
      ))}
    </svg>
  );
}

/** So viele Plaketten zeigt die Startseite; der Rest steht im Reiter Karriere („+3 weitere“). */
export const STATIONEN_AUF_STARTSEITE = 5;

function Plakette({ station }: { station: KarriereStation }) {
  const klasse = station.art === "verletzung" ? " is-verl" : station.art === "award" ? " is-award" : "";
  return (
    <span className={`sps-chip${klasse}`} data-art={station.art} data-testid="spielerprofil-station">
      <StationsZeichen art={station.art} stufe={station.stufe} />
      <b>{station.titel}</b>
      {station.zusatz ? <span>{station.zusatz}</span> : null}
      {station.anzahl > 1 ? <em>×{station.anzahl}</em> : null}
      <small>{station.wann}</small>
    </span>
  );
}

/**
 * Karriere (Mockup 19.12., Chris 19.12.: „kurz, kompakt und hübscher mit den Medaillen als Icons, Verletzung mit dem roten Kreuz“;
 * 19.12. 23:22: „da wo Stationen und Medaillen sind, kommen auch Season Awards rein“): eine Zeile je Saison, Laufbahn gesamt mit
 * Zeichen, darunter die Stationen als Plaketten. Alles aus gebuchten Daten; in der ersten Saison ist die Tafel noch fast leer.
 */
export function StartKarriere({ modell, karriere, onTab, ohneLigaDaten = false }: { modell: SpielerprofilModell; karriere: KarriereStart | null; onTab: (tab: "career") => void; ohneLigaDaten?: boolean }) {
  const gesamt = karriere?.gesamt;
  const stationen = karriere?.stationen ?? [];
  const sichtbar = stationen.slice(0, STATIONEN_AUF_STARTSEITE);
  const rest = stationen.length - sichtbar.length;
  return (
    <Tafel
      titel="Karriere"
      testId="spielerprofil-karriere"
      className="sps-karriere"
      rechts={
        <button type="button" className="sps-mehr" onClick={() => onTab("career")}>
          Karriere ›
        </button>
      }
    >
      {!karriere || !gesamt ? (
        <div className="sps-leer">Noch keine Karriere erfasst.</div>
      ) : (
        <>
          <table className="sps-kar" data-testid="spielerprofil-karriere-tabelle">
            <thead>
              <tr>
                <th>Saison</th>
                <th>Team</th>
                <th>Eins.</th>
                <th>PP</th>
                <th title="OVR auf der Skala unserer Liga am Saisonende: 100 = unser Bester, 0 = unser Schwächster. Wer besser oder schwächer ist, liegt darüber oder darunter. Strich = für diese Saison nicht gespeichert.">OVR</th>
                <th title="Platz dieser Saison unter allen Spielern mit PP">Platz</th>
                <th>Medaillen · Awards</th>
                <th title={PLATZ_ERKLAERUNG}>Top 10 · 25 · 50</th>
                <th>Marktwert</th>
              </tr>
            </thead>
            <tbody>
              {karriere.saisons.map((zeile) => (
                <tr key={`${zeile.seasonId ?? zeile.seasonName}-${zeile.teamName ?? ""}-${zeile.zeitraum ?? ""}`}>
                  <td>
                    <span className="spr-t">{zeile.seasonName}</span>
                    {zeile.laeuft ? <span className="sps-lf">läuft</span> : null}
                  </td>
                  <td>
                    {zeile.teamName ?? "–"}
                    {zeile.zeitraum ? <small className="sps-zeitraum">{zeile.zeitraum}</small> : null}
                  </td>
                  <td className="spr-t">{zeile.einsaetze ?? "–"}</td>
                  <td className="spr-t">
                    <b>{zeile.pp != null ? zahl(zeile.pp, 1) : "–"}</b>
                  </td>
                  <td className="spr-t" data-testid="spielerprofil-ovr-zelle">{zeile.ovrLiga != null ? <b>{zahl(zeile.ovrLiga, 0)}</b> : "–"}</td>
                  <td className="spr-t">{zeile.platz ?? "–"}</td>
                  <td className="spr-t">
                    <span className="sps-medzelle">
                      <MedaillenReihe gold={zeile.medaillen.gold} silber={zeile.medaillen.silber} bronze={zeile.medaillen.bronze} podium={zeile.medaillen.podium} nurVorhandene />
                      {zeile.awards > 0 ? (
                        <span title={`${zeile.awards} Saison-Award${zeile.awards === 1 ? "" : "s"}`}>
                          <AwardZeichen />
                          {zeile.awards > 1 ? <b>{zeile.awards}</b> : null}
                        </span>
                      ) : null}
                    </span>
                  </td>
                  <td className="spr-t" data-testid="spielerprofil-plaetze-zelle" title={PLATZ_ERKLAERUNG}>
                    {zeile.plaetze.top10 ?? "–"} · {zeile.plaetze.top25 ?? "–"} · {zeile.plaetze.top50 ?? "–"}
                  </td>
                  <td className="spr-t" title={zeile.marktwert == null && !zeile.zeitraum ? "Für diese Saison ist kein Marktwert gespeichert." : undefined}>{zeile.zeitraum && zeile.marktwert == null ? "–" : marktwertGeld(zeile.marktwert, modell.marktwertSpanneSaison(zeile.marktwert, zeile.laeuft), 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {karriere.ovrVerlauf.length >= 2 ? (
            <div className="sps-ovrzeile" title="OVR auf der Skala unserer Liga, je Saison am Saisonende festgeschrieben">
              <span>OVR in unserer Liga</span>
              <OvrLinie punkte={karriere.ovrVerlauf} />
              <b>{zahl(karriere.ovrVerlauf[karriere.ovrVerlauf.length - 1]!.wert, 0)}</b>
            </div>
          ) : null}
          <h3>Laufbahn gesamt</h3>
          <div className="sps-lauf" data-testid="spielerprofil-laufbahn">
            <span>
              <b>{ohneLigaDaten && gesamt.einsaetze === 0 ? "–" : gesamt.einsaetze}</b>Eins.
            </span>
            <span>
              <b>{ohneLigaDaten && gesamt.einsaetze === 0 ? "–" : zahl(gesamt.pp, 1)}</b>PP
            </span>
            <HoverKarte<HTMLSpanElement>
              ausrichtung="mitte"
              inhalt={
                <>
                  <div className="bc-hk__kopf">
                    <b>Medaillen und Awards</b>
                  </div>
                  <div>Gold {gesamt.medaillen.gold} · Silber {gesamt.medaillen.silber} · Bronze {gesamt.medaillen.bronze}</div>
                  {gesamt.medaillen.podium > 0 ? <div className="bc-hk__klein">Platz 2 oder 3 früherer Saisons, nicht getrennt: {gesamt.medaillen.podium}</div> : null}
                  <div>Saison-Awards: {gesamt.awards}</div>
                  <div className="bc-hk__klein">Saison-Awards sind zum Beispiel Spieler der Saison, Sprung der Saison, Neuzugang der Saison.</div>
                </>
              }
            >
              {(p) => (
                <span {...p}>
                  <MedaillenReihe gold={gesamt.medaillen.gold} silber={gesamt.medaillen.silber} bronze={gesamt.medaillen.bronze} podium={gesamt.medaillen.podium} />
                  <i className="sps-tr" />
                  <AwardZeichen />
                  <b>{gesamt.awards}</b>
                </span>
              )}
            </HoverKarte>
            <span title={PLATZ_ERKLAERUNG}>
              Top 10<b>{gesamt.top10}</b>
            </span>
            <span title={gesamt.plaetzeUnvollstaendig ? `${PLATZ_ERKLAERUNG} Ohne Saisons von vor der Zählung.` : PLATZ_ERKLAERUNG}>
              Top 25<b>{gesamt.top25}</b>
            </span>
            <span title={gesamt.plaetzeUnvollstaendig ? `${PLATZ_ERKLAERUNG} Ohne Saisons von vor der Zählung.` : PLATZ_ERKLAERUNG}>
              Top 50<b>{gesamt.top50}</b>
            </span>
            <span title="Verletzungen in der Laufbahn">
              <VerletztZeichen />
              <b>{gesamt.verletzungen}</b>
            </span>
            <span title="Gelbe Karten, Zeitstrafen, Rote Karten">
              <KarteZeichen art="gelb" />
              <b>{gesamt.karten.gelb}</b>
              <ZeitstrafeZeichen />
              <b>{gesamt.karten.zeit}</b>
              <KarteZeichen art="rot" />
              <b>{gesamt.karten.rot}</b>
            </span>
          </div>
          <h3>Stationen und Awards</h3>
          <div className="sps-chips">
            {sichtbar.length > 0 ? sichtbar.map((station, index) => <Plakette key={`${station.art}-${station.wann}-${station.titel}-${index}`} station={station} />) : <div className="sps-leer">Noch keine Station.</div>}
            {rest > 0 ? (
              <button type="button" className="sps-chip is-mehr" onClick={() => onTab("career")}>
                +{rest} weitere ›
              </button>
            ) : null}
          </div>
        </>
      )}
    </Tafel>
  );
}
