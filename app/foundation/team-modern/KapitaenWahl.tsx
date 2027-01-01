"use client";

/**
 * DIALOG „KAPITÄN WÄHLEN“ (07.12., Mockup `public/mockups/kapitaen-07-12.html?ansicht=wahl`, Konzept docs/design/kapitaen-konzept-07-12.md).
 *
 * Sortierbare Vergleichstabelle (Rolle, Traits, acht Wirkungen als Stufe −2 … +5 mit Balken, Summe, alte Fuehrung), Umschalter „Die besten 8 /
 * Ganzer Kader“, rechts das Profil des gewaehlten Spielers mit Staerken und Schwaechen in Klartext, Herleitung je Wirkung, Form-Deckel,
 * Knoepfe Kapitaen / Vize / Abbrechen. Alle Zahlen aus `lib/morale/kapitaens-ansicht.ts` (eine Rechenstelle, gezeigt = gebucht);
 * Texte geschlechtsrichtig. Klassen in Klassenfarbe mit Icon.
 */
import { werbeKurveFuer } from "@/lib/marketing/marketing-regel";
import { PassendText } from "@/components/foundation/PassendText";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { useCallback, useEffect, useMemo, useState } from "react";

import { getClassColorToken, getClassIconSrc } from "@/app/foundation/classVisuals";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import {
  ernennenKnopf,
  formHinweis,
  kapitaensKandidaten,
  klartext,
  sortiereKandidaten,
  ton,
  vz,
  wirkZeilen,
  type KapitaensKandidat,
  type KapitaensSortKey,
} from "@/lib/morale/kapitaens-ansicht";
import { kapitaensVizeVorschlag } from "@/lib/morale/kapitaens-binde";
import { KAPITAENS_WIRKUNGEN } from "@/lib/morale/kapitaens-profil-rechner";
import { kapitaensWechselStatus } from "@/lib/morale/team-captain-service";

import "./kapitaen.css";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";
import { verletztHinweis } from "@/lib/verletzung/verletzungs-anzeige";

type Portrait = { src: string | null; initials: string };

const GRUPPEN_START = new Set(["rueckhalt", "vorstand", "plan", "haerte"]);

function Balken({ stufe, wertung }: { stufe: number; wertung: boolean }) {
  const null_ = (2 / 7) * 100;
  const breite = (Math.abs(stufe) / 7) * 100;
  return (
    <div className="kpt-bk" aria-hidden>
      <i className={stufe < 0 ? "neg" : wertung ? "wert" : undefined} style={{ left: `${stufe < 0 ? null_ - breite : null_}%`, width: `${breite}%` }} />
    </div>
  );
}

export function KlasseMarke({ player }: { player: Pick<Player, "className" | "race"> }) {
  const farbe = getClassColorToken(player.className) ?? "unbekannt";
  const icon = getClassIconSrc(player.className);
  return (
    <span className={`kpt-kl kpt-${farbe}`}>
      {icon ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={icon} alt="" />
      ) : null}
      {player.className}
      {player.race ? <small> · {player.race}</small> : null}
    </span>
  );
}

export function TraitChips({ player }: { player: Pick<Player, "traitsPositive" | "traitsNegative"> }) {
  return (
    <>
      {(player.traitsPositive ?? []).map((t) => (
        <span key={`p-${t}`} className="kpt-trait p">
          {traitAnzeige(t)}
        </span>
      ))}
      {(player.traitsNegative ?? []).map((t) => (
        <span key={`n-${t}`} className="kpt-trait n">
          {traitAnzeige(t)}
        </span>
      ))}
    </>
  );
}

export function PortraitBild({ portrait, className }: { portrait: Portrait; className: string }) {
  const ersatz = <span className={`kpt-portrait kpt-initialen ${className}`}>{portrait.initials}</span>;
  return portrait.src ? <OptimizedMediaImage className={`kpt-portrait ${className}`} src={portrait.src} alt="" loading="eager" fallback={ersatz} /> : ersatz;
}

