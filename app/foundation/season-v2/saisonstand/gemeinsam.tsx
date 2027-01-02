"use client";

/**
 * SAISONSTAND, was Kacheln, Tabelle und rechte Spalte gemeinsam lesen. Kopfkachel, Hover und Spaltenkopf kommen aus den
 * Bausteinen der Bestenlisten (`app/foundation/bestenliste/teile.tsx`), damit beide Seiten gleich aussehen.
 */
import { TipInhalt, Tz, Wappen } from "@/app/foundation/bestenliste/teile";
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import type { SeasonV2StandingsRow } from "@/app/foundation/season-v2/SeasonStandingsV2Client";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import type { LigaModell, SaisonTeam, TagesSpiel } from "@/lib/season/saisonstand-liga-modell";
import type { AufAbGrenzen } from "@/lib/season/auf-abstieg";
import { TeamLink } from "@/components/foundation/broadcast";

export type Zeile = SeasonV2StandingsRow;
export type Team = SaisonTeam<Zeile>;

export type Disziplin = { id: string; name: string; kurz: string };
/** Eine Disziplin eines Spieltags: Slots je Team und Punkte für den Sieg nach der Regel des Spielstands. */
export type SpieltagsDisziplin = Disziplin & { slots: number | null; punkte: number };
export type SpieltagsPlan = { nr: number; matchdayId: string; disziplinen: SpieltagsDisziplin[]; maxPunkte: number };

export type SaisonKontext = {
  liga: 1 | 2;
  modell: LigaModell<Zeile>;
  grenzen: AufAbGrenzen;
  mitPlayoff: boolean;
  /** Letzter sicherer Platz (Liga 1) bzw. letzter Aufstiegsplatz (Liga 2). */
  linie: number;
  saisonText: string;
  /** Spieltage der Saison insgesamt. */
  gesamt: number;
  /** Gewertete Spieltage. */
  gespielt: number;
  /** Nächster offener Spieltag; `null` nach dem letzten. */
  naechster: SpieltagsPlan | null;
  /** Plan jedes Spieltags nach seiner Nummer (1-basiert). */
  plan: ReadonlyMap<number, SpieltagsPlan>;
  /** Höchstens noch zu holende Punkte je Team. */
  restPunkte: number;
  disziplin: (id: string) => Disziplin;
  /** Manager, falls ein Mensch das Team führt (sonst `null`). */
  manager: (teamId: string) => string | null;
  rivalen: ReadonlySet<string>;
  /** Trägt der Verlauf Duell-Punkte? Alte Spielstände tragen Leistungspunkte, dann gibt es keine Form-Kästchen. */
  formSinnvoll: boolean;
  onOpenTeam: (teamId: string) => void;
  waehle: (teamId: string) => void;
};

const ZAHL = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });
export const zahl = (w: number | null | undefined) => (w == null || !Number.isFinite(w) ? "–" : ZAHL.format(w));
export const mitVorzeichen = (w: number) => (w > 0 ? `+${ZAHL.format(w)}` : w < 0 ? `−${ZAHL.format(Math.abs(w))}` : "±0");
export const punkteWort = (n: number) => (n === 1 ? "Punkt" : "Punkte");

export function TeamWappen({ team, className }: { team: Team; className?: string }) {
  const z = team.zeile;
  return <Wappen team={{ logoSrc: z.logoUrl ?? null, initials: z.logoInitials, name: z.teamName }} className={className ?? "bl-wp"} />;
}

/** Wappen als Link zur Teamseite (in Zeilen und Karten, die selbst klickbar sind). */
export function TeamWappenLink({ team, className }: { team: Team; className?: string }) {
  return (
    <TeamLink id={team.id} als="span" className="bl-bl">
      <TeamWappen team={team} className={className} />
    </TeamLink>
  );
}

/** Platzänderung seit dem letzten Spieltag: grünes ▲, rotes ▼, „–“ unverändert oder unbekannt. Eine Optik für Tabelle und die zehn Besten. */
export function PlatzWechsel({ wechsel, vorPlatz, platz, name }: { wechsel: number | null; vorPlatz: number | null; platz: number; name: string }) {
  return (
    <Tz className={`mi ssn-wx ${wechsel != null && wechsel > 0 ? "hoch" : wechsel != null && wechsel < 0 ? "runter" : "bl-leise"}`} inhalt={wechsel == null ? null : <TipInhalt titel={`Veränderung · ${name}`} zeilen={[{ l: "Am Spieltag davor", w: `Platz ${vorPlatz}` }, { l: "Heute", w: `Platz ${platz}` }]} />}>
      {wechsel == null || wechsel === 0 ? "–" : `${wechsel > 0 ? "▲" : "▼"}${Math.abs(wechsel)}`}
    </Tz>
  );
}

/** Rang als farbiges Kästchen (Farbe nach Anteil der besseren Plätze im Feld). */
export function RangKaestchen({ rang, groesse, text }: { rang: number | null | undefined; groesse: number; text?: string }) {
  const feld = Array.from({ length: groesse }, (_, i) => i + 1);
  return <WertKaestchen wert={rang ?? null} skala="liga" feld={feld} wenigerIstBesser ohneHover text={rang == null ? "–" : text ?? `${rang}.`} />;
}

export function DIkon({ d, className = "ssn-di" }: { d: Disziplin; className?: string }) {
  return (
    <span className={className} title={d.name}>
      <DisziplinIkon disciplineId={d.id} label={d.name} size="1em" rand="0" />
    </span>
  );
}

/** „Basketball 5:3“; ohne gespeichertes Ergebnis Sieg, Remis oder Niederlage in Worten. */
export function ergebnisText(ctx: SaisonKontext, e: TagesSpiel): string {
  const name = ctx.disziplin(e.disciplineId).name;
  if (e.platz != null) return `${name} Platz ${e.platz}`;
  if (e.eigene != null && e.gegnerZahl != null) return `${name} ${zahl(e.eigene)}:${zahl(e.gegnerZahl)}`;
  return `${name} ${e.ausgang === "sieg" ? "Sieg" : e.ausgang === "remis" ? "Remis" : "Niederlage"}`;
}

export const teamName = (ctx: SaisonKontext, id: string) => ctx.modell.nachId.get(id)?.zeile.teamName ?? id;
export const gegnerText = (ctx: SaisonKontext, spiele: readonly TagesSpiel[]) => {
  const ids = [...new Set(spiele.flatMap((e) => e.gegner))];
  return ids.length === 1 ? teamName(ctx, ids[0]!) : ids.length > 1 ? "Gruppe" : null;
};
