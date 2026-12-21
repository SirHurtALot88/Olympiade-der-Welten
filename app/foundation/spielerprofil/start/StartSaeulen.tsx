"use client";

import { useEffect, useState } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { SkalaSchild, WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { stufeFuer, stufe7GrenzenAusFeld } from "@/lib/foundation/stufen-farbe";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { achseVonKategorie, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { medianWert } from "@/lib/foundation/spielerprofil-start-modell";
import { Tafel, achseKlasse, zahl } from "../bausteine";
import type { SpielerprofilModell } from "../use-spielerprofil-modell";
import { NetzKoerper, NetzVergleichsWahl, useNetzDaten, type NetzAnsicht } from "./StartNetz";
import { FeldKaestchen, type StartFelder } from "./start-felder";

/** Gemerkter Wunsch (Balken oder Netz); Standard bleibt BALKEN wie bisher (Chris, 20.12.). */
const ANSICHT_SCHLUESSEL = "oly-profil-disziplinen-ansicht";

const SAEULE_MAX = 90;
const REIHENFOLGE: readonly AchseId[] = ["pow", "spe", "men", "soc"];
const BEREICH_NAME: Record<AchseId, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };

/**
 * Alle 20 Disziplinen als Säulen in vier Bereichen (Chris, 19.12.: „die Grafik für Diszis finde ich gut“). Höhe = Eignungswert,
 * Farbe der Säule = Stufe auf der gewählten Skala, darunter der Wert als Kästchen und das Icon. Strich = Mitte der Liga des Spielers in
 * dieser Disziplin (Chris, 20.12.: statt einer festen 50 sieht man, ob er darüber oder darunter liegt; gilt auf beiden Skalen, das Feld
 * ist immer das der Liga, `modell.liga`). Punkt = in dieser Disziplin schon gepunktet (steht im Hover der Säule).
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
  const ligaName = modell.liga?.name ?? "Liga";
  const [ansicht, setAnsicht] = useState<NetzAnsicht>("balken");
  const [gegnerId, setGegnerId] = useState<string | null>(null);
  const [wahlOffen, setWahlOffen] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem(ANSICHT_SCHLUESSEL) === "netz") setAnsicht("netz");
    } catch {
      /* ohne Speicher bleibt es bei den Balken */
    }
  }, []);
  const waehleAnsicht = (neu: NetzAnsicht) => {
    setAnsicht(neu);
    setWahlOffen(false);
    try {
      window.localStorage.setItem(ANSICHT_SCHLUESSEL, neu);
    } catch {
      /* egal */
    }
  };
  const netz = useNetzDaten(data, modell, felder, ansicht === "netz", gegnerId);
  const zeigtNetz = ansicht === "netz" && netz != null;
  return (
    <Tafel
      titel="Disziplinen"
      rechts={
        <>
          {zeigtNetz ? <NetzVergleichsWahl data={data} modell={modell} gegnerId={gegnerId} setGegnerId={setGegnerId} onOffen={setWahlOffen} /> : null}
          <span className="sps-schalter" role="group" aria-label="Disziplinen als Balken oder als Netz zeigen" data-testid="spielerprofil-disziplinen-schalter">
            {(["balken", "netz"] as const).map((art) => (
              <button
                key={art}
                type="button"
                className={ansicht === art ? "is-an" : undefined}
                aria-pressed={ansicht === art}
                aria-label={art === "balken" ? "Disziplinen als Balken zeigen" : "Disziplinen als Netz zeigen"}
                data-testid={`spielerprofil-disziplinen-${art}`}
                onClick={() => waehleAnsicht(art)}
              >
                {art === "balken" ? "BALKEN" : "NETZ"}
              </button>
            ))}
          </span>
          {!zeigtNetz && modell.liga ? (
            <span className="sps-mitte" title={`Der Strich in jeder Säule ist die Mitte der ${ligaName} in dieser Disziplin: darüber ist der Spieler besser als die Hälfte der Liga`}>
              <u aria-hidden /> Mitte {ligaName}
            </span>
          ) : null}
          <SkalaSchild skala={felder.skala} name={felder.feldName} />
        </>
      }
      testId="spielerprofil-disziplinen-saeulen"
      className={`sps-disziplinen${zeigtNetz ? " is-netz" : ""}${wahlOffen ? " is-wahl" : ""}`}
    >
      {zeigtNetz ? (
        <NetzKoerper daten={netz} data={data} modell={modell} felder={felder} onOpenDisziplin={onOpenDisziplin} />
      ) : (
      <div className="sps-saeulen">
        {REIHENFOLGE.map((achse) => {
          const gruppe = data.disciplineValues.filter((zeile) => achseVonKategorie(zeile.category) === achse);
          // Kopf = Mittel der Disziplin-Eignungen der Gruppe (Chris, 20.12.), nicht der gespeicherte Kernwert der Achse.
          const gruppenWerte = gruppe.map((zeile) => zeile.value).filter((w): w is number => w != null && Number.isFinite(w));
          const kopfWert = gruppenWerte.length > 0 ? gruppenWerte.reduce((a, b) => a + b, 0) / gruppenWerte.length : null;
          return (
            <div key={achse} className={`sps-sg ${achseKlasse(achse)}`}>
              <div className="sps-col">
                {gruppe.map((zeile) => {
                  const feld = felder.disziplin(zeile.id);
                  const wert = zeile.value;
                  const unten = nebel && wert != null && modell.nebelBreite > 0 ? Math.floor(wert / modell.nebelBreite) * modell.nebelBreite : wert;
                  const erg = stufeFuer({ wert: unten, skala: felder.skala, grenzen: feld ? stufe7GrenzenAusFeld(feld) : null });
                  const mitte = medianWert(modell.liga?.disziplinen.get(zeile.id) ?? []);
                  const gepunktet = !nebel && (zeile.seasonAppearances ?? 0) > 0;
                  const hoehe = wert != null ? Math.min(100, Math.max(4, ((nebel ? unten ?? 0 : wert) / SAEULE_MAX) * 100)) : 0;
                  return (
                    <button
                      key={zeile.id}
                      type="button"
                      className={`sps-sa${erg ? ` wk-${erg.farbe}` : ""}`}
                      data-disziplin={zeile.id}
                      data-stufe={erg?.stufe ?? undefined}
                      title={`${zeile.label}${nebel || wert == null ? "" : ` ${zahl(wert, 1)}`}${mitte != null ? ` · Mitte ${ligaName} ${zahl(mitte, 0)}` : ""}${gepunktet ? " · schon gepunktet" : ""}`}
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
                {nebel ? <b className="spr-t is-stumm">?</b> : <WertKaestchen wert={kopfWert} skala="fest" feldName="Fest 0 bis 100" tip="Mittel der Disziplin-Eignungen" text={zahl(kopfWert, 0)} />}
              </div>
            </div>
          );
        })}
      </div>
      )}
    </Tafel>
  );
}

