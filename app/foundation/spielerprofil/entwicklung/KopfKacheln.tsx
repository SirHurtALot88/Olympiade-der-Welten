"use client";

/** Kopf des Reiters Entwicklung (Entwurf §5): Name und acht Kacheln. Das Trainingsziel und die Intensität bleiben hier bedienbar. */
import { spanneText } from "@/lib/verletzung/verletzungs-spanne";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import type { ReactNode } from "react";

import ClassColorChip from "@/app/foundation/ClassColorChip";
import { BcFormPfeil, BcMoralGesicht } from "@/components/foundation/broadcast";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { LERNTEMPO_WORT, alterGrund } from "@/lib/training/wachstums-rechnung";
import { saisonAnzeige } from "@/lib/season/season-label";
import { marktwertGeld, geld } from "../bausteine";
import type { TrainingSteuerung } from "../TabEntwicklung";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { Tipp, de, pfeil, ton, type TippZeile } from "./bausteine";
import type { EntwicklungsModell } from "./entwicklung-modell";
import { useStaerkeSeitStart } from "./use-staerke-seit-start";
import { KlubName } from "../gemeinsam/KlubName";

const AUSBLICK: Record<string, string> = {
  breakout: "Durchbruch",
  growth: "Wachstum",
  stable: "stabil",
  stagnation: "Stagnation",
  regression_risk: "Rückschritt-Risiko",
};

function Kachel({ label, wert, klein, titel, zeilen, text, testId }: { label: ReactNode; wert: ReactNode; klein?: ReactNode; titel: string; zeilen?: TippZeile[]; text?: ReactNode; testId?: string }) {
  return (
    <Tipp titel={titel} zeilen={zeilen} text={text} className="ew-kachel" testId={testId}>
      <span className="ew-gk">{label}</span>
      <span className="ew-kachel__w">
        {wert}
        {klein ? <small>{klein}</small> : null}
      </span>
    </Tipp>
  );
}

