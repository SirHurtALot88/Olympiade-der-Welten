"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { LeidenIcon } from "@/components/foundation/leiden";
import "@/components/foundation/leiden/leiden.css";
import "./arena-vorstellung.css";
import { hatKurzfassung } from "./arena-kurzfassung";
import { getClassColorToken, getClassIconSrc } from "@/app/foundation/classVisuals";
import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { BcMoralGesicht } from "@/components/foundation/broadcast/BcMoralGesicht";
import { figurPoseUrl, getFigurSpriteBySlug } from "@/lib/data/figurenSprites";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import type { LadeSchritt, VorraumTeam } from "@/lib/foundation/battle-arena/arena-vorraum";
import { punkteSchema } from "@/lib/foundation/battle-arena/arena-vorraum";
import { spannenText } from "@/lib/scouting/scout-fremd";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import type { ArenaVerletzungsstand } from "@/lib/fatigue/fatigue-injury-service";
import type { ArenaWertAufschluesselung } from "@/lib/foundation/battle-arena/arena-wert-rechnung";
import { baueVorstellungsTafel, kulisseFuerVorstellung } from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { kaufphasenAnsage } from "@/lib/foundation/discipline-stage/kaufphasen-warnung";
import type {
  VorstellungFeldplan,
  VorstellungGegnerAufschluesselung,
  VorstellungMutatorChip,
  VorstellungSlot,
  VorstellungTafel,
  VorstellungTeam,
  VorstellungVergleich,
  VorstellungZelle,
} from "@/lib/foundation/battle-arena/arena-vorstellung-tafel";
import { traitAnzeige } from "@/lib/traits/trait-anzeige";

/**
 * VORRAUM DER SPIELTAGS-ARENA (18.11., Mockup `public/mockups/arena-spieltag-modern-18-11.html`):
 *  - Screen 1 "Laden": Disziplin x von y, Paarung bzw. Gruppe mit dem eigenen Team, vier echte Ladeschritte,
 *    drei Fakten statt Fliesstext, Ausblick auf Disziplin 2.
 *  - Screen 2a/2b "Vorstellung" (Rework 22.11., Mockup `public/mockups/arena-vorstellung-rework-22-11.html`):
 *    EINE ZEILE = EIN SLOT. Duell: Teamtafeln aussen, eigene Spieler | Slot-Spalte | Gegner. Vierergruppe:
 *    Slot-Spalte links, vier Team-Spalten, eigenes Team zuerst (KEIN "A gegen B"). Die Zahlen der Gegner sind
 *    exakt (roh + Slot-Bonus), aber ohne Form, Moral und Karte; die gegnerische Formkarte bleibt verdeckt.
 * Reine Darstellung; alle Zahlen kommen aus `baueVorstellungsTafel` (lib/foundation/battle-arena/arena-vorstellung-tafel.ts)
 * bzw. `baueVorraumTeams` (gebuchter Stand), nichts ist erfunden.
 */
export type VorraumAusblick = { disziplinName: string; art: "duell" | "pod"; teams: VorraumTeam[] };

const CSS = `
.oly-vorraum{position:absolute;inset:0;z-index:1;overflow:auto;display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:18px;padding:72px 32px 32px;color:#e8edf5;
  background:radial-gradient(120% 90% at 50% 30%,#18202c 0%,#0d1219 60%,#07090d 100%)}
.oly-arena-buehne[data-voll="0"] .oly-vorraum{position:relative;min-height:520px}
.oly-arena-buehne[data-voll="0"] .oly-vorraum ~ div{display:none}
.oly-podmarke{display:inline-flex;align-items:center;gap:8px;padding:4px 12px;border-radius:8px;border:1px solid #E8C26A;
  background:rgba(232,194,106,.12);color:#E8C26A;font-weight:900;font-size:13px;letter-spacing:.1em;text-transform:uppercase}
.oly-podmarke i{display:inline-flex;gap:2px;font-style:normal}
.oly-podmarke i b{width:9px;height:9px;border-radius:2px;background:#E8C26A}
.oly-vorraum .oly-neu-versuchen{padding:9px 18px;border-radius:10px;border:1px solid #E8C26A;background:rgba(232,194,106,.16);color:#E8C26A;font-weight:800;cursor:pointer}
.oly-vorraum h2.oly-vorraum-titel{margin:0;font-size:clamp(28px,3.2vw,52px);letter-spacing:.02em;text-transform:uppercase}
.oly-vorraum .gk{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#9aa7ba}
.oly-vorraum .duo,.oly-vorraum .vier{display:flex;gap:14px;align-items:stretch;justify-content:center;flex-wrap:wrap;width:min(1500px,100%)}
.oly-vteam{--tf:#3CC8D6;flex:1 1 240px;min-width:220px;max-width:420px;padding:14px 16px;border-radius:12px;
  border:1px solid color-mix(in srgb,var(--tf) 55%,transparent);background:color-mix(in srgb,var(--tf) 8%,#0d1219);
  display:flex;flex-direction:column;gap:8px}
.oly-vorraum .vier .oly-vteam.eigen{flex-grow:1.35}
.oly-vteam.eigen{border:2px solid #E8C26A}
.oly-vteam .kopf{display:flex;align-items:center;gap:12px}
.oly-vteam .wappen{width:44px;height:44px;border-radius:10px;display:grid;place-items:center;font-weight:900;font-size:14px;
  background:var(--tf);color:#10151c}
.oly-vteam h2{margin:0;font-size:20px;line-height:1.1}
.oly-vteam .du{display:inline-block;margin-bottom:3px;padding:1px 8px;border-radius:6px;background:#E8C26A;color:#17120a;
  font-size:10.5px;font-weight:900;letter-spacing:.07em;text-transform:uppercase}
.oly-vteam dl{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0}
.oly-vteam dd small{display:block;font-size:11px;font-weight:600;color:#9aa7ba;letter-spacing:0}
.oly-vteam dl div{display:flex;flex-direction:column}
.oly-vteam dt{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#9aa7ba}
.oly-vteam dd{margin:0;font-size:22px;font-weight:800;font-variant-numeric:tabular-nums}
.oly-vteam .marken{display:flex;gap:4px}
.oly-vteam .marken i{width:16px;height:6px;border-radius:2px;background:var(--tf)}
.oly-vteam .marken i.o{opacity:.22}
.oly-vteam .karte{font-size:12px;color:#9aa7ba}
.oly-vteam.eigen .karte{color:#c9d2e0}
.oly-vs{align-self:center;font-weight:900;color:#9aa7ba;letter-spacing:.12em}
.oly-lade-schritte{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.oly-lade-schritte div{display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:8px;font-size:13px;
  border:1px solid rgba(255,255,255,.14);color:#7f8ca0}
.oly-lade-schritte .fertig{color:#5fd08a;border-color:rgba(95,208,138,.5)}
.oly-lade-schritte .laeuft{color:#F2A03D;border-color:#F2A03D}
.oly-lade-fakten{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;width:min(1200px,100%)}
.oly-lade-fakten div{flex:1 1 280px;padding:10px 14px;border-radius:10px;background:rgba(255,255,255,.05)}
.oly-lade-fakten b{display:block;font-size:14px}
.oly-lade-fakten small{color:#9aa7ba;font-size:12px}
.oly-lade-danach{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;font-size:13px;color:#9aa7ba}
.oly-lade-danach .wappen{width:26px;height:26px;border-radius:6px;display:grid;place-items:center;font-weight:900;font-size:10px;
  background:var(--tf);color:#10151c}
.oly-dreh{width:14px;height:14px;flex:none;border-radius:50%;border:2px solid rgba(255,255,255,.18);border-top-color:#F2A03D;
  animation:olyArenaDrehen 800ms linear infinite}
@media (prefers-reduced-motion:reduce){.oly-dreh{animation:none}}
`;

function PodMarke({ teams = 4 }: { teams?: number }) {
  if (teams > 4) return <span className="oly-podmarke" data-testid="arena-podmarke">{teams} Teams · ein Rennen</span>;
  return (
    <span className="oly-podmarke" data-testid="arena-podmarke" title="Vierergruppe: vier Teams gleichzeitig in einer Arena, Platz 1 bis 4">
      <i aria-hidden>
        <b />
        <b />
        <b />
        <b />
      </i>
      4 Teams · Pod
    </span>
  );
}

function Wappen({ team }: { team: VorraumTeam }) {
  return (
    <span className="wappen" style={{ ["--tf" as string]: team.farbe }} aria-hidden>
      {team.kuerzel.slice(0, 3)}
    </span>
  );
}

