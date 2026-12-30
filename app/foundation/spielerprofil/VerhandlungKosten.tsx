"use client";

import { useMemo, type CSSProperties } from "react";
import { zugesagteZugaenge } from "@/lib/market/kauf-zusage";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { pronomen } from "@/lib/text/pronomen";
import { ZAHLUNGSPLAN_TEXT } from "@/lib/foundation/contract-shape-label";
import { buildFinancesViewModel } from "@/lib/foundation/finances/use-finances-view-model";
import { buildFinanzSeiteModell } from "@/lib/finance/finanzseite-modell";
import { jahresplan } from "@/lib/contracts/vertragswert";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { baueBudgetZeilen, baueGehaltsVorschau, gehaltsAnteilDieseSaison, teamGehaelterJeSaison, wechselStart, type BudgetZeile } from "@/lib/market/gehaltsvorschau";
import { baueKaderBlick } from "@/lib/market/verhandlung-ueberblick";
import { areSeasonApronLinesFrozen, getTeamApronSalaryBase, resolveSeasonApronLinesForTeam } from "@/lib/season/apron-service";
import { geld, zahl } from "./bausteine";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import type { VertragsKontext } from "./verhandlung-entwurf";
import { marktRundeVon } from "@/lib/season/markt-runden-stand";

const FENSTER_TEXT = { jetzt: "kommt sofort", mitte: "kommt zur Saisonmitte", wechsel: "kommt zum Saisonwechsel" } as const;

const BUDGET_TEXT: Record<BudgetZeile["id"], { wort: string; hilfe: string }> = {
  kasse: { wort: "Freie Kasse", hilfe: "Dein Geld heute, ohne das, was für andere Gebote reserviert ist. Nachher fehlen Ablöse und Handgeld dieser Saison." },
  transfer: { wort: "Transferbudget", hilfe: "So viel gibt der Vorstand in dieser Saison noch für Ablösen frei." },
  gehalt: { wort: "Gehaltsbudget", hilfe: "So viel Gehalt gibt der Vorstand noch frei. Gezählt wird sein Gehalt im ersten Vertragsjahr, bei „Vorne mehr“ also mehr als im Schnitt." },
  bonus: { wort: "Bonus, wenn er spielt", hilfe: "So viel zahlst du dem abgebenden Klub höchstens zusätzlich, je nachdem wie oft er spielt. Spielt er nicht, kostet es nichts." },
  saisonende: { wort: "Kasse am Saisonende", hilfe: "Die Prognose der Finanzseite. Nachher abzüglich Ablöse, Handgeld, dem Gehalt, das in dieser Saison noch fällig wird, und dem vollen Bonus (Höchstfall)." },
};

/**
 * UNTEN IM VERHANDLUNGSFENSTER (Chris 22.12.): „wie wirkt sich eine Verpflichtung auf mein Team aus“. Links die Gehälter je Saison als Balken
 * (Bestand, obendrauf farbig der neue Spieler nach dem gewählten Zahlungsplan), rechts Kaderstärke und Kaderränge. Gerechnet wird in
 * `lib/market/gehaltsvorschau.ts`; die Komponente zeigt nur.
 */
