"use client";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import GrossesPortraet from "../GrossesPortraet";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";

/** Das große Profilbild (Chris, 19.12.: „das große Profilbild will ich zurück“): `GrossesPortraet` (1024er), Kaderplatz als Marke. */
export function StartBild({ data, modell, kaderPlatz }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; kaderPlatz: { platz: number; von: number } | null }) {
  return (
    <div className={`sps-gross${modell.verletzung.verletzt ? " is-verletzt" : ""}`} data-testid="spielerprofil-start-bild">
      <GrossesPortraet className="sps-gross__bild" ersatzKlasse="sps-gross__bild sps-gross__ersatz" url={data.portraitUrl} name={data.name} testId="spielerprofil-portrait-gross" />
      {kaderPlatz ? <span className="sps-nr">Nr. {kaderPlatz.platz} {modell.fremdesTeam ? `bei ${modell.fremdesTeam.kurz}` : "im Kader"}</span> : null}
      {modell.verletzung.verletzt ? <span className="sps-gross__band" title={modell.verletzung.angabe?.satz}>{modell.verletzung.angabe?.diagnose ?? "Verletzt"}{modell.verletzung.angabe ? <small>{modell.verletzung.angabe.ursacheText} · {modell.verletzung.angabe.restText}</small> : null}</span> : null}
    </div>
  );
}
