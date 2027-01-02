"use client";

/** Reiter „Mappe“ und „Weltstars“: alle Spieler, über die das Team etwas weiß, als sortierbare Liste mit dem gewählten Spieler rechts (Skizze 10, 02.01.). */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";

import "@/app/foundation/shared/portraet-vorschau.css";
import SpaltenGriff from "@/app/foundation/shared/SpaltenGriff";
import { useSpaltenLayout } from "@/app/foundation/shared/spalten-layout";
import type { GameState, ScoutProfilAlter, ScoutProfilSuche } from "@/lib/data/olyDataTypes";
import { leseFavoritenIds, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import type { ScoutPlanAnsicht, ScoutPlanSpieler } from "@/lib/scouting/scout-plan-ansicht";
import { ALTER_STUFEN, passtStamm, VERTRAG_STUFEN, type StammFilter } from "@/lib/market/spieler-filter";
import { GESCHLECHTER } from "@/lib/market/transfermarkt-weitere-filter";

import SpielerFoto from "./SpielerFoto";
import { aufTransferliste, istSchnaeppchen } from "./mappe-filter";
import MappeKarte from "./MappeKarte";
import { AchsenWert, geldText, StaerkeBalken } from "./mappe-zellen";
import { MAPPE_SPALTEN, mappeSpaltenVorlage } from "./mappe-spalten";
import { NoteHover } from "./NoteHover";
import { profilMarken } from "./profil-marken";
import { mitte, Ring } from "./Werte";
import { useSeitenStand } from "@/lib/foundation/use-seiten-stand";
import { SpielerLink } from "@/components/foundation/broadcast";
import { useEscSchliesst } from "@/app/foundation/shared/klickregel";
import { tastenBereich, tastenListe } from "@/lib/foundation/tastatur-fenster";

type Spalte = "rang" | "name" | "alter" | "wissen" | "staerke" | "potenzial" | "pow" | "spe" | "men" | "soc" | "marktwert" | "gehalt" | "favorit";

const ACHSEN = ["pow", "spe", "men", "soc"] as const;
/** Die drei Altersknöpfe der Skizze, aus den feinen Stufen zusammengesetzt (die feinen stehen unter „Filter“). */
const ALTER_KNOEPFE: Array<[string, ScoutProfilAlter[]]> = [["U21", ["u21"]], ["21 bis 27", ["21-23", "24-27"]], ["ab 28", ["28-31", "ue32"]]];

/** Sortierwert nur aus dem, was angezeigt wird (Mitte der Spanne), nie aus dem wahren Wert. */
function sortWert(s: ScoutPlanSpieler, spalte: Spalte, favoriten: ReadonlySet<string>): number | string {
  switch (spalte) {
    case "name": return s.name;
    case "alter": return s.alter ?? -1;
    case "wissen": return s.wissen;
    case "staerke": return mitte(s.staerke);
    case "potenzial": return mitte(s.potenzial);
    case "pow": case "spe": case "men": case "soc": return mitte(s.achsen[spalte]);
    case "marktwert": return (s.marktwert.von + s.marktwert.bis) / 2;
    case "gehalt": return (s.gehalt.von + s.gehalt.bis) / 2;
    case "favorit": return favoriten.has(s.id) ? 1 : 0;
    default: return s.rang;
  }
}

type Props = {
  ansicht: ScoutPlanAnsicht;
  /** Welche Auswahl der Mappe offen ist: "alle", "welt" oder die Nummer eines Suchprofils (von den Reitern der Seite gesteuert). */
  filter: string;
  onFilter: (filter: string) => void;
  /** Die gespeicherten Suchen der eigenen Profile, in der Reihenfolge der Reiter (nach ihnen ordnet auch der Server die Zeilen zu). */
  profile: ScoutProfilSuche[];
  /** Führt zu Schritt 1, mit diesem Profil ausgewählt. */
  onProfilAendern: (i: number) => void;
  gewaehlt: string | null;
  onGewaehlt: (id: string | null) => void;
  gameState: GameState;
  teamId: string;
  saveId: string;
  /** Vor bzw. während des Drafts: führt ans Draft-Brett mit eingeschaltetem Merkliste-Filter (`null`: kein Draft offen). */
  onInDenDraft?: (() => void) | null;
  kannSchreiben: boolean;
  onAendern: (aenderung: (aktuell: GameState) => GameState) => void;
  onOpenPlayer: (id: string) => void;
  /** Profil (Überblick) ohne den Scout-Bericht; Markt: im Transfermarkt ansehen. */
  onOpenProfil: (id: string) => void;
  onOpenMarkt: ((id: string) => void) | null;
};

export default function MappeAnsicht(p: Props) {
  const mappe = useMemo(() => p.ansicht.mappe ?? [], [p.ansicht.mappe]);
  const { filter, onFilter: setFilter } = p;
  const [sort, setSort] = useSeitenStand<{ spalte: Spalte; auf: boolean }>("mappe:sort", { spalte: "rang", auf: false });
  const [seite, setSeite] = useSeitenStand("mappe:seite", 0);
  const [stamm, setStamm] = useSeitenStand<StammFilter & { nurBezahlbar?: boolean; nurListe?: boolean; nurSchnaeppchen?: boolean }>("mappe:stamm", {});
  const [filterOffen, setFilterOffen] = useState(false);
  useEscSchliesst(filterOffen, () => setFilterOffen(false));
  const [jeSeite, setJeSeite] = useState(9);
  // Favoriten direkt aus dem Spielstand (nicht aus der Server-Ansicht): der Stern leuchtet sofort, auch vor dem nächsten Speichern.
  const favoriten = useMemo(() => leseFavoritenIds(p.gameState, { teamId: p.teamId }), [p.gameState, p.teamId]);
  const freieFavoriten = useMemo(() => {
    const vergeben = new Set(p.gameState.rosters.map((r) => r.playerId));
    return [...favoriten].filter((id) => !vergeben.has(id)).length;
  }, [favoriten, p.gameState.rosters]);
  // 23.12.: Favoriten, die ein anderes Team im Draft dieser Saison gezogen hat, bleiben in der Mappe und heißen „weg an …“.
  const wegAn = useMemo(() => {
    const draft = p.gameState.seasonState.ligaDraft;
    if (!draft || draft.saisonId !== p.gameState.season.id) return new Map<string, string>();
    const gezogen = new Set(draft.verlauf.filter((e) => e.art === "pick").map((e) => e.playerId));
    const namen = new Map(p.gameState.teams.map((t) => [t.teamId, t.name]));
    return new Map(
      p.gameState.rosters
        .filter((r) => r.teamId !== p.teamId && gezogen.has(r.playerId) && favoriten.has(r.playerId))
        .map((r) => [r.playerId, namen.get(r.teamId) ?? r.teamId]),
    );
  }, [p.gameState, p.teamId, favoriten]);
  const tabelle = useRef<HTMLDivElement>(null);
  const spalten = useSpaltenLayout("scoutmappe2", MAPPE_SPALTEN);
  const { vorlage, minBreite } = mappeSpaltenVorlage(spalten.breiten);
  const bild = spalten.breiten.por!;
  const griff = (id: string) => <SpaltenGriff layout={spalten} def={MAPPE_SPALTEN.find((d) => d.id === id)!} gemessen />;

  // So viele Zeilen, wie ohne Scrollen passen.
  useLayoutEffect(() => {
    const el = tabelle.current;
    if (!el) return;
    const messen = () => {
      const zeile = el.querySelector<HTMLElement>(".sp-zr");
      const kopf = el.querySelector<HTMLElement>(".sp-zk");
      if (!zeile || !kopf) return;
      setJeSeite(Math.max(1, Math.floor((el.clientHeight - kopf.offsetHeight) / zeile.offsetHeight)));
    };
    messen();
    const beobachter = new ResizeObserver(messen);
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [mappe.length, bild]);

  // „Ganze Mappe“ (Chris, 24.12./01.01.): nur die Spieler aus den eigenen Suchprofilen, ohne Weltstars (die haben ihren Reiter).
  const inGanzerMappe = (s: ScoutPlanSpieler) => !s.weltstar && (p.profile.length === 0 || s.profile.length > 0);
  const setzeStamm = (teil: Partial<typeof stamm>) => {
    setStamm((alt) => ({ ...alt, ...teil }));
    setSeite(0);
  };
  const um = <T,>(werte: T[] | undefined, x: T): T[] => (werte?.includes(x) ? werte.filter((y) => y !== x) : [...(werte ?? []), x]);
  const chip = (an: boolean, text: string, klick: () => void, titel?: string, testId?: string) => (
    <button key={text} type="button" title={titel} className={`sp-chip${an ? " an" : ""}`} aria-pressed={an} onClick={klick} data-testid={testId}>
      {text}
    </button>
  );
  const alterAn = (ids: ScoutProfilAlter[]) => ids.every((id) => stamm.alter?.includes(id));
  const alterKlick = (ids: ScoutProfilAlter[]) => {
    const rest = (stamm.alter ?? []).filter((a) => !ids.includes(a));
    setzeStamm({ alter: alterAn(ids) ? rest : [...rest, ...ids] });
  };
  // Was nur im Fenster „Filter“ steht, zählt am Knopf mit (die Knöpfe der Zeile sieht man selbst).
  const filterZusatz =
    (filter !== "alle" && filter !== "welt" && filter !== "favoriten" ? 1 : 0) +
    (stamm.vertrag === "vertrag" ? 1 : 0) +
    (stamm.nurListe ? 1 : 0) +
    (stamm.nurSchnaeppchen ? 1 : 0) +
    (stamm.geschlecht?.length ?? 0) +
    (stamm.rassen?.length ?? 0);
  const filterAktiv = Boolean(stamm.vertrag || stamm.alter?.length || stamm.nurBezahlbar || stamm.nurListe || stamm.nurSchnaeppchen || stamm.geschlecht?.length || stamm.rassen?.length);

  const aktiveSpalte: Spalte = (["name", "alter", "wissen", "staerke", "potenzial", ...ACHSEN, "marktwert", "gehalt", "favorit"] as string[]).includes(sort.spalte) ? sort.spalte : "rang";
  const liste = useMemo(() => {
    const gefiltert = mappe.filter(
      (s) =>
        (filter === "alle" || filter === "favoriten" ? inGanzerMappe(s) : filter === "welt" ? s.weltstar : s.profile.includes(Number(filter))) &&
        passtStamm({ alter: s.alter, geschlecht: s.geschlecht, rasse: s.rasse, vereinslos: s.verein == null }, stamm) &&
        (!stamm.nurBezahlbar || s.bezahlbar) &&
        (!stamm.nurListe || aufTransferliste(s)) &&
        (!stamm.nurSchnaeppchen || istSchnaeppchen(s)),
    );
    const richtung = sort.auf ? 1 : -1;
    return [...gefiltert].sort((a, b) => {
      const x = sortWert(a, aktiveSpalte, favoriten);
      const y = sortWert(b, aktiveSpalte, favoriten);
      const d = typeof x === "string" ? x.localeCompare(String(y), "de") : x - (y as number);
      return d * richtung || b.rang - a.rang || (a.id < b.id ? -1 : 1);
    });
  }, [mappe, filter, sort, favoriten, stamm, p.profile.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const seiten = Math.max(1, Math.ceil(liste.length / jeSeite));
  const blatt = Math.min(seite, seiten - 1);
  const zeilen = liste.slice(blatt * jeSeite, blatt * jeSeite + jeSeite);
  // Rechts steht immer ein Spieler, den die Seite gerade zeigt: der gewählte, sonst der oberste.
  const karte = p.gewaehlt && zeilen.some((s) => s.id === p.gewaehlt) ? p.gewaehlt : zeilen[0]?.id ?? null;
  const karteZeile = liste.find((s) => s.id === karte) ?? null;
  useEffect(() => {
    if (karte && p.gewaehlt !== karte) p.onGewaehlt(karte);
  }, [karte, p.gewaehlt]); // eslint-disable-line react-hooks/exhaustive-deps

  const stern = (s: ScoutPlanSpieler) => {
    if (!p.kannSchreiben) return;
    const an = !favoriten.has(s.id);
    p.onAendern((aktuell) => setzeFavorit({ gameState: aktuell, teamId: p.teamId, playerId: s.id, an, saveId: p.saveId }));
  };

  const profilNr = filter !== "alle" && filter !== "welt" && filter !== "favoriten" ? Number(filter) : null;
  const gesucht = profilNr != null ? p.profile[profilNr] : undefined;
  const marken = (i: number) => (p.profile[i] ? profilMarken(p.profile[i]!, p.ansicht.disziplinen) : []);
  const profilKnopf = (id: string, text: string, n: number, titel?: string) => chip(filter === id, `${text} · ${n}`, () => { setFilter(id); setSeite(0); }, titel);

  const kopf = (id: Spalte, text: string, titel?: string) => (
    <button
      type="button"
      title={titel}
      className={`${aktiveSpalte === id ? "an" : ""}${(ACHSEN as readonly string[]).includes(id) ? ` kf ${id}` : ""}`}
      aria-sort={aktiveSpalte === id ? (sort.auf ? "ascending" : "descending") : "none"}
      onClick={() => { setSort({ spalte: id, auf: aktiveSpalte === id ? !sort.auf : id === "name" }); setSeite(0); }}
      data-testid={`scout-mappe-kopf-${id}`}
    >
      {text}
      {aktiveSpalte === id ? (sort.auf ? " ▲" : " ▼") : ""}
    </button>
  );
  const zelle = (klasse: string, id: string, inhalt: ReactNode) => (
    <span key={id} className={`sp-kopfzelle ${klasse}`}>
      {inhalt}
      {id === "stern" ? null : griff(id)}
    </span>
  );

  return (
    <div className="sp-buehne mappe">
      <section className="sp-pan sp-listenfeld" aria-label={filter === "welt" ? "Weltstars" : "Scout-Mappe"} {...tastenListe('[data-testid="scout-plan-zeile"]', { haupt: true })}>
        <div className="sp-fz" data-testid="scout-mappe-filter">
          {chip(Boolean(stamm.nurBezahlbar), "bezahlbar", () => setzeStamm({ nurBezahlbar: !stamm.nurBezahlbar }), "Nur wer heute mit Gehalt und Ablöse ins Geld passt", "scout-mappe-bezahlbar")}
          {p.ansicht.vertragWaehlbar ? chip(stamm.vertrag === "vereinslos", "vereinslos", () => setzeStamm({ vertrag: stamm.vertrag === "vereinslos" ? null : "vereinslos" }), "Nur Spieler ohne Klub", "scout-mappe-vereinslos") : null}
          {ALTER_KNOEPFE.map(([text, ids]) => chip(alterAn(ids), text, () => alterKlick(ids)))}
          {filterAktiv ? <button type="button" className="sp-aendern" onClick={() => setzeStamm({ vertrag: null, alter: [], geschlecht: [], rassen: [], nurBezahlbar: false, nurListe: false, nurSchnaeppchen: false })}>zurücksetzen</button> : null}
          <span className="sp-sp" />
          {p.onInDenDraft ? (
            <button type="button" className="sp-indraft" onClick={p.onInDenDraft} disabled={freieFavoriten === 0} title={freieFavoriten === 0 ? "Setz zuerst bei einem Spieler den Stern." : "Öffnet das Draft-Brett mit eingeschaltetem Merkliste-Filter."} data-testid="scout-mappe-in-den-draft">
              {freieFavoriten === 1 ? "Mit 1 Favorit in den Draft" : `Mit ${freieFavoriten} Favoriten in den Draft`} ›
            </button>
          ) : null}
          <button type="button" className={`sp-filterknopf${filterOffen || filterZusatz > 0 ? " an" : ""}`} aria-expanded={filterOffen} onClick={() => setFilterOffen((v) => !v)} data-testid="scout-mappe-filterknopf">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8z" /></svg>
            Filter{filterZusatz > 0 ? ` · ${filterZusatz}` : ""}
          </button>
        </div>
        {filterOffen ? (
          <>
            <div className="sp-grund" onClick={() => setFilterOffen(false)} />
            <div className="sp-fenster" role="dialog" aria-label="Filter" data-testid="scout-mappe-filterfenster">
              {filter !== "welt" ? (
                <div className="sp-fg" role="group" aria-label="Suchprofil">
                  <span className="sp-gk">Suchprofil</span>
                  <div>
                    {profilKnopf("alle", "Alle Profile", mappe.filter(inGanzerMappe).length, "Die Spieler aus deinen Suchprofilen. Weltstars haben ihren eigenen Reiter.")}
                    {p.profile.map((_, i) => profilKnopf(String(i), `Profil ${i + 1}`, mappe.filter((s) => s.profile.includes(i)).length, `Gesucht: ${marken(i).join(" · ")}`))}
                  </div>
                </div>
              ) : null}
              {p.ansicht.vertragWaehlbar ? (
                <div className="sp-fg">
                  <span className="sp-gk">Vertrag</span>
                  <div>
                    {VERTRAG_STUFEN.map(([id, text]) => chip(stamm.vertrag === id, text, () => setzeStamm({ vertrag: stamm.vertrag === id ? null : id })))}
                    {chip(Boolean(stamm.nurListe), "Transferliste", () => setzeStamm({ nurListe: !stamm.nurListe }), "Nur wen sein Klub gerade abgeben will")}
                  </div>
                </div>
              ) : null}
              <div className="sp-fg">
                <span className="sp-gk">Alter</span>
                <div>{ALTER_STUFEN.map((a) => chip(Boolean(stamm.alter?.includes(a.id)), a.label, () => setzeStamm({ alter: um(stamm.alter, a.id) })))}</div>
              </div>
              <div className="sp-fg">
                <span className="sp-gk">Angebot</span>
                <div>{chip(Boolean(stamm.nurSchnaeppchen), "Schnäppchen", () => setzeStamm({ nurSchnaeppchen: !stamm.nurSchnaeppchen }), "Jetzt zu haben (Transferliste oder vereinslos), hilft uns (Note 1 bis 3) und ist günstig für die Leistung")}</div>
              </div>
              <div className="sp-fg">
                <span className="sp-gk">Geschlecht</span>
                <div>{GESCHLECHTER.map((g) => chip(Boolean(stamm.geschlecht?.includes(g.key)), g.label, () => setzeStamm({ geschlecht: um(stamm.geschlecht, g.key) })))}</div>
              </div>
              <div className="sp-fg">
                <span className="sp-gk">Rasse</span>
                <div>{p.ansicht.rassen.map((r) => chip(Boolean(stamm.rassen?.includes(r)), r, () => setzeStamm({ rassen: um(stamm.rassen, r) })))}</div>
              </div>
              <div className="sp-ff">
                <small>★ steht auch auf der Merkliste im Draft und im Markt. Spaltenbreiten lassen sich am rechten Rand der Überschrift ziehen.</small>
                {spalten.angepasst ? <button type="button" className="sp-chip" onClick={spalten.zuruecksetzen} title="Spaltenbreiten und Bildgröße auf Standard" data-testid="scout-mappe-spalten-zuruecksetzen">Spalten ↺</button> : null}
                <button type="button" className="sp-chip" onClick={() => setFilterOffen(false)}>Schließen</button>
              </div>
            </div>
          </>
        ) : null}
        {profilNr != null && gesucht ? (
          <div className="sp-suche" data-testid="scout-mappe-suche">
            <span className="sp-gk">Profil {profilNr + 1} sucht</span>
            {marken(profilNr).map((m) => (
              <span key={m} className="sp-marke">{m}</span>
            ))}
            <span className="sp-sp" />
            <button type="button" className="sp-aendern" onClick={() => p.onProfilAendern(profilNr)} data-testid="scout-mappe-suche-aendern">ändern ›</button>
            <button type="button" className="sp-aendern" onClick={() => { setFilter("alle"); setSeite(0); }}>alle Profile ✕</button>
          </div>
        ) : null}
        <div
          className="sp-tabelle"
          ref={tabelle}
          style={{
            "--sp-spalten": vorlage,
            "--sp-minbreite": `calc(${minBreite} * var(--u))`,
            "--sp-bild": `calc(${bild} * var(--u))`,
            // Größer als Standard: Hochformat, die Zeile wächst mit.
            "--sp-bildhoehe": `calc(${spalten.zeilenMin > 0 ? bild * 1.15 : bild} * var(--u))`,
            "--sp-zeile": `calc(${spalten.zeilenMin} * var(--u))`,
          } as CSSProperties}
        >
          <div className="sp-zk">
            {zelle("links", "por", <span className="sp-bildkopf" title="Bildgröße: am rechten Rand ziehen" />)}
            {zelle("links", "name", <>{kopf("name", "Spieler")}{kopf("alter", "Alter")}</>)}
            {zelle("", "wissen", kopf("wissen", "Wissen"))}
            {zelle("links", "staerke", <>{kopf("staerke", "Stärke")}{kopf("potenzial", "und was noch geht", "Nach dem Potenzial sortieren")}</>)}
            {ACHSEN.map((a) => zelle("", a, kopf(a, a.toUpperCase())))}
            {zelle("rechts", "marktwert", kopf("marktwert", "Marktwert", "in C"))}
            {zelle("rechts", "gehalt", kopf("gehalt", "Gehalt", "in C je Saison"))}
            {zelle("", "note", kopf("rang", "Note", "Wie gut er zu uns passt: 1+ bis 6"))}
            {zelle("", "stern", kopf("favorit", "★", "Favoriten nach oben"))}
          </div>
          {zeilen.map((s) => (
            <div key={s.id} className={`sp-zr${s.id === karte ? " an" : ""}${wegAn.has(s.id) ? " weg" : ""}`} onClick={() => p.onGewaehlt(s.id)} data-testid="scout-plan-zeile" data-player-id={s.id}>
              <SpielerLink id={s.id} als="span" className="durch-link"><SpielerFoto s={s} /></SpielerLink>
              <span className="sp-wer">
                <button type="button" className="sp-zeilenname sp-link" title={`${s.name}: Profil öffnen`} onClick={(e) => { e.stopPropagation(); p.onOpenPlayer(s.id); }} data-testid="scout-mappe-name">{s.name}</button>
                <small>
                  {s.alter != null ? `${s.alter} Jahre` : "Alter ?"}
                  {wegAn.has(s.id) ? <em data-testid="scout-mappe-weg">weg an {wegAn.get(s.id)}</em> : null}
                </small>
              </span>
              <span className="sp-mitte"><Ring prozent={s.wissen} klein /></span>
              <StaerkeBalken staerke={s.staerke} potenzial={s.potenzial} />
              {ACHSEN.map((a) => <span key={a} className="sp-mitte"><AchsenWert wert={s.achsen[a]} /></span>)}
              <span className="sp-mw">{geldText(s.marktwert)}</span>
              <span className="sp-lohn">{geldText(s.gehalt)}</span>
              <span className="sp-mitte"><NoteHover s={s} /></span>
              <button type="button" className={`sp-stern${favoriten.has(s.id) ? " an" : ""}`} aria-label={favoriten.has(s.id) ? "Favorit entfernen" : "Als Favorit merken"} aria-pressed={favoriten.has(s.id)} onClick={(e) => { e.stopPropagation(); stern(s); }} data-testid="scout-mappe-stern">
                {favoriten.has(s.id) ? "★" : "☆"}
              </button>
            </div>
          ))}
          {liste.length === 0 ? <p className="sp-leer">Noch keine Spieler in dieser Ansicht. Schick deine Scouts los oder warte auf den nächsten Spieltag.</p> : null}
        </div>
        <div className="sp-blaettern">
          <button type="button" disabled={blatt === 0} onClick={() => setSeite(blatt - 1)}>‹ zurück</button>
          <span>Seite {blatt + 1} von {seiten} · {liste.length} Spieler</span>
          <button type="button" disabled={blatt >= seiten - 1} onClick={() => setSeite(blatt + 1)}>weiter ›</button>
        </div>
      </section>
      <section className="sp-pan spk" aria-label="Gewählter Spieler" data-testid="scout-mappe-karte" {...tastenBereich()}>
        {karteZeile ? (
          <MappeKarte
            s={karteZeile}
            onBericht={() => p.onOpenPlayer(karteZeile.id)}
            onProfil={() => p.onOpenProfil(karteZeile.id)}
            // Der Markt führt nur Vereinslose und Angebotene: für alle anderen bliebe er bei einem fremden Spieler stehen.
            onMarkt={p.onOpenMarkt && (karteZeile.verein == null || aufTransferliste(karteZeile)) ? () => p.onOpenMarkt!(karteZeile.id) : null}
          />
        ) : (
          <p className="sp-leer">Wähle einen Spieler.</p>
        )}
      </section>
    </div>
  );
}
