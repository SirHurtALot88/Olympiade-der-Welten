/**
 * KLUB-HANDEL ABSCHLIESSEN (KM5): was nach dem Handschlag passiert. Rein. Geld wandert nur von Kasse zu Kasse, Wissen wird abgeschrieben,
 * Abmachungen und Gefallen kommen in `seasonState.klubHandel`, beide Manager merken es sich.
 */
import type { GameState, GespraechPosten, KlubAbmachung } from "@/lib/data/olyDataTypes";
import { bucheKlubTaten, type KlubTatEintrag } from "@/lib/klub/klub-beziehung";
import { merkeKlubZahlung } from "@/lib/finance/klub-zahlungen";
import { berichtSchluessel, gespraechsGeldBisher, gespraechsGeldSchluessel, wissenProzent } from "@/lib/klub/klub-handel-bewertung";
import { bucheKredit, sageStundungZu, stundungMoeglich } from "@/lib/klub/klub-kredit";
import { gespraechsWoche, klubHandelVon, kuerzeVerlauf, mitHandel, postenText, saisonNr, spielerName, teamName } from "@/lib/klub/klub-handel-lesen";
import { spielSperre } from "@/lib/klub/klub-spiel";
import { fuehreLeiheAus, leiheAusPosten, pruefeLeihe } from "@/lib/leihe/leihe";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { schreibeScoutEintraege, scoutEintraege, scoutTag } from "@/lib/scouting/scout-kraft";
import { scoutSichtStempel } from "@/lib/scouting/scout-wissen";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { isSeasonEndPhase } from "@/lib/season/season-transition-chain";

/** Der Bericht: `nehmer` weiss danach so viel wie `geber` (nie weniger als vorher); er veraltet wie jedes Scouting. */
function gibBericht(gameState: GameState, geber: string, nehmer: string, playerId: string): GameState {
  const prozent = wissenProzent(gameState, geber, playerId);
  if (prozent <= wissenProzent(gameState, nehmer, playerId)) return gameState;
  if (scoutKraftAktivFuer(gameState)) {
    const karte = new Map(scoutEintraege(gameState, nehmer));
    karte.set(playerId, { prozent, tag: scoutTag(gameState), folge: scoutEintraege(gameState, geber).get(playerId)?.folge ?? "" });
    return schreibeScoutEintraege(gameState, new Map([[nehmer, karte]]));
  }
  const alt = gameState.seasonState.scoutIntelByTeamId?.[nehmer] ?? [];
  const jetzt = new Date(0).toISOString();
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      scoutIntelByTeamId: {
        ...gameState.seasonState.scoutIntelByTeamId,
        [nehmer]: [...alt, { playerId, teamId: nehmer, seasonId: gameState.season.id, source: "auftrag", certainty: prozent, startedAt: jetzt, lastTickAt: null, ticksCompleted: 0, ...scoutSichtStempel(gameState) }],
      },
    },
  };
}

function bisSaisonFuer(gameState: GameState, art: KlubAbmachung["art"]): number {
  const imSommer = isSeasonEndPhase(gameState.gamePhase) || kalenderFuer(gameState)?.aktuell.art === "postseason";
  return saisonNr(gameState) + (imSommer ? 1 : 0) + (art === "vorkaufsrecht" ? 1 : 0);
}

