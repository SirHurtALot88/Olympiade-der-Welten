"use client";

/**
 * AUSRUESTUNG › AUSRUESTEN (Phase 2, Schritt 2 „Seiten“, 06.12.). Vorlage: public/mockups/ausruestung-phase2-modern-06-12.html
 * (?ansicht=ausruesten), von Chris am 06.12. freigegeben („Empfehlungen ok, bau das“). Der Reiter „Lager“ geht hier auf (Entscheidung 8).
 *
 * Kader links (Plaetze, Aufschlag je Disziplin des naechsten Spieltags, sortierbar), Spieler in der Mitte (zwei Plaetze, gesperrter
 * Verbrauchsplatz, Vorschau-Leiste, zwoelf Attribute, Eignung je Disziplin), Lager rechts (nach Nutzen fuer den gewaehlten Spieler).
 *
 * ALLE ZAHLEN kommen aus `lib/ausruestung/ausruestung-seite-modell.ts`, das `ausruestungWirkung` (Spielstand) und `wirkungAusTeilen` /
 * `legeAn` (Vorschau) liest: dieselbe Funktion, die die Arena bucht. Die Seite rechnet nichts selbst.
 *
 * Mehrspieler: `teamId` ist das AKTIVE Team (`activeManagerTeamId`); geschrieben wird nur dort und nur ueber `onAktion` (POST
 * /api/ausruestung, Besitzpruefung auf dem Server). Fremde Teams sind lesbar: nur Getragenes, das Lager bleibt verdeckt.
 */
import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import { useEffect, useMemo, useState, type CSSProperties, type DragEvent } from "react";

import { getStaticPortraitUrl } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import type { AusruestungAktion } from "@/lib/ausruestung/ausruestung-aktionen";
import { affixZeile, materialBildPfad } from "@/lib/ausruestung/ausruestung-anzeige";
import { FAMILIE_BY_ID, LAGER_PLAETZE, MATERIAL_LABEL, SELTENHEIT_LABEL } from "@/lib/ausruestung/ausruestung-katalog";
import { traegerVon } from "@/lib/ausruestung/ausruestung-ausruesten";
import { leseTeam } from "@/lib/ausruestung/ausruestung-lager";
import { ausruestungRegelFuer, naechsterOffenerSpieltag } from "@/lib/ausruestung/ausruestung-regel";
import { ausruestungWirkung, wirkungAusTeilen } from "@/lib/ausruestung/ausruestung-wirkung";
import {
  attributZeilen,
  berechneVorschau,
  deltaText,
  eignungZeilen,
  grundSatz,
  kaderZeilen,
  lagerZeilen,
  platzTeile,
  rueckgaengigBefehle,
  seitenSperrgrund,
  tagDisziplinen,
  zerlegenTeile,
  type KaderZeile,
  type TagDisziplin,
} from "@/lib/ausruestung/ausruestung-seite-modell";
import type { Affix, Teil } from "@/lib/ausruestung/ausruestung-typen";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { TeilIcon, MiniTeil, SELTENHEIT_FARBE } from "@/app/foundation/ausruestung/TeilIcon";

import "./ruhm-truhen.css";
import "./ausruesten-ansicht.css";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";

export type AusruestenAktionFn = (input: AusruestungAktion) => Promise<{ ok: boolean; reason: string | null; meldung: string }>;

const KLASSEN_FARBE: Record<string, string> = { pow: "ausr2-pow", spe: "ausr2-spe", men: "ausr2-men", soc: "ausr2-soc" };

const achseVon = (p: { coreStats?: { pow?: number; spe?: number; men?: number; soc?: number } } | undefined | null): string => {
  const c = p?.coreStats;
  if (!c) return "";
  const beste = (["pow", "spe", "men", "soc"] as const).reduce((a, k) => ((c[k] ?? 0) > (c[a] ?? 0) ? k : a), "pow" as "pow" | "spe" | "men" | "soc");
  return KLASSEN_FARBE[beste] ?? "";
};

const z1 = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ton = (x: number) => (x > 0.0001 ? "plus" : x < -0.0001 ? "minus" : "null");

/** Affix-Zeilen eines Teils als Text mit Plus gruen und Minus rot. */
function AffixText({ affixe, trenner = "zeilen" }: { affixe: readonly Affix[]; trenner?: "zeilen" | "punkt" }) {
  const teile = affixe.map((a, i) => {
    const z = affixZeile(a);
    return (
      <span key={i} className="ausr2-affix">
        <b>{z.text}</b>
        {z.malus ? <b className="ausr2-m"> {z.malus}</b> : null}
        {z.nur ? <small> {z.nur}</small> : null}
      </span>
    );
  });
  if (trenner === "punkt") return <>{teile.flatMap((t, i) => (i === 0 ? [t] : [<span key={`p${i}`}> · </span>, t]))}</>;
  return <>{teile.map((t, i) => (i === 0 ? t : [<br key={`b${i}`} />, t]))}</>;
}

function DChip({ d, wert, blass }: { d: TagDisziplin; wert: number; blass?: boolean }) {
  return (
    <span className={`ausr2-dchip ${d.farbe ? KLASSEN_FARBE[d.farbe] : ""}`} style={blass ? { opacity: 0.5 } : undefined} title={`${d.name}: ${deltaText(wert)} Eignung`}>
      <i />
      {d.kurz} <b className={ton(wert)}>{deltaText(wert)}</b>
    </span>
  );
}

export type AusruestenAnsichtProps = {
  gameState: GameState;
  /** Aktives Team des Managers (`activeManagerTeamId`); nur dort darf geschrieben werden. */
  teamId: string;
  onAktion?: AusruestenAktionFn;
  kannVerwalten?: boolean;
};

