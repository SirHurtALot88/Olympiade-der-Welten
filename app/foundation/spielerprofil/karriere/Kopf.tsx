"use client";

import type { ReactNode } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { KlasseIkon } from "@/app/foundation/ClassIcon";
import { getClassColorClassName } from "@/app/foundation/classVisuals";
import { AwardZeichen, MedailleZeichen, VerletztZeichen } from "@/app/foundation/spielerprofil/start/Zeichen";
import { PassendText } from "@/components/foundation/PassendText";
import { disziplinSummen, ppJeEinsatz, summe, type Teilsumme } from "@/lib/foundation/spielerprofil-karriere-anzeige";
import { PLATZ_ERKLAERUNG } from "@/lib/foundation/spielerprofil-leistung-modell";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { KarriereDaten } from "@/lib/foundation/spielerprofil-karriere-typen";
import { awardEintraege, laufbahnPlatzEintraege, teilText, verletzungsEintraege } from "./SaisonTabelle";
import type { SichtZeile } from "./sicht";
import { de, DiszZeichen, Liste, Nix, Tipp } from "./teile";
import { KlubName } from "../gemeinsam/KlubName";

function Kachel({ titel, inhalt, children, testId }: { titel: string; inhalt: ReactNode; children: ReactNode; testId: string }) {
  return (
    <div className="kr-gk" data-testid={testId}>
      <span className="kr-ul">{titel}</span>
      <Tipp inhalt={inhalt} klasse="kr-gk__w">
        {children}
      </Tipp>
    </div>
  );
}

const mindestens = (t: Teilsumme) => (t.wert != null && t.fehlt > 0 ? `Mindestens: ${t.fehlt} ${t.fehlt === 1 ? "Saison ist" : "Saisons sind"} dafür nicht erfasst.` : undefined);

