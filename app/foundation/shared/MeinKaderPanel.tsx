"use client";

/**
 * GEMEINSAMES RECHTES PANEL für Draft und Transfermarkt (UX-Umbau 19.11., PR B, Mockup `ux-draft-markt-19-11.html`):
 *  - `WirkungAufKader`: die drei größten Rangsprünge, „hebt N von 20 Disziplinen“
 *  - `MeinKaderListe`: „Mein Kader“ (ganzer Kader) nach Eignung in der gewählten Disziplin, der Ausgewählte golden einsortiert („NEU“), Trennlinie nach
 *    Platz 6, Kaderzähler als Streifen. Klick auf einen Spieler öffnet sofort das Profil.
 *  - `KasseBlock`: „frei jetzt“ / „frei nach Pick bzw. Kauf“ als Zahl mit Balken.
 * Alles Anzeige; die Daten rechnen `mein-kader-daten.ts` und `lib/market/transfermarkt-kaderstaerke.ts`.
 */
import { Fragment } from "react";

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";

import { hebtInDisziplinen, type RangWirkung } from "@/lib/market/transfermarkt-kaderstaerke";
import { de, rangText } from "@/app/foundation/transfermarkt-modern/tm-format";
import { baueKaderListe, baueZaehler, groessteSpruenge, type EigenerSpieler, type KandidatEintrag, type KasseAnsicht } from "./mein-kader-daten";
import "./mein-kader-panel.css";
import { PassendText } from "@/components/foundation/PassendText";

const C = (x: number) => `${x < 0 ? "−" : ""}${de(Math.abs(x), 1)} C`;

export function WirkungAufKader({ wirkungen, namen }: { wirkungen: readonly RangWirkung[]; namen: Record<string, string> }) {
  const spruenge = groessteSpruenge(wirkungen);
  return (
    <>
      <h4 data-testid="kader-wirkung-kopf">Wirkung auf deinen Kader <span>hebt {hebtInDisziplinen(wirkungen)} von 20 Disziplinen</span></h4>
      <div className="wirk wirk-neu" data-testid="kader-wirkung">
        {spruenge.length > 0 ? (
          spruenge.map((w) => (
            <div key={w.disziplinId}>
              <b>{namen[w.disziplinId] ?? w.disziplinId}</b>
              <span className="t">Rang {w.vorher}. → <i className="auf">{rangText(w.nachherBest, w.nachherSchlecht)}</i></span>
            </div>
          ))
        ) : (
          <div style={{ gridColumn: "1 / 4" }}>Kein Rang ändert sich (auch im besten Fall nicht).</div>
        )}
      </div>
    </>
  );
}

