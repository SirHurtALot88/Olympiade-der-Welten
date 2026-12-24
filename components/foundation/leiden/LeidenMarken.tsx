import type { GameState } from "@/lib/data/olyDataTypes";
import { leidenAnsichtFuer } from "@/lib/leiden/leiden-ansicht";
import { LeidenBehandlungKasten } from "./LeidenBehandlungKasten";
import { LeidenIcon } from "./LeidenIcon";
import "./leiden.css";

/** Die Leiden-Symbole eines Spielers (Kader, Einsatzliste, Markt). Ohne sichtbares Leiden: nichts. */
export function LeidenMarken({
  gameState,
  playerId,
  viewerTeamId,
  groesse = 16,
  className,
  mitName = false,
}: {
  gameState: GameState | null | undefined;
  playerId: string | null | undefined;
  viewerTeamId: string | null | undefined;
  groesse?: number;
  className?: string;
  /** Mit Namen und Stufe daneben (Profilkopf); sonst nur das Symbol. */
  mitName?: boolean;
}) {
  const ansicht = leidenAnsichtFuer(gameState, playerId, viewerTeamId);
  if (ansicht.art === "nichts") return null;
  return (
    <span className={`leiden-marken${className ? ` ${className}` : ""}`} data-testid="leiden-marken">
      {ansicht.art === "auffaellig" ? (
        <span className="leiden-auffaellig" title={ansicht.hover} data-testid="leiden-auffaellig">
          ?
        </span>
      ) : (
        ansicht.eintraege.map((e) => (
          <span key={e.id} className={`leiden-marke${mitName ? " is-pille" : ""}`} title={e.hover}>
            <LeidenIcon id={e.id} groesse={groesse} hover={false} />
            {mitName ? <span>{e.zusatz ? `${e.name} · ${e.zusatz}` : e.name}</span> : null}
          </span>
        ))
      )}
    </span>
  );
}

/** Der Abschnitt „Zustand“ in der Akte: je Leiden Name, Stufe, Anlass, Wirkung und Behandlung im Klartext. */
export function LeidenAkte({ gameState, playerId, viewerTeamId }: { gameState: GameState | null | undefined; playerId: string; viewerTeamId: string | null | undefined }) {
  const ansicht = leidenAnsichtFuer(gameState, playerId, viewerTeamId);
  if (ansicht.art === "nichts") return null;
  return (
    <section className="leiden-akte" data-testid="leiden-akte">
      <h4>Zustand</h4>
      {ansicht.art === "auffaellig" ? (
        <p className="leiden-akte__zeile">{ansicht.hover}</p>
      ) : (
        ansicht.eintraege.map((e) => (
          <div key={e.id} className="leiden-akte__fall">
            <LeidenIcon id={e.id} groesse={28} hover={false} />
            <div>
              <b>{e.name}</b>
              {e.zusatz ? <em>{e.zusatz}</em> : null}
              {e.ausloeser ? <p className="leiden-akte__zeile">Anlass: {e.ausloeser}</p> : null}
              {e.attribute || e.folgen ? <p className="leiden-akte__zeile leiden-akte__wirkung">{[e.attribute, e.folgen].filter(Boolean).join(" · ")}</p> : null}
              {e.behandlung ? <p className="leiden-akte__zeile">{e.behandlung}</p> : null}
              {ansicht.voll && viewerTeamId ? <LeidenBehandlungKasten gameState={gameState!} teamId={viewerTeamId} playerId={playerId} leidenId={e.id} /> : null}
            </div>
          </div>
        ))
      )}
    </section>
  );
}
