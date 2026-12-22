"use client";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import type {
  TrainingClassOption,
  TrainingModeOption,
  TrainingPlayerRowView,
} from "@/app/foundation/training-facilities-v2/training-view-types";
import { ACHSEN, ATTRIBUT_LABEL, achseVonAttribut } from "@/lib/foundation/spielerprofil-modell";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { NebelBand, Tafel, achseKlasse, zahl } from "./bausteine";
import { AttributWert, attributFarbWert, SpanneKaestchen } from "./stufen-anzeige";
import { deltaKlasse } from "@/components/foundation/broadcast/Delta";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import { saisonAnzeige } from "@/lib/season/season-label";
import { ZuwachsQuellenBlock } from "@/components/foundation/zuwachs-quellen/ZuwachsQuellen";
import { SaisonBalken, SaisonBalkenLegende, ZuwachsBalken } from "@/components/foundation/saison-balken/SaisonBalken";

export type TrainingSteuerung = {
  row: TrainingPlayerRowView | null;
  modeOptions: TrainingModeOption[];
  classOptions: TrainingClassOption[];
  onSetMode?: (playerId: string, mode: PlayerTrainingMode) => void;
  onSetClass?: (playerId: string, trainingClass: string) => void;
  readOnly: boolean;
};

const AUSBLICK: Record<string, string> = {
  breakout: "Durchbruch",
  growth: "Wachstum",
  stable: "stabil",
  stagnation: "Stagnation",
  regression_risk: "Rückschritt-Risiko",
};

function vorzeichen(wert: number | null | undefined, stellen = 0): string {
  if (wert == null || !Number.isFinite(wert)) return "—";
  // Erst runden, dann das Vorzeichen bestimmen: −0,04 mit 0 Stellen wurde sonst „−0“ (Sichtung 20.12.).
  const faktor = 10 ** stellen;
  const gerundet = Math.round(wert * faktor) / faktor;
  const text = zahl(Math.abs(gerundet), stellen);
  return gerundet > 0 ? `+${text}` : gerundet < 0 ? `−${text}` : text;
}

/**
 * Potenzial-Sterne aus dem Anzeige-Text „Pot 4–5★ (P3.5★ · S5★ · M4★ · So5★)“: kurz „Potenzial 4–5★“,
 * die Aufschlüsselung steht im Hover. Ohne Klammer bleibt der Text, nur „Pot“ wird ausgeschrieben.
 */
function potenzialAnzeige(roh: string | null | undefined, fallback: string | null | undefined): { kurz: string; tipp?: string } {
  if (!roh) return { kurz: fallback ?? "—" };
  const treffer = roh.match(/^Pot\s+(.+?)\s*\((.*)\)\s*$/);
  if (treffer) return { kurz: `Potenzial ${treffer[1]}`, tipp: `Aufschlüsselung: ${treffer[2]}` };
  return { kurz: roh.replace(/^Pot\s+/, "Potenzial ") };
}

