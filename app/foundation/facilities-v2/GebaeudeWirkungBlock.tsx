"use client";

/**
 * WIRKUNG AUF DEN EIGENEN KADER (24.12., Gesamtpaket Scheibe 5): was die nächste Stufe bringt, oben im Blatt und als Zeile auf der Karte.
 *
 * Trainingsgebäude rechnet der Server (`/api/facilities/wirkung`, `lib/facilities/gebaeude-wirkung.ts`); Fanshop und Marketing-Zentrale
 * (`gebaeudeErtrag`), Reha und Scouting-Büro kommen aus denselben Funktionen wie die Buchung. Erklärungen stehen nur im Hover, die Karte bleibt kurz.
 */
import { useEffect, useMemo, useState } from "react";

import type { GameState } from "@/lib/data/olyDataTypes";
import { getRecoveryFlatBonusAtLevel } from "@/lib/facilities/facility-effects";
import { gebaeudeErtrag } from "@/lib/facilities/gebaeude-ertrag";
import { istTrainingsgebaeude, type GebaeudeWirkung, type GebaeudeWirkungAntwort, type TrainingsgebaeudeId } from "@/lib/facilities/gebaeude-wirkung";
import type { FacilityId, SpecialistWingVariant } from "@/lib/facilities/facility-catalog";
import { BASE_MATCHDAY_RECOVERY } from "@/lib/fatigue/fatigue-injury-service";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { scoutKraftJeSpieltag } from "@/lib/scouting/scout-kraft";
import { rehaMinderungPct } from "@/lib/verletzung/verletzungs-reha";

import type { FacilityRowView } from "@/app/foundation/facilities-v2/facilities-v2-types";

export type WirkungStand = { status: "laden" } | { status: "fehler" } | { status: "da"; antwort: GebaeudeWirkungAntwort };

export type WirkungQuelle = {
  /** `null`: nicht rechnen (fremdes Team, Ansicht ohne Spielstand). */
  saveId: string | null;
  teamId: string;
  gameState: GameState;
  variante: SpecialistWingVariant;
};

const zahl = (v: number, st = 1) => v.toLocaleString("de-DE", { minimumFractionDigits: st, maximumFractionDigits: st });
/** „+2,4“ bzw. „−0,3“, winzige Reste als 0. */
export const punkte = (v: number) => (Math.abs(v) < 0.05 ? "±0" : `${v > 0 ? "+" : "−"}${zahl(Math.abs(v))}`);

export function kaderLeer(gameState: GameState, teamId: string): boolean {
  return !gameState.rosters.some((r) => r.teamId === teamId);
}

/** Ändert sich, sobald sich am Kader, an den Trainingseinstellungen, an den Gebäuden oder am Spieltag etwas ändert. */
function standVon(gameState: GameState, teamId: string, rows: readonly FacilityRowView[]): string {
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const spieler = gameState.players
    .filter((p) => imKader.has(p.id))
    .map((p) => `${p.id}:${p.trainingMode ?? ""}:${p.trainingsZiel?.disziplinId ?? ""}:${p.trainingsZiel?.weg ?? ""}`)
    .join(",");
  const bauten = rows.filter((r) => istTrainingsgebaeude(r.id)).map((r) => `${r.id}${r.level}/${Math.round(r.conditionPct)}`).join(",");
  return `${gameState.saveVersion ?? 0}|${gameState.season.id}|${gameState.matchdayState?.matchdayId ?? ""}|${bauten}|${spieler}`;
}

