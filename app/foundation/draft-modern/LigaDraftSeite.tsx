"use client";

/**
 * DRAFT-SEITE (18.11.) — der Saisonstart-Draft im Einzelschritt, gebaut nach dem freigegebenen Mockup
 * `public/mockups/draft-modern-18-11.html` (Erklärung `docs/design/draft-modern-18-11.md`, Entscheidungen von Chris
 * am Ende des Dokuments). Schnittstelle: `docs/design/draft-neubau-kern-18-11.md`, Abschnitt 5.
 *
 * GEZEIGT = GEBUCHT: Picks, Top 3, Preise, Grenzen und Reihenfolge kommen aus `/api/draft`. Die Seite rechnet nichts
 * davon nach. Das Brett kommt aus dem Markt-Feed (`/api/transfermarkt/free-agents`) und läuft durch `baueSpielerSicht`:
 * unter dem Scouting-Nebel sieht man nur Stufen, und sortiert wird nur über diese Stufen.
 *
 * Sie erscheint in der Foundation-Shell an der Stelle des Schildes „Liga wird erstellt …“, sobald ein Draft-Zustand
 * existiert (Standard seit der Abnahme 19.11.; `OLY_LIGA_DRAFT_MODUS=block` ist der Rueckweg auf den alten Hintergrund-Draft).
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { draftPotenzial, POTENZIAL_SPALTE } from "./draft-potenzial";
import { useDraftScoutNoten } from "@/app/foundation/draft-modern/draft-scout-noten";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { START_ZIEL_BEREICH_NAME, startZielFuer } from "@/lib/board/start-ziele-stand";
import { sterneZielKachel } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { ligaStufenSchwellenFuerMarkt, stufenFarbe, stufenSchwellenAusPool } from "@/lib/foundation/stufen-farbe";
import { POTENZIAL_SCHWELLEN } from "@/lib/scouting/potenzial-farbe";
import { OVR_SPALTE, ovrAusEignungen, ovrAusSicht } from "./draft-ovr";
import { baueKartenfarbenLage } from "./DraftMeinKopf";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { sichereDraftMarke } from "./draft-tor";
import { gesamtRangAusStaerken, setzeDraftKopfRang } from "@/lib/foundation/draft-kopf-rang";
import { setFoundationView } from "@/lib/foundation/foundation-navigation";

import { type SeitenKachel } from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import { getTeamLogoModel, getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import { figurPoseUrl, getFigurSpriteForPlayer } from "@/lib/data/figurenSprites";
import { getTransfermarktPortraitModel } from "@/lib/market/transfermarkt-lab";
import { baueSpielerSicht } from "@/lib/market/transfermarkt-sicht";
import { bereichFarbTip, bereichLigaSchwellen } from "@/lib/foundation/bereich-relativ";
import { draftGehaltFuer } from "@/lib/draft/draft-gehalt";
import { draftGehaltSpanneAktivFuer } from "@/lib/resolve/draft-gehalt-spanne";
import { draftLaufzeitAktivFuer } from "@/lib/resolve/draft-laufzeit";
import { draftVerhandlungAktivFuer } from "@/lib/resolve/draft-verhandlung";
import { DraftVerhandlungsTisch } from "./DraftVerhandlung";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { bereiteTeamVor } from "@/lib/market/transfermarkt-kaderstaerke";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import type { FoundationMarketV2ShellHostProps } from "@/app/foundation/transfermarkt-v2/FoundationMarketV2ShellHost";
import { useMarktFeed } from "@/app/foundation/transfermarkt-modern/tm-daten";
import { DraftLiga } from "./DraftLiga";
import { baueDraftKaderSicht } from "./draft-liga";
import { officialDisciplineWeightOrder } from "@/lib/player-generator/official-discipline-weights";
import { DraftProfil } from "./DraftProfil";
import { useDraftLaufzeit } from "./DraftVertrag";
import { useHistorienUnterzustand } from "@/lib/foundation/history-unterzustand";
import { leseFavoritenIds } from "@/lib/merkliste/spieler-favoriten";
import { AmZug, DanachAmZug, DraftBrett, Kopfleiste, LiveTicker, MeinDraft, type DraftBrettReiter } from "./DraftLive";
import { VEREINSLOS_HINWEIS } from "./draft-format";
import { BcReiter, BcReiterKachel, BcReiterZeile } from "@/components/foundation/broadcast";
import { filterSchluessel, useGemerkterFilter } from "@/app/foundation/shared/filter-gedaechtnis";
import { DraftSpielerBlatt } from "./DraftSpielerBlatt";
import { buildSeasonDisciplinePlayerCountMap } from "@/lib/season/season-discipline-schedule";
import { GEHALT_SCHRITT, useDraftAngebot } from "./useDraftAngebot";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { AbbruchDialog, AuslassenDialog, FertigDialog, NachzugPanel, PickTafel, PreisDialog } from "./DraftAnsichten";
import { AbschlussFenster, WunschBericht, WunschLaeuftFenster } from "./DraftWunschBericht";
import { ErgebnisSeite } from "./DraftErgebnis";
import { baueDraftErgebnis } from "./draft-ergebnis";
import { useLigaDraft } from "./draft-daten";
import { naechsterEigenerZug, weitereKlubsHinweis } from "./draft-eigener-zug";
import DraftGeldZeile from "./DraftGeldZeile";
import { kiFortschrittText } from "./ki-fortschritt";
import type { DraftKontext, DraftZeile } from "./draft-kontext";
import { useKaderBekannte } from "@/app/foundation/shared/KaderBekannte";
import { betragC, draftGeldKachel, draftSperre, draftKopfHinkt, draftKopfSchluessel, gespielteRunden, naechsterPickText } from "./draft-format";
import { nameKlickAuswahlUndProfil } from "@/app/foundation/shared/klickregel";
import { pausiereStandAbgleich } from "@/lib/foundation/stand-abgleich";
import { erzeugeTaktSchutz, istGehalteneLeertaste, knopfDarfPicken, taktSchutzSchluessel } from "./draft-takt-schutz";
import { mwSpanneText, mwVerschleiert } from "@/app/foundation/transfermarkt-modern/tm-format";
import "@/app/foundation/transfermarkt-modern/transfermarkt-modern.css";
import "./draft-modern.css";
import "./draft-ergebnis.css";
import { laufzeitAuswahlText, saisonsText } from "@/lib/contracts/vertragsende";
import { pronomen } from "@/lib/text/pronomen";

/** So oft holt die Seite den Spielstand nach, wenn die Kopfzeile nicht zum Brett passt (je Draft-Stand). */
const KOPF_VERSUCHE = 5;
/** So lange nach dem fertigen Angebot bleibt der Server noch frei (schnelles „bieten“), dann lädt die Kopfzeile nach. */
const NACH_ANGEBOT_MS = 800;
/** Kommt am eigenen Zug gar kein Angebot (nichts gewählt, nichts leistbar), lädt sie spätestens dann. */
const OHNE_ANGEBOT_MS = 6000;

function leseBericht(schluessel: string): string | null {
  try {
    return window.localStorage.getItem(schluessel);
  } catch {
    return null; // Speicher gesperrt: die Liste kommt dann nach einem Neuladen noch einmal
  }
}

function schreibeBericht(schluessel: string, marke: string): void {
  try {
    window.localStorage.setItem(schluessel, marke);
  } catch {
    /* s. leseBericht */
  }
}

export type DraftTaktZustand = { label: string; title: string; statusClass: string; onClick: () => void };

type Ansicht = "live" | "tafel" | "liga" | "ende";

