/**
 * AUSLANDSANGEBOTE LESEN (T5 bis T7, 19.12.): was das Postfach von einem Angebot zeigt. Leichtgewichtig und ohne Rechenweg (kein
 * Import der Welt, der Kaeufer-Pruefung oder des Verkaufswegs), damit das Postfach im Browser nichts davon mitladen muss. Gebaut werden
 * die Angebote in `lib/schatten/auslands-angebote.ts`; Regel und Stempel in `lib/resolve/auslands-angebote.ts`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { abgangsRegelnAktivFuer } from "@/lib/resolve/abgangs-regeln";
import { AUSLAND_KADER_WARNUNG_UNTER } from "@/lib/schatten/schatten-parameter";
import { lockungsFolge, verweigerungsFolge, wechsellustFaktor } from "@/lib/schatten/auslands-moral";
import type { AuslandsAngebotRecord } from "@/lib/schatten/schatten-typen";

/** Quelle der Postfach-Meldung. */
export const AUSLANDS_ANGEBOT_QUELLE = "auslands_angebot";

const zahl = (wert: number) => (Math.round(wert * 10) / 10).toFixed(1).replace(".", ",");

/** Angebote der laufenden Saison an dieses Team (offene und erledigte). */
export function auslandsAngeboteFuerTeam(gameState: GameState, teamId: string): AuslandsAngebotRecord[] {
  return (gameState.seasonState.auslandsAngebotListe ?? []).filter((a) => a.teamId === teamId && a.seasonId === gameState.season.id);
}

const ENTFALLEN_GRUND: Record<string, string> = {
  fenster_vorbei: "Das Fenster zur Saisonmitte ist vorbei.",
  deckel_liga: "Für dieses Jahr gehen schon genug Spieler ins Ausland.",
  deckel_team: "Dein Team hat dieses Jahr schon einen Spieler ins Ausland abgegeben.",
  deckel_volumen: "Für dieses Jahr ist das Geld aus dem Ausland ausgeschöpft.",
  spieler_nicht_mehr_im_kader: "Der Spieler ist nicht mehr in deinem Kader.",
  kader_zu_klein: "Dein Kader wäre danach zu klein.",
  kaeufer_kasse: "Der Klub kann es sich inzwischen nicht mehr leisten.",
  kaeufer_kappe: "Der Klub hat inzwischen keinen Platz mehr für ihn.",
  kaeufer_kader_voll: "Der Klub hat inzwischen keinen Platz mehr für ihn.",
  kaeufer_passung: "Der Klub sucht inzwischen etwas anderes.",
  kaeufer_gehalt: "Der Klub kann das Gehalt inzwischen nicht mehr zahlen.",
};

/** Warnsatz, wenn der Kader nach diesem Verkauf zu duenn wird (Stempel `abgangsRegeln`); sonst leer. */
export function auslandsKaderWarnung(kaderDanach: number | null | undefined): string {
  return kaderDanach != null && kaderDanach < AUSLAND_KADER_WARNUNG_UNTER
    ? `Achtung: Danach hast du nur noch ${kaderDanach} Spieler.`
    : "";
}

/** Titel und Text der Meldung. Nur Fakten; was ein Wert heisst, steht in der Hover-Erklaerung (`auslandsAngebotHover`). */
export function auslandsAngebotTexte(spielerName: string, a: AuslandsAngebotRecord, kaderDanach?: number | null): { titel: string; text: string } {
  const bedingungen = `${a.kaeuferName} (${a.kontinentName}) ${a.nachgebote ? "legt nach und " : ""}bietet ${zahl(a.betrag)} C für ${spielerName}. ${a.preisRegel === "neu" ? `Der Marktwert liegt bei ${zahl(a.mw)} C.` : `Dein Verkaufswert liegt bei ${zahl(a.vk)} C.`}${a.verkaufsweg?.art === "transferliste" ? ` Er steht auf deiner Transferliste${a.verkaufsweg.wunschpreis != null ? ` (Wunschpreis ${zahl(a.verkaufsweg.wunschpreis)} C)` : ""}.` : a.verkaufsweg?.art === "vermittler" ? ` Dein Spielervermittler hat den Klub gefunden.${a.vermittlerGebuehr ? ` Er bekommt ${zahl(a.vermittlerGebuehr)} C, für dich bleiben ${zahl(a.betrag - a.vermittlerGebuehr)} C.` : ""}` : ""} Gehalt dort ${zahl(a.gehaltDort)} C je Saison, bei dir ${zahl(a.gehaltJetzt)} C.`;
  const warnung = auslandsKaderWarnung(kaderDanach);
  if (a.status === "offen") return { titel: `Angebot aus dem Ausland für ${spielerName}`, text: `${bedingungen} ${warnung}`.trim() };
  const wer = a.entscheidung === "ki" ? "Die KI hat für dein Team" : "Du hast";
  const ausgang =
    a.status === "angenommen"
      ? `${wer} angenommen. Der Wechsel läuft im Fenster zur Saisonmitte. ${warnung}`.trim()
      : a.status === "abgelehnt"
        ? `${wer} abgelehnt. ${spielerName} bleibt.`
        : a.status === "verfallen"
          ? `Unbeantwortet verfallen. ${spielerName} bleibt.`
          : a.status === "vollzogen"
            ? `${spielerName} ist gewechselt. Erlös nach Restgehalt ${zahl(a.erloes ?? a.betrag - a.restgehalt)} C.`
            : `Nicht zustande gekommen. ${ENTFALLEN_GRUND[a.grund ?? ""] ?? ""}`.trim();
  return { titel: `Angebot aus dem Ausland für ${spielerName}`, text: `${bedingungen} ${ausgang}` };
}

