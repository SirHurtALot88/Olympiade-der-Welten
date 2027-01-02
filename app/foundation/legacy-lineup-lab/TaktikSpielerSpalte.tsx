"use client";

/**
 * RECHTE SPALTE der Taktikseite (Skizze 02.01.): der angeklickte Spieler mit seinem Platz, den 20 Disziplinen und dem
 * nächsten Spieltag. Reine Anzeige: alle Zahlen kommen fertig aus der Einsatzliste bzw. aus dem Spielstand.
 */
import type { ReactNode } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { SpielerBildLink } from "@/app/foundation/shared/ProfilBild";
import { BcMoralGesicht, NamenLink } from "@/components/foundation/broadcast";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { PassendText } from "@/components/foundation/PassendText";
import { SpielerKreis } from "./SpielerKreis";

export type SpalteDisziplin = {
  id: string;
  name: string;
  /** Eignung (ohne Rolle). */
  wert: number | null;
  grenzen: readonly number[] | null;
  heute: boolean;
};

export type SpalteDanach = {
  disziplinId: string;
  name: string;
  plaetze: number;
  beste: Array<{ activePlayerId: string; playerId: string; name: string; portraitUrl: string | null; wert: number }>;
};

export type SpalteSpieler = {
  playerId: string;
  activePlayerId: string;
  name: string;
  portraitUrl: string | null;
  klasse: string | null;
  klassenFarbe: string | undefined;
  moral: number | null;
  /** Rolle und Wert auf dem gezeigten Platz. */
  platz: { rolle: string; wert: string; disziplinId: string; disziplinName: string } | null;
  ausdauerKosten: string | null;
  muedeVorher: number | null;
  muedeNachher: number | null;
  verletzung: string | null;
  verletzungTon: "rot" | "gelb" | null;
};

