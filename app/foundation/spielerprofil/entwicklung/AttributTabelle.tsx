"use client";

/** Tabelle „Attribut für Attribut“ (Entwurf §5): Bisher, Woher, Weg zur Obergrenze, Prognose. Sortieren macht die Liste flach, Klick auf „Attribut“ gruppiert wieder. */
import { useState, type CSSProperties, type ReactNode } from "react";

import type { PlayerDetailDrawerData } from "@/lib/foundation/player-detail-drawer";
import { ACHSEN } from "@/lib/foundation/spielerprofil-modell";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { AttributWert, attributFarbWert, spanneText } from "../stufen-anzeige";
import { Panel, Tipp, de, pfeil, ton, vz } from "./bausteine";
import type { AttributZeile, EntwicklungsModell } from "./entwicklung-modell";
import { AlleSaisons } from "./AlleSaisons";

type SpaltenId = "name" | "start" | "jetzt" | "delta" | "training" | "leistung" | "dritte" | "spur" | "decke" | "luft" | "bremse" | "ende";

const SKALA_VON = 20;
const SKALA_BIS = 100;
const x = (v: number) => Math.max(0, Math.min(100, ((v - SKALA_VON) / (SKALA_BIS - SKALA_VON)) * 100));

const wertVon: Record<SpaltenId, (a: AttributZeile) => number | string | null> = {
  name: (a) => a.label,
  start: (a) => a.start,
  jetzt: (a) => a.jetzt,
  delta: (a) => a.delta,
  training: (a) => a.training,
  leistung: (a) => a.leistung,
  dritte: (a) => a.dritte,
  spur: (a) => a.jetzt,
  decke: (a) => a.decke ?? a.deckeSpanne?.[0] ?? null,
  luft: (a) => a.luft,
  bremse: (a) => a.bremse,
  ende: (a) => a.ende,
};

function Spur({ a, eigen }: { a: AttributZeile; eigen: boolean }) {
  const start = a.start ?? a.jetzt;
  if (a.jetzt == null && a.jetztSpanne) {
    const [von, bis] = a.jetztSpanne;
    return (
      <Tipp titel={a.label} zeilen={[["Jetzt", `${von}–${bis}`]]} text="Nur als Spanne aus dem Scouting bekannt." className="ew-spur">
        <u className="band" style={{ left: `${x(von)}%`, width: `${x(bis) - x(von)}%` }} />
      </Tipp>
    );
  }
  if (start == null || a.jetzt == null) return <span className="ew-spur" />;
  const zeilen: Array<[ReactNode, ReactNode]> = [
    ["Saisonstart", de(a.start)],
    ["Jetzt", de(a.jetzt)],
    ["Prognose Saisonende", eigen ? de(a.ende) : "nicht bekannt"],
    ["Obergrenze", a.decke != null ? de(a.decke, 0) : a.deckeSpanne ? `${de(a.deckeSpanne[0], 0)}–${de(a.deckeSpanne[1], 0)}` : "–"],
  ];
  return (
    <Tipp titel={`${a.label}: Weg zur Obergrenze`} zeilen={zeilen} text={eigen ? undefined : "Bei fremden Spielern kennt man die Obergrenze nur als Spanne."} className="ew-spur">
      <i className="alt" style={{ left: 0, width: `${x(Math.min(start, a.jetzt))}%` }} />
      {a.jetzt > start ? <i className="neu" style={{ left: `${x(start)}%`, width: `${x(a.jetzt) - x(start)}%` }} /> : null}
      {a.jetzt < start ? <i className="weg" style={{ left: `${x(a.jetzt)}%`, width: `${x(start) - x(a.jetzt)}%` }} /> : null}
      {a.ende != null && a.ende > a.jetzt ? <i className="kommt" style={{ left: `${x(a.jetzt)}%`, width: `${x(a.ende) - x(a.jetzt)}%` }} /> : null}
      {a.decke != null ? <u style={{ left: `${x(a.decke)}%` }} /> : null}
      {a.deckeSpanne ? <u className="band" style={{ left: `${x(a.deckeSpanne[0])}%`, width: `${x(a.deckeSpanne[1]) - x(a.deckeSpanne[0])}%` }} /> : null}
    </Tipp>
  );
}