/** Was die Hover-Erklaerung und die Kacheln brauchen; steht auch in `targetParams` der Postfach-Meldung. */
export type AuslandsAngebotHoverDaten = {
  spieler: string;
  klub: string;
  betrag: number;
  vk: number;
  /** Stempel `auslandsPreis` "neu": Marktwert und Luecken-Nutzen (Anteil des MW in der Top-6 des Kaeufers) erklaeren den Preis. */
  neuMw?: number;
  neuLuecke?: number;
  restgehalt: number;
  gehaltDort: number;
  gehaltJetzt: number;
  /** Gewollter Verkauf (Transferliste oder Spielervermittler), siehe `AuslandsAngebotRecord.verkaufsweg`. Flach, weil die Postfach-Meldung nur einfache Werte traegt. */
  verkaufsweg?: "transferliste" | "vermittler";
  wunschpreis?: number;
  /** VERKAUFSWEGE: Gebuehr des Spielervermittlers. */
  vermittlerGebuehr?: number;
  /** Moral-Abzug (vor der Streckung) bei Ablehnen und die Lockung, solange es offen ist; 0 = kostet nichts. */
  moralAblehnen: number;
  lockung: number;
  /** Stempel `abgangsRegeln`: Spieler im Kader nach diesem Verkauf, nur gesetzt, solange das Angebot laeuft und es unter die Warngrenze geht. */
  kaderDanach?: number;
};

export function auslandsAngebotHoverDaten(gameState: GameState, a: AuslandsAngebotRecord): AuslandsAngebotHoverDaten {
  const spieler = gameState.players.find((p) => p.id === a.playerId) ?? null;
  const faktor = spieler ? wechsellustFaktor(spieler) : 1;
  const frueher = (gameState.seasonState.auslandsAngebotListe ?? []).filter(
    (x) => x.seasonId === a.seasonId && x.playerId === a.playerId && x.id !== a.id && (x.status === "abgelehnt" || x.status === "verfallen"),
  ).length;
  const laeuft = a.status === "offen" || a.status === "angenommen";
  const kaderDanach = laeuft && abgangsRegelnAktivFuer(gameState) ? gameState.rosters.filter((r) => r.teamId === a.teamId).length - 1 : null;
  return {
    ...(kaderDanach != null && kaderDanach < AUSLAND_KADER_WARNUNG_UNTER ? { kaderDanach } : {}),
    spieler: spieler?.name ?? "Der Spieler",
    klub: a.kaeuferName,
    betrag: a.betrag,
    vk: a.vk,
    ...(a.preisRegel === "neu" ? { neuMw: a.mw, neuLuecke: a.luecke ?? 0 } : {}),
    ...(a.verkaufsweg ? { verkaufsweg: a.verkaufsweg.art } : {}),
    ...(a.verkaufsweg?.wunschpreis != null ? { wunschpreis: a.verkaufsweg.wunschpreis } : {}),
    ...(a.vermittlerGebuehr ? { vermittlerGebuehr: a.vermittlerGebuehr } : {}),
    restgehalt: a.restgehalt,
    gehaltDort: a.gehaltDort,
    gehaltJetzt: a.gehaltJetzt,
    moralAblehnen: verweigerungsFolge(a, faktor, frueher),
    lockung: lockungsFolge(a, faktor),
  };
}