export default function KapitaenWahl({
  offen,
  gameState,
  teamId,
  darfWaehlen,
  busy,
  portraitVon,
  onSchliessen,
  onWaehlen,
  vizeSofortFragen = false,
}: {
  vizeSofortFragen?: boolean;
  offen: boolean;
  gameState: GameState;
  teamId: string;
  darfWaehlen: boolean;
  busy: boolean;
  portraitVon: (player: Player) => Portrait;
  onSchliessen: () => void;
  onWaehlen: (playerId: string, rolle: "kapitaen" | "vize") => void | Promise<void>;
}) {
  const alleKandidaten = useMemo(() => (offen ? kapitaensKandidaten(gameState, teamId) : []), [offen, gameState, teamId]);
  const aktuell = alleKandidaten.find((k) => k.istKapitaen) ?? null;
  const [kader, setKader] = useState<"acht" | "alle">("acht");
  const [sort, setSort] = useState<{ key: KapitaensSortKey; ab: boolean }>({ key: "summe", ab: true });
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  // Nach dem Ernennen wird gleich nach dem Vize gefragt (er uebernimmt, wenn der Kapitaen ausfaellt).
  const [vizeFrage, setVizeFrage] = useState(vizeSofortFragen);
  useEffect(() => {
    if (offen) setVizeFrage(vizeSofortFragen);
  }, [offen, vizeSofortFragen]);
  const schliessen = useCallback(() => {
    setGewaehlt(null);
    setVizeFrage(false);
    onSchliessen();
  }, [onSchliessen]);
  useEffect(() => {
    if (!offen) return;
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        schliessen();
      }
    };
    window.addEventListener("keydown", taste, true);
    return () => window.removeEventListener("keydown", taste, true);
  }, [offen, schliessen]);

  if (!offen) return null;
  // „Die besten 8“: nach Summe; Kapitaen und Vize stehen immer mit drin.
  const besteAcht = (() => {
    const acht = alleKandidaten.slice(0, 8);
    for (const k of alleKandidaten) if ((k.istKapitaen || k.istVize) && !acht.includes(k)) acht.push(k);
    return acht;
  })();
  const zeilen = sortiereKandidaten(kader === "alle" ? alleKandidaten : besteAcht, sort.key, sort.ab);
  const auswahl = gewaehlt ?? aktuell?.playerId ?? null;
  const x = alleKandidaten.find((k) => k.playerId === auswahl) ?? zeilen[0] ?? null;
  const status = kapitaensWechselStatus(gameState, teamId);
  const vize = alleKandidaten.find((k) => k.istVize) ?? null;
  const vizeVorschlag = vizeFrage && aktuell ? kapitaensVizeVorschlag(gameState, teamId, aktuell.playerId) : null;
  const waehlen = async (playerId: string, rolle: "kapitaen" | "vize") => {
    await onWaehlen(playerId, rolle);
    setVizeFrage(rolle === "kapitaen");
  };
  const klick = (key: KapitaensSortKey) => setSort((s) => (s.key === key ? { key, ab: !s.ab } : { key, ab: true }));
  const kopf = (key: KapitaensSortKey, text: string, cls = "") => (
    <th key={key} className={cls} aria-sort={sort.key === key ? (sort.ab ? "descending" : "ascending") : undefined}>
      <button type="button" onClick={() => klick(key)}>
        {text}
      </button>
    </th>
  );

  return (
    <div className={`kpt kpt-schleier${kader === "alle" ? " viele" : ""}`} data-testid="kapitaen-wahl" role="presentation" onClick={schliessen}>
      <div className={`kpt-dlg${vizeFrage && aktuell && darfWaehlen ? " mit-frage" : ""}`} role="dialog" aria-modal="true" aria-label="Kapitän wählen" onClick={(e) => e.stopPropagation()}>
        <header className="kpt-dlg-kopf">
          <div>
            <h2>Kapitän wählen</h2>
            <p>
              Jeder Kandidat bringt ein eigenes <b>Profil aus acht Wirkungen</b> mit. Jede Wirkung ist eine Stufe von −2 bis +5 und entsteht als Summe aus{" "}
              <b>Attributen, Führungsrolle, Wesenszügen und Teampassung</b>. Die Binde gilt für die Saison.
            </p>
          </div>
          <div className="rechts">
            <span className="kpt-gk">Kandidaten</span>
            <span className="kpt-schalter" role="group" aria-label="Kandidaten">
              <button type="button" aria-pressed={kader === "acht"} onClick={() => setKader("acht")} data-testid="kapitaen-wahl-acht">
                Die besten 8
              </button>
              <button type="button" aria-pressed={kader === "alle"} onClick={() => setKader("alle")} data-testid="kapitaen-wahl-alle">
                Ganzer Kader ({alleKandidaten.length})
              </button>
            </span>
            <button type="button" className="kpt-zu" aria-label="Schließen" onClick={schliessen}>
              ×
            </button>
          </div>
        </header>
        {vizeFrage && aktuell && darfWaehlen ? (
          <div className="kpt-vizefrage" data-testid="kapitaen-wahl-vizefrage" role="status">
            <p>
              <b>{aktuell.name}</b> trägt die Binde. <b>Wer wird Vize?</b> Der Vize übernimmt, wenn der Kapitän verletzt ist
              {vize ? <>. Zurzeit ist es <b>{vize.name}</b></> : null}. Du kannst auch unten in der Liste jemanden wählen.
            </p>
            {vizeVorschlag && vizeVorschlag.id !== vize?.playerId ? (
              <button type="button" className="kpt-knopf haupt" disabled={busy} onClick={() => void waehlen(vizeVorschlag.id, "vize")} data-testid="kapitaen-wahl-vize-vorschlag">
                {vizeVorschlag.name} als Vize
              </button>
            ) : null}
            <button type="button" className="kpt-knopf" disabled={busy} onClick={schliessen}>
              {vize ? `${vize.name} bleibt Vize` : "Ohne Vize weiter"}
            </button>
          </div>
        ) : null}
        <div className="kpt-dlg-leib">
          <div className="kpt-liste">
            <table className="kpt-kt" data-testid="kapitaen-wahl-tabelle">
              <colgroup>
                <col style={{ width: "var(--kpt-sp-name)" }} />
                <col style={{ width: "var(--kpt-sp-rolle)" }} />
                <col style={{ width: "var(--kpt-sp-traits)" }} />
                {KAPITAENS_WIRKUNGEN.map((w) => (
                  <col key={w.key} />
                ))}
                <col style={{ width: "var(--kpt-sp-summe)" }} />
                <col style={{ width: "var(--kpt-sp-alt)" }} />
              </colgroup>
              <thead>
                <tr className="gruppe">
                  <th colSpan={3} />
                  <th className="g" colSpan={3}>
                    Kabine und Moral
                  </th>
                  <th className="g" colSpan={2}>
                    Verein
                  </th>
                  <th className="g w" colSpan={2}>
                    Spieltag: Form
                  </th>
                  <th className="g">Belastung</th>
                  <th colSpan={2} />
                </tr>
                <tr className="sp">
                  {kopf("name", "Spieler")}
                  {kopf("rolle", "Rolle")}
                  <th>Wesenszüge</th>
                  {KAPITAENS_WIRKUNGEN.map((w) => kopf(w.key, w.kurz, `f${GRUPPEN_START.has(w.key) ? " fg" : ""}`))}
                  {kopf("summe", "Summe", "su fg")}
                  {kopf("alt", "Führung alt", "alt")}
                </tr>
              </thead>
              <tbody>
                {zeilen.map((k) => (
                  <tr
                    key={k.playerId}
                    className={k.playerId === x?.playerId ? "gew" : undefined}
                    tabIndex={0}
                    data-testid="kapitaen-wahl-zeile"
                    onClick={() => setGewaehlt(k.playerId)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setGewaehlt(k.playerId);
                      }
                    }}
                  >
                    <td>
                      <div className="kpt-wer">
                        <PortraitBild portrait={portraitVon(k.player)} className="klein" />
                        <div>
                          <PassendText as="b" mindest={0.7}>
                            {k.name}
                            {k.istKapitaen ? <span className="kpt-binde mini">K</span> : null}
                            {k.istVize ? <span className="kpt-binde mini vize">V</span> : null}
                          </PassendText>
                          <KlasseMarke player={k.player} />
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="kpt-rolle">{k.rolleName}</span>
                    </td>
                    <td className="tr">
                      <TraitChips player={k.player} />
                    </td>
                    {k.profil.wirkungen.map((w) => (
                      <td key={w.key} className={`f${GRUPPEN_START.has(w.key) ? " fg" : ""}`}>
                        <div className={`kpt-fz kpt-t ${ton(w.stufe)}`}>
                          <span>{vz(w.stufe)}</span>
                        </div>
                        <Balken stufe={w.stufe} wertung={w.key === "plan" || w.key === "nerven"} />
                      </td>
                    ))}
                    <td className="su fg kpt-t">{vz(k.summe)}</td>
                    <td className="alt kpt-t">{k.fuehrungAlt.toFixed(1).replace(".", ",")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {x ? <Detail gameState={gameState} teamId={teamId} x={x} portrait={portraitVon(x.player)} darfWaehlen={darfWaehlen} busy={busy} status={status} onWaehlen={waehlen} onSchliessen={schliessen} /> : null}
        </div>
      </div>
    </div>
  );
}

function Detail({
  gameState,
  teamId,
  x,
  portrait,
  darfWaehlen,
  busy,
  status,
  onWaehlen,
  onSchliessen,
}: {
  gameState: GameState;
  teamId: string;
  x: KapitaensKandidat;
  portrait: Portrait;
  darfWaehlen: boolean;
  busy: boolean;
  status: ReturnType<typeof kapitaensWechselStatus>;
  onWaehlen: (playerId: string, rolle: "kapitaen" | "vize") => void | Promise<void>;
  onSchliessen: () => void;
}) {
  const werbeStar = werbeKurveFuer(gameState) === "star";
  const kt = klartext(x.profil, { werbeStar });
  const hinweis = formHinweis(gameState, teamId, x);
  const kannKapitaen = darfWaehlen && !busy && !x.istKapitaen && (status.frei || status.moeglich);
  const kannVize = darfWaehlen && !busy && !x.istVize && !x.istKapitaen;
  return (
    <aside className="kpt-detail" data-testid="kapitaen-wahl-profil">
      <div className="kpt-d-kopf">
        <PortraitBild portrait={portrait} className="gross" />
        <div>
          <h2>{x.name}</h2>
          <div className="zeile">
            <KlasseMarke player={x.player} />
            <span className="kpt-rolle">{x.rolleName}</span>
            {x.verletzt ? <span className="kpt-trait n" title={verletztHinweis(gameState, x.player.id, "verletzt")}>verletzt</span> : null}
          </div>
          <div className="zeile">
            <TraitChips player={x.player} />
          </div>
          <div className="kpt-d-summe">
            <b className="kpt-t">{vz(x.summe)}</b> Summe aller Wirkungen (dieser Kandidat allein, ohne Vize) · Führung alt {x.fuehrungAlt.toFixed(1).replace(".", ",")}
            {x.fordertBinde ? <span className="kpt-fordert"> · fordert die Binde</span> : null}
          </div>
        </div>
      </div>
      <div className="kpt-klartext">
        <div className="s">
          <span className="kpt-gk">Stärken</span>
          <ul>
            {kt.staerken.length ? (
              kt.staerken.map((s) => (
                <li key={s.text}>
                  {s.text} <b className="plus kpt-t">{vz(s.stufe)}</b>
                </li>
              ))
            ) : (
              <li>keine ausgeprägte Stärke</li>
            )}
          </ul>
        </div>
        <div className="w">
          <span className="kpt-gk">Schwächen</span>
          <ul>
            {kt.schwaechen.length ? (
              kt.schwaechen.map((s) => (
                <li key={s.text}>
                  {s.text} <b className={`${ton(s.stufe)} kpt-t`}>{vz(s.stufe)}</b>
                </li>
              ))
            ) : (
              <li>keine echte Schwäche</li>
            )}
          </ul>
        </div>
      </div>
      <div className="kpt-wirk">
        {wirkZeilen(x.profil, { werbeStar }).map((z) => (
          <div className="kpt-wz" key={z.key} title={z.herleitung}>
            <b className={`n${z.wertung ? " wertung" : ""}`}>{z.name}</b>
            <Balken stufe={z.stufe} wertung={z.wertung} />
            <span className={`st kpt-t ${z.ton}`}>{vz(z.stufe)}</span>
            <span className="eff kpt-t">{z.text}</span>
            <span className="her kpt-t">{z.herleitung}</span>
          </div>
        ))}
      </div>
      <div className="kpt-d-fuss">
        <div className="hin">
          <b className="wertung">Gold</b> {hinweis.text.replace(/^Gold /, "")}
          {!darfWaehlen ? " Die Wahl ist nur für dein eigenes, gesteuertes Team möglich." : ""}
        </div>
        <div className="kpt-d-knoepfe">
          <button type="button" className="kpt-knopf haupt" disabled={!kannKapitaen} onClick={() => void onWaehlen(x.playerId, "kapitaen")} data-testid="kapitaen-wahl-ernennen">
            {busy ? "Speichert …" : x.istKapitaen ? `${x.name} trägt die Binde` : ernennenKnopf(x)}
          </button>
          <button type="button" className="kpt-knopf" disabled={!kannVize} onClick={() => void onWaehlen(x.playerId, "vize")} data-testid="kapitaen-wahl-vize">
            {x.istVize ? "Ist Vize" : "Als Vize"}
          </button>
          <button type="button" className="kpt-knopf" onClick={onSchliessen}>
            Abbrechen
          </button>
        </div>
      </div>
    </aside>
  );
}
