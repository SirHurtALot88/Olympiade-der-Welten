"use client";

import type { KiStufe } from "@/lib/resolve/ki-stufen";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { DelegationBereich, DelegationStufe, GameMode } from "@/lib/data/olyDataTypes";
import { DEFAULT_ACTIVE_OWNER_ID, FRANKY_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { DELEGATION_STUFEN, defaultDelegationStufeForOwner, RAMONA_OWNER_ID, type DelegationTeamWahl } from "@/lib/foundation/team-delegation";
import type { NewGamePresetId, NewGameSetupApplyResult, NewGameSetupPreview } from "@/lib/game/new-game-setup-service";
import { formatRoomWriteErrorCode } from "@/lib/room/parse-room-write-context";
import { TEAM_COUNT_TOTAL, type LeagueTier } from "@/lib/season/league-split";

import { klubKlick, teamIdsVon, zaehleBesitz, type KlubBesitz, type MenschWer, type Wer } from "./start-modern-model";

/**
 * ZUSTAND DES ANLEGE-WEGS (Mockup "Neues Spiel"). Ein Aufruf-Ort fuer `/api/new-game` (Vorschau wie Anlegen laufen durch
 * `rufeApi`), damit beide garantiert dieselbe Eingabe sehen. Geschrieben wird nur ueber diese Route, dort laufen die Pruefungen.
 */

export type Schnellwahl = "solo" | "online" | "frei";

export const ONLINE_CHRIS_KLUBS = ["P-S", "D-P", "M-M", "V-W"];
export const ONLINE_FRANKY_KLUBS = ["M-S", "P-C", "C-S", "G-G"];

type ApiAntwort = {
  preview?: NewGameSetupPreview;
  result?: NewGameSetupApplyResult;
  error?: string;
};

const BESITZER_ID: Record<MenschWer, string> = { chris: DEFAULT_ACTIVE_OWNER_ID, franky: FRANKY_OWNER_ID, ramona: RAMONA_OWNER_ID };

export type NeuesSpielZustand = ReturnType<typeof useNeuesSpiel>;

function gleich(a: string[], b: string[]) {
  return a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");
}

export function useNeuesSpiel(opts: { onAngelegt: (r: NewGameSetupApplyResult) => void; /** Trockenlauf (Klubs, Regelstand) erst laden, wenn die Ansicht gebraucht wird. */ laden: boolean }) {
  // Einmal je Besuch gewürfelt: Vorschau und Anlegen ziehen damit dieselben General Manager.
  const [gmSaat] = useState(() => `gm-${Math.random().toString(36).slice(2, 10)}`);
  const [modus, setModusRoh] = useState<GameMode>("battle");
  const [name, setNameRoh] = useState("");
  const [sandbox, setSandboxRoh] = useState(false);
  const [nebelAus, setNebelAusRoh] = useState(false);
  const [kiStufe, setKiStufe] = useState<KiStufe>("blutzoll");
  const [schnell, setSchnell] = useState<Schnellwahl>("frei");
  const [besitz, setBesitz] = useState<KlubBesitz>({});
  const [ligaOverride, setLigaOverride] = useState<Record<string, LeagueTier> | null>(null);
  const [pinsel, setPinsel] = useState<Wer>("chris");
  // Wahl je Klub (31.12.); Schluessel "wer:teamId", damit ein umverteilter Klub nicht die Wahl des Vorgaengers erbt.
  const [teamWahl, setTeamWahl] = useState<Record<string, DelegationTeamWahl>>({});
  const wahlFuer = useCallback(
    (wer: MenschWer, teamId: string): DelegationTeamWahl =>
      teamWahl[`${wer}:${teamId}`] ?? { stufe: defaultDelegationStufeForOwner(BESITZER_ID[wer]) },
    [teamWahl],
  );
  // Zu Beginn zugeklappt: rechts braucht der Klub-Steckbrief den Platz (23.12.).
  /** Klub, dessen Bereiche aufgeklappt sind. */
  const [offen, setOffen] = useState<string | null>(null);
  const [vorschau, setVorschau] = useState<NewGameSetupPreview | null>(null);
  /** Schluessel der Eingabe, zu der `vorschau` gehoert. */
  const [vorschauSchluessel, setVorschauSchluessel] = useState<string | null>(null);
  const [explizitGeprueft, setExplizitGeprueft] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [hinweis, setHinweis] = useState<string | null>(null);
  const [angelegt, setAngelegt] = useState<NewGameSetupApplyResult | null>(null);
  /** Meldung „Bitte wähle ein Team“: nach „Anlegen“ oder „Setup prüfen“ ohne eigenen Klub. */
  const [teamFehlt, setTeamFehlt] = useState(false);
  const [basisGeladen, setBasisGeladen] = useState(false);
  const laufNr = useRef(0);

  const presetId: NewGamePresetId = useMemo(() => {
    const c = teamIdsVon(besitz, "chris");
    const f = teamIdsVon(besitz, "franky");
    const r = teamIdsVon(besitz, "ramona");
    if (schnell === "solo" && c.length === 1 && f.length === 0 && r.length === 0) return "solo_1";
    if (schnell === "online" && gleich(c, ONLINE_CHRIS_KLUBS) && gleich(f, ONLINE_FRANKY_KLUBS) && r.length === 0) return "online_4v4";
    return "custom";
  }, [besitz, schnell]);

  const nutzlast = useMemo(() => {
    const ramona = teamIdsVon(besitz, "ramona");
    return {
      presetId,
      gameMode: modus,
      chrisTeamIds: teamIdsVon(besitz, "chris"),
      frankyTeamIds: teamIdsVon(besitz, "franky"),
      ...(ramona.length > 0 ? { ramonaTeamIds: ramona } : {}),
      ...(modus === "battle" && ligaOverride ? { leagueByTeamId: ligaOverride } : {}),
      delegationByTeam: Object.fromEntries(
        (["chris", "franky", "ramona"] as const).flatMap((wer) => teamIdsVon(besitz, wer).map((id) => [id, wahlFuer(wer, id)] as const)),
      ),
      scoutingNebelAus: nebelAus,
      ...(kiStufe !== "blutzoll" ? { kiStufe } : {}),
      sandbox,
      saveName: name.trim() || undefined,
      gmSaat,
    };
  }, [besitz, gmSaat, kiStufe, ligaOverride, modus, nebelAus, name, presetId, sandbox, wahlFuer]);
  const schluessel = useMemo(() => JSON.stringify(nutzlast), [nutzlast]);

  const rufeApi = useCallback(
    async (dryRun: boolean, confirmToken: string | null): Promise<ApiAntwort> => {
      const response = await fetch("/api/new-game", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...nutzlast, dryRun, confirmToken: dryRun ? null : confirmToken }),
      });
      return (await response.json()) as ApiAntwort;
    },
    [nutzlast],
  );

  /**
   * Stille Vorschau: holt Klubs, Startkassen und Regelstand, ohne die Pruefung zu "bestehen". Neu bei Modus und Liga-Verteilung,
   * denn das Rangziel des Vorstands (Steckbrief) haengt an der Liga. Die Klubwahl selbst aendert nichts an diesen Angaben.
   */
  const zielSchluessel = JSON.stringify([modus, ligaOverride]);
  const [vorschauZielSchluessel, setVorschauZielSchluessel] = useState<string | null>(null);
  const letzterZielSchluessel = useRef<string | null>(null);
  useEffect(() => {
    if (!opts.laden) return;
    if (letzterZielSchluessel.current === zielSchluessel) return;
    letzterZielSchluessel.current = zielSchluessel;
    const nr = ++laufNr.current;
    void (async () => {
      try {
        const antwort = await rufeApi(true, null);
        if (nr !== laufNr.current) return;
        if (antwort.preview) {
          setVorschau(antwort.preview);
          setVorschauZielSchluessel(zielSchluessel);
          setVorschauSchluessel(null);
          setBasisGeladen(true);
        }
      } catch {
        if (nr === laufNr.current) setFehler("Die Klubliste konnte nicht geladen werden.");
      }
    })();
    // Absicht: nur bei Wechsel von Modus oder Liga-Verteilung neu lesen, nicht bei jeder Klubwahl.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zielSchluessel, opts.laden]);

  const verwirfPruefung = useCallback(() => {
    setExplizitGeprueft(false);
    setVorschauSchluessel(null);
    setFehler(null);
    setHinweis(null);
  }, []);

  const setModus = (m: GameMode) => {
    setModusRoh(m);
    setLigaOverride(null);
    verwirfPruefung();
  };
  const setName = (n: string) => {
    setNameRoh(n);
    verwirfPruefung();
  };
  const setSandbox = (v: boolean) => {
    setSandboxRoh(v);
    verwirfPruefung();
  };
  const setNebelAus = (v: boolean) => {
    setNebelAusRoh(v);
    verwirfPruefung();
  };
  const setStufe = (wer: MenschWer, teamId: string, stufe: DelegationStufe) => {
    // Neue Stufe setzt die Einzelschalter zurueck, wie ein Klick auf die Stufe in den Einstellungen.
    setTeamWahl((alt) => ({ ...alt, [`${wer}:${teamId}`]: { stufe } }));
    verwirfPruefung();
  };
  const schalteBereich = (wer: MenschWer, teamId: string, bereich: DelegationBereich) => {
    const { stufe, bereiche } = wahlFuer(wer, teamId);
    const naechste = (bereiche?.[bereich] ?? DELEGATION_STUFEN[stufe][bereich]) === "ki" ? "selbst" : "ki";
    setTeamWahl((alt) => ({ ...alt, [`${wer}:${teamId}`]: { stufe, bereiche: { ...bereiche, [bereich]: naechste } } }));
    verwirfPruefung();
  };

  function klick(teamId: string) {
    const { besitz: neu, grund } = klubKlick(besitz, teamId, pinsel);
    if (grund) {
      setHinweis(grund);
      return;
    }
    setBesitz(neu);
    // "Solo 1 Team" bleibt stehen, solange hoechstens Chris' eines Team verteilt ist.
    const nochSolo = zaehleBesitz(neu, "chris") <= 1 && zaehleBesitz(neu, "franky") === 0 && zaehleBesitz(neu, "ramona") === 0;
    setSchnell((alt) => (alt === "solo" && nochSolo ? "solo" : "frei"));
    verwirfPruefung();
  }

  function ligaWechseln(teamId: string) {
    const aktuell: Record<string, LeagueTier> = ligaOverride ?? vorschau?.ligaByTeamId ?? {};
    const vorher = aktuell[teamId] ?? "liga1";
    setLigaOverride({ ...aktuell, [teamId]: vorher === "liga2" ? "liga1" : "liga2" });
    verwirfPruefung();
  }

  function waehleSchnell(s: Schnellwahl) {
    setSchnell(s);
    // Kein Klub ist vorgegeben (24.12.): nur eine schon getroffene Wahl von genau einem Team bleibt.
    if (s === "solo") {
      const ids = teamIdsVon(besitz, "chris");
      setBesitz(ids.length === 1 ? { [ids[0]!]: "chris" } : {});
      setPinsel("chris");
    }
    if (s === "online") {
      setBesitz({
        ...Object.fromEntries(ONLINE_CHRIS_KLUBS.map((id) => [id, "chris" as Wer])),
        ...Object.fromEntries(ONLINE_FRANKY_KLUBS.map((id) => [id, "franky" as Wer])),
      });
    }
    verwirfPruefung();
  }

  /** Nur die Oberflaeche verlangt hier die Wahl; der Server-Weg (Skripte, Messlaeufe) bleibt, wie er ist. */
  function ohneTeam() {
    if (teamIdsVon(besitz, "chris").length > 0) return false;
    setTeamFehlt(true);
    return true;
  }

  async function pruefe(): Promise<NewGameSetupPreview | null> {
    if (busy || ohneTeam()) return null;
    setBusy(true);
    setFehler(null);
    setHinweis(null);
    const nr = ++laufNr.current;
    try {
      const antwort = await rufeApi(true, null);
      if (nr !== laufNr.current) return null;
      if (antwort.error || !antwort.preview) {
        setFehler(formatRoomWriteErrorCode(antwort.error) ?? "Das Setup konnte nicht geprüft werden.");
        return null;
      }
      setVorschau(antwort.preview);
      setVorschauZielSchluessel(zielSchluessel);
      setVorschauSchluessel(schluessel);
      setExplizitGeprueft(true);
      return antwort.preview;
    } catch {
      setFehler("Das Setup konnte nicht geladen werden.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  /** Ein Klick: prueft zuerst (wenn noetig) und legt dann an. Ohne eigenen Klub kommt die Meldung, mit Blockern passiert nichts. */
  async function lege() {
    if (busy || ohneTeam()) return;
    let p = vorschauSchluessel === schluessel && explizitGeprueft ? vorschau : null;
    if (!p) p = await pruefe();
    if (!p || p.blockers.length > 0) return;
    setBusy(true);
    setFehler(null);
    try {
      const antwort = await rufeApi(false, p.confirmToken);
      if (antwort.error || !antwort.result?.save.saveId) {
        setFehler(formatRoomWriteErrorCode(antwort.error) ?? "Das neue Spiel konnte nicht angelegt werden.");
        return;
      }
      setAngelegt(antwort.result);
      opts.onAngelegt(antwort.result);
    } catch {
      setFehler("Das neue Spiel konnte nicht angelegt werden.");
    } finally {
      setBusy(false);
    }
  }

  const zahlen = {
    chris: zaehleBesitz(besitz, "chris"),
    franky: zaehleBesitz(besitz, "franky"),
    ramona: zaehleBesitz(besitz, "ramona"),
  };
  const gesamt = vorschau?.teams.length ?? TEAM_COUNT_TOTAL;
  const ki = gesamt - zahlen.chris - zahlen.franky - zahlen.ramona;
  const geprueft = explizitGeprueft && vorschauSchluessel === schluessel && vorschau != null && vorschau.blockers.length === 0;

  return {
    modus,
    name,
    sandbox,
    nebelAus,
    kiStufe,
    setKiStufe,
    schnell,
    besitz,
    ligaOverride,
    pinsel,
    wahlFuer,
    offen,
    vorschau,
    /** Die gezeigte Vorschau gehoert noch zu einem anderen Modus oder einer anderen Liga-Verteilung. */
    vorschauVeraltet: vorschau != null && vorschauZielSchluessel !== zielSchluessel,
    busy,
    fehler,
    hinweis,
    angelegt,
    basisGeladen,
    geprueft,
    explizitGeprueft,
    zahlen,
    ki,
    gesamt,
    setModus,
    setName,
    setSandbox,
    setNebelAus,
    setStufe,
    schalteBereich,
    setPinsel,
    setOffen,
    klick,
    ligaWechseln,
    waehleSchnell,
    pruefe,
    lege,
    schliesseBlatt: () => setAngelegt(null),
    teamFehlt,
    schliesseTeamFehlt: () => {
      setTeamFehlt(false);
      setPinsel("chris");
    },
  };
}
