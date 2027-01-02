"use client";

import type { KlubSicht, KlubZeile } from "@/lib/klub/klub-sicht";
import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { pronomen } from "@/lib/text/pronomen";
import { Tafel } from "../bausteine";
import { Hv, Kachel, vz, type HoverInhalt } from "./teile";
import { TeamLink } from "@/components/foundation/broadcast";

/**
 * TAFEL UND KACHEL „KLUBS“ im Reiter Charakter (Konzept 23.12., Mockup abnahme/spieler-team-beziehung-23-12). Reine Anzeige; was der Betrachter sehen darf,
 * entscheidet `klubSichtFuer` (Zahl, nur Wort, nur Karriere).
 */

const TON: Record<string, string> = {
  herzensklub: "gut",
  verbunden: "gut",
  wohlgesonnen: "gut",
  neutral: "neutral",
  kuehl: "schlecht",
  groll: "schlecht",
  verbrannt: "schlecht",
};

const STUFEN_HINWEIS = "Von −100 bis +100. Ab +12 wohlgesonnen, ab +35 verbunden, ab +70 Herzensklub; ab −12 kühl, ab −35 Groll, ab −70 verbrannte Erde.";

const lage = (wert: number) => 50 + Math.max(-100, Math.min(100, wert)) / 2;

function Balken({ wert, abschied }: { wert: number; abschied: number | null }) {
  return (
    <span className="chk-kl__balken" aria-hidden="true">
      <i style={wert >= 0 ? { left: "50%", width: `${lage(wert) - 50}%` } : { left: `${lage(wert)}%`, width: `${50 - lage(wert)}%` }} />
      {abschied != null && abschied !== wert ? <em style={{ left: `${lage(abschied)}%` }} /> : null}
      <b style={{ left: `${lage(wert)}%` }} />
    </span>
  );
}

function Zeile({ z, name, logo }: { z: KlubZeile; name: string; logo: string | null }) {
  const h: HoverInhalt = {
    titel: `${name} und ${z.name}`,
    zeilen: [
      ...(z.wert != null ? ([["Heute", vz(z.wert)]] as Array<[string, string]>) : []),
      ...(z.stufe ? ([["Stufe", z.stufe.name]] as Array<[string, string]>) : []),
      ...(z.abschiedWert != null ? ([["Beim Abschied", vz(z.abschiedWert)]] as Array<[string, string]>) : []),
      ...(z.abschiedGrund ? ([["Abschied", z.abschiedGrund]] as Array<[string, string]>) : []),
      ["Im Klub", z.saisons > 0 ? `${z.saisons} ${z.saisons === 1 ? "Saison" : "Saisons"} gebucht${z.von != null ? `, seit Saison ${z.von}` : ""}` : z.jetzt ? "noch keine Saison gebucht" : "nie dort gespielt"],
    ],
    fuss: z.grund ?? (z.stufe ? STUFEN_HINWEIS : "Scouten zeigt die Stufe zu diesem Klub."),
  };
  const ton = z.stufe ? TON[z.stufe.id] : "neutral";
  return (
    <Hv h={h} className={`chk-kl__zeile is-${ton}`} testId={`charakter-klub-${z.teamId}`}>
      {logo ? <TeamLink id={z.teamId} als="span" className="durch-link"><OptimizedMediaImage className="chk-kl__logo" src={logo} alt="" fallback={<span className="chk-kl__leer" />} /></TeamLink> : <span className="chk-kl__leer" />}
      <span className="chk-kl__name">
        <b><TeamLink id={z.teamId} als="span">{z.name}</TeamLink></b>
        <small>{z.text}</small>
      </span>
      {z.wert != null ? <Balken wert={z.wert} abschied={z.abschiedWert} /> : <span />}
      <span className="chk-kl__zahl">{z.wert != null ? vz(z.wert) : ""}</span>
      <span className="chk-kl__stufe">{z.stufe ? <span>{z.stufe.name}</span> : null}</span>
    </Hv>
  );
}

const MAX_KLUBS = 4;
const MAX_TAGEBUCH = 5;

