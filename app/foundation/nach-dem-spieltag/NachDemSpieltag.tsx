"use client";

/**
 * NACH DEM SPIELTAG (18.11.), eigene Ansicht nach dem Mockup public/mockups/form-moral-modern-17-11.html
 * (Ansicht 4) und docs/design/nach-dem-spieltag-abgleich-18-11.md. Ersetzt die in das Spieltagsergebnis
 * eingehaengte Liste: Kopf mit dem Ergebnis je Disziplin, Tafel Form-Meldungen, Tafel Moral, Kaesten
 * "heiss" und "kalt", "Was jetzt zu tun ist" und die grosse Bauchbinde.
 *
 * Alle Zahlen kommen aus `lib/lineups/nach-dem-spieltag.ts` (gespeicherte Werte, keine zweite Rechnung).
 */
import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import type { NachDemSpieltagProps } from "@/app/foundation/nach-dem-spieltag/nach-dem-spieltag-props";
import { BcFormPfeil, BcIcon, BcMoralGesicht, BcPanel, BcReiter, BcReiterZeile, SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { getPlayerPortraitInitials, getPlayerPortraitMediaModel, getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import {
  baueNachDemSpieltag,
  type FormZeile,
  type NachDemSpieltag as NachDemSpieltagDaten,
} from "@/lib/lineups/nach-dem-spieltag";
import { deltaKlasse, formatDelta } from "@/components/foundation/broadcast/Delta";
import ErgebnisUeberblick from "@/app/foundation/ergebnis/ErgebnisUeberblick";
import { buildMatchdaySummary, getMatchdaySummaryOptions, type MatchdaySummary } from "@/lib/foundation/matchday-summary";
import { baueErgebnisModell } from "@/lib/foundation/ergebnis/ergebnis-modell";
import { formatPunkte } from "@/lib/standings/punkte-format";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { MatchdaySummaryOption } from "@/app/foundation/nach-dem-spieltag/nach-dem-spieltag-props";
import { auftritteAm } from "@/lib/season/sensation";
import { zeigtDieBesten } from "@/lib/foundation/nach-dem-spieltag/besten-modell";
import DieBesten from "./DieBesten";
import Tageswertung from "./Tageswertung";
import TransferBilanzKarte from "./TransferBilanzKarte";
import "./nach-dem-spieltag.css";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

/** Ganze Zahl mit Vorzeichen; was auf 0 rundet, ist ±0 und neutral (kein "−0"). Eine Quelle: der Delta-Baustein. */
const vz = (x: number) => formatDelta(x, 0, 0.5);
const ZAHL = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ton = (x: number) => deltaKlasse(x, 0.5);

function Por({ url, name, klasse }: { url?: string | null; name: string; klasse: string }) {
  const [fehler, setFehler] = useState(false);
  return (
    <span className={klasse} aria-hidden="true">
      {getPlayerPortraitInitials(name)}
      {url && !fehler ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" loading="lazy" decoding="async" onError={() => setFehler(true)} />
      ) : null}
    </span>
  );
}

/** „A, B und C“ wie `nameListe`, jeder Name öffnet sein Profil. */
function NamenReihe({ spieler }: { spieler: readonly { playerId: string; name: string }[] }) {
  return (
    <>
      {spieler.map((s, i) => (
        <Fragment key={s.playerId}>
          {i === 0 ? "" : i === spieler.length - 1 ? " und " : ", "}
          <SpielerLink id={s.playerId} als="span">{s.name}</SpielerLink>
        </Fragment>
      ))}
    </>
  );
}

/** Grund-Satz mit den Zahlen in Creme und der Erschoepfung in Bernstein (Mockup: `.gr b`). */
function WarumText({ text }: { text: string }) {
  const teile: ReactNode[] = [];
  const re = /((?:Leistung |erwartete )\d+)|(Die Erschöpfung bremst zusätzlich \([^)]*\)\.?)/g;
  let letzte = 0;
  let treffer: RegExpExecArray | null;
  let i = 0;
  while ((treffer = re.exec(text)) !== null) {
    if (treffer.index > letzte) teile.push(text.slice(letzte, treffer.index));
    if (treffer[1]) {
      const [, wort, zahl] = /^(\D+)(\d+)$/.exec(treffer[1]) ?? [];
      teile.push(<span key={i++}>{wort}<b>{zahl}</b></span>);
    } else teile.push(<b key={i++} className="nds-acht">{treffer[2]}</b>);
    letzte = treffer.index + treffer[0].length;
  }
  if (letzte < text.length) teile.push(text.slice(letzte));
  return <>{teile}</>;
}

