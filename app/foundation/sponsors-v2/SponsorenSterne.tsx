"use client";

/**
 * SPONSOREN MIT STERNEN (07.12.). Vorlage: public/mockups/sponsoren-sterne-07-12.html (drei Ansichten: Angebote, Vertrag im Detail, Ziele und
 * Praemien), Konzept docs/design/sponsoren-sterne-konzept-07-12.md, Bau docs/design/sponsoren-sterne-bau-07-12.md.
 * Neu gebaut (eigene Komponente, eigenes CSS `sponsoren-sterne.css`, Praefix `st-`), nicht in die Topf-Seite eingehaengt. EINE Quelle:
 * `baueSterneUebersicht` (gezeigt = gebucht). Geschrieben wird nur ueber `POST /api/sponsor/choose` (Marke, Art, Laufzeit, zweite Farbe) und
 * `POST /api/sponsor/event` (Sponsorentermin), beide hinter `authorizeServerRoomWrite`. Einheit C, gross je Saison, klein je Spieltag.
 */
import LigaGeldKnopf from "@/app/foundation/liga-geld/LigaGeldDialog";
import { formatPunkte } from "@/lib/standings/punkte-format";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { BcHero, BcReiter } from "@/components/foundation/broadcast";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { formatGameFlowBlocker } from "@/lib/foundation/game-flow-blocker-labels";
import { BLICK_LABEL, SPONSOR_LOS_CHANCEN, STERNE_LISTE, STUFE_LABEL, losLabel } from "@/lib/sponsors/sponsor-sterne-modell";
import { ART_LABEL, treueText, type SterneAngebotKarte, type SterneUebersicht } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { zahlDe } from "@/lib/sponsors/sponsor-seite-modell";
import { SPONSOR_TYP_LABEL } from "@/lib/sponsors/sponsor-typen-modell";
import { FORM_LABEL } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { baueTvGelderSeite } from "@/lib/sponsors/tv-gelder-seite";
import { truheStattGeldMoeglich } from "@/lib/sponsors/sponsor-topf-termine";
import type { SponsorFarbe, SponsorTermin, SponsorVertragsart } from "@/lib/sponsors/sponsor-topf-typen";
import { spieltagStand } from "@/lib/season/spieltag-stand";

import { SponsorWappenBild } from "./sponsoren-bits";
import { ZielInfo, ZielLeiterListe, mitFarbwort, zielInfoAbsaetze } from "./SponsorZielBausteine";
import TvGelderAnsicht, { WeltwirtschaftKachel } from "./TvGelderAnsicht";
import "./sponsoren-sterne.css";
import { TeamLink } from "@/components/foundation/broadcast";

export type SterneAnsicht = "angebote" | "vertrag" | "saison" | "tv";
export type SterneWahl = { vertragsart?: SponsorVertragsart; laufzeit?: 1 | 2 | 3; farben?: SponsorFarbe[] };

export type SponsorenSterneProps = {
  gameState: GameState;
  teamId: string;
  teamName: string;
  u: SterneUebersicht;
  kannVerwalten: boolean;
  onUnterschreiben: (offerId: string, wahl?: SterneWahl) => void | Promise<void>;
  onTerminAntwort?: (terminId: string, antwort: "zusagen" | "absagen" | "truhe" | "ki") => void | Promise<void>;
  /** Navigation zu einer anderen Ansicht der App (Links „So nimmst du Einfluss“). */
  onOeffne?: (ansicht: string) => void;
  meldung: string | null;
  beschaeftigt: string | null;
  terminBeschaeftigt?: string | null;
  startAnsicht?: SterneAnsicht;
};

const FARB_LABEL: Record<SponsorFarbe, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };
const ZIEL_EINHEIT_ZAHL = (x: number) => zahlDe(x, Number.isInteger(x) ? 0 : 1);

function C(x: number) {
  return `${zahlDe(x, 1)} C`;
}

export function SterneZeile({ n, max = 5, groesse }: { n: number; max?: number; groesse?: "gross" | "klein" }) {
  return (
    <span className={`st-sterne${groesse ? ` ${groesse}` : ""}`} aria-label={`${n} von ${max} Sternen`} role="img">
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className={i < n ? "v" : undefined} aria-hidden="true">
          <path d="M12 2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 16.9 6.1 20l1.2-6.5L2.5 8.9 9.1 8z" />
        </svg>
      ))}
    </span>
  );
}

function meldungText(message: string): string {
  return !/\s/.test(message) && /[:_]/.test(message) ? formatGameFlowBlocker(message) : message;
}

export default function SponsorenSterne(props: SponsorenSterneProps) {
  const { gameState, teamId, teamName, u } = props;
  const [ansicht, setAnsicht] = useState<SterneAnsicht>(props.startAnsicht ?? (u.vertrag ? "saison" : "angebote"));
  const kiOffer = u.kiWahl?.offerId ?? u.angebote[1]?.offerId ?? u.angebote[0]?.offerId ?? null;
  const [gewaehlt, setGewaehlt] = useState<string | null>(kiOffer);
  // Vorausgewählt ist nur der Vorschlag; „Ausgewählt“ heißt es erst nach einem eigenen Klick.
  const [selbstGewaehlt, setSelbstGewaehlt] = useState(false);
  const [artJe, setArtJe] = useState<Record<string, SponsorVertragsart>>({});
  const [laufzeitJe, setLaufzeitJe] = useState<Record<string, 1 | 2 | 3>>({});
  const [zweiteFarbe, setZweiteFarbe] = useState<SponsorFarbe | null>(null);
  const karte = u.angebote.find((a) => a.offerId === gewaehlt) ?? null;
  const artVon = (a: SterneAngebotKarte) => artJe[a.offerId] ?? (u.kiWahl?.offerId === a.offerId ? u.kiWahl.vertragsart : a.vorschlagArt);
  const laufzeitVon = (a: SterneAngebotKarte) => laufzeitJe[a.offerId] ?? (u.kiWahl?.offerId === a.offerId ? u.kiWahl.laufzeit : a.profil.laufzeiten[0]!);
  // TV-GELDER (22.12.): der Reiter erscheint nur mit Ligageld nach der Wertung.
  const tvSeite = useMemo(() => baueTvGelderSeite(gameState, teamId), [gameState, teamId]);
  const hausfarbe = u.vertrag?.farben[0] ?? karte?.profil.hausfarbe ?? null;
  const kiZweite = u.kiWahl?.farben[1] ?? null;
  const zweite = u.vertrag?.farben[1] ?? (zweiteFarbe && zweiteFarbe !== hausfarbe ? zweiteFarbe : kiZweite && kiZweite !== hausfarbe ? kiZweite : u.farben.map((f) => f.farbe).find((f) => f !== hausfarbe) ?? null);
  const wappen = getStaticTeamLogoUrl(teamId) ?? gameState.teams.find((t) => t.teamId === teamId)?.logoPath ?? null;
  // Gebucht = abgeschlossen: der Kopf sagt „nach Spieltag 3“ und nennt den laufenden Tag, wie Finanzen und Form-Bilanz (eine Zählung, lib/season/spieltag-stand.ts).
  const laufenderTag = spieltagStand(gameState).laeuft;
  const phase = u.gebuchteSpieltage > 0 ? `Saison ${u.seasonId.replace(/\D+/g, "") || "1"}, nach Spieltag ${u.gebuchteSpieltage} von ${u.spieltage}${laufenderTag != null && laufenderTag > u.gebuchteSpieltage ? ` · Tag ${laufenderTag} läuft` : ""}` : u.eingefroren ? `Saison ${u.seasonId.replace(/\D+/g, "") || "1"}, vor Spieltag 1` : `Saison ${u.seasonId.replace(/\D+/g, "") || "1"}, vor dem Stichtag`;

  return (
    <div className="bc st-seite" id="sponsor-choice" data-testid="sponsoren-sterne">
      <BcHero
        wappen={wappen}
        wappenAlt={teamName}
        untertitel={
          <>
            <TeamLink id={teamId}>{teamName}</TeamLink> · <b>Liga {u.liga}</b> · {phase}
          </>
        }
        mitte={
          <>
            <BcReiter aktiv={ansicht === "angebote"} onClick={() => setAnsicht("angebote")} eyebrow="Wählen" titel="Angebote" symbol={<span className="st-nr">1</span>} />
            <BcReiter aktiv={ansicht === "vertrag"} onClick={() => setAnsicht("vertrag")} eyebrow="Prüfen" titel="Vertrag im Detail" symbol={<span className="st-nr">2</span>} />
            <BcReiter aktiv={ansicht === "saison"} onClick={() => setAnsicht("saison")} eyebrow="Verfolgen" titel={u.ohneRang ? "Sonderziele" : "Ziele und Prämien"} symbol={<span className="st-nr">3</span>} />
            {tvSeite ? (
              <BcReiter
                aktiv={ansicht === "tv"}
                onClick={() => setAnsicht("tv")}
                eyebrow="Verteilung"
                titel="TV-Gelder"
                symbol={<span className="st-nr">4</span>}
                testId="st-reiter-tv"
              />
            ) : null}
          </>
        }
        rechts={
          <div className="st-kpis">
            {/* 24.12. (Chris): bei der Sponsorwahl mit einem Klick sehen, was die Liga zahlt und wo man steht. */}
            <LigaGeldKnopf gameState={gameState} teamId={teamId} />
            {ansicht === "tv" && tvSeite ? <WeltwirtschaftKachel s={tvSeite} /> : null}
            <div className="st-kpi" title="Sponsor-Ruf 0 bis 100 und die Ruf-Stufe (Sterne der Marken, die anklopfen)">
              <span className="st-gk">Sponsor-Ruf</span>
              <b className="bc-t">
                {u.ruf.wert} <SterneZeile n={u.ruf.stufe} groesse="klein" />
              </b>
            </div>
            {u.tvGeld && ansicht !== "tv" ? (
              <div
                className="st-kpi"
                data-testid="st-tv-geld"
                title={u.tvGeld.spanne
                  ? `TV-Gelder der Liga: vor dem ersten Spieltag gibt es noch keine Tabelle. Sicher ist der Sockel von ${zahlDe(u.tvGeld.sockel, 1)} C, mit der Leistung sind es am Ende ${zahlDe(u.tvGeld.spanne.min, 1)} bis ${zahlDe(u.tvGeld.spanne.max, 1)} C.`
                  : u.tvGeld.modus === "laufend"
                  ? `TV-Gelder der Liga (Ligageld), eigener Posten in der GuV und kein Teil des Sponsorvertrags: Sockel ${zahlDe(u.tvGeld.sockel, 1)} C, gleich für alle Klubs der Liga, plus Leistung ${zahlDe(u.tvGeld.preisgeld, 1)} C nach der Wertung aus laufender Saison (Tabelle von heute) und den vier Vorjahren (${u.tvGeld.rang == null ? "Ligamitte, noch keine Wertung" : `Rang ${formatPunkte(u.tvGeld.rang)}`}), je Spieltag gezahlt, kein Preisgeld am Saisonende.`
                  : u.tvGeld.modus === "wertung"
                  ? `TV-Gelder der Liga (Ligageld), eigener Posten in der GuV und kein Teil des Sponsorvertrags: Sockel ${zahlDe(u.tvGeld.sockel, 1)} C, gleich für alle Klubs der Liga, plus Leistung ${zahlDe(u.tvGeld.preisgeld, 1)} C nach der Fünfjahreswertung (${u.tvGeld.rang == null ? "Ligamitte, noch keine abgeschlossene Saison" : `Rang ${formatPunkte(u.tvGeld.rang)}`}), je Spieltag gezahlt, kein Preisgeld am Saisonende.`
                  : `TV-Gelder der Liga (Ligageld), eigener Posten in der GuV und kein Teil des Sponsorvertrags: Sockel ${zahlDe(u.tvGeld.sockel, 1)} C, gleich für alle Klubs der Liga, plus Preisgeld ${zahlDe(u.tvGeld.preisgeld, 1)} C ${u.tvGeld.rang == null ? "bei Ligamitte" : `bei Platz ${u.tvGeld.rang}`} (${u.tvGeld.gebucht ? "gebucht" : "Hochrechnung"}).`}
              >
                <span className="st-gk">TV-Gelder</span>
                <b className="bc-t">
                  {u.tvGeld.spanne ? `${zahlDe(u.tvGeld.spanne.min, 1)} bis ${zahlDe(u.tvGeld.spanne.max, 1)} C` : `${zahlDe(u.tvGeld.gesamt, 1)} C`}
                  <small className="st-kpi-klein">
                    {u.tvGeld.spanne
                      ? `Sockel ${zahlDe(u.tvGeld.sockel, 1)} sicher, Rest nach Tabelle`
                      : `Sockel ${zahlDe(u.tvGeld.sockel, 1)} + ${u.tvGeld.modus === "neu" ? "Preisgeld" : "Leistung"} ${zahlDe(u.tvGeld.preisgeld, 1)}${u.tvGeld.gebucht ? "" : " (Hochrechnung)"}`}
                  </small>
                </b>
              </div>
            ) : null}
            {ansicht === "tv" ? null : (
            <div
              className="st-kpi"
              title={
                u.ligaFaktor != null
                  ? `Sponsorgeld deiner Liga in dieser Saison (Grundbeträge, Treue, Farb-Töpfe). Liga-Faktor ${zahlDe(u.ligaFaktor, 2)}: er trifft Sponsoren voll, Marketing zu 80 % und die Arena zu 60 % (Stammpublikum und Dauerkarten halten die Kasse stabiler); Medaillen bleiben gleich.`
                  : "Sponsorgeld deiner Liga in dieser Saison (Grundbeträge, Treue, Farb-Töpfe)"
              }
            >
              <span className="st-gk">Liga-Topf</span>
              <b className="bc-t">{zahlDe(u.ligaTopf, 0)} C</b>
            </div>
            )}
          </div>
        }
      />
      {props.meldung ? <div className="st-meldung" role="status">{meldungText(props.meldung)}</div> : null}
      {ansicht === "angebote" ? (
        <AngeboteAnsicht
          {...props}
          gewaehlt={gewaehlt}
          setGewaehlt={(id) => {
            setSelbstGewaehlt(true);
            setGewaehlt(id);
          }}
          selbstGewaehlt={selbstGewaehlt}
          artVon={artVon}
          setArt={(id, art) => setArtJe((x) => ({ ...x, [id]: art }))}
          laufzeitVon={laufzeitVon}
          setLaufzeit={(id, l) => setLaufzeitJe((x) => ({ ...x, [id]: l }))}
          hausfarbe={hausfarbe}
          zweite={zweite}
          setZweite={setZweiteFarbe}
          onDetail={() => setAnsicht("vertrag")}
        />
      ) : null}
      {ansicht === "vertrag" ? <VertragAnsicht u={u} karte={karte} art={karte ? artVon(karte) : null} setArt={(art) => karte && setArtJe((x) => ({ ...x, [karte.offerId]: art }))} /> : null}
      {ansicht === "saison" ? <SaisonAnsicht {...props} onAngebote={() => setAnsicht("angebote")} /> : null}
      {ansicht === "tv" && tvSeite ? <TvGelderAnsicht s={tvSeite} /> : null}
    </div>
  );
}

