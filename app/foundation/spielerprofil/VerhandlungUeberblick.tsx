"use client";

import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { TalentReifeHinweis } from "@/app/foundation/shared/TalentReifeHinweis";
import { useMemo, type ReactNode } from "react";

import { PotenzialTendenz } from "./PotenzialTendenz";
import ClassIcon from "@/app/foundation/ClassIcon";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { RasseIkon } from "@/app/foundation/RaceIcon";
import { BcFormPfeil, BcMoralGesicht } from "@/components/foundation/broadcast";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { gehaltJeSpieltag } from "@/lib/foundation/spielerprofil-modell";
import { spannenText } from "@/lib/scouting/scout-fremd";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { einsatzBlick } from "@/lib/market/verhandlung-ueberblick";
import { moralStufe } from "@/lib/morale/moral-anzeige";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { geld, marktwertGeld, zahl } from "./bausteine";
import { DisziplinWert, OvrWert } from "./stufen-anzeige";
import { VerhandlungWerte } from "./VerhandlungWerte";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import { TeamLink } from "@/components/foundation/broadcast";

/** Ein Hover mit Überschrift und einem Satz (die Erklärungen stehen nur hier, nie im Fließtext der Maske). */
function Tipp({ titel, text, klasse, children }: { titel: string; text: string; klasse?: string; children: ReactNode }) {
  return (
    <HoverKarte<HTMLDivElement>
      inhalt={
        <>
          <div className="bc-hk__kopf">
            <b>{titel}</b>
          </div>
          <div>{text}</div>
        </>
      }
      ausrichtung="mitte"
    >
      {(p) => (
        <div {...p} className={klasse}>
          {children}
        </div>
      )}
    </HoverKarte>
  );
}

function Kennzahl({ label, wert, sub, farbe, wort, titel, text }: { label: string; wert: ReactNode; sub: string; farbe?: string; wort?: boolean; titel: string; text: string }) {
  return (
    <Tipp klasse={`vf-kz${farbe ? ` vf-sf-${farbe}` : ""}`} titel={titel} text={text}>
      <small>{label}</small>
      <b className={`vf-t${wort ? " vf-w" : ""}`}>{wert}</b>
      <em>{sub}</em>
    </Tipp>
  );
}

function balken(werte: number[], max: number, labels: string[]) {
  return (
    <div className="vf-bk">
      {werte.map((wert, index) => {
        const farbe = wert >= max * 0.8 ? "gruen" : wert >= max * 0.5 ? "gelb" : wert > 0 ? "orange" : "aus";
        return (
          <span key={`${labels[index]}-${index}`}>
            <i className={`vf-sf-${farbe}`} style={{ height: `${Math.max(3, Math.round((wert / max) * 100))}%` }} />
            <em>{labels[index]}</em>
          </span>
        );
      })}
    </div>
  );
}

/**
 * LINKE SPALTE des Verhandlungsfensters (21.12., Scheibe 2): der Spieler im Überblick, nur lesen. Alle Zahlen kommen aus dem Profilmodell und der
 * gebuchten Saison; im Nebel zeigt die Spalte Spannen, nie einen wahren Wert. Was er für das eigene Team bedeutet, steht unten (`VerhandlungKosten`).
 */
