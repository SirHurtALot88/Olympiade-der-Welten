"use client";

/**
 * Vorstandsgespraech nach dem Mockup `public/mockups/vorstand-gespraech-13-12.html` (Regel VORSTAND_GESPRAECH_REGEL „neu").
 * Links: wer gegenuebersitzt, „Was ihm wichtig ist“ (antippbar), sein Lieblingsspieler. Mitte: der Ablauf (Bitte, Angebot bzw. Ziel,
 * Ersatz, Gegenleistung, Antwort, Ergebnis). Rechts: die Waage und „Was sich aendert“.
 * Gerechnet wird nur in `lib/finance/vorstand-gespraech.ts` (`beurteileGespraech`, `stelleGespraechAntrag`): gezeigt = gebucht.
 * Die alte Fassung (`OfficeGespraechTab`) bleibt fuer den Rueckweg `OLY_VORSTAND_GESPRAECH=alt`.
 */

import { useMemo, useState } from "react";

import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { zielTauschAngebote, type ZielTauschAngebot } from "@/lib/board/ziel-tausch-angebote";
import type { GameState, VorstandBitteArt, VorstandZusageArt } from "@/lib/data/olyDataTypes";
import type { OfficeModell } from "@/lib/finance/office-modell";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { berechneAnzeigeBudgetStand } from "@/lib/finance/draft-kassen-anzeige";
import type { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import {
  beurteileGespraech,
  CHARAKTER_TEXT_NEU,
  CHARAKTER_TEXT_VERHANDLUNG,
  festerBittePreis,
  gegenangebotSpanneFuer,
  verhandlungNeuFuer,
  vertrauensGewicht,
  gespraecheFrei,
  gespraecheLimit,
  stelleGespraechAntrag,
  ZUSAGE_TEXT_NEU,
  type GespraechAntrag,
} from "@/lib/finance/vorstand-gespraech";
import { bitteKopf, gegenleistungInfo, GEGENLEISTUNGEN_REIHE } from "@/lib/finance/vorstand-gespraech-bezug";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { C, prozent } from "./office-format";
import "./vorstand-gespraech.css";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";

const BITTEN: VorstandBitteArt[] = ["sonder", "anzapf", "stufe", "alles", "ziel", "liebling"];
const PORTRAET = { antreiber: "/portraits/vorstand/antreiber-orc.png", kaufmann: "/portraits/vorstand/kaufmann-dwarf.png", kassenwart: "/portraits/vorstand/kassenwart-construct.png" } as const;
const KLASSENFARBE: Record<string, string> = { red: "var(--k-rot)", green: "var(--k-gruen)", blue: "var(--k-blau)", yellow: "var(--k-gelb)" };
const BEREICH_MARKE: Record<string, [string, string]> = { sport: ["sport", "Sport"], finanzen: ["fin", "Finanzen"], kader: ["kader", "Kader"], kabine: ["kabine", "Kabine"] };

type Schritt = "bitte" | "angebot" | "ziel" | "ersatz" | "gegen" | "antwort" | "ergebnis";

const de = (v: number, n = 1) => v.toFixed(n).replace(".", ",").replace("-", "−");

function Ic({ n }: { n: "check" | "r" | "rueck" | "kreis" }) {
  const p = { check: "M5 12l5 5 9-10", r: "M5 12h14M13 6l6 6-6 6", rueck: "M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-2", kreis: "M8 12a4 4 0 108 0 4 4 0 10-8 0" }[n];
  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      <path d={p} />
    </svg>
  );
}

function standardBetrag(m: OfficeModell, bitte: VorstandBitteArt): number | undefined {
  if (bitte === "sonder") return Math.max(0.5, Math.min(m.stand.gehalt.gesperrt, 4));
  if (bitte === "anzapf") return Math.max(0.5, Math.floor((m.stand.ruecklageAnzapfen.moeglich / 2) * 2) / 2);
  return undefined;
}