/* ─────────────────────────────────────────────── Angebote ───────────────────────────────────────────── */

function Spanne({ garantie, erwartung, maximum, skala }: { garantie: number; erwartung: number; maximum: number; skala: number }) {
  const p = (x: number) => `${Math.max(0, Math.min(100, (x / skala) * 100))}%`;
  const punkt = maximum - garantie < 0.05;
  return (
    <div className="st-spanne" aria-hidden="true">
      <i className="achse" />
      {punkt ? null : <i className="band" style={{ left: p(garantie), width: `calc(${p(maximum)} - ${p(garantie)})` }} />}
      <i className="punkt" style={{ left: p(erwartung) }} />
      {punkt ? (
        <span style={{ left: p(garantie) }}>{C(garantie)} fest</span>
      ) : (
        <>
          <span className="l" style={{ left: p(garantie) }}>Garantie {zahlDe(garantie, 1)}</span>
          <span className="r" style={{ left: p(maximum) }}>Maximum {zahlDe(maximum, 1)}</span>
        </>
      )}
    </div>
  );
}

/** mindestens / im Schnitt / höchstens: das feste Geld, dazu der Bonus (halb = Plan, ganz = Ziel geschafft). */
function BonusBalken({ fest, bonus, schnitt, skala }: { fest: number; bonus: number; schnitt: number; skala: number }) {
  const p = (x: number) => `${Math.max(0, Math.min(100, (x / Math.max(1, skala)) * 100))}%`;
  return (
    <div className="st-bbalken">
      <div className="bahn" aria-hidden="true">
        <i className="max" style={{ width: p(fest + bonus) }} />
        <i className="mitt" style={{ width: p(schnitt) }} />
        <i className="fest" style={{ width: p(fest) }} />
      </div>
      <div className="werte">
        <span>mindestens {zahlDe(fest, 1)}</span>
        <span>im Schnitt {zahlDe(schnitt, 1)}</span>
        <span>höchstens {zahlDe(fest + bonus, 1)}</span>
      </div>
    </div>
  );
}