/** Die Anteile, die zusammen den Wert ergeben: "+21 Zug zur Mitte · \u221210 Verletzt". */
function Anteile({ z }: { z: FormZeile }) {
  if (z.anteile.length < 2) return null;
  return (
    <span className="nds-anteile" data-testid="nds-anteile" title="Alle Anteile zusammen ergeben den Wert links">
      {z.anteile.map((a) => (
        <span key={a.id} className={`nds-anteil ${ton(a.wert)}`}>
          <b className="bc-t">{vz(a.wert)}</b> {a.label}
        </span>
      ))}
    </span>
  );
}

function Bauchbinde({ liste, spieltag, portrait }: { liste: FormZeile[]; spieltag: number | null; portrait: (id: string) => string | null }) {
  const [index, setIndex] = useState(0);
  if (liste.length === 0) return null;
  const m = liste[((index % liste.length) + liste.length) % liste.length];
  const auf = m.delta >= 0;
  return (
    <div className="nds-einbl" role="status" data-testid="nds-bauchbinde" style={{ "--ef": auf ? "var(--bc-gut)" : "var(--bc-warn)" } as CSSProperties}>
      <SpielerLink id={m.playerId} als="span" className="durch-link"><Por klasse="nds-einbl__por" url={portrait(m.playerId)} name={m.name} /></SpielerLink>
      <div className="nds-einbl__tx">
        <em>{m.kopf}{spieltag != null ? ` · Spieltag ${spieltag}` : ""}</em>
        <b>{m.titel}</b>
        <p><WarumText text={m.warum} /><Anteile z={m} /></p>
      </div>
      <div className="nds-einbl__re">
        <span className="nds-einbl__pf">
          <BcFormPfeil stufe={m.stufeVorher} /><span className="nds-pfeil">→</span><BcFormPfeil stufe={m.stufeNachher} />
          <span className={`bc-t ${ton(m.delta)}`}>{vz(m.delta)}</span>
        </span>
        {liste.length > 1 ? (
          <span className="nds-einbl__nv bc-t">
            <button type="button" onClick={() => setIndex((i) => i - 1)} aria-label="Vorige Meldung"><BcIcon name="links" /></button>
            {(((index % liste.length) + liste.length) % liste.length) + 1} von {liste.length}
            <button type="button" onClick={() => setIndex((i) => i + 1)} aria-label="Nächste Meldung"><BcIcon name="rechts" /></button>
          </span>
        ) : null}
      </div>
    </div>
  );
}

export type ErgebnisReiter = "ueberblick" | "form" | "besten" | "tag";

export type ErgebnisSeiteProps = {
  gameState: GameState | null | undefined;
  teamId: string | null;
  summary: MatchdaySummary;
  optionen: MatchdaySummaryOption[];
  onSpieltag: (matchdayId: string) => void;
  saveId?: string | null;
  anfangsReiter?: ErgebnisReiter;
  /** Eigener Merk-Schlüssel für die Arena, sonst holt sie den Reiter-Wunsch ab, der für die Seite danach gilt. */
  reiterSchluessel?: string;
  onOeffneTransferBilanz?: () => void;
  onSpieler?: (playerId: string) => void;
  onTeam?: (teamId: string) => void;
  istBeobachtet?: (playerId: string) => boolean;
  onBeobachten?: (playerId: string) => void;
};