export function VorstandGespraech({
  m,
  gameState,
  onAktion,
  kannSchreiben,
  startBitte,
}: {
  m: OfficeModell;
  gameState: GameState;
  onAktion?: VorstandAktionFn;
  kannSchreiben: boolean;
  startBitte: VorstandBitteArt | null;
}) {
  const g = m.gespraech;
  const offen = g.offen;
  const teamId = m.teamId;
  const limit = gespraecheLimit(gameState, teamId);
  const frei = gespraecheFrei(gameState, teamId);
  const vorStart = !offen ? startBitte : null;
  const [schritt, setSchritt] = useState<Schritt>(offen ? "antwort" : vorStart ? (vorStart === "ziel" ? "ziel" : "angebot") : "bitte");
  const [bitte, setBitte] = useState<VorstandBitteArt | null>(offen?.bitte ?? vorStart);
  const [betrag, setBetrag] = useState<number | undefined>(offen?.betrag ?? (vorStart ? standardBetrag(m, vorStart) : undefined));
  const [zielId, setZielId] = useState<string | undefined>(offen?.zielId);
  const [angebotId, setAngebotId] = useState<string | undefined>(offen?.angebotId);
  const [zusagen, setZusagen] = useState<VorstandZusageArt[]>(offen?.zusagen ?? []);
  const [latteWie, setLatteWie] = useState<"leichter" | "schwerer">("leichter");
  const [busy, setBusy] = useState(false);
  const [meldung, setMeldung] = useState<{ gut: boolean; text: string } | null>(null);
  const [abgelehnt, setAbgelehnt] = useState<string | null>(null);

  const darf = kannSchreiben && Boolean(onAktion) && !busy;
  const charakter = m.charakter;
  const verhandlung = verhandlungNeuFuer(gameState);
  const cs = (verhandlung ? CHARAKTER_TEXT_VERHANDLUNG : CHARAKTER_TEXT_NEU)[charakter];
  const stand = m.stand;

  const antrag = useMemo<GespraechAntrag | null>(() => (bitte ? { bitte, betrag, zielId, angebotId, zusagen } : null), [bitte, betrag, zielId, angebotId, zusagen]);
  const e = useMemo(() => (antrag ? beurteileGespraech(gameState, teamId, antrag) : null), [gameState, teamId, antrag]);
  // Fuer die linke Liste und die Karten auch ohne gewaehlte Bitte: Einschaetzung einer neutralen Bitte.
  const eListe = useMemo(() => e ?? beurteileGespraech(gameState, teamId, { bitte: "stufe", zusagen: [] }), [e, gameState, teamId]);
  const infos = useMemo(() => GEGENLEISTUNGEN_REIHE.map((a) => gegenleistungInfo(gameState, teamId, charakter, a, eListe)), [gameState, teamId, charakter, eListe]);
  const bittenSperre = useMemo(
    () =>
      Object.fromEntries(
        BITTEN.map((b) => [b, beurteileGespraech(gameState, teamId, { bitte: b, betrag: standardBetrag(m, b), zielId: m.ziele.find((z) => z.tauschbar)?.id, zusagen: [] }).sperre]),
      ) as Record<VorstandBitteArt, string | null>,
    [gameState, teamId, m],
  );
  const angebote = useMemo(() => (zielId ? zielTauschAngebote(gameState, teamId, zielId, charakter) : []), [gameState, teamId, zielId, charakter]);
  const angebot = angebote.find((a) => a.id === angebotId) ?? null;

  // Folgen: so stuende es nach der Zustimmung (gezeigt = gebucht: dieselbe Funktion wie der Antrag).
  const sim = useMemo(() => {
    const quelle = offen
      ? { bitte: offen.bitte, betrag: offen.betrag, zielId: offen.zielId, angebotId: offen.angebotId, zusagen: [...offen.zusagen, ...offen.vorschlag] }
      : antrag && e && !e.sperre && e.urteil !== "ablehnung"
        ? { ...antrag, zusagen: [...antrag.zusagen, ...e.vorschlag] }
        : null;
    if (!quelle) return null;
    const basisState = offen ? { ...gameState, seasonState: { ...gameState.seasonState, vorstandGespraeche: { ...(gameState.seasonState.vorstandGespraeche ?? {}), [teamId]: { ...g, offen: null } } } } : gameState;
    const r = stelleGespraechAntrag(basisState, teamId, quelle);
    if (r.ausgang !== "zustimmung") return null;
    const vorher = new Set(lesVorstandGespraech(basisState, teamId).zusagen.map((z) => z.art));
    return {
      nachher: berechneAnzeigeBudgetStand(r.gameState, teamId),
      gebunden: lesVorstandGespraech(r.gameState, teamId).zusagen.filter((z) => !vorher.has(z.art)).map((z) => z.art),
      zurueck: r.zurueckgegeben ?? [],
      meldung: r.meldung,
    };
  }, [gameState, teamId, offen, antrag, e, g]);

  async function sende(input: Parameters<VorstandAktionFn>[0]) {
    if (!onAktion) return;
    setBusy(true);
    setMeldung(null);
    try {
      const r = await onAktion(input);
      if (!r.ok) {
        setMeldung({ gut: false, text: r.meldung });
        return;
      }
      if (input.aktion === "gespraech_antrag") {
        if (r.reason === "zustimmung") setSchritt("ergebnis");
        else if (r.reason === "gegenangebot") setSchritt("antwort");
        else {
          setAbgelehnt(r.meldung);
          setSchritt("antwort");
        }
      } else if (input.aktion === "gespraech_annehmen") setSchritt("ergebnis");
      else neuBeginnen();
    } finally {
      setBusy(false);
    }
  }

  const neuBeginnen = () => {
    setBitte(null);
    setBetrag(undefined);
    setZielId(undefined);
    setAngebotId(undefined);
    setZusagen([]);
    setAbgelehnt(null);
    setMeldung(null);
    setSchritt("bitte");
  };
  const waehleBitte = (b: VorstandBitteArt) => {
    setBitte(b);
    setBetrag(standardBetrag(m, b));
    setZusagen([]);
    setAngebotId(undefined);
    setMeldung(null);
    if (b === "ziel") {
      setZielId(undefined);
      setSchritt("ziel");
    } else setSchritt("angebot");
  };
  const toggle = (a: VorstandZusageArt) => {
    const info = infos.find((i) => i.art === a);
    if (!info || info.sperre || !darf || (schritt !== "angebot" && schritt !== "gegen")) return;
    setZusagen((z) => (z.includes(a) ? z.filter((x) => x !== a) : [...z, a]));
  };

  const gewicht = e?.gewicht ?? vertrauensGewicht(gameState, stand.vertrauen);
  const preis = e && bitte ? e.verlangt : null;
  const diff = preis == null ? 0 : gewicht - preis;
  const klickbar = schritt === "angebot" || schritt === "gegen";
  const letzter = g.protokoll[g.protokoll.length - 1] ?? null;
  const l = m.liebling;
  const kls = l?.className ? KLASSENFARBE[(m.praemien.spieler.find((s) => s.playerId === l.playerId)?.farbe ?? "") as string] ?? "var(--leise)" : "var(--leise)";

  const schritte: Array<[Schritt[], string]> =
    bitte === "ziel" || schritt === "ziel"
      ? [[["bitte"], "Bitte"], [["ziel"], "Ziel wählen"], [["ersatz"], "Ersatz wählen"], [["gegen"], "Gegenleistung"], [["antwort"], "Antwort"], [["ergebnis"], "Ergebnis"]]
      : [[["bitte"], "Bitte"], [["angebot"], "Angebot"], [["antwort"], "Antwort"], [["ergebnis"], "Ergebnis"]];
  const idx = schritte.findIndex(([s]) => s.includes(schritt));

  if (!stand.gedeckelt) {
    return (
      <div className="vgs" data-testid="office-gespraech">
        <section className="pan fl" style={{ gridColumn: "1 / -1" }}>
          <div className="pb">
            <p className="wo" style={{ color: "var(--leise)", fontSize: "calc(1.2 * var(--vgu))" }}>In Saison 1 ist alles freigegeben: es gibt nichts zu verhandeln. Ab Saison 2 sprichst du hier mit dem Vorstand.</p>
          </div>
        </section>
      </div>
    );
  }

  /* ------------------------------------------------------------ Mitte */
  const leiste = (
    <nav className="schritte" style={{ gridTemplateColumns: `repeat(${schritte.length},minmax(0,1fr))` }}>
      {schritte.map(([s, t], i) => (
        <a key={t} className={i < idx ? "ok" : i === idx ? "an" : ""} aria-current={i === idx ? "step" : undefined}>
          <u>{i < idx ? <Ic n="check" /> : i + 1}</u>
          <b>{t}</b>
        </a>
      ))}
    </nav>
  );

  const werte = (a: Array<[string, string, string?]>) => (
    <div className="werte">
      {a.map(([k, v, c]) => (
        <div key={k}>
          <span className="gk">{k}</span>
          <strong className={`t ${c ?? ""}`}>{v}</strong>
        </div>
      ))}
    </div>
  );

  const bittenKarten = (
    <>
      <div className="frage">
        <h2>Worum bittest du?</h2>
        <span>Ein Gespräch, eine Bitte. Für jede Bitte zahlst du mit Vertrauen und Gegenleistungen.</span>
      </div>
      <div className="raster" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))", gridTemplateRows: "repeat(2,minmax(0,1fr))" }} data-testid="office-bitten">
        {BITTEN.map((b) => {
          const k = bitteKopf(gameState, teamId, b, charakter);
          const sperre = bittenSperre[b];
          return (
            <button key={b} type="button" className="zk" disabled={!darf || Boolean(sperre)} onClick={() => waehleBitte(b)} title={sperre ?? undefined} data-testid={`office-bitte-${b}`}>
              <div className="kopfz">
                <span className={`marke ${k.marke}`}>{k.markeText}</span>
                <span className="fr" />
              </div>
              <h3>{k.titel}</h3>
              <p className="wo">{sperre ?? k.kurz}</p>
              <div className="fuss">
                <span>
                  Preis <b>{k.preisText}</b>
                </span>
                <span className="fr" />
                <span className="btn">Diese Bitte</span>
              </div>
            </button>
          );
        })}
      </div>
    </>
  );

  /** Verhandlung „neu": der kleinere Betrag, den der Vorstand noch mitträgt (nur Sonderbudget und Anzapfen). */
  const kleinerKnopf = e?.kleiner != null && (bitte === "sonder" || bitte === "anzapf") ? (
    <button type="button" className="btn gross" onClick={() => { setBetrag(e.kleiner ?? undefined); setSchritt("angebot"); }} data-testid="office-kleiner">
      <Ic n="rueck" /> Kleiner bitten: {C(e.kleiner, 1)}
    </button>
  ) : null;

  const angebotSeite =
    bitte && bitte !== "ziel" && e ? (
      <>
        <div className="frage">
          <h2>{bitteKopf(gameState, teamId, bitte, charakter).titel}</h2>
          <span>{bitteKopf(gameState, teamId, bitte, charakter).kurz}</span>
        </div>
        <div className="raster" style={{ gridTemplateColumns: "minmax(0,1.2fr) minmax(0,1fr)" }}>
          <div className="zk an">
            <div className="kopfz">
              <span className={`marke ${bitteKopf(gameState, teamId, bitte, charakter).marke}`}>{bitteKopf(gameState, teamId, bitte, charakter).markeText}</span>
              <span className="marke">deine Bitte</span>
            </div>
            <h3>Was du willst</h3>
            {bitte === "sonder" || bitte === "anzapf" ? (
              <div className="regler">
                <span className="gk">Betrag</span>
                <input
                  type="range"
                  min={0.5}
                  max={Math.max(0.5, bitte === "sonder" ? Math.floor(stand.gehalt.gesperrt * 2) / 2 : Math.floor((stand.ruecklageAnzapfen.moeglich + stand.ruecklageAnzapfen.bereitsAngezapft) * 2) / 2)}
                  step={0.5}
                  value={betrag ?? 0.5}
                  onChange={(ev) => setBetrag(Number(ev.target.value))}
                  aria-label="Betrag"
                />
                <strong className="t">{C(betrag ?? 0.5, 1)}</strong>
              </div>
            ) : null}
            {kleinerKnopf && e.urteil !== "zustimmung" ? <div className="fuss">{kleinerKnopf}</div> : null}
            <p className="wo">{e.sperre ?? wirkText(bitte, betrag, sim?.nachher, stand)}</p>
            {werte([["Preis der Bitte", de(e.verlangt)], ["Dein Gewicht", de(e.gewicht), diff >= 0 ? "plus" : "minus"], [diff >= 0 ? "Überschuss" : "Es fehlen", de(Math.abs(diff)), diff >= 0 ? "plus" : "minus"]])}
            <div className="verf">
              <b>So rechnet er:</b> Vertrauen mal {verhandlung ? "1,25" : "zwei"} plus deine Gegenleistungen gegen den Preis. Kein Würfel. Fehlen weniger als {gegenangebotSpanneFuer(gameState)} Punkte, macht er einen Gegenvorschlag, sonst lehnt er ab.{verhandlung ? " Jeder Vorstands-Typ hat eigene Preise: was er gern hergibt, kostet wenig." : ""}
            </div>
          </div>
          <div className="zk">
            <div className="kopfz">
              <span className="marke">Gegenleistung</span>
              <span className="fr" />
              <span className="st k">{zusagen.length} gewählt</span>
            </div>
            <h3>Was du anbietest</h3>
            <p className="wo">
              Tippe links unter <b>„Was ihm wichtig ist“</b> an, was du anbietest. Grau heißt: geht gerade nicht oder passt nicht zu dieser Bitte.
            </p>
            <div className="punkte">
              {zusagen.length ? (
                zusagen.map((a) => {
                  const i = infos.find((x) => x.art === a)!;
                  return (
                    <div key={a}>
                      <Ic n="check" />
                      <span>
                        <b>
                          {i.titel} (+{i.punkte}):
                        </b>{" "}
                        {i.bezug} {i.folge}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="r">
                  <Ic n="kreis" />
                  <span>Noch nichts angeboten.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </>
    ) : null;

  const zielWahl = (
    <>
      <div className="frage">
        <h2>Welches Ziel willst du tauschen?</h2>
        <span>Die Ziele des Vorstands. Für jedes hat er Ersatz: tauschen geht immer.</span>
      </div>
      <div className="raster" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))", gridTemplateRows: "repeat(2,minmax(0,1fr))" }}>
        {m.ziele
          .filter((z) => z.tauschbar)
          .slice(0, 4)
          .map((z) => {
            const [mk, mt] = BEREICH_MARKE[z.bereich] ?? ["", z.bereich];
            const n = zielTauschAngebote(gameState, teamId, z.id, charakter).length;
            return (
              <button key={z.id} type="button" className={`zk${zielId === z.id ? " an" : ""}`} disabled={!darf} onClick={() => { setZielId(z.id); setAngebotId(undefined); setSchritt("ersatz"); }} data-testid={`office-ziel-${z.id}`}>
                <div className="kopfz">
                  <span className={`marke ${mk}`}>{mt}</span>
                  <span className="fr" />
                  <span className={`st k ${z.anzeigeStatus === "completed" || z.anzeigeStatus === "open" ? "" : z.anzeigeStatus === "failed" ? "w" : "a"}`}>{z.anzeigeStatus === "completed" ? "erreicht" : z.anzeigeStatus === "failed" ? "verfehlt" : z.anzeigeStatus === "at_risk" ? "gefährdet" : "offen"}</span>
                </div>
                <h3>{z.label}</h3>
                {werte([["Marke", z.soll], ["Stand", z.ist]])}
                <div className="lohn">
                  <div>
                    <span className="gk">Erreicht</span>
                    <strong className="plus t">+{de(z.plus, 2)} Vertrauen</strong>
                  </div>
                  <div>
                    <span className="gk">Verfehlt</span>
                    <strong className="minus t">−{de(z.minus, 2)} Vertrauen</strong>
                  </div>
                </div>
                <div className="fuss">
                  <span>
                    <b>{n} {n === 1 ? "Angebot" : "Angebote"}</b>
                  </span>
                  <span className="fr" />
                  <span className="btn">Dieses tauschen</span>
                </div>
              </button>
            );
          })}
      </div>
    </>
  );

  const ersatzKarte = (a: ZielTauschAngebot, kopf: string, extra?: React.ReactNode) => {
    const [mk, mt] = BEREICH_MARKE[a.bereich] ?? ["", a.bereich];
    const aufschlag = a.aufschlag[charakter];
    const p = festerBittePreis(gameState, "ziel", charakter) + aufschlag;
    const fehlt = p - vertrauensGewicht(gameState, stand.vertrauen);
    return (
      <div key={a.id} className={`zk${angebotId === a.id ? " an" : ""}`}>
        <div className="kopfz">
          <span className={`marke ${mk}`}>{mt}</span>
          <span className="marke neu">{kopf}</span>
        </div>
        <h3>{a.ziel.label}</h3>
        <p className="wo">{a.herkunft}</p>
        {extra}
        {werte([["Marke", a.markeText], ["Stand", a.standText], ["Abstand", a.abstandText]])}
        <div className={`sw s${a.schwierigkeit}`}>
          <span className="gk">Schwierigkeit</span>
          <span className="bl"><i /><i /><i /></span>
          <b>{a.schwierigkeit === 1 ? "leicht" : a.schwierigkeit === 2 ? "mittel" : "schwer"}</b>
        </div>
        <div className="lohn">
          <div>
            <span className="gk">Erreicht</span>
            <strong className="plus t">+{de(a.lohnOk, 2)} Vertr.</strong>
          </div>
          <div>
            <span className="gk">Verfehlt</span>
            <strong className="minus t">−{de(a.lohnFail, 2)} Vertr.</strong>
          </div>
        </div>
        <div className="verf">
          <b>Verfolgen:</b> {a.verfolgen}
        </div>
        <div className="fuss">
          <span>
            Preis <b>{p}</b> ({aufschlag === 0 ? "Grundpreis" : `6 ${aufschlag > 0 ? "+" : "−"} ${Math.abs(aufschlag)}`})
            <br />
            {fehlt <= 0 ? "Dein Vertrauen reicht" : `Es fehlen ${de(fehlt)} Punkte`}
          </span>
          <span className="preis">
            <strong className={`t ${fehlt <= 0 ? "plus" : "minus"}`}>{fehlt <= 0 ? "+" : "−"}{de(Math.abs(fehlt))}</strong>
            <span className="gk">{fehlt <= 0 ? "Überschuss" : "Lücke"}</span>
          </span>
        </div>
        <button type="button" className={`btn${angebotId === a.id ? " haupt" : ""}`} style={{ marginTop: "calc(.5 * var(--vgu))" }} disabled={!darf} onClick={() => { setAngebotId(a.id); setSchritt("gegen"); }} data-testid={`office-angebot-${a.id}`}>
          {angebotId === a.id ? "Gewählt · weiter" : "Dieses nehmen"}
        </button>
      </div>
    );
  };
  const ersatzSeite = (() => {
    const platz1 = angebote.find((a) => a.art === "gleicher_bereich");
    const latte = angebote.filter((a) => a.art === "latte");
    const latteA = latte.find((a) => a.wie === latteWie) ?? latte[0];
    const platz3 = angebote.filter((a) => a.art === "anderer_bereich");
    const alt = m.ziele.find((z) => z.id === zielId);
    return (
      <>
        <div className="frage">
          <h2>Was bietet er stattdessen?</h2>
          <span>Angebote für „{alt?.label ?? "dein Ziel"}“. Jedes hat seinen Preis: je weicher, desto teurer.</span>
        </div>
        <div className="raster" style={{ gridTemplateColumns: `repeat(${Math.max(1, [platz1, latteA, ...platz3].filter(Boolean).length)},minmax(0,1fr))` }} data-testid="office-ersatz">
          {platz1 ? ersatzKarte(platz1, "gleicher Bereich") : null}
          {latteA
            ? ersatzKarte(
                latteA,
                "dasselbe Ziel, andere Latte",
                latte.length > 1 ? (
                  <div className="seg">
                    {latte.map((a) => (
                      <a key={a.wie} className={a.wie === latteA.wie ? "an" : ""} onClick={() => { setLatteWie(a.wie as "leichter" | "schwerer"); setAngebotId(undefined); }}>
                        {a.wie === "leichter" ? "Leichter" : "Schwerer"}: {a.markeText}
                      </a>
                    ))}
                  </div>
                ) : null,
              )
            : null}
          {platz3.slice(0, platz1 ? 1 : 2).map((a) => ersatzKarte(a, "anderer Bereich"))}
        </div>
      </>
    );
  })();

  const gegenSeite = (() => {
    const alt = m.ziele.find((z) => z.id === zielId);
    return (
      <>
        <div className="frage">
          <h2>Was bietest du ihm an?</h2>
          <span>{diff >= 0 ? "Dein Vertrauen reicht schon." : `Es fehlen ${de(-diff)} Punkte.`} Jede Karte sagt, worauf sie sich bezieht und was passiert, wenn du sie brichst.</span>
        </div>
        <div className="streif">
          <div className="alt">
            <small>Altes Ziel</small>
            <b>{alt?.label ?? "—"}</b>
          </div>
          <Ic n="r" />
          <div className="neu">
            <small>Neues Ziel</small>
            <b>{angebot?.ziel.label ?? "—"}</b>
          </div>
          <span className="fr" />
          <div className="zahlb"><span className="gk">Preis</span><strong className="t">{preis == null ? "–" : de(preis)}</strong></div>
          <div className="zahlb"><span className="gk">Dein Gewicht</span><strong className="t">{de(gewicht)}</strong></div>
          <div className="zahlb"><span className="gk">{diff >= 0 ? "Überschuss" : "Lücke"}</span><strong className={`t ${diff >= 0 ? "plus" : "minus"}`}>{de(Math.abs(diff))}</strong></div>
        </div>
        <div className="raster" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))", gridTemplateRows: "repeat(2,minmax(0,1fr))" }}>
          {infos.map((i) => (
            <button key={i.art} type="button" className={`gl${i.sperre ? " zu" : ""}${zusagen.includes(i.art) ? " an" : ""}${e?.vorschlag.includes(i.art) ? " vor" : ""}`} disabled={Boolean(i.sperre) || !darf} onClick={() => toggle(i.art)} data-testid={`office-zusage-${i.art}`}>
              <div className="kopfz">
                <h3>{i.titel}{i.neu ? <span className="marke neu" style={{ marginLeft: "calc(.4 * var(--vgu))" }}>neu</span> : null}</h3>
                <span className="pt t">{i.punkte}<small>Punkte</small></span>
              </div>
              <p className="bez">{i.bezug}</p>
              <p className="fol">{i.folge}</p>
              <div className="zust">{i.sperre ? i.sperre : (<><i>{zusagen.includes(i.art) ? "✓" : ""}</i>{zusagen.includes(i.art) ? "Angeboten" : "Antippen zum Anbieten"}</>)}</div>
            </button>
          ))}
        </div>
      </>
    );
  })();

  const antwortSeite = (() => {
    const vor = offen?.vorschlag ?? [];
    const fehlt = offen ? Math.max(0, offen.verlangt - offen.gewicht) : 0;
    const satz = offen
      ? `„Fast. Es fehlen ${de(fehlt)} Punkte. Gib mir dazu: ${vor.map((a) => ZUSAGE_TEXT_NEU[a].titel).join(" und ")}, dann haben wir einen Deal.“`
      : `„Das ist mir zu viel auf einmal. ${abgelehnt ?? "Darüber reden wir so nicht."}“`;
    return (
      <>
        <div className="zitat" data-testid="office-antwort">
          <span className="vsb"><img src={PORTRAET[charakter]} alt="" /></span>
          <div>
            <span className="gk">{cs.name} · {offen ? "Gegenvorschlag" : "Ablehnung"}</span>
            <p>{satz}</p>
          </div>
        </div>
        <div className="raster" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
          {offen ? (
            <div className="zk an weg" data-testid="office-gegenangebot">
              <div className="kopfz"><span className="nr">Sein Vorschlag</span><span className="fr" /><span className="st k">reicht</span></div>
              <h3>Nimm {vor.map((a) => `„${ZUSAGE_TEXT_NEU[a].titel}“`).join(" und ")} dazu</h3>
              <ul>
                {vor.map((a) => {
                  const i = gegenleistungInfo(gameState, teamId, charakter, a, null);
                  return <li key={a}><Ic n="check" /><span>{i.bezug} {i.folge}</span></li>;
                })}
              </ul>
              <div className="rech">Gewicht <b className="t">{de(offen.gewicht)} + {vor.reduce((s, a) => s + (gegenleistungInfo(gameState, teamId, charakter, a, null).punkte), 0)}</b> gegen Preis <b className="t">{de(offen.verlangt)}</b></div>
              <div className="fuss">
                <button type="button" className="btn haupt gross" disabled={!darf} onClick={() => void sende({ aktion: "gespraech_annehmen" })} data-testid="office-annehmen">Vorschlag annehmen <Ic n="r" /></button>
              </div>
            </div>
          ) : (
            <div className="zk">
              <h3>Abgelehnt</h3>
              <p className="wo">Das hat kein Gespräch gekostet und kein Vertrauen. Biete mehr an oder bitte um weniger.</p>
              <div className="fuss" style={{ gap: "calc(.6 * var(--vgu))" }}>
                <button type="button" className="btn haupt gross" onClick={() => setSchritt(bitte === "ziel" ? "gegen" : "angebot")}><Ic n="rueck" /> Zurück und nachlegen</button>
                {kleinerKnopf}
              </div>
            </div>
          )}
          <div className="zk weg">
            <h3>{offen ? "Selbst nachbessern oder zurückziehen" : "Andere Bitte"}</h3>
            <p className="wo">
              {offen
                ? "Nachbessern geht zurück zum Antrag und kostet noch kein Gespräch. Zurückziehen beendet das Gespräch: es ist dann verbraucht, nichts wird vereinbart."
                : "Du kannst auch um etwas anderes bitten."}
            </p>
            <div className="fuss" style={{ gap: "calc(.6 * var(--vgu))" }}>
              {offen ? (
                <>
                  {kleinerKnopf}
                  <button type="button" className="btn gross" onClick={() => { setBitte(offen.bitte); setBetrag(offen.betrag); setZielId(offen.zielId); setAngebotId(offen.angebotId); setZusagen(offen.zusagen); setSchritt(offen.bitte === "ziel" ? "gegen" : "angebot"); }}><Ic n="rueck" /> Nachbessern</button>
                  <button type="button" className="btn gross" disabled={!darf} onClick={() => void sende({ aktion: "gespraech_zurueckziehen" })}>Zurückziehen</button>
                </>
              ) : (
                <button type="button" className="btn gross" onClick={neuBeginnen}><Ic n="rueck" /> Neue Bitte</button>
              )}
            </div>
          </div>
        </div>
      </>
    );
  })();

  const ergebnisSeite = (
    <>
      <div className="frage">
        <span className="st">Vereinbart</span>
        <h2>{letzter ? bitteKopf(gameState, teamId, letzter.bitte, charakter).titel : "Vereinbart"}</h2>
        <span>{frei} von {limit} Gesprächen frei</span>
      </div>
      <div className="raster" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }} data-testid="office-ergebnis">
        <div className="zk an">
          <h3>Was du bekommst</h3>
          <p className="wo" style={{ fontSize: "calc(1.1 * var(--vgu))" }}>{letzter?.text ?? ""}</p>
          {letzter ? werte([["Gewicht", de(letzter.gewicht), "plus"], ["Preis", de(letzter.verlangt)], ["Überschuss", de(letzter.gewicht - letzter.verlangt), "plus"]]) : null}
        </div>
        <div className="zk">
          <h3>Was du dafür zugesagt hast</h3>
          <div className="punkte">
            {letzter && letzter.zusagen.length ? (
              letzter.zusagen.map((a) => {
                const i = gegenleistungInfo(gameState, teamId, charakter, a, null);
                return <div key={a}><Ic n="check" /><span><b>{i.titel}:</b> {i.folge}</span></div>;
              })
            ) : (
              <div><Ic n="check" /><span>Nichts: dein Vertrauen hat gereicht.</span></div>
            )}
            <div className="r"><Ic n="kreis" /><span><b>Kein Geld im Spiel:</b> brichst du eine Zusage, sinkt das Vertrauen. Eine Strafe gibt es nicht.</span></div>
          </div>
          <div className="kn" style={{ marginTop: "auto" }}>
            <button type="button" className="btn haupt gross" onClick={neuBeginnen} disabled={frei === 0}>{frei === 0 ? "Keine Gespräche mehr in dieser Saison" : "Neues Gespräch"}</button>
          </div>
        </div>
      </div>
    </>
  );

  const mitte =
    schritt === "bitte" ? bittenKarten : schritt === "angebot" ? angebotSeite : schritt === "ziel" ? zielWahl : schritt === "ersatz" ? ersatzSeite : schritt === "gegen" ? gegenSeite : schritt === "antwort" ? antwortSeite : ergebnisSeite;

  /* ------------------------------------------------------------ Rechts */
  const skala = Math.max(25, gewicht + 3, (preis ?? 0) + 3);
  const vertrauenGew = vertrauensGewicht(gameState, stand.vertrauen);
  const urteil = !e || schritt === "bitte" || schritt === "ergebnis" ? null : e.sperre ? ["w", "Geht nicht", e.sperre] : e.urteil === "zustimmung" ? ["", "Reicht", `${de(gewicht)} gegen ${de(preis ?? 0)}. Stellst du den Antrag so, stimmt er zu.`] : e.urteil === "gegenangebot" ? ["a", "Er fordert nach", `Es fehlen ${de(e.luecke)}. Er wird einen Gegenvorschlag machen.`] : ["a", "Zu wenig", `Es fehlen ${de(e.luecke)}. So lehnt er ab.`];
  const aenderung = (() => {
    if (schritt === "ergebnis") return [<div key="v"><Ic n="check" /><span><b>Vereinbart.</b> Die Folgen stehen links und in der Mitte; nichts davon ist mehr offen.</span></div>];
    if (schritt === "bitte") return [<div key="x" className="leer"><Ic n="kreis" /><span>Wähle eine Bitte. Erst eine Vereinbarung zählt, Ansehen ist frei.</span></div>];
    const zeilen: React.ReactNode[] = [];
    if (angebot) zeilen.push(<div key="ang"><Ic n="check" /><span>Ziel: <b>{m.ziele.find((z) => z.id === zielId)?.label}</b> wird <b>{angebot.ziel.label}</b></span></div>);
    if (sim) {
      const n = sim.nachher;
      if (Math.abs(n.wirksamerAnteil - stand.wirksamerAnteil) > 1e-9) zeilen.push(<div key="fr"><Ic n="check" /><span>Freigabe <b>{prozent(stand.wirksamerAnteil)} → {prozent(n.wirksamerAnteil)}</b></span></div>);
      if (Math.abs(n.investition.frei - stand.investition.frei) > 0.005) zeilen.push(<div key="tt"><Ic n="check" /><span>Transfer- und Investitionstopf frei <b>{C(stand.investition.frei, 1)} → {C(n.investition.frei, 1)}</b></span></div>);
      if (Math.abs(n.gehalt.frei - stand.gehalt.frei) > 0.005) zeilen.push(<div key="gt"><Ic n="check" /><span>Gehaltstopf frei <b>{C(stand.gehalt.frei, 1)} → {C(n.gehalt.frei, 1)}</b> je Saison</span></div>);
      for (const a of sim.gebunden) zeilen.push(<div key={`b${a}`}><Ic n="check" /><span><b>Gebunden:</b> {ZUSAGE_TEXT_NEU[a].titel}</span></div>);
      if (sim.zurueck.length) zeilen.push(<div key="zr"><Ic n="kreis" /><span><b>Nicht nötig, geht zurück:</b> {sim.zurueck.map((a) => ZUSAGE_TEXT_NEU[a].titel).join(", ")}</span></div>);
      zeilen.push(<div key="gs"><Ic n="kreis" /><span>Danach <b>{Math.max(0, frei - 1 - (sim.gebunden.includes("gespraech") ? 1 : 0))} von {limit}</b> Gesprächen frei.</span></div>);
    } else if (e && !e.sperre) {
      zeilen.push(<div key="n"><Ic n="kreis" /><span>{offen ? "Der Gegenvorschlag kostet noch kein Gespräch." : "Noch nichts vereinbart."}</span></div>);
    }
    return zeilen;
  })();

  return (
    <div className="vgs" data-testid="office-gespraech">
      <SeitenInfo seite="office.gespraech" />
      {/* ------------------------------------------------------------ Links */}
      <div className="sp">
        <section className="pan">
          <div className="pb">
            <div className="vs">
              <span className="vsb"><img src={PORTRAET[charakter]} alt={cs.name} /></span>
              <div>
                <span className="gk">Dein Vorstand</span>
                <h3>{cs.name}</h3>
                <p>{cs.satz}</p>
              </div>
            </div>
            <div className="dreier" style={{ marginTop: "calc(.5 * var(--vgu))" }}>
              <div><span className="gk">Vertrauen</span><strong className="t">{m.vertrauen == null ? "—" : de(m.vertrauen)} <small>von 10</small></strong></div>
              <div><span className="gk">Freigabe</span><strong className="t">{prozent(stand.wirksamerAnteil)}</strong></div>
              <div><span className="gk">Gespräche</span><strong className="t">{frei} <small>von {limit} frei</small></strong></div>
            </div>
          </div>
        </section>
        <section className="pan fl">
          <div className="pk"><h2>Was ihm wichtig ist</h2><span className="fr" /><small>Punkte beim {cs.name.replace("Der ", "")}</small></div>
          <div className="pb" style={{ paddingTop: "calc(.2 * var(--vgu))", paddingBottom: "calc(.2 * var(--vgu))" }}>
            <div className="wl" data-testid="office-wichtig">
              {infos.map((i) => {
                const aus = Boolean(i.sperre) && klickbar;
                const an = zusagen.includes(i.art);
                return (
                  <div key={i.art} className={`wz${aus || (!klickbar && i.sperre) ? " zu" : ""}${an ? " an" : ""}`} style={{ cursor: klickbar && !i.sperre ? "pointer" : undefined }} title={i.sperre ?? (klickbar ? "Antippen: anbieten oder zurücknehmen" : undefined)} onClick={() => toggle(i.art)} data-testid={`office-wichtig-${i.art}`}>
                    <div>
                      <b>{i.titel}{i.neu ? <i className="nm">NEU</i> : null}</b>
                      <span>{i.kurz}</span>
                    </div>
                    <strong className="t">{i.punkte}</strong>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        <section className="pan">
          <div className="pk"><h2>Sein Lieblingsspieler</h2><span className="fr" /><small>fest für Saison {m.saisonNummer}</small></div>
          <div className="pb">
            {l ? (
              <>
                <div className="lb">
                  <span className="bild" style={{ borderColor: kls }}>{l.portrait ? <img src={l.portrait} alt="" /> : null}</span>
                  <div>
                    <h3>{l.name}</h3>
                    <div className="zl">
                      {l.className ? <span className="kls" style={{ ["--kf" as string]: kls }}><img src={`/class-icons/${l.className}.png`} alt="" />{l.className}</span> : null}
                      {l.rasse ? <span className="rs"><img src={`/race-icons/${l.rasse}.png`} alt="" />{l.rasse}</span> : null}
                    </div>
                    <dl>
                      <dt>Vertrag</dt><dd><VertragsEnde saison={l.vertragBisSaison} /></dd>
                      <dt>Gehalt</dt><dd className="t">{l.gehaltSaison == null ? "—" : C(l.gehaltSaison, 2)} <small>je Saison · {l.gehaltSpieltag == null ? "—" : C(l.gehaltSpieltag, 2)} je Spieltag</small></dd>
                      <dt>Marktwert</dt><dd className="t">{l.marktwert == null ? "—" : C(l.marktwert, 2)}{l.quelle === "marktwert" ? <small> teuerster im Kader</small> : null}</dd>
                    </dl>
                  </div>
                </div>
                <p className="lbw"><b>Warum er:</b> {l.quelle === "marktwert" ? "vor dem ersten Spieltag zählt der wertvollste Spieler, danach der mit den meisten PP." : l.quelle === "vorsaison" ? "bester Spieler der Vorsaison nach PP." : "bester Spieler dieser Saison nach PP."} <b>Verlängern</b> bringt +0,3 Vertrauen, <b>verkaufen</b> kostet 1,0.</p>
              </>
            ) : (
              <p className="lbw">Der Vorstand hat noch keinen Lieblingsspieler.</p>
            )}
          </div>
        </section>
      </div>

      {/* ------------------------------------------------------------ Mitte */}
      <div className="sp">
        {leiste}
        {mitte}
        {meldung ? <div className={`meldung${meldung.gut ? " gut" : ""}`}>{meldung.text}</div> : null}
      </div>

      {/* ------------------------------------------------------------ Rechts */}
      <div className="sp">
        <section className="pan">
          <div className="pk"><h2>Seine Einschätzung</h2><span className="fr" /><small>fragen kostet nichts</small></div>
          <div className="pb">
            <div className="waage">
              <div className="wkopf">
                <div><span className="gk">Dein Gewicht</span><strong className="t">{de(gewicht)}</strong></div>
                <i>gegen</i>
                <div><span className="gk">Preis der Bitte</span><strong className="t">{preis == null || schritt === "bitte" ? "–" : de(preis)}</strong></div>
              </div>
              <div className="balken">
                <i style={{ width: `${Math.min(100, (vertrauenGew / skala) * 100)}%` }} />
                <i style={{ left: `${(vertrauenGew / skala) * 100}%`, width: `${Math.max(0, Math.min(100 - (vertrauenGew / skala) * 100, ((gewicht - vertrauenGew) / skala) * 100))}%` }} />
                {preis != null && schritt !== "bitte" ? <u className={diff >= 0 ? "ok" : ""} style={{ left: `${Math.min(100, (preis / skala) * 100)}%` }} /> : null}
              </div>
              <div className="wleg">{[0, 1, 2, 3, 4].map((k) => <span key={k}>{Math.round((skala / 4) * k)}</span>)}<span>{Math.round(skala)}</span></div>
              <div>
                <div className="rz"><span>Vertrauen {m.vertrauen == null ? "—" : de(m.vertrauen)} <small>{verhandlung ? "mal 1,25" : "mal zwei"}</small></span><strong className="t">{de(vertrauenGew)}</strong></div>
                {zusagen.filter((a) => !e?.zusagenVerfuegbar[a]).map((a) => (
                  <div className="rz" key={a}><span>{ZUSAGE_TEXT_NEU[a].titel} <small>Gegenleistung</small></span><strong className="t plus">+{infos.find((i) => i.art === a)?.punkte}</strong></div>
                ))}
                {preis != null && schritt !== "bitte" ? (
                  <>
                    <div className="rz"><span>{bitteKopf(gameState, teamId, bitte!, charakter).titel} <small>Preis</small></span><strong className="t">{de(preis)}</strong></div>
                    <div className="rz sum"><span>{diff >= 0 ? "Überschuss" : "Es fehlen"}</span><strong className={`t ${diff >= 0 ? "plus" : "minus"}`}>{de(Math.abs(diff))}</strong></div>
                  </>
                ) : null}
              </div>
              <div className="urt">
                {urteil ? (
                  <>
                    <span className={`st k ${urteil[0]}`}>{urteil[1]}</span>
                    <span>{urteil[2]}</span>
                  </>
                ) : (
                  <>
                    <span className="st k o">Offen</span>
                    <span>Dein Vertrauen {m.vertrauen == null ? "" : de(m.vertrauen)} wiegt allein <b>{de(vertrauenGew)}</b>. {verhandlung ? "Die meisten Bitten brauchen eine Gegenleistung, nur kleine gehen bei gutem Vertrauen allein." : "Kleine Bitten gehen damit ohne Gegenleistung, große brauchen mehr."}</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
        <section className="pan fl">
          <div className="pk"><h2>Was sich ändert</h2></div>
          <div className="pb">
            <div className="fol2">{aenderung}</div>
            <div className="kn">
              {schritt === "angebot" && e ? (
                <>
                  <button type="button" className="btn haupt gross" disabled={!darf || Boolean(e.sperre)} onClick={() => void sende({ aktion: "gespraech_antrag", antrag: antrag! })} data-testid="office-antrag-stellen">Antrag stellen <Ic n="r" /></button>
                  <small>{e.urteil === "zustimmung" ? `Er stimmt zu, Gespräch ${Math.min(limit, g.genutzt + 1)} von ${limit} wird verbraucht` : "Ein Gegenvorschlag verbraucht noch kein Gespräch"}</small>
                </>
              ) : null}
              {schritt === "gegen" && e ? (
                <>
                  <button type="button" className="btn haupt gross" disabled={!darf || Boolean(e.sperre) || !angebotId} onClick={() => void sende({ aktion: "gespraech_antrag", antrag: antrag! })} data-testid="office-antrag-stellen">Antrag stellen <Ic n="r" /></button>
                  <small>{e.urteil === "zustimmung" ? `Er stimmt zu, Gespräch ${Math.min(limit, g.genutzt + 1)} von ${limit} wird verbraucht` : "Ein Gegenvorschlag verbraucht noch kein Gespräch"}</small>
                </>
              ) : null}
              {schritt === "bitte" || schritt === "ziel" || schritt === "ersatz" ? <small>Bitte, Angebot, Antwort: erst eine Vereinbarung verbraucht ein Gespräch.</small> : null}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}


/** Ein Satz: was die Bitte bewirkt, aus der Simulation (gezeigt = gebucht). */
function wirkText(bitte: VorstandBitteArt, betrag: number | undefined, nachher: ReturnType<typeof berechneVorstandBudgetStand> | undefined, stand: ReturnType<typeof berechneVorstandBudgetStand>): string {
  switch (bitte) {
    case "sonder":
      return `+${de(betrag ?? 0)} C in den Gehaltstopf${nachher ? `: ${de(stand.gehalt.gesamt)} → ${de(nachher.gehalt.gesamt)} C` : ""}.`;
    case "anzapf":
      return `+${de(betrag ?? 0)} C in den Transfertopf, die Rücklage sinkt um denselben Betrag. Kostet Vertrauen.`;
    case "stufe":
      return `Freigabe ${prozent(stand.wirksamerAnteil)} → ${nachher ? prozent(nachher.wirksamerAnteil) : "eine Stufe höher"} für die ganze Saison.`;
    case "alles":
      return "Freigabe 100 %, Puffer nur 5 %, dafür ein Rangziel zwei Plätze besser.";
    case "liebling":
      return "Der Lieblingsspieler darf verkauft werden, ohne dass es Vertrauen kostet.";
    default:
      return "";
  }
}
