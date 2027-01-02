"use client";

/**
 * Die Tafel „Geld & Freigabe“ des Transfermarkts (Chris, 28.11., Auftrag 0g): Kasse, Transfertopf, Gehaltstopf, Vorstandsquote,
 * Regler „Transfer ↔ Gehalt“ und „Budget angleichen“ (wie im FM). Rechnet nichts selbst: alle Zahlen kommen aus `GeldFreigabe`
 * (`lib/market/transfermarkt-geld-freigabe.ts`, gebaut auf der Rechnung des Kaufwegs); geschrieben wird nur über den Finanz-Schreibweg
 * `POST /api/finance/vorstand` (Aktion `umschichten`), den die Shell als `onAktion` reicht.
 */

import { useEffect, useMemo, useState } from "react";

import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import type { GeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { betragC, begrenze, de, jeSpieltag } from "./tm-format";
import { budgetJeSpieler } from "@/lib/market/budget-je-spieler";

export type GeldZiel = {
  name: string;
  playerId: string;
  fee: number | null;
  salary: number | null;
  /** Geschätztes Handgeld, das bei der Unterschrift dazukommt. */
  handgeld?: number;
  /** Woher das Ziel kommt: der gewählte Spieler oder der teuerste Wunsch auf der Merkliste. */
  herkunft: "ausgewaehlt" | "merkliste";
};

type Props = {
  geld: GeldFreigabe | null;
  /** Kasse aus dem Markt-Feed (frischer als der Spielstand direkt nach einem Kauf). */
  kasse: number | null;
  teamGehalt: number | null;
  kader: number | null;
  kaderMin: number;
  /** Wunschgröße des GM (`playerOpt`); für die Zeile „Budget je Spieler“. */
  kaderWunsch?: number | null;
  freiePlaetze: number | null;
  /** Entwicklungsplaetze (20.12.): Text wie „2 Entwicklungsplätze (bis 23), 1 belegt“; null = Regel gilt nicht. */
  entwicklungsHinweis?: string | null;
  ziel: GeldZiel | null;
  darfVerwalten: boolean;
  onAktion?: VorstandAktionFn | null;
};

function prozent(q: number): string {
  return `${Math.round(q * 100)} %`;
}

/** Freie Plätze nach den Zusagen: derselbe Kader, nach dem die Kaufsperre fragt („Kader voll“ und „1 Platz frei“ standen nebeneinander). */
export function kaderPlatzText(freiePlaetze: number | null, kader: number | null, erwartet: number | undefined): string {
  if (freiePlaetze == null) return "";
  const zugesagt = kader != null && erwartet != null ? Math.max(0, erwartet - kader) : 0;
  const frei = Math.max(0, freiePlaetze - zugesagt);
  return ` · ${zugesagt > 0 ? `mit Zusagen ${erwartet}, ` : ""}${frei} ${frei === 1 ? "Platz" : "Plätze"} frei`;
}

export default function GeldFreigabeTafel({ geld, kasse, teamGehalt, kader, kaderMin, kaderWunsch, freiePlaetze, entwicklungsHinweis, ziel, darfVerwalten, onAktion }: Props) {
  const [bitte, setBitte] = useState(false);
  const [meldung, setMeldung] = useState<{ ton: "gut" | "acht"; text: string } | null>(null);
  const [entwurf, setEntwurf] = useState<number | null>(null);

  const d = geld?.daten ?? null;
  const pruefung = useMemo(() => (geld && ziel ? geld.pruefe({ fee: ziel.fee, salary: ziel.salary, playerId: ziel.playerId }) : null), [geld, ziel]);
  const plan = useMemo(() => (geld && ziel ? geld.plane({ fee: ziel.fee, salary: ziel.salary, playerId: ziel.playerId }) : null), [geld, ziel]);
  const ausgleich = useMemo(() => (geld ? geld.ausgleich() : null), [geld]);
  // Kader voll ist ein eigener Grund neben dem Geld: dann hilft auch kein Verschieben.
  const platzSperre = useMemo(() => (geld && ziel ? (geld.kaderSperre?.(ziel.playerId) ?? null) : null), [geld, ziel]);

  // Eine Meldung gilt nur für den Stand, in dem sie entstand.
  useEffect(() => {
    setMeldung(null);
  }, [d?.umschichtung.aktuell]);

  const kannSchreiben = Boolean(darfVerwalten && onAktion && d?.gedeckelt);
  const angleichPlan = plan?.moeglich && !platzSperre ? plan : !ziel || pruefung?.passt ? (ausgleich?.moeglich ? ausgleich : null) : null;
  const kasseAnzeige = kasse ?? d?.kasse ?? null;
  // BUDGET JE SPIELER (Chris 23.12.): gegen den Kader nach dem nächsten Wechsel, damit Zugesagte nicht noch einmal fehlen.
  const je = d ? budgetJeSpieler({ frei: d.transfer.frei, kader: d.kaderErwartet ?? kader ?? 0, wunsch: kaderWunsch }) : null;

  async function schreibe(betrag: number) {
    if (!onAktion) return;
    setBitte(true);
    try {
      const r = await onAktion({ aktion: "umschichten", betrag });
      setMeldung({ ton: r.ok ? "gut" : "acht", text: r.meldung || (r.ok ? "Budget verschoben." : "Das hat nicht geklappt.") });
    } finally {
      setBitte(false);
      setEntwurf(null);
    }
  }

  if (!d) {
    return (
      <div className="gf" data-testid="tm-geld">
        <div className="gross">
          <strong className={`t ${(kasseAnzeige ?? 0) <= 0 ? "minus" : ""}`} data-testid="tm-frei">{de(Math.max(0, kasseAnzeige ?? 0), 1)} C</strong>
          <small>Kontostand</small>
        </div>
        <div>
          <div className="gz"><span>Gehalt je Saison</span><b className="t">{betragC(teamGehalt)}<small>{betragC(jeSpieltag(teamGehalt), 2)} je Spieltag</small></b></div>
          <div className="gz"><span>Kader</span><b className="t">{kader ?? "—"}<small>Minimum {kaderMin}{kaderPlatzText(freiePlaetze, kader, undefined)}{entwicklungsHinweis ? ` · ${entwicklungsHinweis}` : ""}</small></b></div>
        </div>
      </div>
    );
  }

  const tGes = Math.max(d.transfer.gesamt, d.transfer.ausgegeben, 0.01);
  const gg = d.gehaltsgeld;
  const gGes = Math.max(gg.budget, d.gehalt.ausgegeben + d.gehalt.frei, 0.01);
  const um = d.umschichtung;
  const rmax = Math.max(0.5, Math.floor(um.bis * 2) / 2);
  const rmin = Math.min(-0.5, Math.ceil(um.von * 2) / 2);
  const kannRegeln = kannSchreiben && !bitte && um.bis - um.von > 0.01;
  const wert = entwurf ?? um.aktuell;
  const ver = um.verhaeltnis;
  // VORSTAND_REGLER (Chris 21.12.): 2 C Transfer = 1 C Gehalt je Saison; der Regler allein bucht nichts, erst „Budget angleichen“.
  const knopf = ver > 1;
  const verschiebText =
    Math.abs(um.aktuell) < 0.04
      ? "Aufteilung wie vom Vorstand vorgegeben"
      : knopf
        ? um.aktuell > 0
          ? `${de(Math.abs(um.aktuell) * ver, 1)} C Transfer in ${de(Math.abs(um.aktuell), 1)} C Gehalt je Saison getauscht`
          : `${de(Math.abs(um.aktuell), 1)} C Gehalt je Saison in ${de(Math.abs(um.aktuell) * ver, 1)} C Transfer getauscht`
        : `${de(Math.abs(um.aktuell), 1)} C ${um.aktuell > 0 ? "vom Transfer ins Gehalt" : "vom Gehalt in den Transfer"} verschoben`;
  const stufe = d.transferQuote >= 1 ? "ok" : d.transferQuote < 0.6 ? "rot" : "";

  return (
    <div className="gf" data-testid="tm-geld">
      <div className="gross">
        <strong className={`t ${d.transfer.frei <= 0 ? "minus" : ""}`} data-testid="tm-frei">{de(d.transfer.frei, 1)} C</strong>
        <small>{d.transferNurBau > 0 ? "frei für Ablösen" : "Transfertopf frei"}<br />Kasse <b className="t">{betragC(kasseAnzeige)}</b></small>
        {je ? (
          je.art === "offen" ? (
            <div className="je" data-testid="tm-budget-je-spieler" title={`${de(je.frei)} C freies Transferbudget geteilt durch ${je.fehlen} Spieler, die bis zur Wunschgröße ${je.wunsch} deines GM fehlen`}>
              <b className="t">{de(je.jeSpieler)} C</b>
              <small>je Spieler · noch {je.fehlen}</small>
            </div>
          ) : (
            <div className="je" data-testid="tm-budget-je-spieler" title={`Die Wunschgröße deines GM von ${je.wunsch} Spielern ist erreicht`}>
              <small>Wunschgröße<br />erreicht</small>
            </div>
          )
        ) : null}
      </div>

      <div className="topf" data-testid="tm-topf-transfer">
        <div className="gz"><span>Transfertopf (Ablöse)</span><b className="t">{de(d.transfer.frei, 1)}<small>von {de(d.transfer.gesamt, 1)} C</small></b></div>
        <div className="stapel" aria-hidden="true">
          <i className="aus" style={{ width: `${begrenze((d.transfer.ausgegeben / tGes) * 100, 0, 100)}%` }} />
          <i className="frei" style={{ width: `${begrenze((d.transfer.frei / tGes) * 100, 0, 100)}%` }} />
          {pruefung && ziel?.fee ? <span className="vsh" style={{ left: `${begrenze((d.transfer.ausgegeben / tGes) * 100, 0, 100)}%`, width: `${begrenze((Math.min(ziel.fee, d.transfer.frei) / tGes) * 100, 0, 100)}%` }} /> : null}
        </div>
        {d.transferNurBau > 0 ? <small className="hin" data-testid="tm-nur-bau">Dazu {de(d.transferNurBau, 1)} C nur für Arena und Gebäude.</small> : null}
      </div>

      <div className="topf" data-testid="tm-topf-gehalt">
        {gg.gedeckelt && gg.frei <= 0.004 && gg.ueber > 0 ? (
          <div className="gz"><span>Gehalt (je Saison)</span><b className="t minus" data-testid="tm-gehalt-ueber">{de(gg.ueber, 1)} darüber<small>Budget {de(gg.budget, 1)} C · {de(jeSpieltag(gg.ueber) ?? 0, 2)} je Spieltag</small></b></div>
        ) : (
          <div className="gz"><span>Gehalt frei (je Saison)</span><b className="t">{de(d.gehalt.frei, 1)}<small>{gg.nurKasse ? `aus der Kasse · Budget ${de(gg.nurKasse.regelBudget, 1)} C · laufend ${de(gg.nurKasse.laufend, 1)} C` : `Budget ${de(gg.budget, 1)} C · ${de(jeSpieltag(d.gehalt.frei) ?? 0, 2)} je Spieltag`}</small></b></div>
        )}
        <div className="stapel" aria-hidden="true">
          <i className="aus" style={{ width: `${begrenze((d.gehalt.ausgegeben / gGes) * 100, 0, 100)}%` }} />
          <i className="frei" style={{ width: `${begrenze((d.gehalt.frei / gGes) * 100, 0, 100)}%` }} />
          {pruefung && ziel?.salary ? <span className="vsh" style={{ left: `${begrenze((d.gehalt.ausgegeben / gGes) * 100, 0, 100)}%`, width: `${begrenze((Math.min(ziel.salary, d.gehalt.frei) / gGes) * 100, 0, 100)}%` }} /> : null}
        </div>
      </div>

      <div className={`vorst${stufe ? ` ${stufe}` : ""}`} data-testid="tm-freigabe" title={`${d.grund} ${d.gehaltGrund}`}>
        <b>{d.gedeckelt ? `Vorstand gibt ${prozent(d.transferQuote)} frei` : "Alles freigegeben"}</b>
        <small>
          {d.gedeckelt
            ? `Transfer ${prozent(d.transferQuote)}, Gehalt ${prozent(d.gehaltQuote)}. Das Geld bleibt auf dem Konto, die Sperre ist hart.`
            : "Saison 1: der Vorstand sperrt nichts, Ablöse und Gehalt zahlt die Kasse."}
        </small>
      </div>
      {d.festeVerkaeufe ? (
        <div className="vorst ok" data-testid="tm-geld-feste-verkaeufe">
          <small>Mit dem festen Verkauf von {d.festeVerkaeufe.namen.join(" und ")} gerechnet (+{de(d.festeVerkaeufe.erloes, 1)} C).</small>
        </div>
      ) : null}
      {gg.kurz || d.kaderpflicht ? (
        <div className={`vorst${gg.frei > 0.004 || !gg.kurz ? " ok" : " rot"}`} data-testid="tm-kaderpflicht" title={gg.erklaerung ?? undefined}>
          <small>{[gg.kurz, d.kaderpflicht].filter(Boolean).join(" ")}</small>
        </div>
      ) : null}

      {d.gedeckelt && (
        <div className="regl" data-testid="tm-umschichten">
          <div className="gz"><span title={verschiebText}>Transfer ↔ Gehalt</span><b className="t">{um.aktuell > 0 ? "+" : ""}{de(wert, 1)} C{knopf ? " Gehalt" : ""}</b></div>
          <input
            type="range"
            className="gf-regler"
            min={rmin}
            max={rmax}
            step={0.5}
            value={wert}
            disabled={!kannRegeln}
            aria-label="Budget zwischen Transfertopf und Gehaltstopf verschieben"
            data-testid="tm-regler"
            onChange={(e) => setEntwurf(Number(e.target.value))}
            onPointerUp={() => !knopf && entwurf != null && void schreibe(begrenze(entwurf, um.von, um.bis))}
            onKeyUp={() => !knopf && entwurf != null && void schreibe(begrenze(entwurf, um.von, um.bis))}
          />
          <div className="skl"><span>← mehr Transfer</span><span>mehr Gehalt →</span></div>
          {knopf ? (
            <button
              type="button"
              className={`knopf${entwurf != null && kannRegeln && Math.abs(begrenze(entwurf, um.von, um.bis) - um.aktuell) >= 0.005 ? " haupt" : " zu"}`}
              disabled={!(entwurf != null && kannRegeln && Math.abs(begrenze(entwurf, um.von, um.bis) - um.aktuell) >= 0.005)}
              onClick={() => entwurf != null && void schreibe(begrenze(entwurf, um.von, um.bis))}
              title={`${ver} C Transfer = 1 C Gehalt je Saison`}
              data-testid="tm-regler-angleichen"
            >
              Schieber bestätigen
            </button>
          ) : null}
          {Math.abs(um.aktuell) < 0.04 && darfVerwalten && um.bis - um.von > 0.01 ? null : (
            <small className="hin">{Math.abs(um.aktuell) < 0.04 ? "" : `${verschiebText}.`}{!darfVerwalten ? " Dieses Team ist nur zum Ansehen freigegeben." : um.bis - um.von <= 0.01 ? " Der Vorstand erlaubt gerade kein Verschieben." : ""}</small>
          )}
        </div>
      )}

      {ziel && pruefung && (
        <div className={`vorst ${platzSperre || !pruefung.passt ? "rot" : pruefung.hinweis ? "" : "ok"}`} data-testid="tm-geld-vorschau" title={platzSperre ?? pruefung.text}>
          <b>{ziel.herkunft === "merkliste" ? `Wunsch ${ziel.name}` : ziel.name}: {platzSperre ? "kein Platz" : !pruefung.passt ? "passt nicht" : pruefung.hinweis ? "erlaubt, über Budget" : "passt"}</b>
          <small className={platzSperre ? undefined : "vorst-kurz"}>{platzSperre ?? pruefung.text}</small>
          {!platzSperre && pruefung.passt && (ziel.handgeld ?? 0) > 0 ? <small data-testid="tm-geld-handgeld">Dazu kommt rund {de(ziel.handgeld!, 1)} C Handgeld, noch nicht abgezogen.</small> : null}
        </div>
      )}

      {d.gedeckelt && (
        <div className="angl">
          <button
            type="button"
            className={`knopf${angleichPlan && kannSchreiben && !bitte && !platzSperre ? " haupt" : " zu"}`}
            disabled={!(angleichPlan && kannSchreiben && !bitte && !platzSperre)}
            onClick={() => angleichPlan && void schreibe(angleichPlan.betrag)}
            title="Verschiebt Geld zwischen Transfer- und Gehaltstopf, damit der gewählte Kauf passt (ohne Ziel: nimmt die Verschiebung zurück)"
            data-testid="tm-budget-angleichen"
          >
            Budget angleichen
          </button>
          <small className="hin">
            {platzSperre
              ? "Geld verschieben hilft nicht: zuerst muss ein Platz im Kader frei werden."
              : angleichPlan
              ? angleichPlan.text
              : plan && !plan.moeglich
                ? plan.text
                : ziel && pruefung?.passt
                  ? "Der gewählte Kauf passt schon, es gibt nichts anzugleichen."
                  : "Wähle einen Spieler, dann schiebt „Budget angleichen“ das Geld passend."}
          </small>
        </div>
      )}
      {meldung && <div className={`hin ${meldung.ton === "gut" ? "g" : "a"}`} role="status" data-testid="tm-geld-meldung">{meldung.text}</div>}

      <div>
        <div className="gz" title="Was alle heutigen Verträge zusammen je Saison kosten; damit rechnet das Gehaltsbudget. „Gehälter“ oben ist schon gebucht plus Rest der Saison."><span>Jahresgehalt laut Verträgen</span><b className="t">{betragC(teamGehalt)}<small>{betragC(jeSpieltag(teamGehalt), 2)} je Spieltag</small></b></div>
        <div className="gz"><span>Kader</span><b className="t">{kader ?? "—"}<small>Minimum {kaderMin}{kaderPlatzText(freiePlaetze, kader, d?.kaderErwartet)}{entwicklungsHinweis ? ` · ${entwicklungsHinweis}` : ""}</small></b></div>
      </div>
    </div>
  );
}
