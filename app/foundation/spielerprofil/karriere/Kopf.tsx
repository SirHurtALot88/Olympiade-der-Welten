"use client";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { KlasseIkon } from "@/app/foundation/ClassIcon";
import { getClassColorClassName } from "@/app/foundation/classVisuals";
import { PassendText } from "@/components/foundation/PassendText";
import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import type { KarriereDaten, KarriereWegStation } from "@/lib/foundation/spielerprofil-karriere-typen";
import { KlubName } from "../gemeinsam/KlubName";
import { de, Liste, Tipp } from "./teile";
import { TeamLink } from "@/components/foundation/broadcast";

/** So viele Stationen stehen nebeneinander; ältere stecken hinter „+n frühere“. */
const STATIONEN_IM_BILD = 4;

const zeitraum = (s: KarriereWegStation) => (s.jetzt ? `seit S${s.von}` : s.von === s.bis ? `S${s.von}` : `S${s.von} bis S${s.bis}`);
const WIE = { draft: "im Draft", verpflichtet: "verpflichtet", wechsel: "Wechsel" } as const;
const verein = (s: KarriereWegStation) => s.teamName ?? "ohne Verein";

function Station({ s }: { s: KarriereWegStation }) {
  return (
    <div className={`kr-stn${s.jetzt ? " is-jetzt" : ""}${s.teamId ? "" : " is-frei"}`} data-testid="karriere-station">
      <span className="kr-ul">{zeitraum(s)}</span>
      <span className="kr-stn__verein">
        {s.logoUrl ? <TeamLink id={s.teamId} als="span" className="durch-link"><OptimizedMediaImage className="kr-stn__wappen" src={s.logoUrl} alt="" fallback={<></>} /></TeamLink> : null}
        <PassendText as="span" mindest={0.65} className="kr-passt">
          <TeamLink id={s.teamId} als="span">{verein(s)}</TeamLink>
        </PassendText>
      </span>
      <span className="kr-stn__unten">
        {s.wie ? (
          <span>
            {WIE[s.wie]}
            {s.abloese != null ? (
              <>
                {" "}
                für <b>{de(s.abloese)} C</b>
              </>
            ) : null}
          </span>
        ) : null}
        {s.verlaengertIn.length ? <span>verlängert in {s.verlaengertIn.map((n) => `S${n}`).join(", ")}</span> : null}
        {s.vertragBis != null ? <span>Vertrag bis S{s.vertragBis}</span> : null}
      </span>
    </div>
  );
}

/** Kopf: wer er ist und wo er war. Zähler stehen nicht hier, sondern in der Tabelle; Ablöse und Vertragsende nur hier. */
export function KarriereKopf({ data, daten, alter }: { data: PlayerDetailDrawerData; daten: KarriereDaten; alter: number | null }) {
  const sichtbar = daten.weg.slice(-STATIONEN_IM_BILD);
  const frueher = daten.weg.slice(0, daten.weg.length - sichtbar.length);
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
              {data.race ? `${data.race} · ` : null}
              <KlubName teamId={data.teamId} name={data.teamName ?? "vertragslos"} />
              {alter != null ? ` · ${alter} J.` : null}
            </PassendText>
          </p>
        </div>
      </div>
      <div className="kr-weg" data-testid="karriere-weg">
        {frueher.length ? (
          <Tipp ausrichtung="links" klasse="kr-weg__mehr" inhalt={<Liste titel="Frühere Stationen" eintraege={frueher.map((s) => ({ vor: zeitraum(s), text: verein(s), rechts: s.abloese != null ? `${de(s.abloese)} C` : null }))} />}>
            +{frueher.length} frühere
          </Tipp>
        ) : null}
        {sichtbar.map((s, i) => (
          <span key={s.key} className="kr-weg__teil">
            {i > 0 || frueher.length ? <i className="kr-weg__pfeil">›</i> : null}
            <Station s={s} />
          </span>
        ))}
      </div>
      {daten.support ? (
        <Tipp klasse="kr-neben" ausrichtung="rechts" inhalt={<Liste titel="Support" hinweis="Hilfen für Mitspieler: am Seil gezogen oder geschoben, geheilt, Treffer abgefangen. „Bekommen“: so oft wurde geholfen. Gezählt über die ganze Laufbahn." />}>
          <span className="kr-ul">Support</span>
          <span className="kr-neben__w" data-testid="karriere-support">
            <span>
              {daten.support.hilfen}
              <small>Hilfen</small>
            </span>
            <span>
              {daten.support.bekommen}
              <small>bekommen</small>
            </span>
          </span>
        </Tipp>
      ) : (
        <span />
      )}
    </section>
  );
}
