"use client";

/**
 * DRAFT, REITER „WUNSCHLISTE“ (24.12.): die gemerkten Spieler in eigener Reihenfolge (Ziehen oder ▲▼) und der Start „Draft am Stück“.
 * Gezeigt = gebucht: Preise wie im Brett (mit Nebel), gebucht wird auf dem Server.
 */
import { useState } from "react";

import KlassenFarbTag from "../KlassenFarbTag";
import OptimizedMediaImage from "../OptimizedMediaImage";
import { stufenKlasseFuerSichtWert } from "@/lib/foundation/stufen-farbe";
import { gehaltSpanneText, mwSortWert, mwSpanneText } from "@/app/foundation/transfermarkt-modern/tm-format";
import type { DraftAktionen } from "./DraftLive";
import type { DraftKontext } from "./draft-kontext";
import { OVR_SPALTE, ovrAusSicht } from "./draft-ovr";
import { de, rundePick, sitzName } from "./draft-format";
import { verschiebe, wunschZeilen, WUNSCH_SPERRE_TEXT, type WunschZeile } from "./wunsch-zeilen";

export function DraftWunschliste({ k, aktionen }: { k: DraftKontext; aktionen: DraftAktionen }) {
  const a = k.ansicht;
  const mein = a.mein!;
  const server = mein.wunschliste.reihenfolge;
  const basis = server.join("|");
  // Sofort sichtbar umsortieren; sobald der Server antwortet, gilt wieder seine Liste.
  const [lokal, setLokal] = useState<{ basis: string; ids: string[] } | null>(null);
  const ids = lokal && lokal.basis === basis ? lokal.ids : server;
  const [gezogen, setGezogen] = useState<string | null>(null);

  // Spaltenköpfe sortieren nur die Ansicht; die eigene Reihenfolge bleibt, „Rang“ zeigt sie wieder.
  const [sort, setSort] = useState<"rang" | "name" | "ovr" | "abloese" | "gehalt">("rang");
  const [um, setUm] = useState(false);
  const zeilen = wunschZeilen(k, ids);
  const frei = zeilen.filter((z) => z.art === "frei");
  const rest = zeilen.filter((z) => z.art !== "frei");
  const lauf = mein.wunschliste.lauf;
  const laeuft = Boolean(lauf?.an);

  const wert = (z: WunschZeile): string | number => {
    const e = k.zeilenById.get(z.playerId);
    if (sort === "name") return k.spielerName(z.playerId);
    if (sort === "ovr") return -(e ? (ovrAusSicht(e.sicht).schaetzung ?? 0) : 0);
    // MARKTWERT-NEBEL: bei einer Spanne sortiert nur der untere Rand, nie der wahre Preis.
    if (sort === "abloese") return -(e ? (mwSortWert(e.item.marketValue, e.item.marktwertSpanne) ?? 0) : 0);
    return -(e?.item.salary ?? 0);
  };
  const gezeigt =
    sort === "rang"
      ? frei
      : [...frei].sort((x, y) => {
          const [a1, b1] = [wert(x), wert(y)];
          const d = typeof a1 === "string" ? a1.localeCompare(String(b1), "de") : a1 - Number(b1);
          return um ? -d : d;
        });
  const spalte = (key: typeof sort, text: string, cls = "") => (
    <button
      type="button"
      className={`${cls}${sort === key ? " so" : ""}`}
      onClick={() => {
        if (sort === key) setUm((u) => !u);
        else {
          setSort(key);
          setUm(false);
        }
      }}
      title={key === "rang" ? "Deine Reihenfolge" : "Sortiert nur die Ansicht, deine Reihenfolge bleibt"}
    >
      {text}
      {sort === key && key !== "rang" ? (um ? " ▴" : " ▾") : ""}
    </button>
  );

  const stelle = (id: string, ziel: string) => {
    const neu = verschiebe(ids, id, ziel);
    if (neu.join("|") === ids.join("|")) return;
    setLokal({ basis, ids: neu });
    void aktionen.wunschReihenfolge(neu);
  };

  const sperrGrund =
    a.status !== "laeuft"
      ? "Der Draft in Reihenfolge ist vorbei: du wählst jetzt ohne Reihenfolge."
      : a.wartetAufStart
        ? "Erst nach der Startwahl."
        : mein.status !== "aktiv"
          ? "Du pickst nicht mehr in der Reihenfolge."
          : frei.length === 0
            ? "Merke dir zuerst Spieler mit dem ☆ im Brett."
            : null;

  const zeile = (z: WunschZeile, nr: number | null) => {
    const id = z.playerId;
    const bild = k.portrait(id);
    const eintrag = k.zeilenById.get(id);
    const info = a.spieler[id];
    const name = k.spielerName(id);
    const klasse = eintrag?.item.className ?? info?.className;
    const ovr = eintrag ? ovrAusSicht(eintrag.sicht) : undefined;
    const i = frei.findIndex((f) => f.playerId === id);
    return (
      <div
        key={id}
        className={`wsl-z ${z.art}${gezogen === id ? " zieht" : ""}`}
        draggable={z.art === "frei" && sort === "rang"}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", id);
          setGezogen(id);
        }}
        onDragEnd={() => setGezogen(null)}
        onDragOver={(e) => {
          if (gezogen && z.art === "frei") e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (gezogen) stelle(gezogen, id);
          setGezogen(null);
        }}
        onClick={() => k.klick(id)}
        data-testid="draft-wunsch-zeile"
        data-player-id={id}
      >
        <span className="wsl-nr t">{nr != null ? <><i aria-hidden>⠿</i>{nr}</> : null}</span>
        <OptimizedMediaImage className="por" src={bild} alt={name} loading="lazy" />
        <span className="nm">
          <b className="drf-pl" role="link" title="Name: wählt aus und öffnet das Profil" onClick={(e) => { e.stopPropagation(); k.nameKlick(id); }}>{name}</b>
          <small>{klasse ? <KlassenFarbTag className={klasse} mitAchse={false} /> : null} · {eintrag?.item.race ?? info?.race ?? ""}</small>
        </span>
        <span className="wsl-ovr">{ovr ? <b className={`t ${stufenKlasseFuerSichtWert(ovr, OVR_SPALTE, k.stufenSchwellen)}`}>{ovr.text}</b> : null}</span>
        <span className="re">{z.art === "frei" && eintrag ? <b className="t">{mwSpanneText(eintrag.item.marketValue ?? 0, eintrag.item.marktwertSpanne)}</b> : z.art !== "frei" && z.art !== "vergeben" ? <b className="t">{de(z.eintrag.abloese ?? 0)}</b> : null}</span>
        <span className="re">{z.art === "frei" && eintrag ? <b className="t">{eintrag.item.gehaltSpanne ? gehaltSpanneText(eintrag.item.salary, eintrag.item.gehaltSpanne) : de(eintrag.item.salary ?? 0)}</b> : z.art === "meiner" ? <b className="t">{de(z.eintrag.gehalt ?? 0)}</b> : null}</span>
        <span className="wsl-stand">
          {z.art === "frei" ? (
            z.sperre ? <span className="tag w">{WUNSCH_SPERRE_TEXT[z.sperre]}</span> : <span className="tag g">frei</span>
          ) : z.art === "meiner" ? (
            <span className="tag go">in deinem Kader</span>
          ) : z.art === "weg" ? (
            <span className="wsl-weg">weg an <b>{k.teamName(z.eintrag.teamId)}</b> · {rundePick(z.eintrag, a.anzeigeVersatz)}</span>
          ) : (
            <span className="wsl-weg">nicht mehr frei</span>
          )}
        </span>
        <span className="wsl-knoepfe" onClick={(e) => e.stopPropagation()}>
          {z.art === "frei" && sort === "rang" ? (
            <>
              <button type="button" className="knopf klein" disabled={i <= 0} onClick={() => stelle(id, frei[i - 1]!.playerId)} title="Höher" aria-label={`${name} höher`} data-testid="draft-wunsch-hoch">▲</button>
              <button type="button" className="knopf klein" disabled={i < 0 || i >= frei.length - 1} onClick={() => stelle(id, frei[i + 1]!.playerId)} title="Tiefer" aria-label={`${name} tiefer`} data-testid="draft-wunsch-runter">▼</button>
            </>
          ) : null}
          <button type="button" className="knopf klein" onClick={() => k.streicheWunsch(id)} title="Von der Wunschliste nehmen" aria-label={`${name} von der Wunschliste nehmen`}>✕</button>
        </span>
      </div>
    );
  };

  return (
    <div className="wsl" data-testid="draft-wunschliste">
      <div className="wsl-kopf">
        <p>
          Die KI pickt ganz normal. An deinem Zug nimmst du <b>von oben</b> den ersten, der frei und bezahlbar ist, zu seinem Wunsch bei
          Laufzeit und Gehalt. Geht keiner, hält der Draft an und du wählst selbst.
        </p>
        {laeuft ? (
          <>
            <span className="wsl-laeuft">{a.wartetAufMensch && a.amZug?.teamId !== mein.teamId ? `Wartet auf ${a.amZug ? sitzName(a.amZug.ownerId) : "Mitspieler"} …` : "Läuft …"}</span>
            <button type="button" className="knopf haupt" onClick={() => void aktionen.wunschStopp()} data-testid="draft-wunsch-stopp">Anhalten</button>
          </>
        ) : (
          <button type="button" className={`knopf ${sperrGrund ? "zu" : "haupt"}`} disabled={Boolean(sperrGrund)} onClick={() => void aktionen.wunschStart()} title={sperrGrund ?? "Jederzeit anhaltbar."} data-testid="draft-wunsch-start">
            Draft am Stück mit Wunschliste
          </button>
        )}
      </div>
      {sperrGrund && !laeuft ? <div className="wsl-hinweis">{sperrGrund}</div> : null}
      {zeilen.length === 0 ? (
        <div className="drf-leerzeile">Noch niemand auf der Wunschliste. Mit dem ☆ im Brett „Freie Spieler“ merkst du dir Spieler.</div>
      ) : (
        <>
          <div className="wsl-z kopf">
            {spalte("rang", "Rang")}
            <span />
            {spalte("name", "Spieler")}
            {spalte("ovr", "OVR")}
            {spalte("abloese", "Ablöse", "re")}
            {spalte("gehalt", "Gehalt", "re")}
            <span>Stand</span>
            <span>Reihenfolge</span>
          </div>
          <div className="wsl-liste">
            {gezeigt.map((z) => zeile(z, frei.indexOf(z) + 1))}
            {rest.map((z) => zeile(z, null))}
          </div>
        </>
      )}
    </div>
  );
}