export function KlubsTafel({ sicht, name, gender, logos }: { sicht: KlubSicht; name: string; gender: string | null | undefined; logos: ReadonlyMap<string, string> }) {
  const p = pronomen(gender);
  const sichtbar = sicht.zeilen.slice(0, MAX_KLUBS);
  const rest = sicht.zeilen.slice(MAX_KLUBS);
  return (
    <Tafel
      titel="Klubs"
      klein={sicht.art === "karriere" ? "wo er war" : `wie ${p.er} zu ${p.sein("en")} Klubs steht`}
      rechts={
        sicht.zeilen.some((z) => z.wert != null) ? (
          <span className="chk-leg">
            <span><i className="p" />heute</span>
            <span><i className="o" />beim Abschied</span>
          </span>
        ) : null
      }
      testId="spielerprofil-charakter-klubs"
      koerperClass="chk-kl"
    >
      {sichtbar.length === 0 ? <div className="is-stumm chk-leer">Noch in keinem Klub gewesen.</div> : sichtbar.map((z) => <Zeile key={z.teamId} z={z} name={name} logo={logos.get(z.teamId) ?? null} />)}
      {rest.length > 0 ? (
        <Hv className="chk-kl__mehr" h={{ titel: "Weitere Klubs", zeilen: rest.map((z) => [z.name, z.wert != null ? vz(z.wert) : (z.stufe?.name ?? z.text)]) }}>
          und {rest.length} weitere
        </Hv>
      ) : null}
      <p className="chk-kl__satz">
        {sicht.art === "wort" ? "Gescoutet: nur die Stufe, keine Zahl. " : sicht.art === "karriere" ? `Wie ${p.er} zu den Klubs steht, zeigt erst ein Scout. ` : `Zu allen anderen Klubs ist ${p.er} neutral. `}
        {sicht.art === "zahl" && !sicht.wirkt ? "Wirkt noch nicht in der Verhandlung." : ""}
        {sicht.rueckblick ? " Aus der Vorgeschichte nachgetragen, alte Abschiede sind nur grob bekannt." : ""}
      </p>
      {sicht.tagebuch && sicht.tagebuch.spalten.length > 0 ? (
        <div className="chk-kl__buch" data-testid="charakter-klub-tagebuch">
          <span className="chk-ul">Tagebuch {sicht.tagebuch.name}</span>
          <div className="chk-kl__spalten">
            {sicht.tagebuch.spalten.map((s) => (
              <div key={s.saison} className="chk-kl__spalte">
                <div className="chk-kl__kopf">
                  <span>Saison {s.saison}</span>
                  {s.laeuft ? <small>läuft</small> : null}
                </div>
                {s.zeilen.slice(0, MAX_TAGEBUCH).map((e) => (
                  <div key={e.name} className="chk-kl__eintrag">
                    <span title={e.name}>{e.name}</span>
                    <b className={e.punkte > 0 ? "is-plus" : e.punkte < 0 ? "is-minus" : ""}>{vz(e.punkte)}</b>
                  </div>
                ))}
                {s.zeilen.length > MAX_TAGEBUCH ? (
                  <Hv className="chk-kl__eintrag" h={{ titel: `Saison ${s.saison}`, zeilen: s.zeilen.slice(MAX_TAGEBUCH).map((e) => [e.name, vz(e.punkte)]) }}>
                    <span>und {s.zeilen.length - MAX_TAGEBUCH} weitere</span>
                    <b>{vz(s.zeilen.slice(MAX_TAGEBUCH).reduce((sum, e) => sum + e.punkte, 0))}</b>
                  </Hv>
                ) : null}
                <div className="chk-kl__eintrag is-summe">
                  <span>{s.laeuft ? "am Saisonende etwa" : "gebucht"}</span>
                  <b className={s.summe > 0 ? "is-plus" : s.summe < 0 ? "is-minus" : ""}>{vz(s.summe)}</b>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Tafel>
  );
}

/** Die Kachel „Klubs“ in der Kopfreihe: aktueller Klub und der auffälligste andere. */
const KURZ: Record<string, string> = {
  herzensklub: "Herzensklub",
  verbunden: "verbunden mit",
  wohlgesonnen: "mag",
  kuehl: "kühl zu",
  groll: "Groll auf",
  verbrannt: "bricht mit",
};

export function KlubsKachel({ sicht }: { sicht: KlubSicht }) {
  const hier = sicht.zeilen.find((z) => z.jetzt) ?? null;
  const andere = sicht.zeilen.filter((z) => !z.jetzt && z.stufe && z.stufe.id !== "neutral").sort((a, b) => Math.abs(b.wert ?? 0) - Math.abs(a.wert ?? 0))[0] ?? null;
  const wert = hier?.stufe ? (
    <span className="chk-klein">
      {hier.wert != null ? `${vz(hier.wert)} ` : ""}
      {hier.stufe.name}
    </span>
  ) : (
    `${sicht.zeilen.length}`
  );
  return (
    <Kachel
      testId="charakter-kachel-klubs"
      titel="Klubs"
      wert={wert}
      unter={
        <>
          {hier ? (
            <>
              {hier.laufend}. Saison {andere?.stufe ? "hier" : <>bei <b>{hier.name}</b></>}
            </>
          ) : (
            "ohne Klub"
          )}
          {andere?.stufe ? (
            <>
              {" "}
              · {andere.stufe.id === "herzensklub" ? "Herzensklub:" : KURZ[andere.stufe.id]} <b>{andere.name}</b>
            </>
          ) : null}
        </>
      }
      h={{
        titel: "Klubs",
        zeilen: sicht.zeilen.slice(0, 6).map((z) => [z.name, z.wert != null ? `${vz(z.wert)} · ${z.stufe?.name ?? ""}` : (z.stufe?.name ?? z.text)]),
        fuss: STUFEN_HINWEIS,
      }}
    />
  );
}