type SortSchluessel = "n" | "pl" | "d0" | "d1";

export default function AusruestenAnsicht({ gameState, teamId, onAktion, kannVerwalten = true }: AusruestenAnsichtProps) {
  const [ansehenId, setAnsehenId] = useState<string>(teamId);
  const [spielerWahl, setSpielerWahl] = useState<string | null>(null);
  const [wahlTeilId, setWahlTeilId] = useState<string | null>(null);
  const [zielPlatz, setZielPlatz] = useState<0 | 1 | null>(null);
  const [filter, setFilter] = useState<"lager" | "alle">("lager");
  const [blickWahl, setBlickWahl] = useState<string | null>(null);
  const [sort, setSort] = useState<{ k: SortSchluessel; r: 1 | -1 }>({ k: "d0", r: -1 });
  const [meldung, setMeldung] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [ziehTeilId, setZiehTeilId] = useState<string | null>(null);
  const [ueberPlatz, setUeberPlatz] = useState<0 | 1 | null>(null);
  const [ueberKader, setUeberKader] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ belegung: Record<string, [string | null, string | null]> } | null>(null);

  const eigen = ansehenId === teamId;
  const tag = naechsterOffenerSpieltag(gameState);
  const regel = useMemo(() => ausruestungRegelFuer(gameState, tag), [gameState, tag]);
  const bremse = gameState.ausruestung?.bremse === true;
  const wirkungAn = regel.besitz && regel.wirkung === "attribute" && !bremse;
  const sperre = eigen ? seitenSperrgrund(gameState, teamId) : null;
  const darf = Boolean(onAktion && kannVerwalten && eigen && wirkungAn && !sperre);
  // Ablegen und Zerlegen haengen nur am Besitz und der Sperre (nach einem Rueckweg „besitz“ klebt nichts fest).
  const sperreAb = eigen ? seitenSperrgrund(gameState, teamId, process.env, { nurBesitz: true }) : null;
  const darfAb = Boolean(onAktion && kannVerwalten && eigen && regel.besitz && !bremse && !sperreAb);

  const teamName = (id: string) => gameState.teams.find((t) => t.teamId === id)?.name ?? id;
  const fremdeMitTeilen = Object.keys(gameState.ausruestung?.offen ?? {}).filter((id) => id !== teamId && gameState.teams.some((t) => t.teamId === id));
  const hatTeamDaten = eigen ? Boolean(gameState.ausruestung?.teams?.[teamId]) || true : Boolean(gameState.ausruestung?.offen?.[ansehenId]);

  const disz = useMemo(() => tagDisziplinen(gameState, ansehenId, tag, { ohneAufstellung: !eigen }), [gameState, ansehenId, tag, eigen]);
  // Leere Einsatzliste: „aufgestellt“ ist dann nur die Prognose nach Eignung, und so heißt es auch.
  const voraussichtlich = eigen && disz.length > 0 && !disz[0]!.ausEinsatzliste;
  const kader = useMemo(() => kaderZeilen(gameState, ansehenId, disz, tag), [gameState, ansehenId, disz, tag]);
  const team = eigen ? leseTeam(gameState, teamId) : null;
  const delegiertKi = eigen && isBereichDelegiert(gameState.seasonState?.teamControlSettings?.[teamId], "ausruestung");

  const sortiert = useMemo(() => {
    const wert = (z: KaderZeile) =>
      sort.k === "n" ? z.name : sort.k === "pl" ? z.plaetze.filter(Boolean).length : sort.k === "d0" ? z.jeDisziplin[0]?.delta ?? 0 : z.jeDisziplin[1]?.delta ?? 0;
    return [...kader].sort((a, b) => {
      const x = wert(a);
      const y = wert(b);
      const c = typeof x === "string" ? x.localeCompare(y as string, "de") : (x as number) - (y as number);
      return c * sort.r || b.imEinsatz - a.imEinsatz || Number(Boolean(b.aufgestelltIn)) - Number(Boolean(a.aufgestelltIn)) || a.name.localeCompare(b.name, "de");
    });
  }, [kader, sort]);

  const spielerId = (spielerWahl && kader.some((z) => z.playerId === spielerWahl) ? spielerWahl : null) ?? sortiert[0]?.playerId ?? null;
  const spieler = spielerId ? gameState.players.find((p) => p.id === spielerId) ?? null : null;
  const spielerZeile = kader.find((z) => z.playerId === spielerId) ?? null;
  const blick = blickWahl && disz.some((d) => d.id === blickWahl) ? blickWahl : disz.find((d) => spielerZeile?.jeDisziplin.find((j) => j.disziplinId === d.id)?.aufgestellt)?.id ?? disz[0]?.id ?? null;

  /* ---- Auswahl: Teil im Lager oder Getragenes ---- */
  const alleTeile: Teil[] = useMemo(() => {
    if (!team) return [];
    return [...team.lager.flatMap((p) => (p.art === "teil" ? [p.teil] : [])), ...(team.getragen ?? [])];
  }, [team]);
  const wahlTeil = wahlTeilId ? alleTeile.find((t) => t.id === wahlTeilId) ?? null : null;
  const wahlTraeger = wahlTeil && team ? traegerVon(team, wahlTeil.id) : null;
  const plaetze = spielerId ? platzTeile(gameState, ansehenId, spielerId, tag) : ([null, null] as const);
  const ersterFreier: 0 | 1 = plaetze[0] ? (plaetze[1] ? 0 : 1) : 0;

  const vorschau = useMemo(() => {
    if (!eigen || !wahlTeil || !spielerId || !team) return null;
    const traegtSelbst = wahlTraeger && wahlTraeger.playerId === spielerId;
    if (traegtSelbst && (zielPlatz == null || zielPlatz === wahlTraeger.platz)) {
      return berechneVorschau(gameState, teamId, spielerId, wahlTeil.id, wahlTraeger.platz, disz, { ablegen: true, matchdayId: tag });
    }
    return berechneVorschau(gameState, teamId, spielerId, wahlTeil.id, zielPlatz ?? ersterFreier, disz, { matchdayId: tag });
  }, [eigen, wahlTeil, wahlTraeger, spielerId, team, zielPlatz, ersterFreier, gameState, teamId, disz, tag]);

  const lager = useMemo(
    () => (eigen ? lagerZeilen(gameState, teamId, spielerId, disz, filter === "alle", tag) : []),
    [eigen, gameState, teamId, spielerId, disz, filter, tag],
  );
  const materialien = team ? team.lager.flatMap((p) => (p.art === "material" ? [p.stapel] : [])) : [];

  const standFuerAnzeige = vorschau && !vorschau.grund ? vorschau.stand : null;
  const wirkungBlick = spielerId && blick ? ausruestungWirkung(standFuerAnzeige ?? gameState, ansehenId, spielerId, blick, tag) : null;
  const attribute = spielerId && blick && wirkungBlick ? attributZeilen(gameState, spielerId, blick, wirkungBlick) : [];
  const eignung = spielerId ? eignungZeilen(gameState, ansehenId, spielerId, disz, standFuerAnzeige, tag) : [];

  /* ---- Aktionen ---- */
  const fuehreAus = async (eingabe: AusruestungAktion) => {
    if (!onAktion || busy) return;
    setBusy(true);
    const belegungVorher = JSON.parse(JSON.stringify(team?.belegung ?? {})) as Record<string, [string | null, string | null]>;
    try {
      const r = await onAktion(eingabe);
      setMeldung({ text: r.ok ? r.meldung || "Erledigt." : grundSatz(r.reason, r.meldung || "Das ging nicht."), ok: r.ok });
      if (r.ok) {
        // Zerlegtes kommt nicht zurueck: dann gibt es nichts rueckgaengig zu machen.
        setUndo(eingabe.aktion === "zerlegen" ? null : { belegung: belegungVorher });
        setWahlTeilId(null);
        setZielPlatz(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const macheRueckgaengig = async () => {
    if (!onAktion || busy || !undo || !team) return;
    const befehle = rueckgaengigBefehle(undo.belegung, team.belegung ?? {});
    setBusy(true);
    try {
      for (const b of befehle) {
        const r = await onAktion(b);
        if (!r.ok) {
          setMeldung({ text: grundSatz(r.reason, r.meldung || "Rückgängig ging nicht ganz."), ok: false });
          return;
        }
      }
      setMeldung({ text: "Letzte Aktion rückgängig gemacht.", ok: true });
      setUndo(null);
      setWahlTeilId(null);
      setZielPlatz(null);
    } finally {
      setBusy(false);
    }
  };

  const klickSort = (k: SortSchluessel) => setSort((s) => (s.k === k ? { k, r: (s.r * -1) as 1 | -1 } : { k, r: k === "n" ? 1 : -1 }));
  const kopfKnopf = (k: SortSchluessel, text: string, links = false) => (
    <button type="button" className={`${links ? "ausr2-li " : ""}${sort.k === k ? "ausr2-an" : ""}`} onClick={() => klickSort(k)} aria-label={`Nach ${text} sortieren`}>
      {text}
      {sort.k === k ? (sort.r < 0 ? " ▾" : " ▴") : ""}
    </button>
  );

  const klickPlatz = (i: 0 | 1) => {
    if (!spielerId) return;
    if (wahlTeil) {
      setZielPlatz(i);
      return;
    }
    const t = plaetze[i];
    if (t && eigen) {
      setWahlTeilId(t.id);
      setZielPlatz(i);
    }
  };

  /* ---- Pfeil hoch/runter blaettert durch den Kader (nicht in Eingabefeldern, nicht mit Umschalt/Strg/Alt) ---- */
  const blaettere = (schritt: -1 | 1) => {
    if (sortiert.length === 0) return;
    const i = sortiert.findIndex((z) => z.playerId === spielerId);
    const n = sortiert[Math.min(sortiert.length - 1, Math.max(0, (i < 0 ? 0 : i) + schritt))];
    if (n) {
      setSpielerWahl(n.playerId);
      setZielPlatz(null);
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "ArrowUp" && e.key !== "ArrowDown") || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      const t = e.target;
      if (t instanceof HTMLElement && (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.isContentEditable)) return;
      e.preventDefault();
      blaettere(e.key === "ArrowUp" ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ---- Ziehen und Ablegen: dieselbe Aktion wie der Klick-Weg (`anlegen`), Server prueft Besitz ---- */
  const ziehTeil = ziehTeilId ? alleTeile.find((t) => t.id === ziehTeilId) ?? null : null;
  const dropPruefung = useMemo(() => {
    if (!ziehTeilId || !spielerId || ueberPlatz == null || !eigen) return null;
    return berechneVorschau(gameState, teamId, spielerId, ziehTeilId, ueberPlatz, disz, { matchdayId: tag });
  }, [ziehTeilId, spielerId, ueberPlatz, eigen, gameState, teamId, disz, tag]);
  const dropGrund = (): string | null => {
    if (!darf) return "Ausrüsten ist gerade gesperrt.";
    return dropPruefung?.grundText ?? null;
  };
  const ziehStart = (e: DragEvent, teilId: string) => {
    if (!darf || busy) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData("text/ausruestung-teil-id", teilId);
    e.dataTransfer.effectAllowed = "move";
    setZiehTeilId(teilId);
    setWahlTeilId(teilId);
  };
  const ziehEnde = () => {
    setZiehTeilId(null);
    setUeberPlatz(null);
    setUeberKader(null);
  };
  const platzDropProps = (i: 0 | 1) => ({
    onDragOver: (e: DragEvent) => {
      if (!ziehTeilId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = dropGrund() ? "none" : "move";
    },
    onDragEnter: (e: DragEvent) => {
      if (!ziehTeilId) return;
      e.preventDefault();
      setUeberPlatz(i);
      setZielPlatz(i);
    },
    onDragLeave: (e: DragEvent) => {
      if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) setUeberPlatz((u) => (u === i ? null : u));
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/ausruestung-teil-id") || ziehTeilId;
      const grund = dropGrund();
      ziehEnde();
      if (!id || !spielerId) return;
      if (grund) {
        setMeldung({ text: grund, ok: false });
        return;
      }
      void fuehreAus({ aktion: "anlegen", teilId: id, spielerId, platz: i });
    },
  });
  const kaderDropProps = (zeile: KaderZeile) => ({
    onDragOver: (e: DragEvent) => {
      if (!ziehTeilId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = darf ? "move" : "none";
    },
    onDragEnter: () => ziehTeilId && setUeberKader(zeile.playerId),
    onDragLeave: (e: DragEvent) => {
      if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) setUeberKader((u) => (u === zeile.playerId ? null : u));
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/ausruestung-teil-id") || ziehTeilId;
      ziehEnde();
      if (!id) return;
      setSpielerWahl(zeile.playerId);
      const frei: 0 | 1 = zeile.plaetze[0] ? (zeile.plaetze[1] ? 0 : 1) : 0;
      const v = berechneVorschau(gameState, teamId, zeile.playerId, id, frei, disz, { matchdayId: tag });
      if (!darf || !v || v.grund) {
        setMeldung({ text: !darf ? "Ausrüsten ist gerade gesperrt." : v?.grundText ?? "Das ging nicht.", ok: false });
        return;
      }
      void fuehreAus({ aktion: "anlegen", teilId: id, spielerId: zeile.playerId, platz: frei });
    },
  });
  /** Zustand des Platzes waehrend des Ziehens: Klasse und Hinweiszeile. */
  const dropZustand = (i: 0 | 1) => {
    if (!ziehTeilId) return { klasse: "", text: null as string | null };
    if (ueberPlatz !== i) return { klasse: darf ? " ausr2-dropbereit" : "", text: null };
    const g = dropGrund();
    return g ? { klasse: " ausr2-drop-nein", text: g } : { klasse: " ausr2-drop-ok", text: dropPruefung?.art === "tauschen" ? `Tauscht mit ${dropPruefung.altTeil?.name ?? "dem Teil"}` : dropPruefung?.art === "umhaengen" ? `Hängt um von ${dropPruefung.vonSpielerName ?? "einem anderen Spieler"}` : "Hier ablegen zum Anlegen" };
  };

  const aufgestelltIn = (i: number) => (spielerZeile?.jeDisziplin[i]?.aufgestellt ? true : false);
  const platzTextKopf = spielerZeile?.aufgestelltIn ? `${voraussichtlich ? "voraussichtlich" : "aufgestellt"} ${disz.find((d) => d.id === spielerZeile.aufgestelltIn)?.name ?? ""}` : `${voraussichtlich ? "voraussichtlich " : ""}Bank am nächsten Spieltag`;

  /* ---------- Teile-Karte eines Platzes ---------- */
  const platzKarte = (i: 0 | 1) => {
    const trage = plaetze[i];
    const geist = vorschau && !vorschau.grund && vorschau.art !== "ablegen" && vorschau.platz === i ? vorschau.teil : null;
    const zeige = geist ?? trage;
    const ab = vorschau && vorschau.art === "ablegen" && vorschau.platz === i;
    const dz = dropZustand(i);
    const dropHinweis = dz.text ? <span className="ausr2-drophinweis" role="status" data-testid={`drop-hinweis-${i}`}>{dz.text}</span> : null;
    if (!zeige) {
      return (
        <div key={i} className={`ausr2-slot ausr2-frei${dz.klasse}`} {...platzDropProps(i)} role="button" tabIndex={0} onClick={() => klickPlatz(i)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && klickPlatz(i)} data-testid={`platz-${i}`}>
          <span className="ausr2-ort">
            Platz {i + 1}
            <span className="sp" />
            frei
          </span>
          <span className="ausr2-plusk">+</span>
          {dropHinweis}
          <p>{wahlTeil ? "Hier anlegen" : eigen ? "Teil im Lager wählen, dann hier klicken" : "nichts angelegt"}</p>
        </div>
      );
    }
    return (
      <div
        key={i}
        className={`ausr2-slot ausr2-an${geist ? " ausr2-vor" : ""}${wahlTeilId && zeige.id === wahlTeilId ? " ausr2-gew" : ""}${dz.klasse}`}
        {...platzDropProps(i)}
        style={{ "--sf": SELTENHEIT_FARBE[zeige.seltenheit], ...(ab ? { opacity: 0.55 } : {}) } as CSSProperties}
        role="button"
        tabIndex={0}
        onClick={() => klickPlatz(i)}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && klickPlatz(i)}
        data-testid={`platz-${i}`}
      >
        <span className="ausr2-ort">
          Platz {i + 1}
          <span className="sp" />
          {geist ? "" : SELTENHEIT_LABEL[zeige.seltenheit]}
        </span>
        <span className="ausr2-was">
          <TeilIcon familie={zeige.familie} seltenheit={zeige.seltenheit} />
          <span>
            <b>{zeige.name}</b>
            <small>
              {FAMILIE_BY_ID[zeige.familie].name}
              {geist && trage ? ` · statt ${trage.name}` : ""}
            </small>
          </span>
        </span>
        <span className="ausr2-affl">
          <AffixText affixe={zeige.affixe} />
        </span>
        {dropHinweis}
        <span className="ausr2-heute">
          {disz.map((d, k) => {
            const nur = wirkungAusTeilenFuer(gameState, zeige, d.id, tag);
            return <DChip key={d.id} d={d} wert={nur} blass={!aufgestelltIn(k)} />;
          })}
        </span>
      </div>
    );
  };

  /* ---------- Vorschau-Leiste ---------- */
  const vorschauLeiste = (() => {
    if (!eigen) {
      return (
        <div className="ausr2-vorschau" data-testid="vorschau-leiste">
          <span className="ausr2-txt">
            <span>
              <b style={{ font: "600 calc(1.5 * var(--u)) var(--zahl)", color: "var(--tinte)" }}><TeamLink id={ansehenId}>{teamName(ansehenId)}</TeamLink></b>
            </span>
            <span>Nur ansehen: von fremden Teams ist das Getragene offen, das Lager bleibt verdeckt.</span>
          </span>
        </div>
      );
    }
    if (!vorschau || !wahlTeil) {
      return (
        <div className="ausr2-vorschau" data-testid="vorschau-leiste">
          <span className="ausr2-txt">
            <span>
              <b style={{ font: "600 calc(1.5 * var(--u)) var(--zahl)", color: "var(--tinte)" }}>So geht es</b>
            </span>
            <span className="ausr2-umbruch">Teil im Lager anklicken zeigt den Vergleich vorher und nachher; zieh es auf einen Platz oder Spieler, um es anzulegen. Pfeil hoch/runter blättert durch die Spieler. Platz anklicken legt an, tauscht oder wählt ein getragenes Teil zum Ablegen. Gesperrt wird erst mit „Abgeben“ der Einsatzliste, Speichern genügt nicht.</span>
          </span>
        </div>
      );
    }
    const dch = vorschau.jeDisziplin.map((j, k) => <DChip key={j.disziplinId} d={disz[k]!} wert={j.nachher - j.vorher} blass={!j.aufgestellt} />);
    const sf = { "--sf": SELTENHEIT_FARBE[wahlTeil.seltenheit] } as CSSProperties;
    const zerlegen = (
      <button
        type="button"
        className="btn klein weg"
        disabled={!darfAb || busy}
        title={`Zerlegen: +${zerlegenTeile(wahlTeil)} Teile, das Teil ist weg`}
        onClick={() => void fuehreAus({ aktion: "zerlegen", teilId: wahlTeil.id })}
        data-testid="knopf-zerlegen"
      >
        Zerlegen +{zerlegenTeile(wahlTeil)}
      </button>
    );
    if (vorschau.art === "ablegen") {
      return (
        <div className="ausr2-vorschau ausr2-an" style={sf} data-testid="vorschau-leiste">
          <span className="ausr2-txt">
            <b>{wahlTeil.name}</b>
            <span>
              {vorschau.grundText ? <em>{vorschau.grundText}</em> : <>Getragen auf Platz {vorschau.platz + 1}. <em>Ablegen</em> legt es zurück ins Lager ({team!.lager.length} von {LAGER_PLAETZE}).</>}
            </span>
          </span>
          {dch}
          <button
            type="button"
            className="btn weg"
            disabled={!darfAb || busy || Boolean(vorschau.grund)}
            onClick={() => void fuehreAus({ aktion: "ablegen", spielerId: spielerId!, platz: vorschau.platz })}
            data-testid="knopf-ablegen"
          >
            Ablegen
          </button>
          {zerlegen}
          <button type="button" className="btn klein" onClick={() => { setWahlTeilId(null); setZielPlatz(null); }}>
            Schließen
          </button>
        </div>
      );
    }
    const text = vorschau.grundText ? (
      <em>Geht nicht: {vorschau.grundText}</em>
    ) : (
      <>
        {vorschau.vonSpielerName ? <>Trägt gerade <em>{vorschau.vonSpielerName}</em>, wird umgehängt. </> : null}
        {vorschau.altTeil ? <>Tauscht auf Platz {vorschau.platz + 1} mit {vorschau.altTeil.name}.</> : <>Kommt auf den freien Platz {vorschau.platz + 1}.</>}
      </>
    );
    const knopf = vorschau.art === "umhaengen" ? "Umhängen" : vorschau.art === "tauschen" ? "Tauschen" : "Anlegen";
    return (
      <div className="ausr2-vorschau ausr2-an" style={sf} data-testid="vorschau-leiste" data-grund={vorschau.grund ?? ""}>
        <span className="ausr2-txt">
          <b>{wahlTeil.name}</b>
          <span className="ausr2-umbruch">{text}</span>
        </span>
        {dch}
        <button
          type="button"
          className="btn ja"
          disabled={!darf || busy || Boolean(vorschau.grund)}
          onClick={() => void fuehreAus({ aktion: "anlegen", teilId: wahlTeil.id, spielerId: spielerId!, platz: vorschau.platz })}
          data-testid="knopf-anlegen"
        >
          {knopf}
        </button>
        {wahlTraeger ? null : zerlegen}
      </div>
    );
  })();

  const rolle = spieler ? <><KlassenFarbTag className={spieler.className} mitAchse={false} /> · {spieler.race}</> : null;

  if (!hatTeamDaten || !spielerId || !spieler || !spielerZeile) {
    return (
      <div className="rr-work ausruesten ausr2-leer" data-testid="ausruesten-ansicht">
        <section className="pan">
          <div className="kb">Kein Kader gefunden.</div>
        </section>
      </div>
    );
  }

  return (
    <div className="rr-work ausruesten" data-testid="ausruesten-ansicht" data-team={ansehenId} data-eigen={eigen ? "ja" : "nein"}>
      {/* ---------- Kader ---------- */}
      <section className="pan" aria-label="Kader">
        <div className="pk">
          <h2>Kader</h2>
          <span className="sp" />
          {fremdeMitTeilen.length > 0 ? (
            <select className="ausr2-wahl" value={ansehenId} onChange={(e) => { setAnsehenId(e.target.value); setSpielerWahl(null); setWahlTeilId(null); setZielPlatz(null); }} aria-label="Team ansehen" data-testid="team-ansehen">
              <option value={teamId}>{teamName(teamId)} (mein Team)</option>
              {fremdeMitTeilen.map((id) => (
                <option key={id} value={id}>
                  {teamName(id)} (ansehen)
                </option>
              ))}
            </select>
          ) : (
            <span className="hin">Wirkung am Spieltag · Spalte anklicken sortiert</span>
          )}
        </div>
        <div className="ausr2-tl">
          <div className="ausr2-th ausr2-kad">
            {kopfKnopf("n", "Spieler", true)}
            {kopfKnopf("pl", "Plätze")}
            {disz[0] ? kopfKnopf("d0", disz[0].kurz) : <span />}
            {disz[1] ? kopfKnopf("d1", disz[1].kurz) : <span />}
          </div>
          {sortiert.map((z) => {
            const p = gameState.players.find((x) => x.id === z.playerId);
            const bild = getStaticPortraitUrl(z.playerId) ?? p?.portraitUrl ?? p?.portraitPath ?? null;
            return (
              <button
                key={z.playerId}
                type="button"
                className={`ausr2-tz ausr2-kad ${achseVon(p)}${z.playerId === spielerId ? " ausr2-gew" : ""}${ueberKader === z.playerId ? " ausr2-drop-ok" : ""}`}
                {...kaderDropProps(z)}
                onClick={() => { setSpielerWahl(z.playerId); setZielPlatz(null); }}
                data-testid={`kader-${z.playerId}`}
                aria-pressed={z.playerId === spielerId}
              >
                <span className="ausr2-wer">
                  <SpielerBildLink id={z.playerId}>
                    {bild ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={bild} alt="" loading="lazy" />
                    ) : (
                      <span className="ausr2-ohnebild" />
                    )}
                  </SpielerBildLink>
                  <span>
                    <b><SpielerLink id={z.playerId} als="span">{z.name}</SpielerLink></b>
                    <small>
                      <u><KlassenFarbTag className={z.klasse} mitAchse={false} /></u> · {z.aufgestelltIn ? <em>{voraussichtlich ? "voraussichtlich" : "aufgestellt"} {disz.find((d) => d.id === z.aufgestelltIn)?.name}</em> : eigen ? (voraussichtlich ? "wohl Bank" : "Bank") : ""}
                    </small>
                  </span>
                </span>
                <span className="ausr2-mini">
                  <MiniTeil teil={z.plaetze[0]} />
                  <MiniTeil teil={z.plaetze[1]} />
                  <i className="ausr2-rund" title="Verbrauchsplatz (noch gesperrt)" />
                </span>
                {z.jeDisziplin.map((j) => (
                  <span key={j.disziplinId} className={`ausr2-z t ${ton(j.delta)}${j.aufgestellt ? "" : " ausr2-bank"}`}>
                    {deltaText(j.delta)}
                  </span>
                ))}
              </button>
            );
          })}
        </div>
        <div className="kf">
          <span>Eckig: Ausrüstung · rund: Verbrauchsplatz (gesperrt)</span>
          <span className="sp" />
          <span>{voraussichtlich ? "blass = voraussichtlich nicht im Einsatz" : "blass = nicht aufgestellt"}</span>
        </div>
      </section>

      {/* ---------- Spieler ---------- */}
      <section className={`pan ${achseVon(spieler)}`} aria-label="Spieler" data-testid="spieler-mitte">
        <div className="pk">
          <h2><SpielerLink id={spieler.id}>{spieler.name}</SpielerLink></h2>
          <span className="hin">{rolle}</span>
          <span className="sp" />
          <span className="ausr2-blaettern" role="group" aria-label="Spieler blättern">
            <button type="button" className="btn klein" onClick={() => blaettere(-1)} aria-label="Vorheriger Spieler (Pfeil hoch)" title="Vorheriger Spieler (Pfeil hoch)" data-testid="spieler-zurueck">▲</button>
            <button type="button" className="btn klein" onClick={() => blaettere(1)} aria-label="Nächster Spieler (Pfeil runter)" title="Nächster Spieler (Pfeil runter)" data-testid="spieler-weiter">▼</button>
          </span>
          <span className="hin">
            {plaetze.filter(Boolean).length} von 2 Plätzen · höchstens ein Teil je Familie
          </span>
        </div>
        <div className="ausr2-puppe">
          {platzKarte(0)}
          <div className="ausr2-mitte">
            {getStaticPortraitUrl(spieler.id) ?? spieler.portraitUrl ?? spieler.portraitPath ? (
              <SpielerBildLink id={spieler.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={(getStaticPortraitUrl(spieler.id) ?? spieler.portraitUrl ?? spieler.portraitPath) as string} alt="" />
              </SpielerBildLink>
            ) : null}
            <div className="ausr2-nm">
              <SpielerLink id={spieler.id}>{spieler.name}</SpielerLink>
              <small>
                <u><KlassenFarbTag className={spieler.className} mitAchse={false} /></u> · {platzTextKopf}
              </small>
            </div>
          </div>
          {platzKarte(1)}
        </div>
        <div className="ausr2-verb" data-testid="verbrauchsplatz">
          <i />
          <span>
            <b>Platz 3 · Verbrauch</b> (Trank, Schleifstein, Einweg-Teile): noch gesperrt
          </span>
        </div>
        {eigen && sperre ? (
          <div className="ausr2-hinweis ausr2-warn" role="status" data-testid="sperr-hinweis" data-grund={sperre}>
            {grundSatz(sperre)}
          </div>
        ) : null}
        {eigen && !wirkungAn ? (
          <div className="ausr2-hinweis" role="status" data-testid="wirkung-aus-hinweis">
            Ausrüsten wirkt in diesem Spielstand noch nicht: die Regel gilt erst ab dem nächsten Spieltag nach dem Einschalten.
          </div>
        ) : null}
        {vorschauLeiste}
        <div className="ausr2-wirk">
          <div className="ausr2-kasten">
            <header>
              <span className="gk">Attribute in {blick ? disz.find((d) => d.id === blick)?.name ?? eignung.find((e) => e.disziplinId === blick)?.name : ""}</span>
              <span className="sp" />
              <small>Wert · Ausrüstung · Gewicht</small>
            </header>
            {attribute.map((a) => (
              <div key={a.attribut} className={`ausr2-att${a.delta ? " ausr2-hat" : ""}${a.gewicht ? "" : " ausr2-null"}`}>
                <span>{a.label}</span>
                <span className="ausr2-bahn">
                  <i style={{ width: `${Math.min(a.wert, 100)}%` }} />
                  {a.delta > 0 ? <u style={{ left: `${Math.min(a.wert, 100)}%`, width: `${Math.min(a.delta, 100 - Math.min(a.wert, 100))}%` }} /> : null}
                  {a.delta < 0 ? <u className="ausr2-m" style={{ left: `${Math.max(0, a.wert + a.delta)}%`, width: `${-a.delta}%` }} /> : null}
                </span>
                <b className="t">{a.wert}</b>
                <strong className={`t ${a.delta > 0 ? "plus" : a.delta < 0 ? "minus" : "null"}`}>{a.delta ? `${a.delta > 0 ? "+" : "−"}${Math.abs(a.delta)}` : ""}</strong>
                <em className="t">{a.gewicht} %</em>
              </div>
            ))}
          </div>
          <div className={`ausr2-kasten ausr2-eig${standFuerAnzeige ? " ausr2-mitv" : ""}`}>
            <header>
              <span className="gk">Eignung je Disziplin</span>
              <span className="sp" />
              <small>Zeile anklicken: Attribute dieser Disziplin</small>
            </header>
            <div className="ausr2-th">
              <span className="ausr2-li">Disziplin</span>
              <span>Eignung</span>
              <span>Ausrüst.</span>
              {standFuerAnzeige ? <span style={{ color: "var(--acht)" }}>Vorschau</span> : null}
              <span>Wert</span>
            </div>
            {eignung.map((e) => (
              <div
                key={e.disziplinId}
                className={`ausr2-tz ${e.farbe ? KLASSEN_FARBE[e.farbe] : ""}${blick === e.disziplinId ? " ausr2-blick" : ""}`}
                role="button"
                tabIndex={0}
                onClick={() => setBlickWahl(e.disziplinId)}
                onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && setBlickWahl(e.disziplinId)}
                data-testid={`eignung-${e.disziplinId}`}
              >
                <span className="ausr2-li ausr2-dn">
                  <i />
                  <b>{e.name}</b>
                  {e.tagIndex != null ? <small title={voraussichtlich ? "Die Einsatzliste ist noch leer: das ist nur die Prognose nach Eignung." : undefined}>{voraussichtlich ? (e.aufgestellt ? "WOHL EINSATZ" : "WOHL BANK") : e.aufgestellt ? "EINSATZ" : "BANK"}</small> : null}
                </span>
                <span className="ausr2-z t" style={{ color: "var(--leise)" }}>{z1(e.basis)}</span>
                <span className={`ausr2-z t ${ton(e.delta)}`}>{deltaText(e.delta)}</span>
                {standFuerAnzeige && e.nachher != null ? (
                  <span className={`ausr2-vd t ${ton(e.nachher - e.delta)}`}>
                    {deltaText(e.nachher)}
                    <small>{e.nachher === e.delta ? "" : `(${deltaText(e.nachher - e.delta)})`}</small>
                  </span>
                ) : null}
                <span className="ausr2-su t">
                  {z1(e.basis + (e.nachher ?? e.delta))}
                  {e.gedeckelt ? <small style={{ fontSize: "calc(1.1 * var(--u))", color: "var(--acht)" }}> Deckel</small> : null}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Lager ---------- */}
      <section className="pan" aria-label="Lager">
        <div className="pk">
          <h2>Lager</h2>
          {team ? <span className="hin">{team.lager.length} von {LAGER_PLAETZE} Plätzen</span> : null}
          <span className="sp" />
          {eigen ? (
            <span className="seg" role="group" aria-label="Lager oder alle Teile">
              <button type="button" aria-pressed={filter === "lager"} onClick={() => setFilter("lager")}>
                Lager
              </button>
              <button type="button" aria-pressed={filter === "alle"} onClick={() => setFilter("alle")}>
                Alle Teile
              </button>
            </span>
          ) : null}
        </div>
        {eigen ? (
          <>
            <div className="ausr2-autoz">
              <button
                type="button"
                className="btn ja"
                disabled={!darf || busy}
                title="Dieselbe Regel wie die KI: jedes Teil an den aufgestellten (bei leerer Einsatzliste: den voraussichtlich aufgestellten) Spieler, bei dem es am Spieltag am meisten bringt. Füllt nur freie Plätze, was du gesetzt hast, bleibt."
                onClick={() => void fuehreAus({ aktion: "auto_ausruesten" })}
                data-testid="knopf-auto"
              >
                Automatisch ausrüsten
              </button>
              <button type="button" className="btn klein" disabled={!onAktion || busy || !undo || !kannVerwalten} onClick={() => void macheRueckgaengig()} data-testid="knopf-rueckgaengig">
                Rückgängig
              </button>
            </div>
            {delegiertKi ? (
              <div className="ausr2-hinweis" role="status" data-testid="ki-hinweis">
                Die KI rüstet für dich aus (Bereich „Ausrüstung“ ist auf Voll KI): nach jedem Spieltag füllt sie freie Plätze. Was du hier setzt, bleibt.
              </div>
            ) : null}
            {meldung ? (
              <div className={`ausr2-hinweis ${meldung.ok ? "ausr2-ok" : "ausr2-warn"}`} role="status" data-testid="meldung">
                {meldung.text}
              </div>
            ) : null}
            <div className="ausr2-tl">
              {lager.length === 0 ? <div className="ausr2-leertext">Kein Teil im Lager. Truhen gibt es für Ruhm.</div> : null}
              {lager.map((o) => (
                <div
                  key={o.teil.id}
                  className={`ausr2-lz${wahlTeilId === o.teil.id ? " ausr2-gew" : ""}${ziehTeilId === o.teil.id ? " ausr2-zieht" : ""}${darf ? " ausr2-ziehbar" : ""}`}
                  style={{ "--sf": SELTENHEIT_FARBE[o.teil.seltenheit] } as CSSProperties}
                  role="button"
                  tabIndex={0}
                  draggable={darf && !busy}
                  onDragStart={(e) => ziehStart(e, o.teil.id)}
                  onDragEnd={ziehEnde}
                  aria-pressed={wahlTeilId === o.teil.id}
                  onClick={() => {
                    setWahlTeilId(wahlTeilId === o.teil.id ? null : o.teil.id);
                    setZielPlatz(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setWahlTeilId(wahlTeilId === o.teil.id ? null : o.teil.id);
                      setZielPlatz(null);
                    }
                  }}
                  data-testid={`lager-${o.teil.id}`}
                >
                  <TeilIcon familie={o.teil.familie} seltenheit={o.teil.seltenheit} />
                  <span style={{ minWidth: 0 }}>
                    <b className="ausr2-nm">{o.teil.name}</b>
                    <span className="ausr2-affl" style={{ display: "block" }}>
                      <AffixText affixe={o.teil.affixe} trenner="punkt" />
                    </span>
                    <span className="ausr2-tr2">
                      {SELTENHEIT_LABEL[o.teil.seltenheit].toUpperCase()} · {FAMILIE_BY_ID[o.teil.familie].name.toUpperCase()}
                      {o.traeger ? <> · <em>TRÄGT {o.traeger.name.toUpperCase()}</em></> : null}
                      {o.familieBlockiert && !o.traeger ? <> · <em>FAMILIE BELEGT</em></> : null}
                    </span>
                  </span>
                  <span className="ausr2-wert">
                    {disz.map((d, k) => (
                      <DChip key={d.id} d={d} wert={o.jeDisziplin[k] ?? 0} blass={!aufgestelltFuer(spielerZeile, d.id)} />
                    ))}
                  </span>
                </div>
              ))}
              {filter === "lager"
                ? materialien.map((m) => (
                    <div key={m.material} className="ausr2-lz ausr2-mat">
                      <span className="ausr2-ico ausr2-mat" style={{ "--sf": "#e8dcc0" } as CSSProperties}>
                        {materialBildPfad(m.material) ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={materialBildPfad(m.material) ?? undefined} alt="" />
                        ) : (
                          `×${m.anzahl}`
                        )}
                      </span>
                      <span>
                        <b className="ausr2-nm" style={{ color: "var(--tinte)" }}>
                          {materialName(m.material)}
                          {materialBildPfad(m.material) ? ` ×${m.anzahl}` : ""}
                        </b>
                        <span className="ausr2-tr2">MATERIAL · STAPEL BIS 10 · FÜR DIE SCHMIEDE</span>
                      </span>
                      <span />
                    </div>
                  ))
                : null}
            </div>
            <div className="ausr2-teilef">
              <span>
                <strong className="t" data-testid="teile-zaehler">{team?.teile ?? 0}</strong>
                <span className="gk">Teile</span>
              </span>
              <p>
                Die Zahlen rechts gelten <b>für {spieler.name}</b> am nächsten Spieltag. Zerlegen bringt <b>1 / 2 / 4 / 8 Teile</b>. Teile setzt du ein, um eine Truhe aufzuwerten (8 oder 16).
              </p>
            </div>
          </>
        ) : (
          <div className="ausr2-leertext" data-testid="fremd-lager-verdeckt">
            Das Lager von {teamName(ansehenId)} bleibt verdeckt. Sichtbar ist nur, was die Spieler tragen.
          </div>
        )}
      </section>
    </div>
  );
}

function aufgestelltFuer(z: KaderZeile | null, disziplinId: string): boolean {
  return z?.jeDisziplin.find((j) => j.disziplinId === disziplinId)?.aufgestellt ?? false;
}

const materialName = (m: string) => (MATERIAL_LABEL as Record<string, string>)[m] ?? m;

/** Aufschlag EINES Teils allein in einer Disziplin (mit Deckel und Regler der Regel): die Zahl auf den Chips im Platz. */
function wirkungAusTeilenFuer(gameState: GameState, teil: Teil, disziplinId: string, tag: string | null): number {
  return wirkungAusTeilen([teil], disziplinId, ausruestungRegelFuer(gameState, tag), false, matrixStandFuer(gameState)).eignungDelta;
}
