"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import "./arena-hud-erlebnis.css";

/**
 * Gestaltung der Bühne und der Regieleiste. Mit Motor lädt der Host die Datei beim Einhängen der Hülle
 * (`sicherstelleStylesheet` in FoundationBattleArenaHost); ohne Motor muss die Bühne das selbst tun.
 */
const BUEHNE_STYLESHEET = "/mockups/battle-mode.css";

/**
 * ARENA-VOLLFLAECHE (Chris 18.11.: „Bau alle Screens so, dass sie möglichst viel vom Bildschirm
 * nutzen, und vor allem die Battle Arena … die braucht ja wirklich jeden cm Breite und Höhe" —
 * Hauptziel 4K-Monitor in 16:9, s. CLAUDE.md „Zielbildschirme").
 *
 * Hülle um den eingebetteten Motor (FoundationBattleArenaHost). Solange der Arena-Reiter (#p2) offen
 * ist, legt sie die Arena als feste Bühne über das ganze Fenster — links bis an die Navigation
 * (Seitenleiste oder Icon-Schiene, hier gemessen), oben bis an den Rand. App-Kopfzeilen, Breadcrumbs
 * und Statuskarten liegen darunter; eine 40-px-Leiste trägt Titel, Paarung, Zusatzknöpfe des Hosts und
 * den Schalter zurück in die Seite. Die Gestaltung steht in public/mockups/battle-mode.css
 * („ARENA-VOLLFLAECHE"), hier nur Messung und Zustand:
 *   --arena-links        linker Rand der Bühne (rechte Kante der Navigation)
 *   --arena-rechts-frei  Platz rechts oben für Anmelde-Badge und Fehler-Flagge des Hosts
 *   --arena-leiste-breite Breite der Leiste, damit die Reiterzeile des Motors nicht darunter läuft
 *   --arena-cv-breite    Breite der Leinwand: volle Bühnenbreite, außer die Höhe reicht nicht
 *   --arena-dock-max     Obergrenze für die Höhe des HUD-Docks unter dem Bild (was darüber wächst, scrollt
 *                        innen) — damit die Leinwand nicht mit dem Inhalt des Docks schrumpft (Chris
 *                        28.11.: „bildausschnitt wird immer kleiner“; Climbing: Dock 328 → 443 px im
 *                        Spiel, Leinwand 976 → 778 px)
 *
 * Reine Darstellung: Motor-Koordinaten, IDs und DOM-Reihenfolge des Motors bleiben unverändert; die
 * Leinwand zeichnet der Motor selbst scharf nach (leinwandScharf() in battle-mode.engine.js).
 */

/** Seitenverhältnis der Motor-Leinwand (#cv width="1240" height="470" in battle-mode.html). */
const LEINWAND_VERHAELTNIS = 1240 / 470;
/** Mindesthöhe für Ticker + Wertung unter dem Feld, bevor die Leinwand schmaler wird. */
const UNTEN_MIN_PX = 130;
/** Anteil der Rahmenhöhe, bis zu dem das HUD-Dock unter dem Bild wachsen darf (Obergrenze, nicht inhaltsabhängig). */
const DOCK_ANTEIL = 0.24;
const DOCK_MIN_PX = 150;
const DOCK_MAX_PX = 340;
/** Unter dieser Fenstergröße (Handy, sehr kleines Fenster) bleibt die Arena im Seitenfluss. */
const VOLLFLAECHE_MEDIA = "(min-width: 900px) and (min-height: 560px)";

/** Rechte Kante der App-Navigation, wenn sie links senkrecht steht; sonst 0. */
export function messeNavigationsKante(doc: Document = document): number | null {
  const leiste = doc.querySelector<HTMLElement>(".foundation-sidebar");
  if (!leiste) return 0;
  // Ausgefahrene Icon-Schiene (Hover) liegt nur kurz als Überlagerung darüber — nicht nachziehen.
  if (leiste.getAttribute("data-rail") === "open") return null;
  const r = leiste.getBoundingClientRect();
  if (r.width <= 0 || r.height < 200 || r.width > 640) return 0;
  return Math.max(0, Math.round(r.right));
}