function Teamkarte({ team, disziplinName }: { team: VorraumTeam; disziplinName: string }) {
  return (
    <article
      className={`oly-vteam${team.eigen ? " eigen" : ""}`}
      style={{ ["--tf" as string]: team.farbe }}
      data-testid={team.eigen ? "arena-vorraum-team-eigen" : "arena-vorraum-team"}
      data-team-id={team.teamId}
    >
      <div className="kopf">
        <Wappen team={team} />
        <div style={{ minWidth: 0 }}>
          {team.eigen ? <span className="du">Dein Team</span> : null}
          <h2>{team.name}</h2>
        </div>
      </div>
      <dl>
        <div>
          <dt>Saison</dt>
          <dd>{team.rang != null ? `${team.rang}.` : "–"}</dd>
        </div>
        <div data-testid="arena-vorraum-diszrang">
          <dt>{disziplinName}-Rang</dt>
          <dd>
            {team.diszRang ? `${team.diszRang.liga ?? team.diszRang.gesamt}.` : "–"}
            {team.diszRang ? (
              <small title={team.diszRang.quelle === "saison" ? "Rang nach Teampunkten dieser Disziplin" : "Rang nach Kaderstärke (beste 6), noch keine Wertung"}>
                {diszRangZusatz(team.diszRang)}
              </small>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>Punkte</dt>
          <dd>{team.punkte != null ? String(Math.round(team.punkte * 10) / 10).replace(".", ",") : "–"}</dd>
        </div>
        <div>
          <dt title={`Kaderstärke in ${disziplinName}: Mittel der besten 6`}>Stärke</dt>
          <dd>{team.kaderStaerke != null ? `≈ ${team.kaderStaerke}` : "–"}</dd>
        </div>
      </dl>
      {team.marke != null ? (
        <div className="marken" title="Grobe Stärke in dieser Gruppe">
          {[1, 2, 3, 4, 5].map((i) => (
            <i key={i} className={i <= team.marke! ? undefined : "o"} />
          ))}
        </div>
      ) : null}
      <div className="karte">
        {team.eigen
          ? "Deine Aufstellung steht in der Arena links; Formkarte und Kapitän wie gesetzt."
          : "Kader (beste 6) – Aufstellung und Formkarte bleiben bis zum Anpfiff verdeckt."}
      </div>
    </article>
  );
}

/**
 * Etwas hält den Weg in die Arena auf: `fehler` = gescheitert (der Hauptknopf wird zu „Neu versuchen“), sonst dauert es nur ungewöhnlich lange
 * (Nebenknopf, das Laden läuft weiter). Der Vorraum bleibt in beiden Fällen stehen.
 */
export type VorraumStoerung = { text: string; fehler: boolean; onErneut: () => void };

function StoerungZeile({ stoerung }: { stoerung: VorraumStoerung }) {
  return (
    <span className="stoer" role={stoerung.fehler ? "alert" : "status"} data-testid="arena-vorraum-stoerung" data-fehler={stoerung.fehler ? "1" : "0"}>
      <b>{stoerung.text}</b>
    </span>
  );
}

/** Vorgemerkter Start („Zur Arena“ während des Ladens), über Komponentenwechsel hinweg; `null` = nichts vorgemerkt. */
const vormerkStand: { schluessel: string | null; bis: number } = { schluessel: null, bis: 0 };
/** Ein Merker gilt höchstens so lange (ms), damit ein altes Vormerken beim späteren Zurückkommen nicht von allein startet. */
const VORMERK_DAUER_MS = 90_000;

export function ArenaLadebild({
  disziplinName,
  disziplinNr,
  disziplinAnzahl,
  art,
  teams,
  schritte,
  ausblick,
  stoerung = null,
}: {
  disziplinName: string;
  disziplinNr: number;
  disziplinAnzahl: number;
  art: "duell" | "pod";
  teams: VorraumTeam[];
  schritte: LadeSchritt[];
  ausblick: VorraumAusblick | null;
  stoerung?: VorraumStoerung | null;
}) {
  return (
    <div className="oly-vorraum" data-testid="arena-laden" role="status" aria-live="polite">
      <style>{CSS}</style>
      <div className="gk">
        Disziplin {disziplinNr} von {disziplinAnzahl} · {disziplinName}
      </div>
      <h2 className="oly-vorraum-titel">Arena wird vorbereitet</h2>
      {art === "pod" ? <PodMarke teams={teams.length} /> : null}
      <div className={art === "pod" ? "vier" : "duo"}>
        {(teams.length > 4 ? teams.filter((t) => t.eigen) : teams).map((team, index) => (
          <div key={team.teamId} style={{ display: "contents" }}>
            {art === "duell" && index === 1 ? <span className="oly-vs">GEGEN</span> : null}
            <Teamkarte team={team} disziplinName={disziplinName} />
          </div>
        ))}
      </div>
      <div className="oly-lade-schritte">
        {schritte.map((schritt) => (
          <div key={schritt.label} className={schritt.status}>
            {schritt.status === "fertig" ? "✓" : schritt.status === "laeuft" ? <i className="oly-dreh" /> : "·"} {schritt.label}
          </div>
        ))}
      </div>
      {stoerung ? (
        <div role={stoerung.fehler ? "alert" : "status"} data-testid="arena-vorraum-stoerung" data-fehler={stoerung.fehler ? "1" : "0"} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, flexWrap: "wrap" }}>
          <b>{stoerung.text}</b>
          <button type="button" className="oly-neu-versuchen" data-testid="arena-neu-versuchen" onClick={stoerung.onErneut}>
            Neu versuchen
          </button>
        </div>
      ) : null}
      <div className="oly-lade-fakten">
        <div>
          <b>Gezeigt = gebucht</b>
          <small>Gleiche Kader, gleiche Aufstellung, gleiche Saat wie die Wertung im Hintergrund.</small>
        </div>
        <div>
          <b>Zuschauen oder Quick-Sim</b>
          <small>Derselbe Verlauf, nur schneller. Das Ergebnis ist identisch.</small>
        </div>
        <div>
          <b>Abpfiff bucht die Disziplin</b>
          <small>Erst mit dem Ende stehen Punkte und PP in der Spieltagswertung.</small>
        </div>
      </div>
      {ausblick ? (
        <div className="oly-lade-danach">
          <span>
            Danach · <b>Disziplin 2 von {disziplinAnzahl}: {ausblick.disziplinName}</b>
            {ausblick.art === "pod" ? " · deine Vierergruppe" : " · Duell"}
          </span>
          {ausblick.teams.map((team) => (
            <span key={team.teamId} className="wappen" style={{ ["--tf" as string]: team.farbe }} title={team.name}>
              {team.kuerzel.slice(0, 3)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}


/* ================================================================================================
 * VORSTELLUNG (Rework 22.11.)
 * ============================================================================================== */

const ICO: Record<string, string> = {
  l: "M15 5l-7 7 7 7",
  r: "M9 5l7 7-7 7",
  gleich: "M6 9h12M6 15h12",
  auf: "M6 14l6-6 6 6",
  ab: "M6 10l6 6 6-6",
  kreuz: "M12 5v14M5 12h14",
  vor: "M4 5l8 7-8 7zM13 5l8 7-8 7z",
  play: "M7 4l13 8-13 8z",
  schloss: "M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3",
  ort: "M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
};

function Ico({ n }: { n: keyof typeof ICO }) {
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden>
      <path d={ICO[n]} fill={n === "play" || n === "vor" ? "currentColor" : "none"} />
    </svg>
  );
}

const KLASSEN_FARBE_VAR: Record<string, string> = {
  red: "var(--k-red)",
  green: "var(--k-green)",
  blue: "var(--k-blue)",
  yellow: "var(--k-yellow)",
};

const MARKE_WORT = ["", "schwach", "unter Schnitt", "Schnitt", "stark", "sehr stark"];

function Logo({ team }: { team: VorraumTeam }) {
  const url = getStaticTeamLogoUrl(team.teamId);
  // eslint-disable-next-line @next/next/no-img-element
  if (url) return <img src={url} alt="" />;
  return (
    <span className="lgf" aria-hidden>
      {team.kuerzel.slice(0, 3)}
    </span>
  );
}

function ManagerMarke({ team }: { team: VorstellungTeam }) {
  return team.manager.art === "mensch" ? (
    <span className="mg">{team.manager.name ?? "Mensch"}</span>
  ) : (
    <span className="mg ki">KI</span>
  );
}

function Balken({ marke }: { marke: number }) {
  return (
    <span className="balken" aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={i <= marke ? undefined : "o"} />
      ))}
    </span>
  );
}

/** Klein unter dem Rang: in der Liga zählt nur die eigene Liga (23.12.: „25. von 40“ bei 20er-Liga war unmöglich). */
export function diszRangZusatz(r: NonNullable<VorraumTeam["diszRang"]>): string {
  if (r.liga != null && r.ligaName) return r.ligaGroesse != null ? `${r.ligaName} · ${r.liga}. von ${r.ligaGroesse}` : r.ligaName;
  return `${r.gesamt}. von ${r.gesamtVon}`;
}

function zahlDe(wert: number | null): string {
  return wert == null ? "–" : String(Math.round(wert * 10) / 10).replace(".", ",");
}

function einsatzText(einsatz: "schonen" | "normal" | "push"): string {
  return einsatz === "schonen" ? "Schonen" : einsatz === "push" ? "Push" : "Normal";
}

function Stat({ team, disziplinName, mitBeschriftung }: { team: VorstellungTeam; disziplinName: string; mitBeschriftung: boolean }) {
  const dr = team.diszRang;
  return (
    <>
      <div>
        <dt>Saison</dt>
        <dd className="t">
          {team.rang != null ? `${team.rang}.` : "–"}
          {mitBeschriftung ? <small>{zahlDe(team.punkte)} Punkte</small> : null}
        </dd>
      </div>
      <div data-testid="arena-vorraum-diszrang">
        <dt>{disziplinName}-Rang</dt>
        <dd className="t">
          {dr ? `${dr.liga ?? dr.gesamt}.` : "–"}
          {dr && mitBeschriftung ? (
            <small title={dr.quelle === "saison" ? "Rang nach Teampunkten dieser Disziplin" : "Rang nach Kaderstärke (beste 6), noch keine Wertung"}>
              {diszRangZusatz(dr)}
            </small>
          ) : null}
        </dd>
      </div>
      {!mitBeschriftung ? (
        <div>
          <dt>Punkte</dt>
          <dd className="t">{zahlDe(team.punkte)}</dd>
        </div>
      ) : null}
      <div style={mitBeschriftung ? { gridColumn: "1 / -1" } : undefined}>
        <dt title={`Kaderstärke in ${disziplinName}: Mittel der besten 6`}>Stärke · beste 6</dt>
        {team.eigen ? (
          <dd className="t">{team.kaderStaerke != null ? team.kaderStaerke : "–"}</dd>
        ) : (
          <dd title="Fremde Kader nur als grobe Stufe">
            {team.marke != null ? (
              <>
                <Balken marke={team.marke} />
                <span className="st-tag">{MARKE_WORT[team.marke]}</span>
              </>
            ) : (
              "–"
            )}
          </dd>
        )}
      </div>
    </>
  );
}

function KartenBlock({ team }: { team: VorstellungTeam }) {
  const info = team.eigenInfo ?? team.gegnerKarten;
  if (!info) {
    return (
      <div className="fk">
        <div className="k zu">
          <Ico n="schloss" />
        </div>
        <p>
          <b>Formkarte verdeckt</b>
          wird mit dem Anpfiff aufgedeckt
        </p>
      </div>
    );
  }
  if (info.kartenGebucht && info.karten.length > 0) {
    const erste = info.karten[0]!;
    return (
      <div className="fk">
        <div className="k" style={{ ["--kf" as string]: KLASSEN_FARBE_VAR[erste.farbe] ?? "var(--stumm)" }}>
          <small>FORM</small>
          {erste.wert > 0 ? "+" : ""}
          {erste.wert}
        </div>
        <p>
          <b>Formkarte {info.karten.map((k) => k.name).join(" · ")}</b>
          {team.eigen ? "steht je Spieler in der Zeile" : "gelegt, steht je Spieler in der Zeile"}
        </p>
      </div>
    );
  }
  return (
    <div className="fk">
      <div className="k zu">–</div>
      <p>
        <b>{info.karten.length > 0 ? "Karte zählt hier nicht" : "Keine Formkarte gelegt"}</b>
        {team.eigenInfo?.kartenHinweis ?? ""}
      </p>
    </div>
  );
}

/** Duell: Teamtafel am Rand, nutzt die Breite; die Zeilen bekommen die ganze Hoehe. */
function Teamtafel({ team, disziplinName }: { team: VorstellungTeam; disziplinName: string }) {
  const info = team.eigenInfo;
  return (
    <div
      className={`tp${team.eigen ? " eigen" : ""}`}
      style={{ ["--tf" as string]: team.farbe }}
      data-testid={team.eigen ? "arena-vorraum-team-eigen" : "arena-vorraum-team"}
      data-team-id={team.teamId}
    >
      <div className="wp">
        <Logo team={team} />
        <div>
          {team.eigen ? <span className="du">Dein Team</span> : null} <ManagerMarke team={team} />
          <h2 title={team.name}>{team.name}</h2>
        </div>
      </div>
      <dl>
        <Stat team={team} disziplinName={disziplinName} mitBeschriftung />
      </dl>
      <KartenBlock team={team} />
      {info ? (
        <>
          <div className="lst">
            <span className="chip">Einsatz: {einsatzText(info.einsatz)}</span>
          </div>
          {info.nichtAufgestellt.length > 0 ? (
            <>
              <h3>Nicht aufgestellt</h3>
              <div className="bank">
                {info.nichtAufgestellt.slice(0, 5).map((b) => (
                  <div key={b.playerId} className={b.grund === "verletzt" ? "v" : undefined}>
                    {b.portraitUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={b.portraitUrl} alt="" />
                    ) : null}
                    {b.name}
                    <small>{b.grund === "verletzt" ? (b.verletzung ?? "verletzt · nicht einsetzbar") : "Bank"}</small>
                  </div>
                ))}
              </div>
            </>
          ) : null}
          <div className="fussn">Deine Taktik, wie abgegeben. Gezeigt = gebucht.</div>
        </>
      ) : (
        <>
          {team.ohneAufstellung ? <div className="ohne-aufst">Keine Aufstellung hinterlegt: der Motor stellt reihum auf.</div> : null}
          <div className="fussn">{team.zellen.some((z) => z?.eignungSpanne) ? "Eignung als Spanne aus deinem Scouting. Ohne Form, Moral und Karte." : "Eignung im Slot: rohe Eignung plus Slot-Bonus, exakt. Ohne Form, Moral und Karte."}</div>
        </>
      )}
    </div>
  );
}

/** Vierergruppe: Kopf je Team-Spalte. */
function Teamkopf({ team, disziplinName }: { team: VorstellungTeam; disziplinName: string }) {
  const info = team.eigenInfo;
  return (
    <div
      className={`tk${team.eigen ? " eigen" : ""}`}
      style={{ ["--tf" as string]: team.farbe }}
      data-testid={team.eigen ? "arena-vorraum-team-eigen" : "arena-vorraum-team"}
      data-team-id={team.teamId}
    >
      <Logo team={team} />
      <div className="nm">
        {team.eigen ? <span className="du">Dein Team</span> : null}
        <h2 title={team.name}>{team.name}</h2>
        <ManagerMarke team={team} />
      </div>
      <dl>
        <Stat team={team} disziplinName={disziplinName} mitBeschriftung={false} />
      </dl>
      <div className="zus">
        {info ? (
          <>
            {info.kartenGebucht && info.karten.length > 0 ? (
              <span className="chip karte" style={{ ["--kf" as string]: KLASSEN_FARBE_VAR[info.karten[0]!.farbe] ?? "var(--stumm)" }}>
                Formkarte {info.karten.map((k) => k.name).join(" · ")}
              </span>
            ) : (
              <span className="chip zu">{info.karten.length > 0 ? "Karte zählt hier nicht" : "Keine Formkarte gelegt"}</span>
            )}
            <span className="chip">Einsatz: {einsatzText(info.einsatz)}</span>
            {info.nichtAufgestellt
              .filter((b) => b.grund === "verletzt")
              .slice(0, 2)
              .map((b) => (
                <span key={b.playerId} className="chip aus">
                  <Ico n="kreuz" />
                  {b.name} · nicht einsetzbar
                </span>
              ))}
          </>
        ) : (
          <span className="chip zu">
            <Ico n="schloss" />
            Formkarte verdeckt bis zum Anpfiff
          </span>
        )}
        {team.ohneAufstellung ? <span className="ohne-aufst">keine Aufstellung hinterlegt</span> : null}
      </div>
    </div>
  );
}

function Feldplan({ plan }: { plan: VorstellungFeldplan }) {
  const hohl = plan.verbindlichkeit !== "motor";
  const titel = `${plan.label ?? "Platz"}${hohl ? " · nur Darstellung, der Motor liest diesen Platz nicht" : " · der Motor hält diesen Platz"}`;
  return (
    <span className="feld" role="img" aria-label={`Platz auf dem Feld: ${titel}`} title={titel}>
      <svg viewBox="0 0 128 50" preserveAspectRatio="none" aria-hidden>
        {plan.feld === "halbfeld" ? (
          <>
            <rect x="1" y="1" width="126" height="48" fill="none" stroke="rgba(244,230,196,.35)" />
            <path d="M64 1v48" stroke="rgba(244,230,196,.3)" fill="none" />
            <circle cx="64" cy="25" r="8" fill="none" stroke="rgba(244,230,196,.25)" />
            <path d="M1 12h26v26H1M1 5h14a34 20 0 010 40H1" fill="none" stroke="rgba(244,230,196,.3)" />
          </>
        ) : plan.feld === "eis" ? (
          <>
            <rect x="1" y="1" width="126" height="48" rx="12" fill="rgba(255,255,255,.05)" stroke="rgba(244,230,196,.35)" />
            <path d="M44 1v48" stroke="rgba(69,176,201,.55)" fill="none" />
            <path d="M64 1v48" stroke="rgba(244,230,196,.3)" fill="none" />
            <circle cx="64" cy="25" r="7" fill="none" stroke="rgba(244,230,196,.25)" />
            <path d="M5 21h5v8H5z" fill="none" stroke="rgba(242,160,61,.8)" />
          </>
        ) : (
          <>
            <rect x="1" y="1" width="126" height="48" fill="rgba(255,255,255,.04)" stroke="rgba(244,230,196,.35)" />
            <path d="M77 1v48" stroke="rgba(244,230,196,.5)" fill="none" />
            <path d="M20 1v48M40 1v48M60 1v48M97 1v48M117 1v48" stroke="rgba(244,230,196,.14)" fill="none" />
          </>
        )}
      </svg>
      <i className={`pt${hohl ? " hohl" : ""}`} style={{ left: `${plan.x * 100}%`, top: `${plan.y * 100}%` }} />
      {plan.gegner ? <i className={`pt g${hohl ? " hohl" : ""}`} style={{ left: `${plan.gegner.x * 100}%`, top: `${plan.gegner.y * 100}%` }} /> : null}
    </span>
  );
}

function VergleichMarke({ vergleich }: { vergleich: VorstellungVergleich | null }) {
  if (!vergleich) return null;
  if (vergleich.art === "pod") {
    return (
      <span className={`vgl${vergleich.vorn > 0 ? " vorn" : ""}`}>
        Du: vorn gegen {vergleich.vorn} von {vergleich.von}
      </span>
    );
  }
  const abstand = vergleich.abstand != null ? Math.abs(Math.round(vergleich.abstand)) : 0;
  if (vergleich.stand === "vorn")
    return (
      <span className="vgl vorn" title="Dein Wert in diesem Slot liegt über dem des Gegners">
        <Ico n="l" />
        vorn{abstand ? ` +${abstand}` : ""}
      </span>
    );
  if (vergleich.stand === "hinten")
    return (
      <span className="vgl hinten" title="Der Gegner liegt in diesem Slot vorn">
        vorn{abstand ? ` +${abstand}` : ""}
        <Ico n="r" />
      </span>
    );
  return (
    <span className="vgl" title="Gleiche Zahl auf beiden Seiten">
      <Ico n="gleich" />
      gleich
    </span>
  );
}

function SlotZelle({ slot, tafel, vergleich }: { slot: VorstellungSlot; tafel: VorstellungTafel; vergleich: VorstellungVergleich | null }) {
  return (
    <div className="slot" data-testid="arena-vorstellung-slot">
      <span className="nr">
        {tafel.zeilenName} {slot.nr}
      </span>
      <b>{slot.label}</b>
      {slot.schluesselAttribute.length > 0 ? (
        <div className="attr">
          {slot.schluesselAttribute.map((a) => (
            <i key={a}>{a}</i>
          ))}
        </div>
      ) : null}
      <div className="unten">
        {slot.feldplan && tafel.art === "duell" ? <Feldplan plan={slot.feldplan} /> : null}
        <VergleichMarke vergleich={vergleich} />
      </div>
    </div>
  );
}

function initialen(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/** „verletzt · ×50 %“ – derselbe Faktor wie im Kader-Adapter (INJURY_PERFORMANCE_MULTIPLIER). */
function VerletztChip() {
  return (
    <span className="chip verl" data-testid="arena-vorstellung-verletzt" title="Verletzt sich an diesem Spieltag: tritt mit 50 % von Eignung und Attributen an (gezeigt = gebucht)">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/sprites/icons/postfach/verletzung.png" alt="" />
      verletzt · ×50 %
    </span>
  );
}

function Figur({ zelle, blick, team, verletzt = false }: { zelle: VorstellungZelle; blick: "east" | "west" | "south"; team: VorstellungTeam; verletzt?: boolean }) {
  const sprite = zelle.figurSlug ? getFigurSpriteBySlug(zelle.figurSlug) : null;
  // Ohne PixelLab-Figur: Porträt-Marke wie in der Arena; fehlt auch das Porträt (Datei 404), stehen die Initialen darunter.
  return (
    <div className={`fg${sprite ? "" : " ini"}${verletzt ? " verl" : ""}`} data-ini={initialen(zelle.name)} style={{ ["--tf" as string]: team.farbe }}>
      {verletzt ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="vm" src="/sprites/icons/postfach/verletzung.png" alt="verletzt" />
      ) : null}
      {sprite ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="f" src={figurPoseUrl(sprite, blick)} alt="" />
      ) : zelle.portraitUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="p"
          src={zelle.portraitUrl}
          alt=""
          title="Noch keine Spielfigur: Porträt-Marke wie in der Arena"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      ) : null}
    </div>
  );
}

