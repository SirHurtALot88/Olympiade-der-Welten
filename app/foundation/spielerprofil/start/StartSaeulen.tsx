"use client";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { stufeFuer, stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { achseVonKategorie, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { medianWert } from "@/lib/foundation/spielerprofil-start-modell";
import { Tafel, achseKlasse, zahl } from "../bausteine";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { FeldKaestchen, type StartFelder } from "./start-felder";

const SAEULE_MAX = 90;
const REIHENFOLGE: readonly AchseId[] = ["pow", "spe", "men", "soc"];
const BEREICH_NAME: Record<AchseId, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };

/**
 * Alle 20 Disziplinen als Säulen in vier Bereichen (Chris, 19.12.: „die Grafik für Diszis finde ich gut“). Höhe = Eignungswert,
 * Farbe der Säule = Stufe auf der gewählten Skala, darunter der Wert als Kästchen und das Icon. Strich = Mitte des Vergleichsfelds,
 * Punkt = in dieser Disziplin schon gepunktet (steht im Hover der Säule).
 */
export function StartSaeulen({
  data,
  modell,
  felder,
  onOpenDisziplin,
}: {
  data: PlayerDetailDrawerData;
  modell: SpielerprofilModell;
  felder: StartFelder;
  onOpenDisziplin: (id: string) => void;
}) {
  const nebel = modell.nebel;
  return (
    <Tafel
      titel="Disziplinen"
      rechts={<SkalaSchild skala={felder.skala} name={felder.feldName} />}
      testId="spielerprofil-disziplinen-saeulen"
      className="sps-disziplinen"
    >
      <div className="sps-saeulen">
        {REIHENFOLGE.map((achse) => {
          const gruppe = data.disciplineValues.filter((zeile) => achseVonKategorie(zeile.category) === achse);
          const karte = data.axisCards.find((eintrag) => eintrag.id === achse);
          return (
            <div key={achse} className={`sps-sg ${achseKlasse(achse)}`}>
              <div className="sps-col">
                {gruppe.map((zeile) => {
                  const feld = felder.disziplin(zeile.id);
                  const wert = zeile.value;
                  const unten = nebel && wert != null && modell.nebelBreite > 0 ? Math.floor(wert / modell.nebelBreite) * modell.nebelBreite : wert;
                  const erg = stufeFuer({ wert: unten, skala: felder.skala, grenzen: feld ? stufe7GrenzenAusFeld(feld) : null });
                  const mitte = feld ? medianWert(feld) : null;
                  const gepunktet = !nebel && (zeile.seasonAppearances ?? 0) > 0;
                  const hoehe = wert != null ? Math.min(100, Math.max(4, ((nebel ? unten ?? 0 : wert) / SAEULE_MAX) * 100)) : 0;
                  return (
                    <button
                      key={zeile.id}
                      type="button"
                      className={`sps-sa${erg ? ` wk-${erg.farbe}` : ""}`}
                      data-disziplin={zeile.id}
                      data-stufe={erg?.stufe ?? undefined}
                      title={`${zeile.label}${nebel || wert == null ? "" : ` ${zahl(wert, 1)}`}${gepunktet ? " · schon gepunktet" : ""}`}
                      onClick={() => onOpenDisziplin(zeile.id)}
                    >
                      <i style={{ height: `${hoehe}%` }}>{gepunktet ? <b className="sps-punkt" /> : null}</i>
                      {mitte != null ? <u style={{ bottom: `${Math.min(100, (mitte / SAEULE_MAX) * 100)}%` }} /> : null}
                    </button>
                  );
                })}
              </div>
              <div className="sps-fuss">
                {gruppe.map((zeile) => (
                  <FeldKaestchen key={zeile.id} wert={zeile.value} feld={felder.disziplin(zeile.id)} felder={felder} modell={modell} />
                ))}
              </div>
              <div className="sps-fuss">
                {gruppe.map((zeile) => (
                  <span key={zeile.id} className="sps-ik" title={zeile.label}>
                    <DisziplinIkon disciplineId={zeile.id} label={zeile.label} size="1.25em" rand="0" />
                  </span>
                ))}
              </div>
              <div className="sps-ach">
                <span>{BEREICH_NAME[achse]}</span>
                {nebel ? <b className="spr-t is-stumm">?</b> : <WertKaestchen wert={karte?.value ?? null} skala="fest" feldName="Fest 0 bis 100" text={zahl(karte?.value ?? null, 0)} />}
              </div>
            </div>
          );
        })}
      </div>
    </Tafel>
  );
}