/** `gebe` legt `ich` hin, `bekomme` legt `gegen` hin. Der Vorschlag ist geprüft und angenommen. */
export function schliesseAb(gameState: GameState, ich: string, gegen: string, gebe: GespraechPosten[], bekomme: GespraechPosten[], opt: { ohneTaten?: boolean } = {}): GameState {
  let stand = gameState;
  const saison = saisonNr(stand);
  const woche = gespraechsWoche(stand);
  const nummer = Math.max(klubHandelVon(stand).laufNr ?? 0, klubHandelVon(stand).verlauf.length) + 1;
  const id = (art: string, i: number) => `${art}-${stand.season.id}-${nummer}-${i}`;
  const vorher = (stand.seasonState.angebote ?? []).map((a) => a.id);
  const abmachungen: KlubAbmachung[] = [];
  const gefallen = [...klubHandelVon(stand).gefallen];
  const berichte = [...klubHandelVon(stand).berichte];
  const taten: KlubTatEintrag[] = [];
  let geld = 0; // von `ich` an `gegen`
  const zeilen = [...gebe.map((p) => ({ p, von: ich, an: gegen })), ...bekomme.map((p) => ({ p, von: gegen, an: ich }))];
  // KM8: Kredit und Stundung zuerst. Gehen sie heute nicht mehr, passiert nichts von allem.
  for (const { p, von, an } of zeilen) {
    if (p.art === "kredit") {
      const zugaben = zeilen.filter((z) => z.von === an).map((z) => z.p);
      const gebucht = bucheKredit(stand, { geber: von, nehmer: an, betrag: p.betrag, laufzeit: p.laufzeit, zugaben, zugesagterZins: p.zins });
      if (!gebucht) return gameState;
      stand = gebucht;
    } else if (p.art === "leihe") {
      // Im Paket steckt die Gebühr in den anderen Posten.
      const b = { ...leiheAusPosten(von, an, p), ...(zeilen.length > 1 ? { gebuehr: 0 } : {}) };
      if (pruefeLeihe(stand, b)) return gameState;
      stand = fuehreLeiheAus(stand, b);
    } else if (p.art === "freundschaftsspiel") {
      if (spielSperre(stand, von, an)) return gameState;
      const h = klubHandelVon(stand);
      stand = mitHandel(stand, { ...h, spiele: [...(h.spiele ?? []), { id: id("spiel", 0), seasonId: stand.season.id, a: von, b: an, status: "vereinbart" }] });
    } else if (p.art === "stundung") {
      if (!stundungMoeglich(stand, p.loanId, von, an)) return gameState;
      stand = sageStundungZu(stand, p.loanId);
    }
  }

  zeilen.forEach(({ p, von, an }, i) => {
    switch (p.art) {
      case "geld":
        geld += von === ich ? p.betrag : -p.betrag;
        break;
      case "bericht":
        stand = gibBericht(stand, von, an, p.playerId);
        berichte.push(berichtSchluessel(stand, von, an, p.playerId));
        break;
      case "nicht_abwerben":
      case "vorkaufsrecht":
      case "nicht_bieten":
        abmachungen.push({
          id: id("abmachung", i),
          art: p.art,
          geberTeamId: von,
          nehmerTeamId: an,
          ...(p.art === "nicht_abwerben" ? {} : { playerId: p.playerId }),
          seasonNr: saison,
          bisSaison: bisSaisonFuer(stand, p.art),
          status: "laeuft",
          vorher,
        });
        break;
      case "schuetzenhilfe":
        abmachungen.push({ id: id("abmachung", i), art: p.art, geberTeamId: von, nehmerTeamId: an, matchdayId: p.matchdayId, rivaleTeamId: p.rivaleTeamId, seasonNr: saisonNr(stand), bisSaison: saisonNr(stand), status: "laeuft", vorher });
        break;
      case "gefallen":
        gefallen.push({ id: id("gefallen", i), schuldnerTeamId: von, glaeubigerTeamId: an, groesse: p.groesse, seasonNr: saison, bisSaison: saison + 2, status: "offen" });
        break;
      case "einloesen": {
        // Wer die Zeile hinlegt, ist der Gläubiger: er löst ein, der andere liefert.
        const k = gefallen.findIndex((g) => g.id === p.gefallenId && g.status === "offen");
        if (k >= 0) gefallen[k] = { ...gefallen[k]!, status: "eingeloest" };
        if (von === gegen) taten.push({ id: `getan:${p.gefallenId}`, tat: "gefallen_getan", werTeamId: gegen, gegenTeamId: ich });
        break;
      }
    }
  });

  let gespraechsGeld = klubHandelVon(stand).gespraechsGeld;
  if (geld !== 0) {
    const [zahler, empfaenger] = geld > 0 ? [ich, gegen] : [gegen, ich];
    const betrag = Math.round(Math.abs(geld) * 100) / 100;
    stand = merkeKlubZahlung(stand, { vonTeamId: zahler, anTeamId: empfaenger, betrag, art: "gespraech" });
    gespraechsGeld = {
      ...Object.fromEntries(Object.entries(gespraechsGeld ?? {}).filter(([k]) => k.startsWith(`${saison}:`))),
      [gespraechsGeldSchluessel(stand, empfaenger)]: Math.round((gespraechsGeldBisher(stand, empfaenger) + betrag) * 100) / 100,
    };
    stand = { ...stand, teams: stand.teams.map((t) => (t.teamId === ich ? { ...t, cash: Math.round((t.cash - geld) * 100) / 100 } : t.teamId === gegen ? { ...t, cash: Math.round((t.cash + geld) * 100) / 100 } : t)) };
  }
  const titel = (liste: GespraechPosten[]) => (liste.length ? liste.map((p) => postenText(stand, p).titel).join(", ") : "Zins und Raten");
  // Leihe und Freundschaftsspiel sind je eine einzelne Zeile: ein Satz ohne Gegenseite.
  const allein = gebe.length + bekomme.length === 1 ? [...gebe, ...bekomme].find((p) => p.art === "leihe" || p.art === "freundschaftsspiel") : undefined;
  const [verleiher, ausleiher] = gebe.includes(allein!) ? [ich, gegen] : [gegen, ich];
  const satz =
    allein?.art === "leihe"
      ? `${teamName(stand, verleiher)} verleiht ${spielerName(stand, allein.playerId)} an ${teamName(stand, ausleiher)}.`
      : allein
        ? `${teamName(stand, ich)} und ${teamName(stand, gegen)} spielen vor der Saison ein Freundschaftsspiel.`
        : !gebe.length && bekomme.length === 1 && bekomme[0]!.art === "nicht_abwerben"
          ? `${teamName(stand, ich)} und ${teamName(stand, gegen)} werben diese Saison nicht beim anderen ab.`
        : `${teamName(stand, ich)} gibt ${titel(gebe)}; ${teamName(stand, gegen)} gibt ${titel(bekomme)}.`;
  const handel = klubHandelVon(stand);
  stand = mitHandel(stand, {
    ...handel,
    abmachungen: [...handel.abmachungen, ...abmachungen],
    gefallen,
    berichte: [...new Set(berichte)],
    ...(gespraechsGeld ? { gespraechsGeld } : {}),
    gespraeche: { ...handel.gespraeche, [`${ich}>${gegen}`]: { woche, punkte: handel.gespraeche[`${ich}>${gegen}`]?.punkte ?? 5, zu: "einig" } },
    laufNr: nummer,
    verlauf: kuerzeVerlauf(stand, [...handel.verlauf, { id: id("handschlag", 0), seasonNr: saison, woche, a: ich, b: gegen, satz }]),
  });
  const schluessel = id("handschlag", 0);
  // Gutes Geschäft zählt wie ein Wechsel nach seiner Größe (Kleinstgeschäfte kaum): Geld plus 5 C je Abmachung, sonst kauft man sich mit Kleinkram Freundschaft.
  const betrag = Math.abs(geld) + 5 * abmachungen.length;
  taten.push({ id: `gespraech:${schluessel}:g`, tat: "handschlag", werTeamId: gegen, gegenTeamId: ich, betrag });
  taten.push({ id: `gespraech:${schluessel}:i`, tat: "handschlag", werTeamId: ich, gegenTeamId: gegen, betrag });
  // Eine Leihe oder ein Spiel allein ist kein „Geschäft per Handschlag“: sonst machte man sich damit billig Freunde.
  return opt.ohneTaten || allein ? stand : bucheKlubTaten(stand, taten);
}
