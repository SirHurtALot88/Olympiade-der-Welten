"use client";

/**
 * Ansicht KALENDER (Mockup 24.11.): 16 Teams x 20 Spieltage einer Liga. Zelle = Gegner, linker Strich orange = Heimspiel, Farbe und kleine Zahl =
 * Punkte des Spieltags (Höchstwert aus der Punkte-Regel des Spielstands). Das eigene Team ist orange hinterlegt, die Gegner des Blick-Teams sind gold umrandet, ein Disziplin-Filter
 * hebt deren Spieltage hervor. Die Teamspalte ist sortierbar (Tabellenplatz, Name, Punkte); Rang 1 ist der beste.
 */
import { Fragment, useMemo } from "react";

import { useTabellenSortierung } from "@/lib/ui/tabellen-sortierung";
import type { SpTeam } from "@/lib/foundation/spielplan-modell";

import { formatPunkte } from "@/lib/standings/punkte-format";
import { formTon } from "@/lib/season/saisonstand-modern-logik";

import { DiszMarke, Ico, Wappen, type SpKontext } from "./spielplan-teile";
import { TeamLink } from "@/components/foundation/broadcast";

type KalSortKey = "platz" | "team" | "punkte";

export default function SpielplanKalender({ ctx }: { ctx: SpKontext }) {
  const { modell } = ctx;
  const teams = useMemo(() => modell.teams.filter((t) => t.liga === ctx.liga), [modell.teams, ctx.liga]);
  const { sortiert, kopf } = useTabellenSortierung<SpTeam, KalSortKey>(
    teams,
    {
      platz: { wert: (t) => t.tabellenRang, standard: "auf" },
      team: { wert: (t) => t.name, standard: "auf" },
      punkte: { wert: (t) => t.tabellenPunkte, standard: "ab" },
    },
    { key: "platz", richtung: "auf" },
  );
  const blickWege = modell.wege.get(ctx.blickId) ?? [];
  const pfeil = (k: KalSortKey) => kopf(k);
  /** Hoechstpunkte eines Spieltags dieser Saison (mit Staffel-Leiter), aus der Punkte-Regel des Spielstands. */
  const maxPunkte = Math.max(0, ...ctx.maxJeSpieltag);

  return (
    <section className="spl-pan spl-kal-pan" data-testid="spielplan-kalender">
      <div className="spl-pk">
        <h2>Kalender Liga {ctx.liga}</h2>
        <span className="spl-tag go">{teams.length} Teams · {modell.anzahlTage} Spieltage</span>
        <span className="sp" />
        <small className="u">Zelle = Gegner · kleine Zahl = Punkte des Spieltags (0 bis {formatPunkte(maxPunkte)}) · Klick auf einen Spieltag öffnet ihn</small>
      </div>
      <div className="spl-kal" style={{ gridTemplateRows: `4.4em repeat(${Math.max(1, sortiert.length)}, minmax(0, 1fr))` }}>
        <span className="ek">
          {(["platz", "team", "punkte"] as const).map((k) => {
            const h = pfeil(k);
            return (
              <button key={k} type="button" className={h.aktiv ? "so" : ""} onClick={h.onKlick} data-testid={`spielplan-kal-sort-${k}`}>
                {k === "platz" ? "Platz" : k === "team" ? "Team" : "Punkte"}
                {h.pfeil}
              </button>
            );
          })}
        </span>
        {modell.tage.map((t) => {
          const matt = ctx.dFilter != null && !t.slots.some((s) => s.disziplinId === ctx.dFilter);
          return (
            <button
              key={t.nr}
              type="button"
              className={`sk2${t.aktuell && !t.gewertet ? " heute" : ""}${matt ? " matt" : ""}`}
              onClick={() => {
                ctx.setSt(t.nr);
                ctx.setAnsicht("saison");
              }}
              title={`Spieltag ${t.nr}: ${t.slots[0].name} (${t.slots[0].spieler ?? "–"} Plätze) und ${t.slots[1].name} (${t.slots[1].spieler ?? "–"} Plätze)`}
            >
              <b className="bc-t">{t.nr}</b>
              {t.slots.map((s) => (
                <DiszMarke key={s.slot} slot={s} kompakt />
              ))}
            </button>
          );
        })}
        {sortiert.map((team) => {
          const wege = modell.wege.get(team.teamId) ?? [];
          const eigen = team.teamId === ctx.ownTeamId;
          const blick = team.teamId === ctx.blickId;
          return (
            <Fragment key={team.teamId}>
              <button
                type="button"
                className={`tn${eigen ? " ich" : ""}${blick && !eigen ? " blick" : ""}`}
                onClick={() => ctx.setBlick(team.teamId)}
                title={`${team.name}${team.mensch ? " · Mensch" : ""}`}
              >
                <span className="r bc-t">{team.tabellenRang ?? "–"}</span>
                <TeamLink id={team.teamId} als="span" className="spl-bildlink">
                  <Wappen team={team} klasse="s" />
                </TeamLink>
                <span className="nn">
                  <TeamLink id={team.teamId} als="span">
                    {team.name}
                  </TeamLink>
                </span>
                <span className="pt bc-t" title="Tabellenpunkte heute">
                  {team.tabellenPunkte != null ? formatPunkte(team.tabellenPunkte) : "–"}
                </span>
              </button>
              {wege.map((w, i) => {
                const tag = modell.tage[i]!;
                const gegner = w.gegnerId ? modell.teamVon.get(w.gegnerId) : undefined;
                const matt = ctx.dFilter != null && !tag.slots.some((s) => s.disziplinId === ctx.dFilter);
                const gegenBlick = Boolean(w.gegnerId && w.gegnerId === ctx.blickId && !blick);
                const klassen = [
                  "kz2",
                  w.heim ? "h" : "a",
                  w.punkte != null ? `ton-${formTon(w.punkte)}${w.punkte >= 4 || w.punkte < 1 ? " voll" : ""}` : "",
                  eigen ? "zeile" : blick ? "zb" : "",
                  matt ? "matt" : "",
                  tag.aktuell && !tag.gewertet ? "jetzt" : "",
                  gegenBlick ? "geg" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                const text = w.seiten.map((s) => (s.gewertet ? (s.podId ? `${s.platz}. Platz` : s.e1 != null ? `${s.e1} : ${s.e1Gegner}` : `${formatPunkte(s.punkte ?? 0)} P`) : "–")).join(" und ");
                return (
                  <button
                    key={tag.nr}
                    type="button"
                    className={klassen}
                    onClick={() => {
                      ctx.setSt(tag.nr);
                      ctx.setAnsicht("saison");
                    }}
                    title={`Spieltag ${tag.nr}: ${team.name}${gegner ? (w.heim ? ` (Heim) gegen ${gegner.name}` : ` (Auswärts) bei ${gegner.name}`) : " · Vierergruppen"}${w.punkte != null ? ` · ${formatPunkte(w.punkte)} von ${formatPunkte(ctx.maxJeSpieltag[tag.nr - 1] ?? maxPunkte)} Punkten · ${text}` : ""}`}
                  >
                    <i />
                    {gegner ? gegner.kuerzel : "4er"}
                    {w.punkte != null ? <small className="bc-t">{formatPunkte(w.punkte)}</small> : null}
                  </button>
                );
              })}
            </Fragment>
          );
        })}
      </div>
      <div className="spl-tfuss">
        <span className="leg">
          <span>
            <i style={{ background: "var(--bc-heim)" }} />
            Heimspiel (Ticket-Einnahme) <Ico name="haus" />
          </span>
          <span>
            <i style={{ background: "var(--bc-gast)", opacity: 0.6 }} />
            Auswärts
          </span>
          <span>
            <i style={{ background: "rgba(98,211,148,.5)" }} />3 und mehr Punkte
          </span>
          <span>
            <i style={{ background: "rgba(255,255,255,.2)" }} />2 bis unter 3
          </span>
          <span>
            <i style={{ background: "rgba(255,96,88,.5)" }} />unter 2 Punkte
          </span>
          <span>
            <i style={{ background: "none", border: "2px solid var(--bc-gold)" }} />
            Gegner von {ctx.blickId === ctx.ownTeamId ? "dir" : (modell.teamVon.get(ctx.blickId)?.name ?? "")}
          </span>
        </span>
        <span className="sp" />
        <span>
          Orange Zeile = dein Team · jede Paarung gilt für beide Disziplinen des Spieltags · {blickWege.filter((w) => w.heim).length} Heimspiele für {modell.teamVon.get(ctx.blickId)?.kuerzel}
        </span>
      </div>
    </section>
  );
}
