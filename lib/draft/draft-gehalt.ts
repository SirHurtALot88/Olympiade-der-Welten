/**
 * GEHALT EINES DRAFT-PICKS, gezeigt = gebucht: Brett, „Mein Draft“, Profil und Vorschlagskarten rechnen mit derselben Funktion wie die Buchung
 * (`grundGehaltFuer`, die eine Gehaltsrechnung).
 *
 * Nicht enthalten: der Zuschlag eines Spielers, den das eigene Team kürzlich abgegeben hat (im Start-Draft gibt es den nicht).
 */
export { grundGehaltFuer as draftGehaltFuer } from "@/lib/contracts/grund-gehalt";
