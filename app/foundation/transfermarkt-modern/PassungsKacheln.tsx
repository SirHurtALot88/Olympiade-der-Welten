"use client";

import { useMemo } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { VerhandlungsInfo } from "@/lib/contracts/verhandlungs-info";
import { baueVerkaufsPassung, type PassungsZeile } from "@/lib/market/verkaufs-passung";

import { pronomen } from "@/lib/text/pronomen";
import { de } from "./tm-format";

/**
 * „IM TEAM“ der Verkaufs-Einschätzung (Chris 18.12.: „wie hat der Spieler performt, wie hat er sich in mein Team eingefügt, hat er Sachen,
 * wo der unverzichtbar ist“). Kompakte Kacheln, Erklärungen NUR als Hover (UI-Regel 16.12.). Reine Anzeige: Zahlen kommen aus
 * `baueVerkaufsPassung` (Eignung, Kaderränge, Beziehungen, Kapitänsbinde) und aus der Leistungs-Info (`baueVerhandlungsInfo`); hier wird
 * nur angeordnet. Der Saisonverlauf zeigt PP je Einsatz über alle bekannten Saisons (älteste links).
 */
type Namen = Record<string, string>;

function trend(saisons: VerhandlungsInfo["saisons"]): { wort: string; delta: number | null; ton: "auf" | "ab" | "gleich" } {
  const aktuell = saisons.find((s) => s.aktuell && s.ppSchnitt != null && s.einsaetze > 0);
  const frueher = saisons.filter((s) => !s.aktuell && s.ppSchnitt != null && s.einsaetze > 0);
  if (!aktuell || !frueher.length) return { wort: "zu wenig Verlauf", delta: null, ton: "gleich" };
  const vorher = frueher.reduce((s, z) => s + (z.ppSchnitt ?? 0), 0) / frueher.length;
  const delta = (aktuell.ppSchnitt ?? 0) - vorher;
  const rel = vorher > 0 ? delta / vorher : 0;
  if (rel >= 0.1) return { wort: "steigend", delta, ton: "auf" };
  if (rel <= -0.1) return { wort: "fallend", delta, ton: "ab" };
  return { wort: "stabil", delta, ton: "gleich" };
}

/** Rang nur, wenn er sich ändert; sonst die Lücke zum Ersatz (der Siebte im Team). */
function rangOderLuecke(z: PassungsZeile): string {
  return z.rangNachher > z.rangVorher ? `Rang ${z.rangVorher}.→${z.rangNachher}.` : `Ersatz −${de(z.luecke, 0)}`;
}

function ZeilenTip({ zeilen, namen, rest }: { zeilen: PassungsZeile[]; namen: Namen; rest?: (z: PassungsZeile) => string }) {
  return (
    <span className="ld-tip" role="tooltip">
      {zeilen.slice(0, 8).map((z) => (
        <span key={z.disziplinId}>
          {namen[z.disziplinId] ?? z.disziplinId}
          <b className="t">{rest ? rest(z) : `${de(z.wert, 0)}`}</b>
        </span>
      ))}
      {zeilen.length > 8 ? <span>+ {zeilen.length - 8} weitere</span> : null}
    </span>
  );
}