export function TabEntwicklung({
  data,
  modell,
  training,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  training: TrainingSteuerung;
}) {
  const insight = data.developmentInsight;
  const nebel = modell.nebel;
  const decke = new Map(data.attributeCeilingPreview.map((zeile) => [zeile.attribute as string, zeile] as const));
  const stats = new Map(data.attributeStats.map((zeile) => [zeile.key, zeile] as const));
  const attribute = ACHSEN.flatMap((achse) => achse.attribute);
  const verletzungen = data.injuryHistoryRows ?? [];
  const historie = (data.trainingHistoryRows ?? []).slice(-5).reverse();
  // Spalte „Start“ nur, wenn mindestens ein Startwert da ist (er kommt erst mit dem ersten gebuchten Spieltag der Saison).
  const startBekannt = attribute.some((schluessel) => data.saisonStartAttribute?.[schluessel as PlayerGeneratorAttributeKey] != null);
  // Maßstab der Zuwachs-Balken: größter Rückgang und größter Zuwachs der zwölf Attribute (gebucht plus Prognose), damit die Zeilen vergleichbar bleiben.
  const zuwachsMax = (() => {
    let minus = 0;
    let plus = 0;
    for (const schluessel of attribute) {
      const heute = stats.get(schluessel)?.value ?? null;
      const start = data.saisonStartAttribute?.[schluessel as PlayerGeneratorAttributeKey] ?? null;
      const ende = data.attributeEnde?.[schluessel as PlayerGeneratorAttributeKey] ?? null;
      if (heute == null) continue;
      const g = start != null ? heute - start : 0;
      const gesamt = g + (ende != null ? ende - heute : 0);
      for (const w of [g, gesamt]) {
        minus = Math.max(minus, -w);
        plus = Math.max(plus, w);
      }
    }
    return { minus, plus };
  })();
  const potAnzeige = potenzialAnzeige(data.potentialStarsDisplay, data.scoutPotential?.starRating);
  return (
    <div className="spr-tab spr-t-entwicklung" data-testid="spielerprofil-tab-entwicklung">
      <Tafel titel="Potenzial" klein={nebel ? "geschätzt" : "Scouting-Einschätzung"} testId="spielerprofil-potenzial">
        <div className="spr-pot">
          <strong className="spr-t">{modell.spannen ? (modell.spannen.staerke ? <SpanneKaestchen spanne={modell.spannen.staerke} skala="absolut" feld={modell.staerkeFelder.absolut} feldName="Absolut" gross /> : "?") : (modell.potenzialReiter.staerke ?? "?")}</strong>
          <div>
            <small title={modell.spannen ? "Stärke aus den bekannten Attributen" : "Stärke: Mittel der zwölf Attribute, dieselbe Skala wie das Potenzial. Der OVR im Kopf und im Kader ist dagegen auf die Liga bezogen."}>Stärke heute</small>
            <small>
              Potenzial{" "}
              <b className="is-ziel" style={{ color: "var(--bc-gold)" }}>
                {modell.spannen ? (modell.spannen.potenzial ? <SpanneKaestchen spanne={modell.spannen.potenzial} skala="absolut" feld={modell.staerkeFelder.absolut} feldName="Absolut" /> : "unbekannt") : (modell.potenzialReiter.potenzial ?? "unbekannt")}
              </b>
            </small>
          </div>
        </div>
        <div className="spr-zeile">
          <span>Einschätzung</span>
          <strong title={potAnzeige.tipp}>{potAnzeige.kurz}</strong>
        </div>
        <div className="spr-zeile">
          <span>Aufdeckung</span>
          <strong className="spr-t">{zahl(data.revealConfidencePct, 0)} %</strong>
        </div>
        <div className="spr-zeile">
          <span>Ausblick</span>
          <strong>{insight ? (AUSBLICK[insight.growthOutlook] ?? insight.growthOutlook) : "—"}</strong>
        </div>
        <div className="spr-zeile">
          <span>Lücke zum Potenzial</span>
          <strong className="spr-t">{vorzeichen(modell.potenzialReiter.luecke, 0)}</strong>
        </div>
        {insight ? <div className="spr-hinweis">{insight.recommendation}</div> : null}
        {nebel ? <NebelBand>Das Potenzial ist nur als Spanne bekannt; je mehr gescoutet ist, desto enger wird sie.</NebelBand> : null}
      </Tafel>

      <Tafel titel="Attribute" klein="Saisonstart → heute → Prognose → Decke" testId="spielerprofil-entwicklung-attribute">
        <div className={`spr-ent6${startBekannt ? "" : " is-ohne-start"}`}>
          <div className="spr-enz is-kopf">
            <span>Attribut</span>
            {startBekannt ? <span className="is-r">Start</span> : null}
            <span className="is-r">Heute</span>
            <span>Stand</span>
            <span>Zuwachs Saison</span>
            <span className="is-r" title="Wert am Saisonende laut Prognose">Prognose</span>
            <span className="is-r">Decke</span>
          </div>
          {attribute.map((schluessel) => {
            const achse = achseVonAttribut(schluessel as PlayerGeneratorAttributeKey);
            const stat = stats.get(schluessel);
            const grenze = decke.get(schluessel);
            const heute = stat?.value ?? null;
            const start = data.saisonStartAttribute?.[schluessel as PlayerGeneratorAttributeKey] ?? null;
            const ende = data.attributeEnde?.[schluessel as PlayerGeneratorAttributeKey] ?? null;
            const delta = heute != null && start != null ? heute - start : null;
            const deltaTonKlasse = delta == null || Math.abs(delta) < 0.05 ? "is-stumm" : delta > 0 ? "is-plus" : "is-minus";
            const deckeAnzeige = grenze
              ? grenze.ceilingRevealed || grenze.ceilingMin == null || grenze.ceilingMax == null
                ? zahl(grenze.ceiling, 0)
                : `${zahl(grenze.ceilingMin, 0)}–${zahl(grenze.ceilingMax, 0)}`
              : "—";
            return (
              <div key={schluessel} className={`spr-enz ${achseKlasse(achse)}`}>
                <span>{ATTRIBUT_LABEL[schluessel as PlayerGeneratorAttributeKey]}</span>
                {startBekannt ? <span className="is-r">{nebel ? <AttributWert wert={null} text="?" /> : <AttributWert wert={start} text={start != null ? zahl(start, 0) : "—"} />}</span> : null}
                <span className="is-r spr-heute">
                  <AttributWert wert={heute} unten={attributFarbWert(stat)} text={stat?.rangeLabel ?? stat?.ratingLabel ?? "?"} />
                  {!nebel && delta != null ? <small className={`spr-delta ${deltaTonKlasse}`}>{vorzeichen(delta, 1)}</small> : null}
                </span>
                <SaisonBalken
                  start={nebel ? null : start}
                  heute={heute}
                  ende={nebel ? null : ende}
                  decke={grenze?.ceiling ?? null}
                  tipp={nebel ? undefined : `${ATTRIBUT_LABEL[schluessel as PlayerGeneratorAttributeKey]}: ${start != null ? `Saisonstart ${zahl(start, 1)} → ` : ""}heute ${heute != null ? zahl(heute, 1) : "?"}${ende != null ? ` → Prognose ${zahl(ende, 1)}` : ""}`}
                />
                {nebel ? (
                  <span />
                ) : (
                  <ZuwachsBalken
                    gebucht={delta}
                    prognose={ende != null && heute != null ? ende - heute : null}
                    maxMinus={zuwachsMax.minus}
                    maxPlus={zuwachsMax.plus}
                    tipp={`${ATTRIBUT_LABEL[schluessel as PlayerGeneratorAttributeKey]}: gebucht ${delta != null ? vorzeichen(delta, 2) : "noch nichts"}, Prognose bis Saisonende ${ende != null && heute != null ? vorzeichen(ende - heute, 2) : "—"}`}
                  />
                )}
                <span className="is-r">{nebel ? null : <AttributWert wert={ende} text={ende != null ? zahl(ende, 0) : "—"} />}</span>
                <span className="is-r">
                  {grenze && !grenze.ceilingRevealed && grenze.ceilingMin != null && grenze.ceilingMax != null ? (
                    <AttributWert wert={null} unten={grenze.ceilingMin} text={deckeAnzeige} />
                  ) : (
                    <AttributWert wert={grenze?.ceiling ?? null} text={grenze?.ceiling != null ? zahl(grenze.ceiling, 0) : "—"} />
                  )}
                </span>
              </div>
            );
          })}
        </div>
        {nebel ? null : (
          <div className="spr-sb-leg">
            <SaisonBalkenLegende mitDecke mitStart={startBekannt} />
          </div>
        )}
      </Tafel>

      <div style={{ display: "grid", gridTemplateRows: "auto auto minmax(0, 1fr) minmax(0, 0.8fr)", gap: "0.72em", minHeight: 0 }}>
        <Tafel titel="Training" klein={training.readOnly ? "nur Ansicht" : "dein Plan"} testId="spielerprofil-training">
          {training.row && !nebel ? (
            <div className="spr-trn">
              <span className="spr-gk">Intensität</span>
              <div className="spr-seg" role="group" aria-label="Trainingsintensität">
                {training.modeOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className={training.row?.mode === option.value ? "is-an" : undefined}
                    aria-pressed={training.row?.mode === option.value}
                    disabled={training.readOnly}
                    title={option.note}
                    onClick={() => training.onSetMode?.(data.playerId, option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <span className="spr-gk">Trainingsklasse</span>
              <select
                className="spr-kn"
                value={training.row.trainingClass}
                disabled={training.readOnly}
                aria-label="Trainingsklasse"
                onChange={(event) => training.onSetClass?.(data.playerId, event.target.value)}
              >
                {training.classOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="spr-zeile">
                <span>XP diese Saison</span>
                <strong className="spr-t">{zahl(training.row.totalXp, 0)}</strong>
              </div>
            </div>
          ) : (
            <div className="spr-leer">{nebel ? "Das Training eines fremden Spielers siehst du nicht." : "Nur für Spieler deines Teams."}</div>
          )}
        </Tafel>
        <Tafel titel="Zuwachs nach Quelle" klein="gebucht und Prognose" testId="spielerprofil-zuwachs-quellen">
          {data.zuwachsQuellen && !nebel ? (
            <ZuwachsQuellenBlock quellen={data.zuwachsQuellen} gebucht={data.zuwachsQuellenGebucht ?? null} testId="spielerprofil-quellen" />
          ) : (
            <div className="spr-leer">{nebel ? "Das Training eines fremden Spielers siehst du nicht." : "Nur für Spieler deines Teams."}</div>
          )}
        </Tafel>
        <Tafel titel="Trainingsverlauf" klein="letzte Saisons" testId="spielerprofil-trainingsverlauf">
          <div className="spr-th">
            {historie.map((zeile) => (
              <div key={zeile.eventId} className="spr-zeile">
                <span>
                  {zeile.seasonId.replace(/^season-/i, "S")}
                  <small>
                    {zeile.trainingClass ?? "—"} · {zeile.trainingMode ?? "—"}
                  </small>
                </span>
                <strong className={`spr-t ${deltaKlasse(zeile.netSetpoints ?? 0)}`}>{vorzeichen(zeile.netSetpoints, 1)}</strong>
              </div>
            ))}
            {historie.length === 0 ? <div className="spr-leer">Noch kein abgeschlossenes Trainingsjahr.</div> : null}
          </div>
        </Tafel>
        <Tafel titel="Verletzungen" klein="Karriere" testId="spielerprofil-verletzungshistorie">
          <div className="spr-th">
            {verletzungen.map((zeile) => (
              <div key={zeile.eventId} className="spr-zeile">
                <span>
                  {saisonAnzeige(zeile.seasonName ?? zeile.seasonId)} · {zeile.matchdayLabel ?? zeile.matchdayId}
                  <small>
                    {zeile.diagnose ? <b className="spr-verl-name">{zeile.diagnose}</b> : null}
                    {zeile.diagnose ? " · " : ""}
                    {zeile.disciplines.map((disziplin) => disziplin.name).join(", ") || "ohne Einsatz"}
                  </small>
                </span>
                <strong className="spr-t">{zeile.matchdaysMissed} Spieltag{zeile.matchdaysMissed === 1 ? "" : "e"}</strong>
              </div>
            ))}
            {verletzungen.length === 0 ? <div className="spr-leer">Keine Verletzung in der Karriere.</div> : null}
          </div>
        </Tafel>
      </div>
    </div>
  );
}
