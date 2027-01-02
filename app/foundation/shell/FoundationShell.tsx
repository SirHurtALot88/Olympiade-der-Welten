"use client";

import { useKiRundeKurz } from "@/components/foundation/KiMittelrundeHinweis";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import type { FoundationNavAttentionMap } from "@/lib/foundation/foundation-nav-attention";
import type { FoundationActivityItem } from "@/lib/foundation/foundation-activity-types";
import { FoundationBandSlotProvider, FoundationBandSlotTarget } from "@/app/foundation/shell/foundation-band-slot";
import { InfoSlotProvider, InfoSlotTarget } from "@/components/foundation/info-fenster/info-slot";
import FoundationMeldungen, { type FoundationMeldung } from "@/app/foundation/shell/FoundationMeldungen";
import FoundationSidebar from "@/app/foundation/shell/FoundationSidebar";
import KalenderKlapp from "@/app/foundation/shell/KalenderKlapp";
import type { FoundationViewId } from "@/lib/foundation/foundation-view-routing";
import FoundationTaktgeber, { type FoundationTaktgeberProps } from "@/app/foundation/shell/FoundationTaktgeber";
import { useTooltipImBild } from "@/lib/foundation/tooltip-im-bild";
import { useTastaturSteuerung } from "@/lib/foundation/use-tastatur-steuerung";
import "@/components/foundation/broadcast/broadcast.css";
import "@/components/foundation/broadcast/rahmen.css";
import "@/components/foundation/broadcast/hausschrift.css";
import "@/app/foundation/shell/menue-leiste.css";

