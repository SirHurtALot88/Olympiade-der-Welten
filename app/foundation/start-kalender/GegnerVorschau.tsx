"use client";

/**
 * Gegnervorschau in „Nächstes Spiel“ (27.12.): wer ihr Star ist, wie sie wohl antreten und wo es gefährlich wird.
 * Reine Anzeige, Inhalt aus `baueGegnerVorschau`.
 */
import { Fragment } from "react";

import { Bild } from "@/app/foundation/start-kalender/teile";
import type { GegnerVorschau, VorschauDisziplin, VorschauSpieler } from "@/lib/foundation/start-kalender/gegner-vorschau";
import { minMaxText } from "@/lib/lineups/gegner-schaetzung";
import { SpielerLink, TeamLink } from "@/components/foundation/broadcast";

export type SpielerBild = (playerId: string) => { src: string | null; kuerzel: string };

export const URTEIL_WORT = { gefahr: "Hier sind sie stärker", chance: "Hier hast du gute Chancen", offen: "Auf Augenhöhe" } as const;

export function VorschauStar({ star, spielerBild, onSpieler }: { star: NonNullable<GegnerVorschau["star"]>; spielerBild: SpielerBild; onSpieler: (id: string) => void }) {
  return (
    <button type="button" className="skal-star" data-testid="gegner-star" onClick={() => onSpieler(star.playerId)}>
      <Bild {...spielerBild(star.playerId)} className="skal-starbild" />
      <span>
        <small>Auf den musst du aufpassen</small>
        <b>{star.name}</b>
        <em>
          Ihr Stärkster in {star.disziplinName}
          {star.spanne ? `, geschätzt ${minMaxText(star.spanne)}` : ""}, etwa Platz {star.ligaPlatz} der Liga
        </em>
      </span>
    </button>
  );
}

function Namen({ namen, feld, spielerBild, onSpieler }: { namen: VorschauSpieler[]; feld: VorschauDisziplin["feld"]; spielerBild: SpielerBild; onSpieler: (id: string) => void }) {
  return (
    <div className={`skal-namen${namen.some((n) => n.teamName) ? " is-feld" : ""}`}>
      {namen.map((n) => (
        <button type="button" key={`${n.teamName ?? ""}${n.playerId}`} onClick={() => onSpieler(n.playerId)} title={[n.name, n.teamName].filter(Boolean).join(" · ")}>
          <Bild {...spielerBild(n.playerId)} className="skal-namenbild" />
          <span>
            {n.name}
            {n.teamName ? (
              <small>
                <TeamLink id={feld.find((g) => g.teamName === n.teamName)?.teamId} als="span">
                  {n.teamName}
                </TeamLink>
              </small>
            ) : null}
          </span>
        </button>
      ))}
    </div>
  );
}

const platz = (rang: number | null) => (rang != null ? `Rang ${rang}` : "Rang offen");

/** Ein Halbsatz je Manager-Typ, für die Zeile „Ihr Manager: …“. */
const MANAGER_WORT = {
  draufgaenger: "Draufgänger, riskiert gern viel",
  ruhig: "ruhig, spielt lieber vorsichtig",
  taktiker: "Taktiker, blufft gern",
  hitzkopf: "Hitzkopf, Rivalen reizen ihn",
} as const;

/** Die Gegner-Zeilen einer Disziplin: beide Ränge, das Urteil und die erwarteten Namen. */
export function VorschauDisziplinBlock({ d, spielerBild, onSpieler }: { d: VorschauDisziplin; spielerBild: SpielerBild; onSpieler: (id: string) => void }) {
  const weitere = d.feldGroesse - d.feld.length;
  return (
    <div className="skal-gegnerblock" data-testid={`gegner-diszi-${d.disciplineId}`}>
      <p className="skal-raenge" title="Rang nach Kaderstärke in dieser Disziplin">
        {d.art === "duell" ? (
          <>
            <span>
              Du <b>{platz(d.rangEigen)}</b>, sie <b>{platz(d.rangGegner)}</b>
            </span>
            {d.urteil ? <em className={`is-${d.urteil}`}>{URTEIL_WORT[d.urteil]}</em> : null}
          </>
        ) : (
          <span>
            Du <b>{platz(d.rangEigen)}</b> · gegen{" "}
            {d.feld.map((g, i) => (
              <Fragment key={g.teamId}>
                {i > 0 ? ", " : null}
                <TeamLink id={g.teamId}>{g.teamName}</TeamLink> {platz(g.rang)}
              </Fragment>
            ))}
            {weitere > 0 ? ` und ${weitere} weitere` : ""}
          </span>
        )}
      </p>
      {d.namen.length > 0 ? <Namen namen={d.namen} feld={d.feld} spielerBild={spielerBild} onSpieler={onSpieler} /> : <p className="skal-still">Wer antritt, ist noch nicht zu erkennen.</p>}
    </div>
  );
}

export function VorschauFuss({ v }: { v: GegnerVorschau }) {
  return (
    <p className="skal-still skal-gegnerfuss" data-testid="gegner-fuss">
      {v.manager ? <span data-testid="gegner-manager">Ihr Manager: {MANAGER_WORT[v.manager]}. </span> : null}
      <span>
        {v.verletzte.length === 0
          ? "Bei ihnen fehlt niemand verletzt."
          : (
              <>
                Bei ihnen verletzt:{" "}
                {v.verletzte.slice(0, 3).map((x, i) => (
                  <Fragment key={x.playerId}>
                    {i > 0 ? ", " : null}
                    <SpielerLink id={x.playerId}>{x.name}</SpielerLink> ({x.angabe})
                  </Fragment>
                ))}
                {v.verletzte.length > 3 ? ` und ${v.verletzte.length - 3} weitere` : ""}.
              </>
            )}
      </span>
      {v.vermutung ? <span> Die Namen sind eine Vermutung, mehr Scouting macht sie sicherer.</span> : null}
    </p>
  );
}