/** Prognose Saisonende: gestricheltes Farbkästchen wie im Entwurf, daneben die Veränderung bis dahin. */
function Ende({ wert, jetzt, ohneKasten }: { wert: number | null; jetzt: number | null; ohneKasten?: boolean }) {
  if (wert == null) return <span className="is-ende">–</span>;
  const delta = jetzt != null ? wert - jetzt : null;
  return (
    <span className="is-ende">
      {ohneKasten ? de(wert) : <WertKaestchen wert={wert} skala="fest" nebel ohneHover text={de(wert)} />}
      <small className={ton(delta)}>{delta != null && Math.abs(delta) >= 0.05 ? pfeil(delta) : ""}</small>
    </span>
  );
}

/** Was auf eine Nachkommastelle gerundet 0,0 waere, steht als „–“.*/
const sichtbar = (w: number | null): w is number => w != null && Math.abs(w) >= 0.05;

/** Ist die Obergrenze nur als Spanne bekannt, ist auch die Luft eine Spanne (nur bei eigenen Spielern). */
const luftSpanne = (a: AttributZeile, eigen: boolean) =>
  eigen && a.deckeSpanne && a.jetzt != null ? `${de(Math.max(0, a.deckeSpanne[0] - a.jetzt), 0)}–${de(Math.max(0, a.deckeSpanne[1] - a.jetzt), 0)}` : "–";

const mittelVon = (werte: Array<number | null>) => (werte.every((w): w is number => w != null) && werte.length ? (werte as number[]).reduce((a, b) => a + b, 0) / werte.length : null);

