"use client";

import { useMemo } from "react";
import { Tafel, achseKlasse, zahl } from "../bausteine";
import { ATTRIBUT_LABEL, achseVonAttribut } from "@/lib/foundation/spielerprofil-modell";
import type { EntwicklungStart } from "@/lib/foundation/spielerprofil-start-modell";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { formatNlNumber } from "@/components/foundation/new-look/nl-tones";
import { rundeSummentreu } from "@/lib/foundation/spielerprofil-verlaeufe";
import { DeltaPfeil } from "./StartAttribute";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { leidenAnsichtFuer } from "@/lib/leiden/leiden-ansicht";
import { verletzungsSchaedenFuer } from "@/lib/verletzung/verletzungs-schaden-anzeige";
import { zuwachsToepfeFuerSpieler } from "@/lib/training/zuwachs-toepfe-spieler";
import type { ZuwachsToepfe } from "@/lib/training/zuwachs-toepfe";


const mitVorzeichen = (wert: number) => `${wert > 0 ? "+" : wert < 0 ? "−" : "±"}${formatNlNumber(Math.abs(wert), 2, 2)}`;

/**
 * „Leistung in den Spielen“ aufgeschlüsselt (Chris, 25.12.): je Spieltag die Spiele mit Disziplin und PP und die Entwicklungspunkte,
 * die daraus gebucht wurden. Gebucht wird je Spieltag (nicht je Spiel), deshalb steht bei zwei Spielen ein Wert für beide. Die
 * Werte gehen in der Summe genau auf die Zeile auf.
 */
function LeistungsHover({ modell, entwicklung }: { modell: SpielerprofilModell; entwicklung: EntwicklungStart }) {
  const gebucht = new Map(entwicklung.leistungTage.map((t) => [t.matchdayId, t.punkte] as const));
  const spielTage = new Map(modell.ppReihe.map((t) => [t.matchdayId, t] as const));
  const ids = [...new Set([...spielTage.keys(), ...gebucht.keys()])]
    .filter((id) => spielTage.has(id) || Math.abs(gebucht.get(id) ?? 0) > 0)
    .map((id) => ({ id, nummer: spielTage.get(id)?.nummer ?? (modell.gameState?.season.matchdayIds?.indexOf(id) ?? -1) + 1 }))
    .sort((a, b) => a.nummer - b.nummer);
  const gezeigt = ids.filter((t) => gebucht.has(t.id));
  const { teile, summe } = rundeSummentreu(gezeigt.map((t) => gebucht.get(t.id)!));
  const punkteVon = new Map(gezeigt.map((t, i) => [t.id, teile[i]!] as const));
  return (
    <div className="sps-lh" data-testid="spielerprofil-leistung-hover">
      <div className="bc-hk__kopf">
        <b>Leistung in den Spielen</b>
      </div>
      {ids.map((t) => {
        const spiele = spielTage.get(t.id)?.eintraege ?? [];
        const punkte = punkteVon.get(t.id);
        return (
          <div key={t.id} className="sps-lh__tag">
            <span className="sps-lh__nr">{t.nummer > 0 ? `Spieltag ${t.nummer}` : "Spieltag"}</span>
            <span className="sps-lh__spiele">
              {spiele.map((spiel, i) => (
                <span key={`${spiel.disziplinId}-${i}`}>
                  {modell.disziplinLabel(spiel.disziplinId)} <small>{zahl(spiel.pp, 1)} PP</small>
                </span>
              ))}
              {spiele.length === 0 ? <small>kein Spiel gebucht</small> : null}
            </span>
            <b className={punkte == null || punkte === 0 ? "" : punkte > 0 ? "is-plus" : "is-minus"}>{punkte == null ? "offen" : mitVorzeichen(punkte)}</b>
          </div>
        );
      })}
      {ids.length === 0 ? <div className="bc-hk__klein">Noch kein Spiel gebucht.</div> : null}
      {ids.length > 0 ? (
        <div className="sps-lh__tag is-summe">
          <span className="sps-lh__nr">Summe</span>
          <span className="sps-lh__spiele" />
          <b className={summe === 0 ? "" : summe > 0 ? "is-plus" : "is-minus"}>{mitVorzeichen(summe)}</b>
        </div>
      ) : null}
      <div className="bc-hk__klein">Rechts die Attributpunkte, die aus den Spielen dieses Spieltags gebucht wurden.</div>
    </div>
  );
}

