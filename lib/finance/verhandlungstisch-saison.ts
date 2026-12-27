/**
 * VERHANDLUNGSTISCH IN DER SAISON (24.12., Regeltext `docs/regeln/verhandlungstisch.md`): das Office-Gespräch am selben Tisch wie vor dem Draft.
 *
 * KEINE neuen Punkte, KEINE neuen Zahlen: rechts liegen die Bitten von heute, links die Gegenleistungen von heute, jede mit ihrem Preis bzw.
 * Wert aus `vorstand-gespraech.ts`. Neu ist nur, dass mehrere nebeneinander liegen dürfen. Eine Unterschrift kostet EIN Gespräch.
 * GEZEIGT = GEBUCHT: Seite und Server rufen dieselben Funktionen; der Bildschirm schickt nur Punkt und Stufe (`tisch_saison_unterschreiben`).
 */
import { ALLES_KARTE_ZIEL_SOURCE, frischeVerschobenesZielAuf, findeZielErsatz, istZielTauschbar } from "@/lib/board/team-season-objectives-service";
import { lieblingFuerSaison } from "@/lib/board/vorstand-ziele-erweitert";
import { zielTauschAngebote } from "@/lib/board/ziel-tausch-angebote";
import { zielLohn } from "@/lib/board/ziel-latte";
import { zusatzZielLohn } from "@/lib/board/vorstand-ziele-erweitert";
import { zielVertrauen } from "@/lib/board/ziel-vertrauen";
import type { GameState, VorstandBitteArt, VorstandGespraechZustand, VorstandZusageArt } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { vorstandZielRang } from "@/lib/finance/vorstand-budget-gespraech";
import {
  bindeZusagen,
  bitteSperre,
  gegenangebotSpanneFuer,
  gespraecheLimit,
  gespraechCharakter,
  preisDerBitte,
  vertrauensGewicht,
  wendeBitte,
  ZUSAGE_TEXT_NEU,
  ZUSAGE_WERT,
  zusageSperre,
  zusagenFuer,
  zusatzZielFuer,
  type GespraechAntrag,
  type GespraechCharakter,
  type GespraechUrteil,
} from "@/lib/finance/vorstand-gespraech";
import { gegenleistungInfo, GEGENLEISTUNGEN_REIHE } from "@/lib/finance/vorstand-gespraech-bezug";
import { lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import type { TischPunkt, TischStufe } from "@/lib/finance/verhandlungstisch-punkte";
import { ersetzendeKarte, vereinbarteZielVerschiebung } from "@/lib/finance/vereinbartes-ziel";
import { vorstandGespraechNeuFuer } from "@/lib/resolve/vorstand-gespraech-regel";
import { verhandlungstischAktivFuer } from "@/lib/resolve/verhandlungstisch";
import { zielKlartext } from "@/lib/text/ziel-klartext";

/** Punkt-Kennung: die Gegenleistungsart, die Bitte, oder `ziel:<Ziel>` je tauschbarem Ziel. */
export type SaisonWahl = Record<string, number | undefined>;
export type SaisonPunkt = TischPunkt<string>;

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const C = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1).replace(".", ",")} C`;
const de = (v: number) => v.toFixed(2).replace(".", ",").replace("-", "−");
const prozent = (v: number) => `${Math.round(v * 100)} %`;

const ZIEL_PRAEFIX = "ziel:";
const RECHTS_REIHE: VorstandBitteArt[] = ["stufe", "sonder", "anzapf", "alles"];
const BITTEN_ORDNUNG: VorstandBitteArt[] = ["stufe", "anzapf", "sonder", "alles", "ziel", "liebling"];

const GIB_GRUPPE: Record<VorstandZusageArt, SaisonPunkt["gruppe"]> = {
  zielhoch: "Erfolg",
  zusatz: "Erfolg",
  binden: "Kader",
  deckel: "Geld",
  stufeTiefer: "Geld",
  ruecklageVoll: "Geld",
  vertrauen: "Vertrauen",
  gespraech: "Freiheit",
};
const GIB_KURZ: Record<VorstandZusageArt, string> = {
  zielhoch: "ein höheres Saisonziel",
  zusatz: "ein Zusatzziel",
  binden: "die Verlängerung seines Lieblings",
  deckel: "ein eingefrorenes Gehaltsbudget",
  stufeTiefer: "eine Stufe weniger Freigabe",
  ruecklageVoll: "die volle Rücklage",
  vertrauen: "etwas Vertrauen",
  gespraech: "Ihr zweites Gespräch",
};

/** Gilt für das Gespräch in der Saison der Tisch? */
export const saisonTischGilt = (gameState: GameState): boolean => verhandlungstischAktivFuer(gameState);

export type SaisonLage = {
  angebot: { charakter: GespraechCharakter; gib: SaisonPunkt[]; nimm: SaisonPunkt[] };
  vertrauen: number | null;
  basis: number;
  spanne: number;
  stand: VorstandBudgetStand;
  zielRang: number | null;
  /** Grund, warum gerade gar nichts unterschrieben werden kann. */
  sperre: string | null;
  /** Vertragen sich Punkt `a` in Stufe `ai` und Punkt `b` in Stufe `bi` nicht? */
  konflikt: (a: string, ai: number, b: string, bi: number) => boolean;
};

function bitteVon(id: string): { bitte: VorstandBitteArt | null; zielId?: string } {
  if (id.startsWith(ZIEL_PRAEFIX)) return { bitte: "ziel", zielId: id.slice(ZIEL_PRAEFIX.length) };
  return (BITTEN_ORDNUNG as string[]).includes(id) ? { bitte: id as VorstandBitteArt } : { bitte: null };
}

/** Der Antrag, der zu einem Punkt rechts in dieser Stufe gehört. */
function antragVon(p: SaisonPunkt, i: number): GespraechAntrag {
  const { bitte, zielId } = bitteVon(p.id);
  const s = p.stufen[i];
  return { bitte: bitte!, zusagen: [], ...(zielId ? { zielId } : {}), ...(bitte === "ziel" && s?.id ? { angebotId: s.id } : {}), ...(bitte === "sonder" || bitte === "anzapf" ? { betrag: s?.wert } : {}) };
}

/** Beträge in halben C von 0,5 bis `max` (dieselben Schritte wie der Regler des Gesprächs). */
function halbeSchritte(max: number): number[] {
  return Array.from({ length: Math.max(0, Math.floor(max * 2 + 1e-6)) }, (_, i) => (i + 1) / 2);
}

export function saisonTischLage(gameState: GameState, teamId: string): SaisonLage {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const { charakter } = gespraechCharakter(gameState, teamId);
  const g = lesVorstandGespraech(gameState, teamId);
  const limit = gespraecheLimit(gameState, teamId);
  const sperre = !stand.gedeckelt
    ? "Vor dem Vorstands-Budget ist alles freigegeben: es gibt nichts zu verhandeln."
    : !g.offen && g.genutzt >= limit
      ? "Alle Gespräche dieser Saison sind verbraucht oder abgegeben."
      : null;
  const zielRang = vorstandZielRang(gameState, teamId);
  const sperreVon = (antrag: GespraechAntrag) => bitteSperre(gameState, teamId, stand, antrag);
  const punkt = (p: Omit<SaisonPunkt, "abnutzung" | "schliesstAus">): SaisonPunkt => ({ abnutzung: false, schliesstAus: [], ...p });

  /* ---------------------------------------------------------------- rechts: seine Zugeständnisse (die Bitten) */
  const nimm: SaisonPunkt[] = [];
  const preis = (antrag: GespraechAntrag) => preisDerBitte(gameState, antrag, stand, charakter);
  const nachher = (antrag: GespraechAntrag) => {
    const w = wendeBitte(gameState, teamId, antrag);
    return w.ok ? berechneVorstandBudgetStand(w.gameState, teamId) : null;
  };

  for (const bitte of RECHTS_REIHE) {
    if (bitte === "stufe") {
      const zu = sperreVon({ bitte, zusagen: [] });
      const n = zu ? null : nachher({ bitte, zusagen: [] });
      nimm.push(punkt({
        id: bitte,
        seite: "nimm",
        gruppe: "Geld",
        titel: "Freigabe anheben",
        hinweis: "eine Stufe, ganze Saison",
        zu,
        stufen: [{ text: "", gewicht: preis({ bitte, zusagen: [] }), folge: n ? `Freigabe ${prozent(stand.wirksamerAnteil)} → ${prozent(n.wirksamerAnteil)}` : "eine Stufe höher", kurz: "eine Stufe mehr Freigabe" }],
      }));
    } else if (bitte === "sonder") {
      const zu = sperreVon({ bitte, betrag: 0.5, zusagen: [] });
      const stufen: TischStufe[] = (zu ? [0.5] : halbeSchritte(stand.gehalt.gesperrt)).map((b) => ({ text: C(b), gewicht: preis({ bitte, betrag: b, zusagen: [] }), folge: "aus dem Vorbehalt in den Gehaltstopf", kurz: `${C(b)} Sonderbudget fürs Gehalt`, wert: b }));
      nimm.push(punkt({ id: bitte, seite: "nimm", gruppe: "Geld", titel: "Sonderbudget Gehalt", hinweis: zu ? "aus dem Vorbehalt" : `bis ${C(stufen[stufen.length - 1]?.wert ?? 0)}`, zu: zu ?? (stufen.length ? null : "Es gibt keinen Vorbehalt."), stufen, regler: "schieber" }));
    } else if (bitte === "anzapf") {
      const zu = sperreVon({ bitte, betrag: 0.5, zusagen: [] });
      const bereits = stand.ruecklageAnzapfen.bereitsAngezapft;
      const stufen: TischStufe[] = (zu ? [0.5] : halbeSchritte(stand.ruecklageAnzapfen.moeglich)).map((b) => {
        const n = zu ? null : nachher({ bitte, betrag: b, zusagen: [] });
        const kosten = n ? r2(n.ruecklageAnzapfen.vertrauenskosten - stand.ruecklageAnzapfen.vertrauenskosten) : 0;
        return { text: C(b), gewicht: preis({ bitte, betrag: b, zusagen: [] }), folge: `zusätzlich für Ablösen, kostet ${de(kosten)} Vertrauen`, kurz: `${C(b)} aus der Rücklage`, wert: b, ...(kosten ? { sofort: -kosten } : {}) };
      });
      nimm.push(punkt({ id: bitte, seite: "nimm", gruppe: "Geld", titel: "Notrücklage anzapfen", hinweis: zu ? "kostet Vertrauen" : `bis ${C(bereits + (stufen[stufen.length - 1]?.wert ?? 0))}`, zu: zu ?? (stufen.length ? null : "Es lässt sich nichts mehr anzapfen."), stufen, regler: "schieber" }));
    } else {
      const zu = sperreVon({ bitte, zusagen: [] });
      let ziel: number | null = null;
      if (!zu) {
        const w = wendeBitte(gameState, teamId, { bitte, zusagen: [] });
        ziel = w.ok ? (w.gameState.seasonState.vorstandBudget?.[teamId]?.alleAufEineKarte?.zielRang ?? null) : null;
      }
      const ersetzt = ziel != null ? `Saisonziel Rang ${ziel}${zielRang != null ? ` statt ${zielRang}` : ""}` : "ein härteres Saisonziel";
      nimm.push(punkt({
        id: bitte,
        seite: "nimm",
        gruppe: "Geld",
        titel: "Alles auf eine Karte",
        hinweis: "100 %, neues Saisonziel",
        zu,
        stufen: [{ text: "", gewicht: preis({ bitte, zusagen: [] }), folge: `100 % Freigabe, ${ersetzt}`, kurz: "alles auf eine Karte", ok: 0.75, nein: -1 }],
      }));
    }
  }

  // Ziel tauschen: je tauschbarem Ziel ein Punkt, die Stufen sind seine Ersatzangebote.
  const neu = vorstandGespraechNeuFuer(gameState);
  // Das Kartenziel bleibt grau in der Liste stehen, mit Grund im Hover.
  const istKartenZiel = (o: { source?: string | null }) => (o.source ?? "").includes(ALLES_KARTE_ZIEL_SOURCE);
  const tauschbar = (gameState.seasonState.teamSeasonObjectives ?? []).filter((o) => o.seasonId === gameState.season.id && o.teamId === teamId && (istZielTauschbar(o) || istKartenZiel(o)));
  for (const o of tauschbar) {
    const altName = zielKlartext(o.label);
    const zu = sperreVon({ bitte: "ziel", zielId: o.objectiveId, zusagen: [] });
    let stufen: TischStufe[] = [];
    const fest = zielVertrauen(o.objectiveId);
    const altLohn = fest ? { ok: fest.erfuellt, fail: Math.abs(fest.verfehlt) } : zielLohn(o);
    if (neu) {
      stufen = zielTauschAngebote(gameState, teamId, o.objectiveId, charakter).map((a) => {
        const neuName = zielKlartext(a.ziel.label);
        return {
          text: a.wie === "leichter" ? "leichter" : a.wie === "schwerer" ? "schwerer" : "anderes",
          gewicht: preisDerBitte(gameState, { bitte: "ziel", zielId: o.objectiveId, angebotId: a.id, zusagen: [] }, stand, charakter, a),
          folge: `„${neuName}“ · erreicht +${de(a.lohnOk)}, verfehlt −${de(a.lohnFail)}`,
          kurz: `„${neuName}“ statt „${altName}“`,
          id: a.id,
          // „alles geschafft / verfehlt“ am Tisch: neues Ziel gegen das alte.
          ok: r2(a.lohnOk - altLohn.ok),
          nein: r2(altLohn.fail - a.lohnFail),
        };
      });
    } else if (!zu) {
      const ersatz = findeZielErsatz(gameState, teamId, o);
      if (ersatz.neu) stufen = [{ text: "", gewicht: preisDerBitte(gameState, { bitte: "ziel", zielId: o.objectiveId, zusagen: [] }, stand, charakter), folge: `„${zielKlartext(ersatz.neu.label)}“`, kurz: `„${zielKlartext(ersatz.neu.label)}“ statt „${altName}“` }];
    }
    nimm.push(punkt({
      id: `${ZIEL_PRAEFIX}${o.objectiveId}`,
      seite: "nimm",
      gruppe: "Erfolg",
      titel: `Tauschen: ${altName}`,
      hinweis: istKartenZiel(o) ? "steht fest" : stufen.length === 1 ? "ein Ersatz" : `${stufen.length} Angebote`,
      zu: zu ?? (stufen.length ? null : "Der Vorstand hat für dieses Ziel gerade kein Angebot."),
      stufen: stufen.length ? stufen : [{ text: "", gewicht: 0, folge: "", kurz: "" }],
    }));
  }

  {
    const liebling = lieblingFuerSaison(gameState, teamId);
    const bitte = "liebling" as const;
    const zu = sperreVon({ bitte, zusagen: [] });
    const name = liebling?.playerName ?? "Lieblingsspieler";
    nimm.push(punkt({ id: bitte, seite: "nimm", gruppe: "Kader", titel: `${name} verkaufen dürfen`, hinweis: "sein Liebling", zu, stufen: [{ text: "", gewicht: preis({ bitte, zusagen: [] }), folge: "Verkauf ohne Vertrauensverlust", kurz: `die Freigabe für ${name}` }] }));
  }

  /* ---------------------------------------------------------------- links: deine Gegenleistungen */
  const zielhochVerfehlt = neu ? 0 : -0.5;
  const arten = GEGENLEISTUNGEN_REIHE.filter((a) => zusagenFuer(gameState).includes(a));
  const gib: SaisonPunkt[] = arten.map((art) => {
    const info = gegenleistungInfo(gameState, teamId, charakter, art, null);
    const zusatz = art === "zusatz" ? zusatzZielFuer(gameState, teamId, { bitte: null }) : null;
    const wirkung: Partial<TischStufe> =
      art === "binden"
        ? { nein: -0.5 }
        : art === "vertrauen"
          ? { sofort: -0.25 }
          : art === "ruecklageVoll"
            ? { ok: 0.2 }
            : art === "deckel"
              ? { nein: -0.3 }
            : art === "zusatz"
            ? { ok: zusatz ? zusatzZielLohn(zusatz) : 0, nein: -0.2 }
            : art === "zielhoch"
              ? { nein: zielhochVerfehlt }
              : {};
    return punkt({
      id: art,
      seite: "gib",
      gruppe: GIB_GRUPPE[art],
      titel: info.titel || ZUSAGE_TEXT_NEU[art].titel,
      hinweis: `+${ZUSAGE_WERT[art][charakter]} Punkte`,
      zu: zusageSperre(gameState, teamId, { bitte: null }, art),
      stufen: [{ text: "", gewicht: ZUSAGE_WERT[art][charakter], folge: zielKlartext(`${zusatz ? `Zusätzlich „${zusatz.label}“.` : info.bezug} ${info.folge}`.trim()), kurz: GIB_KURZ[art], ...wirkung }],
    });
  });

  /* ---------------------------------------------------------------- was nicht zusammen geht */
  const rechtsNach = new Map(nimm.map((p) => [p.id, p] as const));
  const betragVon = (i: number) => rechtsNach.get("sonder")?.stufen[i]?.wert ?? 0;
  let vorbehaltNachStufe: number | null = null;
  const restNachStufe = () => {
    if (vorbehaltNachStufe == null) vorbehaltNachStufe = nachher({ bitte: "stufe", zusagen: [] })?.gehalt.gesperrt ?? 0;
    return vorbehaltNachStufe;
  };
  const gemerkt = new Map<string, boolean>();
  const zweiSeiten = (a: SaisonPunkt, ai: number, b: SaisonPunkt, bi: number): boolean => {
    // Bitte (rechts) gegen Gegenleistung (links): dieselbe Sperre wie im Gespräch.
    const [bitte, i, zusage] = a.seite === "nimm" && b.seite === "gib" ? [a, ai, b] : [b, bi, a];
    const art = zusage.id as VorstandZusageArt;
    return zusageSperre(gameState, teamId, antragVon(bitte, i), art) != null;
  };
  const rechtsRechts = (a: SaisonPunkt, ai: number, b: SaisonPunkt, bi: number): boolean => {
    const paar = [a.id, b.id];
    if (a.id.startsWith(ZIEL_PRAEFIX) && b.id.startsWith(ZIEL_PRAEFIX)) return true; // Ein Tausch je Gespräch.
    if (paar.includes("alles")) {
      const anderer = a.id === "alles" ? b.id : a.id;
      return anderer === "stufe" || anderer === "sonder" || anderer === "anzapf" || anderer === `${ZIEL_PRAEFIX}expectation-rank`;
    }
    if (paar.includes("stufe") && paar.includes("sonder")) return betragVon(a.id === "sonder" ? ai : bi) > restNachStufe() + 1e-9;
    return false;
  };
  const alle = new Map([...gib, ...nimm].map((p) => [p.id, p] as const));
  const konflikt = (aId: string, ai: number, bId: string, bi: number): boolean => {
    if (aId === bId) return false;
    const schluessel = aId < bId ? `${aId}:${ai}|${bId}:${bi}` : `${bId}:${bi}|${aId}:${ai}`;
    let k = gemerkt.get(schluessel);
    if (k == null) {
      const a = alle.get(aId);
      const b = alle.get(bId);
      k = !a || !b ? false : a.seite === "nimm" && b.seite === "nimm" ? rechtsRechts(a, ai, b, bi) : a.seite !== b.seite ? zweiSeiten(a, ai, b, bi) : false;
      gemerkt.set(schluessel, k);
    }
    return k;
  };

  return { angebot: { charakter, gib, nimm }, vertrauen: stand.vertrauen, basis: vertrauensGewicht(gameState, stand.vertrauen), spanne: gegenangebotSpanneFuer(gameState), stand, zielRang, sperre, konflikt };
}

const allePunkte = (lage: SaisonLage) => [...lage.angebot.gib, ...lage.angebot.nimm];

/** Wirft raus, was nicht geht: unbekannt, ausgegraut, falsche Stufe, unverträglich. Der Server rechnet nur damit. */
export function bereinigeSaisonWahl(lage: SaisonLage, wahl: SaisonWahl): SaisonWahl {
  const sauber: SaisonWahl = {};
  const drin: Array<[string, number]> = [];
  for (const p of allePunkte(lage)) {
    const i = wahl[p.id];
    if (p.zu || typeof i !== "number" || !Number.isInteger(i) || i < 0 || i >= p.stufen.length) continue;
    if (drin.some(([q, j]) => lage.konflikt(p.id, i, q, j))) continue;
    drin.push([p.id, i]);
    sauber[p.id] = i;
  }
  return sauber;
}

/** Punkte, die gerade nicht dazugelegt werden können, weil etwas anderes liegt. */
export function saisonGesperrt(lage: SaisonLage, wahl: SaisonWahl): Set<string> {
  const liegt = Object.entries(wahl).filter((e): e is [string, number] => typeof e[1] === "number");
  return new Set(
    allePunkte(lage)
      .filter((p) => wahl[p.id] == null && !p.zu && p.stufen.every((_, i) => liegt.some(([q, j]) => lage.konflikt(p.id, i, q, j))))
      .map((p) => p.id),
  );
}

export type SaisonWaage = { preis: number; gewicht: number; netto: number; urteil: GespraechUrteil; gut: number; schlecht: number; anteile: Record<string, number> };

export function rechneSaisonTisch(lage: SaisonLage, wahlRoh: SaisonWahl): SaisonWaage {
  const wahl = bereinigeSaisonWahl(lage, wahlRoh);
  const liegt = (liste: SaisonPunkt[]) => liste.filter((p) => wahl[p.id] != null).map((p) => ({ p, s: p.stufen[wahl[p.id]!]! }));
  const gib = liegt(lage.angebot.gib);
  const nimm = liegt(lage.angebot.nimm);
  const anteile: Record<string, number> = {};
  for (const e of [...gib, ...nimm]) anteile[e.p.id] = e.s.gewicht;
  const preis = r1(nimm.reduce((x, e) => x + e.s.gewicht, 0));
  const gewicht = r1(lage.basis + gib.reduce((x, e) => x + e.s.gewicht, 0));
  const netto = r1(gewicht - preis);
  const urteil: GespraechUrteil = lage.sperre ? "ablehnung" : netto >= 0 ? "zustimmung" : netto >= -lage.spanne ? "gegenangebot" : "ablehnung";
  const alle = [...gib, ...nimm];
  const sofort = alle.reduce((x, e) => x + (e.s.sofort ?? 0), 0);
  return { preis, gewicht, netto, urteil, anteile, gut: r2(sofort + alle.reduce((x, e) => x + (e.s.ok ?? 0), 0)), schlecht: r2(sofort + alle.reduce((x, e) => x + (e.s.nein ?? 0), 0)) };
}

export type SaisonZug = { wahl: SaisonWahl; neu: string[] };

/** „Was brauchst du dafür?“: der kleinste einzelne Zusatz, der reicht, sonst bis zu vier Schritte. Nie „Vertrauen einsetzen“. */
export function saisonWasBrauchstDu(lage: SaisonLage, wahlRoh: SaisonWahl): SaisonZug | null {
  let wahl = bereinigeSaisonWahl(lage, wahlRoh);
  const neu: string[] = [];
  for (let n = 0; n < 4; n += 1) {
    if (rechneSaisonTisch(lage, wahl).netto >= 0) return { wahl, neu };
    const gesperrt = saisonGesperrt(lage, wahl);
    const kandidaten: Array<{ id: string; netto: number }> = [];
    for (const p of lage.angebot.gib) {
      if (p.zu || p.id === "vertrauen" || wahl[p.id] != null || gesperrt.has(p.id)) continue;
      const probe = { ...wahl, [p.id]: 0 };
      if (Object.keys(bereinigeSaisonWahl(lage, probe)).length !== Object.keys(probe).length) continue;
      kandidaten.push({ id: p.id, netto: rechneSaisonTisch(lage, probe).netto });
    }
    if (kandidaten.length === 0) return null;
    const reicht = kandidaten.filter((k) => k.netto >= 0).sort((a, b) => a.netto - b.netto);
    const best = reicht[0] ?? kandidaten.sort((a, b) => b.netto - a.netto)[0]!;
    wahl = { ...wahl, [best.id]: 0 };
    neu.push(best.id);
  }
  return rechneSaisonTisch(lage, wahl).netto >= 0 ? { wahl, neu } : null;
}

/** „Was gibst du mir dafür?“: er legt das Größte dazu, das noch hineinpasst (Sonderbudget, dann Freigabe; nie auf Kosten deines Vertrauens). */
export function saisonWasGibstDu(lage: SaisonLage, wahlRoh: SaisonWahl): SaisonZug | null {
  const wahl = bereinigeSaisonWahl(lage, wahlRoh);
  if (lage.sperre || rechneSaisonTisch(lage, wahl).netto < 0) return null;
  for (const id of ["sonder", "stufe"]) {
    const p = lage.angebot.nimm.find((x) => x.id === id);
    if (!p || p.zu) continue;
    for (let i = p.stufen.length - 1; i > (wahl[id] ?? -1); i -= 1) {
      const probe = { ...wahl, [id]: i };
      if (Object.keys(bereinigeSaisonWahl(lage, probe)).length === Object.keys(probe).length && rechneSaisonTisch(lage, probe).netto >= 0) return { wahl: probe, neu: [id] };
    }
  }
  return null;
}

/** Die Wahl eines offenen Gegenvorschlags (altes Gespräch) liegt schon auf dem Tisch. */
export function saisonWahlAusOffen(lage: SaisonLage, offen: VorstandGespraechZustand["offen"]): SaisonWahl {
  if (!offen) return {};
  const wahl: SaisonWahl = {};
  const id = offen.bitte === "ziel" ? `${ZIEL_PRAEFIX}${offen.zielId}` : offen.bitte;
  const p = lage.angebot.nimm.find((x) => x.id === id);
  if (p) {
    const i = p.stufen.findIndex((s) => (offen.bitte === "ziel" ? !offen.angebotId || s.id === offen.angebotId : offen.betrag == null || Math.abs((s.wert ?? 0) - offen.betrag) < 0.26));
    wahl[id] = Math.max(0, i);
  }
  for (const art of [...offen.zusagen, ...offen.vorschlag]) wahl[art] = 0;
  return bereinigeSaisonWahl(lage, wahl);
}

export type SaisonBuchung = { ok: boolean; reason: string | null; meldung: string; gameState: GameState };

/** Bucht den Tisch (ohne zu prüfen, ob er zustimmt, und ohne ein Gespräch zu verbrauchen). Rein: auch die Vorschau der Seite. */
export function wendeSaisonTisch(gameState: GameState, teamId: string, lage: SaisonLage, wahlRoh: SaisonWahl): SaisonBuchung & { bitten: VorstandBitteArt[]; zusagen: VorstandZusageArt[] } {
  const wahl = bereinigeSaisonWahl(lage, wahlRoh);
  const antraege = lage.angebot.nimm
    .filter((p) => wahl[p.id] != null)
    .map((p) => antragVon(p, wahl[p.id]!))
    .sort((a, b) => BITTEN_ORDNUNG.indexOf(a.bitte) - BITTEN_ORDNUNG.indexOf(b.bitte));
  const zusagen = lage.angebot.gib.filter((p) => wahl[p.id] != null).map((p) => p.id as VorstandZusageArt);
  // Das Zusatzziel steht VOR den Bitten fest, sonst käme das getauschte Ziel als „Zusatzziel“ zurück.
  const tausch = antraege.find((a) => a.bitte === "ziel");
  const zusatzId = zusagen.includes("zusatz") ? zusatzZielFuer(gameState, teamId, tausch ?? { bitte: null })?.objectiveId : undefined;
  let gs = gameState;
  const meldungen: string[] = [];
  for (const antrag of antraege) {
    const w = wendeBitte(gs, teamId, antrag);
    if (!w.ok) return { ok: false, reason: w.reason ?? "wirkung_abgelehnt", meldung: w.meldung, gameState, bitten: [], zusagen: [] };
    gs = w.gameState;
    meldungen.push(w.meldung);
  }
  gs = bindeZusagen(gs, teamId, zusagen, zusatzId);
  return { ok: true, reason: null, meldung: meldungen.join(" "), gameState: gs, bitten: antraege.map((a) => a.bitte), zusagen };
}

/** Unterschreiben: prüft, bucht, verbraucht EIN Gespräch. */
export function unterschreibeSaisonTisch(gameState: GameState, teamId: string, wahlRoh: SaisonWahl): SaisonBuchung {
  const fehler = (reason: string, meldung: string): SaisonBuchung => ({ ok: false, reason, meldung, gameState });
  if (!saisonTischGilt(gameState)) return fehler("kein_tisch", "In diesem Spiel gibt es keinen Verhandlungstisch.");
  const lage = saisonTischLage(gameState, teamId);
  if (lage.sperre) return fehler("gesperrt", lage.sperre);
  const wahl = bereinigeSaisonWahl(lage, wahlRoh);
  if (!lage.angebot.nimm.some((p) => wahl[p.id] != null)) return fehler("ohne_bitte", "Lege rechts mindestens eine Bitte auf den Tisch.");
  const waage = rechneSaisonTisch(lage, wahl);
  if (waage.urteil !== "zustimmung") return fehler("vorstand_stimmt_nicht_zu", "Der Vorstand stimmt noch nicht zu: leg etwas dazu oder bitte um weniger.");
  const z0 = lesVorstandGespraech(gameState, teamId);
  const r = wendeSaisonTisch(gameState, teamId, lage, wahl);
  if (!r.ok) return fehler(r.reason!, r.meldung);
  const z = lesVorstandGespraech(r.gameState, teamId);
  // Im alten Gespräch hat der offene Gegenvorschlag sein Gespräch schon verbraucht.
  const genutzt = z0.offen && !vorstandGespraechNeuFuer(gameState) ? z0.genutzt : z0.genutzt + 1;
  const eintrag = { zeit: new Date().toISOString(), bitte: r.bitten[0]!, bitten: r.bitten, zusagen: r.zusagen, ausgang: "zustimmung" as const, text: r.meldung, gewicht: waage.gewicht, verlangt: waage.preis, runde: 1 };
  const next: GameState = {
    ...r.gameState,
    seasonState: {
      ...r.gameState.seasonState,
      vorstandGespraeche: { ...(r.gameState.seasonState.vorstandGespraeche ?? {}), [teamId]: { ...z, genutzt, offen: null, protokoll: [...z.protokoll, eintrag].slice(-12) } },
    },
  };
  // Eine Zusage oder Bitte, die das Saisonziel verschiebt, steht sofort im gespeicherten Ziel.
  return { ok: true, reason: null, meldung: `Vereinbart. ${r.meldung}`.trim(), gameState: frischeVerschobenesZielAuf(gameState, next, teamId) };
}

/** „Vorstandsforderungen ohne Änderung akzeptieren“: ein offener Gegenvorschlag fällt weg, nichts wird verbraucht oder gebunden. */
export function lasseSaisonGespraech(gameState: GameState, teamId: string): SaisonBuchung {
  const z = lesVorstandGespraech(gameState, teamId);
  if (!z.offen) return { ok: true, reason: null, meldung: "Es bleibt, wie es ist.", gameState };
  return {
    ok: true,
    reason: null,
    meldung: "Es bleibt, wie es ist. Das hat kein Gespräch gekostet.",
    gameState: { ...gameState, seasonState: { ...gameState.seasonState, vorstandGespraeche: { ...(gameState.seasonState.vorstandGespraeche ?? {}), [teamId]: { ...z, offen: null } } } },
  };
}

/** Das Saisonziel, das nach dieser Wahl gewertet wird (für die Kachel). */
export function saisonZielNach(vorher: GameState, nachher: GameState, teamId: string): number | null {
  const karte = ersetzendeKarte(nachher, teamId);
  if (karte) return karte.zielRang;
  const basis = vorstandZielRang(vorher, teamId);
  return basis == null ? null : Math.max(1, basis + vereinbarteZielVerschiebung(nachher, teamId));
}