/** Holt die Wirkung für die genannten Trainingsgebäude, eines nach dem anderen. */
export function useGebaeudeWirkung(quelle: WirkungQuelle, rows: readonly FacilityRowView[], ids: readonly FacilityId[]): Partial<Record<TrainingsgebaeudeId, WirkungStand>> {
  const { saveId, teamId, gameState, variante } = quelle;
  const stand = useMemo(() => standVon(gameState, teamId, rows), [gameState, teamId, rows]);
  const leer = kaderLeer(gameState, teamId);
  const basis = saveId && !leer ? `${saveId}|${teamId}|${stand}` : null;
  const [werte, setWerte] = useState<Record<string, WirkungStand>>({});
  const schluessel = (id: TrainingsgebaeudeId) => `${basis}|${id}|${id === "specialist_wing" ? variante : ""}`;
  const gefragt = ids.filter((id): id is TrainingsgebaeudeId => istTrainingsgebaeude(id));
  const offen = basis ? gefragt.map(schluessel).join(";") : "";

  useEffect(() => {
    if (!basis || !saveId) return;
    const abbruch = new AbortController();
    void (async () => {
      for (const id of gefragt) {
        const key = schluessel(id);
        if (werte[key]?.status === "da") continue;
        const adresse = `/api/facilities/wirkung?${new URLSearchParams({ saveId, teamId, facilityId: id, ...(id === "specialist_wing" ? { variante } : {}) })}`;
        let ergebnis: WirkungStand;
        try {
          const antwort = await fetch(adresse, { signal: abbruch.signal });
          ergebnis = antwort.ok ? { status: "da", antwort: (await antwort.json()) as GebaeudeWirkungAntwort } : { status: "fehler" };
        } catch {
          if (abbruch.signal.aborted) return;
          ergebnis = { status: "fehler" };
        }
        setWerte((alt) => ({ ...alt, [key]: ergebnis }));
      }
    })();
    return () => abbruch.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `offen` fasst Stand, Gebäude und Variante zusammen; die Ergebnisse selbst sollen nicht neu anstoßen
  }, [offen]);

  const aus: Partial<Record<TrainingsgebaeudeId, WirkungStand>> = {};
  if (basis) for (const id of gefragt) aus[id] = werte[schluessel(id)] ?? { status: "laden" };
  return aus;
}

const HILFE_PUNKTE =
  "Gerechnet für deinen Kader mit dem heutigen Trainingsziel und der heutigen Intensität, eine ganze Saison, Gebäude in gutem Zustand. Punkte = Summe der zwölf Attribute je Spieler.";

function stufenKopf(w: Pick<GebaeudeWirkung, "von" | "bis">): string {
  return w.von === 0 && w.bis === 5 ? "Stufe 5 bringt deinem Kader" : `Stufe ${w.bis} bringt deinem Kader`;
}

function ohneText(ohne: GebaeudeWirkung["ohne"]): Array<{ grund: string; namen: string[] }> {
  const jeGrund = new Map<string, string[]>();
  for (const o of ohne) jeGrund.set(o.grund, [...(jeGrund.get(o.grund) ?? []), o.name]);
  return [...jeGrund].map(([grund, namen]) => ({ grund, namen })).sort((a, b) => b.namen.length - a.namen.length);
}

/** Kurze Zeile für die Gebäudekarte. */
export function WirkungZeile({ stand }: { stand: WirkungStand | undefined }) {
  if (!stand || stand.status === "fehler") return null;
  if (stand.status === "laden") return <small data-testid="gebaeude-wirkung-zeile">Wirkung wird gerechnet …</small>;
  const w = stand.antwort;
  if (w.kaderLeer) return null;
  return (
    <small data-testid="gebaeude-wirkung-zeile" title={HILFE_PUNKTE}>
      {stufenKopf(w)}: <b className={`bc-t ${w.kaderPunkte >= 0.05 ? "geb-wirk__plus" : ""}`}>{punkte(w.kaderPunkte)}</b> Punkte je Saison
    </small>
  );
}