/** Erklaerungen nur als Hover (Chris, 18.12.): warum das Angebot kommt und was Annehmen und Ablehnen bewirken. */
export function auslandsAngebotHover(d: AuslandsAngebotHoverDaten) {
  const aufschlag = d.betrag - d.vk;
  const neu = d.neuMw != null;
  const ueberMw = neu ? d.betrag - (d.neuMw ?? 0) : 0;
  // Seit `geldKreislauf` uebernimmt der Kaeufer den Vertrag: ohne Restgehalt entfaellt der Satz.
  const restSatz = d.restgehalt > 0.005 ? ` Das Restgehalt (${zahl(d.restgehalt)} C) geht wie bei jedem Verkauf ab.` : "";
  const wunsch = d.wunschpreis ?? null;
  const angebot = d.verkaufsweg === "vermittler"
    ? `Dein Spielervermittler verkauft ${d.spieler} an ${d.klub} für ${zahl(d.betrag)} C.${d.vermittlerGebuehr ? ` Davon gehen ${zahl(d.vermittlerGebuehr)} C Gebühr an ihn.` : ""}${restSatz}`
    : d.verkaufsweg
    ? `${d.klub} hat ${d.spieler} auf deiner Transferliste gesehen und bietet ${zahl(d.betrag)} C.${wunsch == null ? " Du hast keinen Preis genannt, der Klub bietet nach seiner Schätzung." : d.betrag + 0.05 >= wunsch ? ` Du hattest ${zahl(wunsch)} C genannt.` : ` Dein Wunschpreis (${zahl(wunsch)} C) ist ihm zu hoch.`}${restSatz}`
    : neu
    ? `${d.klub} zahlt ${zahl(d.betrag)} C. Das ist der Marktwert (${zahl(d.neuMw ?? 0)} C)${ueberMw > 0.05 ? ` plus ${zahl(ueberMw)} C Aufschlag${(d.neuLuecke ?? 0) >= 0.8 ? ", weil ein Spieler wie er im Klub eine Lücke füllt" : ", weil sein Kontinent etwas mehr zahlt. Je höher der Marktwert, desto kleiner der Aufschlag"}` : " ohne Aufschlag"}.${restSatz}`
    : `${d.klub} zahlt ${zahl(d.betrag)} C. Das ist dein Verkaufswert (${zahl(d.vk)} C)${aufschlag > 0.05 ? ` plus ${zahl(aufschlag)} C Aufschlag, weil der Kontinent mehr zahlt` : " ohne Aufschlag"}.${restSatz}`;
  return {
    angebot,
    gehalt: d.gehaltDort > d.gehaltJetzt * 1.25
      ? `${d.spieler} verdient dort ${zahl(d.gehaltDort)} C statt ${zahl(d.gehaltJetzt)} C. So ein Abstand macht ihn wechselwillig: solange das Angebot offen ist, sinkt seine Moral${d.lockung > 0 ? ` um etwa ${zahl(d.lockung)}` : ""}.`
      : `${d.spieler} verdient dort ${zahl(d.gehaltDort)} C statt ${zahl(d.gehaltJetzt)} C. Das lockt ihn nicht, er bleibt auch ohne Wechsel gelassen.`,
    annehmen: `${d.spieler} verlässt dein Team im Fenster zur Saisonmitte (ist es schon offen, sofort). Du bekommst ${zahl(d.betrag - d.restgehalt)} C${d.restgehalt > 0.005 ? " nach Restgehalt" : ""}. ${d.verkaufsweg ? "" : "Pro Team und Jahr geht höchstens ein Spieler ins Ausland."}${d.kaderDanach != null ? ` ${auslandsKaderWarnung(d.kaderDanach)}` : ""}`,
    ablehnen:
      d.moralAblehnen > 0
        ? `${d.spieler} bleibt, ist aber verärgert: seine Moral sinkt um etwa ${zahl(d.moralAblehnen)} und erholt sich über sechs Spieltage. Je ehrgeiziger, desto stärker, je treuer, desto weniger. Ohne Antwort bis zum Fenster gilt es als abgelehnt.`
        : `${d.spieler} bleibt. Er wollte nicht unbedingt weg, das kostet keine Moral. Ohne Antwort bis zum Fenster gilt es als abgelehnt.`,
  };
}

export { zahl as auslandsZahl };