/** Breite, die Anmelde-Badge und Fehler-Flagge oben rechts belegen (beide position:fixed). */
export function messeRechtsFrei(doc: Document = document, fensterBreite = window.innerWidth): number {
  let links = fensterBreite;
  for (const sel of [".oly-auth-status-badge", ".oly-bug-report-flag"]) {
    const el = doc.querySelector<HTMLElement>(sel);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.top < 40) links = Math.min(links, r.left);
  }
  return links < fensterBreite ? Math.ceil(fensterBreite - links + 8) : 0;
}

/**
 * Breite der Leinwand in der Bühne: volle Breite von .arenaHaupt, außer die Höhe reicht nicht —
 * dann so breit, dass Feld + übrige Zeilen + Mindesthöhe für Ticker/Wertung in den Rahmen passen.
 */
export function berechneLeinwandBreite(args: {
  hauptBreite: number;
  rahmenHoehe: number;
  andereZeilenHoehe: number;
  untenMin?: number;
}): number {
  const untenMin = args.untenMin ?? UNTEN_MIN_PX;
  const verfuegbar = args.rahmenHoehe - args.andereZeilenHoehe - untenMin;
  const ausHoehe = verfuegbar * LEINWAND_VERHAELTNIS;
  return Math.floor(Math.max(320, Math.min(args.hauptBreite, ausHoehe)));
}

/**
 * Obergrenze für die Höhe des HUD-Docks in der Vollfläche: ein Anteil der Rahmenhöhe, begrenzt. Sie hängt nur
 * vom Fenster ab, nie vom Inhalt des Docks — ein Dock, das im Spiel über sie hinaus wüchse (Climbing), scrollt
 * innen, und die Leinwand behält ihre Größe (berechneLeinwandBreite rechnet mit dem gemessenen Rest).
 */
export function berechneDockMax(rahmenHoehe: number): number {
  return Math.round(Math.min(DOCK_MAX_PX, Math.max(DOCK_MIN_PX, rahmenHoehe * DOCK_ANTEIL)));
}

/**
 * Motor anhalten bzw. wieder anwerfen (über seinen eigenen Knopf #play, keine neue Motor-Schnittstelle). Liefert `true`, wenn
 * geklickt wurde. Reine Bedienung: dieselbe Wirkung wie Leertaste bzw. Klick auf „Pause“/„Weiter“ in der Arena.
 */
function motorLaeuftSchalten(buehne: HTMLElement | null, soll: "anhalten" | "weiter"): boolean {
  type Stand = { laeuft?: boolean; done?: boolean; disc?: string };
  const motor = (window as unknown as { __arena?: { hudErlebnis?: () => Stand | null } }).__arena;
  const stand = motor?.hudErlebnis?.() ?? null;
  // Mini-DM hat eine eigene Buehne mit eigenem Startknopf (#mdffaStart); dort bleibt alles, wie es ist.
  if (!stand || stand.done || stand.disc === "mini-dm") return false;
  if (soll === "anhalten" ? !stand.laeuft : stand.laeuft) return false;
  const knopf = buehne?.querySelector<HTMLButtonElement>(".oly-battle-arena #play");
  if (!knopf || knopf.disabled) return false;
  knopf.click();
  return true;
}

