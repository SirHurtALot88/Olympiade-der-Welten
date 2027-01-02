"use client";

import { useMemo } from "react";

import { KennzahlHover, KennzahlKachel } from "@/components/foundation/broadcast/Kennzahl";
import { getTeamLogoModel } from "@/lib/data/mediaAssets";
import type { GameState } from "@/lib/data/olyDataTypes";
import { baueKopfLage } from "@/lib/foundation/kopf-lage";
import { formatPunkte } from "@/lib/standings/punkte-format";

/**
 * LAGE IN ZEILE 1 (Chris 02.01.): Tabellenplatz mit Pfeil, Form der letzten fünf Spieltage, nächster Gegner und Verletzte
 * des eigenen Teams, auf jeder Seite gleich. Jede Kachel führt zur passenden Seite.
 */
export type FoundationKopfLageProps = {
  gameState: GameState;
  teamId: string;
  saveId?: string | null;
  playerRatingsById?: ReadonlyMap<string, { ovrNormalized?: number | null }> | null;
  onOpenSaisonstand?: () => void;
  onOpenTeam?: (teamId: string) => void;
  onOpenKader?: () => void;
};

export default function FoundationKopfLage({ gameState, teamId, saveId, playerRatingsById, onOpenSaisonstand, onOpenTeam, onOpenKader }: FoundationKopfLageProps) {
  const lage = useMemo(
    () => baueKopfLage({ gameState, teamId, saveId, ovrVon: (id) => playerRatingsById?.get(id)?.ovrNormalized }),
    [gameState, teamId, saveId, playerRatingsById],
  );
  const gegnerTeam = lage.gegner ? gameState.teams.find((t) => t.teamId === lage.gegner!.teamId) ?? null : null;
  const logo = gegnerTeam ? getTeamLogoModel(gegnerTeam) : null;
  const wechsel = lage.wechsel ?? 0;
  const stammVerletzt = lage.verletzte.some((v) => v.stamm);

  return (
    <div className="bc fb-kz fb-kz--kopf fb-kz--lage" data-testid="foundation-kopf-lage">
      <KennzahlKachel
        label="Platz"
        gross={lage.platz != null ? `${lage.platz}.` : "—"}
        klein={
          wechsel !== 0 ? (
            <span className={wechsel > 0 ? "fb-kl-auf" : "fb-kl-ab"}>
              {wechsel > 0 ? "▲" : "▼"}
              {Math.abs(wechsel)}
            </span>
          ) : null
        }
        titel="Tabellenplatz. Klick öffnet den Saisonstand."
        tipp={
          lage.platz == null
            ? "Noch keine Wertung in dieser Saison."
            : `${lage.platz}. Platz${lage.ligaName ? ` in ${lage.ligaName}` : ""}${lage.punkte != null ? ` mit ${formatPunkte(lage.punkte)} Punkten` : ""}. ${wechsel > 0 ? `${wechsel} Plätze gewonnen.` : wechsel < 0 ? `${-wechsel} Plätze verloren.` : "Platz gehalten."}`
        }
        onKlick={onOpenSaisonstand}
        testId="kopf-kachel-platz"
      />
      <KennzahlKachel
        label="Form"
        gross={
          lage.form.length > 0 ? (
            <span className="fb-kl-form">
              {lage.form.map((f) => (
                <i key={f.spieltag} className={`is-${f.ton}`} />
              ))}
            </span>
          ) : (
            "—"
          )
        }
        klein={null}
        titel="Form der letzten fünf Spieltage. Klick öffnet den Saisonstand."
        hover={
          <KennzahlHover titel="Form der letzten Spieltage">
            <div className="bc-hk__text">
              {lage.form.length === 0 ? "Noch kein Spieltag gewertet." : lage.form.map((f) => <div key={f.spieltag}>Spieltag {f.spieltag}: {formatPunkte(f.punkte)} Punkte</div>)}
              <div>Grün ab 3 Punkten, gelb ab 2, sonst rot. Der neueste steht rechts.</div>
            </div>
          </KennzahlHover>
        }
        onKlick={onOpenSaisonstand}
        testId="kopf-kachel-form"
      />
      <KennzahlKachel
        label={lage.gegner ? `Spieltag ${lage.gegner.spieltag} gegen` : "Nächster Gegner"}
        gross={
          gegnerTeam && logo ? (
            <span className="fb-kl-gegner">
              {logo.src ? <img src={logo.src} alt="" /> : <span className="fb-kl-kurz">{gegnerTeam.shortCode}</span>}
              {gegnerTeam.shortCode}
            </span>
          ) : (
            "—"
          )
        }
        klein={lage.gegner?.platz != null ? `${lage.gegner.platz}.` : null}
        titel={gegnerTeam ? `Nächster Gegner: ${gegnerTeam.name}. Klick öffnet das Teamprofil.` : "Kein nächster Gegner."}
        tipp={
          gegnerTeam && lage.gegner
            ? `${lage.gegner.heim ? "Heimspiel" : "Auswärts"} gegen ${gegnerTeam.name}${lage.gegner.platz != null ? `, Platz ${lage.gegner.platz}` : ""}.`
            : "Gerade ist kein Gegner angesetzt."
        }
        onKlick={gegnerTeam && onOpenTeam ? () => onOpenTeam(gegnerTeam.teamId) : undefined}
        testId="kopf-kachel-gegner"
      />
      <KennzahlKachel
        label="Verletzte"
        gross={<span className={stammVerletzt ? "fb-kl-ab" : undefined}>{lage.verletzte.length}</span>}
        klein={null}
        titel="Verletzte im eigenen Kader. Klick öffnet den Kader."
        hover={
          <KennzahlHover titel="Verletzte">
            <div className="bc-hk__text">
              {lage.verletzte.length === 0 ? "Niemand ist verletzt." : lage.verletzte.map((v) => <div key={v.id}>{v.name}{v.stamm ? " (Stammspieler)" : ""}</div>)}
              <div>Rot, wenn einer deiner sechs Stärksten ausfällt.</div>
            </div>
          </KennzahlHover>
        }
        onKlick={onOpenKader}
        testId="kopf-kachel-verletzte"
      />
    </div>
  );
}
