"use client";

/**
 * SAISONSTAND „Erwartet“ (30.12., Chris: „ne forecast tabelle wie sie erwartet wird“). Die Abschlusstabelle zur Fußzeile von „Dein Weg“:
 * DIESELBE Rechnung wie dort (`prognoseEnde` auf dem Spielplan-Modell), keine zweite Prognose. Reine Anzeige.
 */
import { useMemo, type CSSProperties, type KeyboardEvent } from "react";

import { naechsterSort, sortiere, Spaltenkopf, TipInhalt, Tz, type Sort, type Spalte } from "@/app/foundation/bestenliste/teile";
import { TeamWappenLink, zahl, type SaisonKontext, type Team } from "@/app/foundation/season-v2/saisonstand/gemeinsam";
import { NamenLink } from "@/components/foundation/broadcast";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueSpielplanModell } from "@/lib/foundation/spielplan-modell";
import { prognoseEnde } from "@/lib/foundation/spielplan-prognose";
import { ligaZone, ZONEN_NAME, type LigaZone } from "@/lib/season/saisonstand-liga-modell";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Zeile = { team: Team; platz: number; heute: number; platzHeute: number; ende: number; zone: LigaZone | null };
type ESpalte = Spalte & { aufsteigend?: boolean; wert: (z: Zeile) => string | number | null };

const SPALTEN: ESpalte[] = [
  { k: "platz", kopf: "#", breite: "2.6em", art: "mi", aufsteigend: true, titel: "Erwarteter Platz", erklaerung: "Platz am Saisonende laut Prognose.", wert: (z) => z.platz },
  { k: "wechsel", kopf: "±", breite: "2.6em", art: "mi", titel: "Gegenüber heute", erklaerung: "Plätze, die das Team laut Prognose noch gewinnt oder verliert.", wert: (z) => z.platzHeute - z.platz },
  { k: "name", kopf: "Team", breite: "minmax(0, 1fr)", art: "li", aufsteigend: true, titel: "Team", wert: (z) => z.team.zeile.teamName },
  { k: "platzheute", kopf: "Platz heute", breite: "6em", art: "mi", aufsteigend: true, titel: "Platz heute", wert: (z) => z.platzHeute },
  { k: "heute", kopf: "Pkt heute", breite: "5.4em", titel: "Punkte heute", wert: (z) => z.heute },
  { k: "plus", kopf: "noch", breite: "4em", titel: "Erwartet noch dazu", erklaerung: "Erwartete Punkte aus den offenen Spieltagen.", wert: (z) => z.ende - z.heute },
  { k: "ende", kopf: "Pkt Ende", breite: "5.4em", titel: "Punkte am Saisonende", erklaerung: "Erwartet, nicht gebucht.", wert: (z) => z.ende },
];

export default function Erwartet({
  ctx,
  gameState,
  saveId,
  ownTeamId,
  uebersichtFuer,
  wahlId,
}: {
  ctx: SaisonKontext;
  gameState: GameState;
  saveId: string | null;
  ownTeamId: string | null;
  uebersichtFuer: Parameters<typeof baueSpielplanModell>[0]["uebersichtFuer"];
  wahlId: string | null;
}) {
  const modell = useMemo(() => baueSpielplanModell({ gameState, saveId, ownTeamId, uebersichtFuer }), [gameState, saveId, ownTeamId, uebersichtFuer]);
  const zeilenAlle = useMemo<Zeile[]>(() => {
    const prognose = prognoseEnde(modell, ctx.liga);
    return ctx.modell.teams.flatMap((team): Zeile[] => {
      const platz = prognose.platz.get(team.id);
      const ende = prognose.ende.get(team.id);
      if (platz == null || ende == null) return [];
      const heute = modell.teamVon.get(team.id)?.tabellenPunkte ?? 0;
      return [{ team, platz, ende, heute, platzHeute: team.platz, zone: ligaZone(team.zeile.leagueTier, platz, ctx.modell.groesse, ctx.mitPlayoff) }];
    });
  }, [modell, ctx.liga, ctx.modell, ctx.mitPlayoff]);
  const [sort, setSort] = useSeitenStand<Sort>("saisonstand:erwartet:sort", { k: "platz", d: 1 });
  const aktiv = SPALTEN.find((s) => s.k === sort.k) ?? SPALTEN[0]!;
  const zeilen = useMemo(() => sortiere(zeilenAlle, aktiv.wert, sort.d, (a, b) => a.platz - b.platz), [zeilenAlle, aktiv, sort.d]);
  const standard = aktiv.k === "platz" && sort.d === 1;
  const taste = (e: KeyboardEvent, id: string) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    ctx.waehle(id);
  };
  return (
    <div className="bl-roll ssn-tabelle" style={{ "--sp": SPALTEN.map((s) => s.breite).join(" ") } as CSSProperties} role="table" data-testid="ssm-erwartet">
      <Spaltenkopf spalten={SPALTEN} sort={{ k: aktiv.k, d: sort.d }} onSort={(k) => setSort((alt) => naechsterSort(alt, k, SPALTEN.find((s) => s.k === k)?.aufsteigend))} />
      <div className="bl-lr ssn-zeilen">
        {zeilen.map((z, i) => {
          const { team } = z;
          const vorher = i > 0 ? zeilen[i - 1]!.zone : null;
          const trennt = standard && i > 0 && z.zone !== vorher && (z.zone != null || vorher !== "meister") ? ` ssn-trenn ssn-z-${z.zone ?? vorher}` : "";
          const wechsel = z.platzHeute - z.platz;
          return (
            <div
              key={team.id}
              role="row"
              tabIndex={0}
              className={`bl-lz ssn-z${team.zeile.isSelected ? " mein" : ""}${team.id === wahlId ? " wahl" : ""}${trennt}`}
              data-testid="ssm-erwartet-zeile"
              data-team-id={team.id}
              onClick={() => ctx.waehle(team.id)}
              onKeyDown={(e) => taste(e, team.id)}
            >
              <Tz className={`mi ssn-rang${z.zone ? ` ssn-z-${z.zone}` : ""}`} inhalt={z.zone ? <TipInhalt titel={`Erwartet Platz ${z.platz} · ${team.zeile.teamName}`} zeilen={[]} fuss={ZONEN_NAME[z.zone]} /> : null}>{z.platz}</Tz>
              <span className={`mi ssn-wx ${wechsel > 0 ? "hoch" : wechsel < 0 ? "runter" : "bl-leise"}`}>{wechsel === 0 ? "–" : `${wechsel > 0 ? "▲" : "▼"}${Math.abs(wechsel)}`}</span>
              <span className="li ssn-tm">
                <TeamWappenLink team={team} />
                <NamenLink als="span" className="ssn-name" onOpen={() => ctx.onOpenTeam(team.id)} titel={`${team.zeile.teamName} · Teamprofil öffnen`} testId="ssm-erwartet-team-name">{team.zeile.teamName}</NamenLink>
                {team.zeile.isSelected ? <span className="ssn-mk du" title="Dein Team">Du</span> : null}
              </span>
              <span className="mi bl-leise">{z.platzHeute}.</span>
              <span>{zahl(z.heute)}</span>
              <span className="bl-leise">+{zahl(z.ende - z.heute)}</span>
              <span className="ssn-pk ssn-hs"><span className="ssn-erw">{zahl(z.ende)}</span></span>
            </div>
          );
        })}
        {zeilen.length === 0 ? <div className="bl-leer">Noch keine Prognose für diese Liga.</div> : null}
      </div>
    </div>
  );
}
