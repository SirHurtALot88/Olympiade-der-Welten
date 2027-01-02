"use client";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { sprungEigenschaften } from "@/components/foundation/broadcast";
import type { ProfilMarke, SprungZiel } from "@/lib/foundation/sprung";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { SkalaSchild, WertBalken, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { medailleFuerPlatz, PLATZ_ERKLAERUNG, type ErwarteterSpieltag, type LeistungEinsatz, type LeistungStart } from "@/lib/foundation/spielerprofil-leistung-modell";
import { ACHSEN, SPIELTAGE_JE_SAISON, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { stufeFuer } from "@/lib/foundation/stufen-farbe";
import { saisonAnzeige } from "@/lib/season/season-label";
import { Tafel, achseKlasse, zahl } from "../bausteine";
import { DisziplinWert, disziplinText } from "../stufen-anzeige";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { FeldKaestchen, type StartFelder } from "./start-felder";
import { MedailleZeichen, MedaillenReihe } from "./Zeichen";

const LETZTE_ANZAHL = 4;
const BEREICH_KURZ: Record<AchseId, string> = { pow: "Pow", spe: "Spe", men: "Men", soc: "Soc" };
const de1 = (wert: number | null | undefined) => (wert == null ? "–" : zahl(wert, 1));

/** Säulen je Spieltag: eine Säule je Einsatz (höchstens zwei je Tag), Farbe = Stufe der PP unter allen Einsätzen der Liga. */
function SpieltagSaeulen({
  leistung,
  modell,
  aktuell,
  disziplinLabel,
  eignungVerdeckt,
  erwartung,
  nach,
}: {
  erwartung: readonly ErwarteterSpieltag[];
  nach: (marke: ProfilMarke) => SprungZiel;
  leistung: LeistungStart;
  modell: SpielerprofilModell;
  aktuell: number | null;
  disziplinLabel: (id: string) => string;
  /** Bei fremden Spielern ohne volles Scouting: Spanne bzw. Bereich statt der gebuchten Eignung. */
  eignungVerdeckt: (disziplinId: string) => string | null;
}) {
  const tage = Array.from({ length: SPIELTAGE_JE_SAISON }, (_, index) => index + 1);
  const maximum = Math.max(5 * 1.25, ...leistung.einsatzListe.map((e) => e.pp));
  const ligaName = modell.liga?.name ?? "Liga";
  return (
    <>
      <div className="sps-verlauf" data-testid="spielerprofil-leistung-spieltage" role="img" aria-label="Player Points je Spieltag">
        {tage.map((nr) => {
          const eintraege = leistung.einsatzListe.filter((e) => e.spieltag === nr);
          const plan = eintraege.length === 0 ? erwartung.find((e) => e.spieltag === nr) : undefined;
          return (
            <div key={nr} className={`sps-vs${nr === aktuell ? " is-heute" : ""}${!plan && eintraege.length === 0 && (aktuell == null || nr >= aktuell) ? " is-offen" : ""}`}>
              {plan ? (
                <i
                  className="sps-vor"
                  data-testid="spielerprofil-erwartung"
                  style={{ height: `${Math.max(3, (plan.pp / maximum) * 100)}%` }}
                  title={`Spieltag ${nr}, erwartet: ${plan.alle.map((a) => `${disziplinLabel(a.disziplinId)} ≈ ${zahl(a.pp, 1)} PP`).join(" · ")}. Richtwert aus der heutigen Eignung, falls er antritt.`}
                />
              ) : null}
              {eintraege.map((e) => {
                const erg = stufeFuer({ wert: e.pp, skala: "liga", feld: leistung.feldPpEinsatz });
                return (
                  <HoverKarte<HTMLElement>
                    key={`${e.disziplinId}-${e.seite}`}
                    ausrichtung="mitte"
                    inhalt={
                      <>
                        <div className="bc-hk__kopf">
                          <b>
                            Spieltag {nr} · {disziplinLabel(e.disziplinId)}
                          </b>
                          <span>{ligaName}</span>
                        </div>
                        <div>{zahl(e.pp, 2)} PP{erg ? ` · ${erg.name}` : ""}</div>
                        {e.platz != null ? <div className="bc-hk__klein">Platz {e.platz} von {e.feld} in der Disziplin</div> : null}
                        {e.eignung != null ? <div className="bc-hk__klein">Eignung {eignungVerdeckt(e.disziplinId) ?? zahl(e.eignung, 1)}</div> : null}
                      </>
                    }
                  >
                    {(p) => (
                      <b {...p} {...sprungEigenschaften(nach({ spieltag: nr }), "")} className={erg ? `wk-${erg.farbe}` : undefined} style={{ height: `${Math.max(3, (e.pp / maximum) * 100)}%` }}>
                        <span>{zahl(e.pp, 1)}</span>
                      </b>
                    )}
                  </HoverKarte>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="sps-vachse">
        {tage.map((nr) => (
          <span key={nr} className={nr === aktuell ? "is-heute" : undefined}>
            {nr}
          </span>
        ))}
      </div>
    </>
  );
}

function PlatzZelle({ einsatz }: { einsatz: LeistungEinsatz }) {
  const art = medailleFuerPlatz(einsatz.platz);
  return (
    <span className="spr-t sps-platz">
      {art ? <MedailleZeichen stufe={art} /> : null}
      <b>{einsatz.platz ?? "–"}</b> <i>/ {einsatz.feld}</i>
    </span>
  );
}

/**
 * Leistung (Mockup 19.12.): Player Points der Saison mit Platz in Liga und Kader, sechs Kennzahlen, Punkte je Bereich als Balken,
 * Punkte je Spieltag und die letzten Einsätze mit Eignung, PP und Platz. Alles gebucht (Ledger), nichts neu gerechnet; Punkte und Ränge
 * sind immer Liga-Werte. Gewertet wird öffentlich: PP und Plätze stehen auch bei Fremden da. Die Eignung dagegen nicht; unter Nebel oder
 * Spannen zeigt die Spalte dieselbe Spanne wie der Rest des Profils, nie die gebuchte Zahl.
 */
export function StartLeistung({
  modell,
  felder,
  leistung,
  leer,
  disziplinWert,
  onTab,
  erwartung = [],
  playerId,
}: {
  playerId: string;
  /** Richtwert für die offenen Spieltage; leer, wenn die Werte im Nebel liegen. */
  erwartung?: readonly ErwarteterSpieltag[];
  modell: SpielerprofilModell;
  felder: StartFelder;
  leistung: LeistungStart | null;
  /** Heutiger Disziplinwert aus dem Profil (bei Verdecktem nur die Mitte der Spanne); Grundlage für die verdeckte Anzeige. */
  disziplinWert: (disziplinId: string) => number | null | undefined;
  onTab: (tab: "performance") => void;
  /** Abweichender Text der leeren Kachel (Auslandsspieler). */
  leer?: string;
}) {
  const nach = (marke: ProfilMarke): SprungZiel => ({ art: "profil", playerId, reiter: "performance", ...marke });
  const raenge = modell.raenge;
  const ligaName = modell.liga?.name ?? "Liga";
  const aktuell = modell.gameState?.season.currentMatchday ?? null;
  const saison = modell.gameState ? saisonAnzeige(modell.gameState.season.name) : null;
  const ppFeld = leistung?.feldPpSaison;
  const erg = leistung ? stufeFuer({ wert: leistung.pp, skala: "liga", feld: ppFeld }) : null;
  const maxBereich = Math.max(1, ...(leistung?.bereiche ?? []).flatMap((b) => b.feld));
  const eignungVerdeckt = (id: string) => (modell.nebel ? disziplinText(modell, id, disziplinWert(id)) : null);
  return (
    <Tafel
      titel="Leistung"
      klein={saison ? `${saison}, Spieltag ${aktuell ?? "–"} von ${SPIELTAGE_JE_SAISON}` : undefined}
      testId="spielerprofil-leistung"
      className="sps-leistung"
      rechts={
        <>
          <SkalaSchild skala="liga" name={ligaName} />
          <button type="button" className="sps-mehr" onClick={() => onTab("performance")}>
            Leistung ›
          </button>
        </>
      }
    >
      {!leistung ? (
        <div className="sps-leer" data-testid="spielerprofil-leistung-leer">
          {leer ?? "Noch kein Einsatz in dieser Saison."}
        </div>
      ) : (
        <div className="sps-lbreit">
          <div className="sps-lsp">
            <div className="sps-ppk">
              <HoverKarte<HTMLDivElement>
                ausrichtung="mitte"
                inhalt={
                  <>
                    <div className="bc-hk__kopf">
                      <b>Player Points der Saison</b>
                      <span>{ligaName}</span>
                    </div>
                    <div>
                      {erg?.rang && erg.n ? `Platz ${erg.rang} von ${erg.n} Spielern mit Einsatz` : "Kein Vergleich möglich"}
                      {erg ? ` · ${erg.name}` : ""}
                    </div>
                    <div className="bc-hk__klein">Schnitt je Einsatz {leistung.schnitt != null ? `${zahl(leistung.schnitt, 2)} PP` : "–"}</div>
                    <div className="bc-hk__klein">Ein Top-Spieler holt etwa 5 Punkte je Disziplin.</div>
                  </>
                }
              >
                {(p) => (
                  <div {...p} {...sprungEigenschaften(nach({}), "")} className="sps-gr">
                    {/* Die Stufe steht als Kästchen um die Zahl selbst, kein Stufenwort daneben (steht eine Zahl, keine Note). */}
                    {erg ? <WertKaestchen ohneHover wert={leistung.pp} skala="liga" feld={ppFeld} text={zahl(leistung.pp, 1)} /> : zahl(leistung.pp, 1)}
                    <em>PP</em>
                  </div>
                )}
              </HoverKarte>
              <div className="sps-neb">
                <span>
                  {ligaName}: <b>Platz {raenge?.ppGesamtLigaRang ?? "–"}</b> von {raenge?.ppGesamtLigaVon ?? "–"}
                </span>
                <span>
                  {modell.fremdesTeam ? `bei ${modell.fremdesTeam.kurz}` : "im Kader"} <b>Nr. {leistung.kaderPlatz?.platz ?? "–"}</b>
                </span>
              </div>
            </div>
            <div className="sps-sechs">
              <div>
                <small>Einsätze</small>
                <b>{leistung.einsaetze}</b>
              </div>
              <div>
                <small>Schnitt</small>
                <b>{de1(leistung.schnitt)}</b>
              </div>
              <div title="Spieltage mit der besten Leistung in der Disziplin">
                <small>MVP</small>
                <b>{leistung.mvp}</b>
              </div>
              <div>
                <small>Medaillen</small>
                <b>
                  <MedaillenReihe gold={leistung.medaillen.gold} silber={leistung.medaillen.silber} bronze={leistung.medaillen.bronze} />
                </b>
              </div>
              <div title={PLATZ_ERKLAERUNG}>
                <small>Top 10</small>
                <b>{leistung.top10}</b>
              </div>
              <div title={PLATZ_ERKLAERUNG}>
                <small>Top 25</small>
                <b>{leistung.top25}</b>
              </div>
              <div title={PLATZ_ERKLAERUNG}>
                <small>Top 50</small>
                <b>{leistung.top50}</b>
              </div>
            </div>
            <h3>Punkte je Bereich</h3>
            <div className="sps-bz-liste">
              {leistung.bereiche.map((bereich) => {
                const achse = ACHSEN.find((a) => a.id === bereich.achse);
                return (
                  <div key={bereich.achse} className={`sps-bz ${achseKlasse(bereich.achse)}`} {...sprungEigenschaften(nach({ bereich: bereich.achse }), `${achse?.label}: diese Einsätze`)}>
                    <span className="sps-bn" title={`${achse?.label}: geholte Player Points aus den Disziplinen dieses Bereichs. Der Bereichswert auf der Kaderkarte ist etwas anderes.`}>PP {BEREICH_KURZ[bereich.achse]}</span>
                    <WertBalken wert={bereich.pp} max={maxBereich} skala="liga" feld={bereich.feld} feldName={ligaName} />
                    <b className="spr-t">{zahl(bereich.pp, 1)}</b>
                    <span className="sps-rg">{bereich.platz != null ? `Platz ${bereich.platz}` : "–"}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="sps-lsp">
            <h3>Punkte je Spieltag{erwartung.length > 0 ? <span className="sps-vor-note"> · gestrichelt erwartet</span> : null}</h3>
            <div className="sps-vwrap">
              <SpieltagSaeulen leistung={leistung} modell={modell} aktuell={aktuell} disziplinLabel={modell.disziplinLabel} eignungVerdeckt={eignungVerdeckt} erwartung={erwartung} nach={nach} />
            </div>
            <h3>Letzte Einsätze</h3>
            <table className="sps-eins" data-testid="spielerprofil-letzte-einsaetze">
              <thead>
                <tr>
                  <th>ST</th>
                  <th>Disziplin</th>
                  <th>Eignung</th>
                  <th>PP</th>
                  <th>Platz</th>
                </tr>
              </thead>
              <tbody>
                {[...leistung.einsatzListe]
                  .reverse()
                  .slice(0, LETZTE_ANZAHL)
                  .map((e) => (
                    <tr key={`${e.spieltag}-${e.disziplinId}-${e.seite}`}>
                      <td className="spr-t is-stumm">{e.spieltag ?? "–"}</td>
                      <td {...sprungEigenschaften(nach({ disziplinId: e.disziplinId }), "Seine Einsätze in dieser Disziplin")}>
                        <span className="sps-dn">
                          <DisziplinIkon disciplineId={e.disziplinId} label={modell.disziplinLabel(e.disziplinId)} size="1.2em" rand="0" />
                          {modell.disziplinLabel(e.disziplinId)}
                        </span>
                      </td>
                      <td>
                        {modell.nebel ? (
                          <DisziplinWert wert={disziplinWert(e.disziplinId)} disziplinId={e.disziplinId} modell={modell} />
                        ) : (
                          <FeldKaestchen wert={e.eignung} feld={felder.disziplin(e.disziplinId)} felder={felder} modell={{ nebel: false, nebelBreite: 0 }} />
                        )}
                      </td>
                      <td {...sprungEigenschaften(e.spieltag != null ? nach({ spieltag: e.spieltag }) : null, "Diesen Spieltag aufklappen")}>
                        <WertKaestchen wert={e.pp} skala="liga" feld={leistung.feldPpEinsatz} feldName={ligaName} text={zahl(e.pp, 1)} />
                      </td>
                      <td>
                        <PlatzZelle einsatz={e} />
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Tafel>
  );
}