/** DIE EINE ERGEBNIS-SEITE (02.01.): vier Reiter in einer Zeile, im Menü „Ergebnis“ und in der Arena nach der zweiten Disziplin. */
export function ErgebnisSeite(props: ErgebnisSeiteProps) {
  const { gameState, teamId, summary: matchdaySummary, optionen, anfangsReiter, onOeffneTransferBilanz } = props;
  const daten: NachDemSpieltagDaten | null = useMemo(
    () => (teamId && matchdaySummary.hasResult ? baueNachDemSpieltag(gameState, teamId, matchdaySummary.matchdayId) : null),
    [gameState, teamId, matchdaySummary.hasResult, matchdaySummary.matchdayId],
  );
  const spieler = useMemo(() => new Map((gameState?.players ?? []).map((p) => [p.id, p])), [gameState?.players]);
  const portrait = (id: string) => {
    const p = spieler.get(id);
    return p ? getPlayerPortraitMediaModel(p).thumbSrc ?? getPlayerPortraitMediaModel(p).src : null;
  };
  const spieltag = matchdaySummary.matchdayNumber;
  const bewegt = (daten?.form ?? []).filter((z) => z.richtung !== "gleich");
  const bauchbinde = (bewegt.length > 0 ? bewegt : daten?.form ?? []).slice(0, 5);
  const topId = bauchbinde[0]?.playerId ?? null;
  // DIE BESTEN (26.12.): nur in Spielen mit Saisonkalender und fertigem Spieltag.
  const hatBesten = useMemo(
    () => !!teamId && matchdaySummary.completion === "complete" && zeigtDieBesten(gameState) && auftritteAm(gameState!, matchdaySummary.matchdayId).length > 0,
    [gameState, teamId, matchdaySummary.completion, matchdaySummary.matchdayId],
  );
  // Vor dem Weiterschalten (Arena) gibt es noch keine Form-Meldungen: dann auch keinen leeren Reiter.
  const hatForm = (daten?.form.length ?? 0) > 0 || matchdaySummary.matchdayId !== gameState?.matchdayState.matchdayId;
  const [wahl, setReiter] = useSeitenStand<ErgebnisReiter | null>(props.reiterSchluessel ?? "nachSpieltag:reiter", anfangsReiter ?? null);
  const reiter: ErgebnisReiter = wahl && (wahl !== "besten" || hatBesten) && (wahl !== "form" || hatForm) ? wahl : "ueberblick";
  const zeile = teamId ? matchdaySummary.teamRows.find((t) => t.teamId === teamId) ?? null : null;
  const modell = useMemo(
    () => (gameState && teamId && matchdaySummary.hasResult ? baueErgebnisModell(gameState, teamId, matchdaySummary.matchdayId, props.saveId ?? null) : null),
    [gameState, teamId, matchdaySummary.hasResult, matchdaySummary.matchdayId, props.saveId],
  );
  const heute = modell?.eigene?.heute ?? null;
  const liga = modell?.mitLigen ? modell.eigene?.liga : null;
  const auf = (daten?.form ?? []).filter((z) => z.richtung === "gestiegen").length;
  const ab = (daten?.form ?? []).filter((z) => z.richtung === "gefallen").length;
  // Tagessieger und Tages-MVP (07.12.) nur für einen fertigen Spieltag; sie stehen über der Tageswertung.
  const fertig = matchdaySummary.completion === "complete";
  const tagessieger = fertig ? matchdaySummary.teamRows[0] ?? null : null;
  const mvp = fertig ? matchdaySummary.topPlayers[0] ?? null : null;
  const index = optionen.findIndex((o) => o.matchdayId === matchdaySummary.matchdayId);
  const wappen = teamId ? getStaticTeamLogoUrl(teamId) : null;

  return (
    <div className="bc nds" id="foundation-nach-dem-spieltag" data-testid="nach-dem-spieltag">
      <BcReiterZeile wappen={wappen} wappenAlt="Ergebnis">
        <BcReiter aktiv={reiter === "ueberblick"} onClick={() => setReiter("ueberblick")} titel="Überblick" symbol={<BcIcon name="karte" />} wert={matchdaySummary.completion !== "complete" ? "läuft" : heute == null ? undefined : `+${formatPunkte(heute)}`} wertNote={matchdaySummary.completion === "complete" && heute != null ? (heute === 1 ? "Punkt" : "Punkte") : undefined} />
        {hatForm ? <BcReiter aktiv={reiter === "form"} onClick={() => setReiter("form")} titel="Form und Moral" symbol={<BcIcon name="liste" />} wert={daten ? `${auf} ▲ ${ab} ▼` : undefined} /> : null}
        {hatBesten ? <BcReiter aktiv={reiter === "besten"} onClick={() => setReiter("besten")} titel="Die Besten" symbol={<BcIcon name="karte" />} wert={liga ? (liga === "liga2" ? "Liga 2" : "Liga 1") : undefined} /> : null}
        <BcReiter aktiv={reiter === "tag"} onClick={() => setReiter("tag")} titel="Tageswertung" symbol={<BcIcon name="liste" />} wert={zeile?.matchdayRank != null ? `${zeile.matchdayRank}.` : undefined} wertNote={zeile?.matchdayRank != null ? `von ${matchdaySummary.teamRows.length}` : undefined} />
        {optionen.length > 1 && index >= 0 ? (
          <span className="nds-wahlpf" data-testid="nds-spieltag-wahl">
            <button type="button" aria-label="Früherer Spieltag" disabled={index <= 0} onClick={() => props.onSpieltag(optionen[index - 1]!.matchdayId)}>
              ←
            </button>
            <b>Spieltag {spieltag ?? "–"}</b>
            <button type="button" aria-label="Späterer Spieltag" disabled={index >= optionen.length - 1} onClick={() => props.onSpieltag(optionen[index + 1]!.matchdayId)}>
              →
            </button>
          </span>
        ) : null}
      </BcReiterZeile>

      {gameState && teamId && matchdaySummary.hasResult && reiter === "form" ? (
        <TransferBilanzKarte gameState={gameState} teamId={teamId} matchdayId={matchdaySummary.matchdayId} onOeffne={onOeffneTransferBilanz} />
      ) : null}

      {reiter === "ueberblick" ? (
        gameState && teamId && matchdaySummary.hasResult ? (
          <ErgebnisUeberblick gameState={gameState} matchdayId={matchdaySummary.matchdayId} modell={modell} />
        ) : (
          <div className="nds-leer" data-testid="nds-leer">
            <BcIcon name="info" />
            <p>Dieser Spieltag ist noch nicht gewertet. Das Ergebnis erscheint, sobald es gebucht ist.</p>
          </div>
        )
      ) : reiter === "besten" ? (
        <DieBesten
          gameState={gameState!}
          teamId={teamId!}
          matchdayId={matchdaySummary.matchdayId}
          onSpieler={props.onSpieler}
          onTeam={props.onTeam}
          istBeobachtet={props.istBeobachtet}
          onBeobachten={props.onBeobachten}
        />
      ) : reiter === "tag" ? (
        <div className="nds-work nds-work--voll nds-work--tag">
          {tagessieger || mvp ? (
            <div className="nds-tagsieger">
              {tagessieger ? (
                <span data-testid="nds-tagessieger" title="Bestes Team an diesem Spieltag">
                  <small>Tagessieger</small> <b><TeamLink id={tagessieger.teamId} als="span">{tagessieger.teamName}</TeamLink></b>
                  {tagessieger.matchdayPoints != null ? ` ${formatPunkte(tagessieger.matchdayPoints)} Pkt.` : ""}
                </span>
              ) : null}
              {mvp ? (
                <span data-testid="nds-mvp" title={`Beste Einzelleistung: ${mvp.playerName} (${mvp.teamName}), ${mvp.disciplineName}`}>
                  <small>Tages-MVP</small> <b><SpielerLink id={mvp.playerId}>{mvp.playerName}</SpielerLink></b>
                  {` ${mvp.teamName} · ${matchdaySummary.topPlayersNachLeistung && mvp.points != null ? `${ZAHL.format(mvp.points)} PP` : ZAHL.format(mvp.finalPlayerScore)}`}
                </span>
              ) : null}
            </div>
          ) : null}
          <Tageswertung summary={matchdaySummary} eigenesTeamId={teamId} />
        </div>
      ) : !daten || daten.form.length === 0 ? (
        <div className="nds-leer" data-testid="nds-leer">
          <BcIcon name="info" />
          <p>
            {matchdaySummary.hasResult && matchdaySummary.completion === "partial"
              ? "Dieser Spieltag läuft noch, nicht alle Disziplinen sind gewertet. Die Form-Meldungen erscheinen, sobald er abgeschlossen ist."
              : matchdaySummary.hasResult
              ? "Für diesen Spieltag liegen keine Form-Meldungen vor. Das passiert bei älteren Spielständen oder wenn Form und Moral abgeschaltet sind."
              : "Dieser Spieltag ist noch nicht gewertet. Die Meldungen erscheinen, sobald das Ergebnis gebucht ist."}
          </p>
        </div>
      ) : (
        <div className="nds-work">
          <BcPanel
            className="nds-pan"
            titel="Form-Meldungen"
            aktionen={<span className="nds-hin">vorher → nachher · größte Bewegung zuerst</span>}
            bodyClassName="nds-koerper"
            data-testid="nds-form"
          >
            <div className="nds-mh" aria-hidden="true">
              <span /><span>Spieler</span><span>Form</span><span className="bc-r">Wert</span><span className="bc-r" title="Player Points an diesem Spieltag, Rang am Spieltag und Rang in der Saison">PP · Rang</span><span>Warum</span>
            </div>
            <div className="nds-liste">
              {daten.form.map((z) => (
                <div key={z.playerId} className={`nds-mz${z.playerId === topId ? " is-an" : ""}`} data-testid="nds-form-zeile">
                  <SpielerLink id={z.playerId} als="span" className="durch-link"><Por klasse="nds-por" url={portrait(z.playerId)} name={z.name} /></SpielerLink>
                  <span className="nds-nm"><b><SpielerLink id={z.playerId}>{z.name}</SpielerLink></b><span>{z.kurz}</span></span>
                  <span className="nds-ww">
                    <BcFormPfeil stufe={z.stufeVorher} /><span className="nds-pfeil">→</span><BcFormPfeil stufe={z.stufeNachher} />
                  </span>
                  <span className={`nds-dz bc-t ${ton(z.delta)}`}>{vz(z.delta)}</span>
                  <span className="nds-pp bc-t" data-testid="nds-pp" title={z.pp ? `Rang ${z.pp.rangTag} von ${z.pp.vonTag} am Spieltag · Saison ${ZAHL.format(z.pp.ppSaison)} PP, Rang ${z.pp.rangSaison} von ${z.pp.vonSaison}` : "Kein PP gebucht (nicht eingesetzt)"}>
                    {z.pp ? (
                      <>
                        <b>{ZAHL.format(z.pp.pp)}</b>
                        <small>#{z.pp.rangTag} Tag · #{z.pp.rangSaison} Saison</small>
                      </>
                    ) : (
                      <small>kein Einsatz</small>
                    )}
                  </span>
                  <span className="nds-gr"><WarumText text={z.warum} /><Anteile z={z} /></span>
                </div>
              ))}
            </div>
          </BcPanel>

          <BcPanel
            className="nds-pan"
            titel="Moral"
            aktionen={<span className="nds-hin">{daten.moral.some((z) => z.vorher != null) ? "nur wer sich bewegt hat · vorher → nachher" : "stärkster Grund · aktueller Stand"}</span>}
            bodyClassName="nds-koerper nds-rechts"
            data-testid="nds-moral"
          >
            {daten.moral.length > 0 ? (
              <div className="nds-moral">
                {daten.moral.map((z) => (
                  <div key={z.playerId} className="nds-ur" data-testid="nds-moral-zeile">
                    <SpielerLink id={z.playerId} als="span" className="durch-link"><Por klasse="nds-por nds-por--s" url={portrait(z.playerId)} name={z.name} /></SpielerLink>
                    <span className="nds-ul"><SpielerLink id={z.playerId} als="span">{z.name}</SpielerLink><span> · {z.grund}</span></span>
                    <span className="nds-mg">
                      {z.vorher != null ? (
                        <>
                          <BcMoralGesicht wert={z.vorher} groesse={20} />
                          <span className="nds-pfeil">→</span>
                        </>
                      ) : null}
                      <BcMoralGesicht wert={z.moral} groesse={20} />
                    </span>
                    <b className={`bc-t ${ton(z.delta ?? 0)}`}>{vz(z.delta ?? 0)}</b>
                  </div>
                ))}
              </div>
            ) : (
              <p className="nds-still">Bei der Moral steht nichts an, das sich bewegt.</p>
            )}
            <div className="nds-hinweis" data-testid="nds-hinweis">
              <BcIcon name="info" />
              <span>
                <b>Was jetzt zu tun ist:</b>{" "}
                {daten.hinweise.length > 0 ? daten.hinweise.map((h) => h.text).join(" ") : "Nichts Auffälliges: keiner ist erschöpft, verletzt oder auffällig kalt."}
              </span>
            </div>
            <div className="nds-erg">
              <div className="nds-rk" style={{ "--pc": "var(--bc-gut)" } as CSSProperties} data-testid="nds-heiss">
                <span className="bc-gk">Heiß in Spieltag {spieltag != null ? spieltag + 1 : "–"}</span>
                <h3>{daten.heiss.length > 0 ? <NamenReihe spieler={daten.heiss} /> : "Niemand"}</h3>
                <p>
                  {daten.heiss.length > 0
                    ? <>Form <b>{daten.heiss.map((h) => Math.round(h.form)).join(" / ")}</b>: der Formbonus geht mit in den nächsten Spieltag. Wer heiß ist, muss <b>über Erwartung</b> bleiben, sonst kühlt die Form ab.</>
                    : "Keiner steht auf „gut drauf“ oder „heiß“."}
                </p>
              </div>
              <div className="nds-rk" style={{ "--pc": "var(--bc-warn)" } as CSSProperties} data-testid="nds-kalt">
                <span className="bc-gk">Kalt</span>
                <h3>{daten.kalt.length > 0 ? <NamenReihe spieler={daten.kalt} /> : "Niemand"}</h3>
                <p>
                  {daten.kalt.length > 0
                    ? <>Form <b>{daten.kalt.map((h) => Math.round(h.form)).join(" / ")}</b>: ein Einsatz <b>über Erwartung</b> bringt sie zurück, kein Einsatz zieht sie langsam zur Mitte.</>
                    : "Keiner steht auf „kalt“ oder „eiskalt“."}
                </p>
              </div>
            </div>
          </BcPanel>
        </div>
      )}

      {reiter === "form" ? <Bauchbinde key={matchdaySummary.matchdayId} liste={bauchbinde} spieltag={spieltag} portrait={portrait} /> : null}
    </div>
  );
}

export default function NachDemSpieltag(props: NachDemSpieltagProps) {
  return (
    <ErgebnisSeite
      gameState={props.gameState}
      teamId={props.activeManagerTeamId}
      summary={props.matchdaySummary}
      optionen={props.matchdaySummaryOptions}
      onSpieltag={(id) => props.setSelectedMatchdaySummaryId(id)}
      anfangsReiter={props.anfangsReiter}
      onOeffneTransferBilanz={props.onOeffneTransferBilanz}
      onSpieler={props.onSpieler}
      onTeam={props.onTeam}
      istBeobachtet={props.istBeobachtet}
      onBeobachten={props.onBeobachten}
    />
  );
}