function bonusText(bonus: number): string {
  return `${bonus >= 0 ? "+" : "−"}${Math.abs(bonus).toFixed(1).replace(".", ",")}`;
}

const zahl1 = (wert: number) => wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const vorzeichen1 = (wert: number) => `${wert > 0.04 ? "+" : wert < -0.04 ? "−" : "±"}${zahl1(Math.abs(wert))}`;

/**
 * AUFSCHLUESSELUNG JE SPIELER (29.11., docs/design/verletzung-transparenz-28-11.md): was wirkt wie stark auf diesen Spieler in
 * dieser Disziplin – aus `rechneArenaWert`, derselben Rechnung, aus der die Adapter den Motor fuettern. Summe = Arena-Wert.
 */
export function ArenaWertTabelle({ a, slotBonus }: { a: ArenaWertAufschluesselung; slotBonus?: number | null }) {
  return (
    <div className="awt" data-testid="arena-wert-tabelle">
      <div className="awt-z basis">
        <span>Basis-Eignung</span>
        <b>{zahl1(a.basis)}</b>
      </div>
      {a.schritte.map((s) => (
        <div key={s.art} className={`awt-z${Math.abs(s.delta) < 0.05 ? " null" : s.delta > 0 ? " plus" : " minus"}${s.art === "verletzung" && a.verletzt ? " verl" : ""}`} title={s.text}>
          <span>{s.label}</span>
          <b>{vorzeichen1(s.delta)}</b>
        </div>
      ))}
      <div className="awt-z summe">
        <span>Arena-Wert</span>
        <b>{zahl1(a.arenaWert)}</b>
      </div>
      {slotBonus != null && Math.abs(slotBonus) >= 0.05 ? <small>Dazu rechnet der Motor die Rolle im Slot: {vorzeichen1(slotBonus)}</small> : null}
    </div>
  );
}