export default function LigaDraftSeite({
  hostProps,
  istGastgeber = false,
  setupFehlgeschlagen = false,
  onTakt,
  onWeiter,
  onWeiterZumMarkt,
  weiterLabel,
  onZumOffice,
  onZurUebersicht = onWeiter,
  startSperre,
}: {
  hostProps: FoundationMarketV2ShellHostProps;
  /** Solo oder Raum-Gastgeber: nur dann gibt es „Draft abbrechen“ (die Route prüft es ebenfalls). */
  istGastgeber?: boolean;
  /** Die Shell steht auf `leagueSetupStatus: "failed"` — der Draft wird über `ki_hintergrund` fortgesetzt. */
  setupFehlgeschlagen?: boolean;
  onTakt: (t: DraftTaktZustand | null) => void;
  /** 23.12.: vor dem ersten Pick fehlt noch eine Unterschrift. Mit `weiter` bei einem eigenen Team, ohne bei einem Mitspieler. */
  startSperre?: { text: string; weiter: { label: string; onClick: () => void } | null } | null;
  onWeiter: () => void;
  /** „Zur Übersicht“ nach dem Draft: führt wirklich auf die Übersicht, nicht auf den zuletzt offenen Reiter (Chris 24.12.). Fehlt = `onWeiter`. */
  onZurUebersicht?: () => void;
  /** 24.12.: „Zum Transfermarkt“ nach dem Draft laedt und schliesst wie `onWeiter`, fuehrt aber nirgends sonst hin. */
  onWeiterZumMarkt?: () => void;
  /** 24.12.: was nach „Weiter“ kommt, wenn es nicht die Uebersicht ist. */
  weiterLabel?: string;
  /** „Zurück ins Office“ — der Draft pausiert (Takt läuft hier), der Zustand liegt im Spielstand. */
  onZumOffice?: () => void;
}) {
  const { gameState, activeSaveId, activeManagerTeamId, roomContext } = hostProps;
  const teamId = activeManagerTeamId ?? null;
  const nebelAus = isScoutingNebelAus(gameState);
  // VERTRAGSLÄNGE (23.12., Stempel `draftLaufzeit`): beim Pick wählbar, vorbelegt ist die Wunschlänge des Spielers.
  const laufzeitWahl = draftLaufzeitAktivFuer(gameState);
  // VERHANDLUNG BEIM PICK (24.12., Stempel `draftVerhandlung`): jeder Pick-Knopf öffnet den Verhandlungstisch.
  const verhandlung = draftVerhandlungAktivFuer(gameState);
  const [tischSpieler, setTischSpieler] = useState<string | null>(null);
  const meineVertragsEnden = [1, 2, 3, 4, 5].map((l) => gameState.rosters.filter((r) => r.teamId === teamId && r.contractLength === l).length);
  const draftVertrag = laufzeitWahl ? "1 bis 5 Saisons, Wunschlänge vorgewählt" : laufzeitAuswahlText(gameState, 1);
  const draft = useLigaDraft({ saveId: activeSaveId, teamId, roomContext, draftVertrag });
  const { ansicht, aktionen } = draft;

  // Höhe wie die Markt-Seite: Fensterhöhe minus Abstand von oben, damit nichts scrollt.
  const wurzelRef = useRef<HTMLDivElement | null>(null);
  const [hoehe, setHoehe] = useState<number | null>(null);
  useLayoutEffect(() => {
    function messen() {
      const el = wurzelRef.current;
      if (!el) return;
      const oben = el.getBoundingClientRect().top + window.scrollY;
      // Alles unter der Seite (Innenabstand des Panels, Fußabstand der Shell) zählt mit, sonst scrollt die Seite um diese Summe.
      let darunter = 0;
      for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
        const cs = window.getComputedStyle(p);
        darunter += (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.marginBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
      }
      setHoehe(Math.max(420, Math.floor(window.innerHeight - oben - Math.max(8, darunter))));
    }
    messen();
    window.addEventListener("resize", messen);
    const t = window.setTimeout(messen, 600);
    // Beim ersten Laden kommt der Innenabstand der Shell manchmal erst nach der Messung an; dann nachmessen, sonst scrollt die Seite.
    const beobachter = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => messen()) : null;
    beobachter?.observe(document.body);
    return () => {
      window.removeEventListener("resize", messen);
      window.clearTimeout(t);
      beobachter?.disconnect();
    };
  }, []);

  const [ans, setAns] = useState<Ansicht>("live");
  const [disziplin, setDisziplin] = useGemerkterFilter(filterSchluessel("draft-brett", activeSaveId, "disziplin", ansicht?.mein?.teamId ?? null), "hockey");
  const [wahl, setzeWahl] = useState<string | null>(null);
  // Vorbelegt ist nur der Vorschlag des GM; erst ein eigener Klick oder Tastendruck macht daraus „ausgewählt“.
  const [wahlIstVorschlag, setWahlIstVorschlag] = useState(false);
  // Rechts startet immer „Mein Kader“ (Chris, 01.01.); erst wer selbst einen Spieler wählt, sieht „Spieler“ mit dem Angebot.
  const [blattReiter, setBlattReiter] = useState<"spieler" | "kader" | "zug">("kader");
  const setWahl = useCallback((id: string | null) => {
    setzeWahl(id);
    setWahlIstVorschlag(false);
    setBlattReiter("spieler");
  }, [setBlattReiter]);
  const [schau, setSchau] = useState<string | null>(null);
  const [abbruchOffen, setAbbruchOffen] = useState(false);
  const [auslassenOffen, setAuslassenOffen] = useState(false);
  const [fertigOffen, setFertigOffen] = useState(false);
  const [schliesstAb, setSchliesstAb] = useState(false);
  // Schlussliste des Drafts am Stück: je Durchlauf einmal, „Verstanden“ merkt sich der Browser je Spielstand und Team.
  const [berichtZu, setBerichtZu] = useState<string | null>(null);
  const [marktOeffnet, setMarktOeffnet] = useState(false);
  const [profilId, setProfilId] = useState<string | null>(null);
  // 21.11.: Zurück/Vor (Maustasten 4/5) führen aus dem Profilblatt und zwischen den Reitern, nicht aus der ganzen Draft-Seite.
  // Vor jedem eigenen History-Push muss der aktuelle Eintrag die Marke „Draft offen“ tragen, sonst erbt der neue Eintrag sie nicht
  // und Zurück aus dem Profil führte aus dem Draft heraus (Chris 07.12.). Layout-Effekt: läuft vor den Push-Effekten der Haken.
  useLayoutEffect(() => {
    sichereDraftMarke(activeSaveId);
  }, [activeSaveId, profilId, ans]);
  useHistorienUnterzustand("draftProfil", profilId, setProfilId, { leer: null });
  useHistorienUnterzustand("draftReiter", ans, setAns, { leer: "live" as Ansicht, jedeAenderungPusht: true });

  // Liegengebliebener Hintergrundlauf (Reload, Server-Neustart, abgebrochener Lauf → Liga „failed“): niemand treibt die
  // KI-Züge. Die Shell bietet dafür kein „Erneut versuchen“ (409 `liga_draft_laeuft`), die Seite setzt den Draft selbst
  // über `ki_hintergrund` fort — einmal je Draft-Stand, leise.
  const fortsetzGesehen = useRef<number | null>(null);
  useEffect(() => {
    if (!ansicht || ansicht.status !== "laeuft" || ansicht.wartetAufStart || !ansicht.amZug?.automatisch || draft.hintergrund || draft.busy) return;
    // Läuft der Takt selbst (ki_schritt) oder „Immer vorspulen“, ist nichts zu tun; nach der Pause-Taste startet auch nichts.
    if (!setupFehlgeschlagen && (draft.tempo > 0 || draft.pausiert)) return;
    if (fortsetzGesehen.current === ansicht.stand) return;
    fortsetzGesehen.current = ansicht.stand;
    void aktionen.kiHintergrund(true);
  }, [ansicht, draft.hintergrund, draft.busy, draft.tempo, draft.pausiert, setupFehlgeschlagen, aktionen]);

  // MEHRERE EIGENE KLUBS (30.12.): ist ein anderer eigener Klub dran, wechselt die Seite dorthin (einmal je Zug), sonst stünde
  // hier nur „Warten auf …“ ohne Weg zum Pick.
  const gewechseltFuer = useRef<string | null>(null);
  const { setActiveManagerTeam, setFoundationActionFeedback } = hostProps;
  useEffect(() => {
    if (!ansicht || ansicht.mein?.teamId !== teamId || draft.hintergrund || draft.busy || tischSpieler) return;
    const ziel = naechsterEigenerZug(ansicht, teamId);
    if (!ziel || gewechseltFuer.current === ziel.schluessel) return;
    gewechseltFuer.current = ziel.schluessel;
    setActiveManagerTeam(ziel.teamId, "manual_select");
    setFoundationActionFeedback({ tone: "success", title: `${ziel.name} ist dran`, detail: "Du bist jetzt bei diesem Klub." });
  }, [ansicht, teamId, draft.hintergrund, draft.busy, tischSpieler, setActiveManagerTeam, setFoundationActionFeedback]);

  // VORRANG FÜR DEN EIGENEN ZUG (31.12., Chris: drei eigene Klubs, 11–16 s bis „Du bist dran“): der Server rechnet eins nach dem anderen.
  // Kopfzeile (ganzer Spielstand) und Scout-Noten warten deshalb, solange die KI pickt, die Seite gleich den Klub wechselt oder am
  // eigenen Zug das Angebot noch gerechnet wird. Danach, während du überlegst, laden sie wie bisher. Rückweg `OLY_DRAFT_SCHNELLER_PICK=aus`.
  const kiDran = draft.schnellerPick && draft.tempo > 0 && Boolean(ansicht?.amZug?.automatisch);
  const klubWechselt = draft.schnellerPick && Boolean(ansicht) && (ansicht!.mein?.teamId !== teamId || naechsterEigenerZug(ansicht!, teamId) != null);
  const eigenerZug = draft.schnellerPick && verhandlung && ansicht?.mein?.amZug && ansicht.mein.darfPicken ? `${teamId}:${ansicht.stand}` : null;
  const [angebotStandFuer, setAngebotStandFuer] = useState<string | null>(null);
  const nebensacheWartet = kiDran || klubWechselt || (eigenerZug != null && angebotStandFuer !== eigenerZug);

  // Waehrend der Draft laeuft, fuehrt diese Seite den Kopf selbst (unten); der allgemeine Abgleich wuerde bei jedem eigenen Zug 15 MB nachladen.
  // Ist der Draft fertig oder die Seite verlassen, greift er wieder (lib/foundation/stand-abgleich.ts).
  const draftLaeuft = ansicht?.status === "laeuft";
  useEffect(() => (draftLaeuft ? pausiereStandAbgleich() : undefined), [draftLaeuft]);

  // ABNAHME 19.11., Fehler F4 (docs/design/abnahme-saison-19-11.md): der Kopf der Shell (Kasse, Saisonfortschritt) liest den
  // geladenen Spielstand, und den lud waehrend des Drafts niemand nach — nach dem Draft stand oben noch die Kasse nach dem ersten
  // Pick (256,9 C), unten „Kasse zum Saisonstart 23,7 C“. Jetzt laedt die Seite den Spielstand nach, sobald sich der EIGENE Kader
  // aendert (eigener Pick, Auto-Pick des GM) oder der Draft endet. Fremde Picks bewegen die eigene Kasse nicht.
  const kopfSchluessel = ansicht ? draftKopfSchluessel(ansicht) : null;
  const kopfGesehen = useRef<string | null>(null);
  const ladeSpielstand = useRef(hostProps.loadSave);
  useEffect(() => {
    ladeSpielstand.current = hostProps.loadSave;
  });
  const kopfLadung = useRef<Promise<unknown>>(Promise.resolve());
  const ladeKopf = useCallback(() => {
    const ladung = Promise.resolve(ladeSpielstand.current(activeSaveId)).catch(() => null);
    kopfLadung.current = ladung;
    return ladung;
  }, [activeSaveId]);
  useEffect(() => {
    if (!kopfSchluessel) return;
    if (kopfGesehen.current === null) {
      kopfGesehen.current = kopfSchluessel;
      return;
    }
    if (kopfGesehen.current === kopfSchluessel || nebensacheWartet) return;
    kopfGesehen.current = kopfSchluessel;
    void ladeKopf();
  }, [kopfSchluessel, nebensacheWartet, ladeKopf]);

  // 23.12.: ein einziger Nachlade-Anstoss reicht nicht — kommt die Seite erst nach dem Pick zum ersten Mal an die Ansicht oder geht die
  // Ladung verloren (eine neuere Anfrage gewinnt), bleiben Kaderwert, Gehälter und Cash oben stehen. Darum vergleicht die Seite den
  // Spielstand mit dem Brett und lädt nach, bis beide passen (höchstens KOPF_VERSUCHE mal je Draft-Stand).
  const kopfHinkt = useMemo(() => draftKopfHinkt(ansicht?.mein, gameState), [ansicht?.mein, gameState]);
  const kopfHinktJetzt = useRef(kopfHinkt);
  useEffect(() => {
    kopfHinktJetzt.current = kopfHinkt;
  }, [kopfHinkt]);
  const kopfVersuche = useRef<{ schluessel: string; zahl: number }>({ schluessel: "", zahl: 0 });
  const [kopfRunde, setKopfRunde] = useState(0);
  useEffect(() => {
    if (!kopfHinkt || !kopfSchluessel || nebensacheWartet) return undefined;
    if (kopfVersuche.current.schluessel !== kopfSchluessel) kopfVersuche.current = { schluessel: kopfSchluessel, zahl: 0 };
    if (kopfVersuche.current.zahl >= KOPF_VERSUCHE) return undefined;
    let weg = false;
    let timer = window.setTimeout(async () => {
      await kopfLadung.current; // eine laufende Ladung nicht überholen, sonst wird ihr Ergebnis verworfen
      if (weg) return;
      timer = window.setTimeout(() => {
        if (!kopfHinktJetzt.current) return;
        kopfVersuche.current.zahl += 1;
        void ladeKopf().then(() => {
          if (!weg) setKopfRunde((n) => n + 1);
        });
      }, 500);
    }, 1000);
    return () => {
      weg = true;
      window.clearTimeout(timer);
    };
  }, [kopfHinkt, kopfSchluessel, kopfRunde, nebensacheWartet, ladeKopf]);

  // Nach der Startwahl läuft der Scout-Lauf vor dem Draft: das Brett neu holen, sonst zeigt es den Wissensstand von davor.
  const [nachScoutLauf, setNachScoutLauf] = useState(0);
  const wartete = useRef(false);
  const wartet = ansicht?.wartetAufStart;
  useEffect(() => {
    if (wartet === undefined) return;
    if (wartete.current && !wartet) setNachScoutLauf((n) => n + 1);
    wartete.current = wartet;
  }, [wartet]);

  const feed = useMarktFeed({
    saveId: activeSaveId,
    seasonId: gameState.season.id,
    teamId: teamId ?? "",
    source: hostProps.readMetaSource,
    bereit: Boolean(teamId),
    suche: "",
    neuLaden: nachScoutLauf,
    roomContext,
  });

  const scoutNoten = useDraftScoutNoten({
    aktiv: scoutKraftAktivFuer(gameState),
    saveId: activeSaveId,
    teamId,
    roomContext,
    warte: nebensacheWartet,
    stand: `${nachScoutLauf}:${gameState.seasonState.scoutWissen?.gelaufen ?? ""}:${(ansicht?.verlauf ?? []).filter((e) => e.art === "pick" && e.teamId === teamId).length}`,
  });

  const gepickt = useMemo(() => new Set((ansicht?.verlauf ?? []).filter((e) => e.art === "pick" && e.playerId).map((e) => e.playerId as string)), [ansicht?.verlauf]);
  const stufenSchwellen = useMemo(() => {
    const basis = ligaStufenSchwellenFuerMarkt(gameState.players, gameState.disciplines.map((d) => d.id));
    // OVR-Spalte des Bretts (Chris 19.12.): Ø der Eignungen, dieselbe Liga-Regel 10/20/40/20/10 über den ganzen Spielerpool.
    const ovr = stufenSchwellenAusPool(gameState.players.map((p) => ovrAusEignungen(p.disciplineRatings)));
    const mitOvr = ovr ? { ...basis, [OVR_SPALTE]: ovr } : basis;
    // Bereichswerte: Farbe im Vergleich mit der eigenen Liga (Chris, 25.12.).
    return { ...mitOvr, ...bereichLigaSchwellen(gameState, teamId) };
  }, [gameState, teamId]);
  const bereichTip = useMemo(() => (bereichLigaSchwellen(gameState, teamId).pow ? bereichFarbTip() : undefined), [gameState, teamId]);
  const spielerById = useMemo(() => new Map(gameState.players.map((p) => [p.id, p])), [gameState.players]);
  // Gezeigt = gebucht: der Markt-Feed liefert das Gehalt ohne Gehaltskurve, ein Draft-Pick bucht es mit Kurve (`draftGehaltFuer`).
  const alleZeilen = useMemo<DraftZeile[]>(
    () =>
      feed.items.map((roh) => {
        const spieler = spielerById.get(roh.playerId);
        const salary = spieler ? draftGehaltFuer(gameState, spieler, ansicht?.gehaltNorm) : null;
        // Im Startdraft schickt der Markt-Feed nur eine Spanne (`gehaltSpanne`): die bleibt stehen, die echte Zahl dient nur den Sperren.
        const mitGehalt = salary != null && !roh.gehaltSpanne ? { ...roh, salary } : roh;
        // Erfragter Preis (Preisauskunft vor dem Pick) zeigt sich diesem Team genau, alles andere bleibt Spanne.
        const erfragt = ansicht?.mein?.preisAuskunft?.[roh.playerId];
        const item = erfragt != null ? { ...mitGehalt, marketValue: erfragt, marktwertSpanne: { von: erfragt, bis: erfragt, exakt: true as const } } : mitGehalt;
        return { item, sicht: baueSpielerSicht(item, { nebelAus }), gehaltEcht: salary ?? roh.salary ?? 0, potenzial: draftPotenzial(gameState, item) };
      }),
    [feed.items, nebelAus, spielerById, gameState, ansicht?.gehaltNorm, ansicht?.mein?.preisAuskunft],
  );
  const zeilen = useMemo(() => alleZeilen.filter((z) => !gepickt.has(z.item.playerId)), [alleZeilen, gepickt]);
  const zeilenById = useMemo(() => new Map(alleZeilen.map((z) => [z.item.playerId, z])), [alleZeilen]);
  // Potenzial-Farbe: dieselben Grenzen wie in der Scout-Mappe (`potenzial-farbe.ts`).
  const schwellenMitPotenzial = useMemo(() => ({ ...stufenSchwellen, [POTENZIAL_SPALTE]: POTENZIAL_SCHWELLEN }), [stufenSchwellen]);
  // Verdeckte Ablöse: vor dem verbindlichen Pick nennt der Verkäufer den genauen Preis, erst die Bestätigung bucht.
  const [preisFrage, setPreisFrage] = useState<{ playerId: string; name: string; preis: number; kasseDanach: number; laufzeit: number | null } | null>(null);
  const pickMitPreisfrage = async (playerId: string, name: string, laufzeit?: number | null) => {
    if (verhandlung) {
      setProfilId(null);
      setTischSpieler(playerId);
      return false;
    }
    const roh = feed.items.find((i) => i.playerId === playerId);
    if (!roh || !mwVerschleiert(roh.marktwertSpanne)) return aktionen.pick(playerId, name, laufzeit);
    setProfilId(null);
    const auskunft = await aktionen.preisFragen(playerId);
    if (auskunft) setPreisFrage({ playerId, name, ...auskunft, laufzeit: laufzeit ?? null });
    return false;
  };
  const aktionenMitFrage = { ...aktionen, pick: pickMitPreisfrage };
  const teamsById = useMemo(() => new Map(gameState.teams.map((t) => [t.teamId, t])), [gameState.teams]);

  // Bug J (19.11.): `transferWishlistEntriesForMarketV2` wird nur in der Transfermarkt-Ansicht gebaut — hier war die Liste leer, der
  // Stern blieb leer, der zweite Klick entfernte wieder. Direkt aus dem Spielstand ableiten (eigenes Team).
  const wunsch = useMemo(
    () => (teamId ? leseFavoritenIds(gameState, { teamId }) : new Set<string>()),
    [gameState, teamId],
  );

  // Die Liste wählt selbst vor (Merkliste, GM-Vorschlag, nächster nach einem fremden Zug): es steht immer jemand rechts.
  const vorauswahl = useCallback((id: string) => {
    setzeWahl(id);
    setWahlIstVorschlag(true);
  }, []);

  // VORRECHNEN (24.12.): während du überlegst, rechnet der Server die KI-Züge nach deinem Pick schon einmal, für den ausgewählten Spieler.
  // Kurz warten, damit beim Durchklicken nicht jeder Spieler angefangen wird; die Merkliste steht dabei, weil sie den Spielstand ändert.
  // Nicht solange das Profil offen ist (24.12.: „Spielerprofil lädt sehr langsam“): Vorrechnen und Angebots-Vorschau belegen denselben Server.
  const vorrechnenFuer = !profilId && ansicht?.mein?.darfPicken && ansicht.mein.amZug && !ansicht.mein.wunschliste?.lauf?.an && wahl && !gepickt.has(wahl) ? wahl : null;
  const vorrechnen = aktionen.vorrechnen;
  useEffect(() => {
    if (!vorrechnenFuer) return undefined;
    const warte = window.setTimeout(() => vorrechnen(vorrechnenFuer), 900);
    return () => window.clearTimeout(warte);
  }, [vorrechnenFuer, ansicht?.stand, wunsch, vorrechnen]);
  // Das Profil-Paket (Seite und Rechnung) im Leerlauf vorladen, damit schon das erste Öffnen ohne Nachladen kommt.
  useEffect(() => {
    const warte = window.setTimeout(() => {
      void import("@/app/foundation/spielerprofil/SpielerprofilSeite").catch(() => undefined);
      void import("@/lib/foundation/build-hydrated-player-drawer-data").catch(() => undefined);
    }, 1500);
    return () => window.clearTimeout(warte);
  }, []);
  // Draft verlassen: aufhören.
  const vorrechnenRef = useRef(vorrechnen);
  useEffect(() => {
    vorrechnenRef.current = vorrechnen;
  });
  useEffect(() => () => vorrechnenRef.current(null), []);

  const fertigGesehen = useRef(false);
  useEffect(() => {
    if (ansicht?.status === "fertig" && !fertigGesehen.current) {
      fertigGesehen.current = true;
      setAns("ende");
    }
  }, [ansicht?.status]);

  const kaderSicht = useMemo(
    () => (ansicht && ansicht.mein ? baueDraftKaderSicht({ gameState, ansicht, teamId: ansicht.mein.teamId, disziplinIds: [...officialDisciplineWeightOrder] }) : null),
    [gameState, ansicht],
  );
  const raenge = kaderSicht?.zeilen ?? null;
  // Kopfzeile „Kaderstärke“ liest während des Drafts denselben Rang wie die Tafel (`draft-kopf-rang.ts`).
  const kopfTeamId = ansicht?.mein?.teamId ?? null;
  const kopfRang = kaderSicht && kopfTeamId && ansicht?.status !== "fertig" && (ansicht?.mein?.kader ?? 0) > 0 ? gesamtRangAusStaerken(kaderSicht.staerken, kopfTeamId) : null;
  useEffect(() => {
    setzeDraftKopfRang(kopfTeamId && kopfRang != null ? { teamId: kopfTeamId, rang: kopfRang } : null);
    return () => setzeDraftKopfRang(null);
  }, [kopfTeamId, kopfRang]);
  // „Mein Kader“ und „Wirkung auf deinen Kader“ (UX 19.11.): dieselbe Rechnung wie Transfermarkt (`transfermarkt-kaderstaerke.ts`), hier
  // mit den Live-Picks des Drafts.
  const vorbereitung = useMemo(
    () =>
      kaderSicht && ansicht?.mein
        ? bereiteTeamVor({ spieler: kaderSicht.spieler, staerken: kaderSicht.staerken, teamId: ansicht.mein.teamId, disziplinIds: [...officialDisciplineWeightOrder] })
        : null,
    [kaderSicht, ansicht?.mein],
  );
  // Länge und Gehalt je eigenem Spieler, sobald sie gebucht sind (24.12.: „welche Konditionen habe ich eigentlich?“).
  const vertragText = useCallback(
    (playerId: string) => {
      const eintrag = gameState.rosters.find((r) => r.playerId === playerId && r.teamId === teamId);
      return eintrag?.contractLength != null && eintrag.salary != null ? `${saisonsText(eintrag.contractLength)} · ${betragC(eintrag.salary)}` : null;
    },
    [gameState.rosters, teamId],
  );
  const meinKader = useMemo(
    () =>
      kaderSicht && ansicht?.mein
        ? kaderSicht.spieler
            .filter((s) => s.teamId === ansicht.mein!.teamId)
            .map((s) => ({ playerId: s.playerId, name: spielerById.get(s.playerId)?.name ?? s.playerId, className: spielerById.get(s.playerId)?.className ?? "", ratings: s.ratings, vertragText: vertragText(s.playerId) }))
        : [],
    [kaderSicht, ansicht?.mein, spielerById, vertragText],
  );

  // Bekannte im Kader (23.12.): einmal je Kaderstand gerechnet, die Zeilen schlagen nur nach.
  const disziplinInfo = useMemo(() => {
    const plaetze = buildSeasonDisciplinePlayerCountMap(gameState);
    return Object.fromEntries(gameState.disciplines.map((d) => [d.id, { kategorie: d.category, plaetze: plaetze.get(d.id) ?? d.playerCount ?? 0 }]));
  }, [gameState]);
  const meinKaderIds = useMemo(() => meinKader.map((s) => s.playerId), [meinKader]);
  const bekanntKandidaten = useMemo(() => alleZeilen.map((z) => ({ id: z.item.playerId, offen: z.sicht.stufe >= 5 })), [alleZeilen]);
  const bekannte = useKaderBekannte(gameState, meinKaderIds, bekanntKandidaten, (id) => spielerById.get(id)?.name ?? id);

  // Kartenfarben-Lage (Chris 19.12.): Liga-Ø je Farbe und freie Spieler der Spitzenstufe (blau, beste 10 % nach OVR) (Nebel-treu: Untergrenze der sichtbaren Stufe).
  const kartenfarbenLage = useMemo(() => {
    if (!kaderSicht || !ansicht?.mein) return null;
    const ovrSchwellen = stufenSchwellen[OVR_SPALTE];
    return baueKartenfarbenLage({
      kader: kaderSicht.spieler.map((s) => ({ teamId: s.teamId, className: spielerById.get(s.playerId)?.className })),
      teamIds: gameState.teams.map((t) => t.teamId),
      freieObereStufe: zeilen
        .filter((z) => {
          return stufenFarbe(ovrAusSicht(z.sicht).von, ovrSchwellen) === "blau";
        })
        .map((z) => z.item.className),
    });
  }, [kaderSicht, ansicht?.mein, stufenSchwellen, spielerById, gameState.teams, zeilen]);

  // „Draft beendet“ (21.11.): die Daten der Ergebnis-Ansicht nur bauen, wenn sie gebraucht wird (Vorstandsrechnung ist nicht billig).
  const ergebnis = useMemo(
    () => (ansicht && ansicht.status === "fertig" && ansicht.mein ? baueDraftErgebnis({ gameState, ansicht, disziplinIds: [...officialDisciplineWeightOrder] }) : null),
    [gameState, ansicht],
  );

  const kontext: DraftKontext | null = ansicht
    ? {
        saveId: activeSaveId,
        draftVertrag,
        laufzeitWahl,
        verhandlung,
        meineVertragsEnden,
        saisonNummer: getCurrentSeasonNumber(gameState) ?? 1,
        ansicht,
        hintergrund: draft.hintergrund,
        zeilen,
        zeilenById,
        feedBusy: feed.busy,
        feedFehler: feed.fehler,
        feedNachladen: feed.nachladen,
        scoutNoten,
        alterVon: (id) => alterVonSpieler(gameState, id),
        nebelAus,
        stufenSchwellen: schwellenMitPotenzial,
        bereichTip,
        disziplin,
        setDisziplin,
        wappen: (id) => {
          const t = teamsById.get(id);
          return t ? getTeamLogoModel(t).src : null;
        },
        portrait: (id) => {
          const z = zeilenById.get(id);
          if (z) return getTransfermarktPortraitModel(z.item).src;
          const p = spielerById.get(id);
          return p ? getPlayerPortraitBrowserUrl(p.id, p.portraitUrl, p.portraitPath) : null;
        },
        figur: (id) => {
          const s = getFigurSpriteForPlayer(id);
          return s ? figurPoseUrl(s, "south") : null;
        },
        teamName: (id) => ansicht.teams.find((t) => t.teamId === id)?.name ?? teamsById.get(id)?.name ?? id,
        teamKuerzel: (id) => ansicht.teams.find((t) => t.teamId === id)?.kuerzel ?? teamsById.get(id)?.shortCode ?? id,
        raenge,
        meinKader,
        disziplinInfo,
        bekannte,
        kartenfarbenLage,
        vorbereitung,
        profil: (id) => setProfilId(id),
        // Regler „Transfer ↔ Gehalt“: derselbe Schreibweg wie die Finanzseite; danach Sicht (Töpfe, Freigabe) und Spielstand neu laden.
        umschichten: hostProps.onVorstandAktion
          ? async (betrag) => {
              const r = await hostProps.onVorstandAktion!({ aktion: "umschichten", betrag });
              if (r.ok) await draft.lade();
              return { ok: r.ok, meldung: r.meldung };
            }
          : undefined,
        spielerName: (id) => zeilenById.get(id)?.item.name ?? ansicht.spieler[id]?.name ?? spielerById.get(id)?.name ?? "—",
        wunsch,
        // Schmal über `/api/draft` statt über den Auto-Save des ganzen Client-Stands: der Server überholt diesen Stand mit jedem
        // Pick, der Ganzstand-Save lief daher in „Save-Konflikt erkannt“ (19.11.). Danach den Serverstand übernehmen.
        toggleWunsch: (item) => {
          const an = !wunsch.has(item.playerId);
          void aktionen
            .wunsch(item.playerId, an, {
              playerName: item.name,
              className: item.className,
              race: item.race,
              marketValue: item.marketValue ?? null,
              salary: item.gehaltSpanne ? null : item.salary ?? null,
              bracket: item.bracket ?? null,
              pow: item.pow ?? null,
              spe: item.spe ?? null,
              men: item.men ?? null,
              soc: item.soc ?? null,
            })
            .then((ok) => (ok ? hostProps.loadSave(activeSaveId) : undefined));
        },
        streicheWunsch: (id) => {
          void aktionen.wunsch(id, false, {}).then((ok) => (ok ? hostProps.loadSave(activeSaveId) : undefined));
        },
        wahl,
        wahlIstVorschlag,
        setWahl,
        // Die Zeile wählt nur aus; das Profil öffnet der Name (`nameKlick`).
        klick: (id) => setWahl(id),
        verhandeln: (id) => {
          setWahl(id);
          setTischSpieler(id);
        },
        nameKlick: (id) => nameKlickAuswahlUndProfil(id, !gepickt.has(id), setWahl, setProfilId),
        schau,
        setSchau,
      }
    : null;

  // ANGEBOT NEBEN DER LISTE (24.12.): dieselbe Verhandlung wie am Tisch. Gerechnet wird nur, wenn du am Zug bist.
  const meinStand = ansicht?.mein ?? null;
  const wahlZeile = wahl && !gepickt.has(wahl) ? zeilenById.get(wahl) : undefined;
  const wahlAbgesagt = Boolean(wahl && meinStand?.abgesagt.includes(wahl));
  const wahlSperre = wahlZeile && meinStand ? draftSperre(meinStand, wahlZeile.item.marketValue ?? 0, wahlZeile.gehaltEcht, verhandlung) : null;
  const geld = useMemo(() => (verhandlung && teamId ? baueGeldFreigabe(gameState, teamId) : null), [verhandlung, gameState, teamId]);
  const angebot = useDraftAngebot({
    aktiv: Boolean(verhandlung && ansicht?.status !== "fertig" && meinStand?.darfPicken && wahlZeile && !wahlAbgesagt && !wahlSperre && !tischSpieler && !profilId),
    playerId: wahl,
    saveId: activeSaveId,
    seasonId: gameState.season.id,
    teamId,
    teamName: (teamId ? teamsById.get(teamId)?.name : null) ?? "",
    name: wahlZeile?.item.name ?? "",
    geschlecht: wahlZeile?.item.gender,
    source: hostProps.readMetaSource,
    roomContext,
    draftStand: ansicht?.stand,
    geld,
    onGepickt: (vertrag) => {
      const name = wahlZeile?.item.name ?? "Spieler";
      draft.meldung("g", `${name} unterschreibt`, [vertrag.laenge != null ? saisonsText(vertrag.laenge) : null, vertrag.gehalt != null ? `${betragC(vertrag.gehalt)} je Saison` : null].filter(Boolean).join(" · ") || "Vertrag wie angeboten.");
      // Bis der neue Stand da ist, bleibt das Angebot „beschäftigt“: kein zweiter Klick auf den alten.
      return draft.lade();
    },
    onGedaechtnis: () => void draft.lade(),
  });
  // Das Angebot steht (oder kommt nicht, z. B. nichts leistbar): jetzt darf der Rest nachladen.
  const angebotSteht = Boolean(angebot.stand && !angebot.laedt);
  useEffect(() => {
    if (!eigenerZug) return undefined;
    const warte = window.setTimeout(() => setAngebotStandFuer(eigenerZug), angebotSteht ? NACH_ANGEBOT_MS : OHNE_ANGEBOT_MS);
    return () => window.clearTimeout(warte);
  }, [eigenerZug, angebotSteht]);
  // Vertragslänge ohne Verhandlung: eine Rechnung für das Blatt rechts und „Mein Kader“.
  const wahlVertrag = useDraftLaufzeit({
    aktiv: Boolean(!verhandlung && laufzeitWahl && meinStand && meinStand.art === "mensch" && meinStand.status !== "fertig" && wahlZeile),
    playerId: wahl,
    schluessel: meinStand?.darfPicken ? `zug-${ansicht?.stand}` : `warte-${meinStand?.kader ?? 0}`,
    laden: aktionen.laufzeitFragen,
  });
  // Jeder neue eigene Zug beginnt wieder bei „Mein Kader“ (auch nach „Auslassen“ und beim Wechsel auf den nächsten eigenen Klub).
  const zugMarke = meinStand?.darfPicken ? `${meinStand.teamId}:${meinStand.kader}` : null;
  const [gesehenerZug, setGesehenerZug] = useState<string | null>(null);
  if (zugMarke !== gesehenerZug) {
    setGesehenerZug(zugMarke);
    if (zugMarke) setBlattReiter("kader");
  }
  const [vergleichId, setVergleichId] = useState<string | null>(null);
  const listenRef = useRef<string[]>([]);
  const naechstenAnsehen = () => {
    const ids = listenRef.current;
    if (!ids.length) return;
    const ab = wahl ? ids.indexOf(wahl) : -1;
    const abgesagt = new Set(meinStand?.abgesagt ?? []);
    for (let i = 1; i <= ids.length; i += 1) {
      const id = ids[(Math.max(ab, -1) + i) % ids.length]!;
      const z = zeilenById.get(id);
      if (id !== wahl && z && !abgesagt.has(id) && !(meinStand && draftSperre(meinStand, z.item.marketValue ?? 0, z.gehaltEcht, verhandlung))) {
        setWahl(id);
        return;
      }
    }
  };
  // Eine gehaltene oder nachgedrückte Leertaste soll nichts Neues auslösen (`draft-takt-schutz`).
  const [taktSchutz] = useState(() => erzeugeTaktSchutz());
  const schutzSchluessel = taktSchutzSchluessel({ binDran: Boolean(meinStand?.darfPicken), draftStand: ansicht?.stand, antwort: angebot.antwort, beschaeftigt: angebot.beschaeftigt, vorwahl: wahlIstVorschlag ? wahl : null });
  useEffect(() => {
    taktSchutz.merke(schutzSchluessel);
  }, [taktSchutz, schutzSchluessel]);
  // Gehaltene Taste: vor der Schale abfangen (Aufnahme-Phase), sonst löst jede Wiederholung den Knopf wieder aus.
  useEffect(() => {
    const schlucke = (e: KeyboardEvent) => {
      if (!istGehalteneLeertaste(e)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", schlucke, true);
    return () => window.removeEventListener("keydown", schlucke, true);
  }, []);

  /** Der goldene Knopf am eigenen Zug: er sagt immer, was als Nächstes passiert. */
  const pickKnopf = ((): { label: string; title: string; statusClass: string; onClick: () => void } | null => {
    const mein = meinStand;
    if (!mein || !knopfDarfPicken(mein)) return null;
    const bereit = (label: string, title: string, tun: () => void) => ({
      label,
      title,
      statusClass: "is-ready",
      onClick: () => {
        if (taktSchutz.frei()) tun();
      },
    });
    const z = wahlZeile;
    // Ohne eigene Knöpfe für „auslassen“ (Chris, 02.01.): ist niemand zu holen, führt der goldene Knopf weiter, sonst hinge der Draft.
    const leistbar = zeilen.filter((x) => !draftSperre(mein, x.item.marketValue ?? 0, x.gehaltEcht, verhandlung));
    if (zeilen.length > 0 && !leistbar.some((x) => !mein.abgesagt.includes(x.item.playerId))) {
      // Haben nur alle abgesagt, ist beim nächsten Pick wieder jemand ansprechbar: dann nicht den Draft beenden.
      if (mein.darfFertig && (leistbar.length === 0 || !mein.darfAuslassen)) return bereit("Ich bin fertig", "Niemand ist mehr bezahlbar", () => setFertigOffen(true));
      if (mein.darfAuslassen) return bereit("Zum nächsten Pick", leistbar.length ? "Gerade will niemand unterschreiben" : "Niemand ist mehr bezahlbar", () => setAuslassenOffen(true));
    }
    if (!z) return bereit("Spieler wählen", "Du bist dran · kein Zeitlimit", naechstenAnsehen);
    if (wahlAbgesagt || wahlSperre || angebot.antwort?.art === "nein") {
      const mindest = angebot.antwort?.mindestLaufzeit;
      if (mindest != null) return bereit(`${saisonsText(mindest)} anbieten`, `${z.item.name} will länger unterschreiben`, () => angebot.setzeLaenge(mindest));
      return bereit("Nächsten Spieler ansehen", wahlSperre ? `${z.item.name} ist zu teuer` : `${z.item.name} hat abgesagt`, naechstenAnsehen);
    }
    if (!verhandlung) {
      const preis = mwVerschleiert(z.item.marktwertSpanne) ? `${mwSpanneText(z.item.marketValue ?? 0, z.item.marktwertSpanne)} C` : betragC(z.item.marketValue);
      return bereit(`${z.item.name} picken${wahlVertrag.laufzeit != null ? ` · ${saisonsText(wahlVertrag.laufzeit)}` : ""}`, `Du bist dran · kein Zeitlimit · ${preis}`, () => void pickMitPreisfrage(z.item.playerId, z.item.name, wahlVertrag.laufzeit));
    }
    if (angebot.beschaeftigt) return bereit(`${pronomen(wahlZeile?.item.gender).Er} überlegt …`, "Das Angebot ist unterwegs", () => {});
    const gegen = angebot.antwort?.art === "gegen" ? angebot.antwort : null;
    if (angebot.sperre) return bereit("Vertragsdetails öffnen", angebot.sperre, () => setTischSpieler(z.item.playerId));
    if (gegen) return bereit(gegen.gegenGehalt != null ? `${betragC(gegen.gegenGehalt)} annehmen und picken` : "Annehmen und picken", `${z.item.name}: ${gegen.text}`, () => void angebot.annehmen());
    if (!angebot.stand && angebot.fehler) return bereit("Angebot neu laden", angebot.fehler, () => angebot.neu());
    if (angebot.laedt || angebot.angebot == null) return bereit("Angebot wird gerechnet …", z.item.name, () => {});
    return bereit(`${betragC(angebot.angebot)} bieten: ${z.item.name}`, "Du bist dran · kein Zeitlimit · bei Zusage ist er sofort gepickt", () => {
      setBlattReiter("spieler"); // Gegenangebot oder Absage stehen dort
      void angebot.bieten();
    });
  })();

  // Tasten rund um das Blatt rechts; ↑/↓ und Enter liegen in der Liste, die Leertaste beim goldenen Knopf der Shell.
  const tastenFrei = ans === "live" && !profilId && !tischSpieler && !preisFrage && !abbruchOffen && !auslassenOffen && !fertigOffen && meinStand?.startWahl !== "offen";
  const tasteRef = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    tasteRef.current = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && (el.isContentEditable || ["input", "textarea", "select"].includes(el.tagName.toLowerCase()))) {
        if (e.key === "Escape") el.blur();
        return;
      }
      const z = wahlZeile;
      const verhandelt = Boolean(verhandlung && meinStand?.darfPicken && z);
      if (e.key === "/") {
        document.querySelector<HTMLInputElement>('[data-testid="draft-suche"]')?.focus();
      } else if ((e.key === "m" || e.key === "M") && z) {
        kontext?.toggleWunsch(z.item);
      } else if (e.key === "v" || e.key === "V") {
        setVergleichId((alt) => (alt ? null : (z?.item.playerId ?? null)));
        setBlattReiter("spieler");
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && verhandelt && angebot.angebot != null) {
        setBlattReiter("spieler"); // die Änderung muss man sehen
        angebot.setzeGehalt(angebot.angebot + (e.key === "ArrowRight" ? GEHALT_SCHRITT : -GEHALT_SCHRITT));
      } else if (/^[1-5]$/.test(e.key) && verhandelt) {
        setBlattReiter("spieler");
        angebot.setzeLaenge(Number(e.key));
      } else if (/^[1-5]$/.test(e.key) && wahlVertrag.angebot) {
        wahlVertrag.waehle(Number(e.key));
      } else return;
      e.preventDefault();
    };
  });
  useEffect(() => {
    if (!tastenFrei) return undefined;
    const beiTaste = (e: KeyboardEvent) => tasteRef.current(e);
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [tastenFrei]);
  // Esc schließt zuerst den Vergleich. In der Aufnahme-Phase, sonst geht die Schale mit derselben Taste eine Seite zurück.
  useEffect(() => {
    if (!tastenFrei || !vergleichId) return;
    const schliesse = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      if (e.target instanceof HTMLElement && ["input", "textarea", "select"].includes(e.target.tagName.toLowerCase())) return;
      e.preventDefault();
      e.stopPropagation();
      setVergleichId(null);
    };
    window.addEventListener("keydown", schliesse, true);
    return () => window.removeEventListener("keydown", schliesse, true);
  }, [tastenFrei, vergleichId]);

  // Taktgeber der Shell (Hauptaktion rechts oben) folgt dem Draft.
  const takt = ((): DraftTaktZustand | null => {
    if (!ansicht) return null;
    const mein = ansicht.mein;
    if (ansicht.status === "fertig") return { label: weiterLabel?.replace(/^Weiter zu/, "Zu") ?? "Zur Übersicht", title: "Draft abgeschlossen", statusClass: "is-ready", onClick: onZurUebersicht };
    if (mein?.status === "nachzug" && ansicht.status === "nachzug") {
      // Die Leertaste bleibt beim Bieten. Beendet wird mit dem eigenen Knopf oben (ohne Leertaste, mit Rückfrage), sonst beendet der Rhythmus aus Versehen den Draft.
      return pickKnopf ?? { label: mein.darfFertig ? "Nachzug" : `Noch ${Math.max(0, ansicht.regeln.minKader - mein.kader)} Pflichtplätze`, title: "Du pickst in Ruhe", statusClass: "is-blocked", onClick: () => {} };
    }
    if (ansicht.wartetAufStart) {
      return mein?.startWahl === "offen"
        ? { label: "Wahl treffen", title: "Draft spielen oder selbst kaufen — vorher läuft nichts", statusClass: "is-warning", onClick: () => {} }
        : { label: "Warten auf Mitspieler", title: "Der Draft startet, sobald alle gewählt haben", statusClass: "is-blocked", onClick: () => {} };
    }
    // 24.12.: selbst fertig, der Mitspieler kauft im Nachzug noch — hier gibt es nichts zu picken und nichts vorzuspulen.
    if (ansicht.status === "nachzug") {
      const offen = ansicht.teams.filter((t) => t.art === "mensch" && t.status === "nachzug" && t.teamId !== mein?.teamId);
      return { label: offen.length === 1 ? `Warten auf ${offen[0]!.name}` : "Warten auf Mitspieler", title: "Der Draft endet, wenn alle fertig sind", statusClass: "is-blocked", onClick: () => {} };
    }
    if (mein?.wunschliste?.lauf?.an) return { label: "Anhalten", title: "Der Draft läuft mit deiner Wunschliste", statusClass: "is-warning", onClick: () => void aktionen.wunschStopp() };
    if (draft.hintergrund) return { label: "KI pickt fertig …", title: "Die KI-Teams picken im Hintergrund", statusClass: "is-blocked", onClick: () => {} };
    if (pickKnopf) return pickKnopf;
    if (mein?.autoPick && mein.status === "aktiv") return { label: "Auto-Draft läuft", title: "Dein GM pickt an deinem Platz", statusClass: "is-blocked", onClick: () => {} };
    if (ansicht.wartetAufMensch && ansicht.amZug) {
      const name = ansicht.teams.find((t) => t.teamId === ansicht.amZug?.teamId);
      return { label: `Warten auf ${name?.name ?? "Mitspieler"}`, title: "Der Draft wartet · kein Zeitlimit", statusClass: "is-blocked", onClick: () => {} };
    }
    if (mein?.art === "mensch") {
      return {
        label: mein.status === "fertig" ? "KI fertig picken lassen" : "Vor zu meinem Pick",
        title: `KI pickt · Pick ${naechsterPickText(ansicht)}${mein.picksBisZug ? ` · noch ${mein.picksBisZug} vor dir` : ""}`,
        statusClass: "is-warning",
        onClick: () => void aktionen.kiHintergrund(),
      };
    }
    return null;
  })();
  const taktRef = useRef(takt);
  useEffect(() => {
    taktRef.current = takt;
  });
  const taktSchluessel = takt ? `${takt.label}|${takt.title}|${takt.statusClass}` : "";
  useEffect(() => {
    const t = taktRef.current;
    onTakt(t ? { ...t, onClick: () => taktRef.current?.onClick() } : null);
  }, [taktSchluessel, onTakt]);
  useEffect(() => () => onTakt(null), [onTakt]);

  const mein = ansicht?.mein ?? null;
  const weitereKlubs = ansicht ? weitereKlubsHinweis(ansicht, teamId) : null;
  const wunschLauf = mein?.wunschliste?.lauf ?? null;
  const berichtSchluessel = teamId ? `oly-draft-wunschbericht:${activeSaveId}:${teamId}` : null;
  const berichtMarke = wunschLauf && !wunschLauf.an && wunschLauf.halt ? `${gameState.season.id}:${wunschLauf.ab}:${wunschLauf.bis}` : null;
  const berichtOffen = Boolean(berichtMarke && berichtMarke !== berichtZu && !draft.hintergrund && berichtSchluessel && leseBericht(berichtSchluessel) !== berichtMarke);
  // VERTRAGSLÄNGE IM PROFIL (23.12.): der Profil-Knopf nennt und schickt dieselbe Länge (Wunschlänge vom Server), sonst stand „1 Saison“
  // am Knopf und gebucht wurde die Wunschlänge.
  const profilVertrag = useDraftLaufzeit({
    aktiv: Boolean(laufzeitWahl && !verhandlung && mein && mein.art === "mensch" && mein.status !== "fertig" && profilId && ansicht && !ansicht.verlauf.some((e) => e.art === "pick" && e.playerId === profilId)),
    playerId: profilId,
    schluessel: mein?.darfPicken ? `zug-${ansicht?.stand}` : `warte-${mein?.kader ?? 0}`,
    laden: aktionen.laufzeitFragen,
  });
  const reiter: Array<[Ansicht, string]> = [
    ["live", mein?.status === "nachzug" && ansicht?.status === "nachzug" ? "Nachzug" : "Live"],
    ["tafel", "Pick-Tafel"],
    ["liga", "Liga & Ränge"],
    ...(ansicht?.status === "fertig" ? ([["ende", "Ergebnis"]] as Array<[Ansicht, string]>) : []),
  ];

  const [brettReiter, setBrettReiter] = useGemerkterFilter<DraftBrettReiter>(filterSchluessel("draft-brett", activeSaveId, "reiter", mein?.teamId ?? null), "frei");
  const vergebenIds = new Set((ansicht?.verlauf ?? []).map((e) => e.playerId));
  const wunschAnzahl = mein?.wunschliste?.reihenfolge.filter((id) => !vergebenIds.has(id)).length ?? 0;

  const abbrechen = istGastgeber && ansicht && ansicht.status !== "fertig" ? () => setAbbruchOffen(true) : null;

  const stil = hoehe != null ? ({ ["--tmk-hoehe" as string]: `${hoehe}px` } as CSSProperties) : undefined;
  /* START-ZIELE (22.12.): wonach gekauft wird, bleibt beim Draften sichtbar. */
  const startZiel = mein ? startZielFuer(gameState, mein.teamId) : null;
  const sponsorZiel = mein && startZiel ? sterneZielKachel(gameState, mein.teamId) : null;
  // „Kasse“ ist oben schon „Cash“ (nie zweimal dieselbe Zahl): ohne Topf zeigt die Kachel das Budget je Spieler.
  const geldKachel = (m: NonNullable<typeof mein>) => {
    const g = draftGeldKachel(m);
    if (g.label !== "Kasse") return [{ id: "frei", ...g, testId: "draft-kachel-frei" }];
    const je = g.klein.startsWith("je Spieler ") ? g.klein.slice("je Spieler ".length).replace(/ C$/, "") : null;
    return je ? [{ id: "frei", label: "Je Spieler", gross: je, klein: "C", titel: g.titel, testId: "draft-kachel-frei" }] : [];
  };
  /* Die Zahlen des Drafts als offizielle Kennzahl-Kacheln in der zweiten Kopfzeile. */
  const draftKacheln: SeitenKachel[] = ansicht
    ? [
        { id: "runde", label: ansicht.status === "fertig" ? "Runden" : "Runde", gross: String(ansicht.status === "fertig" ? gespielteRunden(ansicht.verlauf) : ansicht.runde), klein: sponsorZiel ? `von ${ansicht.regeln.maxRunden} · ${ansicht.picks + ansicht.anzeigeVersatz} ${ansicht.picks + ansicht.anzeigeVersatz === 1 ? "Pick" : "Picks"}` : ansicht.status === "laeuft" ? `von ${ansicht.regeln.maxRunden} · Pick ${naechsterPickText(ansicht)}` : `von ${ansicht.regeln.maxRunden}`, titel: ansicht.status === "fertig" ? "So viele Runden hatte der Draft." : "Die laufende Draft-Runde.", testId: "draft-kachel-runde" },
        /* Die Zeile fasst fuenf Kacheln: mit dem Sponsorziel rutscht die Pick-Zahl in die Runden-Kachel. */
        ...(sponsorZiel ? [] : [{ id: "picks", label: "Picks", gross: String(ansicht.picks + ansicht.anzeigeVersatz), klein: "gemacht", titel: "So viele Spieler wurden im Draft schon gezogen.", testId: "draft-kachel-picks" }]),
        ...(mein
          ? [
              ...geldKachel(mein),
              ...(startZiel
                ? [{ id: "ziel", label: "Vorstandsziel", gross: `Top ${startZiel.rang}`, klein: `${START_ZIEL_BEREICH_NAME[startZiel.bereich]} Top ${startZiel.bereichRang}`, titel: `Der Vorstand erwartet Gesamtrang ${startZiel.rang} oder besser und in ${START_ZIEL_BEREICH_NAME[startZiel.bereich]} einen Platz unter den besten ${startZiel.bereichRang}.`, testId: "draft-kachel-ziel" }]
                : []),
              ...(sponsorZiel ? [{ id: "sponsorziel", label: "Sponsorziel", ...sponsorZiel, testId: "draft-kachel-sponsorziel" }] : []),
              { id: "kader", label: "Mein Kader", gross: String(mein.kader), klein: `Pflicht ${ansicht.regeln.minKader}`, titel: `Spieler in deinem Kader, klein der Pflichtkader. ${VEREINSLOS_HINWEIS}`, testId: "draft-kachel-kader" },
            ]
          : []),
      ]
    : [];

  return (
    <div className="tmk drf" data-testid="liga-draft-seite" ref={wurzelRef} style={stil}>
      {/* REITER-ZEILE (Chris, 02.01.): links die Listen und Draft-Ansichten, rechts die Kennzahlen, eine Zeile statt drei. */}
      {profilId || !ansicht ? null : (
        <div className="bc drf-reiterbc" data-testid="draft-bandslot">
          <BcReiterZeile>
            {(
              [
                ["frei", "Freie Spieler", kontext?.zeilen.length ?? 0, "draft-reiter-live"],
                ...(mein?.art === "mensch" ? [["wunsch", "Wunschliste", wunschAnzahl, "draft-tab-wunschliste"] as const] : []),
                ["picks", "Alle Picks", ansicht.picks + ansicht.anzeigeVersatz, "draft-tab-picks"],
              ] as const
            ).map(([id, label, zahl, testId]) => (
              <BcReiter key={id} aktiv={ans === "live" && brettReiter === id} titel={label} wert={zahl} testId={testId} onClick={() => { setBrettReiter(id); setAns("live"); }} />
            ))}
            {reiter.filter(([id]) => id !== "live").map(([id, label]) => (
              <BcReiter key={id} aktiv={ans === id} titel={label} testId={`draft-reiter-${id}`} onClick={() => setAns(id)} />
            ))}
            {/* Eine Reiter-Zeile (Chris, 02.01.): Office steht hier, nicht zusätzlich oben. Der Draft pausiert solange. */}
            {onZumOffice && ansicht.status !== "fertig" ? <BcReiter aktiv={false} titel="Office" testId="draft-zum-office" onClick={onZumOffice} /> : null}
            {draftKacheln.map((kachel) => (
              <BcReiterKachel key={kachel.id} titel={kachel.label} wert={kachel.gross} wertNote={kachel.klein} hover={kachel.tipp ?? kachel.titel} testId={kachel.testId} />
            ))}
          </BcReiterZeile>
        </div>
      )}

      {!ansicht || !kontext ? (
        <div className="drf-leerzeile" data-testid="draft-laedt">{draft.geladen ? "Für diese Saison gibt es keinen Draft." : "Draft wird geladen …"}</div>
      ) : ans === "tafel" ? (
        <div className="tf drf-seite">
          <div className="folge df"><Kopfleiste k={kontext} tempo={draft.tempo} setTempo={draft.setTempo} onPause={draft.pausiere} immerVor={draft.immerVor} setImmerVor={draft.setImmerVor} onVor={() => void aktionen.kiHintergrund()} onFertig={() => setFertigOffen(true)} zeig={draft.zeig} onAbbrechen={abbrechen} /></div>
          <PickTafel k={kontext} />
        </div>
      ) : ans === "liga" ? (
        <div className="tf drf-seite">
          <div className="folge df"><Kopfleiste k={kontext} tempo={draft.tempo} setTempo={draft.setTempo} onPause={draft.pausiere} immerVor={draft.immerVor} setImmerVor={draft.setImmerVor} onVor={() => void aktionen.kiHintergrund()} onFertig={() => setFertigOffen(true)} zeig={draft.zeig} onAbbrechen={abbrechen} /></div>
          <DraftLiga k={kontext} gameState={gameState} />
        </div>
      ) : ans === "ende" && ansicht.status === "fertig" ? (
        <ErgebnisSeite
          k={kontext}
          daten={ergebnis}
          onWeiter={onZurUebersicht}
          weiterLabel={weiterLabel}
          marktOeffnet={marktOeffnet}
          // 22.12.: die Draft-Seite bleibt stehen, bis der Spielstand da ist (`onWeiter` laedt und schliesst dann). Der Wechsel
          // baut sie nicht mehr neu auf (Shell-Schluessel „liga-draft“) und steht mit in der Adresse, sonst landete ein Neuladen im Office.
          onZumMarkt={() => {
            setMarktOeffnet(true);
            setFoundationView("marketV2", hostProps.setActiveView);
            (onWeiterZumMarkt ?? onWeiter)();
          }}
        />
      ) : (
        <div className="dv drf-seite" data-testid="draft-live">
          <div className="folge df">
            <Kopfleiste k={kontext} tempo={draft.tempo} setTempo={draft.setTempo} onPause={draft.pausiere} immerVor={draft.immerVor} setImmerVor={draft.setImmerVor} onVor={() => void aktionen.kiHintergrund()} onFertig={() => setFertigOffen(true)} zeig={draft.zeig} ticker={<LiveTicker k={kontext} zeig={draft.zeig} />} onAbbrechen={abbrechen} />
          </div>
          <DraftBrett k={kontext} aktionen={aktionenMitFrage} tastenAktiv={tastenFrei} onVorauswahl={vorauswahl} listenRef={listenRef} tab={brettReiter} />
          <section className="pan" id="l-blatt">
            <div className="pk">
              <div className="tabs">
                {(
                  [
                    ["spieler", "Spieler"],
                    ["kader", `Mein Kader · ${mein?.kader ?? 0}`],
                    ["zug", mein?.status === "nachzug" ? "Nachzug" : "Zugfolge"],
                  ] as const
                )
                  .filter(([id]) => id !== "kader" || mein)
                  .map(([id, label]) => (
                    <button key={id} type="button" className={blattReiter === id ? "an" : ""} onClick={() => setBlattReiter(id)} data-testid={`draft-blatt-reiter-${id}`}>{label}</button>
                  ))}
              </div>
            </div>
            {blattReiter === "kader" && mein ? (
              <div className="drf-blatt-kader">
                {mein?.geld ? (
                  <DraftGeldZeile
                    lage={mein.geld}
                    gameState={gameState}
                    teamId={mein.teamId}
                    kandidat={wahlZeile ? { name: wahlZeile.item.name, gehalt: wahlZeile.item.salary ?? 0, spanne: wahlZeile.item.gehaltSpanne ?? null } : null}
                  />
                ) : null}
                <MeinDraft k={kontext} aktionen={aktionenMitFrage} vertrag={wahlVertrag} />
              </div>
            ) : blattReiter === "zug" ? (
              <div className="drf-blatt-zug">
                {mein?.status === "nachzug" && !schau ? <NachzugPanel k={kontext} /> : <AmZug k={kontext} zeig={draft.zeig} />}
                <DanachAmZug k={kontext} />
              </div>
            ) : (
              <DraftSpielerBlatt
                k={kontext}
                playerId={wahl}
                angebot={angebot}
                vertrag={wahlVertrag}
                vergleichId={vergleichId}
                onVergleich={setVergleichId}
                onDetails={() => wahlZeile && setTischSpieler(wahlZeile.item.playerId)}
              />
            )}
          </section>
        </div>
      )}

      {kontext && ansicht && mein?.startWahl === "offen" && ansicht.status === "laeuft" ? (
        <div className="drf-start" role="dialog" aria-modal="true" aria-label="Draft starten" data-testid="draft-start">
          <div className="drf-start-karte">
            <small>Saisonstart-Draft</small>
            <h2>Der Draft steht bei Pick 1</h2>
            <p>Noch ist nichts gepickt. Entscheide, wie du deinen Kader aufbaust — vorher läuft kein Pick, auch nicht der der KI.</p>
            {startSperre ? <p data-testid="draft-start-sperre"><strong>{startSperre.text}</strong></p> : null}
            {startSperre?.weiter ? (
              <button type="button" className="drf-start-opt haupt" onClick={startSperre.weiter.onClick} data-testid="draft-start-team">
                <b>{startSperre.weiter.label}</b>
              </button>
            ) : (
            <div className="drf-start-wahl">
              <button type="button" className="drf-start-opt haupt" onClick={() => void aktionen.startWahl("spielen")} disabled={draft.busy} data-testid="draft-start-spielen">
                <b>Draft spielen</b>
                {weitereKlubs ? <span><strong>{weitereKlubs}</strong></span> : null}
                <span>Du beginnst bei Pick 1 und siehst jeden KI-Pick. Bei deinem Pick {verhandlung ? "wählst du einen Spieler und verhandelst mit ihm Gehalt, Laufzeit und Vertragsform. Die Ablöse ist fest." : <>wählst du einen Spieler{laufzeitWahl ? " und die Vertragslänge" : ""} — Draft-Vertrag: {draftVertrag}, {draftGehaltSpanneAktivFuer(gameState) ? "Gehalt innerhalb der gezeigten Spanne (genau nach dem Pick)" : "Gehalt wie angezeigt"}.</>} „Vor zu meinem Pick“ überspringt die KI bis zu dir.</span>
              </button>
              <button type="button" className="drf-start-opt" onClick={() => void aktionen.startWahl("selbst")} disabled={draft.busy} data-testid="draft-start-selbst">
                <b>Selbst kaufen</b>
                <span title="Die KI-Teams kaufen ihre ganzen Kader, bevor du drankommst. Spieler von deiner Merkliste können dann weg sein. Danach wählst du ohne Reihenfolge aus dem Rest.">Die KI-Teams kaufen zuerst, auch Spieler deiner Merkliste (einige Minuten). Dann nimmst du dir den Rest, ohne Reihenfolge.</span>
              </button>
            </div>
            )}
            {onZumOffice ? <button type="button" className="knopf" onClick={onZumOffice} data-testid="draft-start-office">← Erst ins Office</button> : null}
            <em>Der Draft pausiert, solange du nicht hier bist. Der Hinweis im Office bringt dich zurück.</em>
          </div>
        </div>
      ) : null}

      {draft.hintergrund && wunschLauf?.an && kontext ? (
        <WunschLaeuftFenster k={kontext} fortschritt={draft.fortschritt} onStopp={() => void aktionen.wunschStopp()} />
      ) : draft.hintergrund && ansicht && ansicht.status !== "fertig" ? (
        // 21.11. (Chris: „die KI soll nur rechnen, nichts anzeigen“): „Vor zu meinem Pick“, „Selbst kaufen“ und Überspringen A
        // rechnen die KI-Picks auf dem Server; bis dahin steht hier nur dieser Hinweis, danach der fertige Stand. 24.12.: das
        // dauert bis zu mehreren Minuten, deshalb mit Fortschritt (Runde, Käufe, Team) und dem Weg ins Office.
        <div className="drf-rechnet" role="status" aria-live="polite" data-testid="draft-rechnet">
          <div className="drf-rechnet-karte">
            <span className="drf-rechnet-dreh" aria-hidden />
            <b>KI rechnet …</b>
            <span>
              {mein?.picksBisZug
                ? `${mein.picksBisZug} KI-Picks bis zu deinem Pick — gleich siehst du den fertigen Stand.`
                : "Die KI-Teams kaufen ihre Kader. Das dauert einige Minuten."}
            </span>
            {draft.fortschritt ? (
              <span data-testid="draft-rechnet-fortschritt">
                {kiFortschrittText(draft.fortschritt, (id) => ansicht.teams.find((t) => t.teamId === id)?.name ?? teamsById.get(id)?.name ?? id)}
              </span>
            ) : null}
            {!mein?.picksBisZug ? <span>Du kannst neu laden oder weggehen, der Kauf läuft auf dem Server weiter.</span> : null}
            {!mein?.picksBisZug && onZumOffice ? (
              <button type="button" className="knopf" onClick={onZumOffice} data-testid="draft-rechnet-office">Solange ins Office</button>
            ) : null}
          </div>
        </div>
      ) : null}

      {profilId && kontext ? (
        <DraftProfil
          hostProps={hostProps}
          playerId={profilId}
          draftGehalt={ansicht?.verlauf.find((e) => e.art === "pick" && e.playerId === profilId)?.gehaltSpanne ?? ansicht?.verlauf.find((e) => e.art === "pick" && e.playerId === profilId)?.gehalt ?? kontext.zeilenById.get(profilId)?.item.gehaltSpanne ?? kontext.zeilenById.get(profilId)?.item.salary ?? null}
          darfPicken={Boolean(mein?.darfPicken && kontext.zeilenById.has(profilId))}
          draftLaufzeit={profilVertrag.laufzeit}
          draftLaufzeitFaktor={profilVertrag.faktor}
          onPicken={(id, name) => pickMitPreisfrage(id, name, profilVertrag.laufzeit)}
          onWechsel={(id) => setProfilId(id)}
          onZu={() => setProfilId(null)}
        />
      ) : null}

      {auslassenOffen && kontext ? (
        <AuslassenDialog
          k={kontext}
          busy={draft.busy}
          onZu={() => setAuslassenOffen(false)}
          onJa={() => {
            setAuslassenOffen(false);
            void aktionen.auslassen();
          }}
        />
      ) : null}

      {tischSpieler && kontext && mein?.darfPicken ? (
        <DraftVerhandlungsTisch
          key={tischSpieler}
          k={kontext}
          hostProps={hostProps}
          playerId={tischSpieler}
          onSchliessen={() => {
            setTischSpieler(null);
            angebot.neu();
            // Nach einer Absage trägt die Draft-Sicht die Sperre.
            void draft.lade();
          }}
          onAbgeschlossen={() => {
            const name = kontext.spielerName(tischSpieler);
            setTischSpieler(null);
            draft.meldung("g", `${name} gepickt`, "Vertrag wie am Tisch vereinbart.");
            void draft.lade();
          }}
        />
      ) : null}

      {preisFrage ? (
        <PreisDialog
          {...preisFrage}
          busy={draft.busy}
          onZu={() => setPreisFrage(null)}
          onJa={() => {
            const { playerId, name, laufzeit } = preisFrage;
            setPreisFrage(null);
            void aktionen.pick(playerId, name, laufzeit);
          }}
        />
      ) : null}

      {fertigOffen && kontext ? (
        <FertigDialog
          k={kontext}
          busy={draft.busy}
          onZu={() => setFertigOffen(false)}
          onJa={() => {
            setFertigOffen(false);
            // Der Abschluss rechnet Verträge und KI-Kader in einem Zug (rund 20 s): bis dahin zeigen, dass gerechnet wird.
            setSchliesstAb(true);
            void aktionen.fertig().finally(() => setSchliesstAb(false));
          }}
        />
      ) : null}

      {schliesstAb ? <AbschlussFenster /> : null}

      {berichtOffen && kontext && !schliesstAb ? (
        <WunschBericht
          k={kontext}
          onZu={() => {
            schreibeBericht(berichtSchluessel!, berichtMarke!);
            setBerichtZu(berichtMarke);
          }}
        />
      ) : null}

      {abbruchOffen && kontext ? (
        <AbbruchDialog
          k={kontext}
          busy={draft.busy}
          onZu={() => setAbbruchOffen(false)}
          onJa={() => {
            void (async () => {
              const ok = await aktionen.abbrechen();
              setAbbruchOffen(false);
              if (ok) onWeiter();
            })();
          }}
        />
      ) : null}

      <div className="drf-meld" aria-live="polite">
        {draft.meldungen.map((m) => (
          <div key={m.id} className={`drf-mb ${m.art}`} role="status"><b>{m.titel}</b><small>{m.text}</small></div>
        ))}
      </div>
    </div>
  );
}

