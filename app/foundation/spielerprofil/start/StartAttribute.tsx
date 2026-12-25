"use client";

import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { LeidenIcon } from "@/components/foundation/leiden";
import "@/components/foundation/leiden/leiden.css";
import { useFoundationStateOptional } from "@/lib/foundation/foundation-state-context";
import { leidenAnsichtFuer } from "@/lib/leiden/leiden-ansicht";
import { deltaKlasse, deltaTon, formatDelta } from "@/components/foundation/broadcast/Delta";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { ACHSEN, ATTRIBUT_LABEL } from "@/lib/foundation/spielerprofil-modell";
import type { EntwicklungStart } from "@/lib/foundation/spielerprofil-start-modell";
import type { PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";
import { Tafel, achseKlasse, zahl } from "../bausteine";
import { AchsenSpanne, AttributWert, attributFarbWert, bereichMassstab } from "../stufen-anzeige";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";

/** Pfeil und Veränderung seit Saisonstart in Richtungsfarbe (nur Plus und Minus, Farbkonzept). */
export function DeltaPfeil({ wert, nk = 1 }: { wert: number; nk?: number }) {
  const ton = deltaTon(wert);
  if (ton === "null") return <span className={deltaKlasse(wert)}>±{zahl(0, nk)}</span>;
  return (
    <span className={deltaKlasse(wert)}>
      {wert > 0 ? "▲" : "▼"} {formatDelta(wert, nk)}
    </span>
  );
}

/** Attribute in vier Bereichen, zweispaltig (Power und Speed links, Mental und Social rechts), Veränderung seit Saisonstart je Attribut. */
export function StartAttribute({ data, modell, entwicklung }: { data: PlayerDetailDrawerData; modell: SpielerprofilModell; entwicklung: EntwicklungStart | null }) {
  const zeilen = new Map(data.attributeStats.map((zeile) => [zeile.key, zeile] as const));
  const reihenfolge = ["pow", "men", "spe", "soc"] as const;
  // Leiden des eigenen Spielers: welches Attribut ist wie stark vermindert.
  const betrachterTeamId = useFoundationStateOptional()?.activeManagerTeamId ?? null;
  const leiden = leidenAnsichtFuer(modell.gameState, data.playerId, betrachterTeamId);
  return (
    <Tafel titel="Attribute" rechts={<SkalaSchild skala="fest" name="Bereiche relativ · Attribute echt" />} testId="spielerprofil-attribute" className="sps-attribute">
      <div className="sps-vier">
        {reihenfolge.map((id) => {
          const achse = ACHSEN.find((a) => a.id === id)!;
          // Kopf = Mittel der drei Attribute der Gruppe (Chris, 20.12.), nicht der gespeicherte Kernwert der Achse, der davon abweichen kann.
          const attributWerte = achse.attribute.map((attribut) => zeilen.get(attribut)?.value ?? null);
          const kopfWert = attributWerte.every((w): w is number => w != null && Number.isFinite(w)) ? attributWerte.reduce((a, b) => a + b, 0) / attributWerte.length : null;
          // Der Bereich steht wie die Stärke oben relativ zur Welt (Chris, 22.12.), sonst passen die vier Zahlen nicht zu ihr.
          const kopfRelativ = kopfWert == null ? null : modell.staerkeRelativ(kopfWert);
          return (
            <div key={id} className={`sps-grp ${achseKlasse(id)}`}>
              <div className="sps-gh">
                <span className="sps-ach">{achse.kategorie === "power" ? "Power" : achse.kategorie === "speed" ? "Speed" : achse.kategorie === "mental" ? "Mental" : "Social"}</span>
                {modell.nebel ? <AchsenSpanne modell={modell} achse={id} basis="attribute" relativ={modell.staerkeRelativ} /> : <WertKaestchen wert={kopfRelativ} {...bereichMassstab(modell, id)} tip={[kopfWert == null ? null : `Relativ wie die Stärke oben. Echter Schnitt der drei Attribute: ${zahl(kopfWert, 0)}.`, bereichMassstab(modell, id).tip].filter(Boolean).join(" ") || undefined} text={zahl(kopfRelativ, 0)} />}
              </div>
              {achse.attribute.map((attribut) => {
                const zeile = zeilen.get(attribut);
                const wert = zeile?.value ?? null;
                const verlauf = entwicklung?.jeAttribut.get(attribut as PlayerGeneratorAttributeName);
                return (
                  <div key={attribut} className="sps-az" data-attribut={attribut}>
                    <span className="n">
                      {ATTRIBUT_LABEL[attribut]}
                      {(leiden.art === "bekannt" ? leiden.eintraege : []).map((e) => {
                        const weg = e.abzug.find((a) => a.attribut === attribut);
                        return weg ? (
                          <span key={e.id} className="leiden-attribut" title={`${e.name}: −${zahl(weg.punkte, 1)} Punkte`} data-testid="leiden-attribut">
                            <LeidenIcon id={e.id} groesse={14} hover={false} />
                          </span>
                        ) : null;
                      })}
                    </span>
                    {verlauf && !modell.nebel ? <DeltaPfeil wert={verlauf.delta} /> : null}
                    <AttributWert wert={wert} unten={attributFarbWert(zeile)} text={zeile?.rangeLabel ?? zeile?.ratingLabel ?? "?"} />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </Tafel>
  );
}