/** Aufschluesselung eines GEGNERS: nur Basis und Rolle, der Rest bleibt bis zum Anpfiff verdeckt (Chris 22.11.). */
export function GegnerWertTabelle({ a, karte = null }: { a: VorstellungGegnerAufschluesselung; karte?: { wert: number; farbbonus: boolean } | null }) {
  return (
    <div className="awt" data-testid="arena-gegner-wert-tabelle">
      <div className="awt-z basis">
        <span>Basis-Eignung</span>
        <b>{zahl1(a.basis)}</b>
      </div>
      <div className={`awt-z${a.slotBonus == null || Math.abs(a.slotBonus) < 0.05 ? " null" : a.slotBonus > 0 ? " plus" : " minus"}`} title="Rollenpassung im Slot, dieselbe Formel wie beim eigenen Team">
        <span>{a.rolle ? `Rolle: ${a.rolle}` : "Rolle im Slot"}</span>
        <b>{a.slotBonus != null ? vorzeichen1(a.slotBonus) : "–"}</b>
      </div>
      <div className="awt-z summe">
        <span>Eignung im Slot</span>
        <b>{a.eignung}</b>
      </div>
      {karte ? (
        <div className={`awt-z karte${karte.wert > 0 ? " plus" : karte.wert < 0 ? " minus" : " null"}`} title="Seine gelegte Formkarte (Einsatzliste steht), noch nicht in der Eignung oben">
          <span>Formkarte{karte.farbbonus ? " · Farbbonus" : ""}</span>
          <b>{vorzeichen1(karte.wert)}</b>
        </div>
      ) : null}
      <small>
        {karte
          ? "Form, Moral, Mutator und Intensität des Gegners bleiben bis zum Anpfiff verdeckt."
          : "Form, Moral, Formkarte, Mutator und Intensität des Gegners bleiben bis zum Anpfiff verdeckt."}
      </small>
    </div>
  );
}

