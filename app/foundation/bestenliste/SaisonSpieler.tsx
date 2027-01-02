"use client";

/**
 * BESTENLISTE, laufende Saison (Liga-Leaders): Kopfkacheln, Spielerliste mit Balken je Spieltag und die Besten je Disziplin.
 * Vorlage: public/mockups/bestenlisten-22-12/saison-spieler.html (PR 3062). Die Spalte „± Erwartung“ der Vorlage fehlt: erwartete PP
 * werden für gebuchte Einsätze nicht gespeichert, und nachrechnen wäre erfunden.
 */
import { useMemo, type ReactNode } from "react";

import {
  AchsenStrich,
  ACHSE_FARBE,
  Chips,
  DisziplinBild,
  Kachel,
  Medaille,
  Spaltenkopf,
  TipInhalt,
  Tz,
  Wer,
  naechsterSort,
  oderStrich,
  sortiere,
  z,
  type Sort,
  type Spalte,
  type TeamKurz,
  anzahlEinsaetze,
  anzahlEinsaetzen,
  letzteSpieltage,
  WappenLink,
  PortraitLink,
} from "@/app/foundation/bestenliste/teile";
import { PlatzLegende } from "@/app/foundation/bestenliste/SpielerEwig";
import { WertKaestchen } from "@/components/foundation/broadcast/WertKaestchen";
import { BL_ACHSEN, BL_ACHSE_LABEL, type BlAchse } from "@/lib/foundation/bestenlisten/saisons";
import { effizienzMindestEinsaetze, effizienzSortWert, effizienzText, type PpEffizienz } from "@/lib/foundation/bestenlisten/effizienz";
import type { BlSaisonSpieler, BlSaisonSpielerModell } from "@/lib/foundation/bestenlisten/saison-modell";
import type { BlSpieler, BlSpielerModell, BlSpielerSaison, BlZelle } from "@/lib/foundation/bestenlisten/spieler-modell";
import { SpielerLink } from "@/components/foundation/broadcast";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";

type Props = {
  modell: BlSpielerModell;
  saison: BlSaisonSpielerModell;
  teams: Map<string, TeamKurz>;
  ligaVon: (teamId: string | null) => 1 | 2 | null;
  zweiLigen: boolean;
  ownTeamId: string | null;
  /** Rechner für PP je Marktwert und Gehalt (Nebel: fremde Spieler als Spanne). */
  effizienz: (spielerId: string, pp: number) => PpEffizienz;
  onSpieler?: (spielerId: string) => void;
};

type Zeige = "alle" | "1" | "2" | "mein";
type Zeile = BlSaisonSpieler & { s: BlSpielerSaison };