export default function ArenaVollflaecheBuehne({
  titel,
  paarung,
  istSpieltag = false,
  spielKennung,
  zusatz,
  seiteHervorheben = false,
  seiteKnopf = true,
  ohneMotor = false,
  children,
}: {
  titel: ReactNode;
  paarung?: ReactNode;
  istSpieltag?: boolean;
  /**
   * Kennung des gezeigten Spiels (Spieltag + Disziplin). Wechselt sie, liegt die Arena wieder als Vollfläche
   * (Chris 07.12.: nach „Zur Seite (Wertung)“ und „Weiter zu Disziplin 2“ öffnete Basketball sonst im alten Seitenlayout).
   */
  spielKennung?: string | null;
  /** Zusatzknöpfe des Hosts in der Leiste (z. B. Quick-Sim der Spieltags-Ansicht, „Weiter: Disziplin 2“). */
  zusatz?: ReactNode | ((api: { zurSeite: () => void }) => ReactNode);
  /** `false`: der Knopf „Seite“ entfaellt (nach dem Spielende ersetzt ihn der Hauptknopf „Weiter“ des Hosts). */
  seiteKnopf?: boolean;
  /** Kein Motor in der Bühne (Disziplin ohne Motor-Spiel, 16.12.): der Arena-Reiter gilt als offen, nichts wird beobachtet oder angehalten. */
  ohneMotor?: boolean;
  /** Spiel zu Ende: der Weg zurück in die Seite (Wertung, nächste Disziplin) wird zum Hauptknopf. */
  seiteHervorheben?: boolean;
  children: ReactNode;
}) {
  const buehneRef = useRef<HTMLDivElement | null>(null);
  const leisteRef = useRef<HTMLDivElement | null>(null);
  // Bewusst NICHT gespeichert: die Arena oeffnet immer als Vollflaeche (Chris' Ziel); „Seite" gilt nur
  // fuer das gerade gezeigte Spiel — etwa um nach dem Spiel an Spieltagsauswahl und Wertung zu kommen.
  // Mit jedem neuen Spiel (`spielKennung`) liegt die Arena wieder als Vollflaeche.
  const [vorliebe, setVorliebe] = useState(true);
  const [vorliebeFuer, setVorliebeFuer] = useState<string | null | undefined>(spielKennung);
  if (vorliebeFuer !== spielKennung) {
    setVorliebeFuer(spielKennung);
    setVorliebe(true);
  }
  const [grossGenug, setGrossGenug] = useState(false);
  const [arenaReiter, setArenaReiter] = useState(ohneMotor);
  const voll = vorliebe && grossGenug && arenaReiter;
  // SEITENMODUS IM SPIELTAG (07.12.): das alte eingebettete Motor-Layout (Spielaufbau-Kasten, Ticker-/Wertungsspalte,
  // alte Steuerleiste) wird nicht mehr gezeigt. Die Arena klappt zu einer Zeile zusammen; der Motor bleibt eingehaengt
  // (Groessenmessung, gebuchtes Spiel), ist aber nicht sichtbar und wird angehalten, solange er lief.
  const seiteZu = istSpieltag && grossGenug && arenaReiter && !vorliebe;
  const angehaltenRef = useRef(false);

  // ERSATZWEG (22.12.): ohne Motor lädt niemand battle-mode.css, nach frischem Laden stand die Bühne nackt da
  // (Nummernliste, graue Knöpfe). Dieselbe absolute Adresse wie im Host, damit die Datei nur einmal eingehängt wird.
  useLayoutEffect(() => {
    if (!ohneMotor) return;
    const href = new URL(BUEHNE_STYLESHEET, window.location.origin).toString();
    if (document.querySelector(`link[rel="stylesheet"][href="${href}"]`)) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }, [ohneMotor]);

  useEffect(() => {
    const mq = window.matchMedia(VOLLFLAECHE_MEDIA);
    const pruefe = () => setGrossGenug(mq.matches);
    pruefe();
    mq.addEventListener("change", pruefe);
    return () => mq.removeEventListener("change", pruefe);
  }, []);

  // Welcher Motor-Reiter offen ist, entscheidet der Motor selbst (hidden an #p1/#p2/#p3) — beobachten
  // statt nachbauen. Auch der Neuaufbau des Motors (Team-Wechsel) kommt hier als childList an.
  useEffect(() => {
    const buehne = buehneRef.current;
    if (!buehne || ohneMotor) return;
    const lies = () => {
      const p2 = buehne.querySelector<HTMLElement>(".oly-battle-arena #p2");
      setArenaReiter(!!p2 && !p2.hidden);
    };
    lies();
    const beobachter = new MutationObserver(lies);
    beobachter.observe(buehne, { subtree: true, childList: true, attributes: true, attributeFilter: ["hidden"] });
    return () => beobachter.disconnect();
  }, [ohneMotor]);

  const messen = useCallback(() => {
    const buehne = buehneRef.current;
    if (!buehne) return;
    const wurzel = buehne.querySelector<HTMLElement>(".oly-battle-arena");
    if (!voll) {
      wurzel?.style.removeProperty("--arena-cv-breite");
      wurzel?.style.removeProperty("--arena-dock-max");
      return;
    }
    const kante = messeNavigationsKante();
    if (kante != null) buehne.style.setProperty("--arena-links", `${kante > 0 ? kante + 8 : 0}px`);
    const rechtsFrei = messeRechtsFrei();
    buehne.style.setProperty("--arena-rechts-frei", `${rechtsFrei}px`);
    const leiste = leisteRef.current;
    if (leiste) buehne.style.setProperty("--arena-leiste-breite", `${Math.ceil(leiste.offsetWidth + rechtsFrei + 12)}px`);
    const rahmen = wurzel?.querySelector<HTMLElement>("#p2 .frame");
    const haupt = rahmen?.querySelector<HTMLElement>(":scope > .arenaHaupt");
    const raum = haupt?.querySelector<HTMLElement>(":scope > .arenaraum");
    if (wurzel && rahmen && rahmen.clientHeight > 0) {
      const dock = `${berechneDockMax(rahmen.clientHeight)}px`;
      if (wurzel.style.getPropertyValue("--arena-dock-max") !== dock) wurzel.style.setProperty("--arena-dock-max", dock);
    }
    if (!wurzel || !rahmen || !haupt || !raum || raum.offsetHeight === 0) return;
    const unten = rahmen.querySelector<HTMLElement>(":scope > .untenraum");
    const breite = berechneLeinwandBreite({
      hauptBreite: haupt.clientWidth,
      rahmenHoehe: rahmen.clientHeight,
      andereZeilenHoehe: haupt.offsetHeight - raum.offsetHeight,
      untenMin: unten && unten.offsetParent !== null ? UNTEN_MIN_PX : 0,
    });
    const alt = wurzel.style.getPropertyValue("--arena-cv-breite");
    if (alt !== `${breite}px`) wurzel.style.setProperty("--arena-cv-breite", `${breite}px`);
  }, [voll]);

  // Nachmessen bei jeder Größenänderung von Fenster, Navigation, Rahmen und Kopf-/Fußzeilen der Arena
  // (Zeilen wie Zeitfahr-Fokus oder HUD-Dock erscheinen je Disziplin). In einem Bild gebündelt.
  useLayoutEffect(() => {
    let bild = 0;
    const planen = () => {
      if (bild) return;
      bild = window.requestAnimationFrame(() => {
        bild = 0;
        messen();
      });
    };
    messen();
    if (!voll) return;
    const buehne = buehneRef.current;
    const groesse = new ResizeObserver(planen);
    const beobachteZiele = () => {
      groesse.disconnect();
      const ziele = [
        buehne,
        document.querySelector(".foundation-sidebar"),
        buehne?.querySelector("#p2 .frame"),
        buehne?.querySelector("#p2 .arenaHaupt"),
        leisteRef.current,
      ];
      for (const ziel of ziele) if (ziel) groesse.observe(ziel);
    };
    beobachteZiele();
    const aufbau = new MutationObserver(() => {
      beobachteZiele();
      planen();
    });
    if (buehne) aufbau.observe(buehne, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    const leiste = document.querySelector(".foundation-sidebar");
    const schiene = new MutationObserver(planen);
    if (leiste) schiene.observe(leiste, { attributes: true, attributeFilter: ["data-rail"] });
    // Die Schiene faehrt im Arena-Vollbild per `transform` weg; das meldet kein ResizeObserver. Ohne Motor aendert sich
    // danach nichts mehr in der Buehne, der zuvor gemessene linke Rand blieb als Streifen stehen.
    leiste?.addEventListener("transitionend", planen);
    window.addEventListener("resize", planen);
    // Die Seite dahinter soll nicht unter der Bühne mitscrollen.
    const html = document.documentElement;
    const vorher = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      if (bild) window.cancelAnimationFrame(bild);
      groesse.disconnect();
      aufbau.disconnect();
      schiene.disconnect();
      leiste?.removeEventListener("transitionend", planen);
      window.removeEventListener("resize", planen);
      html.style.overflow = vorher;
    };
  }, [voll, messen]);

  const umschalten = (an: boolean) => {
    if (istSpieltag && !ohneMotor && !an) angehaltenRef.current = motorLaeuftSchalten(buehneRef.current, "anhalten");
    if (istSpieltag && !ohneMotor && an && angehaltenRef.current) {
      angehaltenRef.current = false;
      motorLaeuftSchalten(buehneRef.current, "weiter");
    }
    setVorliebe(an);
  };
  // Neues Spiel: ein fuer das alte Spiel gemerktes Anhalten gilt nicht mehr.
  useEffect(() => {
    angehaltenRef.current = false;
  }, [spielKennung]);

  // BILDRATE (16.12.): das CSS fragte "gibt es eine Buehne in Vollflaeche?" per body:has(...). :has() zwingt den Browser bei JEDER Aenderung
  // in der Buehne (die Anzeige baut sich ca. 10-mal je Sekunde neu) zur Stil-Neuberechnung der GANZEN Seite (~9.700 Elemente, 30-45 ms).
  // Der Zustand steht jetzt einmal als Attribut am Wurzelelement; die Regeln fragen das Attribut (gleiche Spezifitaet, gleiche Wirkung).
  useLayoutEffect(() => {
    if (!voll) return undefined;
    const wurzel = document.documentElement;
    wurzel.setAttribute("data-oly-arena-voll", "1");
    return () => wurzel.removeAttribute("data-oly-arena-voll");
  }, [voll]);

  return (
    <div
      ref={buehneRef}
      className="oly-arena-buehne"
      data-voll={voll ? "1" : "0"}
      data-arena-reiter={arenaReiter ? "1" : "0"}
      data-spieltag={istSpieltag ? "1" : "0"}
      data-seite-zu={seiteZu ? "1" : "0"}
      data-testid="oly-arena-buehne"
    >
      <div ref={leisteRef} className="oly-arena-buehne-leiste" role="toolbar" aria-label="Arena-Leiste" hidden={!voll}>
        <span className="oly-arena-buehne-titel">{titel}</span>
        {paarung ? <span className="oly-arena-buehne-paarung">{paarung}</span> : null}
        {/* STEUERLEISTE (07.12.): hier zieht das HUD die Bedienleiste des Motors ein (ArenaHudErlebnis, `bedienNachOben`):
            Anpfiff, Tempo, Ton, Finale in Echtzeit und die Reiter, rechts neben „Du steuerst“. Leer, solange das HUD nicht aktiv ist. */}
        {istSpieltag ? <span className="oly-arena-buehne-bedien" data-testid="arena-bedien-oben" /> : null}
        {istSpieltag ? <span className="oly-arena-buehne-luecke" /> : null}
        {typeof zusatz === "function" ? zusatz({ zurSeite: () => umschalten(false) }) : zusatz}
        {seiteKnopf ? (
          <button
            type="button"
            className={seiteHervorheben ? "ist-akzent" : undefined}
            data-testid="oly-arena-vollflaeche-aus"
            onClick={() => umschalten(false)}
            title="Arena zurück in die Seite legen (App-Kopf, Spieltagsauswahl und Hinweise wieder sichtbar)"
          >
            {seiteHervorheben ? "⤓ Zur Seite (Wertung)" : "⤓ Seite"}
          </button>
        ) : null}
      </div>
      {grossGenug && !vorliebe ? (
        <div className="oly-arena-buehne-zurueck" data-testid="oly-arena-buehne-zurueck">
          {seiteZu ? (
            <span className="oly-arena-buehne-zurueck-text">
              <b>Arena ausgeblendet</b>
              <span>Wertung und nächster Schritt stehen unten; ein laufendes Spiel ist angehalten.</span>
            </span>
          ) : null}
          <button
            type="button"
            data-testid="oly-arena-vollflaeche-an"
            onClick={() => umschalten(true)}
            title="Arena über das ganze Fenster legen"
          >
            {seiteZu ? "⤢ Zurück in die Arena" : "⤢ Vollfläche"}
          </button>
        </div>
      ) : null}
      <div className="oly-arena-buehne-koerper">{children}</div>
    </div>
  );
}