export default function PassungsKacheln({ info, gameState, teamId, playerId }: { info: VerhandlungsInfo | null; gameState: GameState; teamId: string; playerId: string }) {
  const passung = useMemo(() => baueVerkaufsPassung(gameState, teamId, playerId), [gameState, teamId, playerId]);
  const pr = pronomen(gameState.players.find((p) => p.id === playerId));
  const namen = useMemo<Namen>(() => Object.fromEntries((gameState.disciplines ?? []).map((d) => [d.id, d.name] as const)), [gameState.disciplines]);
  const saisons = useMemo(
    () => [...(info?.saisons ?? [])].filter((s) => s.ppSchnitt != null).sort((a, b) => Number(/(\d+)\s*$/.exec(a.seasonId)?.[1] ?? 0) - Number(/(\d+)\s*$/.exec(b.seasonId)?.[1] ?? 0)),
    [info],
  );
  if (!passung && !saisons.length) return null;
  const t = trend(saisons);
  const spitze = Math.max(0.01, ...saisons.map((s) => s.ppSchnitt ?? 0));
  const top = passung?.unverzichtbar[0] ?? null;
  const einz = passung?.einzige[0] ?? null;
  const rolle = passung?.rolle;
  const beziehungen = passung?.beziehungen ?? null;

  return (
    <div className="dsp pq" data-testid="ve-passung">
      <h4>Verlauf und Rolle im Team</h4>
      {saisons.length ? (
        <div className="pq-verlauf" data-testid="ve-verlauf">
          <div className="pq-saulen">
            {saisons.map((s) => (
              <div key={s.seasonId} className={`pq-saule ${s.aktuell ? "jetzt" : ""}`} tabIndex={0}>
                <b className="t">{de(s.ppSchnitt ?? 0, 1)}</b>
                <i style={{ height: `${Math.max(6, ((s.ppSchnitt ?? 0) / spitze) * 100)}%` }} />
                <small>{s.label.replace("Saison ", "S")}</small>
                <span className="ld-tip" role="tooltip">
                  <span>{s.label}{s.team ? ` · ${s.team}` : ""}<b className="t">{s.ppGesamt != null ? `${de(s.ppGesamt, 1)} PP` : "—"}</b></span>
                  <span>Einsätze<b className="t">{s.einsaetze}</b></span>
                  <span>PP-Rang im Kader<b className="t">{s.kaderRang != null ? `${s.kaderRang}. von ${s.kaderVon}` : "—"}</b></span>
                  <span>PP-Rang unter allen Liga-Spielern<b className="t">{s.ligaRang != null ? `${s.ligaRang}. von ${s.ligaVon}` : "—"}</b></span>
                  {s.aktuell ? <span>Die Saison läuft noch, der Schnitt kann sich bewegen.</span> : null}
                </span>
              </div>
            ))}
          </div>
          <div className={`pq-trend ${t.ton}`} title="PP je Einsatz: laufende Saison gegen den Schnitt der Vorsaisons (±10 % zählt als Bewegung).">
            <span className="pfeil" aria-hidden="true">{t.ton === "auf" ? "▲" : t.ton === "ab" ? "▼" : "■"}</span>
            <span>{t.wort}</span>
            {t.delta != null ? <b className="t">{t.delta > 0 ? "+" : ""}{de(t.delta, 2)}</b> : null}
            {info?.ovrTrend != null ? <small className="t" title="OVR heute gegen die älteste gezeigte Saison">OVR {info.ovrTrend > 0 ? "+" : ""}{de(info.ovrTrend, 1)}</small> : null}
          </div>
        </div>
      ) : null}

      {passung ? (
        <div className="pq-kacheln" data-testid="ve-passung-kacheln">
          <div className="pq-k" tabIndex={0} data-testid="ve-stamm">
            <span className="pq-l">Stammspieler</span>
            <b className="t">{passung.stamm}<small>/{passung.disziplinen}</small></b>
            <em>Disziplinen in den besten 6</em>
            <span className="ld-tip" role="tooltip"><span>{`In so vielen Disziplinen gehört ${pr.er} zu den sechs Besten deines Teams (gesunde Mitspieler, ${pr.sein("e")} eigene Verletzung zählt nicht).`}</span></span>
          </div>
          <div className={`pq-k ${passung.unverzichtbar.length ? "wicht" : ""}`} tabIndex={0} data-testid="ve-unverzichtbar">
            <span className="pq-l">Unverzichtbar</span>
            <b className="t">{passung.unverzichtbar.length}</b>
            <em>{top ? `${namen[top.disziplinId] ?? top.disziplinId} · ${rangOderLuecke(top)}` : "keine Disziplin"}</em>
            {passung.unverzichtbar.length ? (
              <ZeilenTip zeilen={passung.unverzichtbar} namen={namen} rest={(z) => (z.rangNachher > z.rangVorher ? `Rang ${z.rangVorher}.→${z.rangNachher}. · ` : "") + `Ersatz −${de(z.luecke, 0)}`} />
            ) : (
              <span className="ld-tip" role="tooltip"><span>{`${pr.Sein()} Abgang kostet in keiner Disziplin Rang, und der Ersatz ist überall nah dran.`}</span></span>
            )}
          </div>
          <div className={`pq-k ${passung.einzige.length ? "wicht" : ""}`} tabIndex={0} data-testid="ve-einziger">
            <span className="pq-l">{pr.key === "f" ? "Einzige ihres" : pr.key === "n" ? "Einziges seines" : "Einziger seines"} Niveaus</span>
            <b className="t">{passung.einzige.length}</b>
            <em>{einz ? `${namen[einz.disziplinId] ?? einz.disziplinId} · ${de(einz.wert, 0)}` : "niemand allein"}</em>
            {passung.einzige.length ? (
              <ZeilenTip zeilen={passung.einzige} namen={namen} rest={(z) => `${de(z.wert, 0)} · Ersatz ${de(z.ersatzWert, 0)}`} />
            ) : (
              <span className="ld-tip" role="tooltip"><span>{`In jeder ${pr.sein("er")} Disziplinen liegt mindestens ein gesunder Mitspieler höchstens 8 Eignungspunkte unter ${pr.ihm}.`}</span></span>
            )}
          </div>
          <div className="pq-k" tabIndex={0} data-testid="ve-rangverlust">
            <span className="pq-l">Ränge ohne {pr.ihn}</span>
            <b className="t">{passung.rangVerlust > 0 ? `−${passung.rangVerlust}` : "0"}</b>
            <em>Summe über alle Disziplinen</em>
            <span className="ld-tip" role="tooltip"><span>{`So viele Ligaplätze verliert dein Team zusammengezählt, wenn der Spieler geht. Genaue Ränge je Disziplin stehen unter „Kaderränge, wenn der Spieler geht“.`}</span></span>
          </div>
          <div className={`pq-k ${rolle?.kapitaen ? "wicht" : ""}`} tabIndex={0} data-testid="ve-rolle">
            <span className="pq-l">Rolle</span>
            <b className="t">{rolle?.kapitaen ? "Kapitän" : rolle?.vize ? "Vize" : "—"}</b>
            <em>{rolle?.kapitaen ? (rolle.nachfolger ? `Vize ${rolle.nachfolger}` : "kein Vize") : rolle?.vize ? "Binde bei Ausfall" : "keine Binde"}</em>
            <span className="ld-tip" role="tooltip"><span>{rolle?.kapitaen ? (rolle.nachfolger ? `Mit ${pr.sein("em")} Abgang endet ${pr.sein("e")} Kapitänsbinde, der Vize trägt sie.` : `Mit ${pr.sein("em")} Abgang endet ${pr.sein("e")} Kapitänsbinde, ein Vize ist nicht benannt.`) : rolle?.vize ? `${pr.Er} trägt die Binde, wenn der Kapitän ausfällt.` : `${pr.Er} trägt keine Kapitänsbinde.`}</span></span>
          </div>
          {beziehungen ? (
            <div className="pq-k" tabIndex={0} data-testid="ve-beziehungen">
              <span className="pq-l">Zusammenhalt</span>
              <b className="t">{beziehungen.freunde.length}<small> Freunde</small>{beziehungen.reibung.length ? <span className="reib"> · {beziehungen.reibung.length} Reibung</span> : null}</b>
              <em>{beziehungen.freunde.length || beziehungen.reibung.length ? "im eigenen Team" : "keine deutliche Bindung"}</em>
              <span className="ld-tip" role="tooltip">
                {beziehungen.freunde.map((b) => <span key={`f-${b.name}`}>{b.name}<b className="t">{b.stufe}</b></span>)}
                {beziehungen.reibung.map((b) => <span key={`r-${b.name}`}>{b.name}<b className="t reib">{b.stufe}</b></span>)}
                {!beziehungen.freunde.length && !beziehungen.reibung.length ? <span>Keine Freundschaft und keine Reibung im Team.</span> : <span>Freunde helfen sich eher, bei Reibung hilft man später. Nur Neigung, nie Zwang.</span>}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
