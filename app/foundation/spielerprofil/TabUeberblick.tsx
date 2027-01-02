"use client";

import { leerText } from "./ausland-leer";
import { pronomen } from "@/lib/text/pronomen";
import { useMemo, type CSSProperties } from "react";

import { BcFormPfeil, BcMoralGesicht } from "@/components/foundation/broadcast";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { moralStufe } from "@/lib/morale/moral-anzeige";
import {
  ACHSEN,
  ATTRIBUT_LABEL,
  achseVonKategorie,
  baueRangZeilen,
  type DisziplinRang,
  type ExperteIn,
  type RangZeile,
} from "@/lib/foundation/spielerprofil-modell";
import {
  BelastungsSparkline,
  NebelBand,
  Tafel,
  achseKlasse,
  kategorieAchse,
  kulisseStil,
  zahl,
} from "./bausteine";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { getCachedPlayerRatingContractMap } from "@/lib/foundation/player-rating-contract";
import { baueEntwicklungStart, kaderPlatzNachOvr } from "@/lib/foundation/spielerprofil-start-modell";
import { baueErwartungJeSpieltag, baueKarriereStart, baueLeistungStart, baueRolleStart } from "@/lib/foundation/spielerprofil-leistung-modell";
import { saisonAnzeige } from "@/lib/season/season-label";
import { abgangsZeichen } from "@/lib/morale/abgangs-zeichen-kern";
import { anspracheOffen } from "@/lib/morale/ansprache-kern";
import { AnspracheZeile } from "./AnspracheZeile";
import { StartAttribute } from "./start/StartAttribute";
import { StartBild } from "./start/StartBild";
import { StartEntwicklung } from "./start/StartEntwicklung";
import { StartKarriere } from "./start/StartKarriere";
import { StartKopf } from "./start/StartKopf";
import { StartLeistung } from "./start/StartLeistung";
import { StartRolle } from "./start/StartRolle";
import { StartSaeulen } from "./start/StartSaeulen";
import { useStartFelder } from "./start/start-felder";
import "./start/start.css";
import { AchsenSpanne, AttributBalken, AttributWert, DisziplinWert, RangKaestchen, ligaName, rangFeld, attributFarbWert, SpanneKaestchen } from "./stufen-anzeige";

const EXPERTEN_ANZAHL = 6;

function vorzeichen(wert: number, stellen = 1): string {
  const text = zahl(Math.abs(wert), stellen);
  return wert > 0 ? `+${text}` : wert < 0 ? `−${text}` : text;
}

/* ------------------------------------------------------------------ Zustandskarten: Form, Moral, Einsatz */

