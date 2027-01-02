"use client";

import { ppAusTagesKurve } from "@/lib/resolve/pp-tages-kurve";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import "./arena-hud-erlebnis.css";
import { maleFortsetzung } from "./arena-szenen-fortsetzung";
import ArenaSpielende from "./ArenaSpielende";
import { KampfKartenHover, KampfRolleSymbol, KampfRollenLegende } from "./ArenaHudKampf";
import { HoverKarte, type HoverKarteAusloeser } from "@/components/foundation/broadcast/HoverKarte";
import ArenaHudRegie from "./ArenaHudRegie";
import { ZustandReihe } from "./ArenaHudZustaende";
import type { HudZfEinblender } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { ZfEndKette, ZfEtappenTafel, ZfEtappenZeile, ZfGegenDieUhr, ZfGesamtTabelle, ZfMeldung, ZfRangliste, ZfRundfahrtEnde } from "./ArenaHudZeitfahren";
import { BlattLeistungLive, BlattSpieltagLive, BlattTabelleLive, BlattVerlaufLive, gruppenWertAnzeige } from "./ArenaOverlayBlaetter";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { getClassColorToken } from "@/app/foundation/classVisuals";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import {
  de1,
  duellStandText,
  duellVorn,
  siegerStandZahlen,
  erwartungImNebel,
  eignungsLage,
  erwartungAusEignung,
  erwartungImSpieltag,
  erwartungMitMindestwert,
  typischerTagesFaktor,
  tagesPpQuantile,
  impactImSpieltag,
  impactBisher,
  zustandsSchildSichtbar,
  erwartungsSatz,
  erwartungsHinweis,
  spanneText,
  hochrechnung,
  HUD_ZUSTAND_REGEL,
  HUD_ZUSTAND_TEXT,
  HUD_ZUSTAND_TEXT_MAUERSTURM,
  hudWertungsMass,
  grosseStaffelMass,
  hudZustand,
  impactRatingGruppen,
  parseStand,
  rangtreueFuer,
  vorzeichen1,
  type HudMotorStand,
  type HudZfEintrag,
  type HudZfStand,
  type ZfRangAnsicht,
  type ZfRangZeile,
  zfMitglied,
  zfRangliste,
  zfUmschalterNoetig,
  type TeamHilfe,
  type HudZustand,
  type NebelStufeHud,
} from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { kampfFormatBanner, kampfHoverZeilen, kampfLebenStufe, kampfProfilGilt, kampfPusteStufe, kampfRolleVon, kampfSupportText, kampfWartetText, type HudKampfSpieler, type HudKampfStand } from "@/lib/foundation/battle-arena/arena-hud-kampf";
import type { ArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import type { GrundRoh } from "@/lib/foundation/battle-arena/arena-spielende-gruende";
import {
  HUD_SKALA_MAX,
  HUD_SKALA_MIN,
  HUD_SKALA_SCHRITT,
  HUD_SKALA_STANDARD,
  groessteHudSkalaDiePasst,
  liesHudSkala,
  merkeHudSkala,
  normiereHudSkala,
} from "@/lib/foundation/battle-arena/arena-hud-skala";
import { getTeamControlSettings, getTeamOwner } from "@/lib/foundation/team-control-settings";
import { baueLiveSpieltag, baueLiveTabelle, gruppenPunkteFuerPlatz } from "@/lib/foundation/battle-arena/arena-overlay-live";
import type { ArenaWiedergabe } from "@/lib/foundation/battle-arena/arena-replay-umschlag";
import { arenaErwartungsQuantile, arenaPpsRolle, ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";
import { arenaKernAktivFuer } from "@/lib/resolve/arena-kern";
import { basketballFormatFuer } from "@/lib/resolve/basketball-regel";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { kampfRegelFuer } from "@/lib/resolve/kampf-regel";
import { zeitfahrenStreckeFuer } from "@/lib/resolve/zeitfahren-strecke";
import { takeshiKursFuer } from "@/lib/resolve/takeshi-kurs";
import { buehneInhaltFuer, istBuehneInhaltDisziplin } from "@/lib/resolve/buehne-inhalt";
import { spielzeitAnkerVariante } from "@/lib/resolve/spielzeit-regel";
import { dauerAnkerVariante, dauerWertFaktorFuer, tdmAnkerRespawn, tdmSerieFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { ArenaBildrate } from "./ArenaBildrate";
import { berechneDuellErgebnisE1 } from "@/lib/resolve/ergebnis-skala";
import { hockeyRegelFuer } from "@/lib/resolve/hockey-modus";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { basketballFormatVarianteFuer, footballFormatVarianteFuer, gewichthebenFormatVarianteFuer } from "@/lib/resolve/format-varianten";
import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { ppTagesankerFuer, weicheKappe } from "@/lib/resolve/pp-tagesanker";
import { wertungsModusFuer, WERTUNGS_MODUS_TABELLE } from "@/lib/resolve/wertungs-modus";
import { scoutFremdSichtFuer } from "@/lib/scouting/scout-fremd";
import { nebelStufeFuer } from "@/lib/training/trainings-vorlieben-sicht";
import { SpielerLink } from "@/components/foundation/broadcast";
import "@/app/foundation/battle-arena/arena-links.css";

/**
 * ARENA-HUD „SPIELERLEBNIS“ (28.11., Chris: „bau das, alles mit deinen Empfehlungen“; Mockup
 * public/mockups/arena-hud-spielerlebnis-28-11.html, Bau docs/design/arena-hud-bau-28-11.md).
 *
 * Liegt in der Vollflaeche der Spieltags-Arena als HUD UEBER dem Motor: Stand mit Wertungsmass-Band oben, Spielerkarten links
 * und rechts (Live-Impact gegen die eigene Erwartung, On Fire / laeuft nicht), Top-3-Leiste unten links, einblendbares Blatt
 * (Spieltag, Tabelle, Leistung, Verlauf). Die Bedienknoepfe haengen sich in die EINE vorhandene Bedienleiste des Motors
 * (`.ctrl`, bei Mini-DM `.mdffa-ctrl`) -- keine zweite Leiste.
 *
 * Reine Anzeige: der Motor wird nur ueber `window.__arena.hudErlebnis()` gelesen (Lesesonde, kein rr()), der Impact kommt
 * aus derselben Rechenstelle wie die PP-Buchung (`ppFuerArenaBoxscoreEintrag`). Wertungs-Fingerabdruck unberuehrt.
 */

/**
 * STEUERLEISTE NACH OBEN (07.12., Chris: „die steuerelemente könntest du während der arena nach ganz oben machen neben das du steuerst“).
 * Die Bedienleiste des Motors (`.ctrl`, bei Mini-DM `.mdffa-ctrl`) sitzt im HUD-Modus nicht mehr unten auf der Leinwand, sondern im
 * Platz `.oly-arena-buehne-bedien` der obersten Leiste der Bühne (rechts neben „Du steuerst“). Es zieht derselbe DOM-Knoten um, mit allen
 * Schaltern und Tastenkürzeln des Motors (Knöpfe tragen ihre IDs und Klick-Handler weiter) -- keine zweite Leiste, keine neue Schnittstelle.
 * Beim Verlassen des HUD-Modus (Seite, Vorraum, Abbau) geht der Knoten an seinen Platz im Motor zurück.
 */
type BedienUmzug = { el: HTMLElement; eltern: HTMLElement; nachfolger: Node | null };
function bedienSlotVon(container: HTMLElement): HTMLElement | null {
  return container.closest<HTMLElement>(".oly-arena-buehne")?.querySelector<HTMLElement>(".oly-arena-buehne-bedien") ?? null;
}
function bedienNachOben(wurzel: HTMLElement, slot: HTMLElement, umzuege: BedienUmzug[]): void {
  for (const sel of [".arenaraum > .ctrl", ".mdffa-leinwand > .mdffa-ctrl"]) {
    const neu = wurzel.querySelector<HTMLElement>(sel);
    if (!neu) continue;
    // Ein Motor-Neuaufbau (Team- oder Disziplinwechsel) bringt eine frische Leiste mit; die alte oben ist dann tot und geht weg.
    for (const alt of Array.from(slot.children)) if (alt.className === neu.className && alt !== neu) alt.remove();
    umzuege.push({ el: neu, eltern: neu.parentElement!, nachfolger: neu.nextSibling });
    slot.appendChild(neu);
  }
  slot.toggleAttribute("data-belegt", slot.childElementCount > 0);
}
function bedienZurueck(umzuege: BedienUmzug[], slot: HTMLElement | null): void {
  for (const u of umzuege.splice(0)) {
    if (!u.eltern.isConnected) {
      u.el.remove();
      continue;
    }
    u.eltern.insertBefore(u.el, u.nachfolger && u.nachfolger.parentNode === u.eltern ? u.nachfolger : null);
  }
  slot?.removeAttribute("data-belegt");
}

/**
 * Messung fuer die Einpassung der HUD-Groesse: Zahl der Maengel = ueberlappende HUD-Hauptteile (Eck-Knoepfe, Stand, Spielerkarten,
 * Fussleiste) plus abgeschnittene Texte innerhalb dieser Teile. Reine Leselogik, aendert nichts.
 */
function hudMaengel(host: HTMLElement): number {
  const wurzel = host.querySelector<HTMLElement>(".oly-hud-erlebnis");
  if (!wurzel) return 0;
  const teile = Array.from(wurzel.querySelectorAll<HTMLElement>(":scope > .hud.eck, :scope > .hud.sb, :scope > .hud.kol, :scope > .hud.zfrang, :scope > .hud.rating")).filter((e) => {
    const st = getComputedStyle(e);
    return st.display !== "none" && st.visibility !== "hidden" && e.offsetWidth > 2 && e.offsetHeight > 2;
  });
  const rects = teile.map((e) => e.getBoundingClientRect());
  let maengel = 0;
  for (let i = 0; i < rects.length; i++)
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) maengel++;
    }
  for (const t of teile) {
    for (const e of Array.from(t.querySelectorAll<HTMLElement>("*"))) {
      // Die Segmente der Beitragsbalken kuerzen ihre Beschriftung absichtlich (kleine Anteile), das ist kein Mangel.
      if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && !e.closest(".seg")) {
        const o = getComputedStyle(e);
        if (o.overflowX === "hidden" || o.textOverflow === "ellipsis") maengel++;
      }
    }
    if (t.scrollWidth > t.clientWidth + 1) maengel++;
  }
  const vb = window.innerWidth;
  for (const r of rects) if (r.left < -1 || r.right > vb + 1) maengel++;
  // Die Rangliste des Zeitfahrens steht untereinander: sie darf unten nicht aus dem Bild laufen.
  teile.forEach((t, i) => {
    if (t.classList.contains("zfrang") && rects[i].bottom > window.innerHeight - 1) maengel++;
  });
  return maengel;
}

export type ArenaHudKaderSpieler = { n: string; id: string };

/**
 * Duellkarten (23.12.): die Namen bleiben so lange wie moeglich stehen. Passt auch nur einer nicht ganz in seine Karte (z. B. bei
 * zweistelligen Staenden wie „10 : 5“), wird die ganze Leiste in Stufen enger: erst kleinere Zahlen und Bilder, dann Namen ohne
 * Bilder. Erst wenn auch das nicht reicht, stehen nur Bilder und Punkte (beide Namen im Hover), nie ein Rest wie „Z…“.
 */
function namenNurWennSiePassen(leiste: HTMLElement | null): void {
  if (!leiste) return;
  const karten = [...leiste.querySelectorAll<HTMLElement>(".pip")];
  const setze = (klasse: string, an: boolean) => karten.forEach((k) => k.classList.toggle(klasse, an));
  const eng = () => [...leiste.querySelectorAll<HTMLElement>(".pip .n")].some((n) => n.scrollWidth > n.clientWidth);
  ["dicht", "ohne-bild", "ohne-namen"].forEach((klasse) => setze(klasse, false)); // erst voll messen
  if (!eng()) return;
  setze("dicht", true);
  if (!eng()) return;
  setze("ohne-bild", true);
  if (!eng()) return;
  setze("ohne-bild", false);
  setze("ohne-namen", true);
}

type Fenster = { __arena?: { zeitfahrenRundfahrtWeiter?: () => boolean; zfProfil?: (modus?: "klein" | "zu") => string; hudErlebnis?: () => HudMotorStand; hudKampf?: () => HudKampfStand | null; seitenRand?: (l?: number, r?: number, ul?: number, ur?: number) => number[] } };

type SpielerModell = {
  key: string;
  n: string;
  seite: 0 | 1;
  playerId: string | null;
  portrait: string | null;
  /** Klasse des Spielers (nur Anzeige: Klassenfarbe am Impact-Rating unten). */
  klasse: string | null;
  eignung: number | null;
  nebel: { von: number; bis: number; mitte: number; exakt: boolean } | null;
  impact: number;
  /** Der Wert der Buchungskurve auf dem hochgerechneten Rohwert (am Ende: auf dem Rohwert selbst). */
  kurve: number;
  erwartung: number;
  erwartungSpanne: [number, number] | null;
  /** Kurzer Satz, wie die Erwartung entsteht (Eignung, Rang in der Gruppe, übliche PP). */
  erwartungHinweis: string;
  delta: number;
  /** Hochrechnung auf das Spielende mit Erwartung: nur für Zustandswörter und `delta`, nie als Rating. */
  prognose: number;
  fertig: boolean;
  /** Zustandswort unter dem Namen zeigen (nicht schon beim Anpfiff). */
  schild: boolean;
  zustand: HudZustand;
  rang: number;
  verlauf: number[];
  zeile: ReactNode;
  brett: number | null;
  dran: boolean;
  wartet: boolean;
  duellLabel: string | null;
  gebucht: boolean;
  team: TeamHilfe | null;
  /** Gruende fuer das Ergebnis (Ergebnisseite, nur bei gebuchtem Spiel): Verletzung, Kapitaen, Form, Rolle. */
  gruende: GrundRoh | null;
  /** Zeitfahren (Anzeige Scheibe 1): Live-Platz, Zeit, Abstand zum Vordermann, Punkte, Messpunkte; sonst null. */
  zf: HudZfEintrag | null;
};

/** Klassenfarben (rot POW, grün SPE, blau MEN, gelb SOC) wie in der Einsatzliste (`FORM_HEX`). */
const FARBE_KLASSE: Record<string, string> = { red: "#ff8b86", green: "#a8e7aa", blue: "#a9ccff", yellow: "#ffd987" };

const BLAETTER = [
  ["spieltag", "Spieltag", "1"],
  ["tabelle", "Tabelle", "2"],
  ["leistung", "Leistung", "3"],
  ["verlauf", "Verlauf", "4"],
] as const;
type Blatt = (typeof BLAETTER)[number][0];

/**
 * Spielerkarten ein-/ausblenden (Chris 29.11.: „Spieler-Scores einblendbar ÜBER dem Bild“). Taste S, Knopf „Spieler“ in der
 * Bedienleiste; je Betrachter gemerkt (nur eine Bequemlichkeit, deshalb Browser-Speicher), Standard: eingeblendet.
 */
export const SPIELERKARTEN_TASTE = "s";
/**
 * Alle Tasten der Arena, eine Liste fuer Hilfe-Tafel (Taste ?) und Wächter-Test. Reihenfolge = Reihenfolge in der Tafel.
 * Die Tasten selbst stehen in ArenaHudErlebnis (HUD) und im Motor (`hudTaste`, `liveStandTaste`): F = Vollbild gehoert dem HUD,
 * der Spielverlauf-Filter des Motors liegt seit 29.11. auf V (vorher F, vom HUD ohnehin abgefangen).
 */
export const ARENA_TASTEN: ReadonlyArray<readonly [string, string]> = [
  ["Leertaste", "Pause / Weiter (Mini-DM: nächste Runde aufdecken)"],
  ["T", "Tempo wechseln"],
  ["Tab gehalten", "Leistungstafel über dem Bild: Spieler, Impact, PP; Loslassen blendet aus"],
  ["1  2  3  4", "Spieltag · Tabelle · Leistung · Verlauf"],
  ["S", "Spielerkarten ein-/ausblenden"],
  ["P", "Bildraten-Anzeige ein/aus (Bilder pro Sekunde, zum Prüfen der Leistung)"],
  ["Umschalt+P", "Ruckel-Aufzeichner: 60 s mitschreiben und als Datei speichern (zum Finden von Rucklern)"],
  ["H", "HUD klein (nur Stand und Leiste) / groß"],
  ["F", "Vollbild ein/aus"],
  ["K", "Kamera wechseln (wo es mehrere gibt)"],
  ["L", "Live-Stand der Bühne (wo vorhanden)"],
  ["V", "Spielverlauf-Filter (Basketball)"],
  ["←  →", "Spielerkarte durchblättern (Basketball)"],
  ["?", "diese Tastenhilfe"],
  ["Esc", "Blatt oder Hilfe schließen (im Vollbild verlässt Esc das Vollbild)"],
];
export const SPIELERKARTEN_SPEICHER = "oly.arena-hud.spielerkarten";
/** Gleicher Speicherplatz wie in der Engine (arena-engine/61-10): "zu" = Hoehenprofil eingeklappt, sonst klein. */
const ZF_PROFIL_SPEICHER = "oly.arena.zf-profil";
export function liesSpielerkartenSichtbar(): boolean {
  try {
    return window.localStorage.getItem(SPIELERKARTEN_SPEICHER) !== "aus";
  } catch {
    return true;
  }
}
function merkeSpielerkartenSichtbar(sichtbar: boolean) {
  try {
    window.localStorage.setItem(SPIELERKARTEN_SPEICHER, sichtbar ? "an" : "aus");
  } catch {
    /* privates Fenster o. ae.: gilt dann nur fuer diese Ansicht */
  }
}

function portraitVon(player: Player | undefined): string | null {
  if (!player) return null;
  const url = (player as { portraitUrl?: string | null }).portraitUrl;
  if (typeof url === "string" && url.startsWith("/")) return url;
  const slug = player.id.toLowerCase().match(/^player-\d+-(.+)$/)?.[1];
  return slug ? `/portraits/${slug}.jpg` : null;
}

