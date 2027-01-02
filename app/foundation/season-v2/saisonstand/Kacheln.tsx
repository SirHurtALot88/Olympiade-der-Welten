"use client";

/**
 * SAISONSTAND, die Zahlen zur Lage der Liga in der Reiter-Zeile (Chris 02.01.: Reiter und Kennzahlen in EINER Zeile, Mockup 22.12. `.kopf8`).
 * Dein Team, nächster Spieltag und Gewinner hängen an den Reitern (`reiterWerte`), der Rest steht als Kachel dahinter. Nur Anzeige.
 */
import type { ReactNode } from "react";

import { TipInhalt, type TipZeile } from "@/app/foundation/bestenliste/teile";
import { DIkon, mitVorzeichen, TeamWappen, zahl, type SaisonKontext, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { ZONEN_NAME } from "@/lib/season/saisonstand-liga-modell";
import { BcReiterKachel, TeamLink } from "@/components/foundation/broadcast";

const liste = (titel: string, teams: readonly Team[], wert: (t: Team) => string, fuss?: string) => (
  <TipInhalt titel={titel} zeilen={teams.map((t) => ({ l: <><TeamWappen team={t} />{t.platz}. {t.zeile.teamName}</>, w: wert(t) }))} fuss={fuss} />
);

export type EigenesTeam = { team: Team; liga: 1 | 2; linie: number; fuehrer: Team | null; linienTeam: Team | null };

export type ReiterWert = { wert: ReactNode; note?: ReactNode; hover?: ReactNode };

/** Hover-Rahmen mit den Tabellenzeilen der Bestenliste (`.bl-hk`). */
const tip = (inhalt: ReactNode) => (inhalt ? <div className="bl-hk">{inhalt}</div> : undefined);

export default function Kacheln({ ctx }: { ctx: SaisonKontext }) {
  const { modell, naechster, liga, linie, gespielt, gesamt, restPunkte } = ctx;
  const teams = modell.teams;
  const erster = teams.at(0) ?? null;
  const zweiter = teams.at(1) ?? null;
  const gewertet = gespielt > 0 && erster?.punkte != null;
  const max = naechster?.maxPunkte ?? 0;
  const offen = [...ctx.plan.values()].filter((p) => p.nr > gespielt);
  const restZeilen: TipZeile[] = offen.map((p) => ({ l: `Spieltag ${p.nr} · ${p.disziplinen.map((d) => d.name).join(" und ")}`, w: `bis ${p.maxPunkte}` }));

  // Verfolger des Ersten: höchstens so viele Punkte zurück, wie der nächste Spieltag hergibt.
  const jagd = gewertet && naechster ? teams.filter((t) => t.platz > 1 && t.abstand != null && t.abstand <= max) : [];
  // Liga 1: wer nach einem schlechten Spieltag unter der Linie stehen kann. Liga 2: wer noch an die Aufstiegsplätze kommt.
  const grenzTeam = teams[liga === 1 ? linie : linie - 1] ?? null;
  const keller =
    gewertet && naechster && grenzTeam?.punkte != null
      ? liga === 1
        ? teams.filter((t) => t.punkte != null && t.punkte <= grenzTeam.punkte! + max)
        : teams.filter((t) => t.platz > linie && t.punkte != null && grenzTeam.punkte! - t.punkte <= max)
      : [];

  const form = [...teams].filter((t) => t.punkte3 != null).sort((a, b) => b.punkte3! - a.punkte3! || a.platz - b.platz);
  const letzte = modell.gewertet.slice(-3);
  const max3 = letzte.reduce((s, nr) => s + (ctx.plan.get(nr)?.maxPunkte ?? 0), 0);

  return (
    <div className="ssn-kacheln" data-testid="ssn-kacheln">
      <BcReiterKachel
        titel={`Liga ${liga}`}
        wert={`${gespielt} von ${gesamt}`}
        wertNote="Spieltage"
        hover={tip(restZeilen.length > 0 ? <TipInhalt titel="Was noch kommt" zeilen={[...restZeilen, { l: "Noch zu holen", w: `${restPunkte} Punkte`, summe: true }]} /> : <div>die Saison ist gewertet</div>)}
      />
      <BcReiterKachel
        titel="Tabellenführer"
        wert={gewertet ? <TeamLink id={erster!.id} als="span">{erster!.zeile.teamCode}</TeamLink> : "–"}
        wertNote={gewertet ? `${zahl(erster!.punkte)} Pkt` : "noch keine Wertung"}
        hover={tip(gewertet ? liste(`Die Spitze${zweiter?.punkte != null ? (erster!.punkte! - zweiter.punkte > 0 ? ` · ${zahl(erster!.punkte! - zweiter.punkte)} vor Platz 2` : " · gleichauf mit Platz 2") : ""}`, teams.slice(0, 5), (t) => `${zahl(t.punkte)} Pkt`) : null)}
      />
      <BcReiterKachel
        titel={liga === 1 ? "Titelrennen" : "Aufstiegsrennen"}
        wert={!gewertet ? "offen" : !naechster ? "entschieden" : jagd.length}
        wertNote={gewertet && naechster ? "Verfolger" : undefined}
        hover={tip(gewertet && naechster ? liste("In Reichweite eines Spieltags", jagd.length > 0 ? jagd : [erster!], (t) => (t.platz === 1 ? "führt" : `−${zahl(t.abstand)}`), `Höchstens ${max} Punkte hinter Platz 1: so viel gibt es an Spieltag ${naechster.nr}.`) : null)}
      />
      <BcReiterKachel
        titel={liga === 1 ? "Abstiegskampf" : `Kampf um Platz ${linie}`}
        wert={!gewertet ? "offen" : !naechster ? "entschieden" : keller.length}
        wertNote={gewertet && naechster ? (liga === 1 ? "in Gefahr" : "Teams dran") : undefined}
        hover={tip(
          keller.length > 0
            ? liste(liga === 1 ? "Im Abstiegskampf" : "Im Kampf um den Aufstieg", keller, (t) =>
                liga === 1 ? (t.platz <= linie ? `${mitVorzeichen(t.punkte! - (teams[linie]?.punkte ?? 0))} über Platz ${linie + 1}` : t.zone ? ZONEN_NAME[t.zone] : "–") : `−${zahl(grenzTeam!.punkte! - t.punkte!)}`,
              )
            : null,
        )}
      />
      <BcReiterKachel
        titel={letzte.length === 1 ? "In Form · letzter Spieltag" : `In Form · ${letzte.length || 3} Spieltage`}
        wert={ctx.formSinnvoll && form[0] ? <TeamLink id={form[0].id} als="span">{form[0].zeile.teamCode}</TeamLink> : "–"}
        wertNote={ctx.formSinnvoll && form[0] ? `${zahl(form[0].punkte3)} von ${max3}` : "noch kein Spieltag"}
        hover={tip(ctx.formSinnvoll && form[0] ? liste(letzte.length === 1 ? "Letzter Spieltag" : `Letzte ${letzte.length} Spieltage`, form.slice(0, 6), (t) => `${zahl(t.punkte3)} von ${max3}`) : null)}
      />
    </div>
  );
}

/** Die Zahlen an den Reitern: dein Platz (Tabelle), die Disziplinen des nächsten Spieltags (Matrix), der Gewinner des Spieltags (Verlauf). */
export function reiterWerte(ctx: SaisonKontext, eigenes: EigenesTeam | null): { tabelle?: ReiterWert; matrix?: ReiterWert; verlauf?: ReiterWert } {
  const { modell, naechster, gespielt } = ctx;
  const spruenge = [...modell.teams].filter((t) => t.wechsel != null).sort((a, b) => b.wechsel! - a.wechsel! || a.platz - b.platz);
  const sprung = spruenge[0] && spruenge[0].wechsel! > 0 ? spruenge[0] : null;
  return {
    tabelle: eigenes ? eigenerWert(ctx, eigenes) : undefined,
    matrix: naechster
      ? {
          wert: `ST ${naechster.nr}`,
          note: <span className="ssn-zwei">{naechster.disziplinen.map((d) => <span key={d.id}><DIkon d={d} />{d.name}</span>)}</span>,
          hover: tip(
            <TipInhalt
              titel={`Spieltag ${naechster.nr}`}
              zeilen={[
                ...naechster.disziplinen.map((d) => ({ l: <><DIkon d={d} />{d.name}{d.slots ? ` · ${d.slots} Plätze je Team` : ""}</>, w: `${d.punkte} Punkte` })),
                { l: "Zu holen", w: `bis ${naechster.maxPunkte} Punkte`, summe: true },
              ]}
            />,
          ),
        }
      : undefined,
    verlauf: sprung
      ? {
          wert: <span className="hoch">▲ {sprung.wechsel}</span>,
          note: `${sprung.zeile.teamCode} auf Platz ${sprung.platz}`,
          hover: tip(
            liste(`Gewinner des Spieltags ${gespielt}`, [...spruenge.slice(0, 3), ...spruenge.slice(-3).reverse().filter((t) => !spruenge.slice(0, 3).includes(t))], (t) => `${t.wechsel! > 0 ? "▲" : t.wechsel! < 0 ? "▼" : "–"} ${Math.abs(t.wechsel!) || ""} · Platz ${t.vorPlatz} → ${t.platz}`),
          ),
        }
      : undefined,
  };
}

function eigenerWert(ctx: SaisonKontext, { team, liga, linie, fuehrer, linienTeam }: EigenesTeam): ReiterWert {
  const hat = team.punkte != null && ctx.gespielt > 0;
  const titel = hat && fuehrer?.punkte != null ? fuehrer.punkte - team.punkte! : null;
  // Liga 1: Vorsprung auf den ersten Platz unter der Linie bzw. Rückstand zum letzten sicheren; Liga 2 dasselbe mit den Aufstiegsplätzen.
  const drueber = team.platz <= linie;
  const abstand = hat && linienTeam?.punkte != null ? team.punkte! - linienTeam.punkte : null;
  const wort = liga === 1 ? (drueber ? (ctx.mitPlayoff ? "Relegation" : "Abstieg") : "Klassenerhalt") : "Aufstieg";
  const kurz = [titel == null ? null : titel === 0 ? "Spitze" : `Titel −${zahl(titel)}`, abstand == null ? null : `${wort} ${mitVorzeichen(abstand)}`].filter(Boolean).join(" · ");
  return {
    wert: hat ? `${team.platz}.` : "–",
    note: `Liga ${liga}${hat ? ` · ${zahl(team.punkte)} Pkt` : ""}${kurz ? ` · ${kurz}` : ""}`,
    hover: tip(
      hat ? (
        <TipInhalt
          titel={`Dein Team · ${team.zeile.teamName}`}
          zeilen={[
            { l: "Platz", w: `${team.platz}. der Liga ${liga}` },
            { l: "Punkte", w: zahl(team.punkte) },
            ...(titel == null ? [] : [{ l: "Zum Tabellenführer", w: titel === 0 ? "–" : `−${zahl(titel)}` }]),
            ...(abstand == null ? [] : [{ l: liga === 1 ? (drueber ? `Vor Platz ${linie + 1}` : `Zum Platz ${linie}`) : drueber ? `Vor Platz ${linie + 1}` : `Zum Aufstiegsplatz ${linie}`, w: mitVorzeichen(abstand) }]),
            ...(team.naechsterGegnerId && liga === ctx.liga && ctx.naechster ? [{ l: `Spieltag ${ctx.naechster.nr} gegen`, w: ctx.modell.nachId.get(team.naechsterGegnerId)?.zeile.teamName ?? "–" }] : []),
          ]}
        />
      ) : null,
    ),
  };
}