/**
 * Gebucht und Prognose (Chris, 26.12.: „was ist schon gebucht und was ist der Forecast bis Ende der Season“): dieselben drei Töpfe und
 * dieselben Zahlen wie in der Kaderliste der Trainingsseite. Nur für eigene Spieler (die Prognose braucht den Trainingsplan).
 */
function ToepfeTabelle({ modell, entwicklung, toepfe }: { modell: SpielerprofilModell; entwicklung: EntwicklungStart; toepfe: ZuwachsToepfe }) {
  const zeilen = [
    { id: "training", name: "Training", erklaerung: "Was der Trainingsplan bringt." },
    { id: "spiel", name: "Spiel", erklaerung: "Was Einsätze und Leistung bringen." },
    { id: "alter", name: "Von allein", erklaerung: "Grundentwicklung minus Abbau." },
    { id: "gesamt", name: "Gesamt", erklaerung: "Summe aller zwölf Attribute." },
  ] as const;
  return (
    <div className="sps-tt" data-testid="spielerprofil-entwicklung-toepfe">
      <div className="sps-tt__z is-kopf">
        <span />
        <small>Gebucht</small>
        <small title="Ganze Saison: schon gebucht plus Prognose">Saisonende ≈</small>
      </div>
      {zeilen.map((z) => {
        const inhalt = (
          <>
            <span>{z.name}</span>
            <b>
              <DeltaPfeil wert={toepfe.sicher[z.id]} />
            </b>
            <b>
              <DeltaPfeil wert={toepfe[z.id]} />
            </b>
          </>
        );
        return z.id === "spiel" ? (
          <HoverKarte<HTMLDivElement> key={z.id} ausrichtung="mitte" inhalt={<LeistungsHover modell={modell} entwicklung={entwicklung} />}>
            {(p) => (
              <div {...p} tabIndex={0} className="sps-tt__z sps-zl--hover" data-testid="spielerprofil-entwicklung-leistung">
                {inhalt}
              </div>
            )}
          </HoverKarte>
        ) : (
          <div key={z.id} className={`sps-tt__z${z.id === "gesamt" ? " is-summe" : ""}`} title={z.erklaerung}>
            {inhalt}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Entwicklung (Chris, 19.12.: „eher zeigen, wie sehr sich jemand verbessert, nicht was er trainiert“): Veränderung der Attribute seit
 * Saisonstart, Luft bis zum Potenzial, Aufteilung Training, Leistung in den Spielen, Abbau und die drei am meisten bewegten Attribute.
 * Kein Trainingsinhalt, kein Trainingsziel. Ungescoutete Spieler zeigen nichts (Nebel).
 */
export function StartEntwicklung({
  modell,
  entwicklung,
  onTab,
  playerId,
}: {
  modell: SpielerprofilModell;
  entwicklung: EntwicklungStart | null;
  onTab: (tab: "development") => void;
  playerId: string;
}) {
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const leiden = leidenAnsichtFuer(modell.gameState, playerId, betrachterTeamId);
  const leidenPunkte = leiden.art === "bekannt" ? leiden.eintraege.flatMap((e) => e.abzug).reduce((summe, a) => summe + a.punkte, 0) : 0;
  const verletzungsPunkte = verletzungsSchaedenFuer(modell.gameState, playerId, betrachterTeamId).reduce((summe, s) => summe + s.heute, 0);
  const eigen = betrachterTeamId != null && modell.gameState?.rosters.some((r) => r.playerId === playerId && r.teamId === betrachterTeamId) === true;
  const toepfe = useMemo(
    () => (eigen && !modell.nebel && modell.gameState ? zuwachsToepfeFuerSpieler(modell.gameState, playerId) : null),
    [eigen, modell.gameState, modell.nebel, playerId],
  );
  // Unsicheres Potenzial: auch die Luft als Spanne (nur dann gesetzt). Unten 0, oben Luft: trotzdem zeigen.
  const lueckeBis = modell.potenzialReiter.lueckeBis;
  const luft = !modell.nebel && modell.staerkePotenzial.luft != null && (modell.staerkePotenzial.luft >= 0.05 || (lueckeBis ?? 0) >= 0.5) ? modell.staerkePotenzial.luft : null;
  return (
    <Tafel
      titel="Entwicklung"
      testId="spielerprofil-entwicklung"
      className="sps-entwicklung"
      rechts={
        <button type="button" className="sps-mehr" onClick={() => onTab("development")}>
          Entwicklung ›
        </button>
      }
    >
      {modell.nebel ? (
        <div className="sps-leer">Die Entwicklung ist ohne Scouting nicht sichtbar.</div>
      ) : (
        <>
          <div className="sps-zweik">
            <HoverKarte<HTMLDivElement>
              inhalt={
                entwicklung ? (
                  <>
                    <div className="bc-hk__kopf">
                      <b>Attribute seit Saisonstart</b>
                    </div>
                    <div className="bc-hk__klein">Summe aller zwölf Attribute · {entwicklung.tage} Spieltage gebucht</div>
                    <div className="bc-hk__klein">Nach jedem Spieltag wird gebucht: Training plus Leistung minus Abbau.</div>
                  </>
                ) : null
              }
              ausrichtung="mitte"
            >
              {(p) => (
                <div {...p}>
                  <small>Attribute · seit Saisonstart</small>
                  <b>{entwicklung ? <DeltaPfeil wert={entwicklung.summe} /> : <span className="is-stumm">–</span>}</b>
                </div>
              )}
            </HoverKarte>
            <div title="Stärke heute bis Potenzial (Mittel der zwölf Attribute und der zwölf Obergrenzen)">
              <small>Luft bis Potenzial</small>
              <b>{luft == null ? "–" : lueckeBis != null && Math.round(lueckeBis) > Math.round(luft) ? `+${zahl(luft, 0)}–${zahl(lueckeBis, 0)}` : `+${zahl(luft, 1)}`}</b>
            </div>
          </div>
          {entwicklung ? (
            <>
              {toepfe ? (
                <ToepfeTabelle modell={modell} entwicklung={entwicklung} toepfe={toepfe} />
              ) : (
                <>
                  <div className="sps-zl">
                    <span>Training</span>
                    <b>
                      <DeltaPfeil wert={entwicklung.training} />
                    </b>
                  </div>
                  <HoverKarte<HTMLDivElement> ausrichtung="mitte" inhalt={<LeistungsHover modell={modell} entwicklung={entwicklung} />}>
                    {(p) => (
                      <div {...p} tabIndex={0} className="sps-zl sps-zl--hover" data-testid="spielerprofil-entwicklung-leistung">
                        <span>Leistung in den Spielen</span>
                        <b>
                          <DeltaPfeil wert={entwicklung.leistung} />
                        </b>
                      </div>
                    )}
                  </HoverKarte>
                  <div className="sps-zl">
                    <span>Abbau</span>
                    <b>
                      <DeltaPfeil wert={-entwicklung.abbau} />
                    </b>
                  </div>
                </>
              )}
              {leidenPunkte > 0 ? (
                <div className="sps-zl" data-testid="spielerprofil-entwicklung-leiden" title="Heutiger Abzug durch Leiden. Kommt zurück, wenn das Leiden ausheilt.">
                  <span>Leiden (heute)</span>
                  <b>
                    <DeltaPfeil wert={-leidenPunkte} />
                  </b>
                </div>
              ) : null}
              {verletzungsPunkte > 0 ? (
                <div className="sps-zl" data-testid="spielerprofil-entwicklung-verletzung" title="Heutiger Abzug durch Verletzungen. Ein Teil kommt zurück, der Rest bleibt.">
                  <span>Verletzung (heute)</span>
                  <b>
                    <DeltaPfeil wert={-verletzungsPunkte} />
                  </b>
                </div>
              ) : null}
              <h3>Am meisten bewegt</h3>
              {entwicklung.bewegt.length > 0 ? (
                // Mit der Töpfe-Tabelle ist nur für zwei Zeilen Platz (kein Scrollen in der Tafel).
                entwicklung.bewegt.slice(0, Math.max(1, (toepfe ? 2 : 3) - (verletzungsPunkte > 0 ? 1 : 0))).map((a) => (
                  <div key={a.attribut} className={`sps-zl ${achseKlasse(achseVonAttribut(a.attribut as PlayerGeneratorAttributeKey))}`} title={`Zu Saisonbeginn ${a.start != null ? zahl(a.start, 1) : "–"} · heute ${zahl(a.jetzt, 1)}`}>
                    <span className="sps-mv">{ATTRIBUT_LABEL[a.attribut as PlayerGeneratorAttributeKey]}</span>
                    <b>
                      <DeltaPfeil wert={a.delta} />
                    </b>
                  </div>
                ))
              ) : (
                <div className="sps-leer">Noch keine Veränderung gebucht.</div>
              )}
            </>
          ) : (
            <div className="sps-leer">Noch keine Veränderung gebucht.</div>
          )}
        </>
      )}
    </Tafel>
  );
}