function zeitText(sek: number): string {
  const zehntel = Math.round(sek * 10) / 10;
  const m = Math.floor(zehntel / 60);
  const r = zehntel - m * 60;
  return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1).replace(".", ",")}`;
}

/** Erste Wörter, die allein keinen Namen ergeben (Generalprobe 23.12.: „The D“ stand als „The“ da): dann bleibt der ganze Name. */
const NAMENS_VORSATZ = new Set(["The", "Der", "Die", "Das", "Sir", "Lady", "Lord", "Prince", "Princess", "King", "Queen", "Captain", "Dr.", "Mr.", "Miss", "El", "La"]);
const vorname = (name: string) => {
  const erstes = name.split(" ")[0]!;
  return NAMENS_VORSATZ.has(erstes) ? name : erstes;
};

/** Kurzname für die engen Rating-Karten: Vorname; bei gleichem Vornamen im Team Vorname plus Anfangsbuchstabe. Der volle Name steht im Tooltip. */
function kurzName(name: string, team: string[]): string {
  const teile = name.trim().split(/\s+/);
  if (teile.length < 2 || NAMENS_VORSATZ.has(teile[0]!)) return name;
  const gleich = team.filter((n) => n.trim().split(/\s+/)[0] === teile[0]).length > 1;
  return gleich ? `${teile[0]} ${teile[teile.length - 1].charAt(0)}.` : teile[0];
}

function initialen(name: string | null | undefined): string {
  return (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

/** Porträt; fehlt es (kein Pfad oder Datei 404), stehen die Initialen da (wie im Vorraum), nie ein leeres Feld (29.11.). */
/** Die drei Messungen des Fahrers, dem die Kamera folgt (Entwurf 3.2): Messpunkt 1, Messpunkt 2, Ziel, jeweils gegen die beste Zeit dort. */
function ZfMessungen({ z, zf }: { z: HudZfEintrag; zf: HudZfStand }) {
  return (
    <span className="mess" data-testid="arena-zf-mess">
      {zf.mp.map((anteil, k) => {
        const t = z.mp[k] ?? null;
        const best = zf.mpBest[k]?.zeit ?? null;
        const d = t != null && best != null ? t - best : null;
        return (
          <span key={k} className={t == null ? "offen" : ""}>
            <small>Messpunkt {k + 1} · {Math.round(anteil * 100)} %</small>
            {t == null ? "noch offen" : (
              <>
                <b className="t">{zeitText(t)}</b>{" "}
                {d == null ? null : d < 0.05 ? <em className="t zf-vor">Bestzeit</em> : <em className="t zf-nach">+{de1(d)} s</em>}
              </>
            )}
          </span>
        );
      })}
      <span className={z.art === "ziel" ? "" : "offen"}>
        <small>Ziel</small>
        {z.zeit == null ? "noch offen" : <b className="t">{z.art === "faehrt" ? "~" : ""}{zeitText(z.zeit)}</b>}
      </span>
    </span>
  );
}

const ZF_BEZUG_WORT: Record<string, string> = { Freund: "Freunde", Bund: "Bundgenossen", Rivale: "Rivalen", Erzfeind: "Erzfeinde" };
const ZF_ROLLE_WORT = { berg: "Bergfahrer", sprint: "Sprinter", spez: "Spezialist für schlechten Untergrund" } as const;

/**
 * FOKUS-EINZELHEIT DES ZEITFAHRENS (29.12.): alles, was nicht dauerhaft in der Rangliste steht (Impact gegen die Erwartung,
 * Eignung, Strecke, Prognose, Messpunkte, Etappen, Rolle, Gruppe und Beziehungen, Kraft), zum Fahrer unter dem Mauszeiger.
 */
function ZfEinzelheit({ zeile, zf, x, teamName }: { zeile: ZfRangZeile; zf: HudZfStand; x: SpielerModell | undefined; teamName: string }) {
  const e = zeile.eintrag;
  const nebel = !!x?.nebel && !x.nebel.exakt;
  const g = zfMitglied(zf, e.id);
  const rolle = [e.rolle?.kap ? "Kapitän" : null, e.rolle?.typ ? ZF_ROLLE_WORT[e.rolle.typ] : null, e.pers ? `Typ: ${e.pers}` : null].filter(Boolean).join(" · ");
  const bezuege = (g?.mitglied.bz ?? []).map((b) => `${b.n} (${ZF_BEZUG_WORT[b.wort] ?? b.wort})`).join(", ");
  const zeit = e.zeit == null ? null : `${e.art === "faehrt" ? "~" : ""}${zeitText(e.zeit)}`;
  return (
    <>
      <h4>
        {e.n}
        <small>
          {teamName}
          {zeile.platz ? ` · Platz ${zeile.platz}` : ""}
        </small>
      </h4>
      <dl>
        {x ? (
          <>
            <dt>{x.gebucht ? "PP" : "Impact"}</dt>
            <dd className="t">
              {de1(x.impact)}{" "}
              {x.schild ? <em className={x.zustand}>
                  {HUD_ZUSTAND_TEXT[x.zustand]}
                </em> : null}
            </dd>
            <dt>Erwartung</dt>
            <dd className="t">{nebel && x.erwartungSpanne ? spanneText(x.erwartungSpanne) : de1(x.erwartung)}</dd>
          </>
        ) : null}
        {x?.nebel ? (
          <>
            <dt>Eignung</dt>
            <dd className="t">{x.nebel.exakt ? Math.round(x.nebel.mitte) : `${x.nebel.von}–${x.nebel.bis}`}</dd>
          </>
        ) : null}
        <dt>Strecke</dt>
        <dd className="t">{e.art === "wartet" ? `Start in ${zeitText(e.startIn ?? 0)}` : `${Math.round(e.pos * 100)} %`}</dd>
        {zeit ? (
          <>
            <dt>{e.art === "ziel" ? (zf.rundfahrt ? "Gesamtzeit" : "Zeit") : "Prognose"}</dt>
            <dd className="t">{zeit}</dd>
          </>
        ) : null}
        {zf.rundfahrt && e.etappen ? (
          <>
            <dt>Etappen</dt>
            <dd className="t">{e.etappen.map((t) => (t == null ? "–" : zeitText(t))).join(" · ")}</dd>
          </>
        ) : null}
        {zeile.kraft != null ? (
          <>
            <dt>Kraft</dt>
            <dd className="t">{zeile.kraft} %</dd>
          </>
        ) : null}
        {g ? (
          <>
            <dt>Gruppe</dt>
            <dd>
              {g.gruppe.name} · {g.gruppe.n}
              {g.mitglied.aus ? " · löst ab" : g.mitglied.fuehrt ? " · führt" : ""}
            </dd>
          </>
        ) : null}
        {bezuege ? (
          <>
            <dt>Bei ihm</dt>
            <dd>{bezuege}</dd>
          </>
        ) : null}
      </dl>
      {rolle ? <p>{rolle}</p> : null}
      {zf.rundfahrt ? null : <ZfMessungen z={e} zf={zf} />}
    </>
  );
}

function Por({ id, ...rest }: { id?: string | null; src: string | null; cls?: string; name?: string | null }) {
  return (
    <SpielerLink id={id} als="span" className="ba-bildlink">
      <PorBild {...rest} />
    </SpielerLink>
  );
}

function PorBild({ src, cls, name }: { src: string | null; cls?: string; name?: string | null }) {
  const [kaputt, setKaputt] = useState<string | null>(null);
  if (!src || kaputt === src) return <span className={`por leerb ini ${cls ?? ""}`} aria-hidden="true"><i>{initialen(name)}</i></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`por ${cls ?? ""}`} src={src} alt="" loading="lazy" onError={() => setKaputt(src)} />;
}

function Wappen({ teamId, kurz }: { teamId: string; kurz: string }) {
  const url = getStaticTeamLogoUrl(teamId);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img className="wap" src={url} alt="" /> : <span className="wap leerw">{kurz.slice(0, 3)}</span>;
}

function Symbole() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <symbol id="ohe-feuer" viewBox="0 0 24 24">
          <path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 12 18a5 5 0 0 1-5-5.5C7 10 9 9 9.5 6.5 11 8 12 5 12 2z" fill="#ff8a3c" stroke="#170c02" strokeWidth="1.2" />
          <path d="M12 11c.6 1.6 2 2.2 2 4a2 2 0 0 1-4 0c0-1.5 1.3-2 2-4z" fill="#ffe08a" />
        </symbol>
        <symbol id="ohe-kalt" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" fill="#17283d" stroke="#7fb4e6" strokeWidth="1.6" />
          <path d="M12 6v12M7 9l10 6M17 9L7 15" stroke="#7fb4e6" strokeWidth="1.8" strokeLinecap="round" />
        </symbol>
        <symbol id="ohe-tag" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></symbol>
        <symbol id="ohe-tab" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10" /></symbol>
        <symbol id="ohe-prof" viewBox="0 0 24 24"><path d="M2 19l6.5-10 4 6 3-4L22 19zM2 21.5h20" /></symbol>
        <symbol id="ohe-lei" viewBox="0 0 24 24"><path d="M4 20V11M10 20V4M16 20v-7M22 20H2" /></symbol>
        <symbol id="ohe-spl" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6M16 5.5a3 3 0 0 1 0 5.6M18 14.4c1.9.8 3 2.8 3 5.6" /></symbol>
        <symbol id="ohe-hud" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 9v11" /></symbol>
        <symbol id="ohe-voll" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></symbol>
        <symbol id="ohe-grs" viewBox="0 0 24 24"><path d="M5 19V5M5 12h10M19 8l-3 4 3 4M9 8L6 12l3 4" /><path d="M19 5v14" /></symbol>
        <symbol id="ohe-qs" viewBox="0 0 24 24"><path d="M4 5l8 7-8 7zM13 5l8 7-8 7z" /></symbol>
        <symbol id="ohe-hlp" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M9.2 9.4a2.9 2.9 0 0 1 5.6.9c0 1.9-2.8 2.3-2.8 4M12 17.4v.2" /></symbol>
      </defs>
    </svg>
  );
}

function Spark({ werte, erwartung, farbe }: { werte: number[]; erwartung: number; farbe: string }) {
  const y = (v: number) => (17 - (Math.max(0, Math.min(6, v)) / 6) * 15).toFixed(1);
  const n = Math.max(1, werte.length - 1);
  const pts = werte.map((v, i) => `${((i / n) * 100).toFixed(1)},${y(v)}`).join(" ");
  return (
    <svg className="spk" viewBox="0 0 100 18" preserveAspectRatio="none" aria-hidden>
      <path d={`M0 ${y(erwartung)}H100`} stroke="rgba(255,255,255,.35)" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
      {werte.length > 1 ? <polyline points={pts} fill="none" stroke={farbe} strokeWidth="2" vectorEffect="non-scaling-stroke" /> : null}
    </svg>
  );
}

const FARBE: Record<HudZustand, string> = { fire: "#ff8a3c", kalt: "#7fb4e6", gut: "#62d394", schw: "#ff6058", norm: "#f4e6c4", wartet: "#66738a", angeschlagen: "#ff6058" };

/** Große Staffel (Anschluss B1): Punkte wie formatPunkte, deutsches Komma, ganze Zahlen ohne „,0“ (4,5 / 4 / 3,5). */
const grossPunkte = (v: number | null | undefined): string => (v == null ? "–" : Number.isInteger(v) ? String(v) : String(Math.round(v * 10) / 10).replace(".", ","));
/** Große Staffel: der HUD-Streifen zeigt die ersten drei und das eigene Team (alle Teams der Liga stehen im Rangturm der Leinwand, voll im Blatt „Tabelle“). */
const GROSS_STREIFEN_TOP = 3;

export default function ArenaHudErlebnis({
  container,
  gameState,
  disciplineId,
  matchdayId,
  heimTeamId,
  gastTeamId,
  ownTeamId,
  heimKader,
  gastKader,
  kontext,
  disziplinName,
  wiedergabe = null,
  onQuickSim,
  quickSimLaeuft = false,
  eigenerAnlass = null,
}: {
  eigenerAnlass?: { klein: string; titel: string; text: string } | null;
  /** Der Container, in den der Host den Motor einhaengt (`containerRef`). */
  container: HTMLElement | null;
  gameState: GameState;
  disciplineId: string;
  matchdayId: string | null;
  heimTeamId: string;
  gastTeamId: string;
  ownTeamId: string | null;
  heimKader: ArenaHudKaderSpieler[];
  gastKader: ArenaHudKaderSpieler[];
  kontext: ArenaHudKontext | null;
  disziplinName: string;
  /**
   * REPLAY EINER GEBUCHTEN SEITE (06.12., lib/foundation/battle-arena/arena-replay-umschlag.ts): `"gebucht"` = Replay mit den
   * beim Buchen abgelegten Eingaben (bit-genau das gebuchte Spiel), `"heute"` = Replay OHNE Ablage, gerechnet auf dem heutigen
   * Spielstand -- dann stehen am Ende NICHT die gebuchten Zahlen neben dem anderen Spiel, sondern ein ehrlicher Hinweis.
   */
  wiedergabe?: ArenaWiedergabe;
  /**
   * QUICK-SIM (16.12.): rechnet das Spiel sofort bis zum Ergebnis durch (Motor `schnellDurch`, derselbe Verlauf wie beim Zuschauen,
   * nur ohne Anschauen). Der Knopf steht in der Bedienleiste, in der Testansicht wie am Spieltag. Das Ergebnis erscheint erst danach.
   */
  onQuickSim?: () => void;
  quickSimLaeuft?: boolean;
}) {
  // Welche Seite der Leinwand ist die eigene? Nur Anzeige: die Engine hebt damit Namen des eigenen Teams hervor (Spurt, 65-03).
  useEffect(() => {
    const fenster = window as unknown as { __olyArenaEigeneSeite?: number | null };
    fenster.__olyArenaEigeneSeite = ownTeamId ? (ownTeamId === heimTeamId ? 0 : ownTeamId === gastTeamId ? 1 : null) : null;
    return () => {
      fenster.__olyArenaEigeneSeite = null;
    };
  }, [ownTeamId, heimTeamId, gastTeamId]);

  const [stand, setStand] = useState<HudMotorStand | null>(null);
  // PROFIL KAMPF (TDM hinter dem Stempel arenaKern, P3): Lesesonde des Motors, gleicher Takt wie die Hauptlesung.
  const [kampfStand, setKampfStand] = useState<HudKampfStand | null>(null);
  const letzteKampfSignatur = useRef("");
  const [ziele, setZiele] = useState<{ overlay: HTMLElement; leiste: HTMLElement | null; wurzel: HTMLElement } | null>(null);
  const [aktiv, setAktiv] = useState(false);
  const [blatt, setBlatt] = useState<Blatt | null>(null);
  const [klein, setKlein] = useState(false);
  // HUD-Groesse (13.12.): je Mensch gemerkt (Besitzer des gesteuerten Teams), gilt fuer alle 20 Disziplinen gleich.
  const besitzerId = useMemo(() => {
    if (!ownTeamId) return null;
    try {
      return getTeamOwner(getTeamControlSettings(gameState, ownTeamId));
    } catch {
      return null;
    }
  }, [gameState, ownTeamId]);
  const [skalaWahl, setSkalaWahl] = useState<number>(() => liesHudSkala(besitzerId));
  const [skalaOffen, setSkalaOffen] = useState(false);
  const [popLage, setPopLage] = useState<CSSProperties | null>(null);
  const [fenster, setFenster] = useState<{ b: number; h: number }>(() => (typeof window === "undefined" ? { b: 1920, h: 1080 } : { b: window.innerWidth, h: window.innerHeight }));
  // Wirksame Stufe: gewaehlte Stufe, auf die groesste gekuerzt, bei der auf DIESEM Bildschirm nichts ueberlappt oder abgeschnitten wird.
  const [skalaWirksam, setSkalaWirksam] = useState<number>(() => liesHudSkala(besitzerId));
  useEffect(() => {
    // Besitzerwechsel (anderer Mensch im selben Browser): dessen gemerkten Wert holen -- Browser-Speicher, nicht ableitbar.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSkalaWahl(liesHudSkala(besitzerId));
  }, [besitzerId]);
  useEffect(() => {
    const m = () => setFenster({ b: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);
  const skalaSetzen = useCallback(
    (wert: number) => {
      const n = normiereHudSkala(wert);
      setSkalaWahl(n);
      merkeHudSkala(besitzerId, n);
    },
    [besitzerId],
  );
  const [hilfe, setHilfe] = useState(false);
  // Tab gehalten (29.11.): Leistungstafel ueber dem Bild, Loslassen stellt das vorherige Blatt wieder her.
  const [tabHalt, setTabHalt] = useState(false);
  const tabVorherRef = useRef<{ blatt: Blatt | null } | null>(null);
  const [istVollbild, setIstVollbild] = useState(false);
  // SPIELENDE (13.12.): Glas-Tafeln ueber der stehenden Arena, sobald das Spiel zu Ende ist; Taste E blendet sie aus und wieder ein.
  const [tafelnAus, setTafelnAus] = useState(false);
  const spielEnde = !!stand?.done;
  // Spielerkarten: gemerkter Zustand des Betrachters. Das HUD zeichnet erst nach dem ersten Motor-Takt (aktiv), also nie
  // auf dem Server -- der Speicher darf deshalb direkt beim Anlegen gelesen werden.
  const [karten, setKarten] = useState(() => (typeof window === "undefined" ? true : liesSpielerkartenSichtbar()));
  const [, setSortierung] = useState<{ spalte: string; richtung: 1 | -1 }>({ spalte: "imp", richtung: -1 });
  // ZEITFAHREN: „Etappe“ oder „Gesamt“ in der Rangliste; null = Standard (im Rennen die Etappe, am Ende die Gesamtwertung).
  const [zfAnsichtWahl, setZfAnsicht] = useState<ZfRangAnsicht | null>(null);
  const [einblender, setEinblender] = useState<{ key: string; zustand: "fire" | "kalt"; bis: number; impact: number; delta: number } | null>(null);
  const verlaufRef = useRef(new Map<string, Array<[fortschritt: number, impact: number, prognose: number]>>());
  const gemeldetRef = useRef(new Map<string, HudZustand>());
  const gezeigtRef = useRef(0); // Einblender in diesem Spiel
  const letzteSignatur = useRef("");
  const letzterFortschritt = useRef(0);

  // ---------- Motor lesen (4x je Sekunde), Ziele im Motor-DOM pflegen ----------
  useEffect(() => {
    if (!container) return;
    let overlay: HTMLElement | null = null;
    let leisteHost: HTMLElement | null = null;
    const umzuege: BedienUmzug[] = [];
    const slot = bedienSlotVon(container);
    const tick = () => {
      const wurzel = container.querySelector<HTMLElement>(".oly-battle-arena");
      const buehne = container.closest<HTMLElement>(".oly-arena-buehne");
      const voll = buehne?.getAttribute("data-voll") === "1";
      const frame = wurzel?.querySelector<HTMLElement>("#p2 .frame") ?? null;
      const a = (window as unknown as Fenster).__arena;
      const s = a?.hudErlebnis ? a.hudErlebnis() : null;
      const an = !!(voll && frame && s);
      setAktiv(an);
      if (!an || !wurzel || !frame || !s) {
        if (wurzel) wurzel.removeAttribute("data-hud-erlebnis");
        bedienZurueck(umzuege, slot);
        return;
      }
      if (slot) {
        // Neue Leiste im Motor (Neuaufbau) oder noch nicht umgezogen: nach oben holen. Schon umgezogene sind nicht mehr im Motor.
        if (wurzel.querySelector(".arenaraum > .ctrl, .mdffa-leinwand > .mdffa-ctrl")) bedienNachOben(wurzel, slot, umzuege);
        wurzel.toggleAttribute("data-bedien-oben", slot.childElementCount > 0);
        // Welche der beiden Motor-Leisten gilt: Mini-DM hat seine eigene (.mdffa-ctrl), alle anderen die Hauptleiste (.ctrl).
        slot.setAttribute("data-pod", s.pod?.art ?? "");
      }
      wurzel.setAttribute("data-hud-erlebnis", "1");
      wurzel.setAttribute("data-hud-pod", s.pod ? s.pod.art : "");
      wurzel.setAttribute("data-hud-disc", s.disc ?? "");
      // Spielerkarten links und rechts liegen ALS OVERLAY auf der vollen Leinwand (Chris 29.11.), ein-/ausblendbar (Taste S).
      wurzel.toggleAttribute("data-hud-karten", !s.pod && s.spieler.length > 0);
      if (!overlay || !overlay.isConnected || overlay.parentElement !== frame) {
        overlay?.remove();
        overlay = document.createElement("div");
        overlay.className = "oly-hud-erlebnis-host";
        frame.appendChild(overlay);
      }
      const leiste =
        (s.pod?.art === "mini-dm" ? wurzel.querySelector<HTMLElement>(".mdffa-ctrl") : wurzel.querySelector<HTMLElement>(".arenaraum>.ctrl")) ??
        (slot?.querySelector<HTMLElement>(s.pod?.art === "mini-dm" ? "#mdffaCtrl" : ".ctrl") ?? null);
      if (leiste && (!leisteHost || !leisteHost.isConnected || leisteHost.parentElement !== leiste)) {
        leisteHost?.remove();
        leisteHost = document.createElement("span");
        leisteHost.className = "oly-hud-erlebnis-bedien";
        leiste.appendChild(leisteHost);
      }
      const cv = wurzel.querySelector<HTMLElement>("#cv");
      // SEITENRAND (05.12.): liegen die Spielerkarten ueber der Leinwand, haelt die Buehnen-Anzeige der Engine (Seitentafeln, Ketten, Kopf)
      // diese Flaeche frei. Gemessen in logischen Leinwand-Pixeln: Breite je Seite (l, r) und Unterkante des Kartenstapels (ul, ur, in y;
      // auf 8 aufgerundet, damit die Anzeige nicht bei jeder Kartenhoehe wackelt). 0 bei ausgeblendeten Karten, im Pod oder ohne Leinwand.
      if (a?.seitenRand) {
        let l = 0;
        let r = 0;
        let ul = 0;
        let ur = 0;
        const kartenAn = wurzel.hasAttribute("data-hud-karten") && !wurzel.hasAttribute("data-hud-karten-aus");
        const kl = kartenAn ? overlay!.querySelector<HTMLElement>(".kol.l") : null;
        const kr = kartenAn ? overlay!.querySelector<HTMLElement>(".kol.r") : null;
        // Zeitfahren: nur links liegt etwas (die Rangliste), rechts bleibt das Rennen frei.
        const zr = kartenAn ? overlay!.querySelector<HTMLElement>(".zfrang") : null;
        if (cv && zr) {
          const cb = cv.getBoundingClientRect();
          const rb = zr.getBoundingClientRect();
          if (cb.width > 0 && rb.height > 2) {
            const mass = (a.seitenRand()[2] || 1240) / cb.width;
            l = Math.max(0, Math.round((rb.right - cb.left) * mass + 6));
            ul = Math.max(0, Math.ceil(((rb.bottom - cb.top) * mass + 6) / 8) * 8);
          }
        }
        if (cv && kl && kr) {
          const cb = cv.getBoundingClientRect();
          const logB = a.seitenRand()[2] || 1240;
          if (cb.width > 0) {
            const mass = logB / cb.width;
            const unterkante = (kol: HTMLElement) => {
              let unten = 0;
              for (const k of Array.from(kol.children)) {
                const kb = (k as HTMLElement).getBoundingClientRect();
                if (kb.height > 2) unten = Math.max(unten, kb.bottom);
              }
              return unten > 0 ? Math.max(0, Math.ceil((((unten - cb.top) * mass + 6) / 8)) * 8) : 0;
            };
            const kb = kl.getBoundingClientRect();
            const rb = kr.getBoundingClientRect();
            l = Math.max(0, Math.round((kb.right - cb.left) * mass + 6));
            r = Math.max(0, Math.round((cb.right - rb.left) * mass + 6));
            ul = unterkante(kl);
            ur = unterkante(kr);
          }
        }
        const alt = a.seitenRand();
        if (alt[0] !== l || alt[1] !== r || alt[3] !== ul || alt[4] !== ur) a.seitenRand(l, r, ul, ur);
      }
      setZiele((alt) => (alt && alt.overlay === overlay && alt.leiste === leisteHost && alt.wurzel === wurzel ? alt : { overlay: overlay!, leiste: leisteHost, wurzel }));
      // SPURT (29.12.): die Ergebnistafeln warten den Endstand-Nachlauf des Motors ab, sonst verdecken sie das zuschlagende
      // Zielgitter und den Sieger-Satz. Reine Anzeige; gebucht wird weiter ueber "oly-arena:ende".
      const nachlauf = (a as unknown as { endstandNachlaufStatus?: () => { aktiv: boolean } } | undefined)?.endstandNachlaufStatus;
      const gezeigt = s.done && s.disc === "spurt" && nachlauf?.().aktiv ? { ...s, done: false } : s;
      const sig = JSON.stringify(gezeigt);
      if (sig !== letzteSignatur.current) {
        letzteSignatur.current = sig;
        setStand(gezeigt);
      }
      const kampf = s.disc === "tdm" && a?.hudKampf ? a.hudKampf() : null;
      const ksig = JSON.stringify(kampf);
      if (ksig !== letzteKampfSignatur.current) {
        letzteKampfSignatur.current = ksig;
        setKampfStand(kampf);
      }
    };
    tick();
    const uhr = window.setInterval(tick, 250);
    return () => {
      window.clearInterval(uhr);
      overlay?.remove();
      leisteHost?.remove();
      bedienZurueck(umzuege, slot);
      const w = container.querySelector<HTMLElement>(".oly-battle-arena");
      w?.removeAttribute("data-bedien-oben");
      w?.removeAttribute("data-hud-erlebnis");
      w?.removeAttribute("data-hud-karten");
      w?.removeAttribute("data-hud-einb");
      w?.removeAttribute("data-hud-disc");
    };
  }, [container]);

  useEffect(() => {
    // Neues Spiel: die Tafeln stehen wieder offen. Solange das Spiel zu Ende ist, ist der alte Motor-Endstand unsichtbar (CSS).
    // Zustand zuruecksetzen, wenn ein neues Spiel beginnt -- bewusst aus dem Spielstand des Motors abgeleitet.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!spielEnde) setTafelnAus(false);
    ziele?.wurzel.toggleAttribute("data-hud-spielende", spielEnde);
    return () => ziele?.wurzel.removeAttribute("data-hud-spielende");
  }, [ziele, spielEnde]);
  useEffect(() => {
    ziele?.wurzel.toggleAttribute("data-hud-klein", klein);
  }, [ziele, klein]);
  // HUD-Groesse anlegen und auf dem Bildschirm einpassen (Messung der HUD-Teile, siehe hudMaengel).
  const passeEin = useCallback(() => {
    const w = ziele?.wurzel;
    const host = ziele?.overlay;
    if (!w || !host) return;
    const stufe = groessteHudSkalaDiePasst(
      skalaWahl,
      (prozent) => {
        w.style.setProperty("--hud-skala", String(prozent / 100));
        w.toggleAttribute("data-hud-gross", prozent > HUD_SKALA_STANDARD);
      },
      () => hudMaengel(host),
    );
    setSkalaWirksam((alt) => (alt === stufe ? alt : stufe));
  }, [ziele, skalaWahl]);
  useLayoutEffect(() => {
    // Messung des echten Layouts (Browser-DOM), nicht ableitbar; setzt nur die wirksame Stufe.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    passeEin();
  }, [passeEin, fenster, karten, klein, blatt, hilfe, stand?.pod?.art, stand?.spieler.length]);
  useEffect(() => {
    if (skalaWahl <= HUD_SKALA_STANDARD) return;
    // Inhalte wechseln (Namen, Pods): bei grosser Stufe alle 2 s neu einpassen.
    const uhr = window.setInterval(passeEin, 2000);
    return () => window.clearInterval(uhr);
  }, [skalaWahl, passeEin]);
  useEffect(() => {
    const w = ziele?.wurzel;
    return () => {
      w?.style.removeProperty("--hud-skala");
      w?.removeAttribute("data-hud-gross");
    };
  }, [ziele]);
  useEffect(() => {
    if (!skalaOffen) return;
    const zu = (e: Event) => {
      if (e.target instanceof Element && e.target.closest(".ohe-groesse, .ohe-groesse-pop")) return;
      setSkalaOffen(false);
    };
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setSkalaOffen(false);
      }
    };
    document.addEventListener("pointerdown", zu, true);
    document.addEventListener("keydown", taste, true);
    return () => {
      document.removeEventListener("pointerdown", zu, true);
      document.removeEventListener("keydown", taste, true);
    };
  }, [skalaOffen]);
  useEffect(() => {
    ziele?.wurzel.toggleAttribute("data-hud-karten-aus", !karten);
  }, [ziele, karten]);
  const kartenUmschalten = useCallback(() => {
    setKarten((v) => {
      merkeSpielerkartenSichtbar(!v);
      return !v;
    });
  }, []);

  // ---------- Szene fuellt die Flaeche: Fortsetzung hinter der Leinwand (arena-szenen-fortsetzung.ts) ----------
  // Die Leinwand steht ueber die volle Breite; was darueber/darunter bleibt (dort liegen Stand und Leisten), fuellt eine
  // unscharfe Spiegelung der Szene statt leerer Buehne. Etwa 15 Bilder je Sekunde, nur solange das HUD aktiv ist.
  const pod = stand?.pod?.art ?? null;
  useEffect(() => {
    if (!aktiv || !ziele) return;
    const frame = ziele.wurzel.querySelector<HTMLElement>("#p2 .frame");
    if (!frame) return;
    const ziel = document.createElement("canvas");
    ziel.className = "oly-arena-fortsetzung";
    ziel.setAttribute("aria-hidden", "true");
    ziel.setAttribute("data-testid", "arena-fortsetzung");
    frame.insertBefore(ziel, frame.firstChild);
    const zwischen = document.createElement("canvas");
    let bild = 0;
    let zuletzt = 0;
    const male = (t: number) => {
      bild = window.requestAnimationFrame(male);
      if (t - zuletzt < 66 || document.hidden) return;
      zuletzt = t;
      const quelle = ziele.wurzel.querySelector<HTMLCanvasElement>(pod === "mini-dm" ? "#mdffaCv" : "#cv");
      if (!quelle || !quelle.offsetParent) return;
      // Die Fortsetzung deckt die sichtbare Flaeche des Rahmens (Mini-DM scrollt darin), mit 12 px Ueberstand (CSS).
      ziel.style.top = `${frame.scrollTop - 12}px`;
      // Gemessen an der Fortsetzung selbst, damit das Bild darunter genau deckungsgleich liegt.
      const fr = ziel.getBoundingClientRect();
      const qr = quelle.getBoundingClientRect();
      ziele.wurzel.toggleAttribute("data-hud-rand-seite", qr.width < frame.clientWidth - 4);
      maleFortsetzung(ziel, quelle, { w: fr.width, h: fr.height }, { x: qr.left - fr.left, y: qr.top - fr.top, w: qr.width, h: qr.height }, zwischen);
    };
    bild = window.requestAnimationFrame(male);
    return () => {
      window.cancelAnimationFrame(bild);
      ziel.remove();
      ziele.wurzel.removeAttribute("data-hud-rand-seite");
    };
  }, [aktiv, ziele, pod]);
  // Eigene Plaetze: solange der eigene Einblender (On Fire / Laeuft nicht) steht, rutscht das Banner des Motors (Support, Rausgetackelt ...) darunter,
  // statt ihn zu ueberdecken oder verschluckt zu werden (Attribut steuert nur die Lage, arena-hud-erlebnis.css).
  useEffect(() => {
    ziele?.wurzel.toggleAttribute("data-hud-einb", !!einblender);
    ziele?.wurzel.toggleAttribute("data-hud-zf", !!stand?.zf);
  }, [ziele, einblender, stand?.zf]);

  // ZEITFAHREN, HUD-RUNDE 1 (18.12., Punkt 6): Einblender liegen nie uebereinander. Die Meldung der Engine (#bbugcallout: Abprall, Zieleinlauf, Support ...) hat Vorrang;
  // ihre Unterkante wird gemessen und als --zf-spur-unten ans HUD gegeben, darunter rutschen die Regie-Karte und die Tabelle (CSS), die Marke "On Fire" steht in ihrer
  // eigenen Spur links. Nur Anzeige, 7 Messungen je Sekunde und nur im Zeitfahren.
  const zfLaeuft = !!stand?.zf;
  // EINBLENDER-SLOT (20.12.): steht die Meldung der Engine (Support, Abprall ...), wartet der Regie-Einblender (Ablösung, Duell ...) kurz im Hintergrund und erscheint
  // danach an derselben Stelle: höchstens ein Einblender zugleich, nie zwei Karten übereinander über den Köpfen. Nur Anzeige.
  const [zfMeldungAn, setZfMeldungAn] = useState(false);
  const [zfEinbWarte, setZfEinbWarte] = useState<HudZfEinblender | null>(null);
  const zfEinbLive = stand?.zf?.regie?.einb ?? null;
  useEffect(() => {
    if (zfMeldungAn && zfEinbLive) setZfEinbWarte((w) => (w?.id === zfEinbLive.id ? w : zfEinbLive));
    if (!zfMeldungAn && zfEinbLive) setZfEinbWarte(null);
  }, [zfMeldungAn, zfEinbLive]);
  useEffect(() => {
    if (zfMeldungAn || !zfEinbWarte) return;
    const t = window.setTimeout(() => setZfEinbWarte(null), 2400);
    return () => window.clearTimeout(t);
  }, [zfMeldungAn, zfEinbWarte]);
  useEffect(() => {
    if (!ziele || !zfLaeuft) return;
    const wurzel = ziele.wurzel;
    const merke = (hud: HTMLElement | null, wert: string) => {
      if (!hud) return;
      if (wert) hud.style.setProperty("--zf-spur-unten", wert);
      else hud.style.removeProperty("--zf-spur-unten");
      hud.toggleAttribute("data-zf-meldung", !!wert);
      setZfMeldungAn(!!wert);
    };
    const takt = window.setInterval(() => {
      const hud = ziele.overlay.querySelector<HTMLElement>(".oly-hud-erlebnis");
      const c = wurzel.querySelector<HTMLElement>("#bbugcallout");
      if (!hud) return;
      const rc = c && !c.hidden && c.classList.contains("zu") ? c.getBoundingClientRect() : null;
      if (!rc || rc.height < 4) return merke(hud, "");
      const rh = hud.getBoundingClientRect();
      merke(hud, `${Math.max(0, Math.round(rc.bottom - rh.top))}px`);
    }, 140);
    // Das Rangband (mit Gruppenleiste) ragt unten ueber die Oberkante der Leinwand hinaus: die Meldung der Engine sitzt darunter, nie halb dahinter.
    const takt2 = window.setInterval(() => {
      const c = wurzel.querySelector<HTMLElement>("#bbugcallout");
      const sb = ziele.overlay.querySelector<HTMLElement>(".hud.sb");
      const eltern = c?.offsetParent as HTMLElement | null | undefined;
      if (!sb || !eltern) return;
      const ueber = Math.max(0, Math.round(sb.getBoundingClientRect().bottom - eltern.getBoundingClientRect().top));
      wurzel.style.setProperty("--zf-ueberhang", `${ueber}px`);
    }, 300);
    return () => {
      window.clearInterval(takt);
      window.clearInterval(takt2);
      wurzel.style.removeProperty("--zf-ueberhang");
      merke(ziele.overlay.querySelector<HTMLElement>(".oly-hud-erlebnis"), "");
    };
  }, [ziele, zfLaeuft]);

  // Hoehenprofil unten (Engine 61-10): klein oder eingeklappt, gemerkt im Browser; die Engine liest denselben Speicherplatz beim Start.
  const [zfProfilZu, setZfProfilZu] = useState(() => {
    try {
      // Ohne gemerkte Wahl eingeklappt (29.12.): die Rangliste zeigt den Stand schon, das Profil wäre die zweite Fassung davon.
      return typeof window !== "undefined" && window.localStorage.getItem(ZF_PROFIL_SPEICHER) !== "klein";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!zfLaeuft) return;
    (window as unknown as Fenster).__arena?.zfProfil?.(zfProfilZu ? "zu" : "klein");
  }, [zfLaeuft, zfProfilZu]);

  // ---------- feste Daten je Spiel: Spieler, Eignung, Nebel, Erwartung ----------
  const disc = stand?.disc ?? disciplineId;
  const playersById = useMemo(() => new Map(gameState.players.map((p) => [p.id, p] as const)), [gameState.players]);
  const teamsById = useMemo(() => new Map(gameState.teams.map((t) => [t.teamId, t] as const)), [gameState.teams]);
  const playerCount = useMemo(() => {
    const row = (gameState.seasonState?.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
    const slot = [row?.discipline1, row?.discipline2].find((k) => k?.disciplineId === disc);
    if (slot && typeof slot.playerCount === "number") return slot.playerCount;
    const d = gameState.disciplines.find((x) => x.id === disc);
    return typeof d?.playerCount === "number" ? d.playerCount : null;
  }, [gameState.seasonState?.disciplineSchedule, gameState.disciplines, matchdayId, disc]);
  const ppSkala = useMemo(() => ppSkalaModus(gameState, matchdayId), [gameState, matchdayId]);
  const regel = useMemo((): "alt" | "neu" | "defense" | "rang" | "rollen" | "shootout" | "dreier" | "schicht" | "seil" | "goalline" | "spielzeitAlt" => {
    // FORMAT-VARIANTEN (29.11.): als Sandsack-Schicht gezogenes Gewichtheben-Spiel -> Referenz und Anker der Schicht.
    // FORMAT-VARIANTEN (30.11.): als Goal-Line-Stand gezogenes Football-Spiel -> Referenz und Anker des Goal-Line-Stands.
    // TAUZIEHEN: laeuft der Motor das Seil (auch in der Testansicht), gelten dessen Referenz und Anker.
    if (disc === "gewichtheben" && stand?.gewichthebenFormat === "seil") return "seil";
    if (disc === "football") return footballFormatVarianteFuer(gameState, matchdayId) ?? "neu";
    // SPIELZEIT-REGEL (30.11., lib/resolve/spielzeit-regel.ts): alte Spielzeit (Gewichtheben, Basketball) -> die Anker davor.
    if (disc === "gewichtheben") return gewichthebenFormatVarianteFuer(gameState, matchdayId) ?? (spielzeitAnkerVariante(gameState, disc) === "spielzeitAlt" ? "spielzeitAlt" : "neu");
    // HOCKEY-SHOOTOUT (29.11., lib/resolve/hockey-modus.ts): eigene Referenz, eigene Anker.
    // HOCKEY KUERZER (01.12.): Feldspiel "rollen" mit der alten Spielzeit -> die Anker davor (`hockeySpielzeitAlt`).
    if (disc === "hockey") return spielzeitAnkerVariante(gameState, disc, matchdayId) ?? hockeyRegelFuer(gameState, matchdayId);
    // FORMAT-VARIANTEN (29.11.): als Dreier-Shootout gezogenes Spiel -> Referenz und Anker des Dreiers.
    if (disc === "basketball") {
      const bf = basketballFormatVarianteFuer(gameState, matchdayId) ?? basketballFormatFuer(gameState, matchdayId);
      return (bf === "defense" || bf === "rang") && spielzeitAnkerVariante(gameState, disc) === "spielzeitAlt" ? "spielzeitAlt" : bf;
    }
    if (disc === "breaking") return breakingFormatFuer(gameState, matchdayId) === "gauntlet" ? "alt" : "neu";
    // KAMPF-REGEL (28.11., lib/resolve/kampf-regel.ts): TDM-Gefecht mit der alten Zielwahl -> alte Referenz und Anker.
    if (disc === "tdm" || disc === "mini-dm") return kampfRegelFuer(gameState, matchdayId);
    // ZEITFAHREN-STRECKE (28.11., lib/resolve/zeitfahren-strecke.ts): alte Strecke -> alte Referenz und Anker.
    if (disc === "time-trial") return zeitfahrenStreckeFuer(gameState, matchdayId) === "alt" ? "alt" : "neu";
    // TAKESHI-KURS (29.11., lib/resolve/takeshi-kurs.ts): alter Kurs -> alte Referenz und Anker.
    if (disc === "takeshis-castle") return takeshiKursFuer(gameState, matchdayId) === "alt" ? "alt" : "neu";
    // BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): ein Block -> alte Referenz und Anker.
    if (istBuehneInhaltDisziplin(disc)) return buehneInhaltFuer(gameState, disc, matchdayId) === "alt" ? "alt" : "neu";
    return "neu";
  }, [gameState, matchdayId, disc, stand?.gewichthebenFormat]);
  const modus = useMemo(() => wertungsModusFuer(gameState, disc, matchdayId), [gameState, disc, matchdayId]);
  // PROFIL KAMPF (TDM-Benchmark P3): nur TDM und nur hinter dem Stempel `arenaKern` (derselbe Stempel wie im Motor-Umschlag, gezeigt = gebucht).
  // Bei Stempel „alt“ sieht TDM aus wie vorher. Das Profil traegt nur Anzeige (Rolle, Ausschaltungen, Support-Spalte), nie Wertung.
  const kampfProfil = useMemo(() => kampfProfilGilt(disc, arenaKernAktivFuer(gameState, matchdayId)), [gameState, matchdayId, disc]);
  const kampfAn = kampfProfil && !!kampfStand;
  const formatBanner = kampfAn ? kampfFormatBanner(kampfStand?.format) : null;
  const kampfJeKey = useMemo(() => new Map<string, HudKampfSpieler>((kampfStand?.spieler ?? []).map((k): [string, HudKampfSpieler] => [`${k.seite === 1 ? 1 : 0}|${k.n}`, k])), [kampfStand]);
  // REGIE (TDM-Benchmark P5): Regie-Feld, kleines Fenster und Karte nur fuer TDM hinter dem Stempel `arenaKern` (gezeigt = gebucht, dieselbe Abfrage wie im Motor-Umschlag).
  const regieAn = useMemo(() => disc === "tdm" && arenaKernAktivFuer(gameState, matchdayId), [gameState, matchdayId, disc]);
  /**
   * Die Gruppe, in der die Lage einer Eignung gemessen wird: die Eignung ALLER Eingesetzten dieser Disziplin an diesem Spieltag
   * (beide Ligen, Einsatzliste der Vorschau; dieselbe Gruppe, ueber die der Tagesanker die PP verteilt). Fehlt die Liste, ersatzweise
   * je Team die besten n der ganzen Liga -- die liegen aber ueber den wirklich Eingesetzten und druecken die Erwartung etwas.
   */
  const gruppe = useMemo(() => {
    const ids = kontext?.eingesetzteIds ?? [];
    if (ids.length >= 4) {
      const eingesetzt = ids
        .map((id) => playersById.get(id)?.disciplineRatings?.[disc])
        .filter((w): w is number => typeof w === "number" && Number.isFinite(w));
      if (eingesetzt.length >= 4) return eingesetzt;
    }
    const n = Math.max(1, playerCount ?? 4);
    const jeTeam = new Map<string, number[]>();
    for (const r of gameState.rosters) {
      const w = playersById.get(r.playerId)?.disciplineRatings?.[disc];
      if (typeof w !== "number" || !Number.isFinite(w)) continue;
      const arr = jeTeam.get(r.teamId) ?? [];
      arr.push(w);
      jeTeam.set(r.teamId, arr);
    }
    return [...jeTeam.values()].flatMap((arr) => arr.sort((a, b) => b - a).slice(0, n));
  }, [kontext?.eingesetzteIds, gameState.rosters, playersById, disc, playerCount]);
  const namenJeSeite = useMemo(() => {
    const karte = (kader: ArenaHudKaderSpieler[]) => {
      const zaehl = new Map<string, number>();
      for (const k of kader) zaehl.set(k.n, (zaehl.get(k.n) ?? 0) + 1);
      return new Map(kader.filter((k) => zaehl.get(k.n) === 1).map((k) => [k.n, k.id] as const));
    };
    return [karte(heimKader), karte(gastKader)] as const;
  }, [heimKader, gastKader]);
  // DAUER NACH KADERGROESSE (30.11.): dieselben Anker-Faktoren wie die Buchung (gezeigt = gebucht).
  const dauerFaktor = useMemo(() => dauerWertFaktorFuer(gameState, disc, playerCount, matchdayId), [gameState, disc, playerCount, matchdayId]);
  // TAGESANKER (13.12.): gebucht wird mit dem Tagesfaktor und der weichen Kappe (lib/resolve/pp-tagesanker.ts); die Anzeige rechnet
  // Impact UND Erwartung auf derselben Skala (typischer Faktor der Disziplin), sonst lag die Erwartung 30 bis 40 % zu niedrig.
  const tagesanker = useMemo(() => ppTagesankerFuer(gameState, matchdayId), [gameState, matchdayId]);
  const feldQuantile = useMemo(
    () => arenaErwartungsQuantile(disc, playerCount, "feld", regel === "alt" ? "alt" : regel === "shootout" ? "shootout" : regel === "dreier" ? "dreier" : regel === "schicht" ? "schicht" : regel === "seil" ? "seil" : regel === "goalline" ? "goalline" : "neu", dauerFaktor),
    [disc, playerCount, regel, dauerFaktor],
  );
  const ppUngedeckelt = useCallback(
    (wert: number, torwart: boolean) =>
      ppFuerArenaBoxscoreEintrag({ disciplineId: disc, wert, torwart, playerCount, ppSkala, regel, deckel: false, ...(dauerFaktor ? { dauerFaktor } : {}) }),
    [disc, playerCount, ppSkala, regel, dauerFaktor],
  );
  const tagesFaktor = useMemo(
    () => (tagesanker && feldQuantile && gruppe.length > 0 ? typischerTagesFaktor({ quantile: feldQuantile, ppUngedeckelt: (w) => ppUngedeckelt(w, false), feldGroesse: gruppe.length }) : null),
    [tagesanker, feldQuantile, gruppe.length, ppUngedeckelt],
  );
  const ppAusWert = useCallback(
    (wert: number, torwart: boolean) =>
      tagesFaktor != null
        ? Math.round(weicheKappe(Math.max(0, ppUngedeckelt(wert, torwart)) * tagesFaktor) * 100) / 100
        : ppFuerArenaBoxscoreEintrag({ disciplineId: disc, wert, torwart, playerCount, ppSkala, regel, deckel: true, ...(dauerFaktor ? { dauerFaktor } : {}) }),
    [tagesFaktor, ppUngedeckelt, disc, playerCount, ppSkala, regel, dauerFaktor],
  );
  // VERTEILUNG DES SPIELTAGS (22.12.): liegt die Buchung vor, liest die Erwartung dort ab, was heute ueblich war. Bei einer
  // Wiederholung mit heutigem Spielstand („heute“) bleibt die gezogene Referenz.
  const tagQuantile = useMemo(() => (wiedergabe === "heute" ? null : tagesPpQuantile(kontext?.tagesPp ?? [])), [kontext?.tagesPp, wiedergabe]);
  const quantileFuer = useCallback(
    (torwart: boolean) => arenaErwartungsQuantile(disc, playerCount, arenaPpsRolle(disc, torwart, regel), regel === "alt" ? "alt" : regel === "shootout" ? "shootout" : regel === "dreier" ? "dreier" : regel === "schicht" ? "schicht" : regel === "seil" ? "seil" : regel === "goalline" ? "goalline" : "neu", dauerFaktor),
    [disc, playerCount, regel, dauerFaktor],
  );
  const erwartungCache = useRef(new Map<string, { pp: number; wert: number }>());
  useEffect(() => {
    erwartungCache.current.clear();
    verlaufRef.current.clear();
    gemeldetRef.current.clear(); gezeigtRef.current = 0;
  }, [disc, playerCount, ppSkala, regel, dauerFaktor, tagesFaktor, tagQuantile]);
  const erwartungFuer = useCallback(
    (eignung: number | null, torwart: boolean) => {
      const schluessel = `${eignung ?? "?"}|${torwart ? 1 : 0}`;
      const alt = erwartungCache.current.get(schluessel);
      if (alt) return alt;
      const quantile = quantileFuer(torwart);
      const lage = eignung == null ? 0.5 : eignungsLage(eignung, gruppe);
      const rho = rangtreueFuer(disc);
      const ausReferenz = quantile ? erwartungAusEignung({ lage, rho, quantile, ppAusWert: (w) => ppAusWert(w, torwart) }) : { pp: 0, wert: 0 };
      // Gebuchter Spieltag: PP aus dessen Verteilung; `wert` (Rohwert fuer die Hochrechnung) bleibt aus der Referenz.
      // Gebuchter Spieltag: dieselbe Funktion wie die Buchung (`erwartetePp`, gezeigt = gebucht).
      const pp = tagQuantile ? erwartungImSpieltag({ disciplineId: disc, eignung, gruppe, tagQuantile }) : ausReferenz.pp;
      // Anzeige-Erwartung mit Mindestwert (Chris, 13.12.: von keinem Spieler erwartet man 0).
      const e = erwartungMitMindestwert({ pp, wert: ausReferenz.wert });
      erwartungCache.current.set(schluessel, e);
      return e;
    },
    [disc, gruppe, ppAusWert, quantileFuer, tagQuantile],
  );

  // ---------- Modell je Lesung ----------
  const modell = useMemo(() => {
    if (!stand) return null;
    const p = stand.fortschritt;
    if (p + 0.02 < letzterFortschritt.current || (!stand.laeuft && p === 0 && letzterFortschritt.current > 0.05)) verlaufRef.current.clear();
    letzterFortschritt.current = p;
    const istPod = !!stand.pod;
    const sortierteDuelle = stand.duelle ?? null;
    const spieler: SpielerModell[] = stand.spieler.map((s) => {
      const seite = (s.seite === 1 ? 1 : 0) as 0 | 1;
      const playerId = namenJeSeite[seite].get(s.n) ?? null;
      const player = playerId ? playersById.get(playerId) : undefined;
      const eignungRoh = player?.disciplineRatings?.[disc];
      const eignung = typeof eignungRoh === "number" && Number.isFinite(eignungRoh) ? eignungRoh : null;
      const teamId = seite === 0 ? heimTeamId : gastTeamId;
      const stufe: NebelStufeHud = !ownTeamId || teamId === ownTeamId || !playerId ? 2 : nebelStufeFuer(gameState, ownTeamId, playerId);
      // Spannen-Spiel: fremde Eignung nur als Scouting-Spanne (dieselbe wie im Profil), auch die Erwartung hängt an ihr.
      const scoutSpanne = ownTeamId && teamId !== ownTeamId && player ? scoutFremdSichtFuer(gameState, ownTeamId, player)?.disziplinen[disc] ?? null : null;
      const torwart = !!s.torwart;
      const { erwartung: erw, spanne, nebel } = erwartungImNebel(eignung, stufe, (e) => erwartungFuer(e, torwart), scoutSpanne);
      const gebuchtPp = stand.done && playerId && kontext && wiedergabe !== "heute" ? kontext.gebuchtePp[playerId] : undefined;
      const fortschritt = stand.done ? 1 : s.fortschritt;
      const hochgerechnet = hochrechnung({ wert: s.wert, fortschritt, erwartet: erw.wert, art: s.art, basis: s.basis });
      // Erst die Umrechnung dieses Spieltags (trifft am Ende die Buchung), sonst die Lage in der gezogenen Verteilung.
      const kurve = wiedergabe === "heute" ? null : kontext?.ppKurve;
      const hatKurve = ppAusTagesKurve(kurve, hochgerechnet, torwart) != null;
      const rohVerteilung = tagQuantile ? quantileFuer(torwart) : null;
      const impactRoh = hatKurve || (tagQuantile && rohVerteilung)
        ? impactImSpieltag({ hochgerechnet, erwartetRoh: erw.wert, erwartung: erw.pp, fortschritt, quantile: rohVerteilung, tagQuantile, ppAusTag: (w) => ppAusTagesKurve(kurve, w, torwart) })
        : ppAusWert(hochgerechnet, torwart);
      // Die Zahl selbst zeigt nur das Gesehene (31.12.); `impactRoh` (mit Erwartung) bleibt als Kurs für die Zustandswörter.
      const ppBisher = ppAusTagesKurve(kurve, s.wert, torwart)
        ?? (tagQuantile && rohVerteilung
          ? impactImSpieltag({ hochgerechnet: s.wert, erwartetRoh: s.wert, erwartung: 0, fortschritt: 1, quantile: rohVerteilung, tagQuantile })
          : ppAusWert(s.wert, torwart));
      const bisher = stand.done ? impactRoh : impactBisher({ pp: ppBisher, fortschritt });
      const impact = typeof gebuchtPp === "number" ? gebuchtPp : bisher;
      const prognose = stand.done ? impact : impactRoh;
      const key = `${seite}|${s.n}`;
      const hist = verlaufRef.current.get(key) ?? [];
      if (stand.laeuft || stand.done || p > 0) {
        if (!hist.length || hist[hist.length - 1]![0] < p - 0.004 || stand.done) {
          if (!(stand.done && hist.length && hist[hist.length - 1]![0] >= 1)) hist.push([p, impact, prognose]);
        }
      }
      verlaufRef.current.set(key, hist.slice(-80));
      const duell = sortierteDuelle?.find((d) => d.brett === s.brett) ?? null;
      // ZEITFAHREN (28.11.): wer noch auf der Rampe steht, wartet; wem die Kamera folgt, ist „dran“ (Goldrand, grosse Karte).
      const wartet = (!!duell && duell.status === "offen" && !stand.done) || (!!s.live?.rampe && !stand.done);
      return {
        key,
        n: s.n,
        seite,
        playerId,
        portrait: portraitVon(player),
        klasse: player?.className ?? null,
        eignung,
        nebel,
        impact,
        kurve: bisher,
        erwartung: erw.pp,
        erwartungSpanne: spanne,
        erwartungHinweis: erwartungsHinweis({ eignung, nebel, gruppe, erwartung: erw.pp, erwartungSpanne: spanne }),
        prognose,
        // Live: Abstand des Kurses zur Erwartung; am Ende Impact minus Erwartung.
        delta: prognose - erw.pp,
        fertig: !!stand.done,
        schild: false,
        zustand: "norm" as HudZustand,
        rang: 0,
        verlauf: [0, ...hist.map((h) => h[1])],
        zeile: null,
        brett: s.brett ?? null,
        dran: (!!duell?.dran && duell.status !== "fertig") || (!!s.live?.fokus && !!s.live?.faehrt),
        wartet,
        duellLabel: null,
        gebucht: typeof gebuchtPp === "number",
        team: s.team ?? null,
        gruende: typeof gebuchtPp === "number" && playerId ? kontext?.gruende?.[playerId] ?? null : null,
        zf: stand.zf?.reihe.find((e) => e.n === s.n && e.seite === seite) ?? null,
        _s: s,
      } as SpielerModell & { _s: typeof s };
    });
    const alle = [...spieler].sort((a, b) => b.impact - a.impact);
    alle.forEach((x, i) => (x.rang = i + 1));
    for (const x of spieler) {
      const hist = verlaufRef.current.get(x.key) ?? [];
      let vorher = hist.length ? hist[0]![2] : x.prognose;
      for (const [hp, , hv] of hist) if (hp <= p - HUD_ZUSTAND_REGEL.trendFenster) vorher = hv;
      const eigen = stand.done ? 1 : (x as SpielerModell & { _s: { fortschritt: number } })._s.fortschritt;
      x.zustand = x.wartet ? "wartet" : hudZustand({ impact: x.prognose, erwartung: x.erwartung, trend: x.prognose - vorher, obereHaelfte: x.rang <= spieler.length / 2, fortschritt: eigen });
      // Wer sein Duell gewonnen hat oder vorne liegt, „läuft“ nicht „nicht“ (Abgleich 29.11.: Crumbsage 8:2 stand als „läuft
      // nicht“): bei Sieg oder Führung höchstens „unter Wert“.
      // ZEITFAHREN: dieselben Zustände wie Band und Zeile. Ohne Zeit (vor Messpunkt 1) gibt es noch keine Aussage, ein Platz in der
      // oberen Hälfte ist nie „läuft nicht“ und einer in der unteren nie „On Fire“.
      if (x.zf && !x.wartet && x.zustand !== "norm") {
        if (x.zf.zeit == null) x.zustand = "norm";
        else if (x.zustand === "kalt" && x.zf.platz != null && x.zf.platz <= spieler.length / 2) x.zustand = "schw";
        else if (x.zustand === "fire" && x.zf.platz != null && x.zf.platz > spieler.length / 2) x.zustand = "norm";
      }
      if (x.zustand === "kalt") {
        const d = sortierteDuelle?.find((dd) => dd.brett === x.brett) ?? null;
        if (d && duellVorn(d, x.seite)) x.zustand = "schw";
      }
      // MAUERSTURM: wer noch nicht an der Mauer war und nichts getroffen hat, wartet -- über ihn gibt es noch keine Aussage.
      const mw = (x as SpielerModell & { _s: HudMotorStand["spieler"][number] })._s.live?.mauer;
      if (mw && !stand.done && !mw.geklettert && mw.treffer === 0) x.zustand = "wartet";
      const roh = (x as SpielerModell & { _s: HudMotorStand["spieler"][number] })._s;
      if (roh.verletzt) x.zustand = "angeschlagen";
      // „Etwas getan“ = eigener Zuwachs über dem festen Sockel. Nicht im TDM: dort bekommt jeder schon fürs Stehenbleiben Anteil.
      x.schild = zustandsSchildSichtbar({ zustand: x.zustand, fortschritt: eigen, hatGetan: roh.art === "summe" && roh.wert - (roh.basis ?? 0) > 0 });
    }
    const seiteSumme = [0, 1].map((t) => spieler.filter((x) => x.seite === t).reduce((a, x) => a + Math.max(0, x.impact), 0) || 1);
    // Zeile unter dem Namen: was der Spieler gerade tut, im Mass der Disziplin.
    for (const x of spieler as Array<SpielerModell & { _s: HudMotorStand["spieler"][number] }>) {
      const s = x._s;
      const anteil = `trägt ${Math.round((Math.max(0, x.impact) / seiteSumme[x.seite]!) * 100)} %`;
      const duell = sortierteDuelle?.find((d) => d.brett === x.brett) ?? null;
      if (s.bd) {
        // BASKETBALL-DREIER-SHOOTOUT (29.11.): Treffer-Punkte, Treffer/Würfe, Wurfgüte (erwartete Punkte).
        const h = s.bd;
        x.zeile = <><b className="t">{h.punkte}</b> Punkte · {h.treffer}/{h.wuerfe} Treffer · Güte {de1(h.guete)}</>;
        x.duellLabel = duell?.label ?? null;
        x.dran = h.dran;
        x.wartet = !h.dran && h.wuerfe === 0 && !stand.done && stand.fortschritt > 0;
      } else if (s.hs) {
        // HOCKEY-SHOOTOUT (29.11.): Tore · Schüsse · xG (Schütze) bzw. Paraden · Gegentore · Fangquote (Torwart).
        const h = s.hs;
        const aufs = h.paraden + h.gegentore;
        x.zeile = s.torwart
          ? <><b className="t">{h.paraden}</b> Paraden · {h.gegentore} Gegentore{aufs ? <> · {Math.round((h.paraden / aufs) * 100)} %</> : null}</>
          : <><b className="t">{h.tore}</b> Tore · {h.schuesse} Schüsse · xG {de1(h.xg)}{h.twSchuesse ? <> · TW {h.gegentore} GT</> : null}</>;
        x.duellLabel = duell?.label ?? null;
        x.dran = h.dran;
        x.wartet = !h.dran && h.schuesse + h.twSchuesse === 0 && !stand.done && stand.fortschritt > 0;
      } else if (s.gs) {
        // GEWICHTHEBEN „DIE SCHICHT“ (29.11.): Beitrag zum Silo-kg (ganze kg, wie der Boxscore), Stationspfad, Wechsel; im Solo-Modus das Slot-Duell.
        const g = s.gs;
        const pfad = g.stationen.length ? g.stationen.join("→") : String(g.station ?? "?");
        x.zeile = <><b className="t">{g.kg}</b> kg · Station {pfad}{g.wechsel ? <> · {g.wechsel}× gewechselt</> : null}</>;
        if (duell) {
          const ergebnis = duell.status === "fertig" && duell.punkte != null ? ((duell.punkte > 0.5) === (x.seite === 0) ? " · gewonnen" : duell.punkte === 0.5 ? " · remis" : " · verloren") : "";
          x.duellLabel = `${duell.label ?? "Slot"}${ergebnis}`;
        }
      } else if (s.gf) {
        // FOOTBALL-GOAL-LINE-STAND (30.11.): Touchdowns · Yards · Blocks (gewonnen / alle) · Güte.
        const g = s.gf;
        x.zeile = <><b className="t">{g.tds}</b> TD · {de1(g.yards)} Yd · Blocks {g.blockSiege}/{g.bloecke} · Güte {de1(g.guete)}</>;
        x.dran = g.dran;
        const duellG = duell;
        x.duellLabel = duellG?.label ?? null;
      } else if (duell) {
        const gegner = (x.seite === 0 ? duell.b : duell.a).join(" & ");
        const eigen = duell.stand ? (x.seite === 0 ? duell.stand : [duell.stand[1], duell.stand[0]]) : null;
        const nr = sortierteDuelle!.indexOf(duell) + 1;
        const ergebnis = duell.status === "fertig" && duell.punkte != null ? ((duell.punkte > 0.5) === (x.seite === 0) ? " · gewonnen" : duell.punkte === 0.5 ? " · remis" : " · verloren") : duell.pause ? " · Pause" : duell.status === "live" && (!duell.wort || duell.dran) ? " · läuft" : "";
        x.duellLabel = `${duell.a.length > 1 || duell.b.length > 1 ? "Doppel" : `${duell.wort ?? "Duell"} ${nr}`}${ergebnis}`;
        x.zeile = duell.status === "offen" ? <>wartet · gegen {gegner}</> : <><b className="t">{eigen ? duellStandText({ status: duell.status, stand: [eigen[0]!, eigen[1]!], punkte: null }, " : ") : duell.status === "live" ? "läuft" : ""}</b>{eigen && duell.einheit ? ` ${duell.einheit}` : ""} · gegen {gegner}</>;
      } else if (x.zf && stand.zf) {
        // ZEITFAHREN, ANZEIGE SCHEIBE 1 (14.12.): Abstand zum Vordermann mit Namen statt Impact-Anteil. Live-Platz und Zeit kommen aus der
        // Anzeige-Rechnung der Engine (64-06 zfAnzeigeStand), im Ziel dieselben Werte wie die Buchung.
        const z = x.zf;
        if (z.art === "wartet") x.zeile = <>Rampe · Start in <b className="t">{zeitText(z.startIn ?? 0)}</b></>;
        else if (z.zeit == null) x.zeile = <>{z.pos < 0.1 ? "gerade gestartet" : "unterwegs"} · {Math.round(z.pos * 100)} % der Strecke</>;
        else if (z.platz === 1 || z.vorder == null) x.zeile = z.art === "ziel" ? <b className="t">Bestzeit</b> : <>auf Kurs <b className="t">Bestzeit</b></>;
        else x.zeile = <><b className="t">+{de1(z.zumVorder ?? 0)} s</b> auf {z.vorder}</>;
      } else if (stand.chassis === "bahn" && s.live?.mauer) {
        // MAUERSTURM (30.12.): Höhe statt Strecke, dazu was der Spieler geleistet hat.
        const m = s.live.mauer;
        const taten = [m.halt ? `${m.halt}× gehalten` : null, m.treffer ? `${m.treffer} Treffer` : null].filter(Boolean).join(" · ");
        x.zeile = m.geklettert
          ? <><b className="t">{de1(m.hoehe)} m</b>{m.rang ? ` · Rang ${m.rang}` : ""}{m.oben ? " · oben" : m.verletzt ? " · verletzt" : ""} · {taten || anteil}</>
          : m.rolle === "wirft" || m.rolle === "fertig"
            ? <>{m.rolle === "fertig" ? "warf" : "wirft"} von oben{taten ? ` · ${taten}` : ""}</>
            : <>wartet auf die Mauer{taten ? ` · ${taten}` : ""}</>;
        x.wartet = !m.geklettert && m.rolle === "wartet" && !stand.done && !taten;
      } else if (stand.chassis === "bahn" && s.live?.platz != null) {
        // ZEITFAHREN (28.11., docs/design/zeitfahren-laenger-28-11.md Abschnitt 4): Live-Platz, Prognose und Abstand des Fahrenden
        // (wie die Blase im Bild), im Ziel Zeit und Platz, auf der Rampe die Startuhr.
        const l = s.live;
        const platz = <b className="t">{l.platz}.</b>;
        if (l.zeit != null) x.zeile = <>{platz} · <b className="t">{zeitText(l.zeit)}</b> · {anteil}</>;
        else if (l.rampe) x.zeile = <>Rampe · Start in <b className="t">{zeitText(l.startIn ?? 0)}</b></>;
        else if (l.luecke)
          x.zeile = (
            <>
              {platz} · <b className={`t ${l.luecke.sek < 0 ? "zf-vor" : "zf-nach"}`}>{l.luecke.sek < 0 ? "−" : "+"}{de1(Math.abs(l.luecke.sek))} s</b>{" "}
              {l.luecke.bezug === "Hot Seat" ? "Hot Seat" : "Bestzeit"}
              {l.prognose != null ? <> · ~{zeitText(l.prognose)}</> : null}
            </>
          );
        else x.zeile = <>{platz} · {Math.round(s.fortschritt * 100)} % {l.prognose != null ? <>· ~{zeitText(l.prognose)}</> : null}</>;
      } else if (stand.chassis === "bahn" && s.live?.hatz) {
        const h = s.live.hatz;
        x.zeile =
          h.gitter != null ? (
            <>gepackt am Gitter {h.gitter} · <b className="t">Platz {h.rang}</b></>
          ) : h.rang != null ? (
            <>{h.rang === 1 ? <b className="t">Sieger der Hatz</b> : <>durchgekommen · <b className="t">Platz {h.rang}</b></>} · {anteil}</>
          ) : (
            <>im Rennen · Welle {h.welle} von {h.wellen} · {anteil}</>
          );
      } else if (stand.chassis === "bahn") {
        x.zeile = s.live?.zeit != null ? <><b className="t">{zeitText(s.live.zeit)}</b> · {anteil}</> : <>{Math.round(s.fortschritt * 100)} % der Strecke · {anteil}</>;
      } else {
        x.zeile = <>{anteil}</>;
      }
    }
    // Stand und Ergebnis
    const zahlen = stand.seiten ?? parseStand(stand.stand);
    // Q2 (20.12.): Regeltext ("Bei N gegen N") nennt die Zahl der Figuren, die wirklich auf dem Feld stehen -- in der Testansicht (ohne Spieltag)
    // ist `playerCount` nur der Standardwert der Disziplin (5), gespielt wird aber mit dem vollen Kader (6 gegen 6). Im Spieltag zaehlt der Platz.
    const n0Feld = spieler.filter((x) => x.seite === 0).length;
    const n1Feld = spieler.filter((x) => x.seite === 1).length;
    const anzahlRegel = matchdayId == null && n0Feld > 0 && n0Feld === n1Feld ? n0Feld : playerCount;
    const massRoh = hudWertungsMass(disc, stand.wertungsModus ?? modus, anzahlRegel, istPod, stand.hockeyModus ?? (regel === "shootout" ? "shootout" : null), stand.basketballFormat ?? stand.gewichthebenFormat ?? stand.footballFormat ?? stand.climbingFormat ?? (regel === "goalline" ? "goalline" : regel === "dreier" ? "dreier" : regel === "schicht" ? "schicht" : regel === "seil" ? "seil" : stand.showcase ? "doppel" : null), tdmSerieFuer(gameState, disc, matchdayId));
    const mass = stand.staffelGross ? grosseStaffelMass(massRoh, stand.staffelGross.teams) : massRoh;
    let e1: [number, number] | null = null;
    if (zahlen && !istPod) {
      const [a, b] = zahlen;
      const mittel = (t: number) => {
        const l = spieler.filter((x) => x.seite === t);
        return l.length ? l.reduce((s, x) => s + x.impact, 0) / l.length : null;
      };
      const anders = !!(stand.wertungsModus && WERTUNGS_MODUS_TABELLE[disc] && stand.wertungsModus !== WERTUNGS_MODUS_TABELLE[disc]!.heute);
      // HOCKEY-SHOOTOUT (29.11.): Margen des Shootouts (Tore bzw. gewonnene Duelle), wie die Buchung (legacy-matchday-resolve-engine).
      const shootout = disc === "hockey" && (stand.hockeyModus === "shootout" || regel === "shootout");
      // BASKETBALL-DREIER-SHOOTOUT (29.11.): Margen des Dreier-Shootouts (Punkte bzw. gewonnene Duelle), wie die Buchung.
      const dreier = disc === "basketball" && (stand.basketballFormat === "dreier" || regel === "dreier");
      // GEWICHTHEBEN „DIE SCHICHT“ (29.11.): Margen in kg (Team-Score) bzw. gewonnenen Duellen (Solo-Duelle).
      const schicht = disc === "gewichtheben" && (stand.gewichthebenFormat === "schicht" || regel === "schicht");
      const seil = disc === "gewichtheben" && (stand.gewichthebenFormat === "seil" || regel === "seil");
      // FOOTBALL-GOAL-LINE-STAND (30.11.): Margen des Goal-Line-Stands (Touchdowns bzw. gewonnene Duelle).
      const goalline = disc === "football" && (stand.footballFormat === "goalline" || (regel as string) === "goalline");
      // BEST OF 3 (01.12.): TDM-Serie -> Anker `duellSerie` (Seitenstand = gewonnene Gefechte, E1 aus dem Leistungsabstand), wie die Buchung.
      const tdmSerie = disc === "tdm" && dauerAnkerVariante(gameState, disc, matchdayId) === "serie";
      // TDM-RESPAWN (13.12.): Seitenstand = Ausschaltungen, E1 aus dem eigenen Anker `duellRespawn`, wie die Buchung.
      const tdmRespawn = tdmAnkerRespawn(gameState, disc, matchdayId) === "respawn";
      e1 = berechneDuellErgebnisE1({
        disciplineId: disc,
        playerCount,
        outcome: a > b ? "win" : a < b ? "loss" : "draw",
        marge: Math.abs(a - b),
        seiten: [a, b],
        leistungEigen: mittel(0),
        leistungGegner: mittel(1),
        variante: seil ? "seil" : tdmRespawn ? "respawn" : tdmSerie ? "serie" : goalline ? ((stand.wertungsModus ?? modus) === "solo" ? "goallineSolo" : "goalline") : schicht ? ((stand.wertungsModus ?? modus) === "solo" ? "schichtSolo" : "schicht") : dreier ? ((stand.wertungsModus ?? modus) === "solo" ? "dreierSolo" : "dreier") : shootout ? ((stand.wertungsModus ?? modus) === "solo" ? "shootoutSolo" : "shootout") : anders ? "modusAnders" : undefined,
      }).ergebnis;
    }
    // Am Ende steht das gebuchte Ergebnis da (gezeigt = gebucht), sobald es vorliegt -- nicht im Replay auf dem heutigen
    // Spielstand (`wiedergabe === "heute"`): dort zeigt das Spiel ein anderes Ergebnis, die Buchung nennt der Hinweis.
    const gebuchtesE1 = stand.done && wiedergabe !== "heute" ? kontext?.paarungen.find((pa) => pa.eigenes)?.ergebnis ?? null : null;
    if (gebuchtesE1 && !istPod) {
      const eigen = kontext!.paarungen.find((pa) => pa.eigenes)!;
      e1 = eigen.heimTeamId === heimTeamId ? [gebuchtesE1[0], gebuchtesE1[1]] : [gebuchtesE1[1], gebuchtesE1[0]];
    }
    return { spieler, alle, zahlen, mass, e1, istPod };
  }, [stand, namenJeSeite, playersById, disc, heimTeamId, gastTeamId, ownTeamId, gameState, erwartungFuer, gruppe, kontext, ppAusWert, modus, playerCount, regel, matchdayId, wiedergabe, tagQuantile, quantileFuer]);

  // ---------- Einblender: On Fire / laeuft nicht im Moment des Wechsels ----------
  useEffect(() => {
    if (!modell || !stand) return;
    for (const x of modell.spieler) {
      const vorher = gemeldetRef.current.get(x.key);
      if ((x.zustand === "fire" || x.zustand === "kalt") && vorher !== x.zustand) {
        gemeldetRef.current.set(x.key, x.zustand);
        // Ein Einblender je Zustandswechsel (Moment des Wechsels, nicht je Lesung) -- bewusst aus der Lesung abgeleitet.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        // Manche Disziplinen begrenzen die Einblender je Spiel (Motor: cv.dataset.einblenderMax; Wettessen 2).
        const daten = document.getElementById("cv")?.dataset;
        const hoechstens = Number(daten?.einblenderMax ?? Infinity);
        if (stand.laeuft && !daten?.duellTafel && gezeigtRef.current < hoechstens) {
          gezeigtRef.current += 1;
          setEinblender({ key: x.key, zustand: x.zustand, bis: Date.now() + 2800, impact: x.impact, delta: x.delta });
        }
      } else if (x.zustand !== "fire" && x.zustand !== "kalt") gemeldetRef.current.delete(x.key);
    }
  }, [modell, stand]);
  useEffect(() => {
    if (!einblender) return;
    const r = window.setTimeout(() => setEinblender(null), Math.max(0, einblender.bis - Date.now()));
    return () => window.clearTimeout(r);
  }, [einblender]);

  // ---------- Tasten: 1-4 Blatt, H HUD klein, F Vollbild, Esc schliesst; Leertaste/T an die Motor-Knoepfe ----------
  useEffect(() => {
    if (!aktiv) return;
    const imEingabefeld = (ev: KeyboardEvent) => {
      const z = ev.target as HTMLElement | null;
      return !!z && (z.tagName === "INPUT" || z.tagName === "TEXTAREA" || z.tagName === "SELECT" || z.isContentEditable);
    };
    const vorher = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || imEingabefeld(ev)) return;
      const k = ev.key.toLowerCase();
      const nimm = () => {
        ev.preventDefault();
        ev.stopImmediatePropagation();
      };
      if (k === "1" || k === "2" || k === "3" || k === "4") {
        nimm();
        const b = BLAETTER[Number(k) - 1]![0];
        setBlatt((alt) => (alt === b ? null : b));
      } else if (k === "h" && !ev.repeat) {
        nimm();
        setKlein((v) => !v);
      } else if (k === SPIELERKARTEN_TASTE && !ev.repeat) {
        nimm();
        kartenUmschalten();
      } else if (k === "f" && !ev.repeat) {
        nimm();
        vollbild();
      } else if (k === "tab" && !ev.shiftKey) {
        // Tab gehalten = Leistungstafel. Der Browser-Fokuswechsel ist dabei aus (nur solange die Arena aktiv ist).
        nimm();
        if (!ev.repeat && !tabVorherRef.current) {
          tabVorherRef.current = { blatt };
          setHilfe(false);
          setBlatt("leistung");
          setTabHalt(true);
        }
      } else if (k === "e" && !ev.repeat && spielEnde) {
        nimm();
        setTafelnAus((v) => !v);
      } else if (k === " " && ziele?.wurzel.closest(".oly-arena-buehne")?.querySelector<HTMLElement>('[data-testid="oly-arena-buehne-weiter"]')) {
        // Nach dem Spielende gehoert die Leertaste dem Hauptknopf „Weiter“ (Kopfleiste der Buehne), nicht mehr der Pause.
        // Den Knopf gibt es nur nach dem Ende. Auf `spielEnde` nicht zusaetzlich pruefen: die Vierergruppe (Mini-DM) meldet dem
        // HUD kein Ende, dort tat die Leertaste nichts, obwohl sie am Knopf „Bereit“ steht (24.12., Zwei-Spieler-Test).
        nimm();
        if (!ev.repeat) ziele.wurzel.closest(".oly-arena-buehne")?.querySelector<HTMLButtonElement>('[data-testid="oly-arena-buehne-weiter"]')?.click();
      } else if (k === " ") {
        // Pause-Fix 30.11.: die Leertaste gehoert der Pause, auch wenn ein anderer Knopf (Tempo, Vollbild, Ton ...) den Fokus hat.
        // Frueher liess `danach` Knoepfe aus, der Browser klickte den fokussierten Knopf, und das Spiel lief weiter.
        nimm();
        if (!ev.repeat) ziele?.wurzel.querySelector<HTMLElement>(stand?.pod?.art === "mini-dm" ? "#mdffaStart" : "#play")?.click();
      } else if (k === "?" && !ev.repeat) {
        nimm();
        setHilfe((v) => !v);
      } else if (k === "escape" && (hilfe || blatt)) {
        nimm();
        if (hilfe) setHilfe(false);
        else setBlatt(null);
      }
    };
    const tabLos = () => {
      const vorher = tabVorherRef.current;
      if (!vorher) return;
      tabVorherRef.current = null;
      setTabHalt(false);
      setBlatt(vorher.blatt);
    };
    const hoch = (ev: KeyboardEvent) => {
      if (ev.key === "Tab") tabLos();
      // Ein fokussierter Knopf klickt erst beim Loslassen der Leertaste: der Druck war schon die Pause, also den Klick abfangen.
      else if (ev.key === " " && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !imEingabefeld(ev)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
      }
    };
    const wechsel = () => {
      if (document.visibilityState === "hidden") tabLos();
    };
    const danach = (ev: KeyboardEvent) => {
      if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || imEingabefeld(ev) || ev.repeat) return;
      if (ev.key === "t" || ev.key === "T") {
        ev.preventDefault();
        ziele?.wurzel.querySelector<HTMLElement>(stand?.pod?.art === "mini-dm" ? "#mdffaSpeedBtn" : "#spd")?.click();
      }
    };
    window.addEventListener("keydown", vorher, true);
    window.addEventListener("keydown", danach);
    window.addEventListener("keyup", hoch, true);
    window.addEventListener("blur", tabLos);
    document.addEventListener("visibilitychange", wechsel);
    return () => {
      window.removeEventListener("keydown", vorher, true);
      window.removeEventListener("keydown", danach);
      window.removeEventListener("keyup", hoch, true);
      window.removeEventListener("blur", tabLos);
      document.removeEventListener("visibilitychange", wechsel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- vollbild liest nur `ziele`, das in den Abhaengigkeiten steht
  }, [aktiv, blatt, hilfe, ziele, stand?.pod?.art, kartenUmschalten, spielEnde]);

  // Beim Verlassen der Arena darf keine Tab-Tafel haengen bleiben (nicht im Tasten-Effekt: der baut sich bei jedem Blattwechsel neu auf).
  useEffect(
    () => () => {
      tabVorherRef.current = null;
    },
    [],
  );

  // Vollbild: Zustand mitlesen (Esc des Browsers beendet es, ohne dass das HUD davon erfaehrt).
  useEffect(() => {
    const lies = () => setIstVollbild(!!(document.fullscreenElement ?? (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement));
    lies();
    document.addEventListener("fullscreenchange", lies);
    document.addEventListener("webkitfullscreenchange", lies);
    return () => {
      document.removeEventListener("fullscreenchange", lies);
      document.removeEventListener("webkitfullscreenchange", lies);
    };
  }, []);

  function vollbild() {
    const el = ziele?.wurzel.closest<HTMLElement>(".oly-arena-buehne") ?? ziele?.wurzel;
    if (!el) return;
    // Echtes Browser-Vollbild auf der Buehne (sie enthaelt Leinwand, HUD, Karten, Tafeln und Bedienleiste); F und Esc verlassen es.
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
    const elw = el as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      if (document.exitFullscreen) void document.exitFullscreen().catch(() => undefined);
      else doc.webkitExitFullscreen?.();
    } else if (el.requestFullscreen) void el.requestFullscreen().catch(() => undefined);
    else elw.webkitRequestFullscreen?.();
  }

  if (!aktiv || !ziele || !stand || !modell) return null;

  // ---------- Darstellung ----------
  const heim = teamsById.get(heimTeamId);
  const gast = teamsById.get(gastTeamId);
  const tabZeile = (teamId: string) => kontext?.tabelle.find((z) => z.teamId === teamId) ?? null;
  const p = stand.fortschritt;
  const { spieler, alle, mass, e1, istPod } = modell;
  const zustandTexte = stand?.climbingFormat === "mauersturm" ? HUD_ZUSTAND_TEXT_MAUERSTURM : HUD_ZUSTAND_TEXT;
  // Breaking: angezeigt werden die besiegten Gegner wie in der Buchung statt der noch Stehenden; E1 rechnet im Modell weiter ueber die Stehenden.
  const zahlen = stand.besiegt ?? modell.zahlen;
  // REPLAY OHNE ABLAGE (06.12.): das gebuchte Ergebnis des eigenen Spiels in Heim-Orientierung, fuer den ehrlichen Hinweis.
  const gebuchtFuerHinweis = (() => {
    if (wiedergabe !== "heute" || !stand.done || istPod) return null;
    const eigen = kontext?.paarungen.find((pa) => pa.eigenes);
    if (!eigen?.ergebnis) return null;
    return eigen.heimTeamId === heimTeamId ? eigen.ergebnis : ([eigen.ergebnis[1], eigen.ergebnis[0]] as [number, number]);
  })();
  const replayUntertitel = stand.done && wiedergabe === "heute" ? "Wiederholung · heutiger Spielstand" : stand.done && wiedergabe === "gebucht" ? "Endstand · gebuchtes Spiel" : null;
  const fuehrt = zahlen ? (zahlen[0] > zahlen[1] ? 0 : zahlen[1] > zahlen[0] ? 1 : null) : null;
  // Mauersturm: Hoehenmeter immer mit einer Nachkommastelle und Einheit
  const mauer = stand.climbingFormat === "mauersturm";
  const zahlText = (v: number) => (mauer ? `${v.toFixed(1).replace(".", ",")} m` : Number.isInteger(v) ? String(v) : de1(v));
  // Die grossen Zahlen: IMMER der Seitenstand im Mass der Buchung (gezeigt = gebucht, Abgleich 29.11.). Zeitfahren nach
  // „Ein Mass“: Punktesumme, die Zeitsummen stehen nur als Info im Band; nach der alten Regel (Zeitsumme entscheidet) die
  // Zeitsummen, bis sie feststehen ein Strich -- eine Kachel wechselt nie ihr Mass („0 : 0“ früh, später „min“).
  const zeitSummen = stand.zusatz?.match(/^(.+?) gegen (.+?)$/) ?? null;
  const zahlA = stand.zeitMass ? (zeitSummen ? zeitSummen[1]!.trim() : "–") : zahlen ? zahlText(zahlen[0]) : "–";
  const zahlB = stand.zeitMass ? (zeitSummen ? zeitSummen[2]!.trim() : "–") : zahlen ? zahlText(zahlen[1]) : "–";
  const fuehrtKurz = fuehrt != null ? (fuehrt === 0 ? heim : gast)?.shortCode ?? "" : "";
  const fuehrtText =
    stand.done || fuehrt == null
      ? null
      : stand.einMass && zahlen
        ? mauer
          ? `${fuehrtKurz} führt · ${zahlText(Math.abs(zahlen[0] - zahlen[1]))}`
          : `${fuehrtKurz} führt · ${de1(Math.abs(zahlen[0] - zahlen[1]))} Pkt`
        : !parseStand(stand.stand) && stand.stand
          ? `${fuehrtKurz} führt · ${stand.stand.replace(/^\+/, "")}`
          : null;
  // Zeiten nur zur Info (Ein Mass): „Zeiten 3:37,0 : 4:14,4“ im Band, nicht als Stand.
  const zeitInfo = stand.einMass && zeitSummen ? [zeitSummen[1]!.trim(), zeitSummen[2]!.trim()] : null;
  const seite = (t: 0 | 1) => spieler.filter((x) => x.seite === t);
  const team = (t: 0 | 1) => (t === 0 ? heim : gast);

  // LIVE-SPIELTAG UND LIVE-TABELLE (07.12., lib/foundation/battle-arena/arena-overlay-live.ts): andere Spiele proportional zur
  // eigenen Spieluhr, Vierergruppen als Gruppe, eigenes Spiel aus dem Motor; Rangfolge wie die Saisontabelle.
  const liveSpieltag = kontext
    ? baueLiveSpieltag({
        kontext,
        heimTeamId,
        wertText: gruppenWertAnzeige(disc),
        eigen: {
          p,
          done: stand.done,
          zahlen: zahlen && !istPod ? [zahlen[0], zahlen[1]] : null,
          gruppe: stand.pod?.teams
            ? stand.pod.teams.map((t) => ({ teamId: gameState.teams.find((x) => x.name === t.name)?.teamId ?? "", platz: t.platz, anzeige: t.anzeige || null })).filter((t) => t.teamId)
            : null,
          gebuchtZeigen: wiedergabe !== "heute",
          punkteLeiter: stand.staffelGross?.punkteLeiter ?? null,
        },
      })
    : null;
  const liveTabelle = kontext && liveSpieltag ? baueLiveTabelle({ tabelle: kontext.tabelle, spieltag: liveSpieltag, bereitsGewertet: kontext.bereitsGewertet, gruppen: kontext.gruppen }) : [];
  const eigeneZeile = ownTeamId ? liveTabelle.find((z) => z.teamId === ownTeamId) ?? null : null;

  // FORMAT JE SPIEL (29.11., lib/resolve/format-varianten-anzeige.ts): Arena-Kopf und Endstand tragen die Marke
  // („Hockey · Shootout“) -- dieselbe Abfrage wie Umschlag, Spielplan und Einsatzliste (gezeigt = gebucht).
  const formatAnzeige = formatAnzeigeFuer(gameState, disc, matchdayId, disziplinName || null);
  // Rundfahrt: jede Etappe hat ihren eigenen Belag, die gezogene Einzel-Marke ("Kopfstein") stimmt dort nicht.
  const discName = (stand.zf?.rundfahrt ? null : formatAnzeige?.marke) ?? (disziplinName || disc);
  const icon = getDisciplineIconSrc(disc);
  const istDuellBild = !!stand.duelle || mass.art === "duell";

  // Mini-DM: die echte Rundenzahl (2 bis 6, je nach Kadergroesse) aus der Paarungsliste des Motors, das Finale zaehlt extra.
  const mdPaarungen = stand.pod?.art === "mini-dm" ? stand.pod.paarungen ?? [] : [];
  const mdRunden = mdPaarungen.filter((p) => p.titel.startsWith("Runde")).length;
  const mdFinale = mdPaarungen.some((p) => p.titel === "Finale");

  // Wertungsbild
  let viz: ReactNode = null;
  if (istPod) {
    const teams = stand.pod?.art === "mini-dm" ? null : stand.pod?.teams ?? null;
    const eigenerPodName = teamsById.get(ownTeamId ?? heimTeamId)?.name;
    const grossStreifen = stand.staffelGross ?? null;
    const podSortiert = teams
      ? [...teams].sort((a, b) => (a.platz ?? 9) - (b.platz ?? 9)).filter((t, i) => !grossStreifen || i < GROSS_STREIFEN_TOP || (!!eigenerPodName && t.name === eigenerPodName))
      : [];
    viz = teams ? (
      <div className={`pods ${grossStreifen ? "gross" : ""}`} data-gross={grossStreifen ? "1" : undefined} title={grossStreifen ? `Große Staffel · ${grossStreifen.teams} Teams, Runde ${grossStreifen.runde} von ${grossStreifen.runden}` : undefined}>
        {podSortiert.map((t) => (
          <div key={t.seite} className={`podt ${t.platz === 1 ? "vorn" : ""} ${eigenerPodName && t.name === eigenerPodName ? "eigen" : ""} ${t.pct != null || t.info != null ? "mitbalken" : ""} ${t.raus ? "raus" : ""}`} style={t.farbe ? ({ ["--pod-farbe" as string]: t.farbe } as CSSProperties) : undefined}>
            <i className="t">{t.platz ?? "–"}.</i>
            <b>{t.name}</b>
            {t.lebend && t.info != null ? <span className="leb" title="Lebende">{t.lebend.map((l, i) => <i key={i} className={l ? "an" : ""} />)}</span> : null}
            <span className="t">{t.raus ? "raus" : t.anzeige}</span>
            {t.pct != null ? (
              <>
                {grossStreifen ? (
                  <small className="pz">{t.ueberrundet ? "überrundet" : t.ziel ? "im Ziel" : `Runde ${grossStreifen.runde}`}{t.liga != null ? <em>+{grossPunkte(t.liga)} Pkt</em> : t.ligaVorschau != null ? <em>{grossPunkte(t.ligaVorschau)} Pkt</em> : null}</small>
                ) : (
                  <small className="pz">{t.ziel ?? 0} im Ziel{t.liga != null ? <em>+{t.liga} Pkt</em> : null}</small>
                )}
                <u className="pb"><s style={{ width: `${t.pct}%` }} /></u>
              </>
            ) : null}
            {t.info != null ? (
              <small className="pz bf">
                {t.orte ? (
                  <span className="orte" aria-hidden="true">
                    {t.orte.map((o, i) => <i key={i} className={`${o.mein ? "mein" : ""} ${o.doppelt ? "dopp" : ""} ${o.gefahr ? "gefahr" : ""}`}>{o.doppelt ? "×2" : ""}</i>)}
                  </span>
                ) : null}
                <span className="info">{t.info}</span>
              </small>
            ) : null}
          </div>
        ))}
      </div>
    ) : (
      <div className="podleer">Vier-Ecken-Kampf · Punkte und Paarungen{mdRunden ? ` (${mdRunden} Runden${mdFinale ? " und Finale" : ""})` : ""}: Tab halten</div>
    );
  } else if (stand.showcase) {
    // SHOWCASE, DOPPELBUEHNE (Nachbesserung S2, 18.12.): eine Kachel je Runde (so viele wie die groesste Teamgroesse, nichts auf zwei Teams oder sechs Kacheln festgelegt): die beiden Acts und die Gunst der Runde,
    // die laufende Runde live, noch nicht gespielte Runden leer. Reine Anzeige aus dem Motor-Lesestand (showcaseGunstStand, dieselbe Funktion wie Kopf und Buchung).
    const sc = stand.showcase;
    const kurz = (t: 0 | 1) => team(t)?.shortCode ?? (t ? "Gast" : "Heim");
    viz = (
      <div ref={(el) => namenNurWennSiePassen(el)} className={`pips ${sc.runden.length >= 5 ? "eng" : ""}`} data-testid="arena-hud-showcase-runden">
        {sc.runden.map((r) => {
          const pa = r.heim ? spieler.find((x) => x.seite === 0 && x.n === r.heim) : undefined;
          const pb = r.gast ? spieler.find((x) => x.seite === 1 && x.n === r.gast) : undefined;
          const kl = r.status === "offen" ? "offen" : r.status === "live" ? "live" : r.sieger === 0 ? "h" : r.sieger === 1 ? "g" : "";
          const kopf = r.status === "live" ? `Runde ${r.r} · läuft` : r.status === "offen" ? `Runde ${r.r}` : r.sieger == null ? `Runde ${r.r} · remis` : `Runde ${r.r} · ${kurz(r.sieger)}`;
          // Die Kachel zeigt Anteile statt roher Summen; die Gunst-Summen stehen im Hover (title).
          const anteil = r.gunst && r.gunst[0] + r.gunst[1] > 0 ? Math.round((100 * r.gunst[0]) / (r.gunst[0] + r.gunst[1])) : null;
          const titel = r.status === "offen" ? `Runde ${r.r}: ${r.heim ?? "–"} gegen ${r.gast ?? "–"} · noch nicht gespielt` : `Runde ${r.r}: ${r.heim ?? "–"} gegen ${r.gast ?? "–"} · Gunst ${r.gunst![0]} : ${r.gunst![1]}${r.status === "live" ? " (bisher gezeigt)" : r.sieger == null ? " · gleich" : ` · ${team(r.sieger)?.name ?? ""} gewinnt die Runde`}${r.ensemble[0] || r.ensemble[1] ? ` · Ensemble ${r.ensemble[0]} : ${r.ensemble[1]}` : ""}${r.ereignisse?.length ? ` · ${r.ereignisse.join(" · ")}` : ""}`;
          return (
            <div key={r.r} className={`pip ${kl}`} title={titel}>
              <small>{kopf}</small>
              <Por id={pa?.playerId} src={pa?.portrait ?? null} name={r.heim ?? "–"} />
              <span className="n"><SpielerLink id={pa?.playerId} als="span" className="ba-link">{vorname(r.heim ?? "–")}</SpielerLink></span>
              <span className="st t">{anteil != null ? `${anteil} % : ${100 - anteil} %` : "– : –"}</span>
              <span className="n r"><SpielerLink id={pb?.playerId} als="span" className="ba-link">{vorname(r.gast ?? "–")}</SpielerLink></span>
              <Por id={pb?.playerId} src={pb?.portrait ?? null} name={r.gast ?? "–"} />
            </div>
          );
        })}
      </div>
    );
  } else if (stand.zf && stand.zf.reihe.length) {
    viz = null; // Zeitfahren: der Stand steht einmal, in der Rangliste links
  } else if (stand.duelle && stand.duelle.length) {
    viz = (
      <div ref={(el) => namenNurWennSiePassen(el)} className={`pips ${stand.duelle.length >= 5 ? "eng" : ""}`}>
        {stand.duelle.map((d, i) => {
          const pa = spieler.find((x) => x.seite === 0 && x.brett === d.brett);
          const pb = spieler.find((x) => x.seite === 1 && x.brett === d.brett);
          const sieg = d.status === "fertig" && d.punkte != null ? (d.punkte > 0.5 ? "h" : d.punkte < 0.5 ? "g" : "") : "";
          const kl = d.status === "offen" ? "offen" : d.pause ? "pause" : d.status === "live" || d.dran ? "live" : sieg;
          // FECHTEN AUF DER PLANKE (29.12.): ohne Sturz steht jedes Gefecht 0 : 0 Durchgaenge, gezaehlt wird dann, wer weiter vorn steht.
          const plankeVorn = d.status === "live" && d.einheit === "Durchg." && d.stand && d.stand[0] === d.stand[1] && d.punkte != null && d.punkte !== 0.5
            ? ` · ${d.punkte > 0.5 ? (heim?.shortCode ?? "Heim") : (gast?.shortCode ?? "Gast")} vorn` : "";
          return (
            <div key={d.brett} className={`pip ${kl}`} title={[`${d.a.join(" & ")} gegen ${d.b.join(" & ")}`, d.einheit && d.stand ? `${d.einheit}-Punkte (die Bühne zeigt die gehobenen kg der Größe)` : null].filter(Boolean).join(" · ")}>
              <small>{d.pause ? `${d.wort ?? "Duell"} ${i + 1} · Pause` : d.status === "live" ? (d.label ? (d.wort && !d.dran ? `${d.label}${plankeVorn}` : `${d.label} · läuft`) : "läuft") : d.status === "offen" ? (d.label ?? `${d.wort ?? "Duell"} ${i + 1}`) : sieg === "h" ? `${heim?.shortCode ?? "Heim"} gewinnt` : sieg === "g" ? `${gast?.shortCode ?? "Gast"} gewinnt` : "remis"}</small>
              <Por id={pa?.playerId} src={pa?.portrait ?? null} name={pa?.n ?? d.a[0]} />
              <span className="n"><SpielerLink id={d.a.length === 1 ? pa?.playerId : null} als="span" className="ba-link">{vorname(d.a.join(" & "))}</SpielerLink></span>
              <span className="st t">{d.status === "offen" ? "– : –" : d.stand ? duellStandText(d, " : ") : d.punkte != null ? (d.punkte > 0.5 ? "vorn" : d.punkte < 0.5 ? "hinten" : "gleich") : "–"}</span>
              <span className="n r"><SpielerLink id={d.b.length === 1 ? pb?.playerId : null} als="span" className="ba-link">{vorname(d.b.join(" & "))}</SpielerLink></span>
              <Por id={pb?.playerId} src={pb?.portrait ?? null} name={pb?.n ?? d.b[0]} />
            </div>
          );
        })}
      </div>
    );
  } else if (mass.art === "duell" && stand.soloPaare?.length) {
    // Solo-Duelle ohne feste Bretter: die Paarung kommt aus dem Motor, dieselbe wie im Stand oben (kein eigenes Paaren hier).
    viz = (
      <div ref={(el) => namenNurWennSiePassen(el)} className={`pips ${stand.soloPaare.length >= 5 ? "eng" : ""}`} data-testid="arena-hud-solo-paare">
        {stand.soloPaare.map((d, i) => {
          const x = spieler.find((s) => s.seite === 0 && s.n === d.a);
          const y = spieler.find((s) => s.seite === 1 && s.n === d.b);
          const kl = d.punkte == null ? "" : d.punkte > 0.5 ? "h" : d.punkte < 0.5 ? "g" : "";
          return (
            <div key={i} className={`pip ${stand.done ? kl : "live"}`} title={`${d.a} gegen ${d.b}${stand.chassis === "bahn" ? " · Platzpunkte: je weiter vorn im Ziel, desto mehr. Die höhere Zahl gewinnt das Duell." : ""}`}>
              <small>{stand.done ? (kl === "h" ? `${heim?.shortCode ?? ""} gewinnt` : kl === "g" ? `${gast?.shortCode ?? ""} gewinnt` : "remis") : `Platz ${i + 1}`}</small>
              <Por id={x?.playerId} src={x?.portrait ?? null} name={d.a} />
              <span className="n"><SpielerLink id={x?.playerId} als="span" className="ba-link">{vorname(d.a)}</SpielerLink></span>
              <span className="st t">{duellStandText({ status: "live", stand: d.stand, punkte: d.punkte }, " : ")}</span>
              <span className="n r"><SpielerLink id={y?.playerId} als="span" className="ba-link">{vorname(d.b)}</SpielerLink></span>
              <Por id={y?.playerId} src={y?.portrait ?? null} name={d.b} />
            </div>
          );
        })}
      </div>
    );
  } else {
    // Balkenlänge = Stand im Mass der Buchung (Tore, Punkte, Punktesumme), damit der längere Balken auch vorn liegt (Abgleich
    // 29.11.: Σ Impact 4,4 gegen 11,0 bei 4:3 für die andere Seite). Die Abschnitte bleiben der Anteil jedes Spielers am
    // Impact seines Teams. Ohne Stand im Mass (alte Zeitfahr-Regel) zählt die Impact-Summe, so beschriftet.
    const nachMass = !!zahlen && !stand.zeitMass && zahlen[0] >= 0 && zahlen[1] >= 0;
    const mxMass = nachMass ? Math.max(zahlen![0], zahlen![1]) : 0;
    const mx = Math.max(0.01, ...[0, 1].map((t) => seite(t as 0 | 1).reduce((s, x) => s + Math.max(0, x.impact), 0)));
    const balken = [0, 1].map((t) => {
      const l = [...seite(t as 0 | 1)].sort((x, y) => y.impact - x.impact);
      const sum = l.reduce((s, x) => s + Math.max(0, x.impact), 0);
      const breite = nachMass ? (mxMass > 0 ? Math.max(6, (zahlen![t]! / mxMass) * 100) : 100) : (sum / mx) * 100;
      return (
        <div key={t} className="btr">
          <b>{team(t as 0 | 1)?.shortCode ?? (t ? "Gast" : "Heim")}</b>
          <div className={`seg ${t ? "g" : ""}`} style={{ width: `${breite.toFixed(1)}%` }}>
            {l.map((x) => (
              <i key={x.key} className={x.zustand === "fire" || x.zustand === "kalt" ? x.zustand : ""} style={{ flexGrow: Math.max(0.05, x.impact), flexBasis: 0 }} title={`${x.n} trägt ${Math.round((Math.max(0, x.impact) / (sum || 1)) * 100)} % zum Impact des Teams bei`}>
                {/* Beschriftung nur, wo der Abschnitt breit genug ist; kleine Abschnitte tragen nur das Tooltip (sonst kappt overflow:hidden den Text) */}
                {Math.max(0, x.impact) / (sum || 1) >= 0.08 ? (
                  <span>
                    {vorname(x.n)} <em>{Math.round((Math.max(0, x.impact) / (sum || 1)) * 100)} %</em>
                  </span>
                ) : null}
              </i>
            ))}
          </div>
          <span className="s t" title={nachMass ? `Stand im Maß der Wertung · Impact Σ ${de1(sum)}` : "Impact-Summe des Teams"}>
            {nachMass ? zahlText(zahlen![t]!) : `Imp. ${de1(sum)}`}
          </span>
        </div>
      );
    });
    viz = (
      <>
        {balken}
        <div className="vleg">{nachMass ? "Balken = Stand der Wertung · Abschnitte = Anteil am Impact des Teams" : "Balken und Abschnitte = Impact (Anteil am Team)"}</div>
      </>
    );
  }

  const mitte = (
    <div className="mi">
      <span className="dn">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {icon ? <img src={icon} alt="" /> : null}
        {discName}
      </span>
      <b>{stand.pod?.art === "mini-dm" ? "Vier-Ecken-Kampf" : stand.done ? "Ende" : stand.duellText ? stand.duellText : istDuellBild && stand.duelle ? (() => { const d = stand.duelle!; const j = d.findIndex((x) => x.dran); const i = j >= 0 ? j : d.findIndex((x) => x.status === "live"); return i >= 0 ? `${d[i]!.wort ?? "Duell"} ${i + 1} von ${d.length}` : stand.laeuft ? "läuft" : "bereit"; })() : stand.uhr || (stand.laeuft ? "läuft" : "bereit")}</b>
      {stand.zf && !stand.done ? null : (
      <small title={stand.done ? undefined : [stand.phase, stand.suffix].filter(Boolean).join(" · ")}>{stand.pod?.art === "mini-dm" ? (mdRunden ? `${mdRunden} Runden · eine je Rolle` : "eine Runde je Rolle") : replayUntertitel ? replayUntertitel : stand.done ? "Endstand" : stand.duellDurchgang ? [stand.duellDurchgang, fuehrtText ?? stand.phase].filter(Boolean).join(" · ") : fuehrtText ?? [stand.phase, istPod ? (stand.suffix ?? "").replace(/^4-Team-Rennen · /, "") : stand.suffix].filter(Boolean).join(" · ")}</small>
      )}
    </div>
  );


  const karte = (x: SpielerModell) => {
    const plusMinus = x.zustand === "fire" ? "fire" : x.zustand === "kalt" ? "kalt" : x.delta >= HUD_ZUSTAND_REGEL.stark ? "plus" : x.delta <= HUD_ZUSTAND_REGEL.schwach ? "minus" : "";
    // Delta zur Erwartung: gruen, rot, neutral bei 0 (und solange der Spieler noch wartet). fire/kalt faerbt die Karte selbst.
    const deltaZehntel = x.wartet ? 0 : Math.round(x.delta * 10);
    const deltaFarbe = deltaZehntel > 0 ? "plus" : deltaZehntel < 0 ? "minus" : "null";
    // PROFIL KAMPF: alle Karten gleich gross (sechs je Seite), mit Rolle, Slot, Ausschaltungen und Support.
    const k = kampfAn ? kampfJeKey.get(String(x.key)) ?? null : null;
    const rolle = k ? kampfRolleVon(k.rolle) : null;
    // TDM (T3, 20.12.): bei sechs je Seite flache Karten wie im Zeitfahren, nur die auffaelligste Figur je Seite bleibt gross (Name, Rolle, Impact, Ausschaltungen, Puste bleiben sichtbar)
    const flach = seite(x.seite).length >= 5;
    const fokus = flach && fokusKey[x.seite] === x.key;
    const nebelText = x.nebel && !x.nebel.exakt;
    const eignungText = x.nebel ? (x.nebel.exakt ? String(Math.round(x.nebel.mitte)) : `${x.nebel.von}–${x.nebel.bis}`) : null;
    // HOVER-KARTE (TDM, Chris 18.12.: Hover mit Inhalt): Rolle mit Legende, Slot, Eignung, Impact gegen Erwartung, Ausschaltungen, Support, Lage, Puste; Texte nebel-sicher wie der alte Tooltip
    const hoverInhalt = k ? (
      <KampfKartenHover
        name={x.n}
        roh={k.rolle}
        puste={k.puste}
        pers={k.pers}
        zeilen={kampfHoverZeilen({
          k,
          eignung: eignungText,
          erwartung: nebelText && x.erwartungSpanne ? spanneText(x.erwartungSpanne) : de1(x.erwartung),
          erwartungHinweis: x.erwartungHinweis ?? null,
          impact: de1(x.impact),
          gebucht: !!x.gebucht,
        })}
      />
    ) : null;
    const kartenKnoten = (hp: Partial<HoverKarteAusloeser<HTMLAnchorElement>> | null) => (
      <a
        key={x.key}
        {...(hp ?? {})}
        className={`sk glas ${plusMinus} ${x.wartet ? "wartet" : ""} ${x.dran ? "dran" : ""} ${flach && !fokus ? "flach" : ""} ${fokus ? "fokus" : ""} ${k?.raus ? "liegt" : ""} ${k?.wartet != null ? "wartet-tor" : ""} ${k?.schutz ? "geschuetzt" : ""}`}
        data-sp={x.key}
        {...(k ? { "data-rolle": rolle?.id ?? "offen" } : {})}
        data-pp={x.impact}
        data-pp-kurve={x.kurve}
        onClick={() => {
          setSortierung({ spalte: "imp", richtung: -1 });
          setBlatt("leistung");
        }}
        title={k ? undefined : `${x.n} · Eignung ${x.nebel ? (x.nebel.exakt ? de1(x.nebel.mitte) : `${x.nebel.von}–${x.nebel.bis}`) : "?"} · erwarteter Impact ${nebelText && x.erwartungSpanne ? spanneText(x.erwartungSpanne) : de1(x.erwartung)} (${x.erwartungHinweis}) · jetzt ${de1(x.impact)}${x.gebucht ? " (gebucht)" : " (vorläufig)"}`}
      >
        {k ? (
          rolle ? <span className="du rolle" style={{ ["--rf" as string]: rolle.farbe } as CSSProperties}>{rolle.name}</span> : null
        ) : x.duellLabel ? <span className="du">{x.duellLabel}</span> : null}
        <span className="pw">
          <Por id={x.playerId} src={x.portrait} name={x.n} />
          <span className="rnr t">{x.rang}</span>
          {x.zustand === "fire" ? <svg className="zst"><use href="#ohe-feuer" /></svg> : x.zustand === "kalt" ? <svg className="zst"><use href="#ohe-kalt" /></svg> : null}
          {k ? <KampfRolleSymbol roh={k.rolle} /> : null}
        </span>
        <span className="na">
          <b><SpielerLink id={x.playerId} als="span" className="ba-link">{x.n}</SpielerLink></b>
          {k ? (
            <>
              {/* wie im Mockup EINE Zeile: vor dem ersten Ausschalten und Fallen Slot und Eignung, danach die Bilanz (spart die Hoehe fuer die Rollen-Legende) */}
              {k.wartet != null ? (
                <span className="kz rueck" data-testid="arena-kampf-wartet" title="Wartet am eigenen Tor auf die Rückkehr">
                  <span aria-hidden="true">↻</span> {kampfWartetText(k.wartet)}
                </span>
              ) : k.schutz ? (
                <span className="kz schutz" data-testid="arena-kampf-schutz" title="Gerade zurück: 1,5 s geschützt, teilt auch keinen Schaden aus">
                  Geschützt · <b className="t">{k.ko}</b> Aussch.
                </span>
              ) : k.ko + k.gefallen === 0 ? (
                <span className="kz" data-testid="arena-kampf-slot" title={k.slot ?? undefined}>
                  <span className="slot">{k.slot ?? "–"}</span>
                  {eignungText ? <span className="eg t">· Eignung {eignungText}</span> : null}
                </span>
              ) : (
                <span className="kz ko" data-testid="arena-kampf-ko" title={k.slot ?? undefined}>
                  <b className="t">{k.ko}</b> Aussch. · {k.gefallen}× gefallen
                </span>
              )}
            </>
          ) : (
            <span>{x.zeile}</span>
          )}
          {/* EIGNUNG AUF DER KARTE (28.11., Chris: „hier im screen sieht man nicht die eignung“): Kachelwert der Disziplin, unter
              Scouting-Nebel nur die Stufe (unbekannt 10er, beobachtet 5er). */}
          <span className="zr">
            {/* solange ein Zustand läuft, weicht das neutrale Wort den Icons */}
            {x.schild && !(k?.zustaende?.length && x.zustand === "norm") ? <span className={`zu ${x.zustand}`}>{zustandTexte[x.zustand]}</span> : null}
            <ZustandReihe zustaende={k?.zustaende} />
            {x.nebel && !k ? <span className="eg t">Eig {x.nebel.exakt ? Math.round(x.nebel.mitte) : `${x.nebel.von}–${x.nebel.bis}`}</span> : null}
          </span>
        </span>
        <span className="im">
          <small>{x.gebucht ? "PP" : "Impact"}</small>
          <b className="t">{de1(x.impact)}</b>
          {x.fertig ? (
            <em className={`t ${deltaFarbe}`}>{nebelText ? "≈" : ""}{vorzeichen1(x.delta)}</em>
          ) : (
            <em className="t" title="Erwartung aus der Eignung, zählt nicht in den Impact">erw. {nebelText ? "≈" : ""}{de1(x.erwartung)}</em>
          )}
        </span>
        <span className="ib">
          <span className="imb" title={nebelText ? "Balken = Impact jetzt, Feld = grobe Erwartung (Scouting-Nebel)" : "Balken = Impact jetzt, weißer Strich = Erwartung aus der Eignung"}>
            <i style={{ width: `${((Math.max(0, x.impact) / 6) * 100).toFixed(1)}%` }} />
            {nebelText && x.erwartungSpanne ? (
              <s style={{ left: `${((x.erwartungSpanne[0] / 6) * 100).toFixed(1)}%`, width: `${(((x.erwartungSpanne[1] - x.erwartungSpanne[0]) / 6) * 100).toFixed(1)}%` }} />
            ) : (
              <u style={{ left: `${((x.erwartung / 6) * 100).toFixed(1)}%` }} />
            )}
          </span>
          {k ? (
            <span className={`sup ${k.support == null ? "leer" : ""}`} title="Support: der Teil des Impacts, der aus Helfen kommt" data-testid="arena-kampf-support">
              Support<b className="t">{kampfSupportText(k.support)}</b>
            </span>
          ) : (
            <Spark werte={x.verlauf} erwartung={x.erwartung} farbe={FARBE[x.zustand]} />
          )}
          {/* LEBEN (30.12., Chris: der einzige Balken war die Puste): Hauptbalken der Karte; der helle Rest laeuft nach einem Treffer nach, gefallen = leer und grau */}
          {k && k.leben != null ? (
            <span className={`lb ${k.raus ? "tot" : kampfLebenStufe(k.leben)}`} role="meter" aria-label="Leben" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((k.raus ? 0 : k.leben) * 100)} title={k.raus ? "Leben: ausgeschaltet" : `Leben: ${Math.ceil(k.leben * 100)} %`} data-testid="arena-kampf-leben">
              <s style={{ width: `${(k.raus ? 0 : k.leben) * 100}%` }} />
              <i style={{ width: `${(k.raus ? 0 : k.leben) * 100}%` }} />
            </span>
          ) : null}
          {/* PUSTE-BALKEN (T1a): nur mit der Puste-Regel (Stempel kampfLeicht); blau = bei Atem, gelb = knapp, rot unter 30 = ausser Atem (Wucht und Tempo je -25 %) */}
          {k && kampfPusteStufe(k.puste) ? (
            <span className={`pu ${kampfPusteStufe(k.puste)}`} role="meter" aria-label="Puste" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(k.puste ?? 0)} title={`Puste (Atem): ${Math.round(k.puste ?? 0)} von 100. Unter 30 sind Wucht und Tempo um ein Viertel kleiner.`} data-testid="arena-kampf-puste">
              <small>Puste</small>
              <span className="pb"><i style={{ width: `${Math.max(0, Math.min(100, k.puste ?? 0))}%` }} /></span>
            </span>
          ) : null}
        </span>
      </a>
    );
    return hoverInhalt ? (
      <HoverKarte<HTMLAnchorElement> key={x.key} inhalt={hoverInhalt} seitlich={x.seite === 1 ? "links" : "rechts"} klasse="kk-hk">
        {(hp) => kartenKnoten(hp)}
      </HoverKarte>
    ) : (
      kartenKnoten(null)
    );
  };
  // Bei 5-6 je Seite: flache Karten, die auffaelligste (groesster Abstand zur Erwartung, On Fire zuerst) bleibt gross.
  // Duellbild: beide Seiten zeigen DASSELBE Duell gross, damit die Paare auf gleicher Höhe stehen (Abgleich 29.11.).
  const fokusBrett = (() => {
    if (!istDuellBild || !stand.duelle) return null;
    const dran = spieler.find((x) => x.dran && x.brett != null);
    if (dran) return dran.brett;
    return [...spieler].filter((x) => x.brett != null).sort((a, b) => Number(b.zustand === "fire") - Number(a.zustand === "fire") || Math.abs(b.delta) - Math.abs(a.delta))[0]?.brett ?? null;
  })();
  const fokusKey = [0, 1].map((t) => {
    const l = seite(t as 0 | 1);
    if (l.length < 5) return null;
    if (fokusBrett != null) return l.find((x) => x.brett === fokusBrett)?.key ?? null;
    // Wer gerade dran ist, bekommt die grosse Karte seiner Seite.
    const dran = l.find((x) => x.dran);
    if (dran) return dran.key;
    return [...l].sort((a, b) => Number(b.zustand === "fire") - Number(a.zustand === "fire") || Math.abs(b.delta) - Math.abs(a.delta))[0]?.key ?? null;
  });
  const kartenReihe = (t: 0 | 1) => {
    const l = [...seite(t)];
    if (istDuellBild && stand.duelle) l.sort((a, b) => (a.brett ?? 99) - (b.brett ?? 99));
    else l.sort((a, b) => b.impact - a.impact);
    return l;
  };

  // IMPACT-RATING UNTEN (07.12.): beide Teams, alle Spieler im Einsatz, nach Impact -- links das eigene Team (ownTeamId = aktives Team
  // des Betrachters), rechts der Gegner. Dieselbe Zahl wie Spielerkarte und Leistungsblatt (`spieler`, nichts Neues gerechnet).
  // VIERERGRUPPE (Mini-DM, Bahn-Pod, Battlefield): der Motor liefert keine Spielerdaten, also die vier Teams mit Live-Platz (Rang 1 ist der beste).
  const eigenerPodName = ownTeamId ? teamsById.get(ownTeamId)?.name ?? null : null;
  const podZeile = (stand.pod?.teams ?? [])
    .map((t, i) => ({ ...t, i, eigen: !!eigenerPodName && t.name === eigenerPodName }))
    .sort((a, b) => (a.platz ?? 99) - (b.platz ?? 99) || a.i - b.i);
  const ratingGruppen = impactRatingGruppen(alle, { ownTeamId, heimTeamId, gastTeamId });
  // ZEITFAHR-ANZEIGE SCHEIBEN 2 UND 3 (14.12.): Rennmoment-Einblender, Gesamttabelle (Tab, Regie, Endstand), Balken „gegen die Uhr“. Alle Zahlen liefert die Engine.
  const zfRegie = stand.zf?.regie ?? null;
  const zfEinb = zfMeldungAn ? null : zfEinbLive ?? zfEinbWarte;
  const zfPortrait = (n: string, sd: number) => {
    const y = spieler.find((x) => x.n === n && x.seite === sd);
    return <Por id={y?.playerId} src={y?.portrait ?? null} name={n} />;
  };
  const zfTabelleNode = (opt: { ende?: boolean; kette?: ReactNode; titel?: ReactNode; tab?: boolean }) =>
    stand.zf ? (
      <ZfGesamtTabelle
        zf={stand.zf}
        teamName={[team(0)?.name ?? "", team(1)?.name ?? ""]}
        teamKurz={[team(0)?.shortCode ?? "", team(1)?.shortCode ?? ""]}
        portrait={zfPortrait}
        impact={(n, sd) => spieler.find((y) => y.n === n && y.seite === sd)?.impact ?? null}
        zusatz={zfZusatz}
        {...opt}
      />
    ) : null;
  const zfEndKette = (() => {
    if (!stand.zf || !stand.done) return null;
    const N = stand.zf.reihe.length;
    const eigen = liveSpieltag?.duelle.find((d) => d.eigenes && d.punkte);
    const ligaText = eigen?.punkte
      ? eigen.punkte[0] === eigen.punkte[1]
        ? `Remis, je ${eigen.punkte[0]} Punkt`
        : `${Math.max(...eigen.punkte)} Punkte für ${team(eigen.punkte[0] > eigen.punkte[1] ? 0 : 1)?.shortCode ?? ""}`
      : "–";
    return (
      <ZfEndKette
        felder={[
          { nr: 1, kopf: "Zeit", text: "jeder fährt für sich" },
          { nr: 2, kopf: "Platz", text: `alle ${N} nach Zeit` },
          { nr: 3, kopf: "Punkte", text: `Platz 1 = ${N} … letzter = 1` },
          { nr: 4, kopf: "Team-Score", text: `${de1(stand.zf.seiten[0])} : ${de1(stand.zf.seiten[1])}` },
          { nr: 5, kopf: "Ergebnis", text: zahlen && !istPod ? `${zahlText(zahlen[0])} : ${zahlText(zahlen[1])}` : "–" },
          { nr: 6, kopf: "Liga", text: ligaText, hell: true },
        ]}
      />
    );
  })();
  const zfRf = stand.zf?.rundfahrt ?? null;
  const zfEndOben = stand.zf && zfRf && stand.done ? (
    <>
      <ZfRundfahrtEnde rf={zfRf} zf={stand.zf} portrait={zfPortrait} />
      {zfEndKette}
    </>
  ) : zfEndKette;
  const zfTafel = zfRf?.tafel ?? null;
  const zfTeamSieger = stand.zf && stand.done ? (stand.zf.seiten[0] === stand.zf.seiten[1] ? "Unentschieden" : `${team(stand.zf.seiten[0] > stand.zf.seiten[1] ? 0 : 1)?.name ?? ""} gewinnt`) : null;
  const einb = einblender && !blatt && !zfEinb ? spieler.find((x) => x.key === einblender.key && x.zustand !== "angeschlagen") ?? null : null;
  const zfAnsicht: ZfRangAnsicht = zfAnsichtWahl ?? (stand.done ? "gesamt" : "etappe");
  const zfZeilen = stand.zf && !istPod ? zfRangliste(stand.zf, { ansicht: zfAnsicht, verletzt: new Set(stand.spieler.filter((x) => x.verletzt).map((x) => `${x.seite}|${x.n}`)) }) : null;
  const zfZusatz = stand.zf
    ? [zeitInfo ? `Zeiten ${zeitInfo[0]} : ${zeitInfo[1]}` : null, e1 ? `Wertung 0–10${stand.done ? "" : " (Stand jetzt)"}: ${e1[0]} : ${e1[1]}` : null].filter(Boolean).join(" · ") || null
    : null;

  const leistungBlatt = (
    <BlattLeistungLive disc={disc} chassis={stand.chassis} istPod={istPod} podArt={stand.pod?.art ?? null} podTeams={stand.pod?.teams ?? null} podPaarungen={stand.pod?.paarungen ?? null} spieler={spieler.map((x) => ({ ...x, zustandText: x.schild && x.zustand !== "norm" ? zustandTexte[x.zustand] : null }))} fertig={stand.done && spieler.length > 0 && spieler.every((x) => x.gebucht)} done={stand.done} teamName={(t) => team(t)?.name ?? ""} teamKurz={(t) => team(t)?.shortCode ?? (team(t)?.name ?? "").slice(0, 3).toUpperCase()} gameState={gameState} playersById={playersById} teamsById={teamsById} kontext={kontext} playerCount={playerCount} gebuchtZeigen={wiedergabe !== "heute"} ownTeamId={ownTeamId} kampfRollen={kampfAn ? new Map(kampfStand!.spieler.map((k) => [`${k.seite === 1 ? 1 : 0}|${k.n}`, k.rolle] as const)) : null} />
  );

  const spielendeOffen = stand.done && !tafelnAus;
  const overlay = (
    <div className={`oly-hud-erlebnis ${klein ? "hudklein" : ""} ${spielendeOffen ? "sp-verdeckt" : ""} ${istPod ? "pod" : ""} ${karten ? "" : "ohne-karten"} ${kampfAn ? "kampf" : ""} ${stand.climbingFormat === "mauersturm" ? "mauersturm" : ""}`} data-testid="arena-hud-erlebnis" {...(kampfAn ? { "data-hud-kampf": "1" } : {})}>
      <Symbole />
      <div className="hud eck l">
        <a className="glas" onClick={() => setBlatt("spieltag")}>
          ‹ <b>Spieltag {kontext?.matchdayNummer ?? ""}</b>
        </a>
        {kontext ? (
          <a className="glas" onClick={() => setBlatt("spieltag")}>
            Disziplin <b>{kontext.disziplinNr} von {kontext.disziplinAnzahl}</b>
            {kontext.danachName ? ` · danach ${kontext.danachName}` : ""}
          </a>
        ) : null}
      </div>
      {eigeneZeile ? (
        <div className="hud eck r">
          <a className="glas" onClick={() => setBlatt("tabelle")} title="Live-Tabelle einblenden (Taste 2)">
            Live-Tabelle <b>{eigeneZeile.platz}.</b>
            {eigeneZeile.platz < eigeneZeile.rang ? <span className="auf"> ▲{eigeneZeile.rang - eigeneZeile.platz}</span> : eigeneZeile.platz > eigeneZeile.rang ? <span className="minus"> ▼{eigeneZeile.platz - eigeneZeile.rang}</span> : null} · <b>{eigeneZeile.jetzt}</b> Pkt
          </a>
        </div>
      ) : null}

      <div className={`hud sb glas ${stand.zf && !istPod ? "zf" : ""} ${stand.showcase ? "hoverfrei" : ""}`} data-testid="arena-hud-stand">
        {istPod ? (
          <div className="sbz pod">
            <div className="tm h">
              <Wappen teamId={ownTeamId ?? heimTeamId} kurz={teamsById.get(ownTeamId ?? heimTeamId)?.shortCode ?? ""} />
              <div>
                <b>{teamsById.get(ownTeamId ?? heimTeamId)?.name}</b>
                <small>{stand.staffelGross ? `Große Staffel · ${stand.staffelGross.teams} Teams` : "Vierergruppe"}</small>
              </div>
            </div>
            <div className="pt">{(() => { const eigen = teamsById.get(ownTeamId ?? heimTeamId)?.name; const t = stand.pod?.teams?.find((x) => x.name === eigen) ?? (eigen ? null : stand.pod?.teams?.find((x) => x.seite === 0)); return t?.platz ? `${t.platz}.` : ""; })()}</div>
            {mitte}
            <div className="pt g">{stand.done ? "Ende" : stand.laeuft ? "live" : ""}</div>
            <div className="tm g">
              <div>
                <b>{stand.staffelGross ? "Platz in der Liga" : "Platz in der Gruppe"}</b>
                <small>{stand.staffelGross ? (stand.staffelGross.punkteLeiter.length ? `${grossPunkte(stand.staffelGross.punkteLeiter[0])} bis ${grossPunkte(stand.staffelGross.punkteLeiter[stand.staffelGross.punkteLeiter.length - 1])} Ligapunkte` : "Runde " + stand.staffelGross.runde + " von " + stand.staffelGross.runden) : `${[1, 2, 3, 4].map((platz) => gruppenPunkteFuerPlatz(platz, kontext?.siegPunkte ?? 2)).join(" · ")} Ligapunkte`}</small>
              </div>
            </div>
          </div>
        ) : (
          <div className="sbz">
            <div className="tm h">
              <Wappen teamId={heimTeamId} kurz={heim?.shortCode ?? ""} />
              <div>
                <b>{heim?.name ?? "Heim"}</b>
                <small>Heim{tabZeile(heimTeamId) ? ` · ${tabZeile(heimTeamId)!.rang}.` : ""}{kontext?.ligaName ? ` ${kontext.ligaName}` : ""}</small>
              </div>
            </div>
            <div className={`pt h ${fuehrt === 0 ? "fuehrt" : ""} ${zahlA.length > 4 ? "zeit" : ""}`}>{zahlA}</div>
            {mitte}
            <div className={`pt g ${fuehrt === 1 ? "fuehrt" : ""} ${zahlB.length > 4 ? "zeit" : ""}`}>{zahlB}</div>
            <div className="tm g">
              <Wappen teamId={gastTeamId} kurz={gast?.shortCode ?? ""} />
              <div>
                <b>{gast?.name ?? "Gast"}</b>
                <small>Gast{tabZeile(gastTeamId) ? ` · ${tabZeile(gastTeamId)!.rang}.` : ""}{kontext?.ligaName ? ` ${kontext.ligaName}` : ""}</small>
              </div>
            </div>
          </div>
        )}
        {stand.zf && !istPod ? (
          // Zeitfahren: unter dem Stand EINE schmale Zeile; Wertungsmaß, Zeiten und Wertung 0–10 stehen im Hover und in der Tab-Tafel.
          <div className="zfzeile" data-testid="arena-zf-zeile" title={[`${mass.marke}: ${mass.satz}`, zfZusatz].filter(Boolean).join(" · ")}>
            <ZfEtappenZeile rf={stand.zf.rundfahrt ?? null} />
            {stand.done && wiedergabe === "heute" ? (
              <span
                className="replay-heute"
                data-testid="arena-hud-replay-heute"
                title="Für diese gebuchte Seite liegen die Eingaben des gebuchten Laufs nicht vor. Die Wiederholung rechnet mit Kader, Form und Verletzungen von heute und kann deshalb anders ausgehen. Gezählt wird die Buchung."
              >
                Wiederholung – gebucht war <b className="t">{gebuchtFuerHinweis ? `${gebuchtFuerHinweis[0]} : ${gebuchtFuerHinweis[1]}` : "–"}</b>
              </span>
            ) : null}
          </div>
        ) : (
        <div className={`mass ${mass.art}`} title="Wertungsmaß dieser Disziplin (dieselbe Quelle wie Einsatzliste und Spielplan)" data-testid="arena-hud-mass">
          {/* Doppelbühne (S2): die Erklärung nur per Hover am Etikett (eigener Hover statt `title`, damit sie auch im Bild steht); sonst unverändert */}
          {stand.showcase && mass.erklaerung ? (
            <span className="hov mkw" tabIndex={0} data-hover={mass.erklaerung} data-testid="arena-hud-showcase-etikett">
              <span className="mk">
                <i>{mass.zeichen}</i>
                {mass.marke}
              </span>
            </span>
          ) : (
            <span className="mk" title={kampfAn ? `${mass.satz} ${mass.folge}`.trim() : undefined}>
              <i>{mass.zeichen}</i>
              {mass.marke}
            </span>
          )}
          {stand.showcase || kampfAn ? null : (
            <span className="satz" title={mass.erklaerung ?? `${mass.satz} ${mass.folge}`.trim()}>
              {mass.satz}
              {mass.folge ? <b className="folge" data-testid="arena-hud-folge"> {mass.folge}</b> : null}
            </span>
          )}
          {stand.showcase ? null : <span className="sp" />}
          {zeitInfo ? (
            <span className="zinfo" title="Zeitsummen der Teams – nur Info, gewertet wird die Punktesumme">
              Zeiten <b className="t">{zeitInfo[0]}</b> : <b className="t">{zeitInfo[1]}</b>
            </span>
          ) : null}
          {stand.showcase ? (
            // Doppelbuehne: der Stand in Worten statt roher Summen (die stehen im Hover); gebuchtes Ergebnis erst, wenn es vorliegt
            <span
              className="e1 hov"
              tabIndex={0}
              data-testid="arena-hud-showcase-stand"
              data-hover={`Runden = gewonnene Runden (Gleichstand ½), Gunst = Summe der Publikum-Gunst aller bisher gezeigten Durchgänge. Jetzt: Runden ${stand.showcase.rundenSiege.map((v) => zahlText(v)).join(" : ")}, Gunst ${stand.showcase.gunst.join(" : ")}. Der Spielstand oben zeigt ${(stand.wertungsModus ?? modus) === "solo" ? "die gewonnenen Runden" : "die Gunst-Summe"}.${stand.done && e1 ? " Das Ergebnis steht auf der Ergebnisskala E1 (0 bis 10 je Seite), wie gebucht." : ""}${stand.showcase.jury ? " Jury = Mittel der drei mittleren Noten von fünf Juroren (beste und schlechteste fallen weg). Sie verschiebt den Endstand um höchstens 6 % der Gunst; nur ein knappes Publikum-Ergebnis kann kippen." : ""}`}
            >
              <b className="t">{stand.showcase.satz}</b>
              {stand.showcase.jury && (stand.showcase.jury.gezeigt[0] || stand.showcase.jury.gezeigt[1]) ? (
                <>
                  {" "}· Jury <b className="t" data-testid="arena-hud-showcase-jury">{stand.showcase.jury.mittel.map((v) => String(v.toFixed(1)).replace(".", ",")).join(" : ")}</b>
                  {stand.showcase.jury.ergebnis ? ` (${stand.showcase.jury.zuschlag >= 0 ? "+" : "−"}${Math.abs(stand.showcase.jury.zuschlag)} Gunst${stand.showcase.jury.gekippt ? ", kippt" : ""})` : ""}
                </>
              ) : null}
              {stand.done && e1 ? <> · Ergebnis <b className="t">{e1[0]} : {e1[1]}</b></> : null}
            </span>
          ) : e1 && (!kampfAn || stand.done) ? (
            <span
              className="e1 hov rechts"
              data-hover={`Das ist die Wertung auf der Ergebnisskala E1 (0 bis 10 je Seite), so wird der Spieltag gebucht. Sie ist nicht der Spielstand im Kopf (Tore, Duelle oder Punkte): ${stand.done ? "gebucht wird" : "stünde das Spiel jetzt still, würde"} ${e1[0]} : ${e1[1]}${stand.done ? "" : " gebucht"}. Ein Gleichstand steht auf dieser Skala als 5 : 5, auch bei 0 : 0 im Kopf.`}
            >
              {/* TDM (Runde 2): im Lauf steht nur ein Stand im Kopf (die Ausschaltungen), die Wertung erst im Endbild.
                  Q2 (20.12.): „Stand als Ergebnis“ widersprach dem Kopf (Spurt 5:1 gegen 10:0, Hockey 0:0 gegen 5:5), weil es eine andere Skala ist; jetzt benannt als Skala 0 bis 10. */}
              {kampfAn ? "Wertung" : stand.done ? "Ergebnis 0–10" : "Wertung 0–10"} <b className="t">{e1[0]} : {e1[1]}</b>
            </span>
          ) : null}
          {stand.done && wiedergabe === "heute" ? (
            <span
              className="e1 replay-heute"
              data-testid="arena-hud-replay-heute"
              title="Für diese gebuchte Seite liegen die Eingaben des gebuchten Laufs nicht vor. Die Wiederholung rechnet mit Kader, Form und Verletzungen von heute und kann deshalb anders ausgehen. Gezählt wird die Buchung."
            >
              Wiederholung auf dem heutigen Spielstand – gebucht war{" "}
              <b className="t">{gebuchtFuerHinweis ? `${gebuchtFuerHinweis[0]} : ${gebuchtFuerHinweis[1]}` : "–"}</b>
            </span>
          ) : null}
        </div>
        )}
        {/* TDM (Runde 2): die Rangfolge steht einmal, in den Karten (nach Impact); die Balken darunter wiederholten sie */}
        {kampfAn || (stand.zf && !istPod) ? null : <div className="viz">{viz}</div>}
        {kampfAn && formatBanner ? (
          <div className={`kr-banner ${kampfStand?.format?.phase ?? ""}`} data-testid="arena-kampf-banner" role="status">
            <b>{formatBanner.titel}</b>
            <small>{formatBanner.unter}</small>
          </div>
        ) : null}
      </div>

      {zfZeilen && stand.zf && !istPod ? (
        <ZfRangliste
          zeilen={zfZeilen}
          ansicht={zfAnsicht}
          onAnsicht={zfUmschalterNoetig(stand.zf.rundfahrt) ? setZfAnsicht : null}
          portrait={zfPortrait}
          onZeile={(e) => {
            // Kamera auf ihn: derselbe Weg wie die Fahrer-Knoepfe des Motors (71-06, Auswahl beim Druecken).
            ziele.wurzel.querySelector(`.ttchip[data-id="${e.id}"]`)?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
          }}
          detail={(z) => (
            <ZfEinzelheit zeile={z} zf={stand.zf!} x={spieler.find((y) => y.n === z.eintrag.n && y.seite === z.eintrag.seite)} teamName={team(z.eintrag.seite as 0 | 1)?.name ?? ""} />
          )}
        />
      ) : null}
      {!istPod && !stand.zf
        ? ([0, 1] as const).map((t) => (
            <div key={t} className={`hud kol ${t ? "r" : "l"} ${istDuellBild ? "dl" : ""}`}>
              <div className="sph">
                <b>{team(t)?.name}</b>
                <span className="x" />
                <span>{istDuellBild ? "Gegner gegenüber" : "nach Impact"}</span>
              </div>
              {kampfAn && t === 0 ? <KampfRollenLegende /> : null}
              {kartenReihe(t).map(karte)}
            </div>
          ))
        : null}
      {regieAn && !istPod ? <ArenaHudRegie /> : null}

      {stand.zf && !istPod ? (
        // Höchstens EINE Meldung: die des Motors geht vor (zfMeldungAn), dann der Rennmoment, dann die eigene Form.
        zfEinb && !blatt && !zfTafel ? (
          <ZfMeldung e={zfEinb} portrait={zfPortrait(zfEinb.n, zfEinb.seite)} />
        ) : einb && einblender && !zfMeldungAn && !zfTafel && !stand.ohneEinblender ? (
          <div className="hud zfmeld" data-testid="arena-zf-einblender" data-art={einblender.zustand}>
            <Por id={einb.playerId} src={einb.portrait} name={einb.n} />
            <b>{einblender.zustand === "fire" ? `${einb.n} läuft heiß` : `${einb.n} läuft nicht`}</b>
          </div>
        ) : null
      ) : einb && einblender && !stand.ohneEinblender && !(typeof document !== "undefined" && document.getElementById("cv")?.dataset.duellTafel) ? (
        <div className={`hud einb auf ${einblender.zustand === "kalt" ? "kalt" : ""}`}>
          <Por id={einb.playerId} src={einb.portrait} name={einb.n} />
          <b>{stand.climbingFormat === "mauersturm" ? (einblender.zustand === "fire" ? "Stürmt die Mauer!" : "Kommt nicht hoch") : einblender.zustand === "fire" ? "On Fire!" : "Läuft nicht"}</b>
          <span>
            <b>
              {einb.n} · {team(einb.seite)?.shortCode}
            </b>
            {einb.fertig ? erwartungsSatz(einblender.impact, einb.erwartung) : `Impact ${de1(einblender.impact)} · auf Kurs ${vorzeichen1(einblender.delta)} zur Erwartung`}
          </span>
        </div>
      ) : null}

      {zfTafel ? (
        <ZfEtappenTafel
          tafel={zfTafel}
          teamName={[team(0)?.name ?? "", team(1)?.name ?? ""]}
          portrait={zfPortrait}
          onWeiter={() => (window as unknown as Fenster).__arena?.zeitfahrenRundfahrtWeiter?.()}
        />
      ) : null}
      {zfRegie?.geist && !blatt && !stand.done && !zfTafel ? (
        <ZfGegenDieUhr n={zfRegie.geist.n} abstand={zfRegie.geist.abstand} zeit={zfRegie.geist.zeit} fahrer={stand.zf?.reihe.find((r) => r.fokus)?.n ?? null} />
      ) : null}

      {istPod ? (
        <div className="hud rating pod glas" data-testid="arena-hud-rating-pod" data-gross={stand.staffelGross ? "1" : undefined} aria-label={stand.staffelGross ? "Große Staffel live" : "Vierergruppe live"}>
          <span className="rt" title={stand.staffelGross ? `In der Großen Staffel zählt der Platz in der ganzen Liga (alle ${stand.staffelGross.teams} Teams im Rangturm der Leinwand und im Blatt Tabelle); Impact je Spieler gibt es hier nicht` : "In der Vierergruppe zählt die Platzierung des Teams; Impact je Spieler gibt es hier nicht"}>
            <b>{stand.staffelGross ? "Große Staffel" : "Vierergruppe"}</b>
            <small>{stand.done ? "Endstand" : stand.staffelGross ? `Runde ${stand.staffelGross.runde} von ${stand.staffelGross.runden}` : "live"}</small>
          </span>
          {podZeile.length ? (
            podZeile.filter((t, i) => !stand.staffelGross || i < GROSS_STREIFEN_TOP || t.eigen).map((t) => (
              <a
                key={t.seite}
                className={`rc pz ${t.eigen ? "eigen" : ""}`}
                style={t.farbe ? ({ "--tf": t.farbe } as CSSProperties) : undefined}
                onClick={() => setBlatt("tabelle")}
                title={`${t.name} · ${t.platz ? `Platz ${t.platz}` : "noch ohne Platz"}${t.anzeige ? ` · ${t.anzeige}` : ""}`}
              >
                <i>{t.platz ?? "–"}</i>
                <span>
                  <b>{t.name}</b>
                  {stand.staffelGross && t.liga == null && t.ligaVorschau != null ? <em className="t">{grossPunkte(t.ligaVorschau)} Ligapunkte{t.bilanz ? ` · ${t.bilanz}` : ""}</em> : t.liga != null ? <em className="t">{stand.staffelGross ? grossPunkte(t.liga) : t.liga} Ligapunkte</em> : t.info ? <em>{t.info}</em> : null}
                </span>
                <strong className="t">{t.anzeige}</strong>
              </a>
            ))
          ) : (
            <span className="rhinweis">Die Platzierung der vier Teams erscheint mit dem Start.</span>
          )}
        </div>
      ) : null}

      {/* Im Kampf (TDM, Mini-DM) stehen dieselben Zahlen schon in den Spielerkarten links und rechts, im Zeitfahren in der Rangliste: die untere Leiste entfaellt dort. */}
      {!istPod && !kampfAn && alle.length && !stand.zf ? (
        <div className="hud rating glas" data-testid="arena-hud-rating" aria-label="Impact-Rating beider Teams">
          {ratingGruppen.map((g) => (
            <div key={g.seite} className={`rg ${g.seite ? "g" : ""} ${g.eigen ? "eigen" : ""}`} data-testid={g.eigen ? "arena-hud-rating-eigen" : "arena-hud-rating-gegner"}>
              <span className="rt" title={`${team(g.seite)?.name ?? ""} · Impact, Rang 1 ist der beste`}>
                <Wappen teamId={g.seite === 0 ? heimTeamId : gastTeamId} kurz={team(g.seite)?.shortCode ?? ""} />
                <b>{team(g.seite)?.shortCode ?? team(g.seite)?.name}</b>
                <small>Impact</small>
              </span>
              {g.spieler.map((x, i) => {
                const f = x.klasse ? FARBE_KLASSE[getClassColorToken(x.klasse) ?? ""] : undefined;
                const abw = x.delta >= HUD_ZUSTAND_REGEL.stark ? "plus" : x.delta <= HUD_ZUSTAND_REGEL.schwach ? "minus" : "null";
                return (
                  <a
                    key={x.key}
                    className={`rc ${x.zustand === "fire" ? "fire" : x.zustand === "kalt" ? "kalt" : ""}`}
                    style={f ? ({ "--kf": f } as CSSProperties) : undefined}
                    onClick={() => {
                      setSortierung({ spalte: "imp", richtung: -1 });
                      setBlatt("leistung");
                    }}
                    title={`${x.n}${x.klasse ? ` · ${x.klasse}` : ""} · ${x.gebucht ? "PP" : "Impact"} ${de1(x.impact)} (${x.fertig ? `${x.nebel && !x.nebel.exakt ? "≈" : ""}${vorzeichen1(x.delta)}` : `erwartet ${de1(x.erwartung)}`}) · Rang ${i + 1} im Team`}
                  >
                    <span className="pw">
                      <Por id={x.playerId} src={x.portrait} name={x.n} />
                      <i>{i + 1}</i>
                    </span>
                    <b className="nm"><SpielerLink id={x.playerId} als="span" className="ba-link">{kurzName(x.n, g.spieler.map((y) => y.n))}</SpielerLink></b>
                    <span className="zz">
                      <strong className="t">{de1(x.impact)}</strong>
                      {x.fertig ? (
                        <em className={`t ${abw}`}>{x.nebel && !x.nebel.exakt ? "≈" : ""}{vorzeichen1(x.delta)}</em>
                      ) : (
                        <em className="t null">erw. {x.nebel && !x.nebel.exakt ? "≈" : ""}{de1(x.erwartung)}</em>
                      )}
                    </span>
                  </a>
                );
              })}
            </div>
          ))}
        </div>
      ) : null}

      <ArenaBildrate />

      {hilfe ? (
        <div className="hud hilfe glas" data-testid="arena-hud-hilfe" role="dialog" aria-label="Tastenhilfe">
          <div className="hk">
            <b>Tasten in der Arena</b>
            <span className="x" />
            <button type="button" onClick={() => setHilfe(false)} title="Schließen (Esc oder ?)">
              ×
            </button>
          </div>
          <dl>
            {ARENA_TASTEN.map(([k, t]) => (
              <div key={k}>
                <dt>
                  <kbd>{k}</kbd>
                </dt>
                <dd>{t}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {blatt ? (
        <div className="hud bogen glas auf" data-testid="arena-hud-blatt" data-blatt={blatt}>
          <div className="bk">
            {BLAETTER.map(([b, name, k]) => (
              <a key={b} className={blatt === b ? "an" : ""} onClick={() => setBlatt(b)}>
                {name} <kbd>{k}</kbd>
              </a>
            ))}
            <span className="x" />
            <small>
              {tabHalt
                ? "Tab gehalten · Loslassen blendet aus · Impact = vorläufige PP-Hochrechnung, am Ende die gebuchten PP"
                : blatt === "tabelle"
                ? "Rang 1 ist der beste · Pfeil = Veränderung gegen die Tabelle vor dem Spieltag"
                : blatt === "leistung"
                  ? "Klick auf eine Spalte sortiert · Erwartung aus der reinen Eignung"
                  : blatt === "spieltag"
                    ? "Andere Spiele: Zwischenstand im Takt dieses Spiels, am Ende das gebuchte Ergebnis"
                    : "Alles, was im Spiel passiert ist"}
            </small>
            <button type="button" onClick={() => setBlatt(null)} title="Schließen (Esc)">
              ×
            </button>
          </div>
          <div className="bb">
            {blatt === "spieltag" ? (
              <BlattSpieltagLive kontext={kontext} spieltag={liveSpieltag} teamsById={teamsById} disc={disc} discName={discName} massMarke={mass.marke} modus={stand.wertungsModus ?? modus} eigenesErgebnis={zahlen && !istPod ? [zahlen[0], zahlen[1]] : null} e1={e1} done={stand.done} p={p} eigeneZeile={eigeneZeile} liveTabelle={liveTabelle} heimTeamId={heimTeamId} gastTeamId={gastTeamId} />
            ) : blatt === "tabelle" ? (
              <BlattTabelleLive liveTabelle={liveTabelle} ownTeamId={ownTeamId} ligaName={kontext?.ligaName ?? null} bereitsGewertet={!!kontext?.bereitsGewertet} />
            ) : blatt === "leistung" ? (
              stand.zf ? zfTabelleNode({ tab: true, ende: stand.done, kette: stand.done ? zfEndOben : null }) : leistungBlatt
            ) : (
              <BlattVerlaufLive wurzel={ziele.wurzel} />
            )}
          </div>
        </div>
      ) : null}
    </div>
  );

  const knopf = (id: string, icon: string, txt: string, k: string, an: boolean, tip: string, onClick: () => void) => (
    <button key={id} type="button" className={`btn g ohe-knopf ${an ? "an" : ""}`} title={tip} onClick={onClick} data-hud-erlebnis-knopf={id}>
      <svg className="ohe-ic">
        <use href={`#ohe-${icon}`} />
      </svg>
      <span>
        <span className="ohe-tx">{txt}</span>
        <kbd>{k}</kbd>
      </span>
    </button>
  );
  const bedien = ziele.leiste ? (
    <>
      {onQuickSim ? (
        <button
          type="button"
          className="btn g ohe-knopf ohe-quicksim"
          title="Quick-Sim: rechnet das Spiel sofort bis zum Ergebnis durch. Gleiche Wertung wie beim Zuschauen, nur ohne Anschauen."
          disabled={quickSimLaeuft || stand.done}
          onClick={onQuickSim}
          data-testid="oly-arena-buehne-quicksim"
          data-hud-erlebnis-knopf="quicksim"
        >
          <svg className="ohe-ic">
            <use href="#ohe-qs" />
          </svg>
          <span>
            <span className="ohe-tx">{quickSimLaeuft ? "Spult vor …" : stand.done ? "Zu Ende" : "Quick-Sim"}</span>
          </span>
        </button>
      ) : null}
      <i className="ohe-tr" />
      <span className="ohe-grp">Einblenden</span>
      {knopf("spieltag", "tag", "Spieltag", "1", blatt === "spieltag", "Alle Spiele dieses Spieltags (Taste 1)", () => setBlatt((b) => (b === "spieltag" ? null : "spieltag")))}
      {knopf("tabelle", "tab", "Tabelle", "2", blatt === "tabelle", "Live-Tabelle der Liga (Taste 2)", () => setBlatt((b) => (b === "tabelle" ? null : "tabelle")))}
      {knopf("leistung", "lei", "Leistung", "3", blatt === "leistung", "Leistung aller Spieler dieses Spiels (Taste 3)", () => setBlatt((b) => (b === "leistung" ? null : "leistung")))}
      <i className="ohe-tr" />
      {stand.zf
        ? knopf("zfprofil", "prof", "Profil", "", !zfProfilZu, zfProfilZu ? "Höhenprofil unten einblenden" : "Höhenprofil unten einklappen", () =>
            setZfProfilZu((v) => {
              try {
                window.localStorage.setItem(ZF_PROFIL_SPEICHER, v ? "klein" : "zu");
              } catch {
                /* nur diese Ansicht */
              }
              return !v;
            }),
          )
        : null}
      {!istPod && spieler.length > 0
        ? knopf("spieler", "spl", stand.zf ? "Rangliste" : "Spieler", "S", karten, `${stand.zf ? "Rangliste" : "Spielerkarten"} ${karten ? "ausblenden" : "über dem Bild einblenden"} (Taste S)`, kartenUmschalten)
        : null}
      <span className="ohe-groesse" data-testid="arena-hud-groesse">
        <button
          type="button"
          className={`btn g ohe-knopf ${skalaOffen || skalaWirksam !== HUD_SKALA_STANDARD ? "an" : ""}`}
          title="HUD-Größe einstellen"
          aria-haspopup="dialog"
          aria-expanded={skalaOffen}
          data-hud-erlebnis-knopf="groesse"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setPopLage({ top: Math.round(r.bottom + 8), right: Math.max(8, Math.round(window.innerWidth - r.right)) });
            setSkalaOffen((v) => !v);
          }}
        >
          <svg className="ohe-ic">
            <use href="#ohe-grs" />
          </svg>
          <span>
            <span className="ohe-tx">HUD-Größe</span>
            <kbd>{skalaWirksam} %</kbd>
          </span>
        </button>
        {skalaOffen && typeof document !== "undefined" ? createPortal(
          <div className="ohe-groesse-pop" role="dialog" aria-label="HUD-Größe" style={popLage ?? undefined}>
            <div className="ohe-groesse-kopf">
              <b>HUD-Größe</b>
              <output className="t" data-testid="arena-hud-groesse-wert">{skalaWirksam} %</output>
            </div>
            <input
              type="range"
              min={HUD_SKALA_MIN}
              max={HUD_SKALA_MAX}
              step={HUD_SKALA_SCHRITT}
              value={skalaWahl}
              aria-label="HUD-Größe in Prozent"
              data-testid="arena-hud-groesse-regler"
              onChange={(e) => skalaSetzen(Number(e.target.value))}
            />
            <div className="ohe-groesse-skala">
              <span>{HUD_SKALA_MIN} %</span>
              <span>{HUD_SKALA_STANDARD} %</span>
              <span>{HUD_SKALA_MAX} %</span>
            </div>
            {skalaWahl > skalaWirksam ? <p className="ohe-groesse-hinweis" data-testid="arena-hud-groesse-hinweis">Auf diesem Bildschirm höchstens {skalaWirksam} %, sonst passt das HUD nicht.</p> : null}
            <button type="button" className="btn g ohe-groesse-reset" disabled={skalaWahl === HUD_SKALA_STANDARD} onClick={() => skalaSetzen(HUD_SKALA_STANDARD)} data-testid="arena-hud-groesse-reset">
              Zurücksetzen
            </button>
          </div>,
          document.fullscreenElement ?? document.body,
        ) : null}
      </span>
      {knopf("hud", "hud", "HUD", "H", klein, "HUD klein: nur Stand und Bedienleiste (Taste H)", () => setKlein((v) => !v))}
      {knopf("voll", "voll", istVollbild ? "Vollbild aus" : "Vollbild", "F", istVollbild, istVollbild ? "Vollbild verlassen (Taste F oder Esc)" : "Echtes Vollbild (Taste F)", vollbild)}
      {knopf("hilfe", "hlp", "Tasten", "?", hilfe, "Tastenhilfe (Taste ?)", () => setHilfe((v) => !v))}
    </>
  ) : null;

  // Zeitfahren: wie viele Starter je Seite wirklich im Rennen sind (Slots des Spieltags), nicht die Zahl aus der Disziplin-Definition (HUD-Runde 1, Punkt 8: sonst steht "4 gegen 4" bei 6 gegen 6).
  const zfStarter: [number, number] | null = stand.zf ? [stand.zf.reihe.filter((r) => !r.seite).length, stand.zf.reihe.filter((r) => !!r.seite).length] : null;
  // „N gegen N“ im Endbild: im Spieltag zaehlt der Platz der Disziplin (`playerCount`); in der Testansicht (ohne Spieltag) steht dort der
  // Standardwert der Disziplin (TDM: 3), gespielt wird aber mit dem vollen Kader -- also die Zahl der Figuren, die wirklich auf dem Feld standen.
  const anzahlGespielt = (() => {
    if (matchdayId != null) return playerCount;
    const n0 = spieler.filter((x) => x.seite === 0).length;
    const n1 = spieler.filter((x) => x.seite === 1).length;
    return n0 > 0 && n0 === n1 ? n0 : playerCount;
  })();

  const spielende = stand.done ? (
    <ArenaSpielende
      tafeln={!tafelnAus}
      onTafeln={(an) => setTafelnAus(!an)}
      ownTeamId={ownTeamId}
      heimTeamId={heimTeamId}
      gastTeamId={gastTeamId}
      teamsById={teamsById}
      playersById={playersById}
      istKi={(id) => gameState.seasonState?.teamControlSettings?.[id]?.controlMode === "ai"}
      istPod={istPod}
      podTeams={stand.pod?.teams ?? null}
      zahlen={zahlen && !istPod ? [zahlen[0], zahlen[1]] : null}
      zahlText={[zahlA, zahlB]}
      discName={disziplinName || disc}
      disc={disc}
      formatText={[
        formatAnzeige?.kurzName ?? null,
        stand.zf?.rundfahrt ? `Rundfahrt · ${stand.zf.rundfahrt.von} Etappen` : null,
        istPod ? (stand.staffelGross ? "Große Staffel" : "Vierergruppe") : zfStarter ? `${zfStarter[0]} gegen ${zfStarter[1]} Fahrer${zfStarter[0] !== zfStarter[1] ? " (ungleich besetzt)" : ""}` : anzahlGespielt ? `${anzahlGespielt} gegen ${anzahlGespielt}` : null,
        stand.besiegt ? "besiegte Gegner" : null,
      ].filter(Boolean).join(" · ") || null}
      massMarke={{ zeichen: mass.zeichen, marke: mass.marke }}
      dauer={stand.seilDauer ? `${Math.floor(stand.seilDauer / 60)}:${String(stand.seilDauer % 60).padStart(2, "0")}` : stand.zf?.rundfahrt ? null : kampfStand?.format?.gespieltSek ? `${Math.floor(kampfStand.format.gespieltSek / 60)}:${String(kampfStand.format.gespieltSek % 60).padStart(2, "0")}` : /^\d+:\d{2}/.test(stand.uhr ?? "") && !/^0:00/.test(stand.uhr ?? "") ? stand.uhr.split(" ")[0]! : null}
      spieler={spieler}
      duelle={stand.duelle}
      liveSpieltag={liveSpieltag}
      liveTabelle={liveTabelle}
      kontext={kontext}
      wurzel={ziele.wurzel}
      leistungSlot={<div className="oly-hud-erlebnis ohe-slot"><div className="bb">{leistungBlatt}</div></div>}
      zfEndstand={stand.zf ? <div className="oly-hud-erlebnis ohe-slot zfend">{zfTabelleNode({ ende: true, kette: zfEndOben, titel: <>Endstand{zfTeamSieger ? <> · {zfTeamSieger} {siegerStandZahlen(stand.zf.seiten, de1)}</> : null}</> })}</div> : null}
      gebuchtZeigen={wiedergabe !== "heute"}
      eigenerAnlass={eigenerAnlass}
    />
  ) : null;

  return (
    <>
      {createPortal(overlay, ziele.overlay)}
      {spielende ? createPortal(spielende, ziele.overlay) : null}
      {ziele.leiste && bedien ? createPortal(bedien, ziele.leiste) : null}
    </>
  );
}