type FoundationShellProps = {
  activeView: FoundationViewId;
  /**
   * Schlüssel des Inhalts, wenn er NICHT an der Ansicht hängt (Draft-Seite): sonst baut jeder Ansichtswechsel die Seite neu auf
   * und sie steht wieder auf „Draft wird geladen …“.
   */
  inhaltSchluessel?: string | null;
  onNavigate: (view: FoundationViewId) => void;
  onPrefetchView?: (view: FoundationViewId) => void;
  attentionByViewId?: FoundationNavAttentionMap;
  /** Zahl an einem Schienenpunkt (Postfach: ungelesene Meldungen); ohne Eintrag oder bei 0 bleibt es beim Ausrufezeichen. */
  zahlByViewId?: Partial<Record<string, number>>;
  seasonLabel?: string | null;
  matchdayDisplayLabel?: string | null;
  currentMatchday?: number | null;
  /** Spieltage der laufenden Saison laut Spielplan (Manager Mode 10, Battle Mode 20); ohne Angabe 20. */
  spieltageGesamt?: number | null;
  /** Ersetzt „Saison n · Spieltag x / y“ (z. B. Kalenderwoche auf der Seite „Die Besten“). */
  saisonKopf?: { klein: string; gross: string; striche: string[] } | null;
  /** Der Aufklapp-Kalender hinter „Woche x / y“ (nur Spiele mit Saisonkalender); sonst führt der Knopf zum Spielplan. */
  saisonKalender?: ((schliessen: () => void) => ReactNode) | null;
  headerActions?: ReactNode;
  /** Laufender Hintergrund-Hinweis (z. B. KI-Runde): steht im Fluss der ersten Kopfzeile, zwischen Reitern und rechter Gruppe. */
  bandHinweis?: ReactNode;
  breadcrumb?: ReactNode;
  /**
   * Name der aktiven Ansicht — wird als `<h1>` gerendert, nur fuer Screenreader sichtbar.
   *
   * BEFUND D1 aus `docs/AUDIT-INGAME-2026-08-19.md`: gemessen ueber 14 Ansichten hatten 13 gar
   * KEINE `<h1>`; die einzige im Spiel hiess „Football" — ein Disziplinname, keine
   * Seitenueberschrift. Ein Dokument ohne h1 hat keine Gliederung: Screenreader finden keinen
   * Einstieg, und „Zum Hauptinhalt springen" landet in einem Bereich ohne Titel.
   *
   * WARUM HIER UND NICHT IN 19 ANSICHTEN: der Name steht laengst fest
   * (`getFoundationBreadcrumb`, abgeleitet aus der Nav-Konfiguration). Ihn 19 Mal nachzutragen
   * hiesse, 19 Stellen zu schaffen, die auseinanderlaufen koennen — genau die Fehlerklasse, die
   * dieser Lauf den ganzen Tag repariert.
   *
   * WARUM UNSICHTBAR: die Ansichten tragen ihre Ueberschrift optisch bereits (Breadcrumb,
   * Panel-Titel). Eine zweite sichtbare Zeile waere Doppelung; hier fehlt nur die SEMANTIK.
   */
  viewTitle?: string | null;
  subNav?: ReactNode;
  /** Viele Reiter (Spielerprofil, Historie) passen nicht neben die Kennzahlen: sie stehen dann rechts in der zweiten Zeile. */
  subNavUnten?: boolean;
  children: ReactNode;
  isPending?: boolean;
  activities?: FoundationActivityItem[];
  // Compact "Aktives Team"-Umschalter, top-left in der Sidebar neben dem
  // Neuer-Look-Toggle statt im großen Context-Banner (siehe Owner-Feedback:
  // Banner + Titel fraßen die halbe Seite). Wiring bleibt bei der Router-Body,
  // hier nur Platzierung.
  teamPicker?: ReactNode;
  /**
   * Taktgeber im Regieband (18.11.): Status und „Weiter“ in EINEM Baustein. Ersetzt den früheren
   * Statuschip + Weiter-Knopf; die Aktivitätsliste steht im Ablauf-Aufklapper des Taktgebers.
   */
  takt?: Omit<FoundationTaktgeberProps, "activities">;
  /** Nur-Ansicht-Hinweis (Text = Erklärung) als kleine Marke im Band statt als eigenes Band. */
  nurAnsicht?: string | null;
  /** Suche öffnen (Lupe im Band). */
  onSearch?: () => void;
  /** Kasse des aktiven Teams, fertig formatiert („3,2 Mio“). Nur der Rückfall-Chip; mit `kopfKennzahlen` steht Cash dort. */
  kasseLabel?: string | null;
  /**
   * ALLGEMEINE Kennzahlen der ersten Zeile (Chris 21.12.): in jedem Reiter dieselben, außer in der Arena (dort fährt das ganze Band weg).
   * Seiteneigene Kennzahlen gehören in den Seiten-Slot (`FoundationBandSlot`), der darunter als zweite Zeile steht.
   */
  kopfKennzahlen?: ReactNode;
  /** Spielplan öffnen (Klick auf den Saison-Chip). */
  onOpenSeason?: () => void;
  /** Wappen des aktiven Teams (Schienenkopf). */
  teamCrest?: ReactNode;
  teamName?: string | null;
  /** Office öffnen (Menüpunkt „Vorstand“). */
  onOpenOffice?: () => void;
  /** Startseite öffnen (Menüpunkt „Start“), auch aus dem Office heraus. */
  onOpenStart?: () => void;
  /** Das Office ist offen: dann gilt „Vorstand“ als aktiver Menüpunkt, nicht „Start“. */
  officeAktiv?: boolean;
  /** Aktuelle Kurzinfos der Menüpunkte; wird erst beim Aufklappen gerechnet. */
  menueKurzinfo?: () => Partial<Record<string, string>>;
  /** Zahlentasten 1 bis 6 abschalten (der Draft belegt sie selbst). */
  menueTastenAus?: boolean;
  /** Meldungen für die Bauchbinde unten rechts; in der Arena zurückgehalten. */
  meldungen?: FoundationMeldung[];
  onOpenMeldungen?: () => void;
};

const SAISON_SPIELTAGE = 20;

function buildSeasonContextLabel(
  seasonLabel: string,
  matchdayDisplayLabel: string,
  currentMatchday?: number | null,
) {
  const seasonNumber = seasonLabel.match(/Season (\d+)/i)?.[1];
  const seasonPart = seasonNumber ? `S${seasonNumber}` : seasonLabel;
  const matchdayPart =
    typeof currentMatchday === "number" && Number.isFinite(currentMatchday)
      ? `MD ${currentMatchday}`
      : matchdayDisplayLabel.replace(/^Spieltag\s+/i, "MD ");
  return `${seasonPart} · ${matchdayPart}`;
}