function Balken({ werte, skala, eng }: { werte: Array<{ rang: number; betrag: number; zielrang: boolean }>; skala: number; eng?: boolean }) {
  const zr = werte.find((w) => w.zielrang)?.rang ?? 0;
  return (
    <>
      <div className={`st-balken${eng ? " eng" : ""}`}>
        {werte.map((w) => (
          <div key={w.rang} className={`b${w.zielrang ? " ziel" : ""}${w.rang > zr && zr > 0 ? " unter" : ""}`}>
            <div className="s" style={{ height: `${Math.max(1, (w.betrag / skala) * 100)}%` }}>
              <span className="w bc-t">{zahlDe(w.betrag, 1)}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="st-raenge">
        {werte.map((w) => (
          <span key={w.rang} className={w.zielrang ? "ziel" : undefined}>
            Rang {w.rang}
          </span>
        ))}
      </div>
    </>
  );
}

function AngebotKarte({
  a,
  u,
  an,
  vorschlag,
  art,
  laufzeit,
  kannVerwalten,
  onWaehlen,
  onArt,
  onLaufzeit,
  bonusSkala,
}: {
  a: SterneAngebotKarte;
  u: SterneUebersicht;
  an: boolean;
  vorschlag: boolean;
  art: SponsorVertragsart;
  laufzeit: 1 | 2 | 3;
  kannVerwalten: boolean;
  onWaehlen: () => void;
  onArt: (art: SponsorVertragsart) => void;
  onLaufzeit: (l: 1 | 2 | 3) => void;
  /** Gemeinsame Skala der Balken „mindestens / im Schnitt / höchstens“ ueber alle Karten. */
  bonusSkala: number;
}) {
  const p = a.profil;
  const x = a.arten.find((k) => k.art === art) ?? a.arten.find((k) => k.verfuegbar)!;
  const fest = x.art === "fest";
  const unten = x.art === "fest" ? "jeder Rang zahlt gleich" : x.art === "leistung" ? `höchstens ${a.konditionen.deckel} Plätze rauf oder runter` : `nie unter ${zahlDe(x.garantie, 1)} C`;
  const bonus = a.ziel?.zielMax ?? 0;
  const planFest = Math.round((x.garantie + a.treueJahr1) * 10) / 10;
  const info = (
    <ZielInfo titel={a.ziel ? "So zählt das Ziel" : "Dieses Angebot"} absaetze={a.ziel ? zielInfoAbsaetze(a.ziel, p.warum) : [p.warum]} />
  );
  return (
    <article className={`st-karte st-angebot ${p.hausfarbe}${an ? " gewaehlt" : ""}`} data-testid={`st-angebot-${p.stufe}`}>
      <div className="st-ak">
        <SponsorWappenBild quelle={{ sponsorParentBrandId: a.parentId, name: a.markeName }} name={a.markeName} />
        <div className="st-ak-text">
          <h3 title={a.markeName}>{a.markeName}</h3>
          <div className="st-stufe">
            <SterneZeile n={p.sterne} /> {u.sterneTabelle[p.sterne - 1]?.label}
            {p.form ? (
              <span className={`st-form ${p.form}`} data-testid="st-form">
                {p.typ ? SPONSOR_TYP_LABEL[p.typ] : FORM_LABEL[p.form]}
              </span>
            ) : null}
            <span className="st-slot">{p.los ? losLabel(p.sterne, u.ruf.stufe) : STUFE_LABEL[p.stufe]}</span>
          </div>
        </div>
      </div>
      <div className="st-marken">
        <span className={`st-pille farbe ${p.hausfarbe}`}>Hausfarbe {p.hausfarbe.toUpperCase()}</span>
        <span className="st-pille">achtet auf {BLICK_LABEL[p.blick]}</span>
        {a.vorstandBereich ? (
          <span className={`st-pille vorstand${a.vorstandBereich.passt ? " passt" : ""}`} data-testid="st-vorstand-passung">
            {a.vorstandBereich.passt ? "passt zum Vorstandsziel" : `Vorstand will ${a.vorstandBereich.name}`}
          </span>
        ) : null}
      </div>
      {u.ohneRang ? (
        <div className="st-geld st-zwei" data-testid="st-geld-zwei">
          <div>
            <span className="st-gk">Fest je Saison</span>
            <span className="gross bc-t">
              {zahlDe(x.garantie, 1)}
              <small>C</small>
            </span>
            <span className="je bc-t">{zahlDe(x.garantie / u.spieltage, 2)} C je Spieltag</span>
          </div>
          <div className="bonus">
            <span className="st-gk">Bonus bis zu</span>
            <span className="gross bc-t">
              {bonus > 0 ? `+${zahlDe(bonus, 1)}` : "0"}
              <small>C</small>
            </span>
            <span className="je bc-t">{bonus > 0 ? "am Saisonende" : "kein Sonderziel"}</span>
          </div>
          <BonusBalken fest={x.garantie} bonus={bonus} schnitt={x.garantie + a.planQuote * bonus} skala={bonusSkala} />
        </div>
      ) : (
        <div className="st-geld">
          <div className="zeile">
            <span className="st-gk">{fest ? "Sicher je Saison" : "Erwartung je Saison"}</span>
            <span className="je bc-t">
              {fest ? `${zahlDe(x.garantie / u.spieltage, 2)} C je Spieltag` : `Garantie ${zahlDe(x.garantie / u.spieltage, 2)} C je Spieltag`}
            </span>
          </div>
          <div className="zeile">
            <span className="gross bc-t">
              {zahlDe(fest ? x.garantie : x.erwartung, 1)}
              <small>C</small>
            </span>
            <span className="je bc-t">{fest ? "ohne Wenn und Aber" : `${zahlDe(x.garantie, 1)} bis ${zahlDe(x.maximum, 1)} C`}</span>
          </div>
          <Spanne garantie={x.garantie} erwartung={x.erwartung} maximum={x.maximum} skala={u.skalaMax} />
        </div>
      )}
      {u.ohneRang ? null : (
      <div className="st-arten" role="radiogroup" aria-label="Vertragsart">
        {a.arten.map((k) => (
          <button
            key={k.art}
            type="button"
            role="radio"
            aria-checked={k.art === x.art}
            disabled={!k.verfuegbar}
            className={`st-art${k.art === x.art ? " an" : ""}${k.verfuegbar ? "" : " aus"}`}
            onClick={() => k.verfuegbar && onArt(k.art)}
          >
            <b>{ART_LABEL[k.art]}</b>
            <span>{k.kurz}</span>
          </button>
        ))}
      </div>
      )}
      {u.ohneRang ? (
        <div className="st-zielblock" data-testid="st-ohne-rang">
          <div className="kopf">
            <span className="st-gk">Dein Ziel</span>
            {info}
          </div>
          {a.ziel ? (
            <>
              <p className="st-zielsatz">{mitFarbwort(a.ziel.aufgabe)}</p>
              <p className="st-stand">{a.ziel.standSatz}</p>
              {a.ziel.staffelSatz ? <p className="st-staffel">{a.ziel.staffelSatz}</p> : null}
              <ZielLeiterListe z={a.ziel} />
            </>
          ) : (
            <p className="st-zielsatz">Kein Ziel und keine Auflagen.</p>
          )}
        </div>
      ) : (
        <div className="st-wenn">
          <div className="kopf">
            <span className="st-gk">Wenn du Rang … wirst</span>
            <span className="st-leise">{unten}</span>
          </div>
          <Balken werte={x.balken} skala={u.skalaMax} />
        </div>
      )}
      <div className="st-bed">
        {u.ohneRang ? (
          <div>
            <b>Farben</b>
            <span>Farb-Partner zahlt zusätzlich, nach Farbpunkten</span>
          </div>
        ) : (
          <div>
            <b>Ziel</b>
            <span className="umbruch" data-testid="st-ziel-zeile">
              {a.ziel ? (
                <>
                  {mitFarbwort(a.ziel.aufgabe)} {info}
                  <small>{a.ziel.standSatz}</small>
                  <ZielLeiterListe z={a.ziel} quer />
                </>
              ) : (
                <>keines, keine Auflagen {info}</>
              )}
            </span>
          </div>
        )}
        <div>
          <b>Laufzeit</b>
          <span className="st-lauf">
            {p.laufzeiten.map((l) => (
              <button key={l} type="button" className={l === laufzeit ? "an" : undefined} onClick={() => onLaufzeit(l)} aria-pressed={l === laufzeit}>
                {l}
              </button>
            ))}
            <em>Saison{laufzeit > 1 ? "s" : ""}</em>
          </span>
        </div>
        <div>
          <b>Treue</b>
          <span className="umbruch">{a.zeilen.treue}</span>
        </div>
        <div>
          <b>Termine</b>
          <span className="umbruch">{a.zeilen.termine}</span>
        </div>
      </div>
      <div className="st-fuss">
        <span className="warum" data-testid="st-vorstand-plant">
          Der Vorstand plant mit <b className="bc-t">{zahlDe(planFest, 1)} C</b>.
        </span>
        <button type="button" className={`st-knopf${an ? " haupt" : ""}`} onClick={onWaehlen} disabled={!kannVerwalten && !an}>
          {an ? (vorschlag ? "Vorschlag" : "Ausgewählt") : "Wählen"}
        </button>
      </div>
    </article>
  );
}

function RufPanel({ u }: { u: SterneUebersicht }) {
  const teile = u.ruf.saison1
    ? [...u.ruf.teile, { key: "erfolg", gewicht: 0, wert: 0 }, { key: "werbewert", gewicht: 0, wert: 0 }, { key: "ruhm", gewicht: 0, wert: 0 }]
    : u.ruf.teile;
  // Nach dem Draft hat jede Farbe einen Kader-Platz (wie in der Farb-Karte).
  const hatKader = u.farben.some((f) => f.kaderRang != null);
  const label: Record<string, string> = { beliebtheit: "Beliebtheit", ambition: "Ambition", erfolg: "Erfolg der Vorsaison", werbewert: "Werbewert des Kaders", ruhm: "Ruhm", verlaesslichkeit: "Verlässlichkeit" };
  return (
    <section className="st-karte">
      <header>
        <h2>Dein Sponsor-Ruf</h2>
        <span className="st-gk">bestimmt, welche Sterne anklopfen</span>
      </header>
      <div className="st-inh">
        <div className="st-ruf">
          <div className="zahl">
            <b className="bc-t">{u.ruf.wert}</b>
            <small>von 100</small>
          </div>
          <div>
            {teile.map((t) => (
              <div key={t.key} className={`st-mess${t.gewicht === 0 ? " spaeter" : ""}`}>
                <span>
                  {label[t.key]}
                  {t.gewicht > 0 ? <small> {Math.round(t.gewicht * 100)} %</small> : null}
                </span>
                <i>
                  <u style={{ width: `${t.wert}%` }} />
                </i>
                <em className="bc-t">{t.gewicht === 0 ? "ab S2" : u.ruf.saison1 ? zahlDe(t.wert / 10, 1) : Math.round(t.wert)}</em>
              </div>
            ))}
          </div>
        </div>
        <p className="st-hinweis">
          {u.ruf.saison1 ? (
            <>
              {hatKader ? "In Saison 1 gibt es noch keine Vorsaison" : "Vor dem Draft gibt es keinen Kader und keinen Rang"}: der Ruf kommt allein aus der <b>Philosophie deines Teams</b> (Team-Werte plus Anpassung deines GM).{" "}
            </>
          ) : (
            <>Der Ruf mischt Erfolg, Werbewert deiner Spieler, Beliebtheit, Ruhm und Verlässlichkeit gegenüber Sponsoren. </>
          )}
          Ruf {u.ruf.wert} ist <b>Platz {u.ruf.platz} der Liga = Stufe {u.ruf.stufe}</b>:{" "}
          {u.losRegel
            ? "die drei Angebote werden ausgelost, je höher der Ruf, desto öfter klopfen große Marken an."
            : "du bekommst ein sicheres Angebot, eines auf deiner Höhe und einen Griff nach oben."}
        </p>
        {u.losRegel ? (
          <p className="st-hinweis" data-testid="st-los-chancen">
            Chance je Angebot:{" "}
            {STERNE_LISTE.map((s) => (
              <span key={s}>
                {s > 1 ? " · " : ""}
                {s === 1 ? "1 Stern" : `${s} Sterne`} <b>{SPONSOR_LOS_CHANCEN[u.ruf.stufe][s - 1]} %</b>
              </span>
            ))}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function FarbPanel({
  u,
  hausfarbe,
  zweite,
  setZweite,
  fussLinks,
  fussRechts,
  aenderbar,
}: {
  u: SterneUebersicht;
  hausfarbe: SponsorFarbe | null;
  zweite: SponsorFarbe | null;
  setZweite?: (f: SponsorFarbe) => void;
  fussLinks?: ReactNode;
  fussRechts?: ReactNode;
  aenderbar: boolean;
}) {
  const sortiert = [...u.farben].sort((a, b) => a.rang - b.rang);
  const topf = u.farben[0]?.topf ?? 0;
  return (
    <section className="st-karte">
      <header>
        <h2>Farb-Partner</h2>
        <span className="st-gk">Hausfarbe + eine freie Farbe</span>
      </header>
      <div className="st-inh">
        <p className="st-hinweis">
          Jede Farbe hat fünf Disziplinen. Je Farbe liegen <b>{zahlDe(topf, 0)} C</b> im Topf der Liga; die Teams mit dieser Farbe im Vertrag teilen ihn am Saisonende nach ihren{" "}
          <b>Farbpunkten</b> (Punkte aus diesen fünf Disziplinen): 40 / 25 / 15 / 10 / 5 / 5 %.
        </p>
        {sortiert.map((f) => {
          const rolle = f.farbe === hausfarbe ? "hausfarbe" : f.farbe === zweite ? "frei" : null;
          return (
            <button
              key={f.farbe}
              type="button"
              className={`st-farbzeile ${f.farbe}${rolle === "hausfarbe" ? " fix" : rolle === "frei" ? " frei" : ""}`}
              onClick={() => aenderbar && setZweite && f.farbe !== hausfarbe && setZweite(f.farbe)}
              disabled={!aenderbar || f.farbe === hausfarbe}
            >
              <span className="kz">
                {f.farbe.toUpperCase()}
                <small>{FARB_LABEL[f.farbe]}</small>
              </span>
              <span className="mitte">
                <b>
                  Philosophie {zahlDe(f.philosophieWert, 1).replace(/,0$/, "")} · Platz {f.philosophieRang} der Liga
                  {f.kaderRang != null ? ` · Kader Platz ${f.kaderRang}` : ""}
                </b>
                <span>{f.disziplinen}</span>
                <i>
                  <u style={{ width: `${Math.max(4, 100 - ((f.rang - 1) / Math.max(1, f.ligaGroesse - 1)) * 100)}%` }} />
                </i>
              </span>
              <span className="re">
                <b className="bc-t">≈ {zahlDe(f.betrag, 1)} C</b>
                <span className={`wahl${rolle ? "" : " offen"}`}>{rolle === "hausfarbe" ? "Hausfarbe" : rolle === "frei" ? "frei gewählt" : "wählbar"}</span>
              </span>
            </button>
          );
        })}
        <p className="st-hinweis">
          Die <b>Hausfarbe</b> bringt der Sponsor mit. Die zweite Farbe wählst du; {u.farben[0]?.kaderRang == null ? <>vor dem Draft zählt nur die Philosophie, danach </> : <>es </>}
          zählt die Mischung 40 % Philosophie, 60 % Kader. „≈“ ist die Auszahlung bei diesem Liga-Platz.
        </p>
        {fussLinks || fussRechts ? (
          <div className="st-farbfuss">
            <span className="st-leise">{fussLinks}</span>
            <span className="st-knoepfe">{fussRechts}</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function AngeboteAnsicht(
  props: SponsorenSterneProps & {
    gewaehlt: string | null;
    setGewaehlt: (id: string) => void;
    selbstGewaehlt: boolean;
    artVon: (a: SterneAngebotKarte) => SponsorVertragsart;
    setArt: (id: string, art: SponsorVertragsart) => void;
    laufzeitVon: (a: SterneAngebotKarte) => 1 | 2 | 3;
    setLaufzeit: (id: string, l: 1 | 2 | 3) => void;
    hausfarbe: SponsorFarbe | null;
    zweite: SponsorFarbe | null;
    setZweite: (f: SponsorFarbe) => void;
    onDetail: () => void;
  },
) {
  const { u, gewaehlt } = props;
  const karte = u.angebote.find((a) => a.offerId === gewaehlt) ?? null;
  const busy = props.beschaeftigt != null;
  const bonusSkala = Math.max(1, ...u.angebote.map((a) => Math.max(0, ...a.arten.map((x) => x.garantie)) + (a.ziel?.zielMax ?? 0)));
  if (u.angebote.length === 0) {
    return (
      <div className="st-sicht st-v-angebote leer">
        <section className={`st-karte st-leerkarte${!u.vertrag && u.wartetAufDraft ? " wartet" : ""}`}>
          <header>
            <h2 data-testid="sponsor-leer-titel">{u.vertrag ? `Unter Vertrag: ${u.vertrag.markeName}` : u.wartetAufDraft ? "Angebote kommen nach dem Draft" : "Keine Angebote"}</h2>
          </header>
          <div className="st-inh">
            <p className="st-hinweis">
              {u.vertrag ? (
                <>
                  Dein Vertrag läuft noch {u.vertrag.restSaisons} Saison{u.vertrag.restSaisons > 1 ? "s" : ""} (Jahr {u.vertrag.jahr} von {u.vertrag.laufzeit}). Neue Angebote mit Sternen klopfen an, sobald
                  er ausläuft; bis dahin bestimmt dein Ruf, welche Stufe dann kommt.
                  {u.vertrag.altVertrag ? " Dieser Vertrag stammt aus der Saison vor den Sternen und rechnet bis zu seinem Ende nach der alten Topf-Regel." : ""}
                </>
              ) : u.wartetAufDraft ? (
                <>
                  Die Sponsoren wollen erst deinen Kader sehen. Nach dem Draft liegen hier drei Angebote, mit Zielen, die zu deinen Spielern passen. Bis dahin rechnet der Vorstand mit dem erwarteten
                  Sponsorbetrag, du kannst also normal weitermachen.
                </>
              ) : (
                <>Für diese Saison liegen keine Angebote vor.</>
              )}
            </p>
            {!u.vertrag && u.wartetAufDraft ? null : (
              <button type="button" className="st-knopf" onClick={props.onDetail}>
                Vertrag im Detail
              </button>
            )}
          </div>
        </section>
        <div className="st-rechts">
          <RufPanel u={u} />
          <FarbPanel u={u} hausfarbe={props.hausfarbe} zweite={props.zweite} aenderbar={false} />
        </div>
      </div>
    );
  }
  const zusammenfassung = karte ? `${karte.markeName} · ${ART_LABEL[props.artVon(karte)]} · ${props.laufzeitVon(karte)} Saison${props.laufzeitVon(karte) > 1 ? "s" : ""} · ${props.hausfarbe?.toUpperCase() ?? ""} + ${props.zweite?.toUpperCase() ?? ""}` : "Wähle ein Angebot";
  return (
    <div className="st-sicht st-v-angebote" data-testid="sponsor-angebote">
      {/* Nur die Karten: das Tutorial stellt seine Sprechblase daneben, nicht auf die linke Karte. */}
      <div className="st-karten" data-testid="sponsor-karten">
      {u.angebote.map((a) => (
        <AngebotKarte
          key={a.offerId}
          a={a}
          u={u}
          an={a.offerId === gewaehlt}
          vorschlag={!props.selbstGewaehlt && a.offerId === gewaehlt}
          art={props.artVon(a)}
          laufzeit={props.laufzeitVon(a)}
          kannVerwalten={props.kannVerwalten}
          bonusSkala={bonusSkala}
          onWaehlen={() => props.setGewaehlt(a.offerId)}
          onArt={(art) => {
            props.setGewaehlt(a.offerId);
            props.setArt(a.offerId, art);
          }}
          onLaufzeit={(l) => {
            props.setGewaehlt(a.offerId);
            props.setLaufzeit(a.offerId, l);
          }}
        />
      ))}
      </div>
      <div className="st-rechts">
        <RufPanel u={u} />
        <FarbPanel
          u={u}
          hausfarbe={props.hausfarbe}
          zweite={props.zweite}
          setZweite={props.setZweite}
          aenderbar={props.kannVerwalten}
          fussLinks={zusammenfassung}
          fussRechts={
            <>
              <button
                type="button"
                className="st-knopf"
                disabled={!props.kannVerwalten || busy || !u.kiWahl}
                title="Die KI wählt nach denselben Regeln wie für KI-Teams (Marke, Vertragsart, Laufzeit, zweite Farbe)"
                onClick={() => u.kiWahl && props.onUnterschreiben(u.kiWahl.offerId)}
              >
                KI wählen lassen
              </button>
              <button
                type="button"
                className="st-knopf haupt"
                disabled={!props.kannVerwalten || busy || !karte}
                onClick={() =>
                  karte &&
                  props.onUnterschreiben(karte.offerId, {
                    vertragsart: props.artVon(karte),
                    laufzeit: props.laufzeitVon(karte),
                    farben: props.zweite ? [karte.profil.hausfarbe, props.zweite === karte.profil.hausfarbe ? (u.kiWahl?.farben[1] ?? "pow") : props.zweite] : undefined,
                  })
                }
              >
                {busy ? "Unterschreibe …" : "Unterschreiben"}
              </button>
            </>
          }
        />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────── Vertrag im Detail ──────────────────────────────────── */

/** Farb-Partner-Erwartung in C: die Summe der Beträge der Vertrags-Farben (wie auf der Farb-Karte), ohne Vertrag die der Hausfarbe. Eine Rechnung für alle Stellen. */
function farbErwartungVon(u: SterneUebersicht, hausfarbe: SponsorFarbe | null | undefined): number {
  const farben = u.vertrag?.farben ?? (hausfarbe ? [hausfarbe] : []);
  return Math.round(u.farben.filter((f) => farben.includes(f.farbe)).reduce((s, f) => s + f.betrag, 0) * 10) / 10;
}

function VertragAnsicht({ u, karte, art, setArt }: { u: SterneUebersicht; karte: SterneAngebotKarte | null; art: SponsorVertragsart | null; setArt: (art: SponsorVertragsart) => void }) {
  const v = u.vertrag;
  // Mit Vertrag: der Vertrag; sonst das ausgewaehlte Angebot mit der gewaehlten Art.
  const profil = v?.profil ?? karte?.profil ?? null;
  const name = v?.markeName ?? karte?.markeName ?? "–";
  const parentId = v?.parentId ?? karte?.parentId ?? null;
  const aktArt: SponsorVertragsart = v?.art ?? art ?? karte?.vorschlagArt ?? "leistung";
  const n = u.ruf.ligaGroesse;
  const zielrang = v?.zielrang ?? karte?.zielrang ?? Math.round((n + 1) / 2);
  const raenge: Array<{ rang: number; betrag: number; vergleich: number | null }> = v
    ? v.raenge
    : karte
      ? (karte.alleRaenge[aktArt] ?? []).map((b, i) => {
          const andere = karte.profil.arten.find((a) => a !== aktArt);
          return { rang: i + 1, betrag: b, vergleich: andere ? karte.alleRaenge[andere]?.[i] ?? null : null };
        })
      : [];
  const vergleichArt = v ? v.vergleichArt : karte?.profil.arten.find((a) => a !== aktArt) ?? null;
  const ka = karte?.arten.find((x) => x.art === aktArt);
  const garantie = v?.garantie ?? ka?.garantie ?? 0;
  const erwartung = v?.erwartung ?? ka?.erwartung ?? 0;
  const maximum = v?.maximum ?? ka?.maximum ?? 0;
  const marken = v?.marken ?? karte?.marken ?? [];
  const skala = Math.max(10, ...raenge.map((r) => Math.max(r.betrag, r.vergleich ?? 0)));
  const zielHier = v ? u.ziel : karte?.ziel ?? null;
  if (!profil && !v) {
    return (
      <div className="st-sicht st-v-vertrag">
        <section className="st-karte">
          <div className="st-inh">
            <p className="st-hinweis">Wähle auf „Angebote“ eine Marke, dann siehst du hier ihren Vertrag im Detail.</p>
          </div>
        </section>
      </div>
    );
  }
  const markenBoxen = u.ohneRang
    ? [{ titel: "Sonderziele", haupt: `bis +${zahlDe((profil?.zielMax ?? 0) + (profil?.termine ?? 0) * 1.5, 1)} C`, text: "am Saisonende" }]
    : aktArt === "praemie"
      ? marken.map((m) => ({ titel: `${m.name === "Ueberraschung" ? "Überraschung" : m.name} · Trefferquote ${Math.round(m.quote * 100)} %`, haupt: m.rang === 1 ? "Meister:" : `Rang ${m.rang} oder besser:`, text: `+${zahlDe(m.betrag, 1)} C` }))
      : aktArt === "leistung"
        ? [{ titel: `Platzgeld · Zielrang ${zielrang}`, haupt: `±${zahlDe(karte?.konditionen.jePlatz ?? (maximum - garantie) / 8, 1)} C je Platz`, text: `höchstens ${karte?.konditionen.deckel ?? 4} Plätze rauf oder runter` }]
        : [{ titel: "Festvertrag", haupt: "Jeder Rang zahlt gleich", text: "kein Rangteil, kein Risiko" }];
  return (
    <div className="st-sicht st-v-vertrag">
      <section className={`st-karte st-vertrag ${profil?.hausfarbe ?? ""}`}>
        <div className="st-vkopf">
          <SponsorWappenBild quelle={{ sponsorParentBrandId: parentId, name }} name={name} />
          <div className="st-ak-text">
            <h3>{name}</h3>
            <div className="st-stufe">
              {profil ? (
                <>
                  <SterneZeile n={profil.sterne} groesse="gross" /> {u.sterneTabelle[profil.sterne - 1]?.label}
                  <span className={`st-pille farbe ${profil.hausfarbe}`}>Hausfarbe {profil.hausfarbe.toUpperCase()}</span>
                  <span className="st-pille">achtet auf {BLICK_LABEL[profil.blick]}</span>
                </>
              ) : (
                <span className="st-pille">Vertrag aus der Topf-Saison (ohne Sterne)</span>
              )}
            </div>
          </div>
          {u.ohneRang ? null : (
          <div className="st-schalter">
            {(["fest", "leistung", "praemie"] as const).map((a) => {
              const verf = profil ? profil.arten.includes(a) : a === aktArt;
              const x = karte?.arten.find((k) => k.art === a);
              return (
                <button key={a} type="button" disabled={!verf || Boolean(v)} className={`st-art${a === aktArt ? " an" : ""}${verf ? "" : " aus"}`} onClick={() => verf && !v && setArt(a)}>
                  <b>{ART_LABEL[a]}</b>
                  <span>{!verf ? "nicht im Angebot" : x ? `${zahlDe(x.garantie, 1)} bis ${zahlDe(x.maximum, 1)} C` : a === aktArt ? "dein Vertrag" : ""}</span>
                </button>
              );
            })}
          </div>
          )}
        </div>
        <div className="st-inh">
          {u.ohneRang ? (
            <div className="st-drei" data-testid="st-ohne-rang-drei">
              <div className="st-kz3">
                <span className="st-gk">1 · Sockel</span>
                <b className="bc-t">
                  {zahlDe(garantie, 1)}
                  <small>C</small>
                </b>
                <span>je Spieltag {zahlDe(garantie / u.spieltage, 2)} C</span>
              </div>
              <div className="st-kz3 hell">
                <span className="st-gk">2 · Sonderziele</span>
                <b className="bc-t">
                  bis +{zahlDe((profil?.zielMax ?? 0) + (profil?.termine ?? 0) * 1.5, 1)}
                  <small>C</small>
                </b>
                <span>Marken-Ziel und Termine</span>
              </div>
              <div className="st-kz3">
                <span className="st-gk">3 · Farb-Partner</span>
                <b className="bc-t">
                  ≈ +{zahlDe(farbErwartungVon(u, profil?.hausfarbe), 1)}
                  <small>C</small>
                </b>
                <span>{v ? `${v.farben.map((f) => f.toUpperCase()).join(" + ")}, ` : ""}Schätzung nach eurer Farbstärke</span>
              </div>
            </div>
          ) : (
          <div className="st-drei">
            <div className="st-kz3">
              <span className="st-gk">{u.ohneRang ? "Sockel" : "Garantie"}</span>
              <b className="bc-t">
                {zahlDe(garantie, 1)}
                <small>C</small>
              </b>
              <span>{u.ohneRang ? "fester Betrag, je Spieltag" : "bekommst du auch als Letzter, je Spieltag"} {zahlDe(garantie / u.spieltage, 2)} C</span>
            </div>
            <div className="st-kz3 hell">
              <span className="st-gk">Plan bei Erwartung</span>
              <b className="bc-t">
                {zahlDe(erwartung, 1)}
                <small>C</small>
              </b>
              <span>im Mittel, wenn du so spielst wie erwartet</span>
            </div>
            <div className="st-kz3">
              <span className="st-gk">Maximum</span>
              <b className="bc-t">
                {zahlDe(maximum, 1)}
                <small>C</small>
              </b>
              <span>bester Endrang, dazu Ziel und Farben</span>
            </div>
          </div>
          )}
          {u.ohneRang ? null : (
          <>
          <div className="st-legende">
            <span className="st-gk">Auszahlung je Endrang · {ART_LABEL[aktArt]}</span>
            <span>
              <i className={`fb ${profil?.hausfarbe ?? ""}`} /> {ART_LABEL[aktArt]}
            </span>
            {vergleichArt ? (
              <span>
                <i className="str" /> zum Vergleich: {ART_LABEL[vergleichArt]}
              </span>
            ) : null}
            <span>▮ Zielrang {zielrang}</span>
          </div>
          <div className="st-gross-chart">
            <div className="st-balken gross">
              {raenge.map((r) => (
                <div key={r.rang} className={`b${r.rang === zielrang ? " ziel" : ""}${r.rang > zielrang ? " unter" : ""}`}>
                  <div className="s" style={{ height: `${Math.max(1, (r.betrag / skala) * 100)}%` }}>
                    <span className="w bc-t">{zahlDe(r.betrag, 1)}</span>
                  </div>
                  {r.vergleich != null ? <i className="alt" style={{ bottom: `${(r.vergleich / skala) * 100}%` }} title={`${ART_LABEL[vergleichArt!]}: ${zahlDe(r.vergleich, 1)} C`} /> : null}
                </div>
              ))}
            </div>
            <div className="st-raenge">
              {raenge.map((r) => (
                <span key={r.rang} className={r.rang === zielrang ? "ziel" : undefined}>
                  {r.rang}
                </span>
              ))}
            </div>
          </div>
          </>
          )}
          {u.ohneRang ? (
            <div className="st-teile voll" data-testid="st-ohne-rang-ziele">
            <div className="st-teilzeilen">
              <div className="st-markenziel">
                <span className="nr">1</span>
                <span>
                  <b>
                    Marken-Ziel {zielHier ? <ZielInfo titel="So zählt das Ziel" absaetze={zielInfoAbsaetze(zielHier)} /> : null}
                  </b>
                  <small>{zielHier ? mitFarbwort(zielHier.aufgabe) : "keines, keine Auflagen"}</small>
                  {zielHier ? (
                    <small>
                      {zielHier.standSatz}
                      {v && !zielHier.kaderOffen ? ` Bei Abrechnung heute: +${zahlDe(zielHier.bonusHeute, 1)} C.` : ""}
                    </small>
                  ) : null}
                  {zielHier ? <ZielLeiterListe z={zielHier} quer /> : null}
                </span>
                <b className="bc-t">bis +{zahlDe(profil?.zielMax ?? 0, 1)} C</b>
              </div>
              <div>
                <span className="nr">2</span>
                <span>
                  <b>Sponsorentermine</b>
                  <small>{(profil?.termine ?? 0) === 0 ? "keine" : `${profil?.termine} je Saison: Spieler abstellen, wenn der Sponsor anfragt (Form −1)`}</small>
                </span>
                <b className="bc-t">bis +{zahlDe((profil?.termine ?? 0) * 1.5, 1)} C</b>
              </div>
              <div>
                <span className="nr">3</span>
                <span>
                  <b>Treuebonus</b>
                  <small>{profil ? (v ? treueText(profil) : karte?.zeilen.treue ?? treueText(profil)) : "kein Treuebonus bei dieser Marke"}</small>
                </span>
                <b className="bc-t">{v ? (v.treue > 0 ? `+${zahlDe(v.treue, 1)} C · Jahr ${v.jahr}/${v.laufzeit}` : `Jahr ${v.jahr} von ${v.laufzeit}`) : "ab dem 2. Jahr"}</b>
              </div>
              <div>
                <span className="nr">4</span>
                <span>
                  <b>Farb-Partner</b>
                  {u.farben
                    .filter((f) => (v ? v.farben.includes(f.farbe) : f.farbe === profil?.hausfarbe))
                    .map((f) => (
                      <small key={f.farbe}>
                        {f.label}: {f.disziplinen} · Platz {Math.round(f.rang)} von {f.ligaGroesse}, heute {zahlDe(f.betrag, 1)} C
                      </small>
                    ))}
                </span>
                <b className="bc-t">≈ +{zahlDe(farbErwartungVon(u, profil?.hausfarbe), 1)} C</b>
              </div>
            </div>
            </div>
          ) : (
          <div className="st-mstufen">
            <div className={`st-mstufe ${profil?.hausfarbe ?? ""}`}>
              <em>Garantie</em>
              <b className="bc-t">{C(garantie)}</b>
              <span>fest, je Spieltag gebucht</span>
            </div>
            {markenBoxen.map((m) => (
              <div key={m.titel} className={`st-mstufe ${profil?.hausfarbe ?? ""}`}>
                <em>{m.titel}</em>
                <b>{m.haupt}</b>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          )}
          <p className="st-hinweis">
            {u.ohneRang ? (
              <>Der Sockel steht fest und kommt je Spieltag. Sonderziele und Farb-Partner werden am Saisonende abgerechnet. Der Tabellenplatz zahlt nicht der Sponsor, sondern die Liga über die TV-Gelder.</>
            ) : u.eingefroren ? (
              <>Zielrang und Marken stehen seit dem Stichtag fest; gebucht wird genau das, was hier steht.</>
            ) : (
              <>
                Vor dem Stichtag stehen die Zahlen vorläufig (Zielrang aus deinem heutigen Erwartungsrang). Am <b>Stichtag</b> setzt der Sponsor Zielrang und Marken aus deinem
                Erwartungsrang neu; <b>die Garantie kommt je Spieltag</b>, Prämien, Ziel und Farben am Saisonende.
              </>
            )}
          </p>
        </div>
      </section>
      <div className="st-vr">
        <section className="st-karte">
          <header>
            <h2>Was die Sterne bedeuten</h2>
            <span className="st-gk">{profil ? `dein ${v ? "Vertrag" : "Angebot"}: ${profil.sterne} Sterne` : ""}</span>
          </header>
          <div className="st-inh">
            <table className="st-profil">
              <thead>
                <tr>
                  <th />
                  {u.sterneTabelle.map((s) => (
                    <th key={s.sterne} className={profil?.sterne === s.sterne ? "ich" : undefined}>
                      <SterneZeile n={s.sterne} groesse="klein" />
                      <b>{s.label}</b>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    [u.vertragsformen ? "Sponsorwert" : "Grundbetrag", (s: SterneUebersicht["sterneTabelle"][number]) => (s.faktor === 0 ? "±0" : `${s.faktor > 0 ? "+" : "−"}${Math.round(Math.abs(s.faktor) * 100)} %`)],
                    ...(u.ohneRang
                      ? []
                      : ([
                          ["Fest", (s) => s.fest],
                          ["Leistung", (s) => s.leistung],
                          ["Prämie", (s) => s.praemie],
                        ] as Array<[string, (s: SterneUebersicht["sterneTabelle"][number]) => string]>)),
                    ...(u.sponsorTypen ? [] : ([["Ziel-Bonus bis", (s) => (s.ziel > 0 ? `${u.vertragsformen ? zahlDe(s.ziel, 1) : s.ziel} C` : "kein Ziel")]] as Array<[string, (s: SterneUebersicht["sterneTabelle"][number]) => string]>)),
                    ["Laufzeit", (s) => s.laufzeit],
                    ["Treue 2. / 3. Jahr", (s) => s.treue],
                    ["Termine je Saison", (s) => String(s.termine)],
                  ] as Array<[string, (s: SterneUebersicht["sterneTabelle"][number]) => string]>
                ).map(([label, f]) => (
                  <tr key={label}>
                    <td>{label}</td>
                    {u.sterneTabelle.map((s) => (
                      <td key={s.sterne} className={`${profil?.sterne === s.sterne ? "ich" : ""}${f(s) === "nein" ? " stumm" : ""}`}>
                        {f(s)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="st-hinweis">
              {u.sponsorTypen
                ? `Sicher zahlt alles fest (untere Ligahälfte: Förderer mit kleinem Entwicklungsziel). Der Werbepartner zahlt nach deinen drei besten Werbegesichtern. Der Zielsponsor zahlt weniger fest und dafür einen Bonus für sein Ziel. ${u.sterneZaehlenMehr ? "Mehr Sterne bringen deutlich mehr Geld." : "Die Sterne ändern das Geld nur wenig."}`
                : u.sponsorMix
                ? `Vom Sponsorengeld sind rund 60 % Sockel für alle Klubs deiner Liga, rund 30 % hängen am Marketing-Wert (Beliebtheit) und rund 10 % am Sponsorziel. Sicher bindet weniger ans Ziel, Risiko mehr. Mehr Sterne: schwereres Ziel und ${u.sterneZaehlenMehr ? "deutlich" : "etwas"} mehr Geld.`
                : u.vertragsformen
                ? "Mehr Sterne: mehr Geld und ein schwereres Ziel. Sicher, Ausgewogen oder Risiko sagt, wie viel davon fest ist. Die Bonus-Zeile zeigt „Ausgewogen“."
                : u.ohneRang
                ? "Jeder Vertrag ist ein Sockel-Vertrag, Platzgeld und Prämien nach Rang gibt es nicht mehr. Sterne verteilen den Liga-Topf nur um: die Summe der Liga bleibt gleich."
                : "* Nationale Marken bieten Leistung und dazu je nach Blick Fest oder Prämie. Sterne verteilen den Liga-Topf nur um: die Summe der Liga bleibt gleich."}
            </p>
          </div>
        </section>
        <section className="st-karte">
          <header>
            <h2>Warum dieses Angebot</h2>
            <span className="st-gk">{name} schaut auf</span>
          </header>
          <div className="st-inh">
            {u.ruf.teile.map((t) => (
              <div key={t.key} className="st-mess">
                <span>{t.key === "beliebtheit" ? "Beliebtheit" : t.key === "ambition" ? "Ambition" : t.key === "erfolg" ? "Erfolg" : t.key === "werbewert" ? "Werbewert" : t.key === "ruhm" ? "Ruhm" : "Verlässlichkeit"}</span>
                <i>
                  <u style={{ width: `${t.wert}%` }} />
                </i>
                <em className="bc-t">{u.ruf.saison1 ? zahlDe(t.wert / 10, 1) : Math.round(t.wert)}</em>
              </div>
            ))}
            {profil ? (
              <div className={`st-mess farbe ${profil.hausfarbe}`}>
                <span>Farbe {profil.hausfarbe.toUpperCase()}</span>
                <i>
                  <u style={{ width: `${Math.max(4, 100 - (((u.farben.find((f) => f.farbe === profil.hausfarbe)?.rang ?? n) - 1) / Math.max(1, n - 1)) * 100)}%` }} />
                </i>
                <em className="bc-t">
                  {Math.round(u.farben.find((f) => f.farbe === profil.hausfarbe)?.rang ?? n)}/{n}
                </em>
              </div>
            ) : null}
            <p className="st-hinweis">{profil?.warum}</p>
          </div>
        </section>
        <section className="st-karte">
          <header>
            <h2>Was der Vorstand einplant</h2>
            <span className="st-gk">für Transfers und Gehälter</span>
          </header>
          <div className="st-inh st-rechnung">
            <div>
              <span>Garantie (fest eingeplant)</span>
              <b className="bc-t">{C(garantie + (v?.treue ?? 0))}</b>
            </div>
            {u.ohneRang ? null : (
              <div>
                <span>
                  {aktArt === "praemie" ? "Prämien-Marken" : aktArt === "leistung" ? "Platzgeld" : "Rangteil"}
                  <small>erst wenn erreicht</small>
                </span>
                <b className="bc-t">0 bis {zahlDe(Math.max(0, maximum - garantie), 1)} C</b>
              </div>
            )}
            <div>
              <span>
                Sponsorziel<small>erst wenn erreicht</small>
              </span>
              <b className="bc-t">0 bis {zahlDe(profil?.zielMax ?? 0, 1)} C</b>
            </div>
            <div>
              <span>
                Farb-Partner<small>{u.ohneRang ? "Plan: Mittel je Klub der Liga, am Saisonende" : "Plan, am Saisonende"}</small>
              </span>
              <b className="bc-t">≈ {zahlDe(u.vorstand?.farbe ?? (4 * (u.farben[0]?.topf ?? 0)) / n, 1)} C</b>
            </div>
            <div>
              <span>
                Sponsorentermine<small>bei Zusage</small>
              </span>
              <b className="bc-t">bis {zahlDe((profil?.termine ?? 0) * 1.5, 1)} C</b>
            </div>
            <p className="st-hinweis">
              {u.ohneRang
                ? "Der Vorstand plant den ganzen Sockel ein. Sonderziele und Farb-Partner zählen erst, wenn sie erreicht sind."
                : "Mit Fest plant der Vorstand den ganzen Betrag ein, mit Prämie nur die Garantie. Das ist der Preis für die Chance nach oben."}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────── Ziele und Praemien ─────────────────────────────────── */

function Fortschritt({ z, liga }: { z: NonNullable<SterneUebersicht["ziel"]>; liga?: number }) {
  // Achse von Start (bzw. Null-Wert) bis Ziel; Plaetze laufen rueckwaerts (kleiner ist besser).
  // Ab diesem Wert gibt es nichts: derselbe wie auf der Leiter (mit Vertragsform schon unter der halben Strecke).
  const nichts = z.leiter?.nichts.wert ?? z.nullWert;
  const links = z.kleinerBesser ? nichts : Math.min(z.nullWert, z.start, z.stand);
  const rechts = z.kleinerBesser ? z.ziel : Math.max(z.ziel, z.stand, z.prognose);
  const pos = (x: number) => `${Math.max(0, Math.min(100, ((x - links) / (rechts - links || 1)) * 100))}%`;
  const fmt = (x: number) => (z.kleinerBesser ? `Platz ${Math.round(x)}` : ZIEL_EINHEIT_ZAHL(x));
  // Liegen "heute" und "Ziel" nahe beieinander (oder gleich), rutscht "heute" links neben die Ziel-Beschriftung, statt sie zu ueberdecken.
  const prozent = (x: number) => Math.max(0, Math.min(100, ((x - links) / (rechts - links || 1)) * 100));
  const nahe = Math.abs(prozent(z.stand) - prozent(z.ziel)) < 24;
  return (
    <div className="st-fort" aria-label={`${z.einheit}: Stand ${fmt(z.stand)}, Ziel ${fmt(z.ziel)}`}>
      <div className="bahn">
        <u style={{ width: pos(z.stand) }} />
        {z.prognose !== z.stand ? <s style={{ left: pos(Math.min(z.stand, z.prognose)), width: `calc(${pos(Math.max(z.stand, z.prognose))} - ${pos(Math.min(z.stand, z.prognose))})` }} /> : null}
      </div>
      <i className="m" style={{ left: pos(z.stand) }} />
      <i className="m prog" style={{ left: pos(z.prognose) }} />
      <i className="m zielm" style={{ left: pos(z.ziel) }} />
      <span className={nahe ? "o nahe" : "o"} style={{ left: nahe ? pos(z.stand) : `clamp(3.4em, ${pos(z.stand)}, calc(100% - 3.4em))` }}>
        <small>heute</small>
        {fmt(z.stand)}
        {z.kleinerBesser && liga && z.typ !== "aushaengeschild" ? ` von ${liga}` : ""}
      </span>
      <span className="o r0" style={{ left: pos(z.ziel) }}>
        <small>Ziel</small>
        {fmt(z.ziel)}
      </span>
      <span className="u l0" style={{ left: "0%" }}>
        {z.kleinerBesser ? `nichts ab ${fmt(nichts)}` : `Start ${fmt(z.start)}`}
      </span>
      <span className="u r0 gold" style={{ left: "100%" }}>
        Prognose Saisonende {fmt(z.prognose)}
      </span>
    </div>
  );
}

function ZielKarte({ u, onOeffne }: { u: SterneUebersicht; onOeffne?: (a: string) => void }) {
  const z = u.ziel;
  const v = u.vertrag;
  if (!z) {
    return (
      <section className="st-karte st-ziel">
        <header>
          <h2>Sponsorziel{v ? ` von ${v.markeName}` : ""}</h2>
          {v ? null : <span className="st-gk">anteilig, kein Abzug bei Verfehlen</span>}
        </header>
        <div className="st-inh">
          <p className="st-aufgabe">{v ? (v.profil ? (v.profil.sterne === 1 ? "Kein Ziel: eine lokale Marke stellt keine Auflagen." : "Kein Ziel: dieser Vertrag stellt keine Auflagen.") : "Dieser Vertrag stammt aus der Topf-Saison und hat kein Sterne-Ziel.") : "Noch kein Vertrag."}</p>
        </div>
      </section>
    );
  }
  const n = u.spieltage;
  const verlauf = Array.from({ length: n }, (_, i) => z.verlauf.find((e) => e.spieltag === i + 1)?.wert ?? null);
  const werte = verlauf.filter((x): x is number => x != null);
  const hoch = Math.max(z.ziel, ...werte, 1);
  const tief = z.kleinerBesser ? 0 : Math.min(0, ...werte);
  // Bei Plätzen reicht die Achse bis zum schlechtesten gezeigten Platz, sonst lägen Säulen wie "17" unter einer Achse, die bei 10 endet.
  const schlechtester = z.kleinerBesser ? Math.max(0, ...werte) : 0;
  const nichts = z.leiter?.nichts.wert ?? z.nullWert;
  const unten = schlechtester >= nichts ? schlechtester + 2 : nichts;
  const h = (x: number) => (z.kleinerBesser ? ((unten - x) / Math.max(1, unten - 1)) * 100 : ((x - tief) / Math.max(1e-9, hoch - tief)) * 100);
  // Säulenfarbe wie die Abrechnung: grün = Ziel erreicht, gelb = Teilprämie, rot = an diesem Spieltag gäbe es nichts.
  const standZumZiel = (x: number) => {
    const erreicht = z.kleinerBesser ? x <= z.ziel : x >= z.ziel;
    if (erreicht) return "voll";
    return (z.kleinerBesser ? x < nichts : x > nichts) ? "teil" : "leer";
  };
  /* Achsenmarken: so steht auch bei wenigen Spieltagen eine lesbare Skala in der Fläche. Bei „Platz“ gilt: Platz 1 oben, das Ziel, die Mitte dazwischen
     und unten der Platz, ab dem es nichts mehr gibt; sonst null, Mitte und Spitze. Marken, die näher als 9 % beieinander liegen, entfallen. */
  const rohMarken = z.kleinerBesser
    ? [1, Math.round(z.ziel), Math.round(nichts), Math.round(unten), Math.round((z.ziel + nichts) / 2)]
    : [tief, (tief + hoch) / 2, hoch].map((t) => Math.round(t));
  const achsenMarken = Array.from(new Set(rohMarken)).reduce<number[]>((acc, t) => (acc.every((a) => Math.abs(h(a) - h(t)) >= 9) ? [...acc, t] : acc), []);
  return (
    <section className="st-karte st-ziel">
      <header>
        <h2>Sponsorziel von {v?.markeName}</h2>
        <span className="st-gk">
          bis +{zahlDe(z.zielMax, 0)} C am Saisonende <ZielInfo titel="So zählt das Ziel" absaetze={zielInfoAbsaetze(z, z.woSehen)} />
        </span>
      </header>
      <div className="st-inh">
        <p className="st-aufgabe">{mitFarbwort(z.aufgabe)}</p>
        <p className="st-stand gross" data-testid="st-stand">
          {z.standSatz}
          {u.gebuchteSpieltage > 0 ? ` Stand nach Spieltag ${u.gebuchteSpieltage}.` : ""}
          {z.naechsteStufe ? <b> {z.naechsteStufe}</b> : null}
        </p>
        <ZielLeiterListe z={z} quer />
        <p className="st-einfluss">
          <span className="st-gk">So nimmst du Einfluss</span>
          {z.einfluss.map((l) => (
            <button key={l.ansicht} type="button" className="st-link" onClick={() => onOeffne?.(l.ansicht)}>
              {l.text}
            </button>
          ))}
        </p>
        {z.kaderOffen ? null : <Fortschritt z={z} liga={u.ruf.ligaGroesse} />}
        {z.kaderOffen ? null : (
        <div className="st-zielunten">
          <div className="st-verlaufbox">
            <span className="st-gk">
              {z.einheit} je Spieltag{z.vorlaeufig ? " · ab dem Stichtag" : ""} · gestrichelt: Zielwert {z.kleinerBesser ? `Platz ${z.ziel}` : ZIEL_EINHEIT_ZAHL(z.ziel)}
            </span>
            <div className="st-verlauf" style={{ "--n": n } as CSSProperties}>
              {achsenMarken.map((t) => (
                <u key={t} className="achse" data-t={zahlDe(t, 0)} style={{ "--h": Math.max(0, Math.min(100, h(t))) / 100 } as CSSProperties} aria-hidden="true" />
              ))}
              <i className="zielh" style={{ "--h": Math.max(0, Math.min(100, h(z.ziel))) / 100 } as CSSProperties} />
              {verlauf.map((x, i) => (
                <i key={i} className={x == null ? "offen" : standZumZiel(x)} style={x == null ? undefined : { height: `${Math.max(3, Math.min(100, h(x)))}%` }}>
                  {x != null ? <b className="bc-t">{z.kleinerBesser ? Math.round(x) : ZIEL_EINHEIT_ZAHL(x)}</b> : null}
                </i>
              ))}
            </div>
            <div className="st-vtage" style={{ "--n": n } as CSSProperties}>
              {verlauf.map((_, i) => (
                <span key={i}>{i + 1}</span>
              ))}
            </div>
          </div>
          <div className="st-abrechnung">
            <span>Bei Abrechnung heute</span>
            <b className="bc-t">
              +{zahlDe(z.bonusHeute, 1)} C <small>von {zahlDe(z.zielMax, 0)} C</small>
            </b>
            <span>Prognose +{zahlDe(z.bonusPrognose, 1)} C</span>
          </div>
        </div>
        )}
      </div>
    </section>
  );
}

function PraemienKarte({ u }: { u: SterneUebersicht }) {
  const p = u.praemien;
  const v = u.vertrag;
  if (u.ohneRang) {
    const tv = u.tvGeld;
    return (
      <section className="st-karte" data-testid="st-tabellenplatz">
        <header>
          <h2>Und der Tabellenplatz?</h2>
          <span className="st-gk">zahlt die Liga, nicht der Sponsor</span>
        </header>
        <div className="st-inh">
          <p className="st-hinweis">Der Sponsor zahlt keine Rang-Prämien mehr. Den Tabellenplatz zahlen die <b>TV-Gelder</b> der Liga, eigener Posten in den Finanzen.</p>
          {tv ? (
            <div className="st-rechnung">
              <div>
                <span>TV-Gelder Sockel<small>gleich für alle Klubs der Liga</small></span>
                <b className="bc-t">{C(tv.sockel)}</b>
              </div>
              <div>
                <span>
                  TV-Gelder {tv.modus === "neu" ? "Preisgeld" : "Leistung"}
                  <small>{tv.spanne ? "noch keine Tabelle" : tv.rang == null ? "Ligamitte, noch keine abgeschlossene Saison" : `Rang ${formatPunkte(tv.rang)} in der Wertung`}</small>
                </span>
                <b className="bc-t plus">{tv.spanne ? `0 bis ${zahlDe(tv.spanne.max - tv.sockel, 1)} C` : `+${zahlDe(tv.preisgeld, 1)} C`}</b>
              </div>
              <div className="st-summe">
                <span>TV-Gelder in dieser Saison</span>
                <b className="bc-t">{tv.spanne ? `${zahlDe(tv.spanne.min, 1)} bis ${zahlDe(tv.spanne.max, 1)} C` : C(tv.gesamt)}</b>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    );
  }
  return (
    <section className="st-karte">
      <header>
        <h2>{v?.art === "praemie" ? "Prämien-Marken" : v?.art === "leistung" ? "Platzgeld" : "Auszahlung"}</h2>
        <span className="st-gk">{p?.rang != null ? `Rang ${p.rang} · nach Spieltag ${u.gebuchteSpieltage} von ${u.spieltage}` : "vor Spieltag 1"}</span>
      </header>
      <div className="st-inh">
        {p ? (
          <>
            <div className="st-zeilen">
              {p.zeilen.map((z) => (
                <div key={z.titel} className={`st-zl${z.erreicht ? " ja" : z.nr === 1 ? " nah" : ""}`}>
                  <span className="hk2">{z.erreicht ? "✓" : z.nr}</span>
                  <span>
                    <b>{z.titel}</b>
                    <span>{z.text}</span>
                  </span>
                  <span className="bt bc-t">
                    {z.nr === 0 ? "" : "+"}
                    {zahlDe(z.betrag, 1)} C
                  </span>
                </div>
              ))}
            </div>
            {p.tabelle.length > 0 ? (
              <>
                <span className="st-gk">Tabelle um dich herum</span>
                <div className="st-tab5">
                  <div className="kopf5">
                    <span>Rang</span>
                    <span>Team</span>
                    <span>Punkte</span>
                    <span>{v?.art === "praemie" ? "Prämie dort" : "Rangteil dort"}</span>
                  </div>
                  {p.tabelle.map((r) => (
                    <div key={r.teamId} className={r.eigenes ? "ich" : undefined}>
                      <span className="bc-t">{r.rang}</span>
                      <span><TeamLink id={r.teamId}>{r.teamName}</TeamLink></span>
                      <span className="bc-t">{formatPunkte(r.punkte)}</span>
                      <span className={`bc-t${r.praemie > 0 ? " plus" : ""}`}>{r.praemie > 0 ? `+${zahlDe(r.praemie, 1)} C` : "0 C"}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="st-hinweis">Die Tabelle entsteht mit dem ersten Spieltag.</p>
            )}
            <div className="st-summe">
              <span>Stand bei {p.rang != null ? `Rang ${p.rang}` : `Zielrang ${v?.zielrang ?? "–"}`}</span>
              <b className="bc-t">{C(p.standBeiRang)}</b>
            </div>
          </>
        ) : (
          <p className="st-hinweis">{v ? "Dieser Vertrag rechnet nach der Topf-Regel (Leistungsteil mit Liga-Ausgleich)." : "Nach der Unterschrift steht hier, welche Prämien-Marke du gerade hältst."}</p>
        )}
      </div>
    </section>
  );
}

function HochrechnungKarte({ u, props }: { u: SterneUebersicht; props: SponsorenSterneProps }) {
  const h = u.hochrechnung;
  const offen = u.termine.filter((t) => t.status === "offen");
  const max = Math.max(1, ...(h?.vergleich.map((x) => x.betrag) ?? [1]));
  const farbeTeil: Record<string, string> = { garantie: "var(--st-grau)", variabel: "var(--st-f, var(--soc))", ziel: "var(--gut, #62d394)", farbe: "var(--men, #62a0f4)", termine: "var(--gold)" };
  return (
    <section className="st-karte">
      <header>
        <h2>Hochrechnung</h2>
        <span className="st-gk">alles zusammen</span>
      </header>
      <div className="st-inh st-rechnung">
        {h ? (
          <>
            <div>
              <span>{u.ohneRang ? "Sockel" : "Garantie"}</span>
              <b className="bc-t">{C(h.garantie)}</b>
            </div>
            {u.ohneRang ? null : (
              <div>
                <span>
                  {u.vertrag?.art === "praemie" ? "Prämien-Marken" : "Platzgeld"}
                  <small>{u.praemien?.rang != null ? `bei Rang ${u.praemien.rang}` : ""}</small>
                </span>
                <b className="bc-t plus">+{zahlDe(h.variabel, 1)} C</b>
              </div>
            )}
            <div>
              <span>
                {u.ohneRang ? "Sonderziel" : "Sponsorziel"}
                <small>Stand heute</small>
              </span>
              <b className="bc-t plus">+{zahlDe(h.ziel, 1)} C</b>
            </div>
            <div>
              <span>
                Farb-Partner<small>Stand heute · {u.vertrag?.farben.map((f) => f.toUpperCase()).join(" + ")}</small>
              </span>
              <b className="bc-t plus">+{zahlDe(h.farbe, 1)} C</b>
            </div>
            <div className="st-summe">
              <span>
                Je Saison
                <small className="bc-t">{zahlDe(h.jeSpieltag, 2)} C je Spieltag</small>
              </span>
              <b className="bc-t">{C(h.summe)}</b>
            </div>
            <div title="Zugesagte Termine werden sofort bezahlt und stehen in den Finanzen als Sponsor-Ereignisse, nicht in der Summe oben.">
              <span>
                Sponsorentermine extra<small>{u.termine.filter((t) => t.status === "zugesagt").length} von {u.termine.length} zugesagt</small>
              </span>
              <b className="bc-t plus">+{zahlDe(h.termine, 1)} C</b>
            </div>
            <span className="st-gk">Im Vergleich</span>
            {h.vergleich.map((x) => (
              <div key={x.label} className="st-stapelz">
                <span>{x.label}</span>
                <span className="st-stapel">
                  {x.teile.map((t) => (
                    <i key={t.key} style={{ width: `${(Math.max(0, t.betrag) / max) * 100}%`, background: farbeTeil[t.key] }} />
                  ))}
                </span>
                <b className="bc-t">{C(x.betrag)}</b>
              </div>
            ))}
            {offen.length > 0 ? <TerminListe termine={offen} props={props} /> : null}
            <p className="st-hinweis">
              {u.ohneRang ? "Grau: Sockel. Farbig: Sonderziele, Farb-Partner." : "Grau: Garantie. Farbig: Prämien bzw. Platzgeld, Ziel, Farb-Partner."} Gebucht bis heute: <b>{C(h.gebucht)}</b>, der Rest{" "}
              {u.ohneRang ? "des Sockels" : "der Garantie"} folgt je Spieltag, alles andere am Saisonende.
            </p>
          </>
        ) : (
          <p className="st-hinweis">Nach der Unterschrift.</p>
        )}
      </div>
    </section>
  );
}

function TerminListe({ termine, props }: { termine: SponsorTermin[]; props: SponsorenSterneProps }) {
  const truhe = truheStattGeldMoeglich(props.gameState);
  const name = (id: string | null) => (id ? props.gameState.players.find((p) => p.id === id)?.name ?? id : "ein Spieler");
  return (
    <div className="st-termine">
      {termine.map((t) => (
        <div key={t.id} className="st-termin">
          <span>
            <b>Sponsorentermin nach Spieltag {t.nachSpieltag}</b>
            <small>
              +{zahlDe(t.betrag, 1)} C, {name(t.spielerId)} Form −1
            </small>
          </span>
          <span className="st-knoepfe">
            <button type="button" className="st-knopf haupt" disabled={!props.kannVerwalten || !props.onTerminAntwort || props.terminBeschaeftigt === t.id} onClick={() => props.onTerminAntwort?.(t.id, "zusagen")}>
              Zusagen
            </button>
            {truhe ? (
              <button type="button" className="st-knopf" disabled={!props.kannVerwalten || !props.onTerminAntwort} onClick={() => props.onTerminAntwort?.(t.id, "truhe")}>
                Eisentruhe
              </button>
            ) : null}
            <button type="button" className="st-knopf" disabled={!props.kannVerwalten || !props.onTerminAntwort} onClick={() => props.onTerminAntwort?.(t.id, "absagen")}>
              Absagen
            </button>
          </span>
        </div>
      ))}
    </div>
  );
}

function SaisonAnsicht(props: SponsorenSterneProps & { onAngebote: () => void }) {
  const { u } = props;
  const v = u.vertrag;
  const partner = v ? u.farben.filter((f) => v.farben.includes(f.farbe)).sort((a, b) => v.farben.indexOf(a.farbe) - v.farben.indexOf(b.farbe)) : [];
  const z = u.ziel;
  return (
    <div className="st-sicht st-v-saison">
      <ZielKarte u={u} onOeffne={props.onOeffne} />
      <PraemienKarte u={u} />
      <HochrechnungKarte u={u} props={props} />
      <section className="st-karte st-farbunten">
        <header>
          <h2>Farb-Partner</h2>
          <span className="st-gk">{u.eingefroren ? `Farbpunkte nach ${u.gebuchteSpieltage} Spieltagen` : "ab Spieltag 1"}</span>
        </header>
        <div className="st-inh">
          <div className="st-partner">
            {partner.map((f, i) => (
              <div key={f.farbe} className={`st-pz ${f.farbe}${i === 0 ? " fix" : " frei"}`}>
                <span className="kz">
                  {f.farbe.toUpperCase()}
                  <small>{i === 0 ? "Hausfarbe" : "frei gewählt"}</small>
                </span>
                <span className="mitte">
                  <b className="bc-t">
                    {formatPunkte(f.punkte)} Punkte{f.platzUnterPartnern != null ? ` · Platz ${f.platzUnterPartnern} von ${f.teilnehmer} Partnern` : ""}
                  </b>
                  <i>
                    <u style={{ width: `${f.teilnehmer > 0 && f.platzUnterPartnern != null ? 100 - ((f.platzUnterPartnern - 1) / Math.max(1, f.teilnehmer)) * 100 : 10}%` }} />
                  </i>
                </span>
                <span className="re">
                  <b className="bc-t">{f.geschaetzt ? "≈ " : ""}{C(f.betrag)}</b>
                  <small>{f.geschaetzt ? "geschätzt · " : ""}Topf {zahlDe(f.topf, 0)} C</small>
                </span>
              </div>
            ))}
            {partner.length === 0 ? <p className="st-hinweis">Nach der Unterschrift: Hausfarbe der Marke plus eine frei gewählte Farbe.</p> : null}
          </div>
          <div className="st-dreier">
            <div className="st-kasten">
              <em>Was zählt</em>
              <p>Deine Punkte in den fünf Disziplinen der Farbe, verglichen mit den anderen Teams, die diese Farbe im Vertrag haben.</p>
            </div>
            <div className="st-kasten">
              <em>So nimmst du Einfluss</em>
              <p>
                In der{" "}
                <button type="button" className="st-link" onClick={() => props.onOeffne?.("lineup")}>
                  Einsatzliste
                </button>{" "}
                die besten Spieler in diesen Disziplinen stellen, im{" "}
                <button type="button" className="st-link" onClick={() => props.onOeffne?.("trainingV2")}>
                  Training
                </button>{" "}
                darauf zielen, passend einkaufen.
              </p>
            </div>
            <div className="st-kasten">
              <em>Disziplinen</em>
              <p>{partner.map((f) => `${f.farbe.toUpperCase()}: ${f.disziplinen}`).join(" · ") || "–"}</p>
            </div>
          </div>
        </div>
      </section>
      <section className="st-karte st-auch">
        <header>
          <h2>Hier siehst du es auch</h2>
          <span className="st-gk">dieselbe Rechnung an drei Stellen</span>
        </header>
        <div className="st-inh">
          <div className="st-dreier">
            <div className="st-vorschau">
              <em>Office-Startseite · Kachel</em>
              <p>
                <b>Sponsorziel: {z ? z.aufgabe.replace(/\.$/, "") : "–"}</b>
              </p>
              {z && !z.kaderOffen ? (
                <div className="st-mini">
                  <i>
                    <u style={{ width: `${z.erfuellung * 100}%` }} />
                  </i>
                  <b className="bc-t">
                    {z.kleinerBesser ? `Platz ${z.stand}` : ZIEL_EINHEIT_ZAHL(z.stand)} / {z.kleinerBesser ? `Platz ${z.ziel}` : ZIEL_EINHEIT_ZAHL(z.ziel)}
                  </b>
                </div>
              ) : null}
              <p className="st-leise">heute +{zahlDe(z?.bonusHeute ?? 0, 1)} C{u.praemien?.rang != null ? ` · Rang ${u.praemien.rang}` : ""}</p>
            </div>
            <div className="st-vorschau">
              <em>Spieltag-Abschluss · Zeile</em>
              <p>
                <b>Sponsor +{zahlDe((u.hochrechnung?.garantie ?? 0) / u.spieltage, 1)} C {u.ohneRang ? "Sockel" : "Garantie"} gebucht</b>
              </p>
              <p className="st-leise">
                {z ? (z.kaderOffen ? "Ziel: Zahl noch offen" : `Ziel: ${z.einheit} ${z.kleinerBesser ? `Platz ${z.stand}` : ZIEL_EINHEIT_ZAHL(z.stand)} (+${zahlDe(z.bonusHeute, 1)} C)`) : "kein Ziel"}
                {u.praemien?.rang != null ? ` · Rang ${u.praemien.rang}` : ""}
              </p>
            </div>
            <div className="st-vorschau">
              <em>Postfach · Meldung</em>
              <p>
                <b>{z ? (z.erfuellung >= 1 ? "Sponsorziel erfüllt" : z.erfuellung >= 0.5 ? "Sponsorziel: Halbzeit erreicht" : z.erfuellungPrognose < 0.5 && u.gebuchteSpieltage > 0 ? "Sponsorziel in Gefahr" : "Meldung bei 50 %, Erfüllung, Gefahr") : "–"}</b>
              </p>
              <p className="st-leise">{z ? `${z.aufgabe} ${z.standSatz}` : ""}</p>
            </div>
          </div>
          <p className="st-hinweis">
            Alle Stellen lesen dieselbe Rechnung wie diese Seite (gezeigt = gebucht). Bei delegiertem Sponsor-Bereich entscheidet die KI Termine und Farbe, die Anzeige bleibt.
            {!v ? (
              <>
                {" "}
                <button type="button" className="st-link" onClick={props.onAngebote}>
                  Zu den Angeboten
                </button>
              </>
            ) : null}
          </p>
        </div>
      </section>
    </div>
  );
}
