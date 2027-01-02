"use client";

/**
 * DER SAISONKALENDER ZUM AUFKLAPPEN (02.01., Skizze Start Fassung A): hängt an „Woche x / y“ in der Kopfzeile, auf jeder Seite.
 * Je Spieltag Wappen, Kürzel, Disziplinen, Ergebnis bzw. „jetzt“ und Rivale. Gerechnet wird erst, wenn das Fenster offen ist.
 */
import { useMemo, useState } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { URTEIL_WORT } from "@/app/foundation/start-kalender/GegnerVorschau";
import { Bild, punkteText } from "@/app/foundation/start-kalender/teile";
import { SpielerLink } from "@/components/foundation/broadcast";
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import { baueGegnerVorschau } from "@/lib/foundation/start-kalender/gegner-vorschau";
import { baueStartKalender, type KalenderBlock, type KalenderZelle } from "@/lib/foundation/start-kalender/modell";
import type { Saisonkalender } from "@/lib/season/saison-kalender";
import type { SaisonVerlauf } from "@/lib/season/saisonstand-modern-logik";

import "./kalender-fenster.css";

const PAUSEN: Partial<Record<KalenderBlock, { titel: string; zeichen: string }>> = {
  preseason: { titel: "Vorbereitung", zeichen: "✎" },
  winter: { titel: "Winterpause", zeichen: "❄" },
  postseason: { titel: "Nachsaison", zeichen: "★" },
};
const REIHE: KalenderBlock[] = ["preseason", "hinrunde", "winter", "rueckrunde", "postseason"];

export type KalenderFensterProps = {
  gameState: GameState;
  teamId: string;
  kalender: Saisonkalender;
  verlauf: SaisonVerlauf | null;
  /** „Zum Spielplan“. */
  onSpielplan: () => void;
};

export default function KalenderFenster({ gameState, teamId, kalender, verlauf, onSpielplan }: KalenderFensterProps) {
  const modell = useMemo(
    () =>
      baueStartKalender({
        gameState,
        teamId,
        kalender,
        verlauf,
        teamFuer: (id) => {
          const team = gameState.teams.find((t) => t.teamId === id);
          if (!team) return { name: id, logoUrl: null, logoInitials: "?", kuerzel: "?" };
          const logo = getTeamLogoModel(team);
          return { name: team.name, logoUrl: logo.src, logoInitials: logo.initials, kuerzel: team.shortCode };
        },
      }),
    [gameState, teamId, kalender, verlauf],
  );
  const [gewaehlt, setGewaehlt] = useState<number | null>(null);
  const zelle = modell.zellen.find((z) => z.nr === (gewaehlt ?? modell.aktuellNr)) ?? modell.zellen[0];
  // Eine kommende Woche zeigt die Gegnervorschau in Kurzform.
  const kurzNr = zelle?.stand === "kommt" && zelle.gegner ? zelle.nr : null;
  const kurz = useMemo(() => {
    const matchdayId = kurzNr == null ? null : kalender.wochen.find((w) => w.nr === kurzNr)?.matchdayId;
    return matchdayId ? baueGegnerVorschau({ gameState, teamId, matchdayId }) : null;
  }, [kurzNr, kalender, gameState, teamId]);
  const kurzPlatz = kurz ? [...(verlauf?.byTeamId[kurz.gegnerTeamId] ?? [])].reverse().find((e) => e.played)?.platz : null;
  const jetzt = modell.zellen.find((z) => z.nr === modell.aktuellNr);

  const spieltagZelle = (z: KalenderZelle) => (
    <button
      type="button"
      key={z.nr}
      className={`kf-zelle is-${z.stand}${z.nr === zelle?.nr ? " is-wahl" : ""}${z.derby ? " is-derby" : ""}`}
      aria-label={`${z.titel}: ${z.auskunft.join(", ")}`}
      aria-pressed={z.nr === zelle?.nr}
      onClick={() => setGewaehlt(z.nr)}
    >
      <small>{z.spieltag}</small>
      {z.gegner ? <Bild src={z.gegner.logoUrl} kuerzel={z.gegner.logoInitials} className="kf-wappen" /> : <span className="kf-wappen skal-leer">?</span>}
      <b>{z.gegner?.kuerzel ?? "offen"}</b>
      <span className="kf-diszis">
        {z.disziplinen.map((d) => (
          <DisziplinIkon key={d.id} disciplineId={d.id} label={d.name} size="1.75em" rand="0.1em" />
        ))}
      </span>
      <em className={z.punkte != null && z.punkte > 0 ? "is-gut" : ""}>
        {z.punkte != null ? `${z.punkte > 0 ? "+" : ""}${punkteText(z.punkte)}` : z.stand === "jetzt" ? "jetzt" : z.derby ? (z.derbyWort ?? "Derby") : "·"}
      </em>
    </button>
  );

  return (
    <div className="kf" data-testid="kalender-fenster">
      <header>
        <h2>
          Woche {modell.aktuellNr}
          {jetzt?.spieltag != null ? `: Spieltag ${jetzt.spieltag}` : jetzt ? `: ${jetzt.titel.split(",")[0]}` : ""}
        </h2>
        <small>{modell.countdown}</small>
        <button type="button" className="kf-plan" onClick={onSpielplan}>
          Zum Spielplan ›
        </button>
      </header>
      <div className="kf-wochen">
        {REIHE.map((block) => {
          const zellen = modell.zellen.filter((z) => z.block === block);
          if (zellen.length === 0) return null;
          const pause = PAUSEN[block];
          return pause ? (
            <div key={block} className="kf-pause">
              <span>{pause.titel}</span>
              {zellen.map((z) => (
                <button
                  type="button"
                  key={z.nr}
                  className={`is-${z.stand}${z.nr === zelle?.nr ? " is-wahl" : ""}`}
                  aria-label={`${z.titel}${z.auskunft.length ? `: ${z.auskunft.join(", ")}` : ""}`}
                  aria-pressed={z.nr === zelle?.nr}
                  onClick={() => setGewaehlt(z.nr)}
                >
                  {z.hinweis ? "!" : pause.zeichen}
                </button>
              ))}
            </div>
          ) : (
            <div key={block} className="kf-block" style={{ flexGrow: zellen.length }}>
              {zellen.map(spieltagZelle)}
            </div>
          );
        })}
      </div>
      {zelle ? (
        <div className="kf-auskunft" data-testid="kalender-wochenauskunft">
          <b>{zelle.titel}</b>
          {zelle.auskunft.map((text, i) => (kurz && i === 1 ? null : <span key={text}>{text}</span>))}
          {kurzPlatz != null ? <span>Zurzeit {kurzPlatz}. der Liga</span> : null}
          {kurz?.disziplinen.map((d) => (
            <span key={d.disciplineId} data-testid="kurzvorschau-diszi">
              {d.name}: du Rang {d.rangEigen ?? "offen"}, sie Rang {d.rangGegner ?? "offen"}
              {d.urteil && d.urteil !== "offen" ? <i className={`is-${d.urteil}`}> {URTEIL_WORT[d.urteil]}</i> : null}
            </span>
          ))}
          {kurz?.star ? (
            <span data-testid="kurzvorschau-star">
              Pass auf: <SpielerLink id={kurz.star.playerId}>{kurz.star.name}</SpielerLink> ({kurz.star.disziplinName})
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
