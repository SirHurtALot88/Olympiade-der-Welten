"use client";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { sprungEigenschaften } from "@/components/foundation/broadcast";
import type { SprungZiel } from "@/lib/foundation/sprung";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { RolleStart } from "@/lib/foundation/spielerprofil-leistung-modell";
import { achseVonKategorie, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { Tafel, achseKlasse } from "../bausteine";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { FeldKaestchen, type StartFelder } from "./start-felder";

const REIHENFOLGE: readonly AchseId[] = ["pow", "spe", "men", "soc"];

/**
 * Rolle im Kader (neu, Mockup 19.12.): in wie vielen der 20 Disziplinen der Spieler einen Stammplatz hat (sein Platz im Kader liegt
 * innerhalb der Plätze der Disziplin), wo er die Nummer 1 ist, wie oft er schon eingesetzt war und was als Nächstes kommt.
 * Gelesen aus Kaderplatz und Spielplan, nichts davon ist ein Rollen-Etikett. Ohne Kader oder ohne Scouting steht nichts da.
 */
export function StartRolle({
  data,
  modell,
  felder,
  rolle,
  onDepthChart,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  felder: StartFelder;
  rolle: RolleStart | null;
  /** Öffnet den Depth Chart des Teams; fehlt der Aufrufer (großes Profil im Drawer), fehlt der Knopf. */
  onDepthChart?: () => void;
}) {
  const einsaetze = (disziplinId: string): SprungZiel | null => (data.ausland ? null : { art: "profil", playerId: data.playerId, reiter: "performance", disziplinId });
  const wertVon = new Map(data.disciplineValues.map((zeile) => [zeile.id, zeile] as const));
  return (
    <Tafel
      titel={modell.fremdesTeam ? `Rolle bei ${modell.fremdesTeam.kurz}` : "Rolle im Kader"}
      testId="spielerprofil-rolle"
      className="sps-rolle"
      rechts={
        rolle && onDepthChart ? (
          <button type="button" className="sps-mehr" onClick={onDepthChart}>
            Depth Chart ›
          </button>
        ) : null
      }
    >
      {data.ausland ? (
        <div className="sps-leer">Für die Auslandsliga wird keine Rolle geführt.</div>
      ) : modell.nebel ? (
        <div className="sps-leer">Die Rolle im Kader ist ohne Scouting nicht sichtbar.</div>
      ) : !rolle ? (
        <div className="sps-leer">Ohne Kader gibt es keine Rolle.</div>
      ) : (
        <>
          <div className="sps-ppk">
            <div className="sps-gr sps-gr--mittel">
              {rolle.stamm}
              <em>von {rolle.disziplinen.length}</em>
            </div>
            <div className="sps-neb">
              <span>
                mit <b>Stammplatz</b>
              </span>
              <span>
                Nr. 1 {modell.fremdesTeam ? `bei ${modell.fremdesTeam.kurz}` : "im Kader"}: <b>{rolle.nummerEins}</b>
              </span>
            </div>
          </div>
          <div className="sps-zwanzig">
            {REIHENFOLGE.map((achse) => (
              <div key={achse} className={`sps-zg ${achseKlasse(achse)}`}>
                {rolle.disziplinen
                  .filter((eintrag) => achseVonKategorie(wertVon.get(eintrag.disziplinId)?.category) === achse)
                  .map((eintrag) => (
                    <HoverKarte<HTMLSpanElement>
                      key={eintrag.disziplinId}
                      ausrichtung="mitte"
                      inhalt={
                        <>
                          <div className="bc-hk__kopf">
                            <b>{modell.disziplinLabel(eintrag.disziplinId)}</b>
                            <span>{eintrag.stamm ? (eintrag.nummerEins ? "Stammplatz, Nr. 1" : "Stammplatz") : "Ersatz"}</span>
                          </div>
                          <div>Platz {modell.fremdesTeam ? `bei ${modell.fremdesTeam.name}` : "im Kader"}: Nr. {eintrag.kaderRang ?? "–"}</div>
                          <div className="bc-hk__klein">Plätze in der Disziplin: {eintrag.plaetze ?? "–"}</div>
                          <div className="bc-hk__klein">Hell heißt Stammplatz, der Rahmen Nr. 1 im Kader, blass heißt Ersatz.</div>
                        </>
                      }
                    >
                      {(p) => (
                        <span {...p} {...sprungEigenschaften(einsaetze(eintrag.disziplinId), "")} className={`sps-zf${eintrag.stamm ? " is-stamm" : ""}${eintrag.nummerEins ? " is-eins" : ""}`} data-disziplin={eintrag.disziplinId}>
                          <DisziplinIkon disciplineId={eintrag.disziplinId} label={modell.disziplinLabel(eintrag.disziplinId)} size="1.3em" rand="0" />
                        </span>
                      )}
                    </HoverKarte>
                  ))}
              </div>
            ))}
          </div>
          <div className="sps-zl">
            <span>Eingesetzt</span>
            <b>
              {rolle.eingesetzt} von {rolle.gespielt} Disziplinen
            </b>
          </div>
          <h3>Als Nächstes</h3>
          {modell.verletzung.karriereAus ? (
            <div className="sps-leer">Kein Einsatz mehr: Karriereende.</div>
          ) : rolle.naechste.length > 0 ? (
            rolle.naechste.map((eintrag) => (
              <div key={`${eintrag.spieltag}-${eintrag.disziplinId}`} className="sps-nx" {...sprungEigenschaften(einsaetze(eintrag.disziplinId), "Seine Einsätze in dieser Disziplin")}>
                <small>{eintrag.heute ? "Heute" : `ST ${eintrag.spieltag}`}</small>
                <DisziplinIkon disciplineId={eintrag.disziplinId} label={modell.disziplinLabel(eintrag.disziplinId)} size="1.2em" rand="0" />
                <b>{modell.disziplinLabel(eintrag.disziplinId)}</b>
                <FeldKaestchen wert={wertVon.get(eintrag.disziplinId)?.value} feld={felder.disziplin(eintrag.disziplinId)} felder={felder} modell={modell} />
              </div>
            ))
          ) : (
            <div className="sps-leer">Kein Spieltag mehr in dieser Saison.</div>
          )}
        </>
      )}
    </Tafel>
  );
}