export function FormKarte({ modell }: { modell: SpielerprofilModell }) {
  const form = modell.form;
  const verfuegbar = form?.formVerfuegbar === true;
  const ton = !verfuegbar ? "" : form!.formStufe > 0 ? "is-gut" : form!.formStufe < 0 ? "is-schlecht" : "";
  // Kurve: gefüllter Punkt = Einsatz, Linie = Form nach dem Spieltag (0..100, Mitte 50).
  const verlauf = form?.verlauf ?? [];
  const breite = 100;
  const hoehe = 40;
  const punkte = verlauf.map((eintrag, index) => {
    const x = verlauf.length <= 1 ? breite / 2 : (index / (verlauf.length - 1)) * breite;
    const y = hoehe - (Math.max(0, Math.min(100, eintrag.form)) / 100) * hoehe;
    return { x, y, eingesetzt: eintrag.eingesetzt };
  });
  return (
    <section className={`spr-zk ${ton}`} data-testid="spielerprofil-form">
      <span className="spr-gk">Form</span>
      {verfuegbar ? (
        <>
          <div className="spr-zk__gross">
            <BcFormPfeil stufe={form!.formStufe} />
            {modell.nebel ? null : <strong className="spr-t">{zahl(form!.form, 0)}</strong>}
            <div>
              <b>{form!.formWort}</b>
              {modell.nebel ? null : <small>{vorzeichen(form!.formPct, 2)} % auf die Eignung</small>}
            </div>
          </div>
          {modell.nebel ? (
            <div className="spr-zk__fuss">Genaue Form- und Verlaufswerte sind ohne Scouting nicht sichtbar.</div>
          ) : (
            <>
              <div className="spr-zk__kurve">
                {punkte.length > 1 ? (
                  <svg viewBox={`0 0 ${breite} ${hoehe}`} preserveAspectRatio="none" aria-hidden="true">
                    <line x1="0" x2={breite} y1={hoehe / 2} y2={hoehe / 2} stroke="rgba(244,230,196,.18)" strokeDasharray="2 2" vectorEffect="non-scaling-stroke" />
                    <polyline
                      points={punkte.map((punkt) => `${punkt.x},${punkt.y}`).join(" ")}
                      fill="none"
                      stroke="var(--bc-gold)"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                    />
                    {punkte.map((punkt, index) => (
                      <circle key={index} cx={punkt.x} cy={punkt.y} r="1.6" fill={punkt.eingesetzt ? "var(--bc-gold)" : "var(--bc-flaeche-1)"} stroke="var(--bc-gold)" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
                    ))}
                  </svg>
                ) : (
                  <span className="spr-zk__fuss">Die Kurve beginnt nach dem ersten Spieltag.</span>
                )}
              </div>
              <div className="spr-zk__fuss">
                {form!.letzteEinsaetze.length > 0
                  ? `Letzte Leistungen gegen Erwartung: ${form!.letzteEinsaetze
                      .map((eintrag) => `${eintrag.leistungPerz ?? "–"}/${eintrag.erwartungPerz ?? "–"}`)
                      .join(" · ")}`
                  : "Gefüllter Punkt = Einsatz."}
              </div>
            </>
          )}
        </>
      ) : (
        <div className="spr-leer">Noch kein Formwert: die Form entsteht mit dem ersten Einsatz.</div>
      )}
    </section>
  );
}

