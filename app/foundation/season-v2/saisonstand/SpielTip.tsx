"use client";

/** Hover einer Paarung: Plätze, Punkte und die Kaderstärke beider Teams je Disziplin als Rang (fremde Werte bleiben im Nebel). */
import { TipInhalt, Wappen } from "@/app/foundation/bestenliste/teile";
import { DIkon, ergebnisText, zahl, type SaisonKontext, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import type { PaarTeam } from "@/lib/season/saisonstand-liga-modell";

export function PaarTip({ a, b, nr, disziplinen, hinspiel }: {
  a: PaarTeam;
  b: PaarTeam;
  nr: number;
  disziplinen: ReadonlyArray<{ id: string; name: string; punkte: number }>;
  /** Das Ergebnis des Hinspiels, wenn die Seite es kennt. */
  hinspiel?: { st: number; text: string; punkte: number | null } | null;
}) {
  const rang = (t: PaarTeam, id: string) => (t.disziplinRang[id] ? `Rang ${t.disziplinRang[id]}` : "–");
  const team = (t: PaarTeam) => <><Wappen team={{ logoSrc: t.zeile.logoUrl ?? null, initials: t.zeile.logoInitials, name: t.zeile.teamName }} className="bl-wp" />{t.zeile.teamName}</>;
  return (
    <TipInhalt
      titel={`Spieltag ${nr} · ${a.zeile.teamName} gegen ${b.zeile.teamName}`}
      zeilen={[
        { l: "Tabelle", w: `Platz ${a.platz} gegen Platz ${b.platz}` },
        ...(a.punkte != null && b.punkte != null ? [{ l: "Punkte", w: `${zahl(a.punkte)} gegen ${zahl(b.punkte)}` }] : []),
        ...disziplinen.flatMap((d) => [
          { l: <><DIkon d={{ ...d, kurz: d.name }} />{d.name} · {d.punkte} Punkte für den Sieg</>, w: "Kaderstärke", summe: true },
          { l: team(a), w: rang(a, d.id) },
          { l: team(b), w: rang(b, d.id) },
        ]),
        ...(hinspiel ? [{ l: <>Hinspiel · Spieltag {hinspiel.st}<small> {hinspiel.text}</small></>, w: `${zahl(hinspiel.punkte)} ${hinspiel.punkte === 1 ? "Punkt" : "Punkte"}`, summe: true }] : []),
      ]}
      fuss="Verglichen wird der Rang der Kaderstärke in der Disziplin. Eine Siegchance rechnet das Spiel nicht aus."
    />
  );
}

/** Der Hover im Saisonstand: dazu der Spielplan und das Hinspiel aus der Lage der Liga. */
export function SpielTip({ ctx, a, b, nr }: { ctx: SaisonKontext; a: Team; b: Team; nr: number }) {
  const hin = a.tage.find((t) => t.spiele.some((s) => s.gegner.includes(b.id)));
  const hinspiel = hin ? { st: hin.st, punkte: hin.punkte, text: hin.spiele.filter((s) => s.gegner.includes(b.id)).map((s) => ergebnisText(ctx, s)).join(" · ") } : null;
  return <PaarTip a={a} b={b} nr={nr} disziplinen={ctx.plan.get(nr)?.disziplinen ?? []} hinspiel={hinspiel} />;
}