export default function SaisonSpieler({ modell, saison, teams, ligaVon, zweiLigen, ownTeamId, effizienz, onSpieler }: Props) {
  const [sort, setSort] = useSeitenStand<Sort>("bl:saisonSpieler:sort", { k: "pp", d: -1 });
  const [zeige, setZeige] = useSeitenStand<Zeige>("bl:saisonSpieler:zeige", "alle");
  const [bereich, setBereich] = useSeitenStand<BlAchse | "alle">("bl:saisonSpieler:bereich", "alle");
  const [disziplin, setDisziplin] = useSeitenStand<string | null>("bl:saisonSpieler:disziplin", null);
  const [dwert, setDwert] = useSeitenStand<"pp" | "mp">("bl:saisonSpieler:dwert", "pp");

  const nr = modell.saisons.aktuelleNr;
  const gespielt = saison.spieltage.length;
  const zeilen = useMemo<Zeile[]>(() => saison.zeilen.map((x) => ({ ...x, s: x.spieler.saisons.find((y) => y.nr === nr)! })), [saison, nr]);
  const dName = useMemo(() => new Map(saison.disziplinen.map((d) => [d.id, d] as const)), [saison]);
  const teamName = (id: string | null) => (id ? (teams.get(id)?.name ?? id) : "–");

  const basis = useMemo(() => {
    const mindest = Math.max(1, Math.ceil(gespielt / 2));
    const schnitt = zeilen.filter((x) => x.s.e >= mindest).sort((a, b) => b.s.pp / b.s.e - a.s.pp / a.s.e);
    const letzter = saison.spieltage[saison.spieltage.length - 1] ?? 0;
    const tagWert = (x: Zeile) => x.einsaetze.filter((e) => e.spieltag === letzter).reduce((a, e) => a + e.pp, 0);
    return {
      mindest,
      schnitt,
      letzter,
      nachPp: [...zeilen].sort((a, b) => b.s.pp - a.s.pp),
      nachMp: [...zeilen].sort((a, b) => b.s.mp - a.s.mp || b.s.pp - a.s.pp),
      nachGold: [...zeilen].sort((a, b) => (b.s.plaetze.gold ?? 0) - (a.s.plaetze.gold ?? 0) || (b.s.plaetze.silber ?? 0) - (a.s.plaetze.silber ?? 0)),
      nachForm: [...zeilen].sort((a, b) => b.form - a.form || b.s.pp - a.s.pp),
      tagBeste: zeilen.filter((x) => x.einsaetze.some((e) => e.spieltag === letzter && e.tagBester)).sort((a, b) => tagWert(b) - tagWert(a)),
      tagWert,
      alleSchnitte: zeilen.filter((x) => x.s.e > 0).map((x) => x.s.pp / x.s.e),
      maxPp: Math.max(0.1, ...zeilen.flatMap((x) => x.einsaetze.map((e) => e.pp))),
    };
  }, [zeilen, saison, gespielt]);

  const istMein = (x: BlSaisonSpieler) => x.spieler.teamId === ownTeamId;

  const ppMin = effizienzMindestEinsaetze(gespielt);
  const effizienzJe = useMemo(() => new Map(zeilen.map((x) => [x.spieler.key, x.s.e >= ppMin ? effizienz(x.spieler.playerId, x.s.pp) : null] as const)), [zeilen, effizienz, ppMin]);

  const WERTE: Record<string, (x: Zeile) => number | string | null> = {
    name: (x) => x.spieler.name,
    delta: (x) => (x.rangVorher == null ? null : x.rangVorher - x.rang),
    team: (x) => teamName(x.s.teamId),
    eins: (x) => x.s.e,
    pp: (x) => x.s.pp,
    schnitt: (x) => (x.s.e ? x.s.pp / x.s.e : null),
    ppmw: (x) => effizienzSortWert(effizienzJe.get(x.spieler.key)?.jeMarktwert ?? null),
    ppgehalt: (x) => effizienzSortWert(effizienzJe.get(x.spieler.key)?.jeGehalt ?? null),
    pow: (x) => x.achsen.pow,
    spe: (x) => x.achsen.spe,
    men: (x) => x.achsen.men,
    soc: (x) => x.achsen.soc,
    mp: (x) => x.s.mp,
    gold: (x) => x.s.plaetze.gold,
    silber: (x) => x.s.plaetze.silber,
    bronze: (x) => x.s.plaetze.bronze,
    top10: (x) => x.s.plaetze.top10,
    top25: (x) => x.s.plaetze.top25,
    top50: (x) => x.s.plaetze.top50,
    sds: (x) => x.s.sds,
    hoch: (x) => x.hochrechnung,
  };
  const liste = useMemo(() => {
    const sortiert = sortiere(zeilen, WERTE[sort.k] ?? WERTE.pp!, sort.d, (a, b) => b.s.pp - a.s.pp || a.spieler.name.localeCompare(b.spieler.name, "de"));
    return sortiert
      .map((x, i) => ({ x, platz: i + 1 }))
      .filter(({ x }) => (zeige === "mein" ? istMein(x) : zeige === "alle" ? true : ligaVon(x.s.teamId) === Number(zeige)))
      .filter(({ x }) => bereich === "alle" || x.spieler.achse === bereich)
      .slice(0, 100);
    // WERTE liest nur die Zeilen selbst (und die Teamnamen).
  }, [zeilen, sort, zeige, bereich, ownTeamId, ligaVon, effizienzJe]); // eslint-disable-line react-hooks/exhaustive-deps

  const spieltage = useMemo(() => Array.from({ length: saison.spieltageGesamt }, (_, i) => i + 1), [saison.spieltageGesamt]);

  const spalten: Spalte[] = [
    { k: "rang", kopf: "#", breite: "1.9em", art: "mi", titel: "Platz", erklaerung: "Die Zahl folgt der Sortierung.", sortierbar: false },
    { k: "delta", kopf: "±", breite: "2.2em", art: "mi", titel: "Veränderung", erklaerung: "Plätze nach Player Points gegenüber dem vorigen Spieltag." },
    { k: "name", kopf: "Spieler", breite: "minmax(9em, 1fr)", art: "li", titel: "Spieler" },
    { k: "team", kopf: "Team", breite: "2.4em", art: "mi", titel: "Team" },
    ...(zweiLigen ? [{ k: "liga", kopf: "Liga", breite: "2.4em", art: "mi" as const, titel: "Liga", sortierbar: false }] : []),
    { k: "eins", kopf: "Eins.", breite: "2.6em", titel: "Einsätze" },
    { k: "pp", kopf: "PP", breite: "3.4em", titel: "Player Points", erklaerung: "Diese Saison, beide Ligen." },
    { k: "schnitt", kopf: "Ø Eins.", breite: "3.5em", titel: "Ø je Einsatz" },
    { k: "ppmw", kopf: "PP/MW", breite: "4.3em", titel: "Player Points je 1 C Marktwert", erklaerung: `Hat sich die Ablöse gelohnt? Player Points dieser Saison geteilt durch den heutigen Marktwert; höher ist besser. Fremde nur als Spanne, sortiert nach dem unteren Wert. Ab ${anzahlEinsaetzen(ppMin)}.` },
    { k: "ppgehalt", kopf: "PP/Geh.", breite: "4.3em", titel: "Player Points je 1 C Gehalt", erklaerung: `Was er im laufenden Betrieb liefert: Player Points dieser Saison geteilt durch das Saisongehalt; höher ist besser. Fremde nur so genau, wie du ihr Gehalt kennst („ab“), sortiert nach dem unteren Wert. Ab ${anzahlEinsaetzen(ppMin)}.` },
    { k: "verlauf", kopf: "Spieltag für Spieltag", breite: "8em", art: "mi", titel: "Spieltag für Spieltag", erklaerung: "Gold: bester Einsatz. Blau: Spieler des Spieltags. Lücke: nicht eingesetzt.", sortierbar: false },
    ...BL_ACHSEN.map((a) => ({ k: a, kopf: <><AchsenStrich achse={a} />{BL_ACHSE_LABEL[a]}</>, breite: "3em", titel: `Player Points in ${BL_ACHSE_LABEL[a]}` })),
    { k: "mp", kopf: "Med.-Pkt.", breite: "3.8em", titel: "Medaillenpunkte" },
    { k: "gold", kopf: <Medaille farbe="gold" />, breite: "2.2em", titel: "Gold", erklaerung: "Platz 1 im Starterfeld eines Spieltags." },
    { k: "silber", kopf: <Medaille farbe="silber" />, breite: "2.2em", titel: "Silber" },
    { k: "bronze", kopf: <Medaille farbe="bronze" />, breite: "2.2em", titel: "Bronze" },
    { k: "top10", kopf: "Top 10", breite: "2.8em", titel: "Top 10" },
    { k: "top25", kopf: "Top 25", breite: "2.8em", titel: "Top 25" },
    { k: "top50", kopf: "Top 50", breite: "2.8em", titel: "Top 50" },
    { k: "sds", kopf: "★", breite: "2em", titel: "Spieler des Spieltags", erklaerung: "So oft mit den meisten Player Points aller Spieler an einem Spieltag, beide Disziplinen zusammen." },
    { k: "hoch", kopf: "Hochr.", breite: "3.4em", titel: "Hochrechnung", erklaerung: "Stand am Saisonende, wenn Schnitt und Einsätze so bleiben." },
  ];
  const raster = spalten.map((s) => s.breite).join(" ");

  const tipSpieltage = (x: Zeile, titel: string, wert: (e: Zeile["einsaetze"][number]) => ReactNode, nur?: (e: Zeile["einsaetze"][number]) => boolean, fuss?: string) => {
    const l = x.einsaetze.filter(nur ?? (() => true));
    return (
      <TipInhalt
        titel={`${titel} · ${x.spieler.name}`}
        zeilen={l.length ? l.slice(-14).map((e) => ({ l: <><AchsenStrich achse={dName.get(e.disziplinId)?.achse ?? "soc"} />Spieltag {e.spieltag} · {dName.get(e.disziplinId)?.name ?? e.disziplinId}</>, w: wert(e) })) : [{ l: "Noch keine", w: "–" }]}
        fuss={l.length > 14 ? "Die letzten 14." : fuss}
      />
    );
  };
  const ppPlatz = (e: Zeile["einsaetze"][number]) => <>{z(e.pp, 2)} <small>Platz {e.platz}</small></>;
  const platzKennzahl = (x: Zeile, k: "gold" | "silber" | "bronze" | "top10" | "top25" | "top50", name: string, passt: (platz: number) => boolean) => (
    <Tz className={sort.k === k ? "sortsp" : ""} inhalt={tipSpieltage(x, name, ppPlatz, (e) => passt(e.platz))}>{oderStrich(x.s.plaetze[k])}</Tz>
  );

  const oeffne = (s: BlSpieler) => (onSpieler ? () => onSpieler(s.playerId) : undefined);
  const tipWer = (x: Zeile) => (
    <TipInhalt
      titel={x.spieler.name}
      zeilen={[
        { l: "Klasse", w: x.spieler.klasse || "–" },
        { l: "Volk", w: x.spieler.volk || "–" },
        { l: "Team", w: teamName(x.s.teamId) },
        { l: "Platz nach PP", w: `${x.rang}.` },
        ...(x.spieler.saisons.length > 1 ? [{ l: "Player Points ewig", w: z(x.spieler.pp) }] : []),
      ]}
    />
  );
  const top6 = (l: Zeile[], titel: string, wert: (x: Zeile) => ReactNode, fuss?: string) => (
    <TipInhalt titel={titel} zeilen={l.slice(0, 6).map((x, i) => ({ l: `${i + 1}. ${x.spieler.name} · ${teamName(x.s.teamId)}`, w: wert(x) }))} fuss={fuss} />
  );

  // Die Besten je Disziplin (diese Saison) mit dem Platz derselben Disziplin in der ewigen Wertung.
  const disz = saison.disziplinen.find((d) => d.id === disziplin) ?? saison.disziplinen.find((d) => zeilen.some((x) => x.s.disz.get(d.id)?.e)) ?? saison.disziplinen[0];
  const dfeld = useMemo(() => {
    if (!disz) return [] as Array<{ x: Zeile; c: BlZelle; plaetze: number[]; ewig: number | null }>;
    const ewig = new Map(
      modell.spieler
        .flatMap((s) => (s.disz.get(disz.id)?.e ? [{ key: s.key, pp: s.disz.get(disz.id)!.pp }] : []))
        .sort((a, b) => b.pp - a.pp)
        .map((v, i) => [v.key, i + 1] as const),
    );
    return zeilen
      .flatMap((x) => (x.s.disz.get(disz.id)?.e ? [{ x, c: x.s.disz.get(disz.id)!, plaetze: x.einsaetze.filter((e) => e.disziplinId === disz.id).map((e) => e.platz), ewig: ewig.get(x.spieler.key) ?? null }] : []))
      .sort((a, b) => (dwert === "mp" ? b.c.mp - a.c.mp : 0) || b.c.pp - a.c.pp)
      .slice(0, 25);
  }, [zeilen, modell, disz, dwert]);
  const t25Spalten = "1.6em minmax(7em, 1fr) 1.6em 2.2em 3.2em 2.8em 5em 3em 2.8em";

  const best = basis.nachPp[0];
  const schnitt = basis.schnitt[0];
  const mp = basis.nachMp[0];
  const gold = basis.nachGold[0];
  const form = basis.nachForm[0];
  const tag = basis.tagBeste[0];
  const meine = basis.nachPp.filter(istMein);
  const eigenes = ownTeamId ? teams.get(ownTeamId) : undefined;

  if (zeilen.length === 0) {
    return <div className="bl-leer">Saison {nr} hat noch keinen gebuchten Spieltag. Danach steht hier die Bestenliste.</div>;
  }

  return (
    <>
      <section className="bl-kacheln">
        <Kachel
          titel={`Saison ${nr} · ${modell.saisons.liste.some((k) => k.nr === nr && !k.laufend) ? "abgeschlossen" : "läuft"}`}
          voll
          wert={<>{gespielt} <small>von {saison.spieltageGesamt} Spieltagen</small></>}
          unter={`${zeilen.length} Spieler eingesetzt`}
          inhalt={<TipInhalt titel="Disziplinen je Spieltag" zeilen={saison.spieltage.slice(-10).map((t) => ({ l: `Spieltag ${t}`, w: (saison.disziplinenJeSpieltag.get(t) ?? []).map((d) => dName.get(d)?.name ?? d).join(", ") }))} />}
        />
        <Kachel titel="Meiste Player Points" bild={best ? <PortraitLink s={best.spieler} playerId={best.spieler.playerId} /> : null} wert={best ? z(best.s.pp) : "–"} unter={best ? <><em><SpielerLink id={best.spieler.playerId}>{best.spieler.name}</SpielerLink></em> · {anzahlEinsaetze(best.s.e)}</> : null} inhalt={top6(basis.nachPp, "Meiste Player Points", (x) => z(x.s.pp))} />
        <Kachel
          titel="Bester Schnitt"
          bild={schnitt ? <PortraitLink s={schnitt.spieler} playerId={schnitt.spieler.playerId} /> : null}
          wert={schnitt ? z(schnitt.s.pp / schnitt.s.e, 2) : "–"}
          unter={schnitt ? <><em><SpielerLink id={schnitt.spieler.playerId}>{schnitt.spieler.name}</SpielerLink></em> · ab {anzahlEinsaetzen(basis.mindest)}</> : null}
          inhalt={top6(basis.schnitt, "Bester Schnitt je Einsatz", (x) => z(x.s.pp / x.s.e, 2), `Gewertet ab ${anzahlEinsaetzen(basis.mindest)}.`)}
        />
        <Kachel titel="Meiste Medaillenpunkte" bild={mp ? <PortraitLink s={mp.spieler} playerId={mp.spieler.playerId} /> : null} wert={mp ? z(mp.s.mp) : "–"} unter={mp ? <><em><SpielerLink id={mp.spieler.playerId}>{mp.spieler.name}</SpielerLink></em> · {mp.s.plaetze.gold ?? 0} Gold</> : null} inhalt={top6(basis.nachMp, "Meiste Medaillenpunkte", (x) => z(x.s.mp), "Gold 5, Silber 3, Bronze 1, Top 10 0,5, Top 25 0,2, Top 50 0,1.")} />
        <Kachel
          titel="Meiste Goldmedaillen"
          bild={gold && (gold.s.plaetze.gold ?? 0) > 0 ? <PortraitLink s={gold.spieler} playerId={gold.spieler.playerId} /> : null}
          wert={gold && (gold.s.plaetze.gold ?? 0) > 0 ? <>{gold.s.plaetze.gold} <small>×</small></> : "–"}
          unter={gold && (gold.s.plaetze.gold ?? 0) > 0 ? <em><SpielerLink id={gold.spieler.playerId}>{gold.spieler.name}</SpielerLink></em> : "noch kein Gold"}
          inhalt={top6(basis.nachGold.filter((x) => (x.s.plaetze.gold ?? 0) > 0), "Meiste Goldmedaillen", (x) => `${x.s.plaetze.gold} ×`)}
        />
        <Kachel titel="In Form" bild={form ? <PortraitLink s={form.spieler} playerId={form.spieler.playerId} /> : null} wert={form ? z(form.form) : "–"} unter={form ? <><em><SpielerLink id={form.spieler.playerId}>{form.spieler.name}</SpielerLink></em> · {letzteSpieltage(Math.min(3, gespielt))}</> : null} inhalt={top6(basis.nachForm, "Player Points der letzten 3 Spieltage", (x) => z(x.form))} />
        <Kachel
          titel={`Spieler des Spieltags ${basis.letzter}`}
          bild={tag ? <PortraitLink s={tag.spieler} playerId={tag.spieler.playerId} /> : null}
          wert={tag ? z(basis.tagWert(tag)) : "–"}
          unter={tag ? <em><SpielerLink id={tag.spieler.playerId}>{tag.spieler.name}</SpielerLink></em> : null}
          inhalt={tag ? top6(basis.tagBeste, `Spieltag ${basis.letzter}`, (x) => `${z(basis.tagWert(x))} PP`) : null}
        />
        <Kachel
          titel={eigenes?.name ?? "Mein Team"}
          mein
          bild={<WappenLink team={eigenes} teamId={ownTeamId} className="bl-pt" />}
          wert={meine[0] ? <>{meine[0].rang}. <small><SpielerLink id={meine[0].spieler.playerId}>{meine[0].spieler.name}</SpielerLink></small></> : "–"}
          unter={meine[0] ? `${meine.filter((x) => x.rang <= 25).length} Spieler unter den ersten 25` : "noch keine Einsätze"}
          inhalt={meine.length ? <TipInhalt titel={`${eigenes?.name ?? "Mein Team"} in dieser Saison`} zeilen={meine.slice(0, 7).map((x) => ({ l: `${x.rang}. ${x.spieler.name}`, w: `${z(x.s.pp)} PP` }))} /> : null}
        />
      </section>
      <div className="bl-haupt bl-haupt--saison">
        <section className="bl-tafel">
          <header>
            <h2>Liga-Leaders</h2>
            <small>die ersten 100</small>
            <Chips<string>
              label="Wertung"
              wahl={["pp", "schnitt", "mp"].includes(sort.k) ? sort.k : "pp"}
              setze={(k) => setSort({ k, d: -1 })}
              optionen={[{ id: "pp", text: "Player Points" }, { id: "schnitt", text: "Ø je Einsatz" }, { id: "mp", text: "Medaillen" }]}
            />
            <Chips<Zeige>
              label="Zeige"
              wahl={zeige}
              setze={setZeige}
              optionen={[{ id: "alle", text: "Alle" }, ...(zweiLigen ? [{ id: "1" as const, text: "Liga 1" }, { id: "2" as const, text: "Liga 2" }] : []), { id: "mein", text: "Mein Team" }]}
            />
            <Chips<BlAchse | "alle">
              wahl={bereich}
              setze={setBereich}
              optionen={[{ id: "alle", text: "Alle" }, ...BL_ACHSEN.map((a) => ({ id: a, text: <><AchsenStrich achse={a} />{BL_ACHSE_LABEL[a]}</> }))]}
            />
          </header>
          <PlatzLegende />
          <div className="bl-roll" style={{ ["--sp" as string]: raster }}>
            <Spaltenkopf spalten={spalten} sort={sort} onSort={(k) => setSort((alt) => naechsterSort(alt, k, k === "name" || k === "team"))} />
            <div className="bl-lr">
              {liste.map(({ x, platz }) => {
                const an = (k: string) => (sort.k === k ? " sortsp" : "");
                const delta = x.rangVorher == null ? null : x.rangVorher - x.rang;
                const beste = Math.max(0, ...x.einsaetze.map((e) => e.pp));
                const liga = ligaVon(x.s.teamId);
                return (
                  <div className={`bl-lz${istMein(x) ? " mein" : ""}`} key={x.spieler.key}>
                    <span className="mi"><span className={`bl-rg r${platz}`}>{platz}</span></span>
                    <span className={`mi${an("delta")}${delta && delta > 0 ? " hoch" : delta && delta < 0 ? " runter" : ""}`}>{delta == null ? "neu" : delta === 0 ? <span className="bl-m0">–</span> : delta > 0 ? `▲${delta}` : `▼${-delta}`}</span>
                    <Tz className={`li klick${an("name")}`} inhalt={tipWer(x)} onClick={oeffne(x.spieler)} ausrichtung="links"><Wer s={x.spieler} /></Tz>
                    <Tz className="mi" inhalt={<TipInhalt titel={teamName(x.s.teamId)} zeilen={x.s.teams.map((t) => ({ l: teamName(t.teamId), w: `${t.e} Einsätze · ${z(t.pp)} PP` }))} />}><WappenLink team={x.s.teamId ? teams.get(x.s.teamId) : undefined} teamId={x.s.teamId} /></Tz>
                    {zweiLigen ? <span className="mi">{liga ? <span className={`bl-lg l${liga}`}>{liga}</span> : "–"}</span> : null}
                    <Tz className={an("eins")} inhalt={tipSpieltage(x, "Einsätze", ppPlatz)}>{x.s.e}</Tz>
                    <Tz className={`staerke${an("pp")}`} inhalt={tipSpieltage(x, "Player Points", ppPlatz)}>{z(x.s.pp)}</Tz>
                    <span className={an("schnitt")}><WertKaestchen wert={x.s.e ? x.s.pp / x.s.e : null} feld={basis.alleSchnitte} skala="absolut" text={z(x.s.e ? x.s.pp / x.s.e : null, 2)} ohneHover /></span>
                    <span className={an("ppmw")}>{effizienzText(effizienzJe.get(x.spieler.key)?.jeMarktwert ?? null)}</span>
                    <span className={an("ppgehalt")}>{effizienzText(effizienzJe.get(x.spieler.key)?.jeGehalt ?? null, 1)}</span>
                    <Tz className="mi bl-luft" inhalt={tipSpieltage(x, "Spieltag für Spieltag", ppPlatz)}>
                      <span className="bl-vl" style={{ gridTemplateColumns: `repeat(${spieltage.length}, 1fr)` }}>
                        {spieltage.map((t) => {
                          const e = x.einsaetze.filter((q) => q.spieltag === t);
                          if (!e.length) return <i key={t} className="leer" />;
                          const summe = e.reduce((a, q) => a + q.pp, 0);
                          const art = e.some((q) => q.tagBester) ? "tag" : summe >= beste ? "bst" : "";
                          return <i key={t} className={art} style={{ height: `${Math.max(8, Math.min(100, Math.round((summe / basis.maxPp) * 100)))}%` }} />;
                        })}
                      </span>
                    </Tz>
                    {BL_ACHSEN.map((a) => (
                      <Tz key={a} className={an(a)} inhalt={tipSpieltage(x, BL_ACHSE_LABEL[a], ppPlatz, (e) => dName.get(e.disziplinId)?.achse === a)}>{x.achsen[a] ? z(x.achsen[a]) : <span className="bl-m0">–</span>}</Tz>
                    ))}
                    <Tz className={`punkte${an("mp")}`} inhalt={tipSpieltage(x, "Medaillenpunkte", ppPlatz, (e) => e.platz <= 50, "Jeder Einsatz zählt einmal, in seiner besten Stufe.")}>{z(x.s.mp)}</Tz>
                    {platzKennzahl(x, "gold", "Gold", (p) => p === 1)}
                    {platzKennzahl(x, "silber", "Silber", (p) => p === 2)}
                    {platzKennzahl(x, "bronze", "Bronze", (p) => p === 3)}
                    {platzKennzahl(x, "top10", "Top 10", (p) => p <= 10)}
                    {platzKennzahl(x, "top25", "Top 25", (p) => p <= 25)}
                    {platzKennzahl(x, "top50", "Top 50", (p) => p <= 50)}
                    <Tz className={an("sds")} inhalt={tipSpieltage(x, "Spieler des Spieltags", ppPlatz, (e) => e.tagBester)}>{oderStrich(x.s.sds)}</Tz>
                    <span className={`${an("hoch")} bl-leise`}>{z(x.hochrechnung)}</span>
                  </div>
                );
              })}
              {liste.length === 0 ? <div className="bl-leer">Kein Spieler in dieser Auswahl.</div> : null}
            </div>
          </div>
        </section>
        <section className="bl-tafel bl-t25">
          <header>
            <h2>Die Besten je Disziplin</h2>
            <small>diese Saison</small>
            <Chips<"pp" | "mp"> wahl={dwert} setze={setDwert} optionen={[{ id: "pp", text: "Player Points" }, { id: "mp", text: "Medaillen" }]} />
          </header>
          <div className="bl-dw">
            {saison.disziplinen.map((d) => (
              <Tz key={d.id} className={`bl-dk${d.id === disz?.id ? " an" : ""}`} style={{ ["--bf" as string]: ACHSE_FARBE[d.achse] }} onClick={() => setDisziplin(d.id)} inhalt={<TipInhalt titel={d.name} zeilen={[{ l: "Bereich", w: BL_ACHSE_LABEL[d.achse] }]} />}>
                <DisziplinBild id={d.id} name={d.name} />
              </Tz>
            ))}
          </div>
          {disz ? (
            <div className="bl-dtitel" style={{ ["--bf" as string]: ACHSE_FARBE[disz.achse] }}>
              <DisziplinBild id={disz.id} name={disz.name} />
              <b>{disz.name}</b>
              <span>Saison {nr}</span>
              <span className="bz">{BL_ACHSE_LABEL[disz.achse]}</span>
            </div>
          ) : null}
          <div className="bl-roll" style={{ ["--sp" as string]: t25Spalten }}>
            <div className="bl-lk bl-kp">
              <span className="mi starr">#</span>
              <span className="li starr">Spieler</span>
              <span className="starr" />
              <span className="starr">Eins.</span>
              <span className={`starr${dwert === "pp" ? " sort" : ""}`}>PP</span>
              <span className="starr">Ø</span>
              <span className="starr">Plätze</span>
              <span className={`starr${dwert === "mp" ? " sort" : ""}`}>Med.</span>
              <span className="starr">Ewig</span>
            </div>
            <div className="bl-lr">
              {dfeld.map(({ x, c, plaetze, ewig }, i) => (
                <div className={`bl-lz${istMein(x) ? " mein" : ""}`} key={x.spieler.key}>
                  <span className="mi"><span className={`bl-rg r${i + 1}`}>{i + 1}</span></span>
                  <Tz className="li klick" inhalt={tipWer(x)} onClick={oeffne(x.spieler)} ausrichtung="links"><Wer s={x.spieler} /></Tz>
                  <span className="mi"><WappenLink team={x.s.teamId ? teams.get(x.s.teamId) : undefined} teamId={x.s.teamId} /></span>
                  <span>{c.e}</span>
                  <span className={`staerke${dwert === "pp" ? " sortsp" : ""}`}>{z(c.pp)}</span>
                  <span>{z(c.pp / c.e, 2)}</span>
                  <Tz inhalt={tipSpieltage(x, disz!.name, ppPlatz, (e) => e.disziplinId === disz!.id)}>{plaetze.slice(-3).map((p) => `${p}.`).join(" ")}</Tz>
                  <span className={`punkte${dwert === "mp" ? " sortsp" : ""}`}>{z(c.mp)}</span>
                  <span className="bl-leise">{ewig ? `${ewig}.` : "–"}</span>
                </div>
              ))}
              {dfeld.length === 0 ? <div className="bl-leer">In dieser Saison noch nicht gespielt.</div> : null}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