export default function FoundationShell({
  activeView,
  inhaltSchluessel,
  onNavigate,
  onPrefetchView,
  attentionByViewId,
  zahlByViewId,
  seasonLabel,
  matchdayDisplayLabel,
  currentMatchday,
  spieltageGesamt,
  saisonKopf = null,
  saisonKalender = null,
  headerActions,
  breadcrumb,
  subNav,
  subNavUnten = false,
  children,
  isPending = false,
  activities = [],
  teamPicker,
  viewTitle,
  takt,
  nurAnsicht,
  onSearch,
  kasseLabel,
  kopfKennzahlen,
  bandHinweis,
  onOpenSeason,
  teamCrest,
  teamName,
  onOpenOffice,
  onOpenStart,
  officeAktiv = false,
  menueKurzinfo,
  menueTastenAus = false,
  meldungen = [],
  onOpenMeldungen,
}: FoundationShellProps) {
  // Text-Tooltips (`data-bc-tip`) bleiben immer im Bild (Chris, 21.12.).
  useTooltipImBild();
  const seasonContextLabel =
    seasonLabel && matchdayDisplayLabel
      ? buildSeasonContextLabel(seasonLabel, matchdayDisplayLabel, currentMatchday)
      : null;

  // Arena-Vollbild (18.11.): Band und Schiene fahren weg, übrig bleibt ein schmaler Griff. R/Griff holt den
  // Rahmen zurück, Esc verlässt die Arena (zurück zur Seite davor, sonst Start).
  const istArena = activeView === "matchdayArena" || activeView === "battleArena";
  const [arenaRahmen, setArenaRahmen] = useState(false);
  const vorherigeAnsicht = useRef<FoundationViewId | null>(null);
  const letzteAnsicht = useRef<FoundationViewId>(activeView);
  const [wischer, setWischer] = useState<string | null>(null);
  useEffect(() => {
    if (letzteAnsicht.current !== activeView) {
      if (activeView === "matchdayArena" || activeView === "battleArena") {
        vorherigeAnsicht.current = letzteAnsicht.current;
        setArenaRahmen(false);
        setWischer("Spieltag");
        const timer = setTimeout(() => setWischer(null), 700);
        letzteAnsicht.current = activeView;
        return () => clearTimeout(timer);
      }
      letzteAnsicht.current = activeView;
    }
    return undefined;
  }, [activeView]);
  // Vollbild nur, wenn die Bühne wirklich als Vollfläche liegt (`ArenaVollflaecheBuehne`, #1578:
  // `.oly-arena-buehne[data-voll="1"]`). „Vor dem Anpfiff“ und der Seitenmodus der Bühne behalten
  // Band und Schiene, sonst käme man nirgends mehr hin.
  const [buehneDa, setBuehneDa] = useState(false);
  useEffect(() => {
    if (!istArena) {
      setBuehneDa(false);
      return undefined;
    }
    const pruefe = () => setBuehneDa(Boolean(document.querySelector('.oly-arena-buehne[data-voll="1"]')));
    pruefe();
    const beobachter = new MutationObserver(pruefe);
    beobachter.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-voll"] });
    return () => beobachter.disconnect();
  }, [istArena]);
  const arenaVoll = istArena && !arenaRahmen && buehneDa;
  // BILDRATE (16.12.): rahmen.css fragte "Schiene eingeklappt UND Arena-Vollbild?" per :has() auf dem Layout; das zwingt den Browser bei jeder
  // Aenderung in der Arena zur Stil-Neuberechnung der ganzen Seite. Gleicher Zustand jetzt als Attribut am Wurzelelement (gleiche Wirkung).
  const arenaVollSchiene = arenaVoll;
  useLayoutEffect(() => {
    if (!arenaVollSchiene) return undefined;
    const wurzel = document.documentElement;
    wurzel.setAttribute("data-oly-shell-arena-rail", "1");
    return () => wurzel.removeAttribute("data-oly-shell-arena-rail");
  }, [arenaVollSchiene]);
  const verlasseArena = useCallback(() => {
    const ziel = vorherigeAnsicht.current && vorherigeAnsicht.current !== "matchdayArena" && vorherigeAnsicht.current !== "battleArena" ? vorherigeAnsicht.current : "homeV2";
    onNavigate(ziel);
  }, [onNavigate]);
  useEffect(() => {
    if (!istArena || (!arenaVoll && !arenaRahmen)) return undefined;
    const onKey = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // Die Arena-Engine hört am document (vor dem window) und meldet verbrauchte Tasten mit `arenaVerbraucht`:
      // R öffnet im Hockey-Shootout das Regel-Blatt, Escape schließt es oder eine Spielerkarte. Dann nicht zugleich den Rahmen umschalten bzw. die Arena verlassen.
      if ((event as KeyboardEvent & { arenaVerbraucht?: boolean }).arenaVerbraucht) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (event.key === "r" || event.key === "R") {
        setArenaRahmen((offen) => !offen);
      } else if (event.key === "Escape") {
        if (arenaRahmen) setArenaRahmen(false);
        else verlasseArena();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [istArena, arenaVoll, arenaRahmen, verlasseArena]);

  // Tastatursteuerung überall (Chris, 21.12.): Pfeile in Listen, Tab durch die Fenster der Seite.
  useTastaturSteuerung();

  // Die Höhe des Kopfs wird GEMESSEN (mit zweiter Zeile, Reitern, Schriftskala) und als `--fb-kopf-h` an die Seiten gegeben. Seiten mit fester
  // Höhe nehmen `var(--fb-seiten-h)` (rahmen.css) statt eigene Abzüge zu rechnen, sonst passt nach jeder Kopf-Änderung keine mehr.
  const rahmenRef = useRef<HTMLDivElement | null>(null);
  const kopfRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const rahmen = rahmenRef.current;
    const kopf = kopfRef.current;
    if (!rahmen || !kopf) return undefined;
    // Alles bis zur Unterkante des Kopfs zählt: auch Hinweisbalken, die über dem Rahmen stehen („Draft wartet“, Spieltag läuft).
    const messe = () => {
      const hoehe = kopf.offsetHeight;
      if (hoehe <= 0) return;
      const davor = Math.max(0, Math.round(rahmen.getBoundingClientRect().top + window.scrollY));
      rahmen.style.setProperty("--fb-kopf-h", `${davor + hoehe}px`);
    };
    messe();
    if (typeof ResizeObserver === "undefined") return undefined;
    const beobachter = new ResizeObserver(messe);
    beobachter.observe(kopf);
    if (rahmen.parentElement) beobachter.observe(rahmen.parentElement);
    return () => beobachter.disconnect();
  }, []);

  const kiRundeKurz = useKiRundeKurz();
  const spieltag = typeof currentMatchday === "number" && Number.isFinite(currentMatchday) ? currentMatchday : null;
  const saisonNr = seasonLabel?.match(/Season (\d+)/i)?.[1] ?? null;
  const spieltageDerSaison = spieltageGesamt && spieltageGesamt > 0 ? spieltageGesamt : SAISON_SPIELTAGE;

  // „Woche x / y“: mit Kalender öffnet der Knopf das Fenster, sonst führt er zum Spielplan.
  const saisonKnopf = (schalter: { umschalten: () => void; offen: boolean } | null) => (
              <button
                type="button"
                className="fb-chip fb-saison"
                data-testid="foundation-band-saison"
                title={schalter ? undefined : `${seasonContextLabel} — zum Spielplan`}
                aria-expanded={schalter ? schalter.offen : undefined}
                onClick={schalter ? schalter.umschalten : onOpenSeason}
              >
                <small className={kiRundeKurz ? "fb-saison-titel" : undefined}>
                  {saisonKopf ? saisonKopf.klein : <>Saison {saisonNr ?? ""}{spieltag != null ? " · Spieltag" : ""}</>}
                </small>
                {kiRundeKurz ? (
                  <small className="fb-ki-kurz" title="Nur der nächste Spieltag wartet." role="status">{kiRundeKurz}</small>
                ) : null}
                <span className="fb-saison-stand">
                  {saisonKopf ? <b>{saisonKopf.gross}</b> : spieltag != null ? <b>{spieltag} / {spieltageDerSaison}</b> : null}
                  <span className="fb-striche" aria-hidden="true">
                    {saisonKopf
                      ? saisonKopf.striche.map((klasse, index) => <i key={index} className={klasse} />)
                      : Array.from({ length: spieltageDerSaison }, (_, index) => (
                          <i key={index} className={spieltag != null && index + 1 < spieltag ? "is-gespielt" : spieltag === index + 1 ? "is-jetzt" : ""} />
                        ))}
                  </span>
                </span>
              </button>
  );

  return (
    <FoundationBandSlotProvider>
    <InfoSlotProvider>
    <div ref={rahmenRef} className={`foundation-shell-layout${isPending ? " is-nav-pending" : ""} is-bc-rail${arenaVoll ? " is-arena-voll" : ""}${istArena && arenaRahmen ? " is-arena-rahmen" : ""}`} data-testid="foundation-shell-layout">
      <FoundationSidebar
        activeView={activeView}
        onNavigate={onNavigate}
        onPrefetchView={onPrefetchView}
        attentionByViewId={attentionByViewId}
        zahlByViewId={zahlByViewId}
        teamPicker={teamPicker}
        teamCrest={teamCrest}
        teamName={teamName}
        onOpenOffice={onOpenOffice}
        onOpenStart={onOpenStart}
        officeAktiv={officeAktiv}
        kurzinfo={menueKurzinfo}
        tastenAus={menueTastenAus || istArena}
      />
      {istArena && arenaVoll ? (
        <button
          type="button"
          className="fb-griff"
          data-testid="foundation-arena-griff"
          onClick={() => setArenaRahmen(true)}
          title="Rahmen einblenden (R) · Arena verlassen (Esc)"
          aria-label="Rahmen einblenden"
        >
          <span aria-hidden="true" />
        </button>
      ) : null}
      {wischer ? (
        <div className="fb-wisch" aria-hidden="true">
          <strong>{wischer}</strong>
        </div>
      ) : null}
      <FoundationMeldungen meldungen={meldungen} zurueckhalten={istArena} onOpen={onOpenMeldungen} />
      <div className="foundation-shell-main" id="foundation-main-content" tabIndex={-1}>
        {/* Die Gliederungs-Spitze des Dokuments. Steht VOR allem anderen im Hauptbereich, damit
            „Zum Hauptinhalt springen" (Ziel `#foundation-main-content`) direkt auf sie faellt. */}
        {viewTitle ? <h1 className="sr-only">{viewTitle}</h1> : null}
        {/* Regieband (18.11., App-Rahmen modern): EIN Band statt Rahmenzeile + Seitenkopf + Reiterzeile.
            ZEILE 1 (Mockup office-neu-22-12, 22.12.; auf allen Seiten gleich): Ort (feste Spalte) · die vier Teamwerte schmal (Kaderstärke,
            Kaderwert, Gehälter, Cash) und Saison, linksbündig ab der Kante der zweiten Zeile (Chris 24.12.) · Reiter der Seite ·
            rechts Zusätze der Seite · Suche · Taktgeber.
            ZEILE 2: Seiten-Slot, den die Seite über `FoundationBandSlot` füllt (seiteneigene Kennzahlen, Reiter); leer = Zeile entfällt. */}
        <header ref={kopfRef} className="foundation-shell-header fb-band" data-testid="foundation-regieband">
          <div key={activeView} className="foundation-shell-breadcrumb-slot fb-ort">{breadcrumb}</div>
          {/* Teamwerte und Spieltag stehen links, an derselben Kante wie die Kacheln der zweiten Zeile (Chris 24.12.). */}
          <div className="fb-werte">
            {kopfKennzahlen && !istArena ? kopfKennzahlen : null}
            {seasonContextLabel ? (
              saisonKalender && !istArena ? (
                <KalenderKlapp knopf={(schalter) => saisonKnopf(schalter)} fenster={saisonKalender} />
              ) : (
                saisonKnopf(null)
              )
            ) : null}
            {kasseLabel && !kopfKennzahlen ? (
              <span className="fb-chip fb-kasse" data-testid="foundation-band-kasse" title="Kasse des aktiven Teams">
                <small>Kasse</small>
                <b>{kasseLabel}</b>
              </span>
            ) : null}
          </div>
          {subNav && subNavUnten ? <span className="fb-umbruch" aria-hidden="true" /> : null}
          {subNav ? <div className={`fb-reiter${subNavUnten ? " is-unten" : ""}`}>{subNav}</div> : null}
          {bandHinweis}
          <div className="foundation-shell-header-actions fb-rechts">
            {/* Wechselnde Zusätze stehen VOR den festen Teilen: Suche und Weiter-Knopf bleiben so auf jeder Seite an derselben Stelle. */}
            {nurAnsicht ? (
              <span className="fb-hinweis" data-testid="foundation-band-nur-ansicht" title={nurAnsicht} role="status">
                Nur Ansicht
              </span>
            ) : null}
            <InfoSlotTarget />
            {headerActions}
            {onSearch ? (
              <button
                className="fb-icon foundation-tab foundation-tab-search"
                type="button"
                title="Suche öffnen"
                aria-label="Suchen"
                onClick={onSearch}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="M16 16l4.5 4.5" />
                </svg>
              </button>
            ) : null}
            {takt ? <FoundationTaktgeber {...takt} activities={activities} /> : null}
          </div>
          <FoundationBandSlotTarget />
        </header>
        {/* key={activeView}: der Content-Wrapper wird bei jedem echten View-Wechsel neu gemountet, damit der
            gestaffelte Einstieg (`foundation-view-enter`, Kinder steigen nacheinander auf) erneut spielt.
            Reduced-Motion schaltet das per CSS ab. */}
        <div key={inhaltSchluessel ?? activeView} className="foundation-shell-content foundation-view-enter">
          {children}
        </div>
      </div>
    </div>
    </InfoSlotProvider>
    </FoundationBandSlotProvider>
  );
}
