"use client";

import { useMemo, type CSSProperties } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { HoverKarte } from "@/components/foundation/broadcast/HoverKarte";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { ZAHLUNGSPLAN_TEXT } from "@/lib/foundation/contract-shape-label";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { baueGehaltsVorschau, teamGehaelterJeSaison, wechselStart } from "@/lib/market/gehaltsvorschau";
import { baueKaderBlick } from "@/lib/market/verhandlung-ueberblick";
import { geld, zahl } from "./bausteine";
import type { SpielerprofilModell } from "./use-spielerprofil-modell";
import type { VertragsKontext } from "./verhandlung-entwurf";

const FENSTER_TEXT = { jetzt: "kommt sofort", mitte: "kommt zur Saisonmitte", wechsel: "kommt zum Saisonwechsel" } as const;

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
  const team = useMemo(() => (gameState ? teamGehaelterJeSaison(gameState, meinTeamId) : null), [gameState, meinTeamId]);
  const start = useMemo(() => (gameState ? wechselStart(gameState) : null), [gameState]);
  const entwurf = kontext.entwurf;
  const vorschau = team && start ? baueGehaltsVorschau({ team, neu: entwurf, startSaison: start.saison, gehaltFrei: kontext.gehaltFrei }) : null;
  const hoechstes = vorschau ? Math.max(1, vorschau.rahmenHeute ?? 0, ...vorschau.zeilen.map((zeile) => zeile.gesamt)) : 1;
  // Dieselbe Frage, die der Vorstand beim Buchen stellt: passt das Jahresgehalt in das, was er heute noch freigibt?
  const urteil = entwurf && kontext.gehaltFrei != null ? (kontext.unterPflichtkader ? "pflicht" : entwurf.gehalt <= kontext.gehaltFrei + 1e-9 ? "passt" : "nein") : null;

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
        {start ? <span className="vf-marke">{FENSTER_TEXT[start.fenster]}</span> : null}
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
            {urteil === "passt" ? <b className="vf-urteil ist-gut" data-testid="verhandlung-kosten-urteil">Passt ins Gehaltsbudget</b> : null}
            {urteil === "nein" ? (
              <b className="vf-urteil ist-schlecht" data-testid="verhandlung-kosten-urteil">
                Passt nicht: der Vorstand gibt nur noch {geld(kontext.gehaltFrei, 1)} frei
              </b>
            ) : null}
            {urteil === "pflicht" ? <b className="vf-urteil ist-gut" data-testid="verhandlung-kosten-urteil">Pflichtplatz: der Vorstand sperrt nicht</b> : null}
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
          {vorschau?.rahmenHeute != null ? <div className="vf-gehalt-fuss">Gestrichelt: heutiger Gehaltsrahmen {geld(vorschau.rahmenHeute, 1)}</div> : null}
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
              <small>Kaderränge, wenn er kommt</small>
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
