"use client";

/**
 * Daten und Takt der Draft-Seite (18.11.). Die Seite liest ausschließlich `GET /api/draft` und schreibt über
 * `POST /api/draft` (Schnittstelle: docs/design/draft-neubau-kern-18-11.md, Abschnitt 5). Gezeigt = gebucht: nichts hier
 * rechnet Picks oder Preise nach, jede Anzeige kommt aus der Antwort der Route.
 *
 * Tempo 1×/3× heißt: die Seite ruft im Takt `ki_schritt` (0,8 s bzw. 0,27 s; seit 19.11. ist die frühere 3× die neue 1×). Für Menschen gibt es keine Uhr — der Takt
 * hält an, sobald ein Mensch ohne Auto-Pick am Zug ist, und die Seite fragt dann nur noch in Ruhe nach.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { LigaDraftAnsicht, LigaDraftZugAnsicht } from "@/lib/draft/liga-draft-ansicht";
import type { LigaDraftEintrag } from "@/lib/data/olyDataTypes";
import type { FoundationRoomContext } from "@/lib/room/foundation-room-context-client";
import { saisonsText } from "@/lib/contracts/vertragsende";
import type { DraftLaufzeitAngebot } from "@/lib/draft/draft-laufzeit";
import { taktFortschritt, type KiFortschritt } from "./ki-fortschritt";
import { draftAntwortFehler, fehlerText, istStandKonflikt, SERVER_WEG, wiederholeBeiStandKonflikt, wiederholeWennServerWeg } from "./draft-format";
import { baueDraftLeseParameter, baueDraftPostKoerper, DRAFT_MAX_PICKS_JE_SCHRITT } from "./draft-protokoll";

export type DraftTempo = 0 | 1 | 3;
export type DraftMeldung = { id: number; art: "g" | "w" | ""; titel: string; text: string };
/** Der gerade aufgedeckte KI-Pick: das Team mit seinen Top 3 von VOR dem Pick und der gebuchte Eintrag. */
export type DraftZeig = { zug: LigaDraftZugAnsicht; eintrag: LigaDraftEintrag };

type PostAntwort = {
  success?: boolean;
  error?: string;
  ansicht?: LigaDraftAnsicht | null;
  eintraege?: LigaDraftEintrag[];
  halt?: "mensch_am_zug" | "max_picks" | "draft_vorbei" | "wartet_auf_start";
  /** Antwort auf `preis_fragen`. */
  preis?: number;
  kasseDanach?: number;
  /** Antwort auf `pick`: die gebuchte Vertragslänge (Regel `draftLaufzeit`). */
  laufzeit?: number;
  /** Antwort auf `laufzeit_fragen`. */
  angebot?: DraftLaufzeitAngebot | null;
  schnellerPick?: boolean;
};

// 19.11. (Chris): „3x sollte standard geschwindigkeit sein“ — die frühere 3× (800 ms) ist die neue 1×; die neue 3× ist dreimal so schnell.
const TAKT_MS: Record<1 | 3, number> = { 1: 800, 3: 60 };
/**
 * 3x (19.11., Chris: „3x ist immer noch langsam“): gemessen war der Takt nicht der Engpass, sondern die Server-Rundreise je
 * `ki_schritt` (~0,5 s mit Schreiben des Spielstands). Seit dem Tempo-Umbau holt ein Schritt bei 3x mehrere Picks auf einmal
 * (ein Schreiben fuer alle) und deckt nur den letzten auf; zwischen den Schritten wartet die Seite nur noch kurz.
 */
const PICKS_JE_SCHRITT: Record<1 | 3, number> = { 1: 1, 3: 6 };
/** Nachlauf des aufgedeckten KI-Picks, bevor „Du bist dran“ (oder das Ende) die Karte übernimmt. */
const ZEIG_NACHLAUF_MS = 1500;
const NACHFRAGE_MS = 3000;
/** Nach einem fehlgeschlagenen KI-Schritt (Server weg, Netz weg) Pause, dann Stand holen und weiter takten. */
const TAKT_NACH_FEHLER_MS = 2000;
/** Takt waehrend des KI-Laufs (24.12.): nur der Fortschritt, ohne den Spielstand. Die volle Sicht kommt einmal am Ende. */
const HINTERGRUND_NACHFRAGE_MS = 1000;
/** Kurz nach der sofortigen Antwort die übrigen Top 3 holen. */
const VORSCHAU_NACHHOLEN_MS = 150;
/** Ist ein Mensch dran (du oder ein Klub, zu dem die Seite gleich wechselt), erst sein Angebot (31.12.): die Top 3 der späteren Züge kosten den Server Sekunden und eilen nicht. */
const VORSCHAU_AM_ZUG_MS = 2500;
const VOR_MS = 120;