export function KopfKacheln({ data, modell, ew, training }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; ew: EntwicklungsModell; training: TrainingSteuerung }) {
  const eigen = ew.eigen;
  const r = ew.rechnung;
  const seit = useStaerkeSeitStart(data, modell, ew);
  const form = modell.form;
  const moral = form?.moral ?? data.morale?.morale ?? null;
  const verletzungen = data.injuryHistoryRows ?? [];
  const insight = data.developmentInsight;
  const potenzial = modell.spannen?.potenzial ? `${modell.spannen.potenzial.von}–${modell.spannen.potenzial.bis}` : (modell.potenzialReiter.potenzial ?? "?");
  const staerke = modell.spannen?.staerke ? `${modell.spannen.staerke.von}–${modell.spannen.staerke.bis}` : (modell.potenzialReiter.staerke ?? "?");
  const { luecke, lueckeBis } = modell.potenzialReiter;
  const luft = luecke == null ? null : lueckeBis != null && Math.round(lueckeBis) > Math.round(luecke) ? `${de(luecke, 0)}–${de(lueckeBis, 0)}` : de(luecke, 0);
  const alterWort = modell.alterWorte.verlauf?.wort ?? (modell.alter == null ? null : modell.alter <= 23 ? "jung" : modell.alter >= 30 ? "erfahren" : "Hochphase");
  const prognose = ew.eigen && ew.staerkeEnde != null ? { ende: ew.relativ(ew.staerkeEnde), start: ew.staerkeStart != null ? ew.relativ(ew.staerkeStart) : null } : null;
  // Veränderung aus den gerundeten Werten, damit sie zu „72,0 auf 71,9“ in „Die Rechnung“ passt.
  const zehntel = (w: number) => Math.round(w * 10) / 10;
  const prognoseDelta = prognose != null && prognose.start != null ? zehntel(prognose.ende) - zehntel(prognose.start) : null;
  const trainingZeilen: TippZeile[] = training.row ? [["XP diese Saison", de(training.row.totalXp, 0)]] : [];

  return (
    <div className="ew-kopf" data-testid="entwicklung-kopf">
      <div className="ew-wer">
        <OptimizedMediaImage className="ew-bild" src={data.portraitUrl} alt="" fallbackLabel={data.name} fallback={<span className="ew-bild" aria-hidden="true" />} />
        <div>
          <h3>{data.name}</h3>
          <p>
            <ClassColorChip className={data.className} />
            {data.race ? `${data.race} · ` : null}<KlubName teamId={data.teamId} name={data.teamName ?? "Vertragslos"} />{modell.alter != null ? ` · ${modell.alter} J.` : null}
          </p>
          <p>
            {form?.formVerfuegbar ? (
              <span title={`Form: ${form.formWort}`}>
                <BcFormPfeil stufe={form.formStufe} />
              </span>
            ) : null}
            {moral != null ? <BcMoralGesicht wert={moral} mitZahl={!modell.nebel} groesse={18} /> : null}
            {modell.verletzung.verletzt ? <span className="spr-marke is-rot">{modell.verletzung.text}</span> : <span className="spr-marke is-gruen">fit</span>}
          </p>
        </div>
      </div>
      <div className="ew-kacheln">
        <Kachel
          testId="entwicklung-kachel-staerke"
          label="Stärke"
          wert={staerke}
          klein={seit != null ? <span className={ton(seit)}>{pfeil(seit)} seit Saisonstart</span> : null}
          titel="Stärke"
          text="Mittel der zwölf Attribute, auf der Skala der Welt. Dieselbe Zahl wie im Profilkopf."
        />
        <Kachel
          label="Potenzial"
          wert={potenzial}
          klein={modell.nebel ? "Spanne" : luft != null ? `Luft ${luft}` : null}
          titel="Potenzial"
          zeilen={[
            ...(insight ? ([["Ausblick", AUSBLICK[insight.growthOutlook] ?? insight.growthOutlook]] as TippZeile[]) : []),
            ["Aufdeckung", `${de(data.revealConfidencePct, 0)} %`],
          ]}
          text={insight?.recommendation}
          testId="spielerprofil-potenzial"
        />
        <Kachel label="Alter" wert={modell.alter ?? "–"} klein={r ? `Faktor × ${de(r.alter, 2)}` : alterWort} titel="Alter" text={r ? alterGrund(r.alterJahre, r.alter, r.verlaufWort) : (alterWort ?? undefined)} />
        <Kachel
          label="Lerntempo"
          wert={r ? LERNTEMPO_WORT[r.lerntempoTyp].replace(/^lernt | Tempo$|es$/g, "") : eigen ? "–" : "?"}
          klein={r ? `× ${de(r.lerntempo, 2)}` : eigen ? "nur neue Spiele" : "nicht bekannt"}
          titel="Lerntempo"
          text={r ? "Wie viel aus Training und Einsätzen hängen bleibt." : eigen ? "Das Lerntempo zählt erst in neuen Spielen." : "Das Lerntempo eines fremden Spielers kennt nur sein Klub."}
        />
        <div className="ew-kachel is-training" data-testid="spielerprofil-training">
          <span className="ew-gk">Training</span>
          {eigen && training.row ? (
            <span className="ew-kachel__w">
              <Tipp titel="Trainingsziel" zeilen={trainingZeilen} text={ew.trainingGrund} className="ew-ziel">
                {ew.zielName ?? "–"}
              </Tipp>
              <span className="ew-seg" role="group" aria-label="Trainingsintensität">
                {training.modeOptions.map((o) => (
                  <button key={o.value} type="button" className={training.row?.mode === o.value ? "is-an" : undefined} aria-pressed={training.row?.mode === o.value} disabled={training.readOnly} title={`${o.label}: ${o.note}`} onClick={() => training.onSetMode?.(data.playerId, o.value)}>
                    {o.label.slice(0, 1)}
                  </button>
                ))}
              </span>
            </span>
          ) : (
            <span className="ew-kachel__w">
              ? <small>nicht bekannt</small>
            </span>
          )}
        </div>
        <Kachel
          label="Einsatz"
          wert={eigen ? ew.einsaetze : "–"}
          klein={eigen ? `von ${ew.gebuchteSpieltage} Spieltagen` : null}
          titel="Verletzungen (Karriere)"
          zeilen={verletzungen.slice(0, 6).map((v): TippZeile => [`${saisonAnzeige(v.seasonName ?? v.seasonId)} · ${v.matchdayLabel ?? v.matchdayId}${v.diagnose ? ` · ${v.diagnose}` : ""}${v.disciplines?.find((d) => d.disciplineId === v.disziplinId) ? ` · ${v.disciplines.find((d) => d.disciplineId === v.disziplinId)!.name}` : ""}${v.verursacherName ? ` durch ${v.verursacherName}` : ""}`, v.ausfallSpanne ? spanneText(v.ausfallSpanne) : `${v.matchdaysMissed} Spieltag${v.matchdaysMissed === 1 ? "" : "e"}`])}
          text={verletzungen.length === 0 ? "Keine Verletzung in der Karriere." : undefined}
          testId="spielerprofil-verletzungshistorie"
        />
        <Kachel
          label="Prognose Saisonende"
          wert={prognose != null ? de(prognose.ende, 0) : "–"}
          klein={prognoseDelta != null ? <span className={ton(prognoseDelta)}>{pfeil(prognoseDelta)} seit Saisonstart</span> : null}
          titel="Prognose Saisonende"
          zeilen={
            prognose != null
              ? [
                  ["Echter Attribut-Schnitt heute", de(ew.staerkeJetzt)],
                  ["am Saisonende", de(ew.staerkeEnde)],
                ]
              : undefined
          }
          text="Die Stärke am Saisonende, wenn Training und Einsätze so weiterlaufen. Dieselbe Skala wie die Stärke links."
        />
        <Kachel
          label="Marktwert"
          wert={data.marktwertSpanne && !data.marktwertSpanne.exakt ? marktwertGeld(data.marketValue, data.marktwertSpanne) : geld(data.marketValue)}
          klein={data.marktwertSpanne && !data.marktwertSpanne.exakt ? "Spanne" : null}
          titel="Marktwert"
          text="Der Marktwert von heute."
        />
      </div>
    </div>
  );
}