export function AttributTabelle({ modell, data }: { modell: EntwicklungsModell; data: PlayerDetailDrawerData }) {
  const [sortierung, setSortierung] = useState<{ id: SpaltenId; absteigend: boolean } | null>(null);
  const [ansicht, setAnsicht] = useState<"saison" | "alle">("saison");
  const stats = new Map(data.attributeStats.map((s) => [s.key as string, s] as const));
  const eigen = modell.eigen;
  const dritteName = modell.formel ? "Grund" : "Abbau";

  const spalten: Array<{ id: SpaltenId; name: ReactNode; klasse?: string; titel?: string }> = [
    { id: "name", name: "Attribut", klasse: "is-li" },
    { id: "start", name: "Start" },
    { id: "jetzt", name: "Jetzt" },
    { id: "delta", name: "± Saison" },
    { id: "training", name: <><i className="ew-qs is-t" />Training</> },
    { id: "leistung", name: <><i className="ew-qs is-l" />Leistung</> },
    { id: "dritte", name: <><i className="ew-qs is-g" />{dritteName}</> },
    { id: "spur", name: "Weg zur Obergrenze", klasse: "is-mi" },
    { id: "decke", name: "Grenze" },
    { id: "luft", name: "Luft" },
    { id: "bremse", name: "Bremse", titel: "Bremse: „frei“ = nichts geht verloren, Prozent = so viel vom Training kommt an, „?“ = Obergrenze noch nicht genau bekannt." },
    { id: "ende", name: "Saisonende" },
  ];

  const sortiere = (id: SpaltenId) => setSortierung((s) => (id === "name" ? null : s?.id === id ? { id, absteigend: !s.absteigend } : { id, absteigend: true }));

  const zellen = (a: AttributZeile) => {
    const stat = stats.get(a.key);
    return (
      <>
        <span className="is-li is-attr">{a.label}</span>
        <span>{eigen ? de(a.start) : "–"}</span>
        <span>
          <AttributWert wert={a.jetzt} unten={attributFarbWert(stat)} text={a.jetzt != null ? de(a.jetzt, 0) : (stat?.rangeLabel ?? stat?.ratingLabel ?? "?")} />
        </span>
        <span className={ton(a.delta)}>{eigen ? pfeil(a.delta) : "–"}</span>
        <span className={sichtbar(a.training) ? "" : "is-stumm"}>{sichtbar(a.training) ? vz(a.training) : "–"}</span>
        <span className={sichtbar(a.leistung) ? "" : "is-stumm"}>{sichtbar(a.leistung) ? vz(a.leistung) : "–"}</span>
        <span className={sichtbar(a.dritte) ? (modell.formel ? "" : "is-minus") : "is-stumm"}>{sichtbar(a.dritte) ? vz(modell.formel ? a.dritte : -a.dritte!) : "–"}</span>
        <span className="is-mi">
          <Spur a={a} eigen={eigen} />
        </span>
        <span>{a.decke != null ? de(a.decke, 0) : a.deckeSpanne ? `${de(a.deckeSpanne[0], 0)}–${de(a.deckeSpanne[1], 0)}` : "–"}</span>
        <span className={a.luft == null && a.deckeSpanne ? "is-stumm" : ""}>{a.luft != null ? de(a.luft) : luftSpanne(a, eigen)}</span>
        <span>
          {a.bremse == null ? (
            <span className="is-stumm">{!eigen ? "–" : a.deckeSpanne && a.jetzt != null && a.deckeSpanne[0] - a.jetzt >= 10 ? "frei" : "?"}</span>
          ) : a.bremse >= 0.999 ? (
            <span className="is-stumm">frei</span>
          ) : (
            <Tipp
              titel={`${a.label} wird gebremst`}
              zeilen={[
                ["Luft zur Obergrenze", de(a.luft)],
                ["Vom Training kommt an", `${de(a.bremse * 100, 0)} %`],
              ]}
              text="Nahe an der Obergrenze eines Attributs geht Zuwachs verloren."
              className={a.bremse < 0.5 ? "is-minus" : "is-orange"}
            >
              {de(a.bremse * 100, 0)} %
            </Tipp>
          )}
        </span>
        <Ende wert={a.ende} jetzt={a.jetzt} />
      </>
    );
  };

  // Bereichskopf „Jetzt“: genau, wenn alle drei bekannt sind, sonst dieselbe Spanne wie im Überblick bzw. „?“.
  const jetztText = (achse: string | null, mittel: number | null) => {
    if (mittel != null) return de(mittel);
    const spanne = achse ? data.scoutSpannen?.attributAchsen[achse as "pow" | "spe" | "men" | "soc"] : undefined;
    // Spanne um den Attribut-Schnitt, auf die Skala der Stärke gestreckt.
    return spanne ? spanneText({ ...spanne, von: Math.round(modell.relativ(spanne.von)), bis: Math.round(modell.relativ(spanne.bis)) }) : "?";
  };

  const bereichsZeile = (label: string, achse: string | null, teile: AttributZeile[], klasse: string) => {
    const m = (id: keyof AttributZeile) => mittelVon(teile.map((a) => a[id] as number | null));
    const s = (id: keyof AttributZeile) => {
      const werte = teile.map((a) => a[id] as number | null);
      return werte.some((w) => w != null) ? werte.reduce<number>((a, b) => a + (b ?? 0), 0) / teile.length : null;
    };
    return (
      <div className={`ew-z ${klasse}`} key={label} style={achse ? ({ "--ax": `var(--spr-${achse})` } as CSSProperties) : undefined}>
        <span className="is-li" title={m("jetzt") != null ? "Echter Schnitt der Attribute. Die Tafel „Potenzial“ zeigt die Bereiche auf der Skala der Stärke." : undefined}>
          {label}
          {achse && m("jetzt") != null ? <small className="ew-echt">echter Schnitt</small> : null}
          {achse && m("jetzt") == null && data.scoutSpannen?.attributAchsen[achse as "pow" | "spe" | "men" | "soc"] ? (
            <small className="ew-echt" title="Spanne auf der Skala der Stärke, nicht auf der Skala der Attribute darunter.">Skala Stärke</small>
          ) : null}
        </span>
        <span>{eigen ? de(m("start")) : "–"}</span>
        <span>{jetztText(achse, m("jetzt"))}</span>
        <span className={ton(m("delta"))}>{eigen ? pfeil(m("delta")) : "–"}</span>
        <span>{sichtbar(s("training")) ? vz(s("training")) : "–"}</span>
        <span>{sichtbar(s("leistung")) ? vz(s("leistung")) : "–"}</span>
        <span>{sichtbar(s("dritte")) ? vz(modell.formel ? s("dritte") : -s("dritte")!) : "–"}</span>
        <span />
        <span>{de(m("decke"))}</span>
        <span>{de(m("luft"))}</span>
        <span />
        <Ende wert={m("ende")} jetzt={m("jetzt")} ohneKasten />
      </div>
    );
  };

  let zeilen: ReactNode[];
  if (sortierung) {
    const f = wertVon[sortierung.id];
    const sortiert = [...modell.attribute].sort((a, b) => {
      const va = f(a);
      const vb = f(b);
      if (va == null) return vb == null ? 0 : 1;
      if (vb == null) return -1;
      const d = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "de");
      return sortierung.absteigend ? -d : d;
    });
    zeilen = sortiert.map((a) => (
      <div className={`ew-z spr-${a.achse}`} key={a.key} data-attribut={a.key}>
        {zellen(a)}
      </div>
    ));
  } else {
    zeilen = ACHSEN.flatMap((achse) => {
      const teile = modell.attribute.filter((a) => a.achse === achse.id);
      return [
        bereichsZeile(achse.label, achse.id, teile, "is-bereich"),
        ...teile.map((a) => (
          <div className={`ew-z spr-${a.achse}`} key={a.key} data-attribut={a.key}>
            {zellen(a)}
          </div>
        )),
      ];
    });
  }

  return (
    <Panel
      titel="Attribut für Attribut"
      klein={ansicht === "alle" ? "Stand am Ende jeder Saison, darunter die Veränderung" : eigen ? "Woher der Zuwachs kommt und was noch geht" : "Stand und Grenze, soweit bekannt"}
      className="ew-attr"
      testId="entwicklung-attribute"
      rechts={
        eigen ? (
          <span className="ew-um" role="group" aria-label="Zeitraum">
            {([["saison", "Diese Saison"], ["alle", "Alle Saisons"]] as const).map(([id, text]) => (
              <button type="button" key={id} className={ansicht === id ? "is-an" : ""} aria-pressed={ansicht === id} onClick={() => setAnsicht(id)}>
                {text}
              </button>
            ))}
          </span>
        ) : null
      }
    >
      {eigen && ansicht === "alle" ? (
        <AlleSaisons key={data.playerId} playerId={data.playerId} attribute={modell.attribute} />
      ) : (
      <div className="ew-st">
        <div className="ew-gr" aria-hidden="true">
          <span />
          <span style={{ gridColumn: "span 3" }}>Bisher</span>
          <span style={{ gridColumn: "span 3" }}>Woher der Zuwachs kommt</span>
          <span style={{ gridColumn: "span 4" }}>Weg zur Obergrenze</span>
          <span>Prognose</span>
        </div>
        <div className="ew-kp">
          {spalten.map((s) => (
            <button
              type="button"
              key={s.id}
              className={[s.klasse, sortierung?.id === s.id ? (sortierung.absteigend ? "is-sort" : "is-sort is-hoch") : ""].filter(Boolean).join(" ")}
              onClick={() => sortiere(s.id)}
              title={s.titel ?? (s.id === "name" ? "Nach Bereichen gruppieren" : "Sortieren")}
            >
              {s.name}
            </button>
          ))}
        </div>
        {zeilen}
        {bereichsZeile("Schnitt der 12, echt", null, modell.attribute, "is-fuss")}
      </div>
      )}
    </Panel>
  );
}
