"use client";

/** Knopf "Rollen" beim Time-Trial-Block der Taktikseite; oeffnet den Rollen-Bildschirm. Ohne Regel oder im Solo-Rennen gibt es ihn nicht. */
import { useState } from "react";

import ZeitfahrenRollen, { zeitfahrenRollenSatz } from "./ZeitfahrenRollen";
import "./rollen.css";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof ZeitfahrenRollen>, "onSchliessen">;

export default function ZeitfahrenRollenKnopf(props: Props) {
  const [offen, setOffen] = useState(false);
  if (props.fahrer.length === 0 || !zeitfahrenRollenSatz(props.gameState, props.matchdayId)) return null;
  const gesetzt = Object.keys(props.rollen ?? {}).length;
  return (
    <>
      <button type="button" className="elm-waffen__knopf rl-knopf" onClick={() => setOffen(true)} data-testid="rollen-knopf">
        Rollen <small>{gesetzt > 0 ? `${gesetzt} von dir gesetzt` : "Vorschlag steht"}</small>
      </button>
      {offen ? <ZeitfahrenRollen {...props} onSchliessen={() => setOffen(false)} /> : null}
    </>
  );
}
