/**
 * KLUB-HANDEL FOLGEN (KM5): Fristen, gebrochene Zusagen, Vorkaufsrecht und die Anrufe der KI-Klubs.
 * Läuft nach den Angebots-Vorgängen (`verwalteAngebote`), rein und idempotent. `legeAn` kommt vom Aufrufer (kein Importkreis).
 */
import type { AngebotVorgangRecord, GameState, GespraechPosten, KlubAbmachung, KlubAnruf } from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { bucheKlubTaten, istKiTeam, KLUB_GEDAECHTNIS_ZAHLEN, klubStartwert, klubWert, mitBremse } from "@/lib/klub/klub-beziehung";
import { berichtSchonGegeben, berichtWert, gedaempftesGeld, gespraechsGeldBisher, KLUB_HANDEL_ZAHLEN, kiFreiesGeld, klubGewichte, postenWert, stimmungGegen, visierte, wissenProzent } from "@/lib/klub/klub-handel-bewertung";
import {
  KLUB_ANRUF,
  wochenNr,
  gespraechsWoche,
  interesseStufe,
  kiGehtMit,
  klubHandelVon,
  laufendeAbmachungen,
  mitHandel,
  offeneGefallen,
  saisonNr,
  spielerName,
  teamName,
  zusagenVoll,
} from "@/lib/klub/klub-handel-lesen";
import { kreditAnrufEntwurf, stundungAnrufEntwurf } from "@/lib/klub/klub-kredit";
import { klubAbmachungenAktivFuer } from "@/lib/resolve/klub-abmachungen";
import { klubGespraechAktivFuer } from "@/lib/resolve/klub-gespraech";
import { klubPaketAktivFuer } from "@/lib/resolve/klub-paket";
import { schuetzenhilfeZiele, wortGehalten } from "@/lib/klub/klub-schuetzenhilfe";
import { kreditGespraechAktivFuer } from "@/lib/resolve/kredit-gespraech";

export type LegeGebotAn = (gameState: GameState, input: { kaeuferTeamId: string; playerId: string; betrag: number; anbieterart: "ki" }) => { ok: true; gameState: GameState } | { ok: false };

export { KLUB_ANRUF };

const inKraft = (status: AngebotVorgangRecord["status"]) => status === "angenommen" || status === "ausgefuehrt";

/** Ein Bruch: Zusage tot, Klub und Manager merken es sich, die Freunde des Opfers auch. */
export function bucheWortbruch(gameState: GameState, abmachung: KlubAbmachung, taeter: string, opfer: string, playerId: string | null): GameState {
  const handel = klubHandelVon(gameState);
  if (handel.abmachungen.find((a) => a.id === abmachung.id)?.status !== "laeuft") return gameState;
  const satz = `${teamName(gameState, taeter)} hat ${teamName(gameState, opfer)} gegenüber das Wort gebrochen${playerId ? ` (${spielerName(gameState, playerId)})` : ""}.`;
  let stand = mitHandel(gameState, {
    ...handel,
    abmachungen: handel.abmachungen.map((a) => (a.id === abmachung.id ? { ...a, status: "gebrochen" as const, gebrochenVon: taeter } : a)),
    wortbruch: [...handel.wortbruch, { teamId: taeter, beiTeamId: opfer, seasonNr: saisonNr(gameState), satz }],
  });
  const beziehung = { ...(stand.seasonState.klubBeziehung ?? {}) };
  for (const freund of stand.teams) {
    if (freund.teamId === taeter || freund.teamId === opfer || klubWert(stand, freund.teamId, opfer) < 1) continue;
    const key = `${freund.teamId}>${taeter}`;
    beziehung[key] = mitBremse(beziehung[key] ?? klubStartwert(freund.teamId, taeter), -0.5);
  }
  // Bei einem KI-Klub kühlt auch seine Seite ab: nur seine Haltung sieht der Mensch in der Klub-Akte.
  if (istKiTeam(stand, taeter)) {
    const key = `${taeter}>${opfer}`;
    beziehung[key] = mitBremse(beziehung[key] ?? klubStartwert(taeter, opfer), KLUB_GEDAECHTNIS_ZAHLEN.taten.wortbruch.klub);
  }
  stand = { ...stand, seasonState: { ...stand.seasonState, klubBeziehung: beziehung } };
  // Der Gebrochene hat beim Täter einen großen Gefallen gut (für Mensch und KI gleich; unter zwei Menschen redet man selbst).
  if (istKiTeam(stand, taeter) || istKiTeam(stand, opfer)) {
    const h = klubHandelVon(stand);
    const saison = saisonNr(stand);
    stand = mitHandel(stand, { ...h, gefallen: [...h.gefallen, { id: `bruch-gefallen:${abmachung.id}`, schuldnerTeamId: taeter, glaeubigerTeamId: opfer, groesse: "gross", seasonNr: saison, bisSaison: saison + 2, status: "offen" }] });
  }
  return bucheKlubTaten(stand, [{ id: `bruch:${abmachung.id}`, tat: "wortbruch", werTeamId: opfer, gegenTeamId: taeter, playerId }]);
}