/** Mutatoren des Spieltags als Chips (Mutator = Form, keine Punkte): Name, Farbe nach Liste, Zahl der eigenen Treffer. */
export function MutatorChips({ mutatoren }: { mutatoren: readonly VorstellungMutatorChip[] }) {
  if (mutatoren.length === 0) return null;
  return (
    <span className="mutchips" data-testid="arena-mutator-chips" title="Mutatoren dieses Spieltags: wer den Wesenszug trägt, tritt in dieser Disziplin mit besserer Form an (kein Score, keine PP).">
      <small>Mutatoren</small>
      {mutatoren.map((m) => (
        <span
          key={m.name}
          className={`mutchip${m.lage ? ` ${m.lage}` : ""}${m.treffer > 0 ? " hit" : ""}`}
          data-testid="arena-mutator-chip"
          title={m.treffer > 0 ? `${m.treffer} eigene${m.treffer === 1 ? "r Spieler trifft" : " Spieler treffen"} diesen Wesenszug` : "kein eigener Spieler mit diesem Wesenszug"}
        >
          +{traitAnzeige(m.name)}
          {m.treffer > 0 ? <b className="t">{m.treffer}</b> : null}
        </span>
      ))}
    </span>
  );
}

/**
 * Offene Aufschluesselung (19.12., Chris: lag HINTER der Nachbarkarte): in der ganzen Vorstellung ist nur EINE offen; ihre Zeile steigt auf die Stufe
 * --z-hover der Stapelskala (app/z-skala.css). Schluessel `zeile|teamId|playerId`.
 */
type PopStand = { offen: string | null; setOffen: (schluessel: string | null) => void };
const PopKontext = createContext<PopStand | null>(null);
const popZeile = (schluessel: string | null): number | null => {
  if (schluessel == null) return null;
  const nr = Number(schluessel.split("|")[0]);
  return Number.isInteger(nr) ? nr : null;
};

