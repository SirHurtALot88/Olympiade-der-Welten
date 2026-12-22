"use client";

import type { ReactNode } from "react";

import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import { wertSchluessel, type Zusammenfassung } from "@/lib/foundation/spielerprofil-disziplinen-modell";
import { HoverListe, type HoverZeile } from "../gemeinsam/HoverListe";
import type { KopfKachel } from "../gemeinsam/ProfilKopf";
import { MedailleZeichen } from "../start/Zeichen";
import { eckeHover } from "./DisziplinNetz";
import { de, tipEignung, type HoverKontext } from "./hover";

const liste = (titel: string, zeilen: HoverZeile[], fuss?: string) => <HoverListe titel={titel} zeilen={zeilen} fuss={fuss} />;
const strich = <span className="spd-nix">–</span>;
/** Kurze Zusatzangabe untereinander, damit sie auch in der schmalen Kachel ganz lesbar bleibt. */
const Zweizeilig = ({ oben, unten }: { oben: ReactNode; unten: ReactNode }) => (
  <span className="spd-2z">
    <span>{oben}</span>
    <span>{unten}</span>
  </span>
);

/** Die acht Kacheln im Kopf (Mockup): beste Disziplin, Stamm, Ø Eignung, Ecken, Top 50, Saison, Medaillen. */
export function disziplinKacheln(ktx: HoverKontext, z: Zusammenfassung): KopfKachel[] {
  const { modell, name } = ktx;
  const saison = modell.saisonNummer ?? "";
  const b = z.beste;
  const tip = b ? tipEignung(ktx, b) : null;
  const ecke = (titel: string, id: string, e: Zusammenfassung["staerksteEcke"]): KopfKachel => {
    const hover = e ? eckeHover(ktx, e) : null;
    return {
      id,
      titel,
      wert: e && wertSchluessel(e.wert) != null ? e.wert.text : strich,
      klein: e ? `${e.name}${e.kaderRang != null ? ` · Nr. ${e.kaderRang}` : ""}` : modell.verdeckt ? "verdeckt" : undefined,
      hover: hover ? liste(String(hover.titel), hover.zeilen ?? []) : null,
    };
  };
  const laufbahn = z.laufbahn;
  const medaillen: Array<["gold" | "silber" | "bronze" | "podium", number]> =
    laufbahn.silber != null ? [["gold", laufbahn.gold ?? 0], ["silber", laufbahn.silber], ["bronze", laufbahn.bronze ?? 0]] : [["gold", laufbahn.gold ?? 0], ["podium", laufbahn.podium ?? 0]];
  return [
    {
      id: "beste",
      titel: "Beste Disziplin",
      wert: b ? (
        <>
          <DisziplinIkon disciplineId={b.id} label={b.name} size="0.9em" />
          {b.wert.text}
        </>
      ) : (
        strich
      ),
      klein: b ? <Zweizeilig oben={b.name} unten={b.liga.rang != null ? `Alle ${b.liga.rang}.` : null} /> : undefined,
      hover: tip ? liste(String(tip.titel), tip.zeilen ?? [], typeof tip.fuss === "string" ? tip.fuss : undefined) : null,
    },
    {
      id: "stamm",
      titel: "Stammplätze",
      wert: modell.verdeckt ? strich : z.stamm.length,
      klein: modell.verdeckt ? "verdeckt" : `/ 20 · Nr. 1 in ${z.nummerEins}`,
      hover: modell.verdeckt ? null : liste("Unter den Besten des Kaders", z.stamm.map((d) => ({ name: d.name, wert: `Nr. ${d.kader.rang} bei ${d.plaetze} Plätzen` }))),
    },
    {
      id: "oe",
      titel: "Ø Eignung",
      wert: z.oeWert.von != null ? z.oeWert.text : strich,
      klein: z.oeLiga != null ? `Liga ${de(z.oeLiga)}` : modell.verdeckt && z.oeWert.von == null ? "verdeckt" : undefined,
      hover: liste(
        "Schnitt aller 20 Disziplinen",
        [
          { name, wert: z.oeWert.text },
          ...(modell.verdeckt ? [] : [{ name: `${ktx.liga}, Mitte`, wert: de(z.oeLiga) }, { name: "Kader-Schnitt", wert: de(z.oeKader) }]),
        ],
        "Jedes Attribut zählt über alle 20 Disziplinen etwa gleich viel, der Schnitt liegt nahe an der Stärke.",
      ),
    },
    ecke("Stärkste Ecke", "ecke-stark", z.staerksteEcke),
    ecke("Schwächste Ecke", "ecke-schwach", z.schwaechsteEcke),
    {
      id: "top50",
      titel: "Top 50 aller Spieler",
      wert: z.top50 ? z.top50.length : strich,
      klein: z.top50 ? `/ 20 · von ${z.ligaVon} Spielern` : modell.verdeckt ? "verdeckt" : undefined,
      hover: z.top50 ? liste("Disziplinen unter den besten 50", z.top50.map((d) => ({ name: d.name, wert: `Rang ${d.liga.rang}` }))) : null,
    },
    {
      id: "saison",
      titel: `Saison ${saison}`,
      wert: z.bestritten ? z.bestritten.length : strich,
      klein: z.bestritten ? `/ 20 · ${de(z.saisonPp ?? 0)} PP` : modell.verdeckt ? "verdeckt" : undefined,
      hover: z.bestritten
        ? liste(`Bestrittene Disziplinen in Saison ${saison}`, z.bestritten.map((d) => ({ name: d.name, wert: `${d.saison.einsaetze} × · ${de(d.saison.pp)} PP` })))
        : null,
    },
    {
      id: "medaillen",
      titel: "Medaillen Laufbahn",
      wert:
        !modell.verdeckt && laufbahn.gold != null ? (
          <span className="spd-mz spd-mz--kopf">
            {medaillen.map(([art, n]) => (
              <span key={art} className={n ? undefined : "is-leer"}>
                <MedailleZeichen stufe={art} />
                {n}
              </span>
            ))}
          </span>
        ) : (
          strich
        ),
      klein: !modell.verdeckt && laufbahn.gold != null ? <Zweizeilig oben={laufbahn.mitMedaille.length} unten="Disz." /> : modell.verdeckt ? "verdeckt" : undefined,
      hover: modell.verdeckt
        ? null
        : liste(
            "Medaillen nach Disziplin",
            [...laufbahn.mitMedaille]
              .sort((a, b2) => (b2.laufbahn.gold ?? 0) - (a.laufbahn.gold ?? 0))
              .map((d) => ({
                name: d.name,
                wert: d.laufbahn.silber != null ? `${d.laufbahn.gold} · ${d.laufbahn.silber} · ${d.laufbahn.bronze}` : `${d.laufbahn.gold} · ${d.laufbahn.podium}`,
              })),
            laufbahn.silber != null ? "Gold · Silber · Bronze" : "Gold · Platz 2 oder 3",
          ),
    },
  ];
}