export function VerhandlungUeberblick({ data, modell }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell }) {
  const gameState = modell.gameState;
  const nebel = modell.nebel;
  const meinTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const klubTeam = gameState?.teams.find((team) => team.teamId === data.teamId) ?? null;

  // Saison-Leistung aus den Profildaten (dasselbe gebuchte Punkte-Ledger wie der Reiter Leistung): Einsätze und PP gesamt, daraus PP je Einsatz.
  const ausland = data.ausland ?? null;
  const leistung = useMemo(() => {
    // Auslandsspieler: dieselben Zahlen wie in der Bestenliste, unser Ledger kennt sie nicht.
    const saison = data.ausland ? (data.ausland.saison && { appearances: data.ausland.saison.einsaetze, totalPoints: data.ausland.saison.pp }) : data.seasonPerformance;
    if (!saison || saison.appearances <= 0 || saison.totalPoints == null) return null;
    return { einsaetze: saison.appearances, pp: saison.totalPoints, schnitt: saison.totalPoints / saison.appearances };
  }, [data.seasonPerformance, data.ausland]);
  const einsatz = useMemo(() => (gameState && !data.ausland ? einsatzBlick(gameState, leistung?.einsaetze ?? 0, modell.ppReihe) : null), [gameState, data.ausland, leistung, modell.ppReihe]);
  const eignungen = useMemo(
    () => [...data.disciplineValues].filter((zeile) => zeile.value != null).sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).slice(0, 4),
    [data.disciplineValues],
  );
  const logo = data.teamId ? getTeamLogoBrowserUrl(data.teamId, klubTeam?.logoPath ?? (istAuslandKlubId(data.teamId) ? auslandLogoUrl(data.teamId) : null)) : null;
  const form = modell.form;
  const formDa = form?.formVerfuegbar === true;
  const moral = form?.moral ?? data.morale?.morale ?? null;
  const moralFarbe = moral == null ? "aus" : moral >= 60 ? "gruen" : moral >= 40 ? "gelb" : "rot";
  const alterVerlauf = modell.alterWorte.verlauf;
  const verletzung = modell.verletzung;
  const ppRang = modell.raenge?.ppGesamtLigaRang ?? null;
  const ppVon = modell.raenge?.ppGesamtLigaVon ?? 0;
  const letzteSaisons = data.historyRows.filter((zeile) => !zeile.isActiveSeason && zeile.pps != null).slice(-3);
  const eigenschaften = [...data.traitsPositive.map((wort) => ({ wort, art: "gut" })), ...data.traitsNegative.map((wort) => ({ wort, art: "schl" }))];
  const verborgen = data.hiddenPositiveTraitCount + data.hiddenNegativeTraitCount;

  return (
    <section className="vf-pan" data-testid="verhandlung-links">
      <div className="vf-pk">
        <h2>Spieler im Überblick</h2>
        <span className="vf-sp" />
        {/* Der wirkliche Scouting-Stand, auch wenn die Werte offen liegen (Nebel-Schalter): „voll“ nur, wer wirklich gescoutet ist. */}
        <span className="vf-marke" title="Wie weit dein Scouting ihn aufgedeckt hat. Ab 40 % beobachtet, bei 100 % voll gescoutet." data-testid="verhandlung-wissen">
          Gescoutet: {Math.round(data.revealConfidencePct ?? 0)} %
        </span>
      </div>
      <div className="vf-ub">
        <div className="vf-sp-kopf vf-rund">
          <OptimizedMediaImage className="vf-por" src={data.portraitUrl} alt={data.name} fallbackLabel={data.name} fallback={<span className="vf-por" />} />
          <div className="vf-pi">
            <h3>{data.name}</h3>
            <div className="vf-zeile">
              <ClassIcon classNameValue={data.className} />
              <span className="vf-pill">
                <RasseIkon race={data.race} />
                {data.race ?? "—"}
              </span>
              {modell.alter != null ? <span className="vf-pill" data-testid="verhandlung-alter">{modell.alter} Jahre</span> : null}
              {alterVerlauf ? (
                <Tipp klasse="vf-pill" titel={alterVerlauf.wort} text={alterVerlauf.hover}>
                  {alterVerlauf.wort}
                </Tipp>
              ) : (
                <Tipp klasse="vf-pill vf-nb" titel="Alters-Verlauf noch unbekannt" text="Ob er noch wächst, in der Hochphase ist oder bald abbaut, erfährst du erst, wenn er voll gescoutet ist.">
                  Verlauf: unbekannt
                </Tipp>
              )}
            </div>
            <div className="vf-zeile">
              {logo ? <TeamLink id={data.teamId} als="span" className="durch-link"><OptimizedMediaImage className="vf-wp" src={logo} alt="" /></TeamLink> : null}
              <span className="vf-tm">{data.teamName ? <TeamLink id={data.teamId} als="span">{data.teamName}</TeamLink> : "Vertragslos"}</span>
            </div>
            {data.teamId !== meinTeamId ? <TalentReifeHinweis gameState={gameState} teamId={meinTeamId} playerId={data.playerId} gezeigt={modell.spannen} /> : null}
          </div>
        </div>

        <div className="vf-kzn" data-testid="verhandlung-kennzahlen">
          <Kennzahl
            label="OVR"
            wert={<OvrWert wert={data.ovr} modell={modell} />}
            sub={nebel ? "als Spanne" : data.ovrRank != null ? `Rang ${data.ovrRank} unter allen Spielern` : "ohne Rang"}
            titel="Gesamtstärke"
            text={nebel ? "Als Spanne, weil er nicht voll gescoutet ist. Die Farbe zeigt, wo die Untergrenze in der Liga liegt." : "Seine Gesamtstärke, die Farbe zeigt den Platz in der Liga, der Rang gilt für alle Spieler mit Team."}
          />
          <Kennzahl
            label="PP je Einsatz"
            wert={leistung?.schnitt != null ? zahl(leistung.schnitt, 1) : "—"}
            sub={leistung ? `${zahl(leistung.pp, 1)} gesamt${ppRang != null && ppVon > 0 ? ` · Rang ${ppRang}` : ""}` : ausland ? "keine Daten" : "noch kein Einsatz"}
            titel="Performance-Punkte"
            text={`Seine echte Leistung in dieser Saison, öffentlich sichtbar. Die Besten liegen um 5 je Einsatz.${ppRang != null && ppVon > 0 ? ` Gesamt-PP: Rang ${ppRang} von ${ppVon} in der Liga.` : ""}`}
          />
          <Kennzahl
            label="Potenzial"
            // Dieselbe Spanne wie in Profil und Markt.
            wert={modell.spannen?.potenzial ? spannenText(modell.spannen.potenzial) : (modell.potenzialReiter.potenzial ?? "unbekannt")}
            sub="nach Scouting"
            wort
            titel="Potenzial"
            text="Nur so, wie dein Scouting es erkennt. Nicht jeder erreicht sein Potenzial."
          />
          <Kennzahl
            label="Marktwert"
            wert={marktwertGeld(data.marketValue, data.marktwertSpanne, 1)}
            sub={data.marktwertSpanne && !data.marktwertSpanne.exakt ? "Spanne nach Scouting" : "genau"}
            wort
            titel="Marktwert"
            text="Den genauen Wert eines fremden Spielers kennt nur sein Klub. Eigene Spieler siehst du genau."
          />
        </div>

        <PotenzialTendenz gameState={modell.gameState} playerId={data.playerId} sichtbar={Boolean(modell.spannen?.potenzial || (data.scoutPotential?.starRating && data.scoutPotential.starRating !== "-"))} ohneZahl={Boolean(nebel || modell.spannen)} kurz />

        <div className="vf-gr">Attribute und Bereiche</div>
        <VerhandlungWerte data={data} modell={modell} />

        <div className="vf-gr">Vertrag bei {data.teamName ?? "—"} · Verfassung</div>
        <div className="vf-kzn vf-k5" data-testid="verhandlung-verfassung">
          <Kennzahl
            label="Gehalt je Saison"
            wert={geld(data.salary, 1)}
            sub={`je Spieltag ${zahl(gehaltJeSpieltag(data.salary), 2)} C`}
            titel="Aktuelles Gehalt"
            text="Du übernimmst nicht diesen Vertrag, sondern handelst im Fenster einen neuen aus."
          />
          <Kennzahl
            label="Vertrag"
            wert={<VertragsEnde saison={vertragsEndSaisonFuerSpieler(gameState, data.playerId, data.teamId)} zweiteilig />}
            sub="beim alten Klub"
            wort
            titel="Letzte Vertragssaison"
            text="Am Vertragsende wäre er ablösefrei. Bis dahin kostet er Ablöse."
          />
          <Kennzahl
            label="Form"
            farbe={formDa ? (form!.formStufe > 0 ? "gruen" : form!.formStufe < 0 ? "rot" : "gelb") : "aus"}
            wert={formDa ? <BcFormPfeil stufe={form!.formStufe} /> : "—"}
            sub={formDa ? form!.formWort : "kein Einsatz"}
            titel="Form"
            text="Die Form ändert sich jeden Spieltag. Sie wirkt auf seine Eignung im Einsatz."
          />
          <Kennzahl
            label="Moral"
            farbe={moralFarbe}
            wert={moral != null ? <span className="vf-fig"><BcMoralGesicht wert={moral} mitZahl={false} groesse={20} />{nebel ? null : zahl(moral, 0)}</span> : "—"}
            sub={moral != null ? moralStufe(moral).wort : "unbekannt"}
            titel="Moral"
            text={nebel ? "Die genaue Zahl und die Gründe sind ohne Scouting nicht sichtbar." : "Seine Stimmung. Bei einem Wechsel mit guter Rolle steigt sie."}
          />
          <Kennzahl
            label="Gesundheit"
            farbe={verletzung.verletzt ? "rot" : verletzung.genesend ? "gelb" : "gruen"}
            wert={verletzung.verletzt ? "verletzt" : verletzung.genesend ? "erholt sich" : "fit"}
            sub={verletzung.angabe ? verletzung.angabe.kurz : verletzung.verletzt && verletzung.nochSpieltage != null ? `noch ${verletzung.nochSpieltage} ${verletzung.nochSpieltage === 1 ? "Spieltag" : "Spieltage"}` : verletzung.verletzt ? "nicht einsetzbar" : "einsetzbar"}
            wort
            titel="Einsetzbar?"
            text={verletzung.angabe ? `${verletzung.angabe.satz}. Wer verletzt ist, ist nicht einsetzbar.` : "Wer verletzt ist, ist nicht einsetzbar und zählt in der Verletzungs-Disziplin nur halb."}
          />
        </div>

        <div className="vf-gr">Leistung und Einsätze</div>
        <div className="vf-lst" data-testid="verhandlung-einsaetze">
          <Tipp klasse="vf-lk" titel="Einsätze diese Saison" text={ausland ? (leistung ? "Seine Einsätze in der Auslandsliga, wie in der Bestenliste." : "Für diesen Auslandsspieler gibt es keine Daten.") : einsatz && einsatz.moeglich > 0 ? `${einsatz.einsaetze} von ${einsatz.moeglich} möglichen Einsätzen bis Spieltag ${einsatz.gespielt}.` : "Die Saison hat noch keinen gebuchten Spieltag."}>
            <small>Einsätze der Saison</small>
            <b className="vf-t">
              {ausland ? (leistung?.einsaetze ?? "—") : (einsatz?.einsaetze ?? 0)}
              {einsatz && einsatz.moeglich > 0 ? <span> von {einsatz.moeglich}</span> : null}
            </b>
            {ausland ? (
              <em>{leistung ? "in der Auslandsliga" : "keine Daten"}</em>
            ) : (
              <div className="vf-pg">
                <i>
                  <b style={{ width: `${Math.round((einsatz?.quote ?? 0) * 100)}%` }} />
                </i>
                <span>{einsatz?.quote != null ? `${Math.round(einsatz.quote * 100)} %` : "—"}</span>
              </div>
            )}
          </Tipp>
          <Tipp
            klasse="vf-lk"
            titel="PP letzte Saisons"
            text="Seine Punkte je Saison. Sie sind öffentlich sichtbar."
          >
            <small>PP letzte Saisons</small>
            {letzteSaisons.length > 0 ? balken(letzteSaisons.map((zeile) => zeile.pps ?? 0), Math.max(1, ...letzteSaisons.map((zeile) => zeile.pps ?? 0)), letzteSaisons.map((zeile) => `${zeile.seasonName.replace(/^Season\s*/i, "S")} · ${zahl(zeile.pps, 1)}`)) : <em>{ausland ? "keine Daten" : "keine frühere Saison"}</em>}
          </Tipp>
          <Tipp klasse="vf-lk" titel="PP der letzten Spieltage" text="PP je Einsatz an jedem der letzten gespielten Spieltage. Ein leerer Balken heißt: kein Einsatz an dem Tag.">
            <small>PP letzte Spieltage</small>
            {einsatz && einsatz.letzte.length > 0 ? balken(einsatz.letzte.map((tag) => tag.pp ?? 0), Math.max(1, ...einsatz.letzte.map((tag) => tag.pp ?? 0)), einsatz.letzte.map((tag) => String(tag.nummer))) : <em>{ausland ? "keine Daten" : "noch kein Spieltag gespielt"}</em>}
          </Tipp>
        </div>

        <div className="vf-gr">Beste Eignungen</div>
        <div className="vf-eg" data-testid="verhandlung-eignungen">
          {eignungen.map((zeile) => (
            <div key={zeile.id} className="vf-ez">
              <span>
                <DisziplinIkon disciplineId={zeile.id} label={zeile.label} size="1.2em" />
                {zeile.label}
              </span>
              <span className="vf-wert">
                <DisziplinWert wert={zeile.value} disziplinId={zeile.id} modell={modell} />
              </span>
            </div>
          ))}
          {eignungen.length === 0 ? <div className="vf-leise">Noch keine Eignungswerte.</div> : null}
        </div>

        <div className="vf-gr">Eigenschaften</div>
        <div className="vf-zeile vf-eig" data-testid="verhandlung-eigenschaften">
          {eigenschaften.map((eintrag) => (
            <span key={`${eintrag.art}-${eintrag.wort}`} className={`vf-pers vf-${eintrag.art}`}>
              {traitAnzeige(eintrag.wort)}
            </span>
          ))}
          {verborgen > 0 ? (
            <Tipp klasse="vf-pers" titel="Noch verdeckt" text="Weitere Eigenschaften zeigt erst mehr Scouting.">
              + {verborgen} verdeckt
            </Tipp>
          ) : null}
          {eigenschaften.length === 0 && verborgen === 0 ? <span className="vf-leise">Keine auffälligen Eigenschaften.</span> : null}
        </div>

      </div>
    </section>
  );
}
