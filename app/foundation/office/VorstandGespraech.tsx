"use client";

/**
 * Vorstandsgespräch im Office (Mockup public/mockups/office-neu-22-12/office.html?kachel=gespraech, Chris 22.12.: freigegeben).
 * Links: wer gegenübersitzt, „Was du ihm anbieten kannst“ (antippbar), sein Lieblingsspieler. Mitte: die Bitten als Liste mit Preis
 * und Waage, danach Angebot bzw. Ziel, Ersatz, Gegenleistung, Antwort, Ergebnis. Rechts: seine Einschätzung und was sich ändert.
 * Gerechnet wird nur in `lib/finance/vorstand-gespraech.ts` (`beurteileGespraech`, `stelleGespraechAntrag`): gezeigt = gebucht.
 * Die alte Fassung (`OfficeGespraechTab`) bleibt für den Rückweg `OLY_VORSTAND_GESPRAECH=alt`.
 */

import { useMemo, useState, type ReactNode } from "react";

import SeitenWeiter from "@/app/foundation/shell/SeitenWeiter";
import { HoverKarte } from "@/components/foundation/broadcast";
import { SeitenInfo } from "@/components/foundation/info-fenster/SeitenInfo";
import { zielTauschAngebote, type ZielTauschAngebot } from "@/lib/board/ziel-tausch-angebote";
import type { GameState, VorstandBitteArt, VorstandZusageArt } from "@/lib/data/olyDataTypes";
import type { OfficeModell } from "@/lib/finance/office-modell";
import type { VorstandAktionFn } from "@/lib/finance/vorstand-aktion-typen";
import { mitVertrauensVorschau } from "@/lib/board/vertrauen-vorschau";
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
import { istBudgetZusageArt } from "@/lib/finance/vorstand-gespraech-budget-zusagen";
import { zielKlartext } from "@/lib/text/ziel-klartext";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { pronomen } from "@/lib/text/pronomen";
import { C, prozent } from "./office-format";
import "./office-vorstand.css";
import "./office-gespraech.css";
import VertragsEnde from "@/app/foundation/shared/VertragsEnde";

const BITTEN: VorstandBitteArt[] = ["stufe", "sonder", "ziel", "liebling", "anzapf", "alles"];
const PORTRAET = { antreiber: "/portraits/vorstand/antreiber-orc.png", kaufmann: "/portraits/vorstand/kaufmann-dwarf.png", kassenwart: "/portraits/vorstand/kassenwart-construct.png" } as const;
/** Ende der Waage (Punkte), wenn kein Wert darüber liegt. */
const SKALA = 25;
const KLASSENFARBE: Record<string, string> = { red: "var(--k-rot)", green: "var(--k-gruen)", blue: "var(--k-blau)", yellow: "var(--k-gelb)" };
const BEREICH_MARKE: Record<string, string> = { sport: "Sport", finanzen: "Finanzen", kader: "Kader", kabine: "Kabine" };

type Schritt = "bitte" | "angebot" | "ziel" | "ersatz" | "gegen" | "antwort" | "ergebnis";

