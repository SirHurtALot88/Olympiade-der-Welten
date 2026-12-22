"use client";

import { useState, type CSSProperties } from "react";

import OptimizedMediaImage from "@/app/foundation/OptimizedMediaImage";
import { getStaticTeamLogoUrl } from "@/lib/data/mediaAssets";
import { kartenFarbName, warumPlus, type WarumErgebnis, type WarumZeile } from "@/lib/foundation/battle-arena/arena-warum";
import type { WarumKarte } from "@/lib/foundation/battle-arena/arena-warum-daten";

/**
 * REITER „WARUM“ DER ERGEBNISSEITE (Chris 22.12., Mockup spieltagswertung-22-12): der Hauptgrund in einem Satz, der Vergleich beider
 * Teams (größter Grund zuerst), die gespielten Formkarten und, wo es sie gibt, die Bretter. Reine Anzeige, die Zahlen rechnet
 * `lib/foundation/battle-arena/arena-warum.ts`.
 */
export type WarumBrett = {
  titel: string;
  stand: string;
  links: { name: string; eignung: string | null; gewonnen: boolean; aussenseiter: boolean };
  rechts: { name: string; eignung: string | null; gewonnen: boolean; aussenseiter: boolean };
};

const KARTE_HEX: Record<string, string> = { red: "#ff8b86", green: "#a8e7aa", blue: "#a9ccff", yellow: "#ffd987" };

