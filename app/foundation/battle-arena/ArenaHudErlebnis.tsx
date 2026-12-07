"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import "./arena-hud-erlebnis.css";
import { maleFortsetzung } from "./arena-szenen-fortsetzung";

import { getDisciplineIconSrc } from "@/app/foundation/DisciplineIcon";
import { getClassColorToken } from "@/app/foundation/classVisuals";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import {
  andereSpieleFertigBei,
  de1,
  duellVorn,
  erwartungImNebel,
  eignungsLage,
  erwartungAusEignung,
  hochrechnung,
  HUD_ZUSTAND_REGEL,
  HUD_ZUSTAND_TEXT,
  hudWertungsMass,
  hudZustand,
  impactRatingGruppen,
  parseStand,
  rangtreueFuer,
  teamPunkteAusStand,
  vorzeichen1,
  type HudMotorStand,
  type HudZustand,
  type NebelStufeHud,
} from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import type { ArenaHudKontext } from "@/lib/foundation/battle-arena/arena-hud-kontext";
import type { ArenaWiedergabe } from "@/lib/foundation/battle-arena/arena-replay-umschlag";
import { arenaPpsQuantile, arenaPpsRolle, ppFuerArenaBoxscoreEintrag } from "@/lib/resolve/arena-pp-referenz";
import { basketballFormatFuer } from "@/lib/resolve/basketball-regel";
import { breakingFormatFuer } from "@/lib/resolve/breaking-format";
import { kampfRegelFuer } from "@/lib/resolve/kampf-regel";
import { zeitfahrenStreckeFuer } from "@/lib/resolve/zeitfahren-strecke";
import { takeshiKursFuer } from "@/lib/resolve/takeshi-kurs";
import { buehneInhaltFuer, istBuehneInhaltDisziplin } from "@/lib/resolve/buehne-inhalt";
import { spielzeitAnkerVariante } from "@/lib/resolve/spielzeit-regel";
import { dauerAnkerVariante, dauerWertFaktorFuer, tdmSerieFuer } from "@/lib/resolve/dauer-nach-kadergroesse";
import { berechneDuellErgebnisE1 } from "@/lib/resolve/ergebnis-skala";
import { hockeyRegelFuer } from "@/lib/resolve/hockey-modus";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { basketballFormatVarianteFuer, footballFormatVarianteFuer, gewichthebenFormatVarianteFuer } from "@/lib/resolve/format-varianten";
import { ppSkalaModus } from "@/lib/resolve/pp-skala";
import { wertungsModusFuer, WERTUNGS_MODUS_TABELLE } from "@/lib/resolve/wertungs-modus";
import { nebelStufeFuer } from "@/lib/training/trainings-vorlieben-sicht";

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

export type ArenaHudKaderSpieler = { n: string; id: string };

