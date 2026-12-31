/**
 * APRON IN WORTEN: was die Luxussteuer-Linien ein Team kosten oder bringen (nur Anzeige).
 *
 * Chris (19.12.): „1st und 2nd apron sollten bei den finanzen oder den teams auch sichtbar sein, was
 * es die teams kostet oder ihnen bringt."
 *
 * Hier wird NICHTS gerechnet. Jede Zahl kommt aus `buildApronProjection` (`apron-projection.ts`),
 * also aus derselben Funktion, die am Saisonende die echte Buchung bestimmt. Der Text benutzt nur
 * Abstände (Gehaltsbasis − Linie) und die Sätze der Engine, die der Aufrufer aus `apron-service.ts`
 * hereinreicht. React-frei, damit die Sätze ohne Rendering prüfbar sind.
 */

export type ApronZone = "unter_linie_1" | "zwischen_den_linien" | "ueber_linie_2";

/** Zone aus den beiden Abständen (Gehaltsbasis − Linie), dieselbe Grenze wie im Finanz-Modell. */
export function apronZoneAusAbstand(distanceLine1: number, distanceLine2: number): ApronZone {
  if (distanceLine1 <= 0) return "unter_linie_1";
  if (distanceLine2 <= 0) return "zwischen_den_linien";
  return "ueber_linie_2";
}

function c(wert: number, stellen = 1): string {
  return `${Math.abs(wert).toFixed(stellen).replace(".", ",")} C`;
}

export type ApronKostetBringtEingabe = {
  zone: ApronZone;
  /** Abgabe der Hochrechnung (positiver Betrag). */
  abgabe: number;
  /** Anteil am Topf (0 = kein Empfänger oder leerer Topf). */
  ausgleich: number;
  gedeckelt: boolean;
  gebucht: boolean;
  distanceLine1: number;
  distanceLine2: number;
  line1: number;
  line2: number;
  topf: number;
  zahlerCount: number;
  empfaengerCount: number;
  konjunkturhebel: number;
  /** Deckel als Anteil des Rang-Sponsoranteils (Engine: 0,5). */
  capAnteil: number;
  /** Satz auf den Überschuss zwischen den Linien (Engine: 0,8) und über dem 2nd Apron (1,6). */
  satzZone1: number;
  satzZone2: number;
};

const prozent = (satz: number) => `${Math.round(satz * 100)} %`;

/** Ein bis drei Sätze für das eigene Team: wo es steht, was es zahlt oder bekommt und warum. */
export function apronKostetBringtText(e: ApronKostetBringtEingabe): string {
  const zeit = e.gebucht ? "wurde gebucht" : "wird erwartet";
  if (e.zone === "unter_linie_1") {
    const abstand = c(e.distanceLine1);
    if (e.ausgleich > 0) {
      return `Du bleibst ${abstand} unter dem 1st Apron und bekommst einen gleichen Teil des Topfes: ${c(e.ausgleich)} ${zeit} (Topf ${c(e.topf)}, ${e.zahlerCount} Zahler, ${e.empfaengerCount} Empfänger).`;
    }
    if (e.topf > 0) {
      return `Du bleibst ${abstand} unter dem 1st Apron und bekommst einen gleichen Teil des Topfes, aber der ist klein: ${c(e.topf)} auf ${e.empfaengerCount} Empfänger, dein Anteil liegt unter 0,1 C.`;
    }
    return `Du bleibst ${abstand} unter dem 1st Apron und wärst Empfänger, aber der Topf ist leer, weil niemand zahlt. Bei Zahlern bekämst du einen gleichen Teil.`;
  }
  if (e.abgabe <= 0) {
    const wo = e.zone === "ueber_linie_2" ? `${c(e.distanceLine2)} über dem 2nd Apron` : `${c(e.distanceLine1)} über dem 1st Apron`;
    return `Du bist ${wo}, zahlst aber nichts, weil die Konjunktur der Saison die Abgabe abschaltet. Ein Teil über der Linie bekäme nichts aus dem Topf.`;
  }
  const ueberZone1 = Math.max(0, Math.min(e.distanceLine1, e.line2 - e.line1));
  const ueberZone2 = Math.max(0, e.distanceLine2);
  const teile: string[] = [];
  if (ueberZone1 > 0) teile.push(`${prozent(e.satzZone1)} auf ${c(ueberZone1)} zwischen den Linien`);
  if (ueberZone2 > 0) teile.push(`${prozent(e.satzZone2)} auf ${c(ueberZone2)} über dem 2nd Apron`);
  const rechnung = teile.length > 0 ? ` (${teile.join(" und ")}${e.konjunkturhebel < 0.995 ? `, abgeschwächt auf ${prozent(e.konjunkturhebel)} durch die Konjunktur` : ""})` : "";
  const deckel = e.gedeckelt ? ` Der Deckel greift: höchstens ${prozent(e.capAnteil)} deines Sponsor-Wertungsanteils.` : "";
  return `Du zahlst ${c(e.abgabe)}${rechnung}, ${e.gebucht ? "schon gebucht" : "so wird es erwartet"}. Teams unter dem 1st Apron teilen sich den Topf.${deckel}`;
}

export type ApronKurz = {
  /** Kurztext für die Zelle: Zone in zwei, drei Worten. */
  zone: string;
  /** Rolle in der Hochrechnung. */
  rolle: "zahler" | "empfaenger" | "neutral";
};

/** Kurzbeschriftung unter dem Betrag in „Alle Teams". */
export function apronKurz(input: { distanceLine1: number; distanceLine2: number; abgabe: number; empfaenger: boolean }): ApronKurz {
  const zone = apronZoneAusAbstand(input.distanceLine1, input.distanceLine2);
  const text = zone === "unter_linie_1" ? "unter 1st Apron" : zone === "zwischen_den_linien" ? "1st–2nd Apron" : "über 2nd Apron";
  return { zone: text, rolle: input.abgabe > 0 ? "zahler" : input.empfaenger ? "empfaenger" : "neutral" };
}

/** Hover für „Alle Teams": eine Zeile, die Rolle und Zahl erklärt. */
export function apronHoverText(input: {
  name: string;
  eigen: boolean;
  gehaltsbasis: number;
  line1: number;
  line2: number;
  abgabe: number;
  ausgleich: number;
  empfaenger: boolean;
  gedeckelt: boolean;
}): string {
  const wer = input.eigen ? "Dein Team" : input.name;
  const basis = `Gehaltsbasis ${c(input.gehaltsbasis)} · 1st Apron ${c(input.line1)} · 2nd Apron ${c(input.line2)}.`;
  if (input.abgabe > 0) {
    return `${wer} zahlt hochgerechnet ${c(input.abgabe)} Luxussteuer${input.gedeckelt ? " (gedeckelt)" : ""}. ${basis}`;
  }
  if (input.empfaenger) {
    return input.ausgleich > 0
      ? `${wer} liegt unter dem 1st Apron und bekommt hochgerechnet ${c(input.ausgleich)} aus dem Topf. ${basis}`
      : `${wer} liegt unter dem 1st Apron, der Topf ist aber leer. ${basis}`;
  }
  return `${wer} zahlt und bekommt hochgerechnet nichts. ${basis}`;
}