function TrainingsBlock({ stand }: { stand: WirkungStand }) {
  if (stand.status === "laden") return <p className="geb-wirk__leise">Wirkung auf deinen Kader wird gerechnet …</p>;
  if (stand.status === "fehler") return <p className="geb-wirk__leise">Die Wirkung auf deinen Kader lässt sich gerade nicht rechnen.</p>;
  const w = stand.antwort;
  if (w.kaderLeer) return null;
  return (
    <>
      <div className="geb-wirk__kopf" title={HILFE_PUNKTE}>
        <small>{stufenKopf(w)}</small>
        <strong className={`bc-t ${w.kaderPunkte >= 0.05 ? "geb-wirk__plus" : ""}`} data-testid="gebaeude-wirkung-summe">
          {punkte(w.kaderPunkte)} <em>Punkte je Saison</em>
        </strong>
        <span>
          {w.betroffene.length} von {w.kaderGroesse} Spielern
        </span>
      </div>
      {w.betroffene.length > 0 ? (
        <ul className="geb-wirk__liste" data-testid="gebaeude-wirkung-spieler">
          {w.betroffene.map((s) => (
            <li key={s.playerId}>
              <span>{s.name}</span>
              <b className="bc-t">{punkte(s.punkte)}</b>
            </li>
          ))}
        </ul>
      ) : null}
      {w.vergleich ? (
        <p
          className="geb-wirk__vergleich"
          data-testid="gebaeude-wirkung-vergleich"
          title={`Dieselben Spieler, Stufe ${w.vergleich.stufe}, jedes Gebäude für sich allein gerechnet.${w.stapelAnteilPct != null ? ` Steht schon ein anderes Trainingsgebäude, zählt das stärkere ganz und jedes weitere nur zu ${w.stapelAnteilPct} %, darum kann oben weniger stehen.` : ""}`}
        >
          {w.nebenAnderen ? "Allein gebaut je Spieler: " : "Je betroffenem Spieler: "}<b className="bc-t">{punkte(w.vergleich.spezialJe)}</b>, Trainingszentrum <b className="bc-t">{punkte(w.vergleich.zentrumJe)}</b>
        </p>
      ) : null}
      {w.ohne.length > 0 ? (
        <p className="geb-wirk__ohne" data-testid="gebaeude-wirkung-ohne">
          Bekommen nichts:{" "}
          {ohneText(w.ohne).map((g, i) => (
            <span key={g.grund} title={g.namen.join(", ")}>
              {i > 0 ? " · " : ""}
              {g.grund} ({g.namen.length})
            </span>
          ))}
        </p>
      ) : null}
    </>
  );
}

const istGeldgebaeude = (id: FacilityId) => id === "fan_shop" || id === "marketing_center";

const geld = (v: number) => `${v < -0.05 ? "−" : ""}${zahl(Math.abs(v) < 0.05 ? 0 : Math.abs(v))} C`;
const nettoText = (v: number) => (Math.abs(v) < 0.05 ? "±0,0 C" : `${v > 0 ? "+" : "−"}${zahl(Math.abs(v))} C`);
const bezahltText = (saisons: number | null) => (saisons == null ? "bezahlt sich nicht" : `bezahlt nach ${zahl(saisons)} Saisons`);

/** Die Stufe, um die es geht: die nächste, auf der höchsten Stufe die jetzige. */
const zielStufe = (level: number) => Math.min(level + 1, 5);

function geldHilfe(row: FacilityRowView, e: ReturnType<typeof gebaeudeErtrag>): string {
  const quelle = row.id === "fan_shop" ? "deinen Fans" : "deiner Marke und deinen Stars";
  const schritt = row.level > 0 && row.level < 5 ? ` Nur dieser Ausbau: ${geld(e.schrittKosten)}, ${e.saisonsSchritt == null ? "bezahlt sich nicht" : `bezahlt nach ${zahl(e.saisonsSchritt)} Saisons`}.` : "";
  return `Gerechnet mit ${quelle} von heute, Gebäude in gutem Zustand. „Bezahlt“ meint alle Stufen zusammen (${geld(e.baukosten)} Baukosten).${schritt}`;
}

/** Kurze Zeile für die Karte eines Geldgebäudes. */
export function GeldZeile({ row, gameState, teamId }: { row: FacilityRowView; gameState: GameState; teamId: string }) {
  if (!istGeldgebaeude(row.id)) return null;
  const e = gebaeudeErtrag(gameState, teamId, row.id, zielStufe(row.level));
  return (
    <small data-testid="gebaeude-wirkung-zeile" title={geldHilfe(row, e)}>
      Stufe {e.stufe}: <b className={`bc-t ${e.netto >= 0.05 ? "geb-wirk__plus" : ""}`}>{nettoText(e.netto)}</b> netto je Saison
    </small>
  );
}