/** Kopf „Laufbahn gesamt“: wer er ist und neun Kennzahlen, hinter jeder die Einzelheiten im Hover. */
export function KarriereKopf({ data, daten, zeilen, alter }: { data: PlayerDetailDrawerData; daten: KarriereDaten; zeilen: SichtZeile[]; alter: number | null }) {
  const saisons = [...new Set(zeilen.map((z) => z.saisonNr))];
  const teams = [...new Map(zeilen.filter((z) => z.teamId).map((z) => [z.teamId!, z.teamName ?? z.teamId!] as const)).entries()];
  const einsaetze = summe(zeilen, (z) => z.einsaetze);
  const pp = summe(zeilen, (z) => z.pp);
  const beides = zeilen.filter((z) => z.pp != null && z.einsaetze != null);
  const schnitt = ppJeEinsatz(summe(beides, (z) => z.pp).wert, summe(beides, (z) => z.einsaetze).wert);
  const gold = summe(zeilen, (z) => z.gold, true);
  const silber = summe(zeilen, (z) => z.silber, true);
  const bronze = summe(zeilen, (z) => z.bronze, true);
  const podium = zeilen.reduce((s, z) => s + z.podium, 0);
  const tops = [
    ["top10", "Top 10", summe(zeilen, (z) => z.top10, true)],
    ["top25", "Top 25", summe(zeilen, (z) => z.top25, true)],
    ["top50", "Top 50", summe(zeilen, (z) => z.top50, true)],
  ] as const;
  const awards = summe(zeilen, (z) => z.awards?.length);
  const verletzungen = summe(zeilen, (z) => z.verletzungen);
  const verpasst = summe(zeilen, (z) => z.verpasst);
  const sds = summe(zeilen, (z) => z.sds, true);
  const laeuft = saisons.length === 1;

  const medaillenListe = disziplinSummen(zeilen)
    .filter((d) => (d.gold ?? 0) + (d.silber ?? 0) + (d.bronze ?? 0) + d.podium > 0)
    .sort((a, b) => (b.gold ?? 0) - (a.gold ?? 0) || (b.silber ?? 0) - (a.silber ?? 0) || (b.bronze ?? 0) - (a.bronze ?? 0))
    .map((d) => {
      const label = daten.disziplinen[d.id]?.label ?? d.id;
      return {
        vor: <DiszZeichen id={d.id} label={label} />,
        text: label,
        rechts: [d.gold ? `${d.gold}× Gold` : null, d.silber ? `${d.silber}× Silber` : null, d.bronze ? `${d.bronze}× Bronze` : null, d.podium ? `${d.podium}× Podium` : null].filter(Boolean).join(" · "),
      };
    });

  return (
    <section className="kr-kopf" data-testid="spielerprofil-karriere-kopf">
      <div className="kr-wer">
        <OptimizedMediaImage className="kr-bild" src={data.portraitUrl} alt="" fallbackLabel={data.name} fallback={<span className="kr-bild" aria-hidden="true" />} />
        <div className="kr-wer__text">
          <PassendText as="span" mindest={0.6} className="kr-name">
            {data.name}
          </PassendText>
          <p>
            {data.className ? (
              <span className={`kr-klasse ${getClassColorClassName(data.className)}`}>
                <KlasseIkon klasse={data.className} />
                {data.className.toUpperCase()}
              </span>
            ) : null}
            <PassendText as="span" mindest={0.75} className="kr-passt">
              {data.race ? `${data.race} · ` : null}<KlubName teamId={data.teamId} name={data.teamName ?? "vertragslos"} />{alter != null ? ` · ${alter} J.` : null}
            </PassendText>
          </p>
        </div>
      </div>
      <div className="kr-gesamt">
        <Kachel
          titel="Saisons"
          testId="karriere-kachel-saisons"
          inhalt={<Liste titel="Vereine" eintraege={zeilen.map((z) => ({ vor: `S${z.saisonNr}`, text: z.teamName ?? (z.ort === "frei" ? "ohne Verein" : "–"), rechts: z.welt }))} />}
        >
          {saisons.length}
          <small>{laeuft ? "läuft" : `${teams.length} ${teams.length === 1 ? "Team" : "Teams"}`}</small>
        </Kachel>
        <Kachel titel="Einsätze" testId="karriere-kachel-einsaetze" inhalt={<Liste titel="Einsätze" eintraege={zeilen.map((z) => ({ vor: `S${z.saisonNr}`, text: z.teamName ?? "–", rechts: z.einsaetze ?? "–" }))} hinweis={mindestens(einsaetze)} />}>
          {teilText(einsaetze)}
        </Kachel>
        <Kachel titel="Player Points" testId="karriere-kachel-pp" inhalt={<Liste titel="Player Points" eintraege={zeilen.map((z) => ({ vor: `S${z.saisonNr}`, text: z.teamName ?? "–", rechts: z.pp == null ? "–" : `${de(z.pp)} PP` }))} hinweis={mindestens(pp)} />}>
          {teilText(pp, 1)}
        </Kachel>
        <Kachel titel="Ø PP je Einsatz" testId="karriere-kachel-schnitt" inhalt={<Liste titel="Ø PP je Einsatz" hinweis="Player Points geteilt durch Einsätze, über alle erfassten Saisons." />}>
          {schnitt == null ? <Nix /> : de(schnitt, 2)}
        </Kachel>
        <Kachel
          titel="Medaillen"
          testId="karriere-kachel-medaillen"
          inhalt={<Liste titel="Medaillen" schild="Platz 1 bis 3" eintraege={medaillenListe} hinweis={mindestens(gold) ?? (medaillenListe.length === 0 ? "Noch keine Medaille." : podium > 0 ? "„Podium“ = Platz 2 oder 3 aus Saisons, die beides nicht trennen." : undefined)} />}
        >
          <span>
            <MedailleZeichen stufe="gold" />
            {teilText(gold)}
          </span>
          <span>
            <MedailleZeichen stufe="silber" />
            {teilText(silber)}
          </span>
          <span>
            <MedailleZeichen stufe="bronze" />
            {teilText(bronze)}
          </span>
          {podium > 0 ? (
            <span>
              <MedailleZeichen stufe="podium" />
              {podium}
            </span>
          ) : null}
        </Kachel>
        <div className="kr-gk" data-testid="karriere-kachel-top">
          <span className="kr-ul">Unter den Besten</span>
          <div className="kr-gk__w">
            {tops.map(([feld, titel, t]) => (
              <Tipp key={feld} klasse="kr-kl" inhalt={<Liste titel={titel} schild={t.wert == null ? undefined : `${t.wert}×`} eintraege={laufbahnPlatzEintraege(zeilen, feld, daten)} hinweis={mindestens(t) ?? PLATZ_ERKLAERUNG} />}>
                <i>{titel.toUpperCase()}</i>
                {teilText(t)}
              </Tipp>
            ))}
          </div>
        </div>
        <Kachel titel="Awards" testId="karriere-kachel-awards" inhalt={<Liste titel="Awards" eintraege={awardEintraege(zeilen)} hinweis={mindestens(awards) ?? (awards.wert === 0 ? "Noch keine Auszeichnung." : undefined)} />}>
          <span className="kr-pokal">
            <AwardZeichen />
            {teilText(awards)}
          </span>
        </Kachel>
        <Kachel titel="Verletzungen" testId="karriere-kachel-verletzungen" inhalt={<Liste titel="Verletzungen" eintraege={verletzungsEintraege(daten, () => true)} hinweis={mindestens(verletzungen) ?? (verletzungen.wert === 0 ? "Ohne Ausfall." : undefined)} />}>
          <span>
            <VerletztZeichen />
            {teilText(verletzungen)}
          </span>
          <small>{verpasst.wert == null ? "–" : verpasst.wert > 0 ? `${verpasst.wert} ${verpasst.wert === 1 ? "Spieltag" : "Spieltage"} verpasst` : "kein Ausfall"}</small>
        </Kachel>
        <Kachel titel="Spieler des Spiels" testId="karriere-kachel-sds" inhalt={<Liste titel="Spieler des Spiels" schild={sds.wert == null ? undefined : `${sds.wert}×`} eintraege={laufbahnPlatzEintraege(zeilen, "sds", daten)} hinweis={mindestens(sds) ?? "Die meisten PP im Duell, beide Teams zusammen."} />}>
          {teilText(sds)}
        </Kachel>
      </div>
    </section>
  );
}