type Fenster = { __arena?: { hudErlebnis?: () => HudMotorStand; seitenRand?: (l?: number, r?: number, ul?: number, ur?: number) => number[] } };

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
  delta: number;
  zustand: HudZustand;
  rang: number;
  verlauf: number[];
  zeile: ReactNode;
  wertText: string;
  brett: number | null;
  dran: boolean;
  wartet: boolean;
  duellLabel: string | null;
  gebucht: boolean;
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
  const m = Math.floor(sek / 60);
  const r = sek - m * 60;
  return `${m}:${r < 10 ? "0" : ""}${r.toFixed(1).replace(".", ",")}`;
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
function Por({ src, cls, name }: { src: string | null; cls?: string; name?: string | null }) {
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
        <symbol id="ohe-lei" viewBox="0 0 24 24"><path d="M4 20V11M10 20V4M16 20v-7M22 20H2" /></symbol>
        <symbol id="ohe-spl" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6M16 5.5a3 3 0 0 1 0 5.6M18 14.4c1.9.8 3 2.8 3 5.6" /></symbol>
        <symbol id="ohe-hud" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 9v11" /></symbol>
        <symbol id="ohe-voll" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></symbol>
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

const FARBE: Record<HudZustand, string> = { fire: "#ff8a3c", kalt: "#7fb4e6", gut: "#62d394", schw: "#ff6058", norm: "#f4e6c4", wartet: "#66738a" };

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
}: {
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
}) {
  const [stand, setStand] = useState<HudMotorStand | null>(null);
  const [ziele, setZiele] = useState<{ overlay: HTMLElement; leiste: HTMLElement | null; wurzel: HTMLElement } | null>(null);
  const [aktiv, setAktiv] = useState(false);
  const [blatt, setBlatt] = useState<Blatt | null>(null);
  const [klein, setKlein] = useState(false);
  const [hilfe, setHilfe] = useState(false);
  // Tab gehalten (29.11.): Leistungstafel ueber dem Bild, Loslassen stellt das vorherige Blatt wieder her.
  const [tabHalt, setTabHalt] = useState(false);
  const tabVorherRef = useRef<{ blatt: Blatt | null } | null>(null);
  const [istVollbild, setIstVollbild] = useState(false);
  // Spielerkarten: gemerkter Zustand des Betrachters. Das HUD zeichnet erst nach dem ersten Motor-Takt (aktiv), also nie
  // auf dem Server -- der Speicher darf deshalb direkt beim Anlegen gelesen werden.
  const [karten, setKarten] = useState(() => (typeof window === "undefined" ? true : liesSpielerkartenSichtbar()));
  const [sortierung, setSortierung] = useState<{ spalte: string; richtung: 1 | -1 }>({ spalte: "imp", richtung: -1 });
  const [einblender, setEinblender] = useState<{ key: string; zustand: "fire" | "kalt"; bis: number; impact: number; delta: number } | null>(null);
  const verlaufRef = useRef(new Map<string, Array<[number, number]>>());
  const gemeldetRef = useRef(new Map<string, HudZustand>());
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
      const sig = JSON.stringify(s);
      if (sig !== letzteSignatur.current) {
        letzteSignatur.current = sig;
        setStand(s);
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
    };
  }, [container]);

  useEffect(() => {
    ziele?.wurzel.toggleAttribute("data-hud-klein", klein);
  }, [ziele, klein]);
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
      const fr = frame.getBoundingClientRect();
      const qr = quelle.getBoundingClientRect();
      // Die Fortsetzung deckt die sichtbare Flaeche des Rahmens (Mini-DM scrollt darin).
      ziel.style.top = `${frame.scrollTop}px`;
      maleFortsetzung(ziel, quelle, { w: fr.width, h: fr.height }, { x: qr.left - fr.left, y: qr.top - fr.top, w: qr.width, h: qr.height }, zwischen);
    };
    bild = window.requestAnimationFrame(male);
    return () => {
      window.cancelAnimationFrame(bild);
      ziel.remove();
    };
  }, [aktiv, ziele, pod]);
  // Eine Meldung zur Zeit: solange der eigene Einblender (On Fire / Laeuft nicht) steht, schweigt das Banner des Motors.
  useEffect(() => {
    ziele?.wurzel.toggleAttribute("data-hud-einb", !!einblender);
  }, [ziele, einblender]);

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
  const regel = useMemo((): "alt" | "neu" | "defense" | "rang" | "rollen" | "shootout" | "dreier" | "schicht" | "goalline" | "spielzeitAlt" => {
    // FORMAT-VARIANTEN (29.11.): als Sandsack-Schicht gezogenes Gewichtheben-Spiel -> Referenz und Anker der Schicht.
    // FORMAT-VARIANTEN (30.11.): als Goal-Line-Stand gezogenes Football-Spiel -> Referenz und Anker des Goal-Line-Stands.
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
  }, [gameState, matchdayId, disc]);
  const modus = useMemo(() => wertungsModusFuer(gameState, disc, matchdayId), [gameState, disc, matchdayId]);
  /** Eignung der Eingesetzten der ganzen Liga (je Team die besten n): die Gruppe, in der die Lage einer Eignung gemessen wird. */
  const gruppe = useMemo(() => {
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
  }, [gameState.rosters, playersById, disc, playerCount]);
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
  const ppAusWert = useCallback(
    (wert: number, torwart: boolean) =>
      ppFuerArenaBoxscoreEintrag({ disciplineId: disc, wert, torwart, playerCount, ppSkala, regel, deckel: true, ...(dauerFaktor ? { dauerFaktor } : {}) }),
    [disc, playerCount, ppSkala, regel, dauerFaktor],
  );
  const erwartungCache = useRef(new Map<string, { pp: number; wert: number }>());
  useEffect(() => {
    erwartungCache.current.clear();
    verlaufRef.current.clear();
    gemeldetRef.current.clear();
  }, [disc, playerCount, ppSkala, regel, dauerFaktor]);
  const erwartungFuer = useCallback(
    (eignung: number | null, torwart: boolean) => {
      const schluessel = `${eignung ?? "?"}|${torwart ? 1 : 0}`;
      const alt = erwartungCache.current.get(schluessel);
      if (alt) return alt;
      const quantile = arenaPpsQuantile(disc, playerCount, arenaPpsRolle(disc, torwart, regel), regel === "alt" ? "alt" : regel === "shootout" ? "shootout" : regel === "dreier" ? "dreier" : regel === "schicht" ? "schicht" : regel === "goalline" ? "goalline" : "neu", dauerFaktor);
      const lage = eignung == null ? 0.5 : eignungsLage(eignung, gruppe);
      const e = quantile
        ? erwartungAusEignung({ lage, rho: rangtreueFuer(disc), quantile, ppAusWert: (w) => ppAusWert(w, torwart) })
        : { pp: 0, wert: 0 };
      erwartungCache.current.set(schluessel, e);
      return e;
    },
    [disc, playerCount, regel, gruppe, ppAusWert, dauerFaktor],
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
      const torwart = !!s.torwart;
      const { erwartung: erw, spanne, nebel } = erwartungImNebel(eignung, stufe, (e) => erwartungFuer(e, torwart));
      const gebuchtPp = stand.done && playerId && kontext && wiedergabe !== "heute" ? kontext.gebuchtePp[playerId] : undefined;
      const impactRoh = ppAusWert(hochrechnung({ wert: s.wert, fortschritt: stand.done ? 1 : s.fortschritt, erwartet: erw.wert, art: s.art, basis: s.basis }), torwart);
      const impact = typeof gebuchtPp === "number" ? gebuchtPp : impactRoh;
      const key = `${seite}|${s.n}`;
      const hist = verlaufRef.current.get(key) ?? [];
      if (stand.laeuft || stand.done || p > 0) {
        if (!hist.length || hist[hist.length - 1]![0] < p - 0.004 || stand.done) {
          if (!(stand.done && hist.length && hist[hist.length - 1]![0] >= 1)) hist.push([p, impact]);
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
        kurve: impactRoh,
        erwartung: erw.pp,
        erwartungSpanne: spanne,
        delta: impact - erw.pp,
        zustand: "norm" as HudZustand,
        rang: 0,
        verlauf: [erw.pp, ...hist.map((h) => h[1])],
        zeile: null,
        wertText: "",
        brett: s.brett ?? null,
        dran: (!!duell?.dran && duell.status !== "fertig") || (!!s.live?.fokus && !!s.live?.faehrt),
        wartet,
        duellLabel: null,
        gebucht: typeof gebuchtPp === "number",
        _s: s,
      } as SpielerModell & { _s: typeof s };
    });
    const alle = [...spieler].sort((a, b) => b.impact - a.impact);
    alle.forEach((x, i) => (x.rang = i + 1));
    for (const x of spieler) {
      const hist = verlaufRef.current.get(x.key) ?? [];
      let vorher = hist.length ? hist[0]![1] : x.impact;
      for (const [hp, hv] of hist) if (hp <= p - HUD_ZUSTAND_REGEL.trendFenster) vorher = hv;
      const eigen = stand.done ? 1 : (x as SpielerModell & { _s: { fortschritt: number } })._s.fortschritt;
      x.zustand = x.wartet ? "wartet" : hudZustand({ impact: x.impact, erwartung: x.erwartung, trend: x.impact - vorher, obereHaelfte: x.rang <= spieler.length / 2, fortschritt: eigen });
      // Wer sein Duell gewonnen hat oder vorne liegt, „läuft“ nicht „nicht“ (Abgleich 29.11.: Crumbsage 8:2 stand als „läuft
      // nicht“): bei Sieg oder Führung höchstens „unter Wert“.
      if (x.zustand === "kalt") {
        const d = sortierteDuelle?.find((dd) => dd.brett === x.brett) ?? null;
        if (d && duellVorn(d, x.seite)) x.zustand = "schw";
      }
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
        const ergebnis = duell.status === "fertig" && duell.punkte != null ? ((duell.punkte > 0.5) === (x.seite === 0) ? " · gewonnen" : duell.punkte === 0.5 ? " · remis" : " · verloren") : duell.status === "live" ? " · läuft" : "";
        x.duellLabel = `${duell.a.length > 1 || duell.b.length > 1 ? "Doppel" : `Duell ${nr}`}${ergebnis}`;
        x.zeile = duell.status === "offen" ? <>wartet · gegen {gegner}</> : <><b className="t">{eigen ? `${eigen[0]} : ${eigen[1]}` : duell.status === "live" ? "läuft" : ""}</b>{eigen && duell.einheit ? ` ${duell.einheit}` : ""} · gegen {gegner}</>;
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
      } else if (stand.chassis === "bahn") {
        x.zeile = s.live?.zeit != null ? <><b className="t">{zeitText(s.live.zeit)}</b> · {anteil}</> : <>{Math.round(s.fortschritt * 100)} % der Strecke · {anteil}</>;
      } else {
        x.zeile = <>{anteil}</>;
      }
      x.wertText = de1(s.wert);
    }
    // Stand und Ergebnis
    const zahlen = stand.seiten ?? parseStand(stand.stand);
    const mass = hudWertungsMass(disc, stand.wertungsModus ?? modus, playerCount, istPod, stand.hockeyModus ?? (regel === "shootout" ? "shootout" : null), stand.basketballFormat ?? stand.gewichthebenFormat ?? stand.footballFormat ?? (regel === "goalline" ? "goalline" : regel === "dreier" ? "dreier" : regel === "schicht" ? "schicht" : null), tdmSerieFuer(gameState, disc, matchdayId));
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
      // FOOTBALL-GOAL-LINE-STAND (30.11.): Margen des Goal-Line-Stands (Touchdowns bzw. gewonnene Duelle).
      const goalline = disc === "football" && (stand.footballFormat === "goalline" || (regel as string) === "goalline");
      // BEST OF 3 (01.12.): TDM-Serie -> Anker `duellSerie` (Seitenstand = gewonnene Gefechte, E1 aus dem Leistungsabstand), wie die Buchung.
      const tdmSerie = disc === "tdm" && dauerAnkerVariante(gameState, disc, matchdayId) === "serie";
      e1 = berechneDuellErgebnisE1({
        disciplineId: disc,
        playerCount,
        outcome: a > b ? "win" : a < b ? "loss" : "draw",
        marge: Math.abs(a - b),
        seiten: [a, b],
        leistungEigen: mittel(0),
        leistungGegner: mittel(1),
        variante: tdmSerie ? "serie" : goalline ? ((stand.wertungsModus ?? modus) === "solo" ? "goallineSolo" : "goalline") : schicht ? ((stand.wertungsModus ?? modus) === "solo" ? "schichtSolo" : "schicht") : dreier ? ((stand.wertungsModus ?? modus) === "solo" ? "dreierSolo" : "dreier") : shootout ? ((stand.wertungsModus ?? modus) === "solo" ? "shootoutSolo" : "shootout") : anders ? "modusAnders" : undefined,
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
  }, [stand, namenJeSeite, playersById, disc, heimTeamId, gastTeamId, ownTeamId, gameState, erwartungFuer, kontext, ppAusWert, modus, playerCount, regel, matchdayId, wiedergabe]);

  // ---------- Einblender: On Fire / laeuft nicht im Moment des Wechsels ----------
  useEffect(() => {
    if (!modell || !stand) return;
    for (const x of modell.spieler) {
      const vorher = gemeldetRef.current.get(x.key);
      if ((x.zustand === "fire" || x.zustand === "kalt") && vorher !== x.zustand) {
        gemeldetRef.current.set(x.key, x.zustand);
        // Ein Einblender je Zustandswechsel (Moment des Wechsels, nicht je Lesung) -- bewusst aus der Lesung abgeleitet.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (stand.laeuft) setEinblender({ key: x.key, zustand: x.zustand, bis: Date.now() + 2800, impact: x.impact, delta: x.delta });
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
  }, [aktiv, blatt, hilfe, ziele, stand?.pod?.art, kartenUmschalten]);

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
  const { spieler, alle, zahlen, mass, e1, istPod } = modell;
  // REPLAY OHNE ABLAGE (06.12.): das gebuchte Ergebnis des eigenen Spiels in Heim-Orientierung, fuer den ehrlichen Hinweis.
  const gebuchtFuerHinweis = (() => {
    if (wiedergabe !== "heute" || !stand.done || istPod) return null;
    const eigen = kontext?.paarungen.find((pa) => pa.eigenes);
    if (!eigen?.ergebnis) return null;
    return eigen.heimTeamId === heimTeamId ? eigen.ergebnis : ([eigen.ergebnis[1], eigen.ergebnis[0]] as [number, number]);
  })();
  const replayUntertitel = stand.done && wiedergabe === "heute" ? "Wiederholung · heutiger Spielstand" : stand.done && wiedergabe === "gebucht" ? "Endstand · gebuchtes Spiel" : null;
  const fuehrt = zahlen ? (zahlen[0] > zahlen[1] ? 0 : zahlen[1] > zahlen[0] ? 1 : null) : null;
  const zahlText = (v: number) => (Number.isInteger(v) ? String(v) : de1(v));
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
        ? `${fuehrtKurz} führt · ${de1(Math.abs(zahlen[0] - zahlen[1]))} Pkt`
        : !parseStand(stand.stand) && stand.stand
          ? `${fuehrtKurz} führt · ${stand.stand.replace(/^\+/, "")}`
          : null;
  // Zeiten nur zur Info (Ein Mass): „Zeiten 3:37,0 : 4:14,4“ im Band, nicht als Stand.
  const zeitInfo = stand.einMass && zeitSummen ? [zeitSummen[1]!.trim(), zeitSummen[2]!.trim()] : null;
  const seite = (t: 0 | 1) => spieler.filter((x) => x.seite === t);
  const team = (t: 0 | 1) => (t === 0 ? heim : gast);

  // Live-Tabelle: vorher + Punkte dieser Disziplin (eigenes Spiel nach dem Stand jetzt, andere erst ab ihrem Endpunkt).
  const liveTabelle = (() => {
    if (!kontext) return [];
    const plus = new Map<string, number>();
    const status = new Map<string, "dieses" | "fertig" | "laeuft">();
    for (const pa of kontext.paarungen) {
      if (pa.eigenes) {
        const tp = zahlen && !istPod ? teamPunkteAusStand(zahlen[0], zahlen[1]) : null;
        const heimIstSeite0 = pa.heimTeamId === heimTeamId;
        if (tp && !kontext.bereitsGewertet) {
          plus.set(pa.heimTeamId, heimIstSeite0 ? tp[0] : tp[1]);
          plus.set(pa.gastTeamId, heimIstSeite0 ? tp[1] : tp[0]);
        }
        status.set(pa.heimTeamId, "dieses");
        status.set(pa.gastTeamId, "dieses");
      } else {
        const fertig = stand.done || p >= andereSpieleFertigBei(pa.heimTeamId, pa.gastTeamId);
        if (fertig && pa.teamPunkte && !kontext.bereitsGewertet) {
          plus.set(pa.heimTeamId, pa.teamPunkte[0]);
          plus.set(pa.gastTeamId, pa.teamPunkte[1]);
        }
        status.set(pa.heimTeamId, fertig ? "fertig" : "laeuft");
        status.set(pa.gastTeamId, fertig ? "fertig" : "laeuft");
      }
    }
    return kontext.tabelle
      .map((z) => ({ ...z, plus: plus.get(z.teamId) ?? 0, jetzt: z.punkte + (plus.get(z.teamId) ?? 0), status: status.get(z.teamId) ?? null }))
      .sort((a, b) => b.jetzt - a.jetzt || a.rang - b.rang)
      .map((z, i) => ({ ...z, platz: i + 1 }));
  })();
  const eigeneZeile = ownTeamId ? liveTabelle.find((z) => z.teamId === ownTeamId) ?? null : null;

  // FORMAT JE SPIEL (29.11., lib/resolve/format-varianten-anzeige.ts): Arena-Kopf und Endstand tragen die Marke
  // („Hockey · Shootout“) -- dieselbe Abfrage wie Umschlag, Spielplan und Einsatzliste (gezeigt = gebucht).
  const formatAnzeige = formatAnzeigeFuer(gameState, disc, matchdayId, disziplinName || null);
  const discName = formatAnzeige?.marke ?? (disziplinName || disc);
  const icon = getDisciplineIconSrc(disc);
  const istDuellBild = !!stand.duelle || mass.art === "duell";

  // Wertungsbild
  let viz: ReactNode = null;
  if (istPod) {
    const teams = stand.pod?.art === "mini-dm" ? null : stand.pod?.teams ?? null;
    const eigenerPodName = teamsById.get(ownTeamId ?? heimTeamId)?.name;
    viz = teams ? (
      <div className="pods">
        {[...teams].sort((a, b) => (a.platz ?? 9) - (b.platz ?? 9)).map((t) => (
          <div key={t.seite} className={`podt ${t.platz === 1 ? "vorn" : ""} ${eigenerPodName && t.name === eigenerPodName ? "eigen" : ""} ${t.pct != null || t.info != null ? "mitbalken" : ""} ${t.raus ? "raus" : ""}`} style={t.farbe ? ({ ["--pod-farbe" as string]: t.farbe } as CSSProperties) : undefined}>
            <i className="t">{t.platz ?? "–"}.</i>
            <b>{t.name}</b>
            {t.lebend && t.info != null ? <span className="leb" title="Lebende">{t.lebend.map((l, i) => <i key={i} className={l ? "an" : ""} />)}</span> : null}
            <span className="t">{t.raus ? "raus" : t.anzeige}</span>
            {t.pct != null ? (
              <>
                <small className="pz">{t.ziel ?? 0} im Ziel{t.liga != null ? <em>+{t.liga} Pkt</em> : null}</small>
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
      <div className="podleer">Vier-Ecken-Kampf · Punkte und Paarungen (Runde 1 bis 6): Tab halten</div>
    );
  } else if (stand.duelle && stand.duelle.length) {
    viz = (
      <div className={`pips ${stand.duelle.length >= 5 ? "eng" : ""}`}>
        {stand.duelle.map((d, i) => {
          const pa = spieler.find((x) => x.seite === 0 && x.brett === d.brett);
          const pb = spieler.find((x) => x.seite === 1 && x.brett === d.brett);
          const sieg = d.status === "fertig" && d.punkte != null ? (d.punkte > 0.5 ? "h" : d.punkte < 0.5 ? "g" : "") : "";
          const kl = d.status === "offen" ? "offen" : d.status === "live" || d.dran ? "live" : sieg;
          return (
            <div key={d.brett} className={`pip ${kl}`}>
              <small>{d.status === "live" ? (d.label ? `${d.label} · läuft` : "läuft") : d.status === "offen" ? (d.label ?? `Duell ${i + 1}`) : sieg === "h" ? `${heim?.shortCode ?? "Heim"} gewinnt` : sieg === "g" ? `${gast?.shortCode ?? "Gast"} gewinnt` : "remis"}</small>
              <Por src={pa?.portrait ?? null} name={pa?.n ?? d.a[0]} />
              <span className="n">{d.a.join(" & ").split(" ")[0]}</span>
              <span className="st t" title={d.einheit && d.stand ? `${d.einheit}-Punkte (die Bühne zeigt die gehobenen kg der Größe)` : undefined}>{d.status === "offen" ? "– : –" : d.stand ? `${d.stand[0]} : ${d.stand[1]}` : d.punkte != null ? (d.punkte > 0.5 ? "vorn" : d.punkte < 0.5 ? "hinten" : "gleich") : "–"}</span>
              <span className="n r">{d.b.join(" & ").split(" ")[0]}</span>
              <Por src={pb?.portrait ?? null} name={pb?.n ?? d.b[0]} />
            </div>
          );
        })}
      </div>
    );
  } else if (mass.art === "duell") {
    // Solo-Duelle ohne feste Bretter: Platz 1 gegen Platz 1 usw. nach der eigenen Leistung im Spiel (wie der Motor paart).
    const a = [...seite(0)].sort((x, y) => y.impact - x.impact);
    const b = [...seite(1)].sort((x, y) => y.impact - x.impact);
    viz = (
      <div className={`pips ${Math.min(a.length, b.length) >= 5 ? "eng" : ""}`}>
        {a.slice(0, Math.min(a.length, b.length)).map((x, i) => {
          const y = b[i]!;
          const kl = x.impact > y.impact ? "h" : y.impact > x.impact ? "g" : "";
          return (
            <div key={i} className={`pip ${stand.done ? kl : "live"}`}>
              <small>{stand.done ? (kl === "h" ? `${heim?.shortCode ?? ""} gewinnt` : kl === "g" ? `${gast?.shortCode ?? ""} gewinnt` : "remis") : `Platz ${i + 1}`}</small>
              <Por src={x.portrait} name={x.n} />
              <span className="n">{x.n.split(" ")[0]}</span>
              <span className="st t">{x.wertText} : {y.wertText}</span>
              <span className="n r">{y.n.split(" ")[0]}</span>
              <Por src={y.portrait} name={y.n} />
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
                <span>
                  {x.n.split(" ")[0]} <em>{Math.round((Math.max(0, x.impact) / (sum || 1)) * 100)} %</em>
                </span>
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
      <b>{stand.pod?.art === "mini-dm" ? "Vier-Ecken-Kampf" : stand.done ? "Ende" : stand.duellText ? stand.duellText : istDuellBild && stand.duelle ? (() => { const d = stand.duelle!; const j = d.findIndex((x) => x.dran); const i = j >= 0 ? j : d.findIndex((x) => x.status === "live"); return i >= 0 ? `Duell ${i + 1} von ${d.length}` : stand.laeuft ? "läuft" : "bereit"; })() : stand.uhr || (stand.laeuft ? "läuft" : "bereit")}</b>
      <small title={stand.done ? undefined : [stand.phase, stand.suffix].filter(Boolean).join(" · ")}>{stand.pod?.art === "mini-dm" ? "vier Runden · eine je Rolle" : replayUntertitel ? replayUntertitel : stand.done ? "Endstand" : stand.duellDurchgang ? [stand.duellDurchgang, fuehrtText ?? stand.phase].filter(Boolean).join(" · ") : fuehrtText ?? [stand.phase, istPod ? (stand.suffix ?? "").replace(/^4-Team-Rennen · /, "") : stand.suffix].filter(Boolean).join(" · ")}</small>
    </div>
  );


  const karte = (x: SpielerModell) => {
    const plusMinus = x.zustand === "fire" ? "fire" : x.zustand === "kalt" ? "kalt" : x.delta >= HUD_ZUSTAND_REGEL.stark ? "plus" : x.delta <= HUD_ZUSTAND_REGEL.schwach ? "minus" : "";
    const flach = seite(x.seite).length >= 5;
    const fokus = flach && fokusKey[x.seite] === x.key;
    const nebelText = x.nebel && !x.nebel.exakt;
    return (
      <a
        key={x.key}
        className={`sk glas ${plusMinus} ${x.wartet ? "wartet" : ""} ${x.dran ? "dran" : ""} ${flach && !fokus ? "flach" : ""} ${fokus ? "fokus" : ""}`}
        data-sp={x.key}
        data-pp={x.impact}
        data-pp-kurve={x.kurve}
        onClick={() => {
          setSortierung({ spalte: "imp", richtung: -1 });
          setBlatt("leistung");
        }}
        title={`${x.n} · Eignung ${x.nebel ? (x.nebel.exakt ? de1(x.nebel.mitte) : `${x.nebel.von}–${x.nebel.bis}`) : "?"} · erwarteter Impact ${nebelText && x.erwartungSpanne ? `${de1(x.erwartungSpanne[0])}–${de1(x.erwartungSpanne[1])}` : de1(x.erwartung)} · jetzt ${de1(x.impact)}${x.gebucht ? " (gebucht)" : ""}`}
      >
        {x.duellLabel ? <span className="du">{x.duellLabel}</span> : null}
        <span className="pw">
          <Por src={x.portrait} name={x.n} />
          <span className="rnr t">{x.rang}</span>
          {x.zustand === "fire" ? <svg><use href="#ohe-feuer" /></svg> : x.zustand === "kalt" ? <svg><use href="#ohe-kalt" /></svg> : null}
        </span>
        <span className="na">
          <b>{x.n}</b>
          <span>{x.zeile}</span>
          {/* EIGNUNG AUF DER KARTE (28.11., Chris: „hier im screen sieht man nicht die eignung“): Kachelwert der Disziplin, unter
              Scouting-Nebel nur die Stufe (unbekannt 10er, beobachtet 5er). */}
          <span className="zr">
            <span className={`zu ${x.zustand}`}>{HUD_ZUSTAND_TEXT[x.zustand]}</span>
            {x.nebel ? <span className="eg t">Eig {x.nebel.exakt ? Math.round(x.nebel.mitte) : `${x.nebel.von}–${x.nebel.bis}`}</span> : null}
          </span>
        </span>
        <span className="im">
          <small>{x.gebucht ? "PP" : "Impact"}</small>
          <b className="t">{de1(x.impact)}</b>
          <em className="t">{nebelText ? "≈" : ""}{vorzeichen1(x.delta)}</em>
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
          <Spark werte={x.verlauf} erwartung={x.erwartung} farbe={FARBE[x.zustand]} />
        </span>
      </a>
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
    // ZEITFAHREN (28.11.): wem die Kamera gerade folgt, bekommt die grosse Karte seiner Seite.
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
  const einb = einblender && !blatt ? spieler.find((x) => x.key === einblender.key) ?? null : null;

  const overlay = (
    <div className={`oly-hud-erlebnis ${klein ? "hudklein" : ""} ${istPod ? "pod" : ""} ${karten ? "" : "ohne-karten"}`} data-testid="arena-hud-erlebnis">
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

      <div className="hud sb glas" data-testid="arena-hud-stand">
        {istPod ? (
          <div className="sbz pod">
            <div className="tm h">
              <Wappen teamId={ownTeamId ?? heimTeamId} kurz={teamsById.get(ownTeamId ?? heimTeamId)?.shortCode ?? ""} />
              <div>
                <b>{teamsById.get(ownTeamId ?? heimTeamId)?.name}</b>
                <small>Vierergruppe</small>
              </div>
            </div>
            <div className="pt">{(() => { const eigen = teamsById.get(ownTeamId ?? heimTeamId)?.name; const t = stand.pod?.teams?.find((x) => x.name === eigen) ?? (eigen ? null : stand.pod?.teams?.find((x) => x.seite === 0)); return t?.platz ? `${t.platz}.` : ""; })()}</div>
            {mitte}
            <div className="pt g">{stand.done ? "Ende" : stand.laeuft ? "live" : ""}</div>
            <div className="tm g">
              <div>
                <b>Platz in der Gruppe</b>
                <small>2 · 1 · 0 · 0 Ligapunkte</small>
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
        <div className={`mass ${mass.art}`} title="Wertungsmaß dieser Disziplin (dieselbe Quelle wie Einsatzliste und Spielplan)" data-testid="arena-hud-mass">
          <span className="mk">
            <i>{mass.zeichen}</i>
            {mass.marke}
          </span>
          <span className="satz" title={mass.satz}>{mass.satz}</span>
          <span className="sp" />
          {zeitInfo ? (
            <span className="zinfo" title="Zeitsummen der Teams – nur Info, gewertet wird die Punktesumme">
              Zeiten <b className="t">{zeitInfo[0]}</b> : <b className="t">{zeitInfo[1]}</b>
            </span>
          ) : null}
          {e1 ? (
            <span className="e1" title="Ergebnisskala E1: 0 bis 10 je Seite, aus dem Stand jetzt">
              Stand als Ergebnis <b className="t">{e1[0]} : {e1[1]}</b>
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
        <div className="viz">{viz}</div>
      </div>

      {!istPod
        ? ([0, 1] as const).map((t) => (
            <div key={t} className={`hud kol ${t ? "r" : "l"} ${istDuellBild ? "dl" : ""}`}>
              <div className="sph">
                <b>{team(t)?.name}</b>
                <span className="x" />
                <span>{istDuellBild ? "Gegner gegenüber" : "nach Impact"}</span>
              </div>
              {kartenReihe(t).map(karte)}
            </div>
          ))
        : null}

      {einb && einblender ? (
        <div className={`hud einb auf ${einblender.zustand === "kalt" ? "kalt" : ""}`}>
          <Por src={einb.portrait} name={einb.n} />
          <b>{einblender.zustand === "fire" ? "On Fire!" : "Läuft nicht"}</b>
          <span>
            <b>
              {einb.n} · {team(einb.seite)?.shortCode}
            </b>
            Impact {de1(einblender.impact)} · {vorzeichen1(einblender.delta)} zur Erwartung
          </span>
        </div>
      ) : null}

      {istPod ? (
        <div className="hud rating pod glas" data-testid="arena-hud-rating-pod" aria-label="Vierergruppe live">
          <span className="rt" title="In der Vierergruppe zählt die Platzierung des Teams; Impact je Spieler gibt es hier nicht">
            <b>Vierergruppe</b>
            <small>{stand.done ? "Endstand" : "live"}</small>
          </span>
          {podZeile.length ? (
            podZeile.map((t) => (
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
                  {t.liga != null ? <em className="t">{t.liga} Ligapunkte</em> : t.info ? <em>{t.info}</em> : null}
                </span>
                <strong className="t">{t.anzeige}</strong>
              </a>
            ))
          ) : (
            <span className="rhinweis">Die Platzierung der vier Teams erscheint mit dem Start.</span>
          )}
        </div>
      ) : null}

      {!istPod && alle.length ? (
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
                    title={`${x.n}${x.klasse ? ` · ${x.klasse}` : ""} · ${x.gebucht ? "PP" : "Impact"} ${de1(x.impact)} · ${x.nebel && !x.nebel.exakt ? "≈" : ""}${vorzeichen1(x.delta)} zur Erwartung · Rang ${i + 1} im Team`}
                  >
                    <span className="pw">
                      <Por src={x.portrait} name={x.n} />
                      <i>{i + 1}</i>
                    </span>
                    <b className="nm">{x.n}</b>
                    <span className="zz">
                      <strong className="t">{de1(x.impact)}</strong>
                      <em className={`t ${abw}`}>{x.nebel && !x.nebel.exakt ? "≈" : ""}{vorzeichen1(x.delta)}</em>
                    </span>
                  </a>
                );
              })}
            </div>
          ))}
        </div>
      ) : null}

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
                ? "Tab gehalten · Loslassen blendet aus · Impact = laufende PP-Hochrechnung, am Ende die gebuchten PP"
                : blatt === "tabelle"
                ? "Rang 1 ist der beste · Pfeil = Veränderung gegen die Tabelle vor dem Spieltag"
                : blatt === "leistung"
                  ? "Klick auf eine Spalte sortiert · Erwartung aus der reinen Eignung"
                  : blatt === "spieltag"
                    ? "Andere Spiele: gebuchtes Ergebnis, sobald es feststeht"
                    : "Alles, was im Spiel passiert ist"}
            </small>
            <button type="button" onClick={() => setBlatt(null)} title="Schließen (Esc)">
              ×
            </button>
          </div>
          <div className="bb">
            {blatt === "spieltag" ? (
              <BlattSpieltag kontext={kontext} teamsById={teamsById} heimTeamId={heimTeamId} gastTeamId={gastTeamId} e1={e1} p={p} done={stand.done} discName={discName} massMarke={mass.marke} eigeneZeile={eigeneZeile} liveTabelle={liveTabelle} />
            ) : blatt === "tabelle" ? (
              <BlattTabelle liveTabelle={liveTabelle} ownTeamId={ownTeamId} ligaName={kontext?.ligaName ?? null} bereitsGewertet={!!kontext?.bereitsGewertet} />
            ) : blatt === "leistung" ? (
              <BlattLeistung spieler={spieler} alle={alle} teamName={(t) => team(t)?.name ?? ""} sortierung={sortierung} setSortierung={setSortierung} chassis={stand.chassis} istPod={istPod} podTeams={stand.pod?.teams ?? null} podPaarungen={stand.pod?.paarungen ?? null} fertig={stand.done && spieler.length > 0 && spieler.every((x) => x.gebucht)} />
            ) : (
              <BlattVerlauf wurzel={ziele.wurzel} />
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
      <i className="ohe-tr" />
      <span className="ohe-grp">Einblenden</span>
      {knopf("spieltag", "tag", "Spieltag", "1", blatt === "spieltag", "Alle Spiele dieses Spieltags (Taste 1)", () => setBlatt((b) => (b === "spieltag" ? null : "spieltag")))}
      {knopf("tabelle", "tab", "Tabelle", "2", blatt === "tabelle", "Live-Tabelle der Liga (Taste 2)", () => setBlatt((b) => (b === "tabelle" ? null : "tabelle")))}
      {knopf("leistung", "lei", "Leistung", "3", blatt === "leistung", "Leistung aller Spieler dieses Spiels (Taste 3)", () => setBlatt((b) => (b === "leistung" ? null : "leistung")))}
      <i className="ohe-tr" />
      {!istPod && spieler.length > 0
        ? knopf("spieler", "spl", "Spieler", "S", karten, karten ? "Spielerkarten ausblenden (Taste S)" : "Spielerkarten über dem Bild einblenden (Taste S)", kartenUmschalten)
        : null}
      {knopf("hud", "hud", "HUD", "H", klein, "HUD klein: nur Stand und Bedienleiste (Taste H)", () => setKlein((v) => !v))}
      {knopf("voll", "voll", istVollbild ? "Vollbild aus" : "Vollbild", "F", istVollbild, istVollbild ? "Vollbild verlassen (Taste F oder Esc)" : "Echtes Vollbild (Taste F)", vollbild)}
      {knopf("hilfe", "hlp", "Tasten", "?", hilfe, "Tastenhilfe (Taste ?)", () => setHilfe((v) => !v))}
    </>
  ) : null;

  return (
    <>
      {createPortal(overlay, ziele.overlay)}
      {ziele.leiste && bedien ? createPortal(bedien, ziele.leiste) : null}
    </>
  );
}

type LiveZeile = ArenaHudKontext["tabelle"][number] & { plus: number; jetzt: number; status: "dieses" | "fertig" | "laeuft" | null; platz: number };

function BlattSpieltag({
  kontext,
  teamsById,
  heimTeamId,
  gastTeamId,
  e1,
  p,
  done,
  discName,
  massMarke,
  eigeneZeile,
  liveTabelle,
}: {
  kontext: ArenaHudKontext | null;
  teamsById: Map<string, GameState["teams"][number]>;
  heimTeamId: string;
  gastTeamId: string;
  e1: [number, number] | null;
  p: number;
  done: boolean;
  discName: string;
  massMarke: string;
  eigeneZeile: LiveZeile | null;
  liveTabelle: LiveZeile[];
}) {
  if (!kontext) return <div className="leer">Für dieses Spiel liegt keine Spieltagsübersicht vor.</div>;
  const name = (id: string) => teamsById.get(id)?.name ?? id;
  const kurz = (id: string) => teamsById.get(id)?.shortCode ?? "";
  const gegnerZeile = liveTabelle.find((z) => z.teamId === (eigeneZeile?.teamId === heimTeamId ? gastTeamId : heimTeamId));
  return (
    <div className="zwei" style={{ gridTemplateColumns: "minmax(0,1.5fr) minmax(0,1fr)" }}>
      <div>
        <h4>
          {kontext.ligaName ?? "Liga"} · Spieltag {kontext.matchdayNummer ?? ""} <small>{discName} · {massMarke}</small>
        </h4>
        {kontext.paarungen.map((pa) => {
          const fertig = done || p >= andereSpieleFertigBei(pa.heimTeamId, pa.gastTeamId);
          const ergebnis = pa.eigenes ? (e1 ? (pa.heimTeamId === heimTeamId ? e1 : [e1[1], e1[0]]) : null) : fertig ? pa.ergebnis : null;
          return (
            <div key={`${pa.heimTeamId}-${pa.gastTeamId}`} className={`z ${pa.eigenes ? "ich" : ""}`} style={{ ["--sp" as string]: "auto minmax(0,1fr) 5.2em minmax(0,1fr) auto 5.5em" }}>
              <span><Wappen teamId={pa.heimTeamId} kurz={kurz(pa.heimTeamId)} /></span>
              <span><b>{name(pa.heimTeamId)}</b></span>
              <span className="c"><b className="t gross">{ergebnis ? `${ergebnis[0]} : ${ergebnis[1]}` : "– : –"}</b></span>
              <span className="r"><b>{name(pa.gastTeamId)}</b></span>
              <span><Wappen teamId={pa.gastTeamId} kurz={kurz(pa.gastTeamId)} /></span>
              <span className="r">{pa.eigenes ? <span className="live">dieses Spiel</span> : fertig ? <span className="null">beendet</span> : <span className="acht">läuft</span>}</span>
            </div>
          );
        })}
      </div>
      <div>
        <h4>
          Dein Spieltag <small>{kontext.disziplinAnzahl} Disziplinen</small>
        </h4>
        {kontext.davor ? (
          <div className="z" style={{ ["--sp" as string]: "minmax(0,1fr) auto", height: "2.9em" }}>
            <span>
              <b>{kontext.davor.name}</b>
              <br />
              <small className="leise">Disziplin 1 · beendet</small>
            </span>
            <span className="r"><b className="t gross">{kontext.davor.ergebnis ? (heimTeamId === kontext.paarungen.find((pa) => pa.eigenes)?.heimTeamId ? `${kontext.davor.ergebnis[0]} : ${kontext.davor.ergebnis[1]}` : `${kontext.davor.ergebnis[1]} : ${kontext.davor.ergebnis[0]}`) : "– : –"}</b></span>
          </div>
        ) : null}
        <div className="z ich" style={{ ["--sp" as string]: "minmax(0,1fr) auto", height: "2.9em" }}>
          <span>
            <b>{discName}</b>
            <br />
            <small className="leise">{massMarke} · {done ? "beendet" : "läuft"}</small>
          </span>
          <span className="r"><b className="t gross">{e1 ? `${e1[0]} : ${e1[1]}` : "– : –"}</b></span>
        </div>
        {kontext.danachName ? (
          <div className="z" style={{ ["--sp" as string]: "minmax(0,1fr) auto", height: "2.9em" }}>
            <span>
              <b>{kontext.danachName}</b>
              <br />
              <small className="leise">danach · Start nach dieser Disziplin</small>
            </span>
            <span className="r"><b className="t gross">– : –</b></span>
          </div>
        ) : null}
        {eigeneZeile ? (
          <>
            <h4 style={{ marginTop: "1em" }}>Was auf dem Spiel steht</h4>
            <div className="satz">
              Mit dem Stand jetzt: <b>{eigeneZeile.platz}. Platz</b> in der Live-Tabelle.
              {gegnerZeile ? ` ${name(gegnerZeile.teamId)} steht dann auf Platz ${gegnerZeile.platz}.` : ""}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function BlattTabelle({ liveTabelle, ownTeamId, ligaName, bereitsGewertet }: { liveTabelle: LiveZeile[]; ownTeamId: string | null; ligaName: string | null; bereitsGewertet: boolean }) {
  if (!liveTabelle.length) return <div className="leer">Keine Tabelle für diese Liga.</div>;
  const h = Math.ceil(liveTabelle.length / 2);
  const sp = "2em 2.6em minmax(0,1fr) 4.2em 3.4em 4.4em";
  const kopf = (
    <div className="z k" style={{ ["--sp" as string]: sp }}>
      <span className="r">Pl.</span>
      <span>live</span>
      <span>Team</span>
      <span className="r">vorher</span>
      <span className="r">jetzt</span>
      <span className="r">Punkte</span>
    </div>
  );
  const zeile = (x: LiveZeile) => {
    const dif = x.rang - x.platz;
    return (
      <div key={x.teamId} className={`z ${x.teamId === ownTeamId ? "ich" : ""}`} style={{ ["--sp" as string]: sp }}>
        <span className="r"><b className="t">{x.platz}.</b></span>
        <span className={`t ${dif > 0 ? "plus" : dif < 0 ? "minus" : "null"}`}>{dif > 0 ? `▲${dif}` : dif < 0 ? `▼${-dif}` : "–"}</span>
        <span><Wappen teamId={x.teamId} kurz={x.kurz} />{x.name}</span>
        <span className="r t">{x.punkte}</span>
        <span className={`r t ${x.plus === 2 ? "plus" : x.plus === 1 ? "acht" : "null"}`}>{x.status === "laeuft" ? "…" : `+${x.plus}`}</span>
        <span className="r"><b className="t gross">{x.jetzt}</b></span>
      </div>
    );
  };
  return (
    <>
      <h4>
        Live-Tabelle {ligaName ?? ""} <small>{bereitsGewertet ? "diese Disziplin ist schon gewertet" : "Stand, wenn alle beendeten Spiele so bleiben und dieses so endet wie jetzt"}</small>
      </h4>
      <div className="zwei">
        <div>
          {kopf}
          {liveTabelle.slice(0, h).map(zeile)}
        </div>
        <div>
          {kopf}
          {liveTabelle.slice(h).map(zeile)}
        </div>
      </div>
    </>
  );
}

function BlattLeistung({
  spieler,
  alle,
  teamName,
  sortierung,
  setSortierung,
  chassis,
  istPod,
  fertig,
  podTeams,
  podPaarungen,
}: {
  fertig: boolean;
  /** Vierergruppen (Pods): die Teams mit Platz und Anzeige aus dem Motor, statt Spielerzeilen. */
  podTeams: Array<{ seite: number; name: string; platz: number | null; anzeige: string }> | null;
  /** Mini-DM: die Paarungsliste (Runde 1 bis 6) des Motors. */
  podPaarungen?: Array<{ titel: string; text: string }> | null;
  spieler: SpielerModell[];
  alle: SpielerModell[];
  teamName: (t: 0 | 1) => string;
  sortierung: { spalte: string; richtung: 1 | -1 };
  setSortierung: (s: { spalte: string; richtung: 1 | -1 }) => void;
  chassis: string;
  istPod: boolean;
}) {
  if (istPod && (podTeams?.length || podPaarungen?.length)) {
    const reihe = [...(podTeams ?? [])].sort((a, b) => (a.platz ?? 9) - (b.platz ?? 9));
    return (
      <div className="zwei" data-testid="arena-hud-pod-blatt">
        <div>
          <h4>
            Vierergruppe <small>Platz in der Gruppe · die Leistung je Spieler steht auf der Bühne</small>
          </h4>
          {reihe.map((t) => (
            <div key={t.seite} className="z" style={{ ["--sp" as string]: "calc(2.2*var(--r)) minmax(0,1fr) auto" }}>
              <span className="r t"><b>{t.platz != null ? `${t.platz}.` : "–"}</b></span>
              <span><b>{t.name}</b></span>
              <span className="r t">{t.anzeige}</span>
            </div>
          ))}
        </div>
        {podPaarungen?.length ? (
          <div data-testid="arena-hud-paarungen">
            <h4>
              Paarungen <small>Runde 1 bis {podPaarungen.length} · Kämpfer je Team und Rolle</small>
            </h4>
            {podPaarungen.map((p, i) => (
              <div key={i} className="satz"><b>{p.titel}</b><br />{p.text}</div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }
  if (istPod || !spieler.length) return <div className="leer">In der Vierergruppe steht die Leistung je Team auf der Bühne; Spielerkarten gibt es dort nicht.</div>;
  const cols: Array<[string, string, string, boolean]> = [
    // Breiten in --r (nicht em): die Kopfzeile hat eine kleinere Schrift, mit em liefen Kopf und Zeilen auseinander und der Kopf
    // schnitt ab („IMPACT…“, Abgleich 29.11.).
    ["rang", "#", "calc(1.8*var(--r))", true],
    ["name", "Spieler", "minmax(0,1fr)", false],
    ["eig", "Eign.", "calc(3.6*var(--r))", true],
    ["erw", "Erwart.", "calc(4.6*var(--r))", true],
    ["imp", fertig ? "PP" : "Impact", "calc(4.4*var(--r))", true],
    ["dif", "± Erwartung", "calc(7.2*var(--r))", false],
    ["wert", chassis === "bahn" ? "Punkte" : "Wert", "calc(4.4*var(--r))", true],
  ];
  const sp = cols.map((c) => c[2]).join(" ");
  const wf = (x: SpielerModell, k: string): number | string =>
    k === "name" ? x.n : k === "eig" ? (x.nebel ? x.nebel.mitte : -1) : k === "erw" ? x.erwartung : k === "dif" ? x.delta : k === "rang" ? -alle.indexOf(x) : k === "wert" ? Number(x.wertText.replace(",", ".").replace(/:/g, "")) || 0 : x.impact;
  const sortiert = (l: SpielerModell[]) =>
    [...l].sort((a, b) => {
      const va = wf(a, sortierung.spalte);
      const vb = wf(b, sortierung.spalte);
      const c = typeof va === "string" ? va.localeCompare(String(vb), "de") : (va as number) - (vb as number);
      return c * sortierung.richtung || a.n.localeCompare(b.n, "de");
    });
  return (
    <div className="zwei">
      {([0, 1] as const).map((t) => {
        const l = spieler.filter((x) => x.seite === t);
        const sum = l.reduce((s, x) => s + x.impact, 0);
        const es = l.reduce((s, x) => s + x.erwartung, 0);
        return (
          <div key={t}>
            <h4 style={{ color: t ? "var(--gast)" : "var(--heim)" }}>
              {teamName(t)} <small>{fertig ? "PP gebucht" : "Impact"} {de1(sum)} · erwartet {de1(es)} · <span className={sum >= es ? "plus" : "minus"}>{vorzeichen1(sum - es)}</span></small>
            </h4>
            <div className="z k" style={{ ["--sp" as string]: sp }}>
              {cols.map(([k, kopf, , rechts]) => (
                <span
                  key={k}
                  className={`${rechts ? "r " : ""}${sortierung.spalte === k ? "so" : ""}`}
                  data-so={k}
                  onClick={() => setSortierung(sortierung.spalte === k ? { spalte: k, richtung: (sortierung.richtung * -1) as 1 | -1 } : { spalte: k, richtung: k === "name" ? 1 : -1 })}
                >
                  {kopf}
                  {sortierung.spalte === k ? (sortierung.richtung < 0 ? " ▼" : " ▲") : ""}
                </span>
              ))}
            </div>
            {sortiert(l).map((x) => {
              const b = Math.min(50, (Math.abs(x.delta) / 2.2) * 50);
              const grob = x.nebel && !x.nebel.exakt;
              return (
                <div key={x.key} className={`z ${x.zustand === "fire" || x.zustand === "kalt" ? x.zustand : ""}`} style={{ ["--sp" as string]: sp }}>
                  <span className="r t">{alle.indexOf(x) + 1}</span>
                  <span>
                    <Por src={x.portrait} name={x.n} />
                    <b>{x.n}</b>
                    {x.zustand === "fire" ? <span className="live feuer">On Fire</span> : x.zustand === "kalt" ? <span className="live kaltm">läuft nicht</span> : x.zustand !== "norm" ? <span className={`zu ${x.zustand}`}>{HUD_ZUSTAND_TEXT[x.zustand]}</span> : null}
                  </span>
                  <span className="r t">{x.nebel ? (grob ? `${x.nebel.von}–${x.nebel.bis}` : de1(x.nebel.mitte)) : "–"}</span>
                  <span className="r t">{grob && x.erwartungSpanne ? `${de1(x.erwartungSpanne[0])}–${de1(x.erwartungSpanne[1])}` : de1(x.erwartung)}</span>
                  <span className="r">
                    <b className="t gross">{de1(x.impact)}</b>
                  </span>
                  <span className="dvz">
                    <span className="dvb">
                      <i style={{ [x.delta >= 0 ? "left" : "right"]: "50%", width: `${b.toFixed(1)}%`, background: x.delta >= 0 ? "var(--gut)" : "var(--warn)" }} />
                    </span>
                    <b className={`t ${x.delta >= 0 ? "plus" : "minus"}`}>{grob ? "≈" : ""}{vorzeichen1(x.delta)}</b>
                  </span>
                  <span className="r t">{x.wertText}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function BlattVerlauf({ wurzel }: { wurzel: HTMLElement }) {
  const [zeilen, setZeilen] = useState<string[]>([]);
  useEffect(() => {
    const lies = () => {
      const quelle = wurzel.querySelector("#protokoll") ?? wurzel.querySelector("#feed") ?? wurzel.querySelector("#mdffaTicker");
      const z = quelle ? Array.from(quelle.children).map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim()).filter(Boolean) : [];
      setZeilen(z.slice(-200).reverse());
    };
    lies();
    const uhr = window.setInterval(lies, 1000);
    return () => window.clearInterval(uhr);
  }, [wurzel]);
  if (!zeilen.length) return <div className="leer">Noch nichts passiert.</div>;
  return (
    <div className="verlauf">
      {zeilen.map((z, i) => (
        <div key={i} className="vz">
          {z}
        </div>
      ))}
    </div>
  );
}