function GeldBlock({ row, gameState, teamId }: { row: FacilityRowView; gameState: GameState; teamId: string }) {
  const e = useMemo(() => gebaeudeErtrag(gameState, teamId, row.id, zielStufe(row.level)), [gameState, teamId, row.id, row.level]);
  return (
    <div className="geb-wirk" data-testid="gebaeude-wirkung" title={geldHilfe(row, e)}>
      <div className="geb-wirk__kopf">
        <small>Stufe {e.stufe} bringt dir</small>
        <strong className={`bc-t ${e.netto >= 0.05 ? "geb-wirk__plus" : ""}`} data-testid="gebaeude-wirkung-summe">
          {nettoText(e.netto)} <em>netto je Saison</em>
        </strong>
        <span>{bezahltText(e.saisonsBisBezahlt)}</span>
      </div>
      <p className="geb-wirk__leise">
        {geld(e.ertrag)} Einnahme, {geld(e.unterhalt)} Unterhalt
      </p>
    </div>
  );
}

function Wert({ label, vorher, nachher, hilfe }: { label: string; vorher: string; nachher: string; hilfe?: string }) {
  return (
    <div title={hilfe}>
      <small>{label}</small>
      <strong className="bc-t">
        <s>{vorher} →</s> {nachher}
      </strong>
    </div>
  );
}

/** Der Block oben im Reiter Ausbau. `null` für Gebäude ohne Wirkung auf den Kader. */
export default function GebaeudeWirkungBlock({
  row,
  gameState,
  teamId,
  stand,
}: {
  row: FacilityRowView;
  gameState: GameState;
  teamId: string;
  stand: WirkungStand | undefined;
}) {
  const bis = zielStufe(row.level);

  if (istGeldgebaeude(row.id)) return <GeldBlock row={row} gameState={gameState} teamId={teamId} />;

  if (istTrainingsgebaeude(row.id)) {
    if (kaderLeer(gameState, teamId)) {
      return (
        <div className="geb-wirk" data-testid="gebaeude-wirkung">
          <p className="geb-wirk__leise">Die Wirkung auf deinen Kader erscheint nach dem Draft.</p>
        </div>
      );
    }
    return stand ? (
      <div className="geb-wirk" data-testid="gebaeude-wirkung">
        <TrainingsBlock stand={stand} />
      </div>
    ) : null;
  }

  if (row.level >= 5) return null;

  if (row.id === "recovery_center") {
    const erholung = (stufe: number, zustand: number) => Math.round(BASE_MATCHDAY_RECOVERY + (getRecoveryFlatBonusAtLevel(stufe) * zustand) / 100);
    const minderung = (stufe: number, zustand: number) => {
      const pct = rehaMinderungPct(stufe, zustand);
      return pct > 0 ? `−${zahl(pct, 0)} %` : "keine Minderung";
    };
    return (
      <div className="geb-wirk geb-wirk--werte" data-testid="gebaeude-wirkung">
        <Wert label="Erholung je Spieltag" vorher={String(erholung(row.level, row.efficiencyPct))} nachher={String(erholung(bis, 100))} hilfe="Punkte Erschöpfung, die jeder Spieler je Spieltag abbaut." />
        {row.rehaAktiv ? (
          <Wert label="Verletzungen" vorher={minderung(row.level, row.efficiencyPct)} nachher={minderung(bis, 100)} hilfe="So viel seltener und so viel kürzer verletzen sich deine Spieler im Einsatz." />
        ) : null}
      </div>
    );
  }

  if (row.id === "scouting_office" && scoutKraftAktivFuer(gameState)) {
    return (
      <div className="geb-wirk geb-wirk--werte" data-testid="gebaeude-wirkung">
        <Wert
          label="Scoutpunkte je Spieltag"
          vorher={String(scoutKraftJeSpieltag(row.level))}
          nachher={String(scoutKraftJeSpieltag(bis))}
          hilfe="1 Punkt = 1 Prozent Wissen über einen Spieler."
        />
      </div>
    );
  }

  return null;
}