export default function ArenaWarum({
  daten,
  links,
  rechts,
  ichRechts,
  bretter,
  schach,
}: {
  daten: WarumErgebnis;
  links: { teamId: string; kurz: string };
  rechts: { teamId: string; kurz: string };
  /** Das gesteuerte Team steht rechts: die Balken wachsen dann nach rechts, wenn es vorn liegt. */
  ichRechts: boolean;
  bretter: WarumBrett[];
  /** Nur beim Schach heißen die Duelle Bretter. */
  schach: boolean;
}) {
  const [offen, setOffen] = useState<string | null>(null);
  const wappen = (id: string) => {
    const url = getStaticTeamLogoUrl(id);
    return <OptimizedMediaImage src={url} alt="" className="" fallback={<span className="wapleer" />} />;
  };
  const balken = (z: WarumZeile) => {
    const [a, b] = z.diff;
    const breite = (v: number) => `${Math.min(50, (Math.abs(v) / daten.skala) * 50).toFixed(1)}%`;
    const plus = a + b >= 0;
    // Vorteil des Betrachters wächst zu seiner Seite
    const seite = (positiv: boolean) => (positiv === ichRechts ? "left" : "right");
    const teile: Array<{ k: string; dash: boolean; style: CSSProperties }> = [];
    if (a >= 0 || b <= 0) {
      const nah = a >= 0 ? a : -b;
      const fern = a >= 0 ? b : -a;
      if (nah > 0) teile.push({ k: "voll", dash: false, style: { [seite(plus)]: "50%", width: breite(nah) } });
      if (fern - nah > 0.4) teile.push({ k: "spanne", dash: true, style: { [seite(plus)]: `calc(50% + ${breite(nah)})`, width: `calc(${breite(fern)} - ${breite(nah)})` } });
    } else {
      teile.push({ k: "minus", dash: true, style: { [seite(false)]: "50%", width: breite(a) } });
      teile.push({ k: "plus", dash: true, style: { [seite(true)]: "50%", width: breite(b) } });
    }
    return (
      <div className={`bal ${z.diffTon}`}>
        {teile.map((t) => (
          <i key={t.k} className={t.dash ? "nb" : ""} style={t.style} />
        ))}
      </div>
    );
  };
  const zelle = (text: string, art: WarumZeile["linksArt"], re: boolean) => (
    <span className={`w ${re ? "re" : ""} ${art === "spanne" ? "spn" : art === "text" ? "kn" : ""}`}>{text}</span>
  );
  const zeile = (z: WarumZeile, haupt: boolean) => (
    <div
      key={z.id}
      className={`vk wz ${z.id === "summe" ? "sum" : ""} ${haupt ? "haupt-z" : ""} ${offen === z.id ? "auf" : ""}`}
      data-testid="arena-warum-zeile"
      data-zeile={z.id}
      onClick={() => setOffen((o) => (o === z.id ? null : z.id))}
    >
      {zelle(z.links, z.linksArt, false)}
      <span className="m">
        <b>{z.titel}</b>
        {balken(z)}
        <small className={z.diffTon}>{z.diffText}</small>
      </span>
      {zelle(z.rechts, z.rechtsArt, true)}
      <div className="tip">
        {z.info.map((i, n) => (
          <p key={n}>
            {i.titel ? <b>{i.titel}: </b> : null}
            {i.text}
          </p>
        ))}
      </div>
    </div>
  );
  const karten = (k: WarumKarte[], re: boolean) => (
    <div className={re ? "re" : ""} data-testid="arena-warum-karte">
      {k.map((c, i) => (
        <i key={i} className={`karte ${c.wert < 0 ? "minus-k" : ""}`} style={{ ["--kc" as string]: KARTE_HEX[c.farbe] ?? "#c9d2e0" } as CSSProperties}>
          <b>{warumPlus(c.wert, 0)}</b>
          <small>{kartenFarbName(c.farbe)}</small>
        </i>
      ))}
      <p>
        {k.length ? (
          k.map((c, i) => (
            <span key={i}>
              <b>
                {c.wert < 0 ? "Minuskarte" : "Pluskarte"} {kartenFarbName(c.farbe)}
              </b>
              von {c.spieler}
            </span>
          ))
        ) : (
          <span>
            <b>Keine Karte gespielt</b>ohne Einfluss
          </span>
        )}
      </p>
    </div>
  );
  const haupt = daten.zeilen[0]?.id;
  return (
    <div className="wr" data-testid="arena-warum">
      <div className="hg" data-testid="arena-warum-satz">
        <p className="ue">{daten.kopf}</p>
        <p className="txt">{daten.satz}</p>
      </div>
      <div className="vgl">
        <p className="ue">{daten.simulation ? "Der Vergleich vor dem Anpfiff · Werte, die ins Spiel gingen" : "Der Vergleich vor dem Anpfiff · in Punkten des Team-Werts"}</p>
        <div className="vk kopfz">
          <span>
            {wappen(links.teamId)}
            {links.kurz}
          </span>
          <i>größter Grund zuerst</i>
          <span>
            {rechts.kurz}
            {wappen(rechts.teamId)}
          </span>
        </div>
        {daten.zeilen.map((z) => zeile(z, z.id === haupt && Math.abs(z.diff[0] + z.diff[1]) > 1))}
        {zeile(daten.summe, false)}
      </div>
      <div className="fk">
        <p className="ue">Gespielte Formkarten</p>
        <div className="kbl">
          {karten(daten.karten.links, false)}
          {karten(daten.karten.rechts, true)}
        </div>
      </div>
      {bretter.length ? (
        <div className={`brt ${bretter.length > 4 ? "dicht" : ""}`} data-testid="arena-warum-bretter">
          <p className="ue">{schach ? "So lief es an den Brettern" : "So liefen die Duelle"} · Eignung und Ergebnis</p>
          {bretter.map((b, i) => (
            <div key={i} className="bz">
              <span className={`s ${b.links.gewonnen ? "gew" : ""} ${b.links.name.length > 16 ? "lang" : ""}`}>
                <b>{b.links.name}</b>
                <small>
                  {b.links.aussenseiter ? <i className="mk2">Außenseiter</i> : null}
                  {b.links.eignung ? `${b.links.aussenseiter ? " · " : ""}Eignung ${b.links.eignung}` : ""}
                </small>
              </span>
              <span className="e">
                <small>{b.titel}</small>
                <b>{b.stand}</b>
              </span>
              <span className={`s re ${b.rechts.gewonnen ? "gew" : ""} ${b.rechts.name.length > 16 ? "lang" : ""}`}>
                <b>{b.rechts.name}</b>
                <small>
                  {b.rechts.aussenseiter ? <i className="mk2">Außenseiter</i> : null}
                  {b.rechts.eignung ? `${b.rechts.aussenseiter ? " · " : ""}Eignung ${b.rechts.eignung}` : ""}
                </small>
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {bretter.length ? null : <p className="hw">Maus auf eine Zeile im Vergleich: Einzelheiten je Spieler</p>}
    </div>
  );
}