const de = (v: number, n = 1) => v.toFixed(n).replace(".", ",").replace("-", "−");
/** Punktpreise ohne überflüssige Nachkommastelle (14 statt 14,0). */
const de0 = (v: number) => de(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1);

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
  const ersterTausch = m.ziele.find((z) => z.tauschbar)?.id;

  const bittenSperre = useMemo(
    () =>
      Object.fromEntries(
        BITTEN.map((b) => [
          b,
          stand.gedeckelt
            ? beurteileGespraech(gameState, teamId, { bitte: b, betrag: standardBetrag(m, b), zielId: ersterTausch, zusagen: [] }).sperre
            : "In Saison 1 ist alles freigegeben: es gibt nichts zu verhandeln.",
        ]),
      ) as Record<VorstandBitteArt, string | null>,
    [gameState, teamId, m, stand.gedeckelt, ersterTausch],
  );
  // Auf der ersten Stufe ist die erste mögliche Bitte vorgewählt: die rechte Spalte zeigt sofort ihre Einschätzung.
  const vorwahl = bitte ?? BITTEN.find((b) => !bittenSperre[b]) ?? null;
  const aktiv = schritt === "bitte" ? vorwahl : bitte;

  const antrag = useMemo<GespraechAntrag | null>(() => {
    if (!aktiv) return null;
    if (schritt === "bitte") return { bitte: aktiv, betrag: standardBetrag(m, aktiv), zielId: aktiv === "ziel" ? ersterTausch : undefined, zusagen: [] };
    return { bitte: aktiv, betrag, zielId, angebotId, zusagen };
  }, [aktiv, schritt, m, ersterTausch, betrag, zielId, angebotId, zusagen]);
  const e = useMemo(() => (antrag ? beurteileGespraech(gameState, teamId, antrag) : null), [gameState, teamId, antrag]);
  // Für die linke Liste auch ohne gewählte Bitte: Einschätzung einer neutralen Bitte.
  const eListe = useMemo(() => e ?? beurteileGespraech(gameState, teamId, { bitte: "stufe", zusagen: [] }), [e, gameState, teamId]);
  const infos = useMemo(
    () =>
      GEGENLEISTUNGEN_REIHE.map((a) => gegenleistungInfo(gameState, teamId, charakter, a, eListe))
        .map((i) => ({ ...i, bezug: zielKlartext(i.bezug), folge: zielKlartext(i.folge), kurz: zielKlartext(i.kurz) }))
        .sort((a, b) => b.punkte - a.punkte),
    [gameState, teamId, charakter, eListe],
  );
  // Titel wie links in der Liste (mit dem Fürwort der Lieblingsspielerin).
  const titelVon = (art: VorstandZusageArt) => infos.find((i) => i.art === art)?.titel ?? ZUSAGE_TEXT_NEU[art].titel;
  const angebote = useMemo(() => (zielId ? zielTauschAngebote(gameState, teamId, zielId, charakter) : []), [gameState, teamId, zielId, charakter]);
  const angebot = angebote.find((a) => a.id === angebotId) ?? null;

  const gewichtOhne = vertrauensGewicht(gameState, stand.vertrauen);

  /** Preis je Bitte für die Liste: fest, „x bis y“ (Sonderbudget) oder „ab x“ (Anzapfen, Ziel tauschen). */
  const preise = useMemo(() => {
    const verlangt = (a: GespraechAntrag) => beurteileGespraech(gameState, teamId, a).verlangt;
    const zielAb = Math.min(
      ...m.ziele
        .filter((z) => z.tauschbar)
        .flatMap((z) => zielTauschAngebote(gameState, teamId, z.id, charakter).map((a) => festerBittePreis(gameState, "ziel", charakter) + a.aufschlag[charakter])),
      festerBittePreis(gameState, "ziel", charakter) + 100,
    );
    const zielPreis = zielAb >= festerBittePreis(gameState, "ziel", charakter) + 100 ? festerBittePreis(gameState, "ziel", charakter) : zielAb;
    const sonderAb = verlangt({ bitte: "sonder", betrag: 0.5, zusagen: [] });
    const sonderBis = verlangt({ bitte: "sonder", betrag: Math.max(0.5, stand.gehalt.gesperrt), zusagen: [] });
    const anzapfAb = verlangt({ bitte: "anzapf", betrag: 0.5, zusagen: [] });
    const fest = (b: "stufe" | "alles" | "liebling") => festerBittePreis(gameState, b, charakter);
    return {
      stufe: { ab: fest("stufe"), text: de0(fest("stufe")) },
      sonder: { ab: sonderAb, text: sonderBis - sonderAb > 0.05 ? `${de0(sonderAb)} bis ${de0(sonderBis)}` : de0(sonderAb) },
      ziel: { ab: zielPreis, text: `ab ${de0(zielPreis)}` },
      liebling: { ab: fest("liebling"), text: de0(fest("liebling")) },
      anzapf: { ab: anzapfAb, text: `ab ${de0(anzapfAb)}` },
      alles: { ab: fest("alles"), text: de0(fest("alles")) },
    } as Record<VorstandBitteArt, { ab: number; text: string }>;
  }, [gameState, teamId, m, charakter, stand.gehalt.gesperrt]);

  /** „Das würde reichen“: die kleinsten Sätze von Gegenleistungen, mit denen er zustimmt (jeder gegen `beurteileGespraech` geprüft). */
  const kombis = useMemo(() => {
    if (!antrag || !e || e.sperre || e.urteil === "zustimmung") return [];
    const basis = antrag.zusagen;
    const frei = infos.filter((i) => !i.sperre && !basis.includes(i.art));
    const treffer: Array<{ arten: VorstandZusageArt[]; summe: number }> = [];
    const waehle = (start: number, arten: VorstandZusageArt[], summe: number, groesse: number) => {
      if (arten.length === groesse) {
        const fehltNoch = e.luecke - summe;
        const teilReicht = treffer.some((t) => t.arten.every((a) => arten.includes(a)));
        if (fehltNoch <= 1e-9 && !teilReicht) treffer.push({ arten: [...arten], summe });
        return;
      }
      for (let k = start; k < frei.length; k += 1) waehle(k + 1, [...arten, frei[k]!.art], summe + frei[k]!.punkte, groesse);
    };
    for (let n = 1; n <= 3 && treffer.length < 3; n += 1) waehle(0, [], 0, n);
    return treffer
      .sort((a, b) => a.arten.length - b.arten.length || a.summe - b.summe)
      .slice(0, 6)
      .filter((t) => beurteileGespraech(gameState, teamId, { ...antrag, zusagen: [...basis, ...t.arten] }).urteil === "zustimmung")
      .slice(0, 3);
  }, [antrag, e, infos, gameState, teamId]);

  // Folgen: so stünde es nach der Zustimmung (gezeigt = gebucht: dieselbe Funktion wie der Antrag).
  const sim = useMemo(() => {
    // Stimmt er ohne weiteres Angebot nicht zu, rechnen die Geldfolgen mit dem kleinsten Satz, mit dem er zustimmt
    // (möglichst einem ohne Geldwirkung). Diese Zusagen sind NICHT gewählt und stehen nicht als „Du bindest dich“ da.
    let zusatz: VorstandZusageArt[] = [];
    if (!offen && antrag && e && e.urteil !== "zustimmung") {
      const ohneGeld = (arten: VorstandZusageArt[]) => arten.length > 0 && !arten.some(istBudgetZusageArt);
      zusatz = ohneGeld(e.vorschlag) ? e.vorschlag : (kombis.find((k) => ohneGeld(k.arten))?.arten ?? (e.vorschlag.length ? e.vorschlag : (kombis[0]?.arten ?? [])));
    }
    const quelle = offen
      ? { bitte: offen.bitte, betrag: offen.betrag, zielId: offen.zielId, angebotId: offen.angebotId, zusagen: [...offen.zusagen, ...offen.vorschlag] }
      : antrag && e && !e.sperre
        ? { ...antrag, zusagen: [...antrag.zusagen, ...zusatz] }
        : null;
    if (!quelle) return null;
    const basisState = offen ? { ...gameState, seasonState: { ...gameState.seasonState, vorstandGespraeche: { ...(gameState.seasonState.vorstandGespraeche ?? {}), [teamId]: { ...g, offen: null } } } } : gameState;
    const r = stelleGespraechAntrag(basisState, teamId, quelle);
    if (r.ausgang !== "zustimmung") return null;
    const vorher = new Set(lesVorstandGespraech(basisState, teamId).zusagen.map((z) => z.art));
    return {
      nachher: berechneAnzeigeBudgetStand(mitVertrauensVorschau(gameState, r.gameState, teamId), teamId),
      gebunden: lesVorstandGespraech(r.gameState, teamId).zusagen.filter((z) => !vorher.has(z.art) && !zusatz.includes(z.art)).map((z) => z.art),
      zurueck: r.zurueckgegeben ?? [],
    };
  }, [gameState, teamId, offen, antrag, e, g, kombis]);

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
  /** Von der Liste weiter: Angebot, beim Zieltausch zuerst die Zielwahl. */
  const weiterMit = (b: VorstandBitteArt, mitZusagen: VorstandZusageArt[] = []) => {
    setBitte(b);
    setBetrag(standardBetrag(m, b));
    setZusagen(mitZusagen);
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

  const gewicht = e?.gewicht ?? gewichtOhne;
  // Auf der ersten Stufe zeigt die rechte Spalte den Preis der vorgewählten Bitte (beim Ziel tauschen den günstigsten).
  const preis = !e || !aktiv ? null : schritt === "bitte" && aktiv === "ziel" ? preise.ziel.ab : e.verlangt;
  const diff = preis == null ? 0 : gewicht - preis;
  const klickbar = schritt === "angebot" || schritt === "gegen";
  const letzter = g.protokoll[g.protokoll.length - 1] ?? null;
  const l = m.liebling;
  const kls = l?.className ? KLASSENFARBE[(m.praemien.spieler.find((sp) => sp.playerId === l.playerId)?.farbe ?? "") as string] ?? "var(--bc-leise)" : "var(--bc-leise)";
  const pr = l ? pronomen(l.geschlecht) : null;
  const sein = pr?.key === "f" ? "Seine Lieblingsspielerin" : "Sein Lieblingsspieler";

  const schritte: Array<[Schritt[], string]> =
    bitte === "ziel" && schritt !== "bitte"
      ? [[["bitte"], "Bitte"], [["ziel"], "Ziel"], [["ersatz"], "Ersatz"], [["gegen"], "Angebot"], [["antwort"], "Antwort"], [["ergebnis"], "Ergebnis"]]
      : [[["bitte"], "Bitte"], [["angebot"], "Angebot"], [["antwort"], "Antwort"], [["ergebnis"], "Ergebnis"]];
  const idx = schritte.findIndex(([st]) => st.includes(schritt));
  const kopf = (titel: string, klein: ReactNode, zurueck?: () => void) => (
    <header>
      <h2>{titel}</h2>
      <small>{klein}</small>
      {zurueck ? (
        <button type="button" className="ov-chip og-zurueck" onClick={zurueck}>
          Zurück
        </button>
      ) : null}
      <span className="og-schritte" aria-label="Ablauf">
        {schritte.map(([st, t], i) => (
          <span key={t} className={i < idx ? "is-ok" : i === idx ? "is-an" : ""} aria-current={st.includes(schritt) ? "step" : undefined}>
            <i>{i < idx ? "✓" : i + 1}</i>
            {t}
          </span>
        ))}
      </span>
    </header>
  );
  const werte = (a: Array<[string, string, string?]>) => (
    <div className="ov-drei">
      {a.map(([k, v, c]) => (
        <div className="ov-box" key={k}>
          <span>{k}</span>
          <b className={c ?? ""}>{v}</b>
        </div>
      ))}
    </div>
  );

  /* ------------------------------------------------------------ Stufe 1: die Bitten */
  const bittenListe = (
    <>
      {kopf("Worum bittest du?", "Ein Gespräch, eine Bitte")}
      <div className="og-bk">
        <span />
        <span>Bitte</span>
        <span>Preis</span>
        <span>Reicht dein Gewicht von {de(gewichtOhne)}?</span>
        <span />
      </div>
      <div className="og-bitten" data-testid="office-bitten">
        {BITTEN.map((b) => {
          const k = bitteKopf(gameState, teamId, b, charakter);
          const sperre = bittenSperre[b];
          const an = vorwahl === b;
          const p = preise[b];
          const fehlt = p.ab - gewichtOhne;
          const titel = b === "liebling" && pr ? (pr.key === "f" ? "Lieblingsspielerin freigeben" : "Lieblingsspieler freigeben") : k.titel;
          return (
            <button
              key={b}
              type="button"
              className={`og-bitte${an ? " is-an" : ""}${sperre ? " is-zu" : ""}`}
              disabled={Boolean(sperre)}
              aria-pressed={an}
              onClick={() => {
                setBitte(b);
                setZusagen([]);
              }}
              onDoubleClick={() => (darf ? weiterMit(b) : undefined)}
              data-testid={`office-bitte-${b}`}
            >
              <span className="og-strich" />
              <span className="og-bitte__t">
                <span className="og-marken">
                  <i className="ov-chip is-zu">{k.markeText}</i>
                  {an ? <i className="ov-chip is-gut">Gewählt</i> : null}
                </span>
                <strong>{titel}</strong>
                <span>{k.kurz}</span>
              </span>
              <span className="og-preis">
                <b className={sperre ? "is-zu" : ""}>{p.text}</b>
                <small>Punkte</small>
              </span>
              <span className="og-reicht">
                {sperre ? (
                  <>
                    <b className="is-zu">heute nicht möglich</b>
                    <small>{sperre}</small>
                  </>
                ) : (
                  <>
                    <span className="og-waage">
                      <i style={{ width: `${Math.min(100, (gewichtOhne / SKALA) * 100)}%` }} />
                      <u style={{ left: `${Math.min(100, (p.ab / SKALA) * 100)}%` }} />
                    </span>
                    <b className={fehlt <= 0 ? "is-gut" : "is-acht"}>{fehlt <= 0 ? "reicht" : `es fehlen ${de(fehlt)}`}</b>
                    <small>{fehlt <= 0 ? "dein Gewicht genügt" : "mit Gegenleistung möglich"}</small>
                  </>
                )}
              </span>
              <span className={`ov-chip og-knopf${sperre ? " is-zu" : an ? " is-gold" : ""}`}>{sperre ? "gesperrt" : an ? "gewählt" : "bitten"}</span>
            </button>
          );
        })}
      </div>
    </>
  );

  /* ------------------------------------------------------------ Gegenleistungen als Zeilen */
  const zusageZeilen = (
    <>
      <div className="og-bk og-bk--gg">
        <span />
        <span>Du bietest</span>
        <span>Punkte</span>
        <span>Reicht es dann?</span>
        <span />
      </div>
      <div className="og-bitten" data-testid="office-gegenleistungen">
        {infos.map((i) => {
          // Was mit dieser Zeile zusammen mit den schon angebotenen herauskäme.
          const summe = gewichtOhne + infos.filter((x) => x.art === i.art || zusagen.includes(x.art)).reduce((n, x) => n + x.punkte, 0);
          const skalaK = Math.max(SKALA, summe + 3, (preis ?? 0) + 3);
          const an = zusagen.includes(i.art);
          const vor = Boolean(e?.vorschlag.includes(i.art));
          return (
            <button
              key={i.art}
              type="button"
              className={`og-bitte og-gg${an ? " is-an" : ""}${vor ? " is-vor" : ""}${i.sperre ? " is-zu" : ""}`}
              disabled={Boolean(i.sperre) || !darf}
              aria-pressed={an}
              onClick={() => toggle(i.art)}
              data-testid={`office-zusage-${i.art}`}
            >
              <span className="og-strich" />
              <span className="og-bitte__t">
                <strong>
                  {i.titel}
                  {i.neu ? <i className="ov-chip is-zu">neu</i> : null}
                  {vor && !an ? <i className="ov-chip">sein Vorschlag</i> : null}
                </strong>
                <span>{i.sperre ?? (<><b>{i.bezug}</b> {i.folge}</>)}</span>
              </span>
              <span className="og-preis">
                <b className={i.sperre ? "is-zu" : ""}>+{i.punkte}</b>
              </span>
              <span className="og-reicht">
                {i.sperre || preis == null ? (
                  <b className="is-zu">geht nicht</b>
                ) : (
                  <>
                    <span className="og-waage">
                      <i style={{ width: `${Math.min(100, (summe / skalaK) * 100)}%` }} />
                      <u style={{ left: `${Math.min(100, (preis / skalaK) * 100)}%` }} />
                    </span>
                    <b className={summe >= preis ? "is-gut" : "is-acht"}>{summe >= preis ? `${de(summe)} Punkte: reicht` : `${de(summe)} Punkte: es fehlen ${de(preis - summe)}`}</b>
                  </>
                )}
              </span>
              <span className={`ov-chip og-knopf${i.sperre ? " is-zu" : an ? " is-gut" : ""}`}>{i.sperre ? "gesperrt" : an ? "✓ angeboten" : "Anbieten"}</span>
            </button>
          );
        })}
      </div>
    </>
  );

  /** Verhandlung „neu": der kleinere Betrag, den der Vorstand noch mitträgt (nur Sonderbudget und Anzapfen). */
  const kleinerKnopf =
    e?.kleiner != null && (bitte === "sonder" || bitte === "anzapf") ? (
      <button type="button" className="ov-chip" onClick={() => { setBetrag(e.kleiner ?? undefined); setSchritt("angebot"); }} data-testid="office-kleiner">
        Kleiner bitten: {C(e.kleiner, 1)}
      </button>
    ) : null;

  const soRechnetEr = (
    <p className="og-hinweis" tabIndex={0} data-bc-tip={`Vertrauen mal ${verhandlung ? "1,25" : "zwei"} plus deine Gegenleistungen gegen den Preis. Kein Würfel. Fehlen weniger als ${gegenangebotSpanneFuer(gameState)} Punkte, macht er einen Gegenvorschlag, sonst lehnt er ab.${verhandlung ? " Jeder Vorstands-Typ hat eigene Preise: was er gern hergibt, kostet wenig." : ""}`}>
      So rechnet er
    </p>
  );

  const angebotSeite =
    bitte && bitte !== "ziel" && e ? (
      <>
        {kopf(bitteKopf(gameState, teamId, bitte, charakter).titel, "Biete ihm etwas an", neuBeginnen)}
        <div className="og-wollen">
          <p>{e.sperre ?? wirkText(bitte, betrag, sim?.nachher, stand, pr?.key === "f")}</p>
          {bitte === "sonder" || bitte === "anzapf" ? (
            <div className="og-regler">
              <span>Betrag</span>
              <input
                type="range"
                min={0.5}
                max={Math.max(0.5, bitte === "sonder" ? Math.floor(stand.gehalt.gesperrt * 2) / 2 : Math.floor((stand.ruecklageAnzapfen.moeglich + stand.ruecklageAnzapfen.bereitsAngezapft) * 2) / 2)}
                step={0.5}
                value={betrag ?? 0.5}
                onChange={(ev) => setBetrag(Number(ev.target.value))}
                aria-label="Betrag"
              />
              <b>{C(betrag ?? 0.5, 1)}</b>
            </div>
          ) : null}
          <div className="og-wollen__fuss">
            {soRechnetEr}
            {kleinerKnopf && e.urteil !== "zustimmung" ? kleinerKnopf : null}
          </div>
        </div>
        {zusageZeilen}
      </>
    ) : null;

  const zielWahl = (
    <>
      {kopf("Welches Ziel willst du tauschen?", "Für jedes hat er Ersatz", neuBeginnen)}
      <div className="og-raster" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
        {m.ziele
          .filter((z) => z.tauschbar)
          .slice(0, 4)
          .map((z) => {
            const mt = BEREICH_MARKE[z.bereich] ?? z.bereich;
            const n = zielTauschAngebote(gameState, teamId, z.id, charakter).length;
            const lage = z.ohneWirkung ? "keine Wirkung" : z.anzeigeStatus === "completed" ? "erreicht" : z.anzeigeStatus === "failed" ? "verfehlt" : z.anzeigeStatus === "at_risk" ? "gefährdet" : "offen";
            return (
              <button key={z.id} type="button" className={`og-karte${zielId === z.id ? " is-an" : ""}`} disabled={!darf} onClick={() => { setZielId(z.id); setAngebotId(undefined); setSchritt("ersatz"); }} data-testid={`office-ziel-${z.id}`}>
                <span className="og-marken">
                  <i className="ov-chip is-zu">{mt}</i>
                  <i className={`ov-chip${z.anzeigeStatus === "failed" || z.anzeigeStatus === "at_risk" ? " is-warn" : " is-gut"}`}>{lage}</i>
                </span>
                <strong>{zielKlartext(z.label)}</strong>
                {werte([["Marke", z.soll], ["Stand", z.ist], ["Angebote", String(n)]])}
                <span className="og-lohn">
                  {z.ohneWirkung ? (
                    <span>keine Wirkung</span>
                  ) : (
                    <>
                      <span className="is-gut">Erreicht +{de(z.plus, 2)} Vertrauen</span>
                      <span className="is-schlecht">Verfehlt −{de(z.minus, 2)}</span>
                    </>
                  )}
                </span>
                <span className="ov-chip is-gold">Dieses tauschen</span>
              </button>
            );
          })}
      </div>
    </>
  );

  const ersatzKarte = (a: ZielTauschAngebot, kopfText: string, extra?: ReactNode) => {
    const mt = BEREICH_MARKE[a.bereich] ?? a.bereich;
    const aufschlag = a.aufschlag[charakter];
    const p = festerBittePreis(gameState, "ziel", charakter) + aufschlag;
    const fehlt = p - gewichtOhne;
    return (
      <div key={a.id} className={`og-karte${angebotId === a.id ? " is-an" : ""}`}>
        <span className="og-marken">
          <i className="ov-chip is-zu">{mt}</i>
          <i className="ov-chip">{kopfText}</i>
        </span>
        <strong>{zielKlartext(a.ziel.label)}</strong>
        <p>{zielKlartext(a.herkunft)}</p>
        {extra}
        {werte([["Marke", a.markeText], ["Stand", a.standText], ["Abstand", a.abstandText]])}
        <span className="og-lohn">
          <span className="is-gut">Erreicht +{de(a.lohnOk, 2)}</span>
          <span className="is-schlecht">Verfehlt −{de(a.lohnFail, 2)}</span>
          <span>{a.schwierigkeit === 1 ? "leicht" : a.schwierigkeit === 2 ? "mittel" : "schwer"}</span>
        </span>
        <p className="og-verf">
          <b>Verfolgen:</b> {zielKlartext(a.verfolgen)}
        </p>
        <span className="og-karte__preis">
          <span>
            Preis <b>{p}</b> ({aufschlag === 0 ? "Grundpreis" : `${festerBittePreis(gameState, "ziel", charakter)} ${aufschlag > 0 ? "+" : "−"} ${Math.abs(aufschlag)}`})
          </span>
          <b className={fehlt <= 0 ? "is-gut" : "is-acht"}>{fehlt <= 0 ? "dein Vertrauen reicht" : `es fehlen ${de(fehlt)}`}</b>
        </span>
        <button type="button" className={`ov-chip${angebotId === a.id ? " is-gold" : ""}`} disabled={!darf} onClick={() => { setAngebotId(a.id); setSchritt("gegen"); }} data-testid={`office-angebot-${a.id}`}>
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
        {kopf("Was bietet er stattdessen?", `Für „${alt ? zielKlartext(alt.label) : "dein Ziel"}“: je weicher, desto teurer`, () => setSchritt("ziel"))}
        <div className="og-raster" style={{ gridTemplateColumns: `repeat(${Math.max(1, [platz1, latteA, ...platz3.slice(0, platz1 ? 1 : 2)].filter(Boolean).length)},minmax(0,1fr))` }} data-testid="office-ersatz">
          {platz1 ? ersatzKarte(platz1, "gleicher Bereich") : null}
          {latteA
            ? ersatzKarte(
                latteA,
                "andere Latte",
                latte.length > 1 ? (
                  <span className="og-seg">
                    {latte.map((a) => (
                      <button key={a.wie} type="button" className={a.wie === latteA.wie ? "is-an" : ""} onClick={() => { setLatteWie(a.wie as "leichter" | "schwerer"); setAngebotId(undefined); }}>
                        {a.wie === "leichter" ? "Leichter" : "Schwerer"}: {a.markeText}
                      </button>
                    ))}
                  </span>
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
        {kopf("Was bietest du ihm an?", diff >= 0 ? "Dein Vertrauen reicht schon" : `Es fehlen ${de(-diff)} Punkte`, () => setSchritt("ersatz"))}
        <div className="og-tausch">
          <div>
            <span>Altes Ziel</span>
            <b>{alt ? zielKlartext(alt.label) : "—"}</b>
          </div>
          <i aria-hidden="true">→</i>
          <div>
            <span>Neues Ziel</span>
            <b>{angebot ? zielKlartext(angebot.ziel.label) : "—"}</b>
          </div>
        </div>
        {zusageZeilen}
      </>
    );
  })();

  const antwortSeite = (() => {
    const vor = offen?.vorschlag ?? [];
    const punkteVon = (arten: VorstandZusageArt[]) => arten.reduce((n, a) => n + gegenleistungInfo(gameState, teamId, charakter, a, null).punkte, 0);
    const skalaAntwort = offen ? Math.max(SKALA, offen.verlangt + 3, offen.gewicht + punkteVon(vor) + 3) : SKALA;
    // Andere Sätze von Gegenleistungen, die auch reichen (ohne den, den er selbst vorschlägt).
    const andere = kombis.filter((k) => !(k.arten.length === vor.length && k.arten.every((a) => vor.includes(a))));
    const nachbessern = (dazu: VorstandZusageArt[] = []) => {
      if (!offen) return;
      setBitte(offen.bitte);
      setBetrag(offen.betrag);
      setZielId(offen.zielId);
      setAngebotId(offen.angebotId);
      setZusagen([...new Set([...offen.zusagen, ...dazu])]);
      setSchritt(offen.bitte === "ziel" ? "gegen" : "angebot");
    };
    const fehlt = offen ? Math.max(0, offen.verlangt - offen.gewicht) : 0;
    const satz = offen
      ? `„Fast. Es fehlen ${de(fehlt)} Punkte. Gib mir dazu: ${vor.map((a) => titelVon(a)).join(" und ")}, dann haben wir einen Deal.“`
      : `„Das ist mir zu viel auf einmal. ${zielKlartext(abgelehnt ?? "Darüber reden wir so nicht.")}“`;
    return (
      <>
        {kopf("Seine Antwort", offen ? "Gegenvorschlag" : "Ablehnung")}
        <div className="og-zitat" data-testid="office-antwort">
          <img src={PORTRAET[charakter]} alt="" />
          <p>{satz}</p>
        </div>
        <div className="og-raster" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
          {offen ? (
            <div className="og-karte is-an" data-testid="office-gegenangebot">
              <span className="og-marken"><i className="ov-chip is-gut">Sein Vorschlag reicht</i></span>
              <strong>Nimm {vor.map((a) => `„${titelVon(a)}“`).join(" und ")} dazu</strong>
              {vor.map((a) => {
                const i = gegenleistungInfo(gameState, teamId, charakter, a, null);
                return <p key={a}>{zielKlartext(`${i.bezug} ${i.folge}`)}</p>;
              })}
              <p><b>Dafür bekommst du:</b> {wirkText(offen.bitte, offen.betrag, sim?.nachher, stand, pr?.key === "f")}</p>
              <div className="og-bilanz">
                {werte([["Dein Gewicht", de(offen.gewicht)], ["Mit Vorschlag", de(offen.gewicht + punkteVon(vor)), "is-plus"], ["Preis", de(offen.verlangt)]])}
                <span className="og-waage og-waage--gross">
                  <i style={{ width: `${Math.min(100, (offen.gewicht / skalaAntwort) * 100)}%` }} />
                  <i className="is-plus" style={{ left: `${(offen.gewicht / skalaAntwort) * 100}%`, width: `${Math.max(0, Math.min(100 - (offen.gewicht / skalaAntwort) * 100, (punkteVon(vor) / skalaAntwort) * 100))}%` }} />
                  <u style={{ left: `${Math.min(100, (offen.verlangt / skalaAntwort) * 100)}%` }} />
                </span>
              </div>
              <button type="button" className="ov-sprich" disabled={!darf} onClick={() => void sende({ aktion: "gespraech_annehmen" })} data-testid="office-annehmen">Vorschlag annehmen</button>
            </div>
          ) : (
            <div className="og-karte">
              <strong>Abgelehnt</strong>
              <p>Das hat kein Gespräch gekostet und kein Vertrauen. Biete mehr an oder bitte um weniger.</p>
              {e ? <div className="og-bilanz">{werte([["Dein Gewicht", de(e.gewicht)], ["Preis", de(e.verlangt)], ["Es fehlen", de(Math.max(0, e.verlangt - e.gewicht))]])}</div> : null}
              <button type="button" className="ov-sprich" onClick={() => setSchritt(bitte === "ziel" ? "gegen" : "angebot")}>Zurück und nachlegen</button>
              {kleinerKnopf}
            </div>
          )}
          <div className="og-karte">
            <strong>{offen ? "Oder du bietest etwas anderes" : "Andere Bitte"}</strong>
            {offen && andere.length ? (
              <div className="og-alternativen" data-testid="office-alternativen">
                {andere.map((k) => (
                  <button key={k.arten.join("+")} type="button" disabled={!darf} onClick={() => nachbessern(k.arten)}>
                    <span>{k.arten.map((a) => titelVon(a)).join(" und ")}</span>
                    <b>{[de(offen.gewicht), ...k.arten.map((a) => String(infos.find((i) => i.art === a)?.punkte))].join(" + ")} = {de(offen.gewicht + k.summe)}</b>
                  </button>
                ))}
              </div>
            ) : null}
            <p>
              {offen
                ? "Selbst nachbessern geht zurück zum Antrag und kostet noch kein Gespräch. Zurückziehen beendet das Gespräch: es ist dann verbraucht, nichts wird vereinbart."
                : "Du kannst auch um etwas anderes bitten."}
            </p>
            {offen ? (
              <span className="og-knoepfe">
                {kleinerKnopf}
                <button type="button" className="ov-chip" onClick={() => nachbessern()}>Nachbessern</button>
                <button type="button" className="ov-chip" disabled={!darf} onClick={() => void sende({ aktion: "gespraech_zurueckziehen" })}>Zurückziehen</button>
              </span>
            ) : (
              <button type="button" className="ov-chip" onClick={neuBeginnen}>Neue Bitte</button>
            )}
          </div>
        </div>
      </>
    );
  })();

  const ergebnisSeite = (
    <>
      {kopf(letzter ? bitteKopf(gameState, teamId, letzter.bitte, charakter).titel : "Vereinbart", `${frei} von ${limit} Gesprächen frei`)}
      <div className="og-raster" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }} data-testid="office-ergebnis">
        <div className="og-karte is-an">
          <span className="og-marken"><i className="ov-chip is-gut">Vereinbart</i></span>
          <strong>Was du bekommst</strong>
          <p>{zielKlartext(letzter?.text ?? "")}</p>
          {letzter ? werte([["Gewicht", de(letzter.gewicht), "is-plus"], ["Preis", de(letzter.verlangt)], ["Überschuss", de(letzter.gewicht - letzter.verlangt), "is-plus"]]) : null}
        </div>
        <div className="og-karte">
          <strong>Was du dafür zugesagt hast</strong>
          {letzter && letzter.zusagen.length ? (
            letzter.zusagen.map((a) => {
              const i = gegenleistungInfo(gameState, teamId, charakter, a, null);
              return <p key={a}><b>{i.titel}:</b> {zielKlartext(i.folge)}</p>;
            })
          ) : (
            <p>Nichts: dein Vertrauen hat gereicht.</p>
          )}
          <p><b>Kein Geld im Spiel:</b> brichst du eine Zusage, sinkt das Vertrauen. Eine Strafe gibt es nicht.</p>
        </div>
      </div>
    </>
  );

  const mitte =
    schritt === "bitte" ? bittenListe : schritt === "angebot" ? angebotSeite : schritt === "ziel" ? zielWahl : schritt === "ersatz" ? ersatzSeite : schritt === "gegen" ? gegenSeite : schritt === "antwort" ? antwortSeite : ergebnisSeite;

  /* ------------------------------------------------------------ Rechts */
  const skala = Math.max(SKALA, gewicht + 3, (preis ?? 0) + 3);
  const zeigePreis = preis != null && schritt !== "ergebnis";
  const warum = !e || !aktiv || schritt === "ergebnis" ? null : e.sperre && !(schritt === "bitte" && aktiv === "ziel")
    ? { kl: "is-acht", fett: "Geht gerade nicht.", text: e.sperre }
    : diff >= 0
      ? { kl: "is-gut", fett: "Reicht.", text: "So stellst du den Antrag, und er stimmt zu." }
      : schritt === "antwort" && offen
        ? { kl: "is-gut", fett: "Fast.", text: "Mit seinem Vorschlag reicht es." }
        : {
          kl: "is-acht",
          fett: `Es fehlen ${de(-diff)} Punkte.`,
          text: schritt === "bitte"
            ? "Dein Vertrauen allein reicht dafür nicht. Biete im nächsten Schritt etwas an."
            : e.urteil === "gegenangebot"
              ? "Stellst du den Antrag so, macht er einen Gegenvorschlag."
              : "Stellst du den Antrag so, lehnt er ab.",
        };
  const aenderungen: Array<[string, ReactNode, string?]> = [];
  if (schritt !== "ergebnis") {
    if (angebot) aenderungen.push(["Ziel", zielKlartext(`${m.ziele.find((z) => z.id === zielId)?.label} → ${angebot.ziel.label}`)]);
    if (aktiv === "liebling") aenderungen.push(["Verkauf", `${l?.name ?? "Lieblingsspieler"} ohne Vertrauensverlust`, "is-gut"]);
    if (sim) {
      const n = sim.nachher;
      if (Math.abs(n.wirksamerAnteil - stand.wirksamerAnteil) > 1e-9) aenderungen.push(["Freigabe", `${prozent(stand.wirksamerAnteil)} → ${prozent(n.wirksamerAnteil)}`]);
      if (Math.abs(n.investition.frei - stand.investition.frei) > 0.005) aenderungen.push(["Frei für Ablösen und Gebäude", `${C(stand.investition.frei, 1)} → ${C(n.investition.frei, 1)}`, n.investition.frei > stand.investition.frei ? "is-gut" : "is-acht"]);
      if (Math.abs(n.gehalt.frei - stand.gehalt.frei) > 0.005) aenderungen.push(["Frei im Gehaltstopf", `${C(stand.gehalt.frei, 1)} → ${C(n.gehalt.frei, 1)}`, n.gehalt.frei > stand.gehalt.frei ? "is-gut" : "is-acht"]);
      if (sim.gebunden.length) aenderungen.push(["Du bindest dich", sim.gebunden.map((a) => titelVon(a)).join(", ")]);
      if (sim.zurueck.length) aenderungen.push(["Geht zurück", sim.zurueck.map((a) => titelVon(a)).join(", ")]);
      aenderungen.push(["Gilt", `für die ganze Saison ${m.saisonNummer}`]);
      aenderungen.push(["Gespräche in dieser Saison", `${frei} → ${Math.max(0, frei - 1 - (sim.gebunden.includes("gespraech") ? 1 : 0))} frei`]);
    }
  }

  const stellen = () => (antrag ? void sende({ aktion: "gespraech_antrag", antrag }) : undefined);
  const unterStellen = e ? (e.urteil === "zustimmung" ? `Er stimmt zu: Gespräch ${Math.min(limit, g.genutzt + 1)} von ${limit} wird verbraucht` : "Ein Gegenvorschlag verbraucht noch kein Gespräch") : "";
  const knopf: { text: string; aus: boolean; klick: () => void; testid?: string; unter: string } | null =
    schritt === "bitte"
      ? { text: aktiv === "ziel" ? "Weiter zur Zielwahl" : "Weiter zum Angebot", aus: !darf || !aktiv || Boolean(bittenSperre[aktiv]) || frei === 0, klick: () => (aktiv ? weiterMit(aktiv) : undefined), testid: "office-weiter", unter: frei === 0 ? "Keine Gespräche mehr in dieser Saison" : "Erst eine Vereinbarung verbraucht ein Gespräch." }
      : schritt === "angebot" && e
        ? { text: "Antrag stellen", aus: !darf || Boolean(e.sperre), klick: stellen, testid: "office-antrag-stellen", unter: unterStellen }
        : schritt === "gegen" && e
          ? { text: "Antrag stellen", aus: !darf || Boolean(e.sperre) || !angebotId, klick: stellen, testid: "office-antrag-stellen", unter: unterStellen }
          : schritt === "ergebnis"
            ? { text: "Neues Gespräch", aus: frei === 0, klick: neuBeginnen, unter: frei === 0 ? "Keine Gespräche mehr in dieser Saison" : "" }
            : null;

  return (
    <div className="ov og" data-testid="office-gespraech">
      <SeitenInfo seite="office.gespraech" />
      {/* ------------------------------------------------------------ Links */}
      <section className="ov-tafel">
        <header>
          <h2>{cs.name}</h2>
          <small>dein Vorstand</small>
        </header>
        <p className="og-satz">{cs.satz}</p>
        <div className="ov-drei">
          <div className="ov-box" tabIndex={0} data-bc-tip="Das Vertrauen des Vorstands, 0 bis 10. Es kommt aus den erfüllten und verfehlten Zielen; in Saison 1 aus der Team-Identität.">
            <span>Vertrauen</span>
            <b>{m.vertrauen == null ? "—" : de(m.vertrauen)}</b>
            <em>von 10</em>
          </div>
          <HoverKarte<HTMLDivElement>
            inhalt={
              <>
                <div className="bc-hk__kopf">Dein Gewicht im Gespräch</div>
                <div className="og-hk-zeile"><span>Vertrauen</span><b>{de(m.vertrauen ?? 5)}</b></div>
                <div className="og-hk-zeile"><span>mal</span><b>{verhandlung ? "1,25" : "2"}</b></div>
                <div className="og-hk-zeile"><span>Gewicht</span><b>{de(gewichtOhne)} Punkte</b></div>
                <div className="og-hk-satz">Eine Bitte geht durch, wenn dein Gewicht plus deine Gegenleistungen den Preis erreichen.</div>
              </>
            }
          >
            {(p) => (
              <div className="ov-box is-an" tabIndex={0} {...p} data-testid="office-gewicht">
                <span>Dein Gewicht</span>
                <b>{de(gewichtOhne)}</b>
                <em>Punkte</em>
              </div>
            )}
          </HoverKarte>
          <div className="ov-box" tabIndex={0} data-bc-tip="Zwei Gespräche je Saison. Zustimmung und angenommener Gegenvorschlag verbrauchen eines, Ablehnung nicht.">
            <span>Gespräche</span>
            <b>
              {frei}
              <small>von {limit}</small>
            </b>
            <em>noch frei</em>
          </div>
        </div>
        {klickbar ? (
          <>
            <div className="ov-zw">
              Seine laufenden Ziele <small>Vertrauen bei Erfolg und Verfehlen</small>
            </div>
            <div className="og-angebote" data-testid="office-laufende-ziele">
              {m.ziele.map((z) => {
                const lage = z.ohneWirkung ? "keine Wirkung" : z.anzeigeStatus === "completed" ? "erreicht" : z.anzeigeStatus === "failed" ? "verfehlt" : z.anzeigeStatus === "at_risk" ? "gefährdet" : "auf Kurs";
                const warn = z.anzeigeStatus === "failed" || z.anzeigeStatus === "at_risk";
                return (
                  <div key={z.id} className="og-stand" tabIndex={0} data-bc-tip={z.kursGrund}>
                    <span>
                      <strong>{zielKlartext(z.label)}</strong>
                      <span>
                        <i className={`ov-chip${warn ? " is-warn" : " is-gut"}`}>{lage}</i> heute {z.ist}
                        {/* Das Lieblingsspieler-Ziel führt als Marke nur eine interne Kennung. */}
                        {z.soll.startsWith("player-") ? "" : ` · Marke ${z.soll}`}
                      </span>
                    </span>
                    <span className="og-stand__v">
                      {z.ohneWirkung ? null : <b className="is-gut">+{de(z.plus)}</b>}
                      {z.minus > 0 ? <b className="is-schlecht">−{de(z.minus)}</b> : null}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
          <div className="ov-zw">
            Was du ihm anbieten kannst <small>Punkte beim {cs.name.replace("Der ", "")}</small>
          </div>
          <div className="og-angebote" data-testid="office-wichtig">
            {infos.map((i) => {
              const an = zusagen.includes(i.art);
              return (
                <button
                  key={i.art}
                  type="button"
                  className={`og-ang${i.sperre ? " is-zu" : ""}${an ? " is-an" : ""}`}
                  disabled={!klickbar || Boolean(i.sperre) || !darf}
                  aria-pressed={an}
                  data-bc-tip={i.sperre ?? `${i.bezug} ${i.folge}`}
                  onClick={() => toggle(i.art)}
                  data-testid={`office-wichtig-${i.art}`}
                >
                  <span>
                    <strong>{i.titel}</strong>
                    <span>{i.kurz}</span>
                  </span>
                  <b>+{i.punkte}</b>
                </button>
              );
            })}
          </div>
          </>
        )}
        <div className="ov-zw">
          {sein} <small>fest für Saison {m.saisonNummer}</small>
        </div>
        {l ? (
          <div
            className="og-lieb"
            tabIndex={0}
            data-bc-tip={l.quelle === "marktwert" ? "Vor dem ersten Spieltag zählt der wertvollste Spieler, danach der mit den meisten PP." : l.quelle === "vorsaison" ? "Bester Spieler der Vorsaison nach PP." : "Bester Spieler dieser Saison nach PP."}
          >
            <span className="og-lieb__bild" style={{ borderColor: kls }}>{l.portrait ? <img src={l.portrait} alt="" /> : null}</span>
            <div>
              <h3 style={{ color: kls }}>{l.name}</h3>
              <p>
                {[l.className, l.rasse].filter(Boolean).join(" · ")}
                {l.vertragBisSaison != null ? (<> · Vertrag <VertragsEnde saison={l.vertragBisSaison} /></>) : null}
              </p>
              <p>
                Gehalt <b>{l.gehaltSaison == null ? "—" : C(l.gehaltSaison, 1)}</b> je Saison · Marktwert <b>{l.marktwert == null ? "—" : C(l.marktwert, 1)}</b>
              </p>
              <p>
                Verlängern bringt <b className="is-gut">+0,3</b> Vertrauen, verkaufen{m.liebling?.vertrag?.auslaufenKostet ? " oder auslaufen lassen" : ""} kostet <b className="is-schlecht">1,0</b>.
              </p>
            </div>
          </div>
        ) : (
          <p className="og-satz">Der Vorstand hat noch keinen Lieblingsspieler.</p>
        )}
      </section>

      {/* ------------------------------------------------------------ Mitte */}
      <section className="ov-tafel og-mitte">
        {mitte}
        {meldung ? <div className={`og-meldung${meldung.gut ? " is-gut" : ""}`}>{zielKlartext(meldung.text)}</div> : null}
      </section>

      {/* ------------------------------------------------------------ Rechts */}
      <section className="ov-tafel">
        <header>
          <h2>Seine Einschätzung</h2>
          <small>Fragen kostet nichts</small>
        </header>
        <div className="og-gegen">
          <div>
            <span>Dein Gewicht</span>
            <b>{de(gewicht)}</b>
          </div>
          <em>gegen</em>
          <div>
            <span>Preis der Bitte</span>
            <b className="is-gold">{zeigePreis ? de(preis!) : "–"}</b>
          </div>
        </div>
        <span className="og-waage og-waage--gross">
          <i style={{ width: `${Math.min(100, (gewichtOhne / skala) * 100)}%` }} />
          <i className="is-plus" style={{ left: `${(gewichtOhne / skala) * 100}%`, width: `${Math.max(0, Math.min(100 - (gewichtOhne / skala) * 100, ((gewicht - gewichtOhne) / skala) * 100))}%` }} />
          {zeigePreis ? <u style={{ left: `${Math.min(100, (preis! / skala) * 100)}%` }} /> : null}
        </span>
        <div className="ov-skala">
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <span key={k}>{Math.round((skala / 5) * k)}</span>
          ))}
        </div>
        {warum ? (
          <p className={`ov-warum og-warum ${warum.kl}`}>
            <strong>{warum.fett}</strong> {warum.text}
          </p>
        ) : null}
        {schritt !== "bitte" && schritt !== "ergebnis" && zusagen.length ? (
          <>
            <div className="ov-zw">Deine Rechnung</div>
            <ul className="og-zeilen">
              <li><span>Vertrauen {m.vertrauen == null ? "—" : de(m.vertrauen)} {verhandlung ? "mal 1,25" : "mal zwei"}</span><b>{de(gewichtOhne)}</b></li>
              {zusagen.filter((a) => !e?.zusagenVerfuegbar[a]).map((a) => (
                <li key={a}><span>{titelVon(a)}</span><b className="is-gut">+{infos.find((i) => i.art === a)?.punkte}</b></li>
              ))}
            </ul>
          </>
        ) : null}
        {kombis.length && schritt !== "antwort" ? (
          <>
            <div className="ov-zw">Das würde reichen</div>
            <ul className="og-zeilen" data-testid="office-kombis">
              {kombis.map((k) => (
                <li key={k.arten.join("+")}>
                  <button type="button" disabled={!darf} onClick={() => (schritt === "bitte" && aktiv && aktiv !== "ziel" ? weiterMit(aktiv, k.arten) : setZusagen((z) => [...new Set([...z, ...k.arten])]))}>
                    <span>{k.arten.map((a) => titelVon(a)).join(" und ")}</span>
                    <b className="is-gut">{[de(gewicht), ...k.arten.map((a) => String(infos.find((i) => i.art === a)?.punkte))].join(" + ")} = {de(gewicht + k.summe)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {aenderungen.length ? (
          <>
            <div className="ov-zw">Was sich ändert, wenn er zustimmt</div>
            <ul className="og-zeilen" data-testid="office-aenderung">
              {aenderungen.map(([a, b, f]) => (
                <li key={a}><span>{a}</span><b className={f ?? ""}>{b}</b></li>
              ))}
            </ul>
          </>
        ) : null}
        {knopf ? (
          <>
            {knopf.testid === "office-weiter" ? (
              <SeitenWeiter label={knopf.text} gesperrt={knopf.aus} title={knopf.unter} onClick={knopf.klick} ziel="office-weiter" />
            ) : (
              <button type="button" className="ov-sprich" disabled={knopf.aus} onClick={knopf.klick} data-testid={knopf.testid}>{knopf.text}</button>
            )}
            <p className="ov-unter">{knopf.unter}</p>
          </>
        ) : (
          <p className="ov-unter og-unten">Bitte, Angebot, Antwort: erst eine Vereinbarung verbraucht ein Gespräch.</p>
        )}
      </section>
    </div>
  );
}

/** Ein Satz: was die Bitte bewirkt, aus der Simulation (gezeigt = gebucht). */
function wirkText(bitte: VorstandBitteArt, betrag: number | undefined, nachher: ReturnType<typeof berechneVorstandBudgetStand> | undefined, stand: ReturnType<typeof berechneVorstandBudgetStand>, weiblich = false): string {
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
      return `${weiblich ? "Die Lieblingsspielerin" : "Der Lieblingsspieler"} darf verkauft werden, ohne dass es Vertrauen kostet.`;
    default:
      return "";
  }
}