export function VerhandlungKosten({ data, modell, meinTeamId, kontext }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; meinTeamId: string; kontext: VertragsKontext }) {
  const gameState = modell.gameState;
  const nebel = modell.nebel;
  const meinTeam = gameState?.teams.find((team) => team.teamId === meinTeamId) ?? null;
  const meinLogo = getTeamLogoBrowserUrl(meinTeamId, meinTeam?.logoPath ?? null);
  const team = useMemo(() => (gameState ? teamGehaelterJeSaison(gameState, meinTeamId, data.playerId) : null), [gameState, meinTeamId, data.playerId]);
  const start = useMemo(() => (gameState ? wechselStart(gameState) : null), [gameState]);
  const entwurf = kontext.entwurf;
  const vorschau = team && start ? baueGehaltsVorschau({ team, neu: entwurf, startSaison: start.saison, gehaltFrei: kontext.gehaltFrei }) : null;
  // APRON (Chris 22.12.): die beiden Linien der eigenen Liga nach heutigem Stand, dazu die Summe, die der Apron wirklich zählt.
  const apron = useMemo(
    () =>
      gameState
        ? {
            linien: resolveSeasonApronLinesForTeam(gameState, meinTeamId),
            basis: getTeamApronSalaryBase(gameState, meinTeamId) + zugesagteZugaenge(gameState, meinTeamId, data.playerId).reduce((summe, z) => summe + (z.jahresGehaelter[0] ?? 0), 0),
            fest: areSeasonApronLinesFrozen(gameState),
          }
        : null,
    [gameState, meinTeamId, data.playerId],
  );
  const apronLinien = apron ? ([["ist-apron1", "1st Apron", apron.linien.line1], ["ist-apron2", "2nd Apron", apron.linien.line2]] as const) : [];
  const apronNachher = apron && entwurf ? apron.basis + entwurf.gehalt : null;
  const apronText = apron
    ? `Luxusabgabe der Liga: Wer über der Linie liegt, gibt am Saisonende an die Teams darunter ab. Gezählt wird das verhandelte Gehalt je Saison (Schnitt), nicht die Rate des Zahlungsplans. Stand heute${apron.fest ? "" : ", die Linien können sich noch verschieben"}.`
    : "";
  const hoechstes = vorschau ? Math.max(1, vorschau.rahmenHeute ?? 0, apron?.linien.line2 ?? 0, ...vorschau.zeilen.map((zeile) => zeile.gesamt)) : 1;
  // Die Prognose ist dieselbe wie auf der Finanzseite; hier wird nur das neue Geschäft abgezogen.
  const prognose = useMemo(
    () => (gameState ? (buildFinanzSeiteModell(gameState, meinTeamId, buildFinancesViewModel(gameState, meinTeamId))?.prognoseEnde ?? null) : null),
    [gameState, meinTeamId],
  );
  const gehaltErsteSaison = entwurf ? (jahresplan(entwurf.gehalt, entwurf.laufzeit, entwurf.form)[0] ?? entwurf.gehalt) : null;
  const budget =
    gameState && kontext.geld && start
      ? baueBudgetZeilen({
          kasse: kontext.geld.kasse,
          summe: kontext.geld.summe,
          transferFrei: kontext.geld.transferFrei,
          gehaltFrei: kontext.gehaltFrei,
          gehalt: gehaltErsteSaison,
          prognoseEnde: prognose,
          gehaltDieseSaison: (gehaltErsteSaison ?? 0) * gehaltsAnteilDieseSaison(gameState, start.fenster),
          bonusMax: kontext.bonusMax ?? 0,
        })
      : [];

  const kader = useMemo(
    () =>
      gameState
        ? baueKaderBlick(
            gameState,
            meinTeamId,
            data.playerId,
            data.disciplineValues.map((zeile) => ({ id: zeile.id, label: zeile.label, wert: zeile.value })),
            modell.nebelBreite,
          )
        : null,
    [gameState, meinTeamId, data.playerId, data.disciplineValues, modell.nebelBreite],
  );
  const beste = useMemo(
    () => [...data.disciplineValues].filter((zeile) => zeile.value != null).sort((a, b) => (b.value ?? 0) - (a.value ?? 0)).slice(0, 4),
    [data.disciplineValues],
  );

  return (
    <section className="vf-pan vf-unten" data-testid="verhandlung-kosten">
      <div className="vf-pk">
        <h2>Das kostet dein Team</h2>
        {meinLogo ? <OptimizedMediaImage className="vf-wp" src={meinLogo} alt="" /> : null}
        <span className="vf-sp" />
        {entwurf ? (
          <span className="vf-marke vf-gold" data-testid="verhandlung-kosten-vertrag">
            {geld(entwurf.gehalt, 1)} je Saison · {entwurf.laufzeit} {entwurf.laufzeit === 1 ? "Jahr" : "Jahre"} · {ZAHLUNGSPLAN_TEXT[entwurf.form].wort}
          </span>
        ) : null}
        {start ? <span className="vf-marke">{gameState && marktRundeVon(gameState) != null && start.fenster === "jetzt" ? "kommt am Ende dieser Runde" : FENSTER_TEXT[start.fenster]}</span> : null}
      </div>
      <div className="vf-kosten-raster">
        <div className="vf-gehalt">
          <div className="vf-gehalt-kopf">
            <span className="vf-legende">
              <i className="ist-bestand" /> heutige Verträge
            </span>
            <span className="vf-legende">
              <i className="ist-neu" /> {data.name}
            </span>
            <span className="vf-sp" />
            {!entwurf ? <span className="vf-leise">Sein Gehalt steht noch nicht fest.</span> : null}
          </div>
          {vorschau ? (
            <div className="vf-saisons" style={{ "--n": vorschau.zeilen.length } as CSSProperties}>
              {vorschau.zeilen.map((zeile) => (
                <HoverKarte<HTMLDivElement>
                  key={zeile.saison}
                  ausrichtung="mitte"
                  inhalt={
                    <>
                      <div className="bc-hk__kopf">
                        <b>Saison {zeile.saison}</b>
                      </div>
                      <div>Heutige Verträge: {geld(zeile.bestand, 1)}</div>
                      {zeile.neu > 0 ? <div>{data.name}: {geld(zeile.neu, 1)}</div> : null}
                      <div>Zusammen: {geld(zeile.gesamt, 1)}</div>
                      {vorschau.rahmenHeute != null ? <div>Heutiger Rahmen: {geld(vorschau.rahmenHeute, 1)}. Spätere Saisons legt der Vorstand neu fest.</div> : null}
                    </>
                  }
                >
                  {(p) => (
                    <div {...p} className="vf-saison" data-testid={`verhandlung-kosten-saison-${zeile.saison}`}>
                      <b className="vf-t">
                        {zahl(zeile.gesamt, 1)}
                        {zeile.neu > 0 ? <small>+{zahl(zeile.neu, 1)}</small> : null}
                      </b>
                      <div className="vf-saeule">
                        {vorschau.rahmenHeute != null ? <u style={{ bottom: `${(vorschau.rahmenHeute / hoechstes) * 100}%` }} /> : null}
                        {apronLinien.map(([klasse, name, wert]) => (
                          <u key={klasse} className={klasse} data-testid={`verhandlung-kosten-${klasse.slice(4)}`} style={{ bottom: `${(wert / hoechstes) * 100}%` }} title={`${name}: ${geld(wert, 1)}`} />
                        ))}
                        {zeile.neu > 0 ? <i className="ist-neu" style={{ height: `${(zeile.neu / hoechstes) * 100}%` }} /> : null}
                        <i className="ist-bestand" style={{ height: `${(zeile.bestand / hoechstes) * 100}%` }} />
                      </div>
                      <em>S{zeile.saison}</em>
                      {zeile.drueber != null ? (
                        <span className={zeile.drueber > 0 ? "ist-schlecht" : "ist-gut"}>{zeile.drueber > 0 ? `+${zahl(zeile.drueber, 1)} drüber` : "im Rahmen"}</span>
                      ) : null}
                    </div>
                  )}
                </HoverKarte>
              ))}
            </div>
          ) : (
            <div className="vf-leer">Keine Vertragsdaten.</div>
          )}
          {vorschau ? (
            <div className="vf-gehalt-fuss" data-testid="verhandlung-kosten-linien">
              {vorschau.rahmenHeute != null ? (
                <span className="vf-strich" title="Heutige Verträge plus das Gehalt, das der Vorstand noch freigibt.">
                  <i /> Gehaltsrahmen {geld(vorschau.rahmenHeute, 1)}
                </span>
              ) : null}
              {apronLinien.map(([klasse, name, wert]) => (
                <span key={klasse} className={`vf-strich ${klasse}`} title={apronText}>
                  <i /> {name} {geld(wert, 1)}
                </span>
              ))}
              {apron ? (
                <span className="vf-apron-summe" title={apronText} data-testid="verhandlung-kosten-apron-summe">
                  Für den Apron zählt: {zahl(apron.basis, 1)}
                  {apronNachher != null ? (
                    <>
                      {" → "}
                      <b className={apronNachher > apron.linien.line2 ? "ist-apron2" : apronNachher > apron.linien.line1 ? "ist-apron1" : ""}>{zahl(apronNachher, 1)}</b>
                    </>
                  ) : null}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="vf-budget" data-testid="verhandlung-budgets">
          <div className="vf-budget-kopf">
            <span>Budgets</span>
            {budget.length > 0 ? (
              <>
                <span>vorher</span>
                <span>nachher</span>
              </>
            ) : null}
          </div>
          {budget.map((zeile) => (
            <HoverKarte<HTMLDivElement>
              key={zeile.id}
              ausrichtung="mitte"
              inhalt={
                <>
                  <div className="bc-hk__kopf">
                    <b>{BUDGET_TEXT[zeile.id].wort}</b>
                  </div>
                  <div>{BUDGET_TEXT[zeile.id].hilfe}</div>
                  {zeile.id === "gehalt" && kontext.unterPflichtkader ? <div>Unter dem Pflichtkader sperrt der Vorstand nicht.</div> : null}
                </>
              }
            >
              {(p) => (
                <div {...p} className="vf-budget-zeile" data-testid={`verhandlung-budget-${zeile.id}`}>
                  <span>{BUDGET_TEXT[zeile.id].wort}</span>
                  <b>{zeile.vorher != null ? geld(zeile.vorher, 1) : "–"}</b>
                  <b className={zeile.nachher < -1e-9 ? "ist-schlecht" : "ist-neu"}>{zeile.id === "bonus" ? "bis " : ""}{geld(zeile.nachher, 1)}</b>
                </div>
              )}
            </HoverKarte>
          ))}
          {kontext.unterPflichtkader && budget.some((zeile) => (zeile.id === "gehalt" || zeile.id === "transfer") && zeile.nachher < -1e-9) ? (
            <div className="vf-leise" data-testid="verhandlung-budget-pflicht">
              Du bist unter dem Pflichtkader: der Vorstand sperrt diese Verpflichtung nicht.
            </div>
          ) : null}
          {budget.length === 0 ? <div className="vf-leise">Die Budgets stehen, sobald sein Preis feststeht.</div> : null}
        </div>

        {kader ? (
          <div className="vf-fit" data-testid="verhandlung-bei-uns">
            <div className={`vf-lk vf-fitk${kader.fit === "passt gut" ? " vf-sf-gruen" : kader.fit === "passt" ? " vf-sf-gelb" : ""}`} title={`Wie gut er in unseren Kader passt: in ${kader.inBesten6} von ${kader.disziplinenGesamt} Disziplinen käme er sicher unter unsere besten sechs.`}>
              <small>Team-Fit</small>
              <b className="vf-w">{kader.fit ?? "—"}</b>
              <em>
                {kader.inBesten6} von {kader.disziplinenGesamt} Disziplinen unter den besten 6
              </em>
            </div>
            <div className="vf-lk" title={nebel ? "Mittel unserer besten sechs je Disziplin. Bei einem Fremden rechnet die Anzeige nur mit der Untergrenze seiner Werte." : "Mittel unserer besten sechs je Disziplin, mit und ohne ihn."}>
              <small>Kaderstärke beste 6</small>
              <b className="vf-t">
                {kader.staerkeVorher != null ? zahl(kader.staerkeVorher, 1) : "—"} <span>→</span>{" "}
                {nebel ? (kader.gewinn != null && kader.gewinn > 0.05 ? "steigt" : "bleibt") : kader.staerkeNachher != null ? zahl(kader.staerkeNachher, 1) : "—"}
              </b>
              <em>Kader danach: {kader.kaderGroesse + 1} Spieler</em>
            </div>
            <div className="vf-lk vf-rg" title="Wo er in unserem Kader stehen würde. Rang 1 ist der beste. Bei einem Fremden steht eine Spanne.">
              <small>Kaderränge, wenn {pronomen(data.gender).er} kommt</small>
              <div className="vf-rgs">
                {kader.disziplinen
                  .filter((zeile) => beste.some((e) => e.id === zeile.id) && zeile.rangVon != null)
                  .map((zeile) => (
                    <span key={zeile.id} className={`vf-sf-${(zeile.rangBis ?? 99) <= 1 ? "blau" : (zeile.rangBis ?? 99) <= 3 ? "gruen" : (zeile.rangBis ?? 99) <= 6 ? "gelb" : "orange"}`}>
                      <b className="vf-t">{zeile.rangVon === zeile.rangBis ? `${zeile.rangVon}.` : `${zeile.rangVon}.–${zeile.rangBis}.`}</b>
                      {zeile.label}
                    </span>
                  ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