function pflegeAbmachungen(gameState: GameState, legeAn: LegeGebotAn): GameState {
  let stand = gameState;
  const saison = saisonNr(stand);
  const woche = gespraechsWoche(stand);
  for (const start of klubHandelVon(stand).abmachungen) {
    let a = start;
    if (a.status !== "laeuft") continue;
    if (a.art === "schuetzenhilfe") {
      // Erst nach dem gewerteten Spieltag wird abgerechnet; ungewertet mit der Saison verfallen.
      const gehalten = a.bisSaison < saison ? true : wortGehalten(stand, a);
      if (gehalten === false) stand = bucheWortbruch(stand, a, a.geberTeamId, a.nehmerTeamId, null);
      else if (gehalten) {
        const handel = klubHandelVon(stand);
        stand = mitHandel(stand, { ...handel, abmachungen: handel.abmachungen.map((x) => (x.id === a.id ? { ...x, status: "beendet" as const } : x)) });
      }
      continue;
    }
    const beendet = a.bisSaison < saison || (a.art === "vorkaufsrecht" && !stand.rosters.some((r) => r.teamId === a.geberTeamId && r.playerId === a.playerId));
    const angebote = (stand.seasonState.angebote ?? []).filter((o) => o.seasonId === stand.season.id && !a.vorher.includes(o.id));
    let bruch: { taeter: string; opfer: string; playerId: string } | null = null;
    for (const o of angebote) {
      if (a.art === "nicht_abwerben") {
        const zwischen = (o.kaeuferTeamId === a.geberTeamId && o.verkaeuferTeamId === a.nehmerTeamId) || (o.kaeuferTeamId === a.nehmerTeamId && o.verkaeuferTeamId === a.geberTeamId);
        if (zwischen) bruch = { taeter: o.kaeuferTeamId, opfer: o.verkaeuferTeamId, playerId: o.playerId };
      } else if (a.art === "nicht_bieten") {
        if (o.kaeuferTeamId === a.geberTeamId && o.playerId === a.playerId) bruch = { taeter: a.geberTeamId, opfer: a.nehmerTeamId, playerId: o.playerId };
      } else if (o.verkaeuferTeamId === a.geberTeamId && o.playerId === a.playerId && o.kaeuferTeamId !== a.nehmerTeamId && inKraft(o.status)) {
        const frei = istKiTeam(stand, a.nehmerTeamId) ? a.gemeldet?.[o.id] === "frei" || !kiGehtMit(stand, a) : (a.gemeldet?.[o.id] ?? woche) !== woche;
        if (!frei) bruch = { taeter: a.geberTeamId, opfer: a.nehmerTeamId, playerId: o.playerId };
      }
      if (bruch) break;
    }
    if (bruch) {
      stand = bucheWortbruch(stand, a, bruch.taeter, bruch.opfer, bruch.playerId);
      continue;
    }
    if (beendet) {
      const handel = klubHandelVon(stand);
      stand = mitHandel(stand, { ...handel, abmachungen: handel.abmachungen.map((x) => (x.id === a.id ? { ...x, status: "beendet" as const } : x)) });
      continue;
    }
    if (a.art !== "vorkaufsrecht") continue;
    // Fremde Gebote dem Berechtigten melden; ein KI-Berechtigter geht gleich mit, wenn er den Spieler will.
    for (const o of angebote) {
      if (o.verkaeuferTeamId !== a.geberTeamId || o.playerId !== a.playerId || o.kaeuferTeamId === a.nehmerTeamId || o.status !== "offen" || a.gemeldet?.[o.id]) continue;
      let marke = woche;
      if (istKiTeam(stand, a.nehmerTeamId)) {
        if (!kiGehtMit(stand, a)) continue;
        const bietetSchon = angebote.some((x) => x.kaeuferTeamId === a.nehmerTeamId && x.playerId === a.playerId && x.status !== "abgelehnt");
        if (!bietetSchon) {
          const gebot = legeAn(stand, { kaeuferTeamId: a.nehmerTeamId, playerId: a.playerId!, betrag: o.betrag, anbieterart: "ki" });
          if (gebot.ok) stand = gebot.gameState;
          else marke = "frei";
        }
      }
      a = { ...a, gemeldet: { ...a.gemeldet, [o.id]: marke } };
      const handel = klubHandelVon(stand);
      stand = mitHandel(stand, { ...handel, abmachungen: handel.abmachungen.map((x) => (x.id === a.id ? a : x)) });
    }
  }
  return stand;
}

