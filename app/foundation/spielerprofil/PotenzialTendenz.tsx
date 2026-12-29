/** Tendenz und Scout-Satz unter dem Potenzial; nur mit der Regel „unsicheres Potenzial“ im Spielstand. */
import type { GameState } from "@/lib/data/olyDataTypes";
import { potenzialTendenzText } from "@/lib/foundation/potenzial-tendenz-text";
import { attributSkalaFaktorFuer } from "@/lib/resolve/attribut-skala";
import { potenzialUnsicherFuer } from "@/lib/resolve/potenzial-unsicher";
import "./potenzial-tendenz.css";

export function PotenzialTendenz({ gameState, playerId, sichtbar, ohneZahl, kurz }: { gameState: GameState | null; playerId: string; sichtbar: boolean; ohneZahl: boolean; /** Nur EIN Satz (Kurzprofil, Verhandlungstisch): die Tendenz, sonst der Hinweis. */ kurz?: boolean }) {
  if (!sichtbar || !gameState || potenzialUnsicherFuer(gameState) !== "neu") return null;
  const eintrag = gameState.playerPotential?.find((r) => r.playerId === playerId);
  if (!eintrag) return null;
  const trend = eintrag.potenzialTrend;
  const { tendenz, hinweis } = potenzialTendenzText({
    delta: trend ? trend.delta * attributSkalaFaktorFuer(gameState) : null,
    grund: trend?.grund ?? null,
    bereiche: trend?.bereiche ?? null,
    klarheit: eintrag.potenzialKlarheit ?? null,
    ohneZahl,
    mitBezug: kurz,
  });
  if (!tendenz && !hinweis) return null;
  return (
    <div className="potenzial-tendenz" data-testid="potenzial-tendenz">
      {tendenz ? (
        <p>
          <b className={`is-${tendenz.richtung}`}>{tendenz.text}</b> {kurz ? (tendenz.bereich ?? tendenz.satz) : tendenz.satz}
        </p>
      ) : null}
      {/* Die Tafel ist schmal: der Bereichs-Satz steht an der Stelle des Klarheits-Hinweises, keine dritte Zeile. */}
      {!kurz && tendenz?.bereich ? <p>{tendenz.bereich}</p> : hinweis && !(kurz && tendenz) ? <p className="is-hinweis">{hinweis}</p> : null}
    </div>
  );
}
