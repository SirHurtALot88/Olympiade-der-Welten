/**
 * SPONSOREN MIT STERNEN: DIE EINE FUNKTION FUER DIE NEUE SEITE (07.12., Mockup public/mockups/sponsoren-sterne-07-12.html, drei Ansichten
 * Angebote / Vertrag im Detail / Ziele und Praemien). Rechnet NICHTS selbst: jede Zahl kommt aus den Funktionen, die buchen
 * (`sponsor-sterne-modell.ts`, `sponsor-topf-buchung.ts`, `sponsor-sterne-ziele.ts`) oder die KI waehlen lassen (`sponsor-sterne-angebote.ts`).
 * Office-Kachel, Spieltag-Abschluss und Postfach lesen dieselbe Funktion (`sterneKurzstand`).
 *
 * `null`, wenn die Sterne-Regel in dieser Saison nicht gilt (dann bleibt die Topf-Seite bzw. die alte Seite zustaendig).
 */
import { SPONSOR_TOPF } from "@/lib/sponsors/sponsor-topf-modell";
import { sponsorWartetAufDraft } from "@/lib/resolve/sponsor-nach-draft";
import { treueSaisonsFuerMarke } from "@/lib/sponsors/sponsor-topf-eingaben";
import { sponsorTreueAktivFuer } from "@/lib/resolve/sponsor-treue";
import { geldRestAnzeigeSicht } from "@/lib/sponsors/geld-rest-anzeige";
import { tvGeldDerSaison, type TvGeldDerSaison } from "@/lib/sponsors/tv-geld";
import { sponsorCashStand } from "@/lib/sponsors/sponsor-cash-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { spieltageDerSaison, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { buildTeamSeasonOverviewRows } from "@/lib/foundation/team-management-overview";
import { einnahmenFaktorAktiv, einnahmenFaktorFuer, gueltigerSponsorStempel, sponsorLeistungAktiv, sponsorSterneAktiv } from "@/lib/resolve/sponsor-regel";
import { getTeamSponsorContract, getTeamSponsorOffers } from "@/lib/sponsor/sponsor-offer-read";
import {
  FARBEN,
  SPONSOR_STERNE,
  SPONSOR_LIGA2,
  SPONSOR_TREUE_NEU,
  STERNE_BALKEN_RAENGE,
  STERNE_LISTE,
  artenFuer,
  treueBonusSterne,
  r1,
  rangKumuliert,
  sterneAuszahlung,
  sterneErwartung,
  sterneGarantie,
  sterneMaximum,
  type SterneKonditionen,
  zielMaxFuer,
} from "@/lib/sponsors/sponsor-sterne-modell";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import { geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import { SPONSOR_MIX, sponsorMixAktivFuer } from "@/lib/resolve/sponsor-mix";
import { sponsorSternGewichtFuer } from "@/lib/resolve/sponsor-sterne-gewicht";
import { sponsorTypenAktivFuer } from "@/lib/sponsors/sponsor-typen-spielstand";
import { SPONSOR_VERTRAGSFORM, vertragsformSternfaktor, vertragsformZahlen } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { profilMitBetraegen, vertragsformBasis, vertragsformGilt } from "@/lib/sponsors/sponsor-vertragsform-spielstand";
import { ANGEBOTS_REIHENFOLGE, kiSterneWahl, sterneAngebotRechnung, type SterneKiWahl } from "@/lib/sponsors/sponsor-sterne-angebote";
import { farbStaerkeAlle, rufFuer } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { FARB_DISZIPLINEN, farbPunkteVon, type SterneZielStand } from "@/lib/sponsors/sponsor-sterne-ziele";
import { startZielFuer } from "@/lib/board/start-ziele-stand";
import { sponsorLosFuer } from "@/lib/resolve/sponsor-los";
import { SPONSOR_FARBE_LABEL } from "@/lib/sponsors/sponsor-topf-modell";
import { istErsteSaison, ligaGroesseVon } from "@/lib/sponsors/sponsor-topf-eingaben";
import {
  angebotZielStand,
  konditionenAusBlock,
  sterneVariabel,
  sterneZielStand,
  topfFarbVerteilung,
  topfLeistungJetzt,
  topfStandFuer,
} from "@/lib/sponsors/sponsor-topf-buchung";
import { sponsorTermine } from "@/lib/sponsors/sponsor-topf-termine";
import type {
  SponsorFarbe,
  SponsorPraemienMarke,
  SponsorRufStand,
  SponsorSterne,
  SponsorSterneProfil,
  SponsorTermin,
  SponsorVertragsart,
} from "@/lib/sponsors/sponsor-topf-typen";

export const ART_LABEL: Record<SponsorVertragsart, string> = { fest: "Fest", leistung: "Leistung", praemie: "Prämie" };

export type SterneArtKarte = {
  art: SponsorVertragsart;
  verfuegbar: boolean;
  garantie: number;
  erwartung: number;
  maximum: number;
  /** Kurzer Satz unter dem Feld ("60,8 C", "±2,0 C je Platz", "3 Prämien-Marken"). */
  kurz: string;
  /** Auszahlung je gezeigtem Endrang (1, 2, 4, 8, 12, 16; Zielrang hervorgehoben). */
  balken: Array<{ rang: number; betrag: number; zielrang: boolean }>;
};

export type SterneAngebotKarte = {
  offerId: string;
  markeName: string;
  parentId: string | null;
  profil: SponsorSterneProfil;
  grund: number;
  zielrang: number;
  arten: SterneArtKarte[];
  /** Die Art, die die KI fuer dieses Team waehlen wuerde (vorausgewaehlt). */
  vorschlagArt: SponsorVertragsart;
  /** Alle 16 Endraenge je Art (Vertrag im Detail). */
  alleRaenge: Record<string, number[]>;
  marken: SponsorPraemienMarke[];
  konditionen: SterneKonditionen;
  zeilen: { laufzeit: string; treue: string; termine: string };
  /** Das Sponsorziel mit Zahl, Stand und Stufen in echten Betraegen; `null` ohne Ziel. */
  ziel: SterneZielStand | null;
  /** Treuebonus, der schon im ersten Vertragsjahr zum festen Geld dazukommt (Stempel `sponsorTreue`). */
  treueJahr1: number;
  /** Planwert der Ziel-Erfuellung: so viel des Bonus rechnet „im Schnitt“. */
  planQuote: number;
  /** START-ZIELE (22.12.): liegt die Hausfarbe im Bereichsziel des Vorstands? `null` ohne die Regel. */
  vorstandBereich?: { passt: boolean; name: string; rang: number } | null;
};

export type SterneFarbZeile = {
  farbe: SponsorFarbe;
  label: string;
  disziplinen: string;
  philosophieWert: number;
  philosophieRang: number;
  kaderRang: number | null;
  rang: number;
  ligaGroesse: number;
  /** Im Vertrag: "hausfarbe" | "frei"; ohne Vertrag: "waehlbar" (die Hausfarbe kommt mit der Marke). */
  rolle: "hausfarbe" | "frei" | null;
  /** Heute verdient (nach dem Stichtag) bzw. grobe Erwartung bei diesem Platz (davor). */
  betrag: number;
  /** Vor dem Stichtag: `betrag` ist nur geschätzt, gebucht wird nach den Farbpunkten am Saisonende. */
  geschaetzt: boolean;
  punkte: number;
  platzUnterPartnern: number | null;
  teilnehmer: number;
  topf: number;
};

export type SterneUebersicht = {
  teamId: string;
  teamName: string;
  liga: 1 | 2;
  seasonId: string;
  saison1: boolean;
  spieltage: number;
  gebuchteSpieltage: number;
  eingefroren: boolean;
  notbremse: boolean;
  ruf: SponsorRufStand & { ligaGroesse: number };
  ligaTopf: number;
  /** Liga-Faktor der Saison auf die Sponsoren, wenn die Regel „alle Einnahmen“ gilt (sonst null). */
  ligaFaktor: number | null;
  /** TV-Gelder (Ligageld) des Teams in dieser Saison: Sockel, Preisgeld, Platz, gebucht oder Hochrechnung; `null`, wenn das Ligageld nicht gilt. Eigener Posten in der GuV, nicht Teil des Sponsorvertrags. */
  tvGeld: TvGeldDerSaison | null;
  farben: SterneFarbZeile[];
  angebote: SterneAngebotKarte[];
  /** Stempel `sponsorNachDraft`: die Angebote kommen erst, wenn der Draft vorbei ist. */
  wartetAufDraft: boolean;
  /** Stempel `sponsorLos`: die Sterne der Angebote werden ausgelost. Gilt auch nach dem Unterschreiben, wenn keine Angebote mehr offen sind. */
  losRegel: boolean;
  kiWahl: SterneKiWahl | null;
  /** Gemeinsame Skala aller Balken (ab 0 C). */
  skalaMax: number;
  /** Stempel `sponsorOhneRang`: Sockel + Sonderziele + Farb-Partner, keine Rang-Praemien (der Tabellenplatz zahlt das Ligageld). Anzeige blendet alle Rang-Zeilen aus. */
  ohneRang: boolean;
  /** Stempel `sponsorVertragsform`: die Angebote haben die Formen Sicher / Ausgewogen / Risiko. */
  vertragsformen: boolean;
  /** Regel `sponsorMix`: Sockel, Marketing-Wert und Ziel (mit Vertragsform). */
  sponsorMix: boolean;
  /** Regel `sponsorSterneGewicht`: die Sterne zaehlen wieder mehr (nur Text). */
  sterneZaehlenMehr: boolean;
  /** Regel `sponsorTypen`: Sicher / Förderer, Werbepartner, Zielsponsor. */
  sponsorTypen: boolean;
  sterneTabelle: Array<{ sterne: SponsorSterne; label: string; faktor: number; fest: string; leistung: string; praemie: string; ziel: number; laufzeit: string; treue: string; termine: number }>;
  vertrag: null | {
    markeName: string;
    parentId: string | null;
    profil: SponsorSterneProfil | null;
    art: SponsorVertragsart;
    laufzeit: number;
    jahr: number;
    restSaisons: number;
    farben: SponsorFarbe[];
    grund: number;
    garantie: number;
    erwartung: number;
    maximum: number;
    zielrang: number;
    erwartungsrang: number;
    treue: number;
    marken: SponsorPraemienMarke[];
    /** Alle Endraenge: Betrag dieser Art und der anderen angebotenen Art (gestrichelt). */
    raenge: Array<{ rang: number; betrag: number; vergleich: number | null }>;
    vergleichArt: SponsorVertragsart | null;
    /** "rechnet nach topf": weitergerollter Vertrag ohne Sterne. */
    altVertrag: boolean;
  };
  ziel: SterneZielStand | null;
  praemien: null | {
    rang: number | null;
    zeilen: Array<{ titel: string; text: string; erreicht: boolean; betrag: number; nr: number }>;
    tabelle: Array<{ rang: number; teamId: string; teamName: string; punkte: number | null; praemie: number; eigenes: boolean }>;
    standBeiRang: number;
  };
  hochrechnung: null | {
    garantie: number;
    variabel: number;
    ziel: number;
    farbe: number;
    termine: number;
    summe: number;
    jeSpieltag: number;
    gebucht: number;
    vergleich: Array<{ label: string; betrag: number; teile: Array<{ key: string; betrag: number }> }>;
  };
  termine: SponsorTermin[];
  vorstand: null | { garantie: number; marken: [number, number]; ziel: [number, number]; farbe: number; termine: number };
};

/** Sechs Balken: Rang 1, 2, 4, 8, 12, 16 (Ligagroesse skaliert); liegt der Zielrang nicht darauf, ersetzt er den naechstgelegenen inneren Rang. */
export function balkenRaenge(n: number, zielrang: number): number[] {
  const basis = Array.from(new Set(STERNE_BALKEN_RAENGE.map((r) => Math.max(1, Math.min(n, Math.round(1 + ((r - 1) * (n - 1)) / 15))))));
  if (basis.includes(zielrang)) return basis;
  let best = 1;
  for (let i = 1; i < basis.length - 1; i += 1) if (Math.abs(basis[i]! - zielrang) < Math.abs(basis[best]! - zielrang)) best = i;
  basis[best] = zielrang;
  return basis.sort((a, b) => a - b);
}

function teamName(gameState: GameState, id: string): string {
  return gameState.teams.find((t) => t.teamId === id)?.name ?? id;
}

function zahl(x: number): string {
  return x.toFixed(1).replace(".", ",");
}

function artKurz(art: SponsorVertragsart, k: SterneKonditionen): string {
  if (art === "fest") return `${zahl(k.fest)} C`;
  if (art === "leistung") return `±${zahl(k.jePlatz)} C je Platz`;
  return `${k.marken.length} Prämien-Marken`;
}

/** Treue in einem Satz. Mit `treueUeberSaisons` zaehlen die Saisons, die das Team schon bei der Marke war (`davor`). */
export function treueText(p: Pick<SponsorSterneProfil, "treue" | "treueUeberSaisons">, davor = 0): string {
  if (!(p.treue[1] > 0 || p.treue[2] > 0)) return "kein Treuebonus";
  if (!p.treueUeberSaisons) return `+${zahl(p.treue[1])} C im 2. Jahr, +${zahl(p.treue[2])} C im 3. Jahr`;
  if (davor >= 2) return `du warst schon ${davor} Saisons dabei: ab sofort +${zahl(p.treue[2])} C je Saison`;
  if (davor === 1) return `du warst schon 1 Saison dabei: ab sofort +${zahl(p.treue[1])} C, danach +${zahl(p.treue[2])} C`;
  return `+${zahl(p.treue[1])} C im 2. Jahr, +${zahl(p.treue[2])} C ab dem 3., auch nach Verlängerung`;
}

function zeilenText(p: SponsorSterneProfil, davor = 0): SterneAngebotKarte["zeilen"] {
  const lauf = p.laufzeiten.length > 1 ? `${p.laufzeiten[0]} ${p.laufzeiten.length > 2 ? "bis" : "oder"} ${p.laufzeiten[p.laufzeiten.length - 1]} Saisons` : `${p.laufzeiten[0]} Saison`;
  const treue = treueText(p, davor);
  const termine = p.termine === 0 ? "keine Sponsorentermine" : `${p.termine} Sponsorentermin${p.termine > 1 ? "e" : ""} (je +${zahl(SPONSOR_STERNE.terminBetrag)} C, Form −1)`;
  return { laufzeit: lauf, treue, termine };
}

export function baueSterneUebersicht(gameState: GameState, teamId: string): SterneUebersicht | null {
  if (!sponsorSterneAktiv(gameState)) return null;
  const stempel = gueltigerSponsorStempel(gameState)!;
  const ohneRang = sponsorOhneRangGilt(gameState);
  const treueRegel = sponsorTreueAktivFuer(gameState);
  const eingefroren = Boolean(stempel.eingefroren);
  // Vor dem Stichtag gilt der vorlaeufige Stand (Vorab-Zusage x Sternfaktor; Konzept Frage 12: Garantie und Erwartung sind zugesagt, Zielrang und
  // Marken setzt der Stichtag). Die Live-Rechnung haette vor dem Draft keine Kosten und damit keinen Topf.
  const stand = topfStandFuer(gameState);
  const t = stand?.teams[teamId];
  if (!stand || !t) return null;
  const n = ligaGroesseVon(gameState, teamId);
  const saison1 = istErsteSaison(gameState);
  const spieltage = Math.max(1, spieltageDerSaison(gameState));
  const gebucht = summeSpieltagBuchungen(gameState, teamId);
  const aktiv = sponsorLeistungAktiv(gameState);
  const ruf = rufFuer(gameState)[teamId] ?? { wert: 50, stufe: 3 as SponsorSterne, platz: 8, saison1, teile: [] };
  const farbAlle = farbStaerkeAlle(gameState)[teamId];
  const contract = getTeamSponsorContract(gameState, teamId);
  const vertragsformen = vertragsformGilt(gameState);
  // Vertragsform: der Topf ist der Sponsorwert der Geldregel (samt geplanter Boni und Farb-Partner), nicht nur die festen Teile.
  const ligaTopf =
    (vertragsformen ? geldRestStandVon(gameState)?.sponsorTopfGesamt[t.liga] : undefined) ??
    r1(Object.values(stand.teams).filter((x) => x.liga === t.liga).reduce((s, x) => s + x.grundbetrag + x.treue, 0) + 4 * stand.farbTopf[t.liga - 1]!);
  const farbVert = eingefroren ? topfFarbVerteilung(gameState) : null;
  const vertragFarben = contract?.sponsorTopf?.farben ?? [];

  // Farben: Philosophie, Kader, Mischung, Rolle im Vertrag, Betrag heute bzw. grobe Erwartung
  const farben: SterneFarbZeile[] = FARBEN.map((f) => {
    const topf = stand.farbTopf[t.liga - 1]!;
    const zeilen = farbVert?.zeilen.filter((z) => z.liga === t.liga && z.farbe === f) ?? [];
    const eigene = zeilen.find((z) => z.teamId === teamId) ?? null;
    const rang = farbAlle?.rang[f] ?? 8;
    // Vor dem Stichtag: grobe Erwartung, wenn etwa ein Viertel der Liga diese Farbe waehlt und der Platz unter ihnen der Farb-Staerke folgt.
    const teilnehmerPlan = Math.max(2, Math.round(n / 2));
    const platzPlan = Math.min(teilnehmerPlan, Math.max(1, Math.ceil((rang / n) * teilnehmerPlan)));
    const anteil = platzPlan <= 6 ? [0.4, 0.25, 0.15, 0.1, 0.05, 0.05][platzPlan - 1]! : 0;
    return {
      farbe: f,
      label: SPONSOR_FARBE_LABEL[f],
      disziplinen: FARB_DISZIPLINEN[f],
      philosophieWert: farbAlle?.philosophieWert[f] ?? 5,
      philosophieRang: farbAlle?.philosophieRang[f] ?? 8,
      kaderRang: farbAlle?.kaderRang?.[f] ?? null,
      rang,
      ligaGroesse: n,
      rolle: vertragFarben[0] === f ? "hausfarbe" : vertragFarben[1] === f ? "frei" : null,
      betrag: eigene ? eigene.betrag : r1(topf * anteil),
      geschaetzt: !eigene,
      punkte: eingefroren ? farbPunkteVon(gameState, teamId, f) : 0,
      platzUnterPartnern: eigene?.platz ?? null,
      teilnehmer: zeilen.length,
      topf,
    };
  });

  // Angebote (nur ohne Vertrag)
  // Vertragsform: „Bonus bis zu“ aus dem heutigen Basiswert, dieselbe Zahl wie bei der Unterschrift.
  const offers = contract
    ? []
    : getTeamSponsorOffers(gameState, teamId)
        .filter((o) => o.sponsorSterne)
        .map((o) => ({ ...o, sponsorSterne: profilMitBetraegen(gameState, teamId, o.sponsorSterne!) }));
  // Vertragsform: die Karten stehen Sicher, Ausgewogen, Risiko nebeneinander; sonst nach Angebotsstufe.
  const reihen = (o: (typeof offers)[number]) =>
    o.sponsorSterne!.form ? (["sicher", "ausgewogen", "risiko"] as const).indexOf(o.sponsorSterne!.form) * 10 + ANGEBOTS_REIHENFOLGE.indexOf(o.sponsorSterne!.stufe) : ANGEBOTS_REIHENFOLGE.indexOf(o.sponsorSterne!.stufe);
  const kiWahl = offers.length ? kiSterneWahl(gameState, teamId, offers) : null;
  const startZiel = startZielFuer(gameState, teamId);
  const angebote: SterneAngebotKarte[] = [...offers]
    .sort((a, b) => reihen(a) - reihen(b))
    .map((o) => {
      const p = o.sponsorSterne!;
      const r = sterneAngebotRechnung(gameState, teamId, p);
      const k = r.konditionen;
      const vorschlag = kiSterneWahl(gameState, teamId, [o]);
      const alle = (["fest", "leistung", "praemie"] as const).map((art) => {
        const verfuegbar = p.arten.includes(art);
        return {
          art,
          verfuegbar,
          garantie: verfuegbar ? sterneGarantie(k, art) : 0,
          erwartung: verfuegbar ? sterneErwartung(k, art) : 0,
          maximum: verfuegbar ? sterneMaximum(k, art) : 0,
          kurz: verfuegbar ? artKurz(art, k) : "nicht im Angebot",
          balken: balkenRaenge(n, k.zielrang).map((rang) => ({ rang, betrag: verfuegbar ? sterneAuszahlung(k, art, rang) : 0, zielrang: rang === k.zielrang })),
        };
      });
      return {
        offerId: o.offerId,
        markeName: o.name,
        parentId: o.sponsorParentBrandId ?? null,
        profil: p,
        grund: r.grund,
        zielrang: k.zielrang,
        arten: alle,
        vorschlagArt: vorschlag?.vertragsart ?? p.arten[0]!,
        alleRaenge: Object.fromEntries(p.arten.map((art) => [art, Array.from({ length: n }, (_, i) => sterneAuszahlung(k, art, i + 1))])),
        marken: k.marken,
        konditionen: k,
        ziel: angebotZielStand(gameState, teamId, p, alle.find((x) => x.art === (vorschlag?.vertragsart ?? p.arten[0]))?.garantie ?? k.fest),
        treueJahr1: treueBonusSterne(p, 1, treueSaisonsFuerMarke(gameState, teamId, o.sponsorParentBrandId)),
        planQuote: p.form ? SPONSOR_VERTRAGSFORM.planQuote : SPONSOR_STERNE.zielPlan,
        zeilen: zeilenText(p, treueSaisonsFuerMarke(gameState, teamId, o.sponsorParentBrandId)),
        vorstandBereich: startZiel ? { passt: p.hausfarbe === startZiel.bereich, name: SPONSOR_FARBE_LABEL[startZiel.bereich], rang: startZiel.bereichRang } : null,
      };
    });

  // Vertrag
  let vertrag: SterneUebersicht["vertrag"] = null;
  let ziel: SterneZielStand | null = null;
  let praemien: SterneUebersicht["praemien"] = null;
  let hochrechnung: SterneUebersicht["hochrechnung"] = null;
  let vorstand: SterneUebersicht["vorstand"] = null;
  if (contract?.sponsorTopf) {
    const tv = contract.sponsorTopf;
    const art = tv.vertragsart;
    const s = t.sterne;
    const k = s ? konditionenAusBlock(s, t.grundbetrag, t.erwartungsrang, n, saison1) : null;
    const vergleichArt = tv.sterne ? tv.sterne.arten.find((a) => a !== art) ?? null : null;
    vertrag = {
      markeName: contract.name,
      parentId: contract.sponsorParentBrandId ?? null,
      profil: tv.sterne ?? null,
      art,
      laufzeit: tv.laufzeit,
      jahr: tv.jahr,
      restSaisons: contract.seasonsRemaining ?? 1,
      farben: tv.farben,
      grund: t.grundbetrag,
      garantie: k ? sterneGarantie(k, art) : r1(t.grundbetrag),
      erwartung: k ? sterneErwartung(k, art) : r1(t.grundbetrag),
      maximum: k ? sterneMaximum(k, art) : r1(t.grundbetrag),
      zielrang: k?.zielrang ?? Math.round(t.erwartungsrang),
      erwartungsrang: t.erwartungsrang,
      treue: t.treue,
      marken: k?.marken ?? [],
      raenge: Array.from({ length: n }, (_, i) => ({
        rang: i + 1,
        betrag: k ? sterneAuszahlung(k, art, i + 1) : r1(t.grundbetrag),
        vergleich: k && vergleichArt ? sterneAuszahlung(k, vergleichArt, i + 1) : null,
      })),
      vergleichArt,
      altVertrag: !s,
    };
    ziel = sterneZielStand(gameState, contract);
    // Alle Betraege der Hochrechnung aus der einen Rechnung (`sponsorCashStand`, dieselbe wie Finanzen und Team-Profil), ohne TV-Gelder.
    const stand1 = sponsorCashStand(gameState, teamId);
    const postenVon = (key: "rang" | "ziel" | "farbe") => stand1.posten.find((x) => x.key === key)?.betrag ?? 0;
    const termineBetrag = r1(
      sponsorTermine(gameState, teamId).filter((x) => x.status === "zugesagt").reduce((sum, x) => sum + x.betrag, 0),
    );
    const zielHeute = postenVon("ziel");
    const farbHeute = stand1.farbPartner;
    const garantieJahr = stand1.posten.find((x) => x.key === "sockel")?.betrag ?? r1(vertrag.garantie + t.treue);
    const variabelHeute = postenVon("rang");
    hochrechnung = {
      garantie: garantieJahr,
      variabel: variabelHeute,
      ziel: zielHeute,
      farbe: farbHeute,
      termine: termineBetrag,
      summe: stand1.erwartet,
      jeSpieltag: stand1.erwartet / spieltage,
      gebucht: stand1.gebucht,
      vergleich: [],
    };
    // Bestfall der Farb-Partner: Erster in beiden Vertragsfarben (sonst laege der Stand heute ueber „Höchstens“).
    const farbMax = r1(
      farben
        .filter((f) => vertragFarben.includes(f.farbe))
        .reduce((sum, f) => {
          const belegt = SPONSOR_TOPF.farbAnteile.slice(0, Math.max(1, f.teilnehmer || Math.max(2, Math.round(n / 2))));
          return sum + (f.topf * belegt[0]!) / belegt.reduce((a, b) => a + b, 0);
        }, 0),
    );
    hochrechnung.vergleich = [
      { label: "Dein Vertrag", betrag: hochrechnung.summe, teile: [{ key: "garantie", betrag: garantieJahr }, { key: "variabel", betrag: hochrechnung.variabel }, { key: "ziel", betrag: zielHeute }, { key: "farbe", betrag: farbHeute }] },
      { label: "Höchstens", betrag: r1(vertrag.maximum + t.treue + (ziel?.zielMax ?? 0) + farbMax), teile: [{ key: "garantie", betrag: garantieJahr }, { key: "variabel", betrag: r1(vertrag.maximum - vertrag.garantie) }, { key: "ziel", betrag: ziel?.zielMax ?? 0 }, { key: "farbe", betrag: farbMax }] },
    ];
    if (k && !tv.sterne?.form) {
      // Was eine kleinere Marke mit Festvertrag gebracht haette (Vergleich, aus demselben Grundbetrag vor dem Sternfaktor).
      const gOhne = t.grundbetrag / (s?.sternfaktor ?? 1);
      for (const st of [3, 1] as const) {
        const g = r1(gOhne * (1 + SPONSOR_STERNE.stufen[st].faktor));
        hochrechnung.vergleich.push({ label: `${st} Stern${st > 1 ? "e" : ""}, Fest`, betrag: r1(SPONSOR_STERNE.wagnis.fest * g), teile: [{ key: "garantie", betrag: r1(SPONSOR_STERNE.wagnis.fest * g) }] });
      }
    }
    vorstand = {
      garantie: garantieJahr,
      marken: [0, k ? r1(sterneMaximum(k, art) - sterneGarantie(k, art)) : 0],
      ziel: [0, ziel?.zielMax ?? tv.sterne?.zielMax ?? 0],
      farbe: r1((4 * stand.farbTopf[t.liga - 1]!) / Math.max(1, n)),
      termine: r1((tv.sterne?.termine ?? 2) * SPONSOR_STERNE.terminBetrag),
    };
    if (k && !(ohneRang && art === "fest")) {
      const jetzt = eingefroren ? topfLeistungJetzt(gameState) : null;
      const rang = jetzt?.rang[teamId] != null ? Math.round(jetzt.rang[teamId]!) : null;
      const rows = buildTeamSeasonOverviewRows({ gameState });
      const punkteVon = new Map(rows.map((r) => [r.teamId, typeof r.points === "number" ? r.points : null] as const));
      const ligaIds = Object.values(stand.teams).filter((x) => x.liga === t.liga).map((x) => x.teamId);
      const tabelleAlle = ligaIds
        .map((id) => ({ id, rang: jetzt?.rang[id] != null ? Math.round(jetzt.rang[id]!) : null }))
        .filter((x): x is { id: string; rang: number } => x.rang != null)
        .sort((a, b) => a.rang - b.rang);
      const eigen = rang ?? k.zielrang;
      const naehe = tabelleAlle.filter((x) => Math.abs(x.rang - eigen) <= 2 || k.marken.some((m) => m.rang + 1 === x.rang));
      praemien = {
        rang,
        zeilen: [
          { titel: "Garantie", text: `${zahl(stand1.sockelGebucht)} C gebucht, ${zahl(Math.max(0, garantieJahr - stand1.sockelGebucht))} C folgen je Spieltag`, erreicht: true, betrag: garantieJahr, nr: 0 },
          ...(art === "praemie"
            ? k.marken.map((m, i) => {
                const titel = `${m.name === "Ueberraschung" ? "Überraschung" : m.name}: ${m.rang === 1 ? "Meister" : `Rang ${m.rang} oder besser`}`;
                const erreicht = eigen <= m.rang;
                const fehlt = eigen - m.rang;
                return {
                  titel,
                  text: erreicht ? `derzeit erfüllt, ${m.rang - eigen} Plätze Luft · Trefferquote ${Math.round(m.quote * 100)} %` : `${fehlt} ${fehlt > 1 ? "Plätze" : "Platz"} fehlen · Trefferquote ${Math.round(m.quote * 100)} %`,
                  erreicht,
                  betrag: m.betrag,
                  nr: i + 1,
                };
              })
            : art === "leistung"
              ? [{ titel: `Platzgeld gegen Zielrang ${k.zielrang}`, text: `±${zahl(k.jePlatz)} C je Platz, höchstens ${k.deckel} Plätze`, erreicht: eigen <= k.zielrang, betrag: r1(sterneAuszahlung(k, art, eigen) - sterneGarantie(k, art)), nr: 1 }]
              : []),
        ],
        tabelle: naehe.map((x) => ({
          rang: x.rang,
          teamId: x.id,
          teamName: teamName(gameState, x.id),
          // Tabellenpunkte sind oeffentlich (Tabelle), kein Scouting-Nebel noetig.
          punkte: punkteVon.get(x.id) ?? null,
          praemie: r1(sterneAuszahlung(k, art, x.rang) - sterneGarantie(k, art)),
          eigenes: x.id === teamId,
        })),
        standBeiRang: sterneAuszahlung(k, art, eigen),
      };
    }
  }

  const skalaMax = Math.max(
    10,
    ...angebote.flatMap((a) => a.arten.flatMap((x) => x.balken.map((b) => b.betrag))),
    ...(vertrag ? vertrag.raenge.map((x) => Math.max(x.betrag, x.vergleich ?? 0)) : []),
  );
  return {
    teamId,
    teamName: teamName(gameState, teamId),
    liga: t.liga,
    seasonId: gameState.seasonState.seasonId ?? gameState.season.id,
    saison1,
    spieltage,
    gebuchteSpieltage: gebucht.anzahl,
    eingefroren,
    notbremse: !aktiv,
    ruf: { ...ruf, ligaGroesse: n },
    ligaTopf,
    ligaFaktor: einnahmenFaktorAktiv(gameState) ? einnahmenFaktorFuer(gameState) : null,
    // Vor der Unterschrift zeigt die Kachel schon den Wert, den der Klub mit Vertrag bekommt (gebucht wird der Sockel erst mit dem Vertrag).
    tvGeld: tvGeldDerSaison(geldRestAnzeigeSicht(gameState), teamId, !contract),
    farben,
    angebote,
    wartetAufDraft: sponsorWartetAufDraft(gameState),
    losRegel: sponsorLosFuer(gameState) === "neu",
    kiWahl,
    skalaMax: Math.ceil(skalaMax / 10) * 10,
    ohneRang,
    vertragsformen,
    sponsorMix: vertragsformen && sponsorMixAktivFuer(gameState),
    sterneZaehlenMehr: sponsorSternGewichtFuer(gameState) > SPONSOR_MIX.sternGewicht,
    sponsorTypen: vertragsformen && sponsorTypenAktivFuer(gameState),
    sterneTabelle: STERNE_LISTE.map((st) => {
      const x = SPONSOR_STERNE.stufen[st];
      const basis = vertragsformen ? vertragsformBasis(gameState, teamId) : null;
      const treue = treueRegel ? SPONSOR_TREUE_NEU[st] : x.treue;
      const ja = (a: SponsorVertragsart) => (st === 3 && a !== "leistung" ? "ja*" : x.arten.includes(a) || artenFuer(st, "erfolg").includes(a) ? "ja" : "nein");
      return {
        sterne: st,
        label: x.label,
        faktor: vertragsformen ? vertragsformSternfaktor(st, sponsorMixAktivFuer(gameState), sponsorSternGewichtFuer(gameState)) - 1 : x.faktor,
        fest: ohneRang ? "ja" : st === 3 ? "ja*" : ja("fest"),
        leistung: ohneRang ? "nein" : ja("leistung"),
        praemie: ohneRang ? "nein" : st === 3 ? "ja*" : ja("praemie"),
        // Vertragsform: der „Bonus bis zu“ dieses Klubs in der Form „Ausgewogen“.
        ziel: basis != null ? r1(vertragsformZahlen(basis, st, "ausgewogen", sponsorMixAktivFuer(gameState), undefined, sponsorSternGewichtFuer(gameState)).bonusMax) : treueRegel && ohneRang && t.liga === 2 ? SPONSOR_LIGA2.zielMax[st] : zielMaxFuer(st, ohneRang),
        laufzeit: `${x.laufzeiten[0]}–${x.laufzeiten[x.laufzeiten.length - 1]}`,
        treue: treue[1] > 0 || treue[2] > 0 ? `+${zahl(treue[1]).replace(",0", "")} / +${zahl(treue[2]).replace(",0", "")}` : "keine",
        termine: x.termine,
      };
    }),
    vertrag,
    ziel,
    praemien,
    hochrechnung,
    termine: sponsorTermine(gameState, teamId),
    vorstand,
  };
}

/** Kurzstand fuer Office-Kachel, Spieltag-Abschluss und Postfach: dieselben Zahlen wie die Seite. `null` ohne Sterne-Vertrag mit Ziel. */
export function sterneKurzstand(gameState: GameState, teamId: string): null | {
  markeName: string;
  ziel: SterneZielStand | null;
  rang: number | null;
  naechsteMarke: { titel: string; betrag: number; fehlt: number } | null;
  garantieGebucht: number;
} {
  if (!sponsorSterneAktiv(gameState)) return null;
  const c = getTeamSponsorContract(gameState, teamId);
  if (!c?.sponsorTopf?.sterne) return null;
  const ziel = sterneZielStand(gameState, c);
  const stand = topfStandFuer(gameState);
  const t = stand?.teams[teamId];
  const rang = stand?.eingefroren ? topfLeistungJetzt(gameState)?.rang[teamId] ?? null : null;
  let naechsteMarke: { titel: string; betrag: number; fehlt: number } | null = null;
  if (t?.sterne && c.sponsorTopf.vertragsart === "praemie") {
    const eigen = rang != null ? Math.round(rang) : t.sterne.zielrang;
    const m = [...t.sterne.marken].sort((a, b) => b.rang - a.rang).find((x) => x.rang < eigen);
    if (m) naechsteMarke = { titel: m.rang === 1 ? "Meister" : `Rang ${m.rang}`, betrag: m.betrag, fehlt: eigen - m.rang };
  }
  return { markeName: c.name, ziel, rang: rang == null ? null : Math.round(rang), naechsteMarke, garantieGebucht: sponsorCashStand(gameState, teamId).sockelGebucht };
}

/** Das Sponsorziel des unterschriebenen Vertrags in Kachel-Kuerze (Draft, 22.12.); `null` ohne Vertrag oder ohne Ziel. */
export function sterneZielKachel(gameState: GameState, teamId: string): { gross: string; klein: string; titel: string } | null {
  const c = getTeamSponsorContract(gameState, teamId);
  const profil = c?.sponsorTopf?.sterne;
  const kurz = sterneKurzstand(gameState, teamId);
  const z = kurz?.ziel;
  if (!profil || !z) return null;
  const zahl = String(z.ziel).replace(".", ",");
  const offen: Partial<Record<typeof z.typ, [string, string]>> = {
    aushaengeschild: ["Star", "PP-Sammler"],
    werbegeld: ["+15 %", "Werbegeld"],
    entwicklung: ["85 %", "Kader besser"],
    saisonergebnis: ["offen", "Ergebnis"],
  };
  const [gross, klein] = (z.kaderOffen ? offen[z.typ] : undefined) ?? {
    farbplatz: [`Top ${zahl}`, `in ${SPONSOR_FARBE_LABEL[profil.hausfarbe]}`],
    aushaengeschild: [`Top ${zahl}`, "PP-Sammler"],
    werbegeld: [`${zahl} C`, "Werbegeld"],
    entwicklung: [zahl, "Spieler besser"],
    saisonergebnis: [`${zahl} C`, "Ergebnis"],
    termine: [zahl, z.ziel === 1 ? "Termin" : "Termine"],
  }[z.typ]!;
  return { gross: gross!, klein: klein!, titel: `${kurz!.markeName}: ${z.aufgabe} ${z.wasZaehlt}` };
}

/** Quote einer Rang-Marke fuer Texte ("52 %"), aus derselben Tabelle. */
export function trefferquote(e: number, rang: number, n: number, saison1: boolean): number {
  return Math.round(rangKumuliert(e, rang, n, saison1) * 100);
}