/**
 * Der aufzudeckende Zug eines Schritts mit mehreren Picks. Bei einem Pick ist es der Zug VOR dem Schritt (wie bisher). Bei
 * mehreren ist der letzte Pick schon in der Vorschau der alten Sicht (`naechste`, 7 Zuege) enthalten; die Karten seiner Top 3
 * kommen aus den alten `spieler` und werden in die neue Sicht uebernommen, damit die Karten sich zeigen lassen.
 */
export function zugFuerAufdeckung(
  alt: LigaDraftAnsicht | null,
  ersterZug: LigaDraftZugAnsicht,
  eintraege: LigaDraftEintrag[],
  letzter: LigaDraftEintrag,
  neu: LigaDraftAnsicht | null,
): { zug: LigaDraftZugAnsicht; spieler: LigaDraftAnsicht | null } {
  const index = eintraege.indexOf(letzter);
  if (index <= 0 || !alt || !neu) return { zug: ersterZug, spieler: null };
  const vorschau = alt.naechste[index];
  if (!vorschau || vorschau.teamId !== letzter.teamId || !vorschau.top3) return { zug: ersterZug, spieler: null };
  const echt = letzter.top3?.map((e) => e.playerId) ?? null;
  const top3 = echt && echt.length > 0 && echt.every((id) => alt.spieler[id] || neu.spieler[id]) ? echt : vorschau.top3;
  const zug: LigaDraftZugAnsicht = { ...vorschau, top3, top3Gruende: top3 === vorschau.top3 ? vorschau.top3Gruende : null };
  return { zug, spieler: { ...neu, spieler: { ...alt.spieler, ...neu.spieler } } };
}

/**
 * Fragt die Seite von selbst nach? 22.12.: auch solange die ERSTE Antwort fehlt (Netzfehler, 500, Stand-Konflikt). Vorher gab es
 * dafür keinen zweiten Versuch, die Seite blieb für immer auf „Draft wird geladen …“ stehen.
 */
export function brauchtNachfrage(input: { geladen: boolean; status: string | null; taktet: boolean }): boolean {
  if (!input.geladen) return true;
  return input.status != null && input.status !== "fertig" && !input.taktet;
}