export function MoralKarte({ data, modell }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell }) {
  const moral = modell.form?.moral ?? data.morale?.morale ?? null;
  const stufe = moral != null ? moralStufe(moral) : null;
  const ton = moral == null ? "" : moral >= 60 ? "is-gut" : moral >= 40 ? "is-mittel" : "is-schlecht";
  return (
    <section className={`spr-zk ${ton}`} data-testid="spielerprofil-moral">
      <span className="spr-gk">Moral</span>
      {moral != null ? (
        <>
          <div className="spr-zk__gross">
            <BcMoralGesicht wert={moral} mitZahl={false} groesse={44} />
            {modell.nebel ? null : <strong className="spr-t">{zahl(moral, 0)}</strong>}
            <div>
              <b>{stufe?.wort ?? "—"}</b>
              {modell.nebel || !modell.form ? null : <small>{vorzeichen(modell.form.moralPct, 2)} % auf die Eignung</small>}
            </div>
          </div>
          {modell.nebel ? (
            <div className="spr-zk__fuss">Gründe der Stimmung sind ohne Scouting nicht sichtbar.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.2em", flex: 1, minHeight: 0, overflow: "hidden" }}>
              {modell.moralGruende.length > 0 ? (
                modell.moralGruende.map((grund) => (
                  <div key={grund.id} className="spr-zk__grund">
                    <span>{grund.label}</span>
                    <b className={grund.delta >= 0 ? "is-plus" : "is-minus"}>{vorzeichen(grund.delta, 1)}</b>
                  </div>
                ))
              ) : (
                <div className="spr-zk__fuss">Keine auffälligen Gründe.</div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="spr-leer">{modell.moralVerdeckt ? "? · Die Moral kennt nur sein Klub." : "Noch keine Moral erfasst."}</div>
      )}
    </section>
  );
}

export function EinsatzKarte({ data, modell }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell }) {
  const v = modell.verletzung;
  if (v.verletzt) {
    const tage = Math.max(1, v.nochSpieltage ?? 1);
    return (
      <section className="spr-zk is-verletzt" data-testid="spielerprofil-einsatz-verletzt">
        <span className="spr-gk">Einsatzfähigkeit</span>
        <div className="spr-zk__gross">
          <div>
            <b data-testid="spielerprofil-verletzung-name">{v.angabe ? v.angabe.diagnose : "Verletzt"}</b>
            <small>
              {v.angabe
                ? `${v.angabe.schwereName} · nicht einsetzbar · ${v.angabe.restText}`
                : `nicht einsetzbar${v.nochSpieltage != null ? ` · noch ${v.nochSpieltage} ${v.nochSpieltage === 1 ? "Spieltag" : "Spieltage"}` : ""}`}
            </small>
          </div>
        </div>
        {v.karriereAus ? null : <div className="spr-tage" aria-label="Ausfall bis zur Rückkehr">
          {Array.from({ length: Math.min(v.angabe?.spanne?.min ?? tage, 6) }, (_, index) => (
            <i key={index}>{index + 1}</i>
          ))}
          {v.angabe?.spanne && v.angabe.spanne.min < v.angabe.spanne.max ? <i title="Genau weiß man es noch nicht">?</i> : null}
          <i className="is-da">zurück</i>
        </div>}
        <div className="spr-zk__fuss">
          {v.angabe ? `${v.angabe.ursacheText}. ` : ""}
          {v.halbeDisziplinen.length > 0
            ? `Im Spiel der Verletzung zählte in ${v.halbeDisziplinen.map((d) => d.name).join(", ")} nur die Hälfte (× 50 %).`
            : v.angabe
              ? ""
              : v.bisSpieltag
              ? `Ausfall bis ${v.bisSpieltag}.`
              : `Weder Mensch noch KI darf ${pronomen(data.gender).ihn} aufstellen.`}
        </div>
      </section>
    );
  }
  const erschoepfung = data.fatigue;
  const ton = erschoepfung == null ? "" : erschoepfung >= 65 ? "is-schlecht" : erschoepfung >= 40 ? "is-mittel" : "is-gut";
  return (
    <section className={`spr-zk ${ton}`} data-testid="spielerprofil-einsatz">
      <span className="spr-gk">Einsatzfähigkeit</span>
      <div className="spr-zk__gross">
        <strong className="spr-t">{zahl(erschoepfung, 0)}</strong>
        <div>
          <b>{v.genesend ? "Genesen" : "Einsatzbereit"}</b>
          <small>Erschöpfung{v.genesend ? " · frisch zurück" : ""}</small>
        </div>
      </div>
      <div className="spr-bn" style={{ margin: "0.3em 0.2em" }} aria-hidden="true">
        <i style={{ width: `${Math.max(0, Math.min(100, erschoepfung ?? 0))}%`, background: erschoepfung != null && erschoepfung >= 65 ? "var(--bc-warn)" : "var(--bc-gut)" }} />
      </div>
      <div className="spr-zk__grund">
        <span>Verletzungsrisiko</span>
        <b>{zahl(data.availability.injuryRiskPercent, 0)} %</b>
      </div>
      <div className="spr-zk__fuss">{data.availability.injuryRiskLabel}</div>
      <BelastungsSparkline verlauf={data.fatigueVerlauf} />
    </section>
  );
}

/* ------------------------------------------------------------------ Attribute und Experte */

export function AttributeTafel({ data, modell }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell }) {
  const zeilen = new Map(data.attributeStats.map((zeile) => [zeile.key, zeile] as const));
  // Stärke und Potenzial beide aus den zwölf Attributen (`modell.staerkePotenzial`); der OVR der Liga ist etwas anderes.
  const potenzial = !modell.nebel ? modell.staerkePotenzial.potenzial : null;
  const gesamt = !modell.nebel ? modell.staerkePotenzial.staerke : null;
  return (
    <Tafel
      titel="Attribute"
      rechts={
        <>
          {modell.spannen?.staerke ? (
            <small className="spr-atk" data-testid="spielerprofil-attribute-kopf">
              Stärke <SpanneKaestchen spanne={modell.spannen.staerke} skala="liga" feld={modell.staerkeFelder.liga} feldName={ligaName(modell)} />
              {modell.spannen.potenzial ? (
                <>
                  {" · "}Potenzial <SpanneKaestchen spanne={modell.spannen.potenzial} skala="liga" feld={modell.staerkeFelder.liga} feldName={ligaName(modell)} />
                </>
              ) : null}
            </small>
          ) : null}
          {gesamt != null && !modell.spannen ? (
            <small className="spr-atk" data-testid="spielerprofil-attribute-kopf">
              Stärke <WertKaestchen wert={gesamt} skala="liga" feld={modell.staerkeFelder.liga} feldName={ligaName(modell)} text={zahl(gesamt, 1)} tip="Mittel der zwölf Attribute, an den besten sechs je Kader der Liga gemessen" />
              {potenzial != null ? (
                <>
                  {" · "}Potenzial bis <b className="spr-t is-pot">{modell.staerkePotenzial.potenzialBis != null ? `${zahl(potenzial, 0)}–${zahl(modell.staerkePotenzial.potenzialBis, 0)}` : zahl(potenzial, 1)}</b>
                </>
              ) : null}
            </small>
          ) : null}
          <SkalaSchild skala="fest" name="Fest 0 bis 100" />
        </>
      }
      klein={gesamt == null ? "zwölf Werte in vier Achsen" : undefined}
      testId="spielerprofil-attribute"
    >
      <div className="spr-atg">
        {ACHSEN.map((achse) => {
          const karte = data.axisCards.find((eintrag) => eintrag.id === achse.id);
          return (
            <div key={achse.id} className={`spr-ag ${achseKlasse(achse.id)}`}>
              <h4>
                {achse.label}
                <b className="spr-t">{modell.spannen && modell.nebel ? <AchsenSpanne modell={modell} achse={achse.id} /> : modell.nebel ? "?" : zahl(karte?.value ?? null, 0)}</b>
              </h4>
              {achse.attribute.map((attribut) => {
                const zeile = zeilen.get(attribut);
                const wert = zeile?.value ?? null;
                const anzeige = zeile?.rangeLabel ?? zeile?.ratingLabel ?? "?";
                return (
                  <div key={attribut} className="spr-at" data-attribut={attribut}>
                    <span>{ATTRIBUT_LABEL[attribut]}</span>
                    <AttributWert wert={wert} unten={attributFarbWert(zeile)} text={anzeige} />
                    <AttributBalken wert={wert} className="spr-at__balken" />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </Tafel>
  );
}

function WegText({ experte }: { experte: ExperteIn }) {
  const weg = experte.weg;
  const primaer = weg.primaerAttribut ? ATTRIBUT_LABEL[weg.primaerAttribut] : "—";
  const tragend = weg.tragendesAttribut ? ATTRIBUT_LABEL[weg.tragendesAttribut] : "—";
  // Der erklärende Satz steht im Hover (title), sichtbar bleibt die kurze Angabe.
  const erklaerung = weg.istPrimaer
    ? `Primärweg: über ${primaer} (${weg.primaerGewicht} %).`
    : `Nebenweg: über ${tragend} ${zahl(weg.tragenderWert, 0)}, obwohl ${primaer} am meisten zählt.`;
  return (
    <span className="spr-weg" title={erklaerung}>
      <u className={`spr-wegmarke${weg.istPrimaer ? "" : " is-neben"}`}>{weg.istPrimaer ? "Primärweg" : "Nebenweg"}</u>
      {weg.istPrimaer ? (
        <>
          über <b>{primaer}</b> ({weg.primaerGewicht} %)
        </>
      ) : (
        <>
          über <b>{tragend}</b> {zahl(weg.tragenderWert, 0)}
        </>
      )}
    </span>
  );
}

export function ExperteTafel({ data, modell, onOpenDisziplin }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; onOpenDisziplin: (id: string) => void }) {
  if (modell.nebel) {
    // Mit Scouting-Spannen: die Disziplinen mit der höchsten Spannen-Mitte zuerst.
    const grob = (modell.spannen ? [...data.disciplineValues].sort((a, b) => (b.value ?? -1) - (a.value ?? -1)) : data.disciplineValues).slice(0, EXPERTEN_ANZAHL);
    return (
      <Tafel titel={`Hier ist ${pronomen(data.gender).er} stark`} klein={modell.spannen ? "Spannen aus den bekannten Attributen" : "grob gescoutet"} rechts={<SkalaSchild skala="liga" name={ligaName(modell)} />} testId="spielerprofil-experte">
        <div className="spr-exp" style={{ "--n": Math.max(grob.length, 1) } as CSSProperties}>
          {grob.map((zeile) => {
            const rangZeilen = baueRangZeilen(modell.raenge?.disziplinen.get(zeile.id), modell.raenge, true);
            return (
              <div key={zeile.id} className={`spr-ex ${achseKlasse(kategorieAchse(zeile.category))}`} style={kulisseStil(zeile.id)}>
                <b className="n"><DisziplinIkon disciplineId={zeile.id} label={zeile.label} size="1.2em" />{zeile.label}</b>
                <strong>
                  <DisziplinWert wert={zeile.value} disziplinId={zeile.id} modell={modell} gross />
                </strong>
                <span className="spr-weg" title="Bereich statt Wert, Weg unbekannt">{modell.spannen ? "Spanne statt Wert" : "Bereich statt Wert"}</span>
                <RangReihe zeilen={rangZeilen} rang={modell.raenge?.disziplinen.get(zeile.id)} modell={modell} disziplinId={zeile.id} wert={zeile.value} />
              </div>
            );
          })}
          {grob.length === 0 ? <div className="spr-leer">Noch nichts über {pronomen(data.gender).sein("e")} Stärken bekannt.</div> : null}
        </div>
      </Tafel>
    );
  }
  return (
    <Tafel
      titel={`Hier ist ${pronomen(data.gender).er} stark`}
      klein={`beste ${modell.experte.length || EXPERTEN_ANZAHL} Disziplinen`}
      rechts={<SkalaSchild skala="liga" name={ligaName(modell)} />}
      testId="spielerprofil-experte"
    >
      <div className="spr-exp" style={{ "--n": Math.max(modell.experte.length, 1) } as CSSProperties}>
        {modell.experte.map((experte) => {
          const rangZeilen = baueRangZeilen(modell.raenge?.disziplinen.get(experte.disziplinId), modell.raenge, false);
          return (
            <button
              key={experte.disziplinId}
              type="button"
              className={`spr-ex ${achseKlasse(experte.achse)}`}
              style={kulisseStil(experte.disziplinId)}
              onClick={() => onOpenDisziplin(experte.disziplinId)}
              title="Zur Disziplin"
              data-disziplin={experte.disziplinId}
            >
              <b className="n"><DisziplinIkon disciplineId={experte.disziplinId} label={experte.label} size="1.2em" />{experte.label}</b>
              <strong className="spr-t">
                <DisziplinWert wert={experte.wert} disziplinId={experte.disziplinId} modell={modell} gross />
              </strong>
              <WegText experte={experte} />
              <RangReihe zeilen={rangZeilen} rang={modell.raenge?.disziplinen.get(experte.disziplinId)} modell={modell} disziplinId={experte.disziplinId} wert={experte.wert} />
            </button>
          );
        })}
        {modell.experte.length === 0 ? <div className="spr-leer">Noch keine Eignungswerte.</div> : null}
      </div>
    </Tafel>
  );
}

function RangReihe({ zeilen, rang, modell, disziplinId, wert }: { zeilen: RangZeile[]; rang: DisziplinRang | undefined; modell: SpielerprofilModell; disziplinId: string; wert: number | null | undefined }) {
  if (zeilen.length === 0) return null;
  return (
    <span className="spr-rang" data-testid="spielerprofil-experte-rang">
      {zeilen.map((zeile) => {
        // Im Nebel stehen nur grobe Woerter („obere Gruppe“), keine Zahl: dann bleibt der Text neutral.
        const feld = modell.nebel ? null : rangFeld(zeile.wort, rang, modell);
        const ligaWeit = zeile.wort === "Liga" || zeile.wort === "Alle";
        const stufeVon = ligaWeit ? { wert, feld: modell.liga?.disziplinen.get(disziplinId) } : undefined;
        const platz = feld ? <RangKaestchen rang={feld.rang} von={feld.von} text={zeile.wert} feldName={feld.feldName} stufeVon={stufeVon} /> : <b className="spr-t">{zeile.wert}</b>;
        return (
          <span key={zeile.wort} className={zeile.gross ? "is-gross" : undefined}>
            {zeile.gross ? (
              <>
                {platz} {zeile.wort}
              </>
            ) : (
              <>
                {zeile.wort} {platz}
              </>
            )}
          </span>
        );
      })}
    </span>
  );
}

export function TabUeberblick({
  data,
  modell,
  gegnerId = null,
  onTab,
  onOpenDisziplin,
  onDepthChart,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  gegnerId?: string | null;
  onTab: (tab: "performance" | "contract" | "development" | "career") => void;
  onOpenDisziplin: (id: string) => void;
  onDepthChart?: () => void;
}) {
  const felder = useStartFelder(modell);
  const entwicklung = useMemo(
    () => (modell.gameState && !modell.nebel ? baueEntwicklungStart(modell.gameState, data.playerId) : null),
    [modell.gameState, modell.nebel, data.playerId],
  );
  const kaderPlatz = useMemo(() => {
    if (!modell.gameState || modell.nebel) return null;
    const karte = getCachedPlayerRatingContractMap(modell.gameState);
    return kaderPlatzNachOvr(modell.gameState, data.teamId, data.playerId, (id) => karte.get(id)?.ovrNormalized);
  }, [modell.gameState, modell.nebel, data.teamId, data.playerId]);
  // Scheibe P2: Leistung, Rolle im Kader und Karriere, alles aus gebuchten Zeilen (nur Anzeige).
  const leistung = useMemo(() => {
    if (!modell.gameState) return null;
    const kategorie = new Map(data.disciplineValues.map((zeile) => [zeile.id, zeile.category] as const));
    return baueLeistungStart(modell.gameState, data.playerId, (id) => achseVonKategorie(kategorie.get(id)));
  }, [modell.gameState, data.playerId, data.disciplineValues]);
  // Gestrichelt in den offenen Spieltagen: nur mit exakten Werten und Team, sonst verriete die Säule den wahren Wert.
  const erwartung = useMemo(() => {
    if (!modell.gameState || modell.nebel || !data.teamId || data.ausland) return [];
    const eignung = new Map(data.disciplineValues.map((zeile) => [zeile.id, zeile.value] as const));
    if (modell.verletzung.karriereAus) return [];
    return baueErwartungJeSpieltag(modell.gameState, data.playerId, (id) => eignung.get(id), modell.verletzung.verletzt ? (modell.verletzung.nochSpieltage ?? 1) : 0);
  }, [modell.gameState, modell.nebel, modell.verletzung, data]);
  const rolle = useMemo(() => {
    if (!modell.gameState || modell.nebel || !data.teamId) return null;
    const raenge = modell.raenge?.disziplinen;
    return baueRolleStart(modell.gameState, data.playerId, data.disciplineValues.map((zeile) => zeile.id), (id) => raenge?.get(id)?.kaderRang);
  }, [modell.gameState, modell.nebel, modell.raenge, data.teamId, data.playerId, data.disciplineValues]);
  const karriere = useMemo(
    () => (modell.gameState ? baueKarriereStart(modell.gameState, { ...data, disziplinLaufbahn: data.disciplineValues.map((zeile) => zeile.laufbahn) }, modell.disziplinLabel, (name) => name.match(/(\d+)\s*$/)?.[1] ?? saisonAnzeige(name)) : null),
    [modell.gameState, data, modell.disziplinLabel],
  );
  // Ansprache (26.12.): nur bei Spielern des aktiven Teams und nur, solange gesprochen werden kann; sonst bleibt die Seite wie bisher.
  const kontext = useFoundationStateOptional();
  const mitAnsprache = Boolean(
    modell.gameState &&
      !data.ausland &&
      data.teamId &&
      data.teamId === kontext?.activeManagerTeamId &&
      kontext?.foundationManageableTeamIds.includes(data.teamId) &&
      !kontext.readMeta.readOnly &&
      kontext.readMeta.source !== "prisma" &&
      anspracheOffen(modell.gameState),
  );
  // Feine Hinweise vor einem heimlichen Abschied (Lebendige Welt Schritt 5): nur beim eigenen Spieler, nie mit Klartext.
  const zeichen =
    modell.gameState && data.teamId && data.teamId === kontext?.activeManagerTeamId ? abgangsZeichen(modell.gameState, data.teamId, data.playerId) : [];
  return (
    <div className={`spr-tab spr-t-start${mitAnsprache ? " hat-ansprache" : ""}`} data-testid="spielerprofil-tab-ueberblick">
      <StartKopf data={data} modell={modell} felder={felder} />
      {mitAnsprache ? <AnspracheZeile key={data.playerId} data={data} /> : null}
      <div className="sps-unten">
        <div className="sps-links">
          <StartBild data={data} modell={modell} kaderPlatz={kaderPlatz} zeichen={zeichen} />
          <StartAttribute data={data} modell={modell} entwicklung={entwicklung} />
        </div>
        <div className={`sps-raster${data.nachfolge?.karriereEnde ? " is-beendet" : karriere && karriere.saisons.length <= 1 ? " is-erste-saison" : ""}`}>
          <StartSaeulen data={data} modell={modell} felder={felder} onOpenDisziplin={onOpenDisziplin} gegnerId={gegnerId} />
          {data.nachfolge?.karriereEnde ? null : <div className="sps-paar">
            <StartEntwicklung modell={modell} entwicklung={entwicklung} onTab={onTab} playerId={data.playerId} />
            <StartRolle data={data} modell={modell} felder={felder} rolle={rolle} onDepthChart={onDepthChart} />
          </div>}
          <StartLeistung
            playerId={data.playerId}
            modell={modell}
            felder={felder}
            leistung={data.ausland ? null : leistung}
            leer={leerText(data)}
            erwartung={erwartung}
            disziplinWert={(id) => data.disciplineValues.find((zeile) => zeile.id === id)?.value}
            onTab={onTab}
          />
          <StartKarriere modell={modell} karriere={karriere} ohneLigaDaten={Boolean(data.ausland)} onTab={onTab} />
        </div>
      </div>
      {modell.nebel ? (
        <div style={{ gridColumn: "1 / -1" }}>
          <NebelBand>{modell.spannen ? "Nicht voll gescoutet: Spannen aus den bekannten Attributen, je mehr du kennst, desto enger." : null}</NebelBand>
        </div>
      ) : null}
    </div>
  );
}
