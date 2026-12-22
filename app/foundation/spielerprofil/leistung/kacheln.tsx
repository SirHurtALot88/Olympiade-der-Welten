/** Die neun Kacheln des Kopfs „Saison bisher“, jede mit Auflistung im Hover (`ProfilKopf`). */
import { DisziplinIkon } from "@/app/foundation/DisciplineIcon";
import type { SaisonLeistung } from "@/lib/foundation/spielerprofil-leistung-saison";

import type { KopfKachel } from "../gemeinsam/ProfilKopf";
import { HoverListe } from "../gemeinsam/HoverListe";
import { MedailleZeichen } from "../start/Zeichen";
import { Delta, NIX, RangKaestchen, de, vz } from "./teile";

const MEDAILLE_NAME = { gold: "Gold", silber: "Silber", bronze: "Bronze" } as const;

export function baueKacheln(l: SaisonLeistung, name: string, label: (disziplinId: string) => string): KopfKachel[] {
  const { kopf } = l;
  const ein = (spieltag: number, disziplinId: string) => (
    <>
      <DisziplinIkon disciplineId={disziplinId} label={label(disziplinId)} />
      ST {spieltag} · {label(disziplinId)}
    </>
  );
  const tage = (liste: number[]) => (liste.length ? `ST ${liste.join(", ")}` : "keine");
  const e = kopf.einsaetze;
  const s = kopf.schnitt;
  const erw = kopf.erwartung;
  const med = kopf.medaillen;
  const top = kopf.unterDenBesten;
  const hoch = kopf.hochrechnung;

  return [
    {
      id: "einsaetze",
      titel: "Einsätze",
      wert: e.gespielt,
      klein: `von ${e.vonSpieltagen} Spieltagen`,
      hover: (
        <HoverListe
          titel="Einsätze der Saison"
          zeilen={[
            { name: "Gespielt", wert: e.gespielt },
            { name: "Verletzt gefehlt", wert: tage(e.verletztGefehlt) },
            { name: "Gesperrt", wert: tage(e.gesperrt) },
            { name: "Nicht aufgestellt", wert: tage(e.nichtAufgestellt) },
            { name: "Noch offen", wert: `${e.offen} ${e.offen === 1 ? "Spieltag" : "Spieltage"}` },
          ]}
        />
      ),
    },
    {
      id: "pp",
      titel: "Player Points",
      wert: (
        <>
          {de(kopf.pp.summe)}
          {kopf.pp.rang != null ? <RangKaestchen rang={kopf.pp.rang} von={kopf.pp.rangVon} /> : null}
        </>
      ),
      klein: kopf.pp.rang != null ? `/ ${kopf.pp.rangVon}` : "ohne Rang",
      hover: (
        <HoverListe
          titel="Player Points je Disziplin"
          zeilen={[
            ...kopf.pp.jeDisziplin.map((d) => ({
              name: (
                <>
                  <DisziplinIkon disciplineId={d.disziplinId} label={label(d.disziplinId)} />
                  {label(d.disziplinId)}
                </>
              ),
              wert: de(d.pp),
            })),
            { name: "Summe", wert: de(kopf.pp.summe), summe: true },
          ]}
          fuss={kopf.pp.rang != null ? `Rang ${kopf.pp.rang} von ${kopf.pp.rangVon} Spielern, beide Ligen.` : "Noch ohne Einsatz, noch ohne Rang."}
        />
      ),
    },
    {
      id: "schnitt",
      titel: "Ø PP je Einsatz",
      wert: de(s.eigener, 2),
      klein: `Kader ${de(s.kader, 2)}`,
      hover: (
        <HoverListe
          titel="Ø Player Points je Einsatz"
          zeilen={[
            { name, wert: de(s.eigener, 2) },
            { name: "Schnitt im Kader", wert: de(s.kader, 2) },
            { name: s.ligaStufe ? `Schnitt ${s.ligaStufe === "liga2" ? "Liga 2" : "Liga 1"}` : "Schnitt aller Einsätze", wert: de(s.liga, 2) },
            { name: `Rang (ab ${s.rangAbEinsaetzen} Einsätzen)`, wert: s.rang != null ? `${s.rang} von ${s.rangVon}` : NIX },
          ]}
        />
      ),
    },
    {
      id: "erwartung",
      titel: "Gegen die Erwartung",
      wert: erw ? <Delta wert={erw.delta} /> : NIX,
      klein: erw ? (erw.ohneErwartung > 0 ? `aus ${erw.von} ${erw.von === 1 ? "Einsatz" : "Einsätzen"}` : `${erw.darueber} von ${erw.von} darüber`) : "keine Werte",
      hover: erw ? (
        <HoverListe
          titel="Gegen die Erwartung"
          zeilen={[
            { name: "Erwartet nach Eignung", wert: `${de(erw.erwartet)} PP` },
            { name: "Gebucht in diesen Einsätzen", wert: `${de(erw.gebucht)} PP` },
            { name: "Darüber", wert: `${erw.darueber} von ${erw.von} Einsätzen` },
            ...(erw.groesstesPlus ? [{ name: <>Größtes Plus: {ein(erw.groesstesPlus.spieltag, erw.groesstesPlus.disziplinId)}</>, wert: vz(erw.groesstesPlus.delta) }] : []),
            ...(erw.groesstesMinus ? [{ name: <>Größtes Minus: {ein(erw.groesstesMinus.spieltag, erw.groesstesMinus.disziplinId)}</>, wert: vz(erw.groesstesMinus.delta) }] : []),
            ...(erw.ohneErwartung > 0 ? [{ name: "Einsätze ohne Erwartung", wert: erw.ohneErwartung }] : []),
          ]}
          fuss="Die Erwartung wird beim Buchen des Spieltags gespeichert."
        />
      ) : (
        <HoverListe titel="Gegen die Erwartung" fuss={l.nebel ? "Bei fremden Spielern nicht bekannt." : "Zu den bisherigen Einsätzen ist keine Erwartung gespeichert."} />
      ),
    },
    {
      id: "medaillen",
      titel: "Medaillen",
      wert: (
        <span className="spl-kmed">
          {(["gold", "silber", "bronze"] as const).map((art) => (
            <span key={art}>
              <MedailleZeichen stufe={art} />
              {med[art]}
            </span>
          ))}
        </span>
      ),
      hover: (
        <HoverListe
          titel="Medaillen der Saison"
          zeilen={med.liste.map((m) => ({
            name: (
              <>
                <MedailleZeichen stufe={m.art} />
                {MEDAILLE_NAME[m.art]}: {ein(m.spieltag, m.disziplinId)}
              </>
            ),
            wert: `${de(m.pp)} PP`,
          }))}
          fuss={med.liste.length === 0 ? "Noch keine. Gold, Silber, Bronze gibt es für Platz 1 bis 3 im Starterfeld." : null}
        />
      ),
    },
    {
      id: "besten",
      titel: "Unter den Besten",
      wert: (
        <span className="spl-ktop">
          {([["Top 10", top.top10], ["Top 25", top.top25], ["Top 50", top.top50]] as const).map(([t, n]) => (
            <span key={t}>
              <i>{t}</i>
              {n}
            </span>
          ))}
        </span>
      ),
      hover: (
        <HoverListe
          titel="Unter den Besten"
          zeilen={top.liste.map((z) => ({ name: ein(z.spieltag, z.disziplinId), wert: `Platz ${z.platz} von ${z.feld}` }))}
          fuss="Top 25 und Top 50 zählen die besseren Plätze mit."
        />
      ),
    },
    {
      id: "spieltagsbester",
      titel: "Spieler des Spieltags",
      wert: (
        <span className="spl-kstern">
          <span aria-hidden="true">★</span>
          {kopf.spielerDesSpieltags.anzahl}
        </span>
      ),
      hover: (
        <HoverListe
          titel="Spieler des Spieltags"
          zeilen={kopf.spielerDesSpieltags.liste.map((t) => ({
            name: `ST ${t.spieltag}${t.zweiter ? ` · vor ${t.zweiter.name} (${de(t.zweiter.pp)})` : ""}`,
            wert: `${de(t.pp)} PP`,
          }))}
          fuss="Meiste PP aller Spieler beider Ligen an einem Spieltag."
        />
      ),
    },
    {
      id: "teambester",
      titel: "Bester im Team",
      wert: kopf.besterImTeam.anzahl,
      klein: `von ${kopf.besterImTeam.von}`,
      hover: (
        <HoverListe
          titel="Bester im eigenen Team"
          zeilen={kopf.besterImTeam.liste.map((z) => ({ name: ein(z.spieltag, z.disziplinId), wert: `${de(z.pp)} PP` }))}
          fuss="Einsätze mit den meisten PP im Team in dieser Disziplin."
        />
      ),
    },
    {
      id: "hochrechnung",
      titel: "Hochrechnung",
      wert: hoch ? de(hoch.pp) : NIX,
      klein: hoch ? `PP · ${hoch.einsaetze} Einsätze` : "keine",
      hover: hoch ? (
        <HoverListe
          titel="Hochrechnung bis Saisonende"
          zeilen={[
            { name: "Bisher gebucht", wert: `${de(hoch.gebucht)} PP` },
            ...hoch.offen.map((o) => ({ name: <>{ein(o.spieltag, o.disziplinId)} (erwartet)</>, wert: de(o.erwartet) })),
            { name: "Hochrechnung", wert: `${de(hoch.pp)} PP`, summe: true },
          ]}
          fuss="Schätzung: offene Spieltage in den Disziplinen mit Stammplatz."
        />
      ) : (
        <HoverListe titel="Hochrechnung" fuss={l.nebel ? "Bei fremden Spielern nicht bekannt." : "Ohne Verein gibt es keine offenen Einsätze."} />
      ),
    },
  ];
}