/** Menschen-Teams, bei denen ein Anruf landen darf (nicht an die KI abgegeben). */
export function menschenTeams(gameState: GameState): string[] {
  return gameState.teams
    .filter((t) => !istKiTeam(gameState, t.teamId) && !isBereichDelegiert(getTeamControlSettings(gameState, t.teamId), "transfers"))
    .map((t) => t.teamId);
}

type AnrufEntwurf = { gebe: GespraechPosten[]; bekomme: GespraechPosten[]; satz: string };

const halbeAb = (w: number) => Math.floor(w * 2) / 2;

/** Was `ki` von `mensch` wollen könnte, nach Dringlichkeit; `null`, wenn es keinen guten Grund gibt. */
export function kiAnrufEntwurf(gameState: GameState, ki: string, mensch: string): AnrufEntwurf | null {
  if (stimmungGegen(gameState, ki, mensch) <= -4) return null;
  const gefallen = offeneGefallen(gameState, mensch, ki);
  const gewicht = klubGewichte(gameState, ki);
  const geldFuer = (nutzen: number): GespraechPosten | null => {
    // Dieselbe Geldbremse wie am Tisch: wer schon viel verdient hat, bekommt auch am Telefon weniger.
    const betrag = halbeAb(Math.min(gedaempftesGeld(nutzen / gewicht.geld, gespraechsGeldBisher(gameState, mensch)) * 0.9, kiFreiesGeld(gameState, ki)));
    return betrag >= 0.5 ? { art: "geld", betrag } : null;
  };
  // Spieler, die der Klub will und die der Mensch deutlich besser kennt.
  const gesucht = () =>
    gameState.rosters
      .filter((r) => r.teamId !== ki && r.teamId !== mensch && interesseStufe(gameState, ki, r.playerId) >= 2)
      .map((r) => r.playerId)
      .filter((id) => wissenProzent(gameState, mensch, id) - wissenProzent(gameState, ki, id) >= 30 && !berichtSchonGegeben(gameState, mensch, ki, id))
      .sort((a, b) => berichtWert(gameState, mensch, ki, b) - berichtWert(gameState, mensch, ki, a))[0];

  const abwerbenGeht = !zusagenVoll(gameState, mensch, "nicht_abwerben", KLUB_HANDEL_ZAHLEN.zusagenMax) && !zusagenVoll(gameState, ki, "nicht_abwerben", KLUB_HANDEL_ZAHLEN.zusagenMax);
  // 1. Er hat etwas gut und löst es ein.
  const offen = gefallen.schuldig[0];
  if (offen) {
    if (offen.groesse === "klein") {
      const id = gesucht();
      if (id) return { gebe: [{ art: "bericht", playerId: id }], bekomme: [{ art: "einloesen", gefallenId: offen.id }], satz: `Du schuldest mir noch etwas. Was weißt du über ${spielerName(gameState, id)}?` };
    } else if (klubPaketAktivFuer(gameState)) {
      const ziel = schuetzenhilfeZiele(gameState, mensch, ki)[0];
      if (ziel) return { gebe: [ziel], bekomme: [{ art: "einloesen", gefallenId: offen.id }], satz: `Du schuldest mir noch etwas. Leg gegen ${teamName(gameState, ziel.rivaleTeamId)} deine beste Karte.` };
    } else if (!abwerbenGeht) {
      // Obergrenze erreicht: der Gefallen bleibt liegen.
    } else if (!laufendeAbmachungen(gameState, mensch, ki).some((a) => a.art === "nicht_abwerben")) {
      return { gebe: [{ art: "nicht_abwerben" }], bekomme: [{ art: "einloesen", gefallenId: offen.id }], satz: "Du schuldest mir noch etwas. Lass diese Saison die Finger von meinen Leuten." };
    }
  }
  const abgemacht = (art: KlubAbmachung["art"], playerId?: string) => laufendeAbmachungen(gameState, mensch, ki).some((a) => a.art === art && (!playerId || a.playerId === playerId));
  // 2. Er will einen Spieler des Menschen im Auge behalten: Vorkaufsrecht gegen Geld oder einen Gefallen von ihm.
  const wunsch = gameState.rosters.find((r) => r.teamId === mensch && interesseStufe(gameState, ki, r.playerId) >= 2 && !abgemacht("vorkaufsrecht", r.playerId));
  if (wunsch) {
    const posten: GespraechPosten = { art: "vorkaufsrecht", playerId: wunsch.playerId };
    const nutzen = postenWert(gameState, mensch, ki, posten, "gebe").nutzen;
    const lohn = geldFuer(nutzen) ?? (gefallen.gut.length < 2 && nutzen >= 1.5 * gewicht.gefallen ? ({ art: "gefallen", groesse: "klein" } as const) : null);
    if (lohn) return { gebe: [posten], bekomme: [lohn], satz: `${spielerName(gameState, wunsch.playerId)} gefällt mir. Sag mir Bescheid, bevor du jemand anderem zusagst.` };
  }
  // 3. Der Mensch bietet gerade um seine Leute: Burgfrieden.
  const bietet = (gameState.seasonState.angebote ?? []).some((o) => o.seasonId === gameState.season.id && o.kaeuferTeamId === mensch && o.verkaeuferTeamId === ki && (o.status === "offen" || o.status === "gegenforderung"));
  if (abwerbenGeht && !bietet && visierte(gameState, mensch, ki).length >= 2 && !abgemacht("nicht_abwerben") && gefallen.gut.length < 2) {
    return { gebe: [{ art: "nicht_abwerben" }], bekomme: [{ art: "gefallen", groesse: "klein" }], satz: "Ich sehe, wie oft ihr meine Leute beobachtet. Lasst uns einander in Ruhe lassen." };
  }
  const id = gesucht();
  // 3b. Berichtstausch: er legt selbst einen Bericht hin, den ich nicht habe (Stempel `klubAbmachungen`).
  if (id && klubAbmachungenAktivFuer(gameState)) {
    const meineWunschliste = new Set((gameState.seasonState.transferWishlist ?? []).filter((z) => z.teamId === mensch).map((z) => z.playerId));
    const seins = gameState.rosters.find(
      (r) => r.teamId !== ki && r.teamId !== mensch && meineWunschliste.has(r.playerId) && wissenProzent(gameState, ki, r.playerId) - wissenProzent(gameState, mensch, r.playerId) >= 30 && !berichtSchonGegeben(gameState, ki, mensch, r.playerId),
    );
    // Nur, wenn mein Bericht ihm mindestens so viel bringt, wie ihn seiner kostet.
    if (seins && berichtWert(gameState, mensch, ki, id) * gewicht.bericht >= postenWert(gameState, mensch, ki, { art: "bericht", playerId: seins.playerId }, "bekomme").kosten) {
      return { gebe: [{ art: "bericht", playerId: id }], bekomme: [{ art: "bericht", playerId: seins.playerId }], satz: `Tauschen wir: dein Bericht über ${spielerName(gameState, id)} gegen unseren über ${spielerName(gameState, seins.playerId)}.` };
    }
  }
  // 4. Er sucht Wissen und hat Geld.
  if (id) {
    const lohn = geldFuer(berichtWert(gameState, mensch, ki, id) * gewicht.bericht);
    if (lohn) return { gebe: [{ art: "bericht", playerId: id }], bekomme: [lohn], satz: `Ihr kennt ${spielerName(gameState, id)} besser als wir. Verkauft mir euren Bericht.` };
  }
  return null;
}