export function MeinKaderListe({
  disziplinName,
  eigene,
  kandidat,
  kader,
  pflicht,
  wunsch,
  max,
  entwicklungsPlaetze = 0,
  platzFehlt = false,
  onProfil,
  muede,
}: {
  disziplinName: string;
  eigene: readonly EigenerSpieler[];
  kandidat: KandidatEintrag | null;
  kader: number;
  pflicht: number;
  wunsch: number | null;
  max: number;
  /** Nachwuchsplaetze (bis 23) zusaetzlich zu `max`; die Anzeige nennt dann die Summe, im Hover die Aufteilung. */
  entwicklungsPlaetze?: number;
  /** Kader voll für den Gewählten: die Zeile zählt dann nicht „16 → 17“, sondern sagt „voll“. */
  platzFehlt?: boolean;
  onProfil: (playerId: string) => void;
  /** Transfermarkt (Skizze 02.01.): kompakte Liste mit Müdigkeit statt Eignungsbalken, höchstens `zeilen` Zeilen (der Ausgewählte immer dabei), ohne Zähler. */
  muede?: { werte: ReadonlyMap<string, number>; kandidatSpitze: number | null; zeilen: number };
}) {
  const { zeilen, trennNach } = baueKaderListe({ eigene, kandidat });
  const eigenerKandidat = kandidat != null && eigene.some((s) => s.playerId === kandidat.playerId);
  const zaehler = baueZaehler({ kader, kandidatDazu: kandidat != null && !eigenerKandidat, pflicht, wunsch, max });
  const maxGesamt = max + entwicklungsPlaetze;
  const maxHinweis = entwicklungsPlaetze > 0 ? `${max} plus ${entwicklungsPlaetze} bis 23 Jahre. Im Draft selbst sind höchstens ${max} Picks möglich.` : undefined;
  if (muede) {
    const oben = zeilen.slice(0, muede.zeilen);
    const neu = zeilen.find((z) => z.neu);
    const liste = neu && !oben.includes(neu) ? [...oben.slice(0, muede.zeilen - 1), neu] : oben;
    return (
      <div className="mk-muede">
        <div className="mks-titel"><h3 data-testid="mein-kader-kopf">Dein Kader in {disziplinName}</h3><span title="Erschöpfung heute (Konto plus Trainingsschicht); beim Neuen die höchste erwartete bis Saisonende">müde</span></div>
        <div className="mkl" data-testid="mein-kader-liste">
          {liste.length === 0 ? <div className="mkr leer">noch kein Spieler im Kader</div> : null}
          {liste.map((z) => {
            const m = z.neu ? muede.kandidatSpitze : (muede.werte.get(z.playerId) ?? null);
            const hoch = m != null && m >= 50;
            return (
              <div key={z.playerId} className={`mkr kompakt${z.neu ? " neu" : ""}`} onClick={() => onProfil(z.playerId)} title="Profil öffnen" data-testid={z.neu ? "mein-kader-neu" : "mein-kader-spieler"} data-player-id={z.playerId}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {z.portraitUrl ? <img src={z.portraitUrl} alt="" loading="lazy" /> : <span className="bildleer" />}
                <PassendText className="n" title={z.name}>{z.name}{z.verletzt ? <small className="rausmark" title={z.verletzungText ?? undefined}>verletzt</small> : null}</PassendText>
                <span className="w t" title={`Eignung ${disziplinName}`}>{z.text}</span>
                <span className="mkbal">{!z.neu && m != null ? <i className={hoch ? "hoch" : "z"} style={{ width: `${Math.max(0, Math.min(100, m))}%` }} /> : null}</span>
                <span className={`m t${hoch ? " hoch" : ""}`}>{m != null ? (z.neu ? `bis ${Math.round(m)}` : Math.round(m)) : "—"}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
  return (
    <>
      {/* Der ganze Kader steht hier, nicht nur Spieler „in“ der Disziplin; sie ordnet und bewertet nur (Runde 5, R5-5). */}
      <h4 data-testid="mein-kader-kopf">Mein Kader <span>Eignung {disziplinName} · Klick öffnet das Profil</span></h4>
      <div className="mkl" data-testid="mein-kader-liste">
        {zeilen.length === 0 ? <div className="mkr leer">noch kein Spieler im Kader</div> : null}
        {zeilen.map((z, i) => (
          <Fragment key={z.playerId}>
            {trennNach != null && i === trennNach ? <div className="mktrenn" data-testid="mein-kader-trenner">ab hier zählt die Eignung nicht mehr zur Kaderstärke</div> : null}
            <div
              className={`mkr${z.neu ? " neu" : ""}${z.zaehltNicht ? " raus" : ""}`}
              onClick={() => onProfil(z.playerId)}
              title="Profil öffnen"
              data-testid={z.neu ? "mein-kader-neu" : "mein-kader-spieler"}
              data-player-id={z.playerId}
            >
              <span className="p t">{z.platz != null ? `${z.platz}.` : ""}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {z.portraitUrl ? <img src={z.portraitUrl} alt="" loading="lazy" /> : <span className="bildleer" />}
              <PassendText className="n" title={z.name}>
                {z.name}
                <small>
                  {/* Klassen immer in Klassenfarbe (Chris 07.12.: wegen der Formkarten relevant) */}
                  {z.neu ? <>NEU · <KlassenFarbTag className={z.className} mitAchse={false} /></> : z.raus ? <><KlassenFarbTag className={z.className} mitAchse={false} /> · <i className="rausmark">raus aus Top 6</i></> : z.verletzt ? <><KlassenFarbTag className={z.className} mitAchse={false} /> · <i className="rausmark" title={z.verletzungText ?? undefined}>verletzt</i></> : <KlassenFarbTag className={z.className} mitAchse={false} />}
                  {z.vertragText ? <span className="vtg" data-testid="mein-kader-vertrag"> · {z.vertragText}</span> : null}
                </small>
              </PassendText>
              <span className="mkbal"><i className={z.neu ? "" : "z"} style={{ width: `${Math.max(0, Math.min(100, z.wert))}%` }} /></span>
              <span className="w t">{z.text}</span>
            </div>
          </Fragment>
        ))}
        {zaehler.hinweis ? (
          <div className={`mkr leer${zaehler.hinweis.art === "wunsch" ? " opt" : ""}`} data-testid="mein-kader-luecke">
            {zaehler.hinweis.art === "pflicht" ? `noch ${zaehler.hinweis.n} Pflichtplätze offen` : `noch ${zaehler.hinweis.n} bis zur Wunschgröße deines GM`}
          </div>
        ) : null}
      </div>
      <div className="mkzaehl" title={`Pflicht ${pflicht}${wunsch != null ? ` · Wunschgröße ${wunsch}` : ""} · höchstens ${max}`} data-testid="mein-kader-zaehler">
        {zaehler.segmente.map((s, i) => <i key={i} className={s} />)}
      </div>
      <div className="gz2">
        <span>Kader</span>
        <b className="t">
          {kader}{platzFehlt ? " · voll" : kandidat != null && !eigenerKandidat ? ` → ${zaehler.nachher}` : ""}{" "}
          <span className="stumm" title={maxHinweis} data-testid="mein-kader-max">· Pflicht {pflicht}{wunsch != null ? ` · Wunsch ${wunsch}` : ""} · max. {maxGesamt}</span>
        </b>
      </div>
      {entwicklungsPlaetze > 0 ? (
        <div className="gz2" title={maxHinweis} data-testid="mein-kader-plaetze">
          <span>Plätze</span>
          <b className="t">
            <span className="stumm">{Math.min(kader, max)} von {max} Stamm · {Math.min(entwicklungsPlaetze, Math.max(0, kader - max))} von {entwicklungsPlaetze} Entwicklung (bis 23)</span>
          </b>
        </div>
      ) : null}
    </>
  );
}

export function KasseBlock({ kasse, hinweis, nachLabel, titelHinweis, ruecklage = 0 }: { ruecklage?: number; kasse: KasseAnsicht; hinweis: string; nachLabel: "Pick" | "Kauf"; titelHinweis?: string }) {
  return (
    <div className="kasse-block" data-testid="kasse-block">
      <h4 title={titelHinweis}>Kasse <span>{hinweis}</span></h4>
      <div className="stapel kasse-stapel" data-testid="kasse-balken">
        {kasse.segmente.map((s, i) => <i key={i} className={s.art} style={{ width: `${Math.max(0, Math.min(100, s.wert * 100))}%` }} />)}
      </div>
      <div className="gz2"><span>frei jetzt</span><b className="t">{C(kasse.freiJetzt)}</b></div>
      {ruecklage > 0 ? (
        <div className="gz2" data-testid="kasse-ruecklage" title="Diese Summe will der Vorstand auf dem Konto behalten. Bis zum Pflichtkader sperrt er trotzdem keinen Kauf.">
          <span>Rücklage des Vorstands</span>
          <b className={`t ${kasse.freiJetzt < ruecklage - 0.005 ? "minus" : ""}`}>{C(ruecklage)}{kasse.freiJetzt < ruecklage - 0.005 ? <span className="stumm"> · angegriffen, es fehlen {C(ruecklage - kasse.freiJetzt)}</span> : null}</b>
        </div>
      ) : null}
      {kasse.nach ? (
        <div className="gz2" data-testid="kasse-nach">
          <span>frei nach {nachLabel}</span>
          {kasse.nach.art === "reicht-nicht" ? (
            <b className="t minus">reicht nicht · es fehlen {C(kasse.nach.fehlt)}</b>
          ) : (
            <b className="t plus">{C(kasse.nach.frei)}{kasse.nach.gebunden > 0 ? ` · davon ${C(kasse.nach.gebunden)} gebunden` : ""}</b>
          )}
        </div>
      ) : null}
    </div>
  );
}
