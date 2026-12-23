"use client";

/** Hover einer Paarung: Plätze, Punkte und die Kaderstärke beider Teams je Disziplin als Rang (fremde Werte bleiben im Nebel). */
import { TipInhalt } from "@/app/foundation/bestenliste/teile";
import { DIkon, ergebnisText, TeamWappen, zahl, type SaisonKontext, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";

export function SpielTip({ ctx, a, b, nr }: { ctx: SaisonKontext; a: Team; b: Team; nr: number }) {
  const disziplinen = ctx.plan.get(nr)?.disziplinen ?? [];
  const hin = a.tage.find((t) => t.spiele.some((s) => s.gegner.includes(b.id)));
  const rang = (t: Team, id: string) => (t.disziplinRang[id] ? `Rang ${t.disziplinRang[id]}` : "–");
  return (
    <TipInhalt
      titel={`Spieltag ${nr} · ${a.zeile.teamName} gegen ${b.zeile.teamName}`}
      zeilen={[
        { l: "Tabelle", w: `Platz ${a.platz} gegen Platz ${b.platz}` },
        ...(a.punkte != null && b.punkte != null ? [{ l: "Punkte", w: `${zahl(a.punkte)} gegen ${zahl(b.punkte)}` }] : []),
        ...disziplinen.flatMap((d) => [
          { l: <><DIkon d={d} />{d.name} · {d.punkte} Punkte für den Sieg</>, w: "Kaderstärke", summe: true },
          { l: <><TeamWappen team={a} />{a.zeile.teamName}</>, w: rang(a, d.id) },
          { l: <><TeamWappen team={b} />{b.zeile.teamName}</>, w: rang(b, d.id) },
        ]),
        ...(hin ? [{ l: <>Hinspiel · Spieltag {hin.st}<small> {hin.spiele.filter((s) => s.gegner.includes(b.id)).map((s) => ergebnisText(ctx, s)).join(" · ")}</small></>, w: `${zahl(hin.punkte)} ${hin.punkte === 1 ? "Punkt" : "Punkte"}`, summe: true }] : []),
      ]}
      fuss="Verglichen wird der Rang der Kaderstärke in der Disziplin. Eine Siegchance rechnet das Spiel nicht aus."
    />
  );
}