function SpielerZelle({
  zelle,
  team,
  seite,
  zeile = 0,
  zeilenAnzahl = 1,
}: {
  zelle: VorstellungZelle | null;
  team: VorstellungTeam;
  seite: "l" | "r" | "";
  zeile?: number;
  zeilenAnzahl?: number;
}) {
  const pop = useContext(PopKontext);
  const [lokalOffen, setLokalOffen] = useState(false);
  const schluessel = `${zeile}|${team.teamId}|${zelle?.playerId ?? ""}`;
  const offen = pop ? pop.offen === schluessel : lokalOffen;
  const setOffen = (fn: (alt: boolean) => boolean) => {
    const neu = fn(offen);
    if (pop) pop.setOffen(neu ? schluessel : null);
    else setLokalOffen(neu);
  };
  // Die unteren Zeilen klappen nach oben auf, damit die Aufschluesselung am Rand der Buehne nicht abgeschnitten wird.
  const oben = zeilenAnzahl >= 3 && (zeile === zeilenAnzahl - 1 || (zeilenAnzahl >= 5 && zeile === zeilenAnzahl - 2));
  if (!zelle) {
    return (
      <div className="spz leer" data-testid="arena-vorstellung-leer">
        <span>
          Slot unbesetzt
          <small>Kader zu klein</small>
        </span>
      </div>
    );
  }
  const farbe = getClassColorToken(zelle.className);
  const klassenIcon = getClassIconSrc(zelle.className);
  const blick = seite === "l" ? "east" : seite === "r" ? "west" : "south";
  const eigen = team.eigen;
  const kartenFarbe = (team.eigenInfo ?? team.gegnerKarten)?.karten[0]?.farbe;
  return (
    <div
      className={`spz${seite ? ` ${seite}` : ""}${eigen ? " eigen" : ""}${offen ? " pop-an" : ""}`}
      style={{ ["--kl" as string]: farbe ? KLASSEN_FARBE_VAR[farbe] : "var(--stumm)", ["--tf" as string]: team.farbe }}
      data-testid="arena-vorstellung-spieler"
      data-player-id={zelle.playerId}
    >
      <div className="info">
        <div className="n">{zelle.name}</div>
        <div className="kl">
          {klassenIcon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={klassenIcon} alt="" />
          ) : null}
          {zelle.className ?? "–"}
          {zelle.race ? <small>· {zelle.race}</small> : null}
        </div>
        {zelle.verletzt && !eigen ? (
          <div className="chips">
            <VerletztChip />
          </div>
        ) : null}
        {eigen && zelle.leiden?.length ? (
          <div className="chips" data-testid="arena-vorstellung-leiden">
            {zelle.leiden.map((l) => (
              <span key={l.id} className="leiden-marke is-pille" title={l.hover}>
                <LeidenIcon id={l.id} groesse={14} hover={false} />
                <span>{l.name}</span>
              </span>
            ))}
          </div>
        ) : null}
        {eigen && zelle.mutatorTreffer.length > 0 ? (
          <div className="chips">
            {zelle.mutatorTreffer.map((m) => (
              <span key={m} className="mutchip hit" title="Mutator-Treffer: Formschub in dieser Disziplin (+3,5 auf jedes Attribut je Treffer), kein Score">
                +{traitAnzeige(m)}
              </span>
            ))}
          </div>
        ) : null}
        {!eigen && zelle.karte ? (
          <div className="chips">
            <span
              className="chip karte"
              style={{ ["--kf" as string]: team.gegnerKarten?.karten[0]?.farbe ? KLASSEN_FARBE_VAR[team.gegnerKarten.karten[0].farbe] : "var(--gold)" }}
              title="Seine gelegte Formkarte (Einsatzliste steht): Wert dieses Spielers aus calculateFormModifierForSide"
              data-testid="arena-gegner-karte"
            >
              Karte {zelle.karte.wert > 0 ? "+" : ""}
              {zelle.karte.wert}
              {zelle.karte.farbbonus ? " · Farbbonus" : ""}
            </span>
          </div>
        ) : null}
        {eigen && (zelle.captain || zelle.form || zelle.moral != null || zelle.karte || zelle.verletzt) ? (
          <div className="chips">
            {zelle.verletzt ? <VerletztChip /> : null}
            {zelle.captain ? (
              <span className="cap" title={zelle.captainZuschlag != null ? `Kapitän: +${zelle.captainZuschlag.toLocaleString("de-DE")} Eignung in dieser Disziplin` : "Kapitän"}>
                K{zelle.captainZuschlag != null ? ` +${zelle.captainZuschlag.toLocaleString("de-DE")}` : ""}
              </span>
            ) : null}
            {zelle.form ? (
              <span
                className="form"
                title={`Form: ${zelle.form.wort}`}
                style={{ color: zelle.form.stufe > 0 ? "var(--gut)" : zelle.form.stufe < 0 ? "var(--warn)" : "var(--leise)" }}
              >
                <Ico n={zelle.form.stufe > 0 ? "auf" : zelle.form.stufe < 0 ? "ab" : "gleich"} />
                {zelle.form.wort}
              </span>
            ) : null}
            {zelle.moral != null ? <BcMoralGesicht wert={zelle.moral} groesse={18} /> : null}
            {zelle.karte ? (
              <span
                className="chip karte"
                style={{ ["--kf" as string]: kartenFarbe ? KLASSEN_FARBE_VAR[kartenFarbe] : "var(--gold)" }}
                title="Formkarte: Wert dieses Spielers aus calculateFormModifierForSide"
              >
                Karte {zelle.karte.wert > 0 ? "+" : ""}
                {zelle.karte.wert}
                {zelle.karte.farbbonus ? " · Farbbonus" : ""}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
      <Figur zelle={zelle} blick={blick} team={team} verletzt={zelle.verletzt} />
      <div className="wert">
        <small>Eignung</small>
        <b className="t">{zelle.eignungSpanne ? spannenText(zelle.eignungSpanne) : zelle.eignung ?? "–"}</b>
        <u title={zelle.slotBonus != null && zelle.roh != null ? `roh ${Math.round(zelle.roh)} ${bonusText(zelle.slotBonus)} Slot-Bonus` : undefined}>
          {zelle.eignungSpanne ? "Spanne" : zelle.slotBonus != null ? `im Slot · ${bonusText(zelle.slotBonus)}` : "im Slot"}
        </u>
        {zelle.aufschluesselung ? (
          <button
            type="button"
            className={`aw${offen ? " an" : ""}${zelle.aufschluesselung.verletzt ? " verl" : ""}`}
            data-testid="arena-wert-knopf"
            aria-expanded={offen}
            title="Was wirkt in dieser Disziplin? Basis, Form, Moral, Formkarte, Kapitän, Verletzung, Mutator"
            onClick={() => setOffen((o) => !o)}
          >
            Arena {zahl1(zelle.aufschluesselung.arenaWert)}
          </button>
        ) : null}
        {zelle.gegnerAufschluesselung ? (
          <button
            type="button"
            className={`aw${offen ? " an" : ""}`}
            data-testid="arena-gegner-wert-knopf"
            aria-expanded={offen}
            title="Woraus sich die Eignung des Gegners zusammensetzt: Basis und Rolle im Slot"
            onClick={() => setOffen((o) => !o)}
          >
            Aufschlüsselung
          </button>
        ) : null}
      </div>
      {offen && zelle.aufschluesselung ? (
        <div className={`aw-pop${oben ? " oben" : ""}`} role="dialog" aria-label={`Aufschlüsselung ${zelle.name}`}>
          <ArenaWertTabelle a={zelle.aufschluesselung} slotBonus={zelle.slotBonus} />
        </div>
      ) : null}
      {offen && zelle.gegnerAufschluesselung ? (
        <div className={`aw-pop${oben ? " oben" : ""}`} role="dialog" aria-label={`Aufschlüsselung ${zelle.name}`}>
          <GegnerWertTabelle a={zelle.gegnerAufschluesselung} karte={zelle.karte} />
        </div>
      ) : null}
    </div>
  );
}

type FeldSpalte = "rang" | "team" | "saison" | "staerke" | number;

/** Sortierwert einer Zeile im großen Feld; kleiner steht oben (Ränge aufsteigend, Stärke und Eignung absteigend). */
function feldWert(team: VorstellungTeam, spalte: FeldSpalte): number | string {
  if (spalte === "team") return team.name;
  if (spalte === "rang") return team.diszRang ? (team.diszRang.liga ?? team.diszRang.gesamt) : 999;
  if (spalte === "saison") return team.rang ?? 999;
  if (spalte === "staerke") return -(team.marke ?? 0) * 1000 - (team.eigen ? (team.kaderStaerke ?? 0) : 0);
  // Fremde Werte nur als Spanne: sortiert wird nach ihrer Mitte, damit die Reihenfolge den wahren Wert nicht verraet.
  const zelle = team.zellen[spalte];
  return -(zelle?.eignungSpanne ? (zelle.eignungSpanne.von + zelle.eignungSpanne.bis) / 2 : (zelle?.eignung ?? -1));
}

/** Große Staffel: oben das eigene Team mit seinen Läuferkarten, darunter das ganze Feld als sortierbare Liste. */
function GrossesFeldTafel({
  tafel,
  disziplinName,
  gewaehlt,
  waehle,
}: {
  tafel: VorstellungTafel;
  disziplinName: string;
  gewaehlt: number | null;
  waehle: (nr: number) => void;
}) {
  const [sort, setSort] = useState<{ spalte: FeldSpalte; dir: 1 | -1 }>({ spalte: "rang", dir: 1 });
  const eigen = tafel.teams.find((t) => t.eigen) ?? tafel.teams[0]!;
  const zeilen = [...tafel.teams].sort((a, b) => {
    const x = feldWert(a, sort.spalte);
    const y = feldWert(b, sort.spalte);
    return (typeof x === "string" ? x.localeCompare(String(y), "de") : x - Number(y)) * sort.dir;
  });
  const kopf = (spalte: FeldSpalte, inhalt: ReactNode, titel?: string) => (
    <button
      type="button"
      className={sort.spalte === spalte ? "an" : undefined}
      title={titel}
      onClick={() => setSort((alt) => ({ spalte, dir: alt.spalte === spalte ? (alt.dir === 1 ? -1 : 1) : 1 }))}
    >
      {inhalt}
    </button>
  );
  return (
    <div className="tafel pod gross" style={{ ["--k" as string]: tafel.slots.length }} data-testid="arena-vorstellung-tafel">
      <div className="eigene">
        <Teamkopf team={eigen} disziplinName={disziplinName} />
        {tafel.slots.map((slot, i) => (
          <SpielerZelle key={slot.slotIndex} zelle={eigen.zellen[i] ?? null} team={eigen} seite="" zeile={0} zeilenAnzahl={1} />
        ))}
      </div>
      <div className="feldliste" data-testid="arena-vorstellung-feld">
        <div className="fk">
          {kopf("rang", `${disziplinName}-Rang`)}
          {kopf("team", "Team")}
          {kopf("saison", "Saison")}
          {kopf("staerke", "Stärke", `Kaderstärke in ${disziplinName}: Mittel der besten 6, fremde Kader als Stufe`)}
          {tafel.slots.map((slot, i) => (
            <span key={slot.slotIndex} className="lauf">
              {kopf(i, `${tafel.zeilenName} ${slot.nr} · ${slot.label}`, "Nach Eignung sortieren")}
              <button type="button" className={`erkl${gewaehlt === slot.nr ? " an" : ""}`} aria-label={`Rolle ${slot.label} erklären`} onClick={() => waehle(slot.nr)}>
                ?
              </button>
              <VergleichMarke vergleich={tafel.vergleich[i] ?? null} />
            </span>
          ))}
        </div>
        {zeilen.map((team) => (
          <div
            key={team.teamId}
            className={`fz${team.teamId === eigen.teamId ? " eigen" : ""}`}
            style={{ ["--tf" as string]: team.farbe }}
            data-testid="arena-vorstellung-feldzeile"
            data-team-id={team.teamId}
          >
            <span className="t">{team.diszRang ? `${team.diszRang.liga ?? team.diszRang.gesamt}.` : "–"}</span>
            <span className="tn" title={team.name}>
              <Logo team={team} />
              <b>{team.name}</b>
              {team.manager.art === "mensch" ? <ManagerMarke team={team} /> : null}
            </span>
            <span className="t">{team.rang != null ? `${team.rang}.` : "–"}</span>
            <span className="st">
              {team.eigen ? (
                (team.kaderStaerke ?? "–")
              ) : team.marke != null ? (
                <>
                  <Balken marke={team.marke} />
                  {MARKE_WORT[team.marke]}
                </>
              ) : (
                "–"
              )}
            </span>
            {tafel.slots.map((slot, i) => {
              const zelle = team.zellen[i] ?? null;
              return (
                <span key={slot.slotIndex} className="lz" title={zelle?.name}>
                  <em>{zelle?.name ?? "unbesetzt"}</em>
                  <b className="t">{zelle?.eignungSpanne ? spannenText(zelle.eignungSpanne) : zelle?.eignung ?? "–"}</b>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ArenaVorstellung({
  disziplinName,
  disziplinNr,
  disziplinAnzahl,
  tafel,
  kulisse,
  listenGesperrt = true,
  hinweis,
  onStart,
  onQuickSim,
  quickSimGesperrt,
  onGanz,
  kurzfassungFehlt = false,
  festeFassung = null,
  bereit = true,
  ladeAnteil = null,
  ladeText = null,
  warnung = null,
  stoerung = null,
}: {
  disziplinName: string;
  disziplinNr: number;
  disziplinAnzahl: number;
  tafel: VorstellungTafel;
  /** Kulissenbild der Disziplin (hinter der Tafel) und ihr Name. */
  kulisse?: { bild: string | null; label: string | null } | null;
  listenGesperrt?: boolean;
  /** Satz zur Herkunft ("gezeigt = gebucht"), steht als Tooltip am Hinweis im Fuss. */
  hinweis: string;
  onStart: () => void;
  onQuickSim: () => void;
  quickSimGesperrt: boolean;
  /**
   * CLIMBING-KURZFASSUNG (26.12.): nur dort drei Wege (Kurzfassung / Ganzes Spiel / Nur Ergebnis). `onStart` bleibt der Hauptknopf,
   * `onGanz` startet ungeschnitten. `kurzfassungFehlt` (Motor ohne Kurzfassung) = alles wie in den anderen Disziplinen.
   * `festeFassung`: zu zweit folgt der Gast der Wahl des Gastgebers, damit beide dasselbe sehen.
   */
  onGanz?: () => void;
  kurzfassungFehlt?: boolean;
  festeFassung?: "kurz" | "ganz" | null;
  /**
   * Arena fertig geladen? Die Vorstellung steht schon waehrend des Ladens (18.12., Chris: der Ladebildschirm ist ueberfluessig):
   * bis dahin ist „Zur Arena“ ein Fortschrittsbalken und Quick-Sim gesperrt. Standard `true` (alter Weg ohne Laden).
   */
  bereit?: boolean;
  /** Fortschritt 0 bis 1 des Ladens; `null` = unbekannt (Balken laeuft nur als Hinweis mit). */
  ladeAnteil?: number | null;
  /** Kurzer Ladehinweis im Knopf, z. B. „Arena wird aufgebaut“. */
  ladeText?: string | null;
  /**
   * Ansage vor einer unumkehrbaren Handlung (z. B. „Dieser Spieltag schließt die Kaufphase“). Steht als Marke im Kopf der
   * Aufstellung statt auf einer eigenen Zwischenseite (19.12., Chris: der Zwischenschirm ist überflüssig).
   */
  warnung?: { kurz: string; lang: string } | null;
  stoerung?: VorraumStoerung | null;
}) {
  const art = tafel.art;
  const kurzWege = hatKurzfassung(tafel.disciplineId) && !kurzfassungFehlt;
  const hauptGanz = kurzWege && festeFassung === "ganz";
  // Große Staffel: die ganze Liga in einem Rennen. Vier Spalten reichen dafür nicht, die Tafel wird zur Liste.
  const grossesFeld = art === "pod" && tafel.teams.length > 4;
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const [popOffen, setPopOffen] = useState<string | null>(null);
  // ENTER / ESC wie im Abgabe-Dialog: Enter = „Zur Arena“ (sobald geladen), Esc schliesst zuerst die Slot-Erklaerung.
  // Auf Knoepfen und Zeilen loest Enter deren eigene Aktion aus; Wiederholung durch gehaltene Taste zaehlt nicht.
  const startRef = useRef({ bereit, onStart, gewaehlt, popOffen });
  startRef.current = { bereit, onStart, gewaehlt, popOffen };
  // KEIN TOTER KLICK WÄHREND DES LADENS (19.12., Chris: „musste teilweise zweimal auf den Arena-Button drücken“): ein Klick (oder
  // Enter) auf „Zur Arena“, solange die Arena noch lädt, wird vorgemerkt und startet sofort, wenn sie bereit ist.
  // Der Merker überlebt den Wechsel von der Vorlauf-Aufstellung zur Aufstellung des Hosts (neue Komponente, gleiche Paarung).
  const vormerkSchluessel = `${tafel.disciplineId}|${tafel.teams.map((team) => team.teamId).join(",")}`;
  const [vorgemerkt, setVorgemerktZustand] = useState(() => vormerkStand.schluessel === vormerkSchluessel && Date.now() < vormerkStand.bis);
  const setVorgemerkt = (wert: boolean) => {
    vormerkStand.schluessel = wert ? vormerkSchluessel : null;
    vormerkStand.bis = wert ? Date.now() + VORMERK_DAUER_MS : 0;
    setVorgemerktZustand(wert);
  };
  useEffect(() => {
    if (!bereit || !vorgemerkt) return;
    vormerkStand.schluessel = null;
    setVorgemerktZustand(false);
    startRef.current.onStart();
  }, [bereit, vorgemerkt]);
  useEffect(() => {
    const beiTaste = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const ziel = event.target instanceof Element ? event.target : null;
      if (event.key === "Escape") {
        if (startRef.current.popOffen != null) {
          event.preventDefault();
          event.stopPropagation();
          setPopOffen(null);
        } else if (startRef.current.gewaehlt != null) {
          event.preventDefault();
          event.stopPropagation();
          setGewaehlt(null);
        }
      } else if (event.key === "Enter") {
        if (ziel?.closest("button, a, input, textarea, select, [role='button']")) return;
        event.preventDefault();
        event.stopPropagation();
        if (!startRef.current.bereit) {
          setVorgemerkt(true);
          return;
        }
        startRef.current.onStart();
      }
    };
    window.addEventListener("keydown", beiTaste, true);
    return () => window.removeEventListener("keydown", beiTaste, true);
  }, []);
  const icon = getDisciplineIconSrc(tafel.disciplineId, disziplinName);
  const k = Math.max(tafel.k, 1);
  const waehle = (nr: number) => setGewaehlt((alt) => (alt === nr ? null : nr));
  const slotText = gewaehlt != null ? tafel.slots[gewaehlt - 1] : null;
  const zeilen = tafel.slots.map((slot, i) => {
    const vergleich = tafel.vergleich[i] ?? null;
    return (
      <div
        key={slot.slotIndex}
        className={`zeile${gewaehlt === slot.nr ? " wahl" : ""}${popZeile(popOffen) === i ? " pop-an" : ""}`}
        role="button"
        tabIndex={0}
        aria-pressed={gewaehlt === slot.nr}
        data-slot={slot.nr}
        data-testid="arena-vorstellung-zeile"
        onClick={() => waehle(slot.nr)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            waehle(slot.nr);
          }
        }}
      >
        {art === "duell" ? (
          <>
            {tafel.teams[0] ? <SpielerZelle zelle={tafel.teams[0].zellen[i] ?? null} team={tafel.teams[0]} seite="l" zeile={i} zeilenAnzahl={k} /> : <div />}
            <SlotZelle slot={slot} tafel={tafel} vergleich={vergleich} />
            {tafel.teams[1] ? <SpielerZelle zelle={tafel.teams[1].zellen[i] ?? null} team={tafel.teams[1]} seite="r" zeile={i} zeilenAnzahl={k} /> : <div />}
          </>
        ) : (
          <>
            <SlotZelle slot={slot} tafel={tafel} vergleich={vergleich} />
            {tafel.teams.map((team) => (
              <SpielerZelle key={team.teamId} zelle={team.zellen[i] ?? null} team={team} seite="" zeile={i} zeilenAnzahl={k} />
            ))}
          </>
        )}
      </div>
    );
  });
  const standardHinweis = grossesFeld
    ? "Oben dein Team, darunter alle Teams mit ihren Läufern."
    : art === "pod"
      ? "Gleiche Zeile = gleicher Slot in allen vier Teams."
      : (tafel.zeilenHinweis ?? "Gleiche Zeile = gleicher Slot auf beiden Seiten.");
  return (
    <PopKontext.Provider value={{ offen: popOffen, setOffen: setPopOffen }}>
    <div className="oly-vst-huelle" data-testid="arena-vorstellung" data-art={art}>
      <div className={`oly-vst${tafel.kapitaensMoment ? " mit-moment" : ""}`} style={kulisse?.bild ? { ["--bild" as string]: `url(${kulisse.bild})` } : undefined}>
        <div className="bild" aria-hidden />
        <div className="kopf">
          <div className="dz">
            {icon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={icon} alt="" />
            ) : null}
            <div>
              <div className="gk">
                Disziplin {disziplinNr} von {disziplinAnzahl} · {grossesFeld ? `Alle ${tafel.teams.length} Teams in einem Rennen` : art === "pod" ? "Vierergruppe · jeder gegen jeden" : "Duell"}
              </div>
              <h2>{disziplinName}</h2>
            </div>
          </div>
          <div className="schema" data-testid="arena-vorstellung-schema">
            {tafel.playoff ? (
              <div data-testid="arena-vorstellung-playoff">
                <small>Best of 3</small>
                <b className="t">2 Siege gewinnen</b>
              </div>
            ) : punkteSchema(art, tafel.siegPunkte, tafel.teams.length).map((eintrag, eIdx) => (
              <div key={eintrag.label} className={eIdx === 0 && !grossesFeld && tafel.siegPunkte >= 3 ? "drei" : undefined} data-testid={eIdx === 0 && !grossesFeld && tafel.siegPunkte >= 3 ? "arena-vorstellung-drei-punkte" : undefined}>
                <small>{eintrag.label}</small>
                <b className="t">{eintrag.punkte.toLocaleString("de-DE")} Pkt</b>
              </div>
            ))}
          </div>
          <div className="re">
            <MutatorChips mutatoren={tafel.mutatoren} />
            {grossesFeld ? (
              <span className="marke gold" data-testid="arena-podmarke" title="Die ganze Liga startet gemeinsam, es zählt der Platz im ganzen Feld">
                {tafel.teams.length} Teams
              </span>
            ) : art === "pod" ? (
              <span className="marke gold" data-testid="arena-podmarke" title="Vierergruppe: vier Teams gleichzeitig in einer Arena, Platz 1 bis 4">
                4 Teams · Pod
              </span>
            ) : null}
            {kulisse?.label ? (
              <span className="marke">
                <Ico n="ort" />
                {kulisse.label}
              </span>
            ) : null}
            {listenGesperrt ? (
              <span className="marke zu">
                <Ico n="schloss" />
                Taktiken gesperrt
              </span>
            ) : null}
            {warnung ? (
              <span className="marke warn" data-testid="arena-vorstellung-kaufwarnung" title={warnung.lang}>
                {warnung.kurz}
              </span>
            ) : null}
          </div>
        </div>
        {grossesFeld ? (
          <GrossesFeldTafel tafel={tafel} disziplinName={disziplinName} gewaehlt={gewaehlt} waehle={waehle} />
        ) : art === "pod" ? (
          <div className="tafel pod" data-testid="arena-vorstellung-tafel">
            <div className="kz">
              <div className="slot-kopf">
                <span className={`gk${k >= 5 ? " gross" : ""}`}>{k} Slots</span>
                <b>
                  Zeile = {tafel.zeilenName}
                  <br />
                  Spalte = Team
                </b>
              </div>
              {tafel.teams.map((team) => (
                <Teamkopf key={team.teamId} team={team} disziplinName={disziplinName} />
              ))}
            </div>
            <div className="zeilen" style={{ ["--k" as string]: k }}>
              {zeilen}
            </div>
          </div>
        ) : (
          <div className="tafel duell" data-testid="arena-vorstellung-tafel">
            {tafel.teams[0] ? <Teamtafel team={tafel.teams[0]} disziplinName={disziplinName} /> : <div />}
            <div className="zeilen" style={{ ["--k" as string]: k }}>
              {zeilen}
            </div>
            {tafel.teams[1] ? <Teamtafel team={tafel.teams[1]} disziplinName={disziplinName} /> : <div />}
          </div>
        )}
        {tafel.kapitaensMoment ? <KapitaensBauchbinde moment={tafel.kapitaensMoment} teams={tafel.teams} /> : null}
        <div className="fuss">
          <span className="hin" title={hinweis}>
            {slotText ? (
              <>
                <b>
                  {tafel.zeilenName} {slotText.nr} · {slotText.label}:
                </b>{" "}
                {slotText.text}
              </>
            ) : (
              <>
                <b>{standardHinweis}</b> Klick auf eine Zeile erklärt die Rolle.
              </>
            )}
          </span>
          {stoerung ? <StoerungZeile stoerung={stoerung} /> : (
          <div className="leg">
            <span>
              <i style={{ background: "var(--k-red)" }} />
              POW
            </span>
            <span>
              <i style={{ background: "var(--k-green)" }} />
              SPE
            </span>
            <span>
              <i style={{ background: "var(--k-blue)" }} />
              MEN
            </span>
            <span>
              <i style={{ background: "var(--k-yellow)" }} />
              SOC
            </span>
            <span>{tafel.teams.some((t) => t.zellen.some((z) => z?.eignungSpanne)) ? "Eignung: du mit Slot-Bonus, Gegner als Spanne aus deinem Scouting" : "Eignung: roh + Slot-Bonus, Gegner ohne Form, Moral"}</span>
          </div>
          )}
          <button type="button" className="btn neben" data-testid="arena-vorstellung-quicksim" onClick={onQuickSim} disabled={quickSimGesperrt || !bereit}>
            <Ico n="vor" />
            {kurzWege ? "Nur Ergebnis" : "Quick-Sim"}
          </button>
          {kurzWege && !hauptGanz && !stoerung?.fehler ? (
            <button
              type="button"
              className="btn neben"
              data-testid="arena-vorstellung-ganz"
              onClick={onGanz}
              disabled={!bereit || !onGanz || festeFassung === "kurz"}
              title={festeFassung === "kurz" ? "Die Fassung wählt der Gastgeber, damit ihr beide dasselbe seht." : "Das ganze Spiel ohne Schnitte ansehen."}
            >
              Ganzes Spiel
            </button>
          ) : null}
          {stoerung ? (
            <button type="button" className={`btn ${stoerung.fehler ? "haupt" : "neben"}`} data-testid="arena-neu-versuchen" onClick={stoerung.onErneut}>
              Neu versuchen
            </button>
          ) : null}
          {stoerung?.fehler ? null : (
          <button
            type="button"
            className={`btn haupt${bereit ? "" : " laedt"}${kurzWege && bereit && !hauptGanz ? " zweizeilig" : ""}`}
            data-testid="arena-vorstellung-start"
            data-bereit={bereit ? "1" : "0"}
            onClick={() => (bereit ? onStart() : setVorgemerkt(true))}
            aria-busy={!bereit}
            title={bereit ? "Enter" : (ladeText ?? "Die Arena wird im Hintergrund aufgebaut")}
          >
            {bereit ? (
              <>
                <Ico n="play" />
                {!kurzWege ? (
                  "Zur Arena"
                ) : hauptGanz ? (
                  "Ganzes Spiel ansehen"
                ) : (
                  <span className="zz">
                    <span>Kurzfassung ansehen</span>
                    <small>die entscheidenden Szenen, rund 2 Minuten</small>
                  </span>
                )}
              </>
            ) : (
              <>
                <i
                  className="balken"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={ladeAnteil != null ? Math.round(ladeAnteil * 100) : undefined}
                  style={{ ["--anteil" as string]: `${Math.round(Math.min(1, Math.max(0.04, ladeAnteil ?? 0.04)) * 100)}%` }}
                  aria-hidden
                />
                <span className="lt">{vorgemerkt ? "Startet, sobald die Arena geladen ist" : `Arena lädt${ladeText ? ` · ${ladeText}` : ""}`}</span>
              </>
            )}
          </button>
          )}
        </div>
      </div>
    </div>
    </PopKontext.Provider>
  );
}

/**
 * KAPITAENS-MOMENT (07.12., Mockup `kapitaen-07-12.html?ansicht=moment`): Bauchbinde der Binde des eigenen Teams vor der Disziplin. Kein Wuerfel:
 * sie zeigt die Form, die `kapitaensFormSeite` in genau dieser Disziplin bucht (gezeigt = gebucht). Negative Stufe: derselbe Moment in Rot.
 */
function KapitaensBauchbinde({ moment, teams }: { moment: NonNullable<VorstellungTafel["kapitaensMoment"]>; teams: VorstellungTafel["teams"] }) {
  const eigen = teams.find((t) => t.eigen) ?? null;
  const zelle = eigen?.zellen.find((z) => z?.playerId === moment.traegerId) ?? null;
  const bild = zelle?.portraitUrl ?? null;
  const minus = moment.moment.ton === "minus";
  return (
    <div className={`bauch${minus ? " minus" : ""}`} data-testid="arena-kapitaens-moment">
      {bild ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={bild} alt="" />
      ) : (
        <span className="binde-gross">K</span>
      )}
      <div className="text">
        <span className="gk">{moment.text.kopf}</span>
        <b>{moment.text.titel}</b>
        <span className="satz">{moment.text.satz}</span>
      </div>
      <div className="ch">
        {moment.text.chips.map((c) => (
          <span key={c} className={c.startsWith("Nerven") || c.startsWith("Spielplan") ? "g t" : "t"}>
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Die Vorstellung aus dem Spielstand: baut die Tafel (`baueVorstellungsTafel`) einmal je Eingabe und reicht sie
 * an `ArenaVorstellung`. Eigenes Team = `ownTeamId` (aktives Team des Managers), nie ein fester Name.
 */
export function ArenaVorstellungAusSpielstand({
  gameState,
  teamIds,
  ownTeamId,
  disciplineId,
  matchdayId,
  art,
  attributeSheets,
  gegnerOffen = false,
  verletzungsstand,
  mutatoren,
  kulisseVarianteId,
  ...rest
}: {
  gameState: GameState;
  teamIds: readonly string[];
  ownTeamId: string | null | undefined;
  disciplineId: string;
  matchdayId: string | null | undefined;
  art: "duell" | "pod";
  attributeSheets?: ReadonlyMap<string, Player["attributeSheetStats"]> | null;
  /** Bögen des Gegners noch unterwegs: Zahlen, die daran hängen, bleiben leer (Scouting-Spannen nicht, die kommen aus dem Spielstand). */
  gegnerOffen?: boolean;
  /** Verletzungsstand des Spieltags, derselbe wie im Kader-Adapter (Host: `verletzungsstandHeute`). */
  verletzungsstand?: ArenaVerletzungsstand | null;
  /** Mutator-Wurf dieser Disziplin (Host: `mutatorenByDisciplineId`). */
  mutatoren?: readonly string[] | null;
  kulisseVarianteId?: string | null;
  disziplinName: string;
  disziplinNr: number;
  disziplinAnzahl: number;
  hinweis: string;
  onStart: () => void;
  onQuickSim: () => void;
  quickSimGesperrt: boolean;
  onGanz?: () => void;
  kurzfassungFehlt?: boolean;
  festeFassung?: "kurz" | "ganz" | null;
  bereit?: boolean;
  ladeAnteil?: number | null;
  ladeText?: string | null;
  stoerung?: VorraumStoerung | null;
}) {
  const teamSchluessel = teamIds.join("|");
  const tafel = useMemo(
    () =>
      baueVorstellungsTafel({
        gameState,
        teamIds: teamSchluessel.split("|").filter(Boolean),
        ownTeamId,
        disciplineId,
        matchdayId,
        art,
        attributeSheets,
        gegnerOffen,
        verletzungsstand,
        mutatoren,
      }),
    [gameState, teamSchluessel, ownTeamId, disciplineId, matchdayId, art, attributeSheets, gegnerOffen, verletzungsstand, mutatoren],
  );
  const kulisse = kulisseFuerVorstellung(disciplineId, kulisseVarianteId);
  const kaufWarnung = useMemo(() => kaufphasenAnsage(gameState, ownTeamId), [gameState, ownTeamId]);
  return <ArenaVorstellung {...rest} tafel={tafel} kulisse={kulisse} listenGesperrt={tafel.listenGesperrt} warnung={kaufWarnung} />;
}