export function TaktikSpielerSpalte({
  spieler,
  disziplinen,
  danachName,
  danach,
  schonen,
  onProfil,
  onSpieler,
  fuss,
  extra,
}: {
  spieler: SpalteSpieler | null;
  /** Vier Spalten zu je fünf: Power, Speed, Mental, Social. */
  disziplinen: SpalteDisziplin[][];
  danachName: string | null;
  danach: SpalteDanach[];
  schonen: Array<{ activePlayerId: string; name: string }>;
  onProfil: () => void;
  onSpieler: (activePlayerId: string) => void;
  fuss: ReactNode;
  /** Wechselnder Block (z. B. Ausdauer-Rechnung), unter der Ausdauerzeile. */
  extra?: ReactNode;
}) {
  return (
    <div className="tk-sp" data-testid="tk-spieler">
      {spieler ? (
        <>
          <header className="tk-sp__kopf">
            <SpielerBildLink id={spieler.playerId}>
              <SpielerKreis klasse="tk-sp__por" spielerId={spieler.playerId} url={spieler.portraitUrl} name={spieler.name} />
            </SpielerBildLink>
            <div className="tk-sp__wer">
              <PassendText mindest={0.55} className="tk-sp__nm">
                <NamenLink onOpen={onProfil} titel={`${spieler.name} · Spielerprofil öffnen`} testId="tk-sp-name">
                  {spieler.name}
                </NamenLink>
              </PassendText>
              <span className="tk-sp__kl">
                <span style={{ color: spieler.klassenFarbe }}>{spieler.klasse}</span>
                {spieler.moral != null ? (
                  <span className="tk-sp__moral" title={`Moral ${Math.round(spieler.moral)}`}>
                    <BcMoralGesicht wert={spieler.moral} />
                  </span>
                ) : null}
              </span>
            </div>
          </header>

          {spieler.platz ? (
            <div className="tk-sp__platz" title={spieler.platz.disziplinName}>
              <DisziplinIkon disciplineId={spieler.platz.disziplinId} label={spieler.platz.disziplinName} size="1.4em" rand="6px" />
              <b>{spieler.platz.rolle}</b>
              <strong className="bc-t">{spieler.platz.wert}</strong>
            </div>
          ) : null}

          <dl className="tk-sp__dl">
            <div>
              <dt>Kostet Ausdauer</dt>
              <dd className="bc-t is-rot">{spieler.ausdauerKosten ?? "–"}</dd>
            </div>
            <div>
              <dt>Müde danach</dt>
              <dd className="bc-t">
                {spieler.muedeNachher != null ? (
                  <>
                    <MuedeBalken vorher={spieler.muedeVorher ?? 0} nachher={spieler.muedeNachher} />
                    {Math.round(spieler.muedeVorher ?? 0)} → <b>{Math.round(spieler.muedeNachher)}</b>
                  </>
                ) : (
                  "–"
                )}
              </dd>
            </div>
            <div>
              <dt>Kann sich verletzen</dt>
              <dd className={`bc-t${spieler.verletzungTon ? ` is-${spieler.verletzungTon}` : ""}`}>{spieler.verletzung ?? "–"}</dd>
            </div>
          </dl>
          {extra}

          <h4 className="tk-sp__h">So gut ist er</h4>
          <div className="tk-sp__raster" data-testid="tk-zwanzig">
            {disziplinen.map((spalte, i) => (
              <div key={i} className="tk-sp__sp">
                {spalte.map((d) => (
                  <div key={d.id} className={`tk-sp__d${d.heute ? " is-heute" : ""}`} title={`Eignung ${d.name}`}>
                    <span>
                      <DisziplinIkon disciplineId={d.id} label={d.name} size="1.15em" rand="4px" />
                      <WertKaestchen wert={d.wert} skala="absolut" grenzen={d.grenzen} ohneHover text={d.wert != null ? d.wert.toFixed(1).replace(".", ",") : "–"} />
                    </span>
                    <small>{d.name}</small>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="elm-leer">Auf einen Spieler klicken, dann steht er hier.</p>
      )}

      {danachName && danach.length ? (
        <div className="tk-sp__danach" data-testid="tk-danach">
          <h4 className="tk-sp__h">Danach: {danachName}</h4>
          {danach.map((d) => (
            <div key={d.disziplinId} className="tk-sp__dz">
              <DisziplinIkon disciplineId={d.disziplinId} label={d.name} size="1.4em" rand="6px" />
              <span className="tk-sp__dzn">
                <b>{d.name}</b>
                <small>{d.plaetze} Plätze</small>
              </span>
              {d.beste.map((b) => (
                <button key={b.activePlayerId} type="button" className="tk-sp__best" title={`${b.name}: Eignung ${b.wert.toFixed(1).replace(".", ",")}`} onClick={() => onSpieler(b.activePlayerId)}>
                  <SpielerKreis klasse="tk-sp__bpor" spielerId={b.playerId} url={b.portraitUrl} name={b.name} />
                  <b className="bc-t">{Math.round(b.wert)}</b>
                </button>
              ))}
            </div>
          ))}
          {schonen.length ? (
            <button type="button" className="tk-sp__schonen" onClick={() => onSpieler(schonen[0]!.activePlayerId)} title="Sie werden danach wieder gebraucht und sind heute schon müde.">
              {schonen.map((s) => s.name).join(" und ")} schonen?
            </button>
          ) : null}
        </div>
      ) : null}

      <footer className="tk-sp__fuss">{fuss}</footer>
    </div>
  );
}

/** Balken „jetzt“ plus das, was dieser Einsatz dazu bringt (orange schraffiert). */
export function MuedeBalken({ vorher, nachher }: { vorher: number; nachher: number }) {
  const a = Math.max(0, Math.min(100, vorher));
  const b = Math.max(a, Math.min(100, nachher));
  return (
    <span className="tk-muede" aria-hidden="true">
      <i style={{ width: `${a}%` }} />
      <u style={{ left: `${a}%`, width: `${b - a}%` }} />
    </span>
  );
}