function neueSchluessel(): string {
  try {
    return globalThis.crypto?.randomUUID?.() ?? `draft-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  } catch {
    return `draft-${Date.now()}`;
  }
}

/** Der EINE Schreibaufruf der Seite (Körper aus `baueDraftPostKoerper`). */
function postDraft(koerper: Record<string, unknown>, keepalive = false): Promise<Response> {
  return fetch("/api/draft", { method: "POST", keepalive, headers: { "content-type": "application/json" }, body: JSON.stringify(koerper) });
}

function leseMerker(schluessel: string): boolean {
  try {
    return window.localStorage.getItem(schluessel) === "1";
  } catch {
    return false; // Speicher gesperrt (privates Fenster): der Schalter gilt dann nur bis zum Neuladen
  }
}

function schreibeMerker(schluessel: string, an: boolean): void {
  try {
    if (an) window.localStorage.setItem(schluessel, "1");
    else window.localStorage.removeItem(schluessel);
  } catch {
    /* s. leseMerker */
  }
}

export function useLigaDraft(input: {
  saveId: string;
  teamId: string | null;
  roomContext: FoundationRoomContext | null | undefined;
  draftVertrag: string;
}) {
  const { saveId, teamId, roomContext, draftVertrag } = input;
  const [ansicht, setAnsicht] = useState<LigaDraftAnsicht | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [hintergrund, setHintergrund] = useState(false);
  // Der Anstoß zum Vorlauf ist unterwegs: seine Antwort kommt oft erst, wenn die KI fertig ist (der Server rechnet am Stück).
  const [angestossen, setAngestossen] = useState(false);
  // Rückweg `OLY_DRAFT_SCHNELLER_PICK=aus` (Server): dann bleibt es beim bisherigen Nachladen.
  const [schnellerPick, setSchnellerPick] = useState(false);
  const [fortschritt, setFortschritt] = useState<KiFortschritt | null>(null);
  // 24.12.: die KI-Picks laufen gleich im schnellen Takt, ohne Extra-Klick.
  const [tempo, setTempo] = useState<DraftTempo>(3);
  const [vor, setVor] = useState(false);
  // Die Pause-Taste (nicht: „Draft überspringen“, das setzt nur das Tempo auf 0): dann startet auch die Seite selbst keinen Vorlauf.
  const [pausiert, setPausiert] = useState(false);
  // „Immer vorspulen“ (24.12.): je Spielstand und Team in diesem Browser gemerkt, gilt auch nach einem Neuladen.
  const merkSchluessel = teamId ? `oly-draft-immer-vorspulen:${saveId}:${teamId}` : null;
  const [immerVor, setImmerVorZustand] = useState(false);
  const immerVorGestartet = useRef<number | null>(null);
  useEffect(() => {
    immerVorGestartet.current = null;
    setImmerVorZustand(merkSchluessel != null && leseMerker(merkSchluessel));
  }, [merkSchluessel]);
  const [busy, setBusy] = useState(false);
  const [zeig, setZeig] = useState<DraftZeig | null>(null);
  const [meldungen, setMeldungen] = useState<DraftMeldung[]>([]);
  const ansichtRef = useRef<LigaDraftAnsicht | null>(null);
  const busyRef = useRef(false);
  const roomRef = useRef(roomContext ?? null);
  const zaehler = useRef(0);
  const ladenRef = useRef(0);
  useEffect(() => {
    roomRef.current = roomContext ?? null;
    ansichtRef.current = ansicht;
  });

  /** Zeitpunkt der letzten „Server nicht erreichbar“-Meldung des Takts: während eines Neustarts nicht im Sekundentakt melden. */
  const serverWegGemeldet = useRef(0);

  const meldung = useCallback((art: DraftMeldung["art"], titel: string, text: string) => {
    const id = ++zaehler.current;
    setMeldungen((alt) => [...alt.slice(-2), { id, art, titel, text }]);
    window.setTimeout(() => setMeldungen((alt) => alt.filter((m) => m.id !== id)), 6000);
  }, []);

  const lade = useCallback(async () => {
    if (!saveId || saveId === "loading-save") return;
    ladenRef.current += 1;
    try {
      const parameter = baueDraftLeseParameter({ saveId, teamId, roomContext: roomRef.current, vorschau: 12, verlauf: 0 });
      parameter.set("vorschau_spaeter", "1");
      const antwort = await fetch(`/api/draft?${parameter.toString()}`, { cache: "no-store" });
      const daten = (await antwort.json()) as { ansicht?: LigaDraftAnsicht | null; hintergrundLaeuft?: boolean; fortschritt?: KiFortschritt | null; schnellerPick?: boolean; error?: string };
      if (!antwort.ok) return;
      setSchnellerPick(Boolean(daten.schnellerPick));
      ansichtRef.current = daten.ansicht ?? null;
      setAnsicht(daten.ansicht ?? null);
      setHintergrund(Boolean(daten.hintergrundLaeuft));
      setFortschritt(daten.fortschritt ?? null);
      setGeladen(true);
    } catch {
      /* Netz weg: der nächste Takt versucht es wieder */
    } finally {
      ladenRef.current -= 1;
    }
  }, [saveId, teamId]);

  /**
   * Takt-Nachfrage (22.12., N12): nur, wenn keine Antwort mehr aussteht. Rechnet der Server langsamer als der Takt (beim
   * Auto-Draft alle 300 ms), stauten sich sonst über hundert Anfragen, und der Browser lud danach sekundenlang keine Bilder.
   */
  const fragNach = useCallback(() => {
    if (ladenRef.current === 0) void lade();
  }, [lade]);

  const hintergrundAnstossRef = useRef(false);
  /** Der laufende `ki_schritt` des Takts: der Hintergrundlauf wartet ihn ab, statt mit dem Stand von davor zu senden. */
  const kiSchrittRef = useRef<Promise<unknown> | null>(null);

  const sende = useCallback(
    async (aktion: string, extra: Record<string, unknown> = {}): Promise<PostAntwort> => {
      if (!saveId || !teamId) return { success: false, error: "team_nicht_im_draft" };
      busyRef.current = true;
      setBusy(true);
      try {
        const koerper = baueDraftPostKoerper({ saveId, teamId, aktion, stand: ansichtRef.current?.stand, roomContext: roomRef.current, extra: { ...extra, vorschauSpaeter: true } });
        const antwort = await postDraft(koerper);
        const daten = (await antwort.json().catch(() => ({}))) as PostAntwort;
        if (daten.ansicht) {
          // Sofort merken: der nächste Aufruf (z. B. `ki_hintergrund` nach `ueberspringen`) braucht den frischen Stand.
          ansichtRef.current = daten.ansicht;
          setAnsicht(daten.ansicht);
        }
        if (!antwort.ok || daten.success === false) {
          // Stand-Konflikt: still neu laden, die Sicht erscheint erneut — keine Fehlermeldung.
          if (istStandKonflikt(daten.error)) await lade();
          return { ...daten, success: false, error: draftAntwortFehler(antwort.status, daten.error) };
        }
        return { ...daten, success: true };
      } catch {
        return { success: false, error: SERVER_WEG };
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [saveId, teamId, lade],
  );

  /**
   * ABNAHME 19.11. (docs/design/abnahme-saison-19-11.md, Fehler F2): Aktionen, die nicht an einen bestimmten Spieler gebunden
   * sind (Ueberspringen, Auto-Pick, Fertig), scheiterten still, wenn die KI zwischen Anzeige und Klick weiterpickte — der
   * Stand-Konflikt wird bewusst ohne Meldung verschluckt, der Dialog schloss, und nichts war geschehen (der Draft wartete
   * danach auf einen Menschen, der glaubte, sein GM picke). Fuer diese Aktionen aendert ein neuer KI-Pick nichts an der
   * Absicht: nach dem stillen Neuladen in `sende` noch einmal mit dem frischen Stand senden. Ein Pick bleibt beim Konflikt
   * wie bisher stehen (der Spieler koennte inzwischen weg sein).
   */
  const sendeStandfest = useCallback(
    (aktion: string, extra: Record<string, unknown> = {}): Promise<PostAntwort> => wiederholeBeiStandKonflikt(() => sende(aktion, extra)),
    [sende],
  );

  /** Wie `sendeStandfest`, wartet zusätzlich einen Neustart des Servers ab. Nur für wiederholbare Aktionen. */
  const sendeNeustartfest = useCallback(
    (aktion: string, extra: Record<string, unknown> = {}, beimWarten?: () => void): Promise<PostAntwort> =>
      wiederholeWennServerWeg(() => sendeStandfest(aktion, extra), { beimWarten }),
    [sendeStandfest],
  );

  /** Vertragslängen eines Spielers (liest nur). Ohne `busy`: ein KI-Takt wird dadurch nie angehalten. */
  const laufzeitFragen = useCallback(
    async (playerId: string): Promise<DraftLaufzeitAngebot | null> => {
      if (!saveId || !teamId) return null;
      try {
        const koerper = baueDraftPostKoerper({ saveId, teamId, aktion: "laufzeit_fragen", stand: ansichtRef.current?.stand, roomContext: roomRef.current, extra: { playerId } });
        const antwort = await postDraft(koerper);
        const daten = (await antwort.json().catch(() => ({}))) as PostAntwort;
        return antwort.ok ? (daten.angebot ?? null) : null;
      } catch {
        return null;
      }
    },
    [saveId, teamId],
  );

  // Erstes Laden, danach Nachfragen: wer nicht selbst Zug um Zug treibt, sieht so, was die anderen buchen.
  useEffect(() => {
    void lade();
  }, [lade]);

  const mein = ansicht?.mein ?? null;
  // Draft am Stück mit Wunschliste (24.12.): dann rechnet der Server, der sichtbare Takt ruht.
  const wunschAn = Boolean(mein?.wunschliste.lauf?.an);
  const kannTakten = Boolean(
    ansicht &&
      !wunschAn &&
      mein &&
      mein.art === "mensch" &&
      ansicht.status === "laeuft" &&
      ansicht.amZug?.automatisch &&
      !ansicht.wartetAufStart &&
      !hintergrund,
  );
  // Mit „Immer vorspulen“ fährt der Hintergrundlauf, der sichtbare Takt ruht.
  const taktet = kannTakten && !immerVor && (vor || tempo > 0);

  useEffect(() => {
    // Waehrend des KI-Laufs fragt nur der leichte Fortschritts-Takt unten; die volle Sicht laedt sonst alle 3 s den Spielstand.
    if (hintergrund || !brauchtNachfrage({ geladen, status: ansicht?.status ?? null, taktet })) return undefined;
    const id = window.setInterval(() => {
      if (!busyRef.current) fragNach();
    }, NACHFRAGE_MS);
    return () => window.clearInterval(id);
  }, [geladen, ansicht?.status, taktet, fragNach, hintergrund]);

  // SCHNELLER PICK: fehlen Top 3, holt die Seite sie, sobald der Draft wartet. Läuft die KI, wäre die Rechnung gleich überholt.
  const vorschauLaeuft = useRef(false);
  const vorschauNachholen = Boolean(ansicht?.vorschauOffen) && !hintergrund && !busy && !(ansicht?.amZug?.automatisch && tempo > 0);
  useEffect(() => {
    if (!vorschauNachholen) return undefined;
    const id = window.setTimeout(async () => {
      if (vorschauLaeuft.current || busyRef.current) return;
      vorschauLaeuft.current = true;
      try {
        const parameter = baueDraftLeseParameter({ saveId, teamId, roomContext: roomRef.current, vorschau: 12, verlauf: 0 });
        parameter.set("vorschau_spaeter", "1");
        parameter.set("vorschau_voll", "1");
        const antwort = await fetch(`/api/draft?${parameter.toString()}`, { cache: "no-store" });
        const daten = (await antwort.json()) as { ansicht?: LigaDraftAnsicht | null };
        // Nur zum selben Stand: inzwischen kann ein Pick gefallen sein.
        if (antwort.ok && daten.ansicht && !busyRef.current && daten.ansicht.stand === ansichtRef.current?.stand) {
          ansichtRef.current = daten.ansicht;
          setAnsicht(daten.ansicht);
        }
      } catch {
        /* die nächste Nachfrage versucht es wieder */
      } finally {
        vorschauLaeuft.current = false;
      }
    }, ansicht?.wartetAufMensch || ansicht?.mein?.amZug ? VORSCHAU_AM_ZUG_MS : VORSCHAU_NACHHOLEN_MS);
    return () => window.clearTimeout(id);
  }, [vorschauNachholen, ansicht, saveId, teamId]);

  const stand = ansicht?.stand ?? -1;
  const naechsterIndex = mein?.picksBisZug ?? null;
  // 24.12. (Zwei-Spieler-Test): antwortet ein neu startender Server sofort mit „weg“, ist `busy` wieder aus, bevor React gerendert
  // hat — dann lief der Takt nie wieder an, und beide Seiten blieben bis zum Neuladen auf dem alten Stand stehen.
  const [taktWartet, setTaktWartet] = useState(false);
  useEffect(() => {
    if (!taktWartet) return undefined;
    const id = window.setTimeout(() => {
      fragNach();
      setTaktWartet(false);
    }, TAKT_NACH_FEHLER_MS);
    return () => window.clearTimeout(id);
  }, [taktWartet, fragNach]);
  useEffect(() => {
    if (!taktet || busy || taktWartet) return undefined;
    const warte = vor ? VOR_MS : TAKT_MS[tempo === 3 ? 3 : 1];
    const id = window.setTimeout(async () => {
      const vorherAnsicht = ansichtRef.current;
      const vorher = vorherAnsicht?.amZug ?? null;
      const maxPicks = vor
        ? Math.max(1, Math.min(DRAFT_MAX_PICKS_JE_SCHRITT, naechsterIndex ?? 1))
        : Math.max(1, Math.min(PICKS_JE_SCHRITT[tempo === 3 ? 3 : 1], naechsterIndex ?? 1));
      // Ist „Vor zu meinem Pick“ unterwegs, kommt kein weiterer Schritt dazwischen.
      if (hintergrundAnstossRef.current) return;
      const schritt = sende("ki_schritt", { maxPicks });
      kiSchrittRef.current = schritt;
      const antwort = await schritt;
      if (!antwort.success) {
        setVor(false);
        const stumm = antwort.error === SERVER_WEG && Date.now() - serverWegGemeldet.current < 30_000;
        if (antwort.error === SERVER_WEG && !stumm) serverWegGemeldet.current = Date.now();
        if (antwort.error && !stumm && !istStandKonflikt(antwort.error)) meldung("w", "KI-Schritt", fehlerText(antwort.error));
        if (!istStandKonflikt(antwort.error)) setTaktWartet(true);
        return;
      }
      if (antwort.halt === "mensch_am_zug" || antwort.halt === "draft_vorbei") setVor(false);
      const letzter = antwort.eintraege?.filter((e) => e.art === "pick").slice(-1)[0];
      // Chris 19.11.: der aufgedeckte KI-Pick bleibt stehen, bis der naechste ihn abloest (vorher verschwand er nach 80 % des
      // Takts — beim neuen Standardtempo nach gut einer halben Sekunde). Nur wenn danach ein Mensch dran ist oder der Draft
      // endet, raeumt er nach ZEIG_NACHLAUF_MS den Platz fuer „Du bist dran“.
      if (vor) setZeig(null);
      else if (letzter && vorher && vorher.top3) {
        const zeigZug = zugFuerAufdeckung(vorherAnsicht, vorher, antwort.eintraege ?? [], letzter, antwort.ansicht ?? null);
        if (zeigZug.spieler) {
          // Die Karten der Top 3 stammen aus der Sicht VOR dem Schritt; die neue Sicht kennt sie nicht mehr (Spieler weg).
          ansichtRef.current = zeigZug.spieler;
          setAnsicht(zeigZug.spieler);
        }
        setZeig({ zug: zeigZug.zug, eintrag: letzter });
        if (antwort.halt === "mensch_am_zug" || antwort.halt === "draft_vorbei") {
          window.setTimeout(() => setZeig((z) => (z && z.eintrag.nr === letzter.nr ? null : z)), ZEIG_NACHLAUF_MS);
        }
      }
    }, warte);
    return () => window.clearTimeout(id);
  }, [taktet, busy, taktWartet, stand, vor, tempo, naechsterIndex, sende, meldung]);

  // Sicherung (Fix 19.12.): Läuft der Hintergrund oder ist der Draft vorbei, gehört keine Aufdeckung mehr auf den Schirm. Die
  // Aufdeckung des Takts räumt sich nur nach `halt` selbst ab und blieb sonst auf dem alten KI-Pick stehen.
  useEffect(() => {
    if (zeig && (hintergrund || ansicht?.status === "fertig")) setZeig(null);
  }, [zeig, hintergrund, ansicht?.status]);

  // 24.12. (Zwei-Spieler-Test): ist inzwischen ein Mensch dran, ohne dass der eigene Takt das gemeldet hat (die KI-Schritte liefen
  // beim Mitspieler), muss die alte Aufdeckung weg. Sonst stand „Du bist dran · am Zug: <KI-Team>“ da.
  const wartetAufMensch = Boolean(ansicht?.wartetAufMensch);
  useEffect(() => {
    if (!zeig || !wartetAufMensch) return undefined;
    const id = window.setTimeout(() => setZeig((z) => (z === zeig ? null : z)), ZEIG_NACHLAUF_MS);
    return () => window.clearTimeout(id);
  }, [zeig, wartetAufMensch]);

  // Der Hintergrundlauf (Überspringen A, reine KI-Liga) kündigt sein Ende nur über GET an.
  useEffect(() => {
    if (!hintergrund) return undefined;
    // 24.12.: vorher alle 300 ms die volle Sicht (Spielstand lesen) — bei „Selbst kaufen“ minutenlang, die Seite wirkte eingefroren.
    return taktFortschritt({ saveId, ms: HINTERGRUND_NACHFRAGE_MS, beiFortschritt: setFortschritt, beiEnde: fragNach });
  }, [hintergrund, saveId, fragNach]);

  const aktionen = useMemo(
    () => ({
      laufzeitFragen,
      /** Genauen Preis beim Verkäufer erfragen (Nebel), vor dem verbindlichen Pick. */
      preisFragen: async (playerId: string): Promise<{ preis: number; kasseDanach: number } | null> => {
        const antwort = await sende("preis_fragen", { playerId });
        if (antwort.success && typeof antwort.preis === "number" && typeof antwort.kasseDanach === "number") {
          return { preis: antwort.preis, kasseDanach: antwort.kasseDanach };
        }
        if (!istStandKonflikt(antwort.error)) meldung("w", "Preis nicht erfragbar", fehlerText(antwort.error));
        return null;
      },
      pick: async (playerId: string, name: string, laufzeit?: number | null) => {
        const antwort = await sende("pick", { playerId, idempotencyKey: neueSchluessel(), ...(laufzeit != null ? { contractLength: laufzeit } : {}) });
        if (antwort.success) {
          setZeig(null);
          meldung("g", `${name} gepickt`, `Draft-Vertrag: ${antwort.laufzeit != null ? saisonsText(antwort.laufzeit) : draftVertrag}.`);
        } else if (!istStandKonflikt(antwort.error)) meldung("w", "Pick nicht möglich", fehlerText(antwort.error));
        return Boolean(antwort.success);
      },
      /** Startwahl (19.11.): „spielen“ = Draft spielen, „selbst“ = Selbst kaufen (KI pickt sofort durch). */
      startWahl: async (wahl: "spielen" | "selbst") => {
        let gemeldet = false;
        const antwort = await sendeNeustartfest("startwahl", { wahl }, () => {
          if (gemeldet) return;
          gemeldet = true;
          meldung("", "Server startet neu", "Deine Wahl geht gleich automatisch noch einmal raus.");
        });
        if (!antwort.success) meldung("w", "Startwahl", fehlerText(antwort.error));
        else if (wahl === "selbst") {
          setHintergrund(true);
          meldung("g", "Selbst kaufen", "Die KI-Teams kaufen jetzt zuerst ihre Kader. Danach bist du mit dem Rest dran.");
        }
        return Boolean(antwort.success);
      },
      /** Wunschliste schmal über `/api/draft` (Bug „Save-Konflikt“, 19.11.); der Client übernimmt danach den Serverstand. */
      wunsch: async (playerId: string, an: boolean, eintrag: Record<string, unknown>) => {
        const antwort = await sendeNeustartfest("wunschliste", { playerId, an, eintrag });
        if (!antwort.success && !istStandKonflikt(antwort.error)) meldung("w", "Merkliste", fehlerText(antwort.error));
        return Boolean(antwort.success);
      },
      /** Eigene Reihenfolge der Merkliste (ändert nichts am Draft). */
      wunschReihenfolge: async (reihenfolge: string[]) => {
        const antwort = await sendeNeustartfest("wunsch_reihenfolge", { reihenfolge });
        if (!antwort.success && !istStandKonflikt(antwort.error)) meldung("w", "Wunschliste", fehlerText(antwort.error));
        return Boolean(antwort.success);
      },
      /** Draft am Stück mit Wunschliste: die KI pickt normal, am eigenen Zug nimmt der Server von oben. */
      wunschStart: async () => {
        setPausiert(false);
        setVor(false);
        setTempo((alt) => (alt === 0 ? 1 : alt));
        await kiSchrittRef.current;
        const antwort = await sendeStandfest("wunsch_lauf", { an: true });
        if (antwort.success) {
          setZeig(null);
          setHintergrund(true);
        } else if (!istStandKonflikt(antwort.error)) meldung("w", "Draft am Stück", fehlerText(antwort.error));
        return Boolean(antwort.success);
      },
      wunschStopp: async () => {
        // Erst die Pause, sonst stieße die Seite nach dem Anhalten selbst wieder einen Lauf an.
        immerVorGestartet.current = null;
        setVor(false);
        setTempo(0);
        setPausiert(true);
        const antwort = await sendeNeustartfest("wunsch_lauf", { an: false });
        if (antwort.success) meldung("", "Angehalten", "Der Draft wartet auf dich.");
        else if (!istStandKonflikt(antwort.error)) meldung("w", "Anhalten", fehlerText(antwort.error));
        return Boolean(antwort.success);
      },
      auslassen: async () => {
        const antwort = await sende("auslassen");
        if (antwort.success) meldung("", "Pick ausgelassen", "Dein Team ist in dieser Runde übersprungen.");
        else if (!istStandKonflikt(antwort.error)) meldung("w", "Auslassen nicht möglich", fehlerText(antwort.error));
      },
      fertig: async () => {
        const antwort = await sendeStandfest("fertig");
        if (antwort.success) meldung("g", "Du bist fertig", "Dein Team pickt nicht mehr.");
        else if (!istStandKonflikt(antwort.error)) meldung("w", "Fertig melden nicht möglich", fehlerText(antwort.error));
        return Boolean(antwort.success);
      },
      autoPick: async (an: boolean, zielTeamId?: string) => {
        const antwort = await sendeNeustartfest("auto_pick", { an, ...(zielTeamId ? { zielTeamId } : {}) });
        if (!antwort.success) {
          if (!istStandKonflikt(antwort.error)) meldung("w", "Auto-Pick", fehlerText(antwort.error));
          return;
        }
        const mein = antwort.ansicht?.mein;
        if (!an || zielTeamId || mein?.status !== "nachzug") return;
        // Im Nachzug füllt der GM in einem Zug und schaltet sich wieder ab; das muss man sehen.
        if (antwort.ansicht?.status !== "nachzug") meldung("g", "Auto-Pick", "Sobald die KI fertig ist, füllt dein GM deine Pflichtplätze.");
        else if (mein.kader >= (antwort.ansicht?.regeln.minKader ?? 0)) meldung("g", "Auto-Pick", `Dein GM hat die Pflichtplätze gefüllt: ${mein.kader} Spieler im Kader.`);
        else meldung("w", "Auto-Pick", `Dein GM findet nichts Bezahlbares mehr. Es fehlen noch ${(antwort.ansicht?.regeln.minKader ?? 0) - mein.kader} Pflichtplätze.`);
      },
      ueberspringen: async (variante: "A" | "B") => {
        const antwort = await sendeStandfest("ueberspringen", { variante });
        if (!antwort.success) {
          if (!istStandKonflikt(antwort.error)) meldung("w", "Überspringen nicht möglich", fehlerText(antwort.error));
          return false;
        }
        // Überspringen hebt eine Pause auf, sonst bliebe der Auto-Draft (B) stehen.
        setPausiert(false);
        if (variante === "A") {
          const lauf = await sendeStandfest("ki_hintergrund", { schnell: true });
          if (lauf.success) {
            setHintergrund(true);
            meldung("g", "KI pickt fertig", "Danach wählst du ohne Reihenfolge aus dem Rest.");
          } else if (!istStandKonflikt(lauf.error)) meldung("w", "KI-Lauf", fehlerText(lauf.error));
        } else meldung("g", "Auto-Draft", "Dein GM pickt an deinem Platz in der Reihenfolge.");
        return true;
      },
      /** VORRECHNEN (24.12.): sagt dem Server, wer gerade ausgewählt ist (`null`: aufhören). Still und ohne `busy`. */
      vorrechnen: (playerId: string | null) => {
        if (!saveId || !teamId) return;
        const koerper = baueDraftPostKoerper({ saveId, teamId, aktion: "vorrechnen", stand: ansichtRef.current?.stand, roomContext: roomRef.current, extra: playerId ? { playerId } : {} });
        // `keepalive`: auch beim Schließen der Seite ankommen. Ein Fehler ist egal, dann rechnet der echte Lauf.
        void postDraft(koerper, true).catch(() => undefined);
      },
      kiHintergrund: async (leise = false) => {
        // Haiku-Lauf 23.12.: schnelles Klicken (Knopf, Leertaste) schickte je Klick denselben Anstoß, alle bis auf den ersten
        // endeten als 409 in der Konsole. Solange einer unterwegs ist, reicht er für alle.
        if (hintergrundAnstossRef.current) return true;
        hintergrundAnstossRef.current = true;
        setAngestossen(true);
        // Bugsuche 23.12.: ging der Anstoß raus, während ein `ki_schritt` rechnete, trug er den Stand von davor → 409.
        await kiSchrittRef.current;
        const lauf = await sendeNeustartfest("ki_hintergrund", { schnell: true }).finally(() => {
          hintergrundAnstossRef.current = false;
        });
        if (lauf.success) {
          // Fix 19.12. (Chris): „Vor zu meinem Pick“ liess den zuletzt aufgedeckten KI-Pick (Giants) stehen, „Am Zug“ zeigte ihn
          // weiter und die drei Vorschläge für den eigenen Pick kamen nie. Der Hintergrundlauf überholt jede Aufdeckung.
          setZeig(null);
          setHintergrund(true);
        } else if (!leise && !istStandKonflikt(lauf.error)) meldung("w", "KI-Lauf", fehlerText(lauf.error));
        setAngestossen(false);
        return Boolean(lauf.success);
      },
      /** Nur Gastgeber (die Route prüft es): Draft → fertig, offene Teams „abgebrochen“. Danach zurück ins Spiel. */
      abbrechen: async () => {
        const antwort = await sende("abbrechen");
        if (antwort.success) meldung("", "Draft abgebrochen", "Teams unter dem Mindestkader bekommen eine Warnung.");
        else if (!istStandKonflikt(antwort.error)) meldung("w", "Abbrechen nicht möglich", fehlerText(antwort.error));
        return Boolean(antwort.success);
      },
    }),
    [sende, sendeStandfest, sendeNeustartfest, meldung, laufzeitFragen, saveId, teamId],
  );

  // „Immer vorspulen“: sobald nach dem eigenen Pick wieder die KI dran ist, ohne weiteren Klick bis zum nächsten Menschen. Pause (Tempo 0)
  // hält an. Je Stand nur ein Anstoß, damit ein gescheiterter Lauf nicht im Kreis neu startet.
  const vorspulenFaellig = immerVor && tempo > 0 && kannTakten && !busy;
  useEffect(() => {
    if (!vorspulenFaellig || immerVorGestartet.current === stand) return;
    immerVorGestartet.current = stand;
    void aktionen.kiHintergrund(true);
  }, [vorspulenFaellig, stand, aktionen]);

  // Ohne `sende`: kein Sperren der Knöpfe, während der Server noch am Schub rechnet.
  const halteAn = useCallback(() => {
    if (!saveId || !teamId) return;
    void postDraft(baueDraftPostKoerper({ saveId, teamId, aktion: "ki_anhalten", stand: ansichtRef.current?.stand, roomContext: roomRef.current, extra: {} })).catch(() => undefined);
  }, [saveId, teamId]);

  /** Schalter „Immer vorspulen“. Aus hält einen laufenden Vorlauf nach seinem aktuellen Schub an. */
  const setImmerVor = useCallback(
    (an: boolean) => {
      immerVorGestartet.current = null;
      setImmerVorZustand(an);
      if (merkSchluessel) schreibeMerker(merkSchluessel, an);
      if (an) setTempo((alt) => (alt === 0 ? 1 : alt));
      else halteAn();
    },
    [merkSchluessel, halteAn],
  );

  /** Pause: kein neuer Anstoß, ein laufender Vorlauf hält nach seinem aktuellen Schub. */
  const pausiere = useCallback(() => {
    immerVorGestartet.current = null;
    setVor(false);
    setTempo(0);
    setPausiert(true);
    // Immer senden: die Antwort auf den Anstoß kann noch unterwegs sein, obwohl der Server schon rechnet.
    halteAn();
  }, [halteAn]);

  return {
    ansicht,
    schnellerPick,
    geladen,
    hintergrund,
    angestossen,
    immerVor,
    setImmerVor,
    pausiere,
    pausiert,
    fortschritt,
    tempo,
    setTempo,
    vor,
    setVor,
    busy,
    zeig,
    meldungen,
    meldung,
    lade,
    aktionen,
    taktet,
  };
}