function pflegeAnrufe(gameState: GameState): GameState {
  let stand = gameState;
  const woche = gespraechsWoche(stand);
  const saison = saisonNr(stand);
  const handel = klubHandelVon(stand);
  let anrufe = handel.anrufe.map((a) =>
    a.status === "offen" && (a.seasonNr !== saison || wochenNr(woche) - wochenNr(a.woche) >= KLUB_ANRUF.giltWochen) ? { ...a, status: "verfallen" as const } : a,
  );
  const kredite = kreditGespraechAktivFuer(stand);
  const neuerAnruf = (mensch: string, entwurf: AnrufEntwurf & { vonTeamId: string }, kennung: string): KlubAnruf => ({ id: `${kennung}-${stand.season.id}-${wochenNr(woche)}-${entwurf.vonTeamId}-${mensch}`, anTeamId: mensch, woche, seasonNr: saison, status: "offen", ...entwurf });
  for (const mensch of menschenTeams(stand)) {
    // Stundung zuerst: die Rate wartet nicht auf den Anruf-Abstand (höchstens ein Anruf je Wochenkarte).
    if (kredite && !anrufe.some((a) => a.anTeamId === mensch && a.seasonNr === saison && a.woche === woche)) {
      const stundung = stundungAnrufEntwurf(stand, mensch, anrufe);
      if (stundung) anrufe = [...anrufe, neuerAnruf(mensch, stundung, "stundung")];
    }
    const bisher = anrufe.filter((a) => a.anTeamId === mensch && a.seasonNr === saison && istKiTeam(stand, a.vonTeamId));
    if (bisher.length >= KLUB_ANRUF.jeSaison) continue;
    if (anrufe.some((a) => a.anTeamId === mensch && (a.status === "offen" || (a.seasonNr === saison && wochenNr(woche) - wochenNr(a.woche) < KLUB_ANRUF.abstandWochen)))) continue;
    const kredit = kredite ? kreditAnrufEntwurf(stand, mensch, anrufe, saison) : null;
    if (kredit) {
      anrufe = [...anrufe, neuerAnruf(mensch, kredit, "anruf")];
      continue;
    }
    // Feste, aber wechselnde Reihenfolge je Woche.
    const reihe = stand.teams
      .filter((t) => istKiTeam(stand, t.teamId))
      .map((t) => ({ id: t.teamId, los: [...`${woche}|${mensch}|${t.teamId}`].reduce((h, z) => Math.imul(h ^ z.charCodeAt(0), 16777619) >>> 0, 2166136261) }))
      .sort((a, b) => a.los - b.los);
    for (const { id: ki } of reihe) {
      if (bisher.some((a) => a.vonTeamId === ki)) continue;
      const entwurf = kiAnrufEntwurf(stand, ki, mensch);
      if (!entwurf) continue;
      const neu: KlubAnruf = { id: `anruf-${stand.season.id}-${wochenNr(woche)}-${ki}-${mensch}`, vonTeamId: ki, anTeamId: mensch, woche, seasonNr: saison, status: "offen", ...entwurf };
      anrufe = [...anrufe, neu];
      break;
    }
  }
  const geaendert = anrufe.length !== handel.anrufe.length || anrufe.some((a, i) => a !== handel.anrufe[i]);
  return geaendert ? mitHandel(stand, { ...handel, anrufe: anrufe.slice(-40) }) : stand;
}

export function klubHandelFortschreiben(gameState: GameState, opt: { abschluss: boolean; legeAn: LegeGebotAn }): GameState {
  if (!klubGespraechAktivFuer(gameState)) return gameState;
  const stand = pflegeAbmachungen(gameState, opt.legeAn);
  return opt.abschluss ? pflegeAnrufe(stand) : stand;
}
