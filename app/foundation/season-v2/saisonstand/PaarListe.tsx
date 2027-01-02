"use client";

/**
 * Die Paarungen eines Spieltags mit Plätzen, Wappen und den Kaderstärke-Balken. Saisonstand (rechte Spalte) und Startseite
 * („Nächstes Spiel“) zeichnen dieselbe Liste (Chris, 30.12.). Fremde Kader erscheinen nur als Rang (Scouting-Nebel).
 */
import type { ReactElement, ReactNode } from "react";

import { TipInhalt, Tz, Wappen } from "@/app/foundation/bestenliste/teile";
import { DIkon, RangKaestchen } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { ordnePaarungen, type Paarung, type PaarTeam } from "@/lib/season/saisonstand-liga-modell";
import { TeamLink } from "@/components/foundation/broadcast";

type PaarDisziplin = { id: string; name: string; kurz: string };

/** Das Schild „Kaderstärke“ samt Erklärung der Balken. */
export function BalkenSchild({ disziplinen: [d1, d2] }: { disziplinen: readonly PaarDisziplin[] }) {
  return (
    <Tz
      className="ssn-schild"
      ausrichtung="rechts"
      inhalt={<TipInhalt titel="Balken in der Mitte" zeilen={[...(d1 ? [{ l: "Oben", w: d1.name }] : []), ...(d2 ? [{ l: "Unten", w: d2.name }] : []), { l: "Richtung", w: "zum stärkeren Kader" }, { l: "Länge", w: "Vorsprung im Stärke-Rang" }, { l: "Grün und rot", w: "Vorteil und Nachteil des gewählten Teams" }, { l: "Goldener Punkt", w: "höchstens 3 Punkte Abstand" }]} fuss="Oben steht das Spiel des gewählten Teams, darunter die seiner direkten Konkurrenten." />}
    >
      Kaderstärke
    </Tz>
  );
}

/** Eine Disziplin als Balken zum stärkeren Kader; `seite` ist die Seite des gewählten Teams (grün und rot), `null` neutral. */
export function BalkenZeile({ d, ra, rb, groesse, seite }: { d: PaarDisziplin; ra: number | null | undefined; rb: number | null | undefined; groesse: number; seite: "links" | "rechts" | null }) {
  // Positiv = links ist stärker (kleinerer Rang).
  const diff = ra && rb ? rb - ra : 0;
  const breite = `${Math.min(100, (Math.abs(diff) / Math.max(groesse - 1, 1)) * 100).toFixed(0)}%`;
  const ton = (links: boolean) => (!seite ? "" : (seite === "links") === links ? "gut" : "schlecht");
  return (
    <>
      <span className="li">{diff > 0 ? <b className={ton(true)} style={{ width: breite }} /> : null}</span>
      <DIkon d={d} />
      <span>{diff < 0 ? <b className={ton(false)} style={{ width: breite }} /> : null}</span>
    </>
  );
}

export function PaarListe<T extends PaarTeam>({
  paarungen,
  nachId,
  groesse,
  disziplinen,
  wahlId,
  tip,
  waehle,
  kurzName,
}: {
  paarungen: readonly Paarung[];
  nachId: ReadonlyMap<string, T>;
  groesse: number;
  disziplinen: readonly PaarDisziplin[];
  wahlId: string | null;
  tip: (a: T, b: T) => ReactElement;
  waehle: (teamId: string) => void;
  /** Schmale Spalte (Startseite): Kürzel statt vollem Namen, der ganze Name steht im Hover. */
  kurzName?: (teamId: string) => string;
}) {
  const { reihe, nah, ersterRest } = ordnePaarungen(paarungen, nachId, wahlId);
  return (
    <div className="ssn-paare">
      {reihe.map(([h, g], i) => {
        const a = nachId.get(h);
        const b = nachId.get(g);
        if (!a || !b) return null;
        const haupt = h === wahlId || g === wahlId;
        const inhalt = tip(a, b);
        const zelle = (klasse: string, kind: ReactNode, waehlt?: string) => (
          <Tz className={klasse} inhalt={inhalt} onClick={waehlt ? () => waehle(waehlt) : undefined} ausrichtung="rechts">{kind}</Tz>
        );
        const balken = (d: PaarDisziplin) => (
          <BalkenZeile d={d} ra={a.disziplinRang[d.id]} rb={b.disziplinRang[d.id]} groesse={groesse} seite={!haupt ? null : h === wahlId ? "links" : "rechts"} />
        );
        const name = (t: T, klasse: string) => `${klasse}${nah(t.id) ? " kon" : ""}${t.zeile.isSelected ? " ich" : ""}`;
        const wappen = (t: T) => (
          <TeamLink id={t.id} als="span" className="bl-bl">
            <Wappen team={{ logoSrc: t.zeile.logoUrl ?? null, initials: t.zeile.logoInitials, name: t.zeile.teamName }} className="bl-wp" />
          </TeamLink>
        );
        return (
          <div key={`${h}-${g}`} className={`ssn-paar${haupt ? " haupt" : ""}${i === ersterRest ? " luft" : ""}`} data-testid="ssm-showdown-paarung">
            {zelle("rl", <RangKaestchen rang={a.platz} groesse={groesse} />)}
            {zelle(name(a, "nl"), <b><TeamLink id={a.id} als="span">{kurzName?.(a.id) ?? a.zeile.teamName}</TeamLink></b>, h)}
            {zelle("mi", wappen(a), h)}
            {zelle("mi", <span className="ssn-tor">{disziplinen.map((d) => <span className="ssn-torzeile" key={d.id}>{balken(d)}</span>)}</span>)}
            {zelle("mi", wappen(b), g)}
            {zelle(name(b, "nr"), <b><TeamLink id={b.id} als="span">{kurzName?.(b.id) ?? b.zeile.teamName}</TeamLink></b>, g)}
            {zelle("ssn-rechts", <RangKaestchen rang={b.platz} groesse={groesse} />)}
          </div>
        );
      })}
    </div>
  );
}
