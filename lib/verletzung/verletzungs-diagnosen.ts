/**
 * BENANNTE VERLETZUNGEN (V3, 22.12., Chris: „da fehlen noch beispielhafte Verletzungen, was passieren kann, mit passender Ausfalllänge“).
 *
 * Der Wurf (`verletzungs-wurf.ts`) entscheidet Art, Schwere und Dauer wie bisher; die Liste hier gibt dem Fall nur seinen Namen. Gewählt wird unter den Einträgen derselben Art und Schwere,
 * deren Spanne die gewürfelte Dauer (ohne Reha-Kürzung) enthält, deshalb passt der Name zur Ausfalllänge. Die Liste ändert keine Häufigkeit, keine Schwere und keine Dauer.
 * Ton: Richtung Rugby, ein Stück härter als Fußball (Chris 22.12.).
 *
 * `chronisch` und `leiden` sind reine Daten ohne Wirkung: welche Verletzung später chronisch werden bzw. ein Leiden auslösen kann (Zuordnung aus
 * `/mnt/project-files/spieler-leiden/konzept-21-12.md`, Abschnitt 3). Gelesen werden sie erst von den Leiden-Schritten.
 */
import type { LeidenId } from "@/lib/leiden/leiden-icons";
import type { VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";
import type { VerletzungsSchwere } from "@/lib/verletzung/verletzungs-tabelle";
import type { Ausloeser } from "@/lib/verletzung/verletzungs-vorfaelle";

export type Diagnose = {
  name: string;
  /** Ausfall in Spieltagen (ohne Reha), für den dieser Name passt; liegt immer in der Spanne seiner Schwere. */
  von: number;
  bis: number;
  /** Nur in diesen Disziplinen. Ohne Angabe überall, wo die Art vorkommt. */
  nur?: readonly string[];
  /** Kann später chronisch werden (Rückfälle). Ohne Wirkung. */
  chronisch?: true;
  /** Kann eines dieser Leiden auslösen. Ohne Wirkung. */
  leiden?: readonly LeidenId[];
  /** Disziplinen, für die der Name vorgesehen ist, aber noch nicht gezogen werden darf (der Moment fehlt im Spiel), mit Grund. */
  gesperrt?: Readonly<Record<string, string>>;
  /** Auslöser, wenn die Vorfall-Liste (`verletzungs-vorfaelle.ts`) für die Disziplin keinen nennt. */
  ausloeser?: Ausloeser;
};

type Extra = Omit<Diagnose, "name" | "von" | "bis">;
const d = (name: string, von: number, bis: number, extra: Extra = {}): Diagnose => ({ name, von, bis, ...extra });

const KAMPF = ["tdm", "mini-dm", "battlefield"] as const;
const KONTAKT = ["tdm", "mini-dm", "battlefield", "football", "hockey"] as const;

/** Einsatzverletzungen je Art und Schwere. Leicht dauert immer 1 Spieltag, mittel 2 bis 3, schwer 4 bis 8, sehr schwer 9 bis 16. */
export const DIAGNOSEN: Record<VerletzungsArt, Record<VerletzungsSchwere, readonly Diagnose[]>> = {
  knieband: {
    leicht: [d("Knieprellung", 1, 1), d("Überdehntes Knie", 1, 1), d("Leichte Bänderdehnung am Knie", 1, 1), d("Tritt gegen das Knie", 1, 1, { nur: KONTAKT }), d("Verdrehtes Knie nach der Landung", 1, 1, { nur: ["eiskunstlauf", "climbing", "takeshis-castle", "basketball"] })],
    mittel: [d("Innenbandanriss", 2, 3, { chronisch: true }), d("Außenbanddehnung am Knie", 2, 2), d("Schleimbeutelentzündung am Knie", 2, 3, { chronisch: true }), d("Gequetschte Kniescheibe", 2, 3), d("Meniskusreizung", 3, 3, { chronisch: true })],
    schwer: [
      d("Meniskusriss", 4, 6, { chronisch: true, leiden: ["chronische-schmerzen"] }),
      d("Innenbandriss", 5, 8, { chronisch: true }),
      d("Ausgerenkte Kniescheibe", 4, 8, { chronisch: true, leiden: ["grobmotorik"] }),
      d("Hinterer Kreuzbandanriss", 6, 8, { leiden: ["grobmotorik", "chronische-schmerzen"] }),
      d("Knorpelschaden im Knie", 4, 8, { chronisch: true, leiden: ["chronische-schmerzen"] }),
    ],
    sehr_schwer: [
      d("Kreuzbandriss", 11, 16, { chronisch: true, leiden: ["grobmotorik", "depression"] }),
      d("Patellasehnenriss", 9, 14, { chronisch: true, leiden: ["grobmotorik"] }),
      d("Zertrümmerte Kniescheibe", 9, 12, { leiden: ["chronische-schmerzen", "grobmotorik"] }),
      d("Riss aller Kniebänder", 13, 16, { chronisch: true, leiden: ["grobmotorik", "chronische-schmerzen", "depression"] }),
    ],
  },
  muskelriss: {
    leicht: [d("Zerrung im Oberschenkel", 1, 1), d("Leichte Leistenzerrung", 1, 1), d("Pferdekuss am Oberschenkel", 1, 1), d("Ziehen in der Kniesehne", 1, 1)],
    mittel: [d("Muskelfaserriss", 2, 3, { chronisch: true }), d("Leistenzerrung", 2, 3, { chronisch: true }), d("Wadenzerrung", 2, 2), d("Muskelfaserriss in der Wade", 2, 3), d("Anriss der Oberschenkelrückseite", 3, 3, { chronisch: true })],
    schwer: [d("Muskelbündelriss", 4, 8, { chronisch: true }), d("Adduktorenriss", 4, 6, { chronisch: true }), d("Sehnenanriss am Oberschenkel", 6, 8, { leiden: ["chronische-schmerzen"] }), d("Schwerer Wadenmuskelriss", 4, 7), d("Hüftbeugerriss", 5, 8, { chronisch: true })],
    sehr_schwer: [
      d("Achillessehnenriss", 12, 16, { chronisch: true, leiden: ["grobmotorik", "depression"] }),
      d("Muskelabriss am Oberschenkel", 9, 14, { leiden: ["chronische-schmerzen"] }),
      d("Sehnenausriss am Sitzbein", 10, 16, { chronisch: true, leiden: ["chronische-schmerzen"] }),
      d("Totalriss des Wadenmuskels", 9, 11),
    ],
  },
  schulter: {
    leicht: [d("Schulterprellung", 1, 1), d("Verspannte Schulter", 1, 1), d("Gestauchtes Schlüsselbein", 1, 1), d("Schulter in den Boden gerammt", 1, 1, { nur: KONTAKT })],
    mittel: [d("Schulterzerrung", 2, 3), d("Angerissene Gelenkkapsel", 2, 3, { chronisch: true }), d("Überdehnte Rotatorenmanschette", 2, 3, { chronisch: true }), d("Schleimbeutelentzündung der Schulter", 2, 2)],
    schwer: [
      d("Ausgerenkte Schulter", 4, 7, { chronisch: true }),
      d("Schlüsselbeinbruch", 5, 8),
      d("Schultereckgelenksprengung", 4, 6, { chronisch: true }),
      d("Sehnenanriss in der Schulter", 4, 8, { chronisch: true, leiden: ["chronische-schmerzen"] }),
      d("Gerissene Gelenklippe", 6, 8, { chronisch: true }),
    ],
    sehr_schwer: [
      d("Riss der Rotatorenmanschette", 10, 16, { chronisch: true, leiden: ["chronische-schmerzen"] }),
      d("Zertrümmertes Schultergelenk", 12, 16, { chronisch: true, leiden: ["chronische-schmerzen", "depression"] }),
      d("Oberarmbruch", 9, 13),
      d("Abgerissene Bizepssehne", 9, 12),
    ],
  },
  ruecken: {
    leicht: [d("Hexenschuss", 1, 1, { chronisch: true }), d("Rückenprellung", 1, 1), d("Verrenkter Nacken", 1, 1), d("Überhebung im Kreuz", 1, 1, { nur: ["gewichtheben"] })],
    mittel: [d("Blockierter Wirbel", 2, 3, { chronisch: true }), d("Steißbeinprellung", 2, 3), d("Schleudertrauma", 2, 3, { leiden: ["gleichgewicht"] }), d("Schwere Rückenzerrung", 2, 3)],
    schwer: [
      d("Bandscheibenvorfall", 5, 8, { chronisch: true, leiden: ["chronische-schmerzen", "grobmotorik"] }),
      d("Gebrochener Querfortsatz", 4, 6, { leiden: ["chronische-schmerzen"] }),
      d("Eingeklemmter Nerv im Rücken", 4, 8, { chronisch: true, leiden: ["grobmotorik"] }),
      d("Ausgerenktes Kreuzbein-Gelenk", 4, 7, { chronisch: true }),
    ],
    sehr_schwer: [
      d("Wirbelbruch", 10, 16, { chronisch: true, leiden: ["chronische-schmerzen", "grobmotorik", "depression"] }),
      d("Schwerer Bandscheibenvorfall mit Nervenschaden", 9, 14, { chronisch: true, leiden: ["grobmotorik", "chronische-schmerzen"] }),
      d("Angebrochener Halswirbel", 12, 16, { leiden: ["grobmotorik", "angststoerung"] }),
      d("Gebrochenes Becken", 9, 12, { leiden: ["chronische-schmerzen"] }),
    ],
  },
  kopf: {
    leicht: [d("Brummschädel", 1, 1), d("Platzwunde am Kopf", 1, 1), d("Benommen nach Kopftreffer", 1, 1, { nur: KONTAKT }), d("Kopfstoß auf den Boden", 1, 1), d("Cut über der Stirn", 1, 1)],
    mittel: [
      d("Gehirnerschütterung", 2, 3, { chronisch: true, leiden: ["gleichgewicht", "konzentrationsnebel"] }),
      d("Zeitweise bewusstlos nach Schlag", 3, 3, { leiden: ["konzentrationsnebel"] }),
      d("Prellung am Schläfenbein", 2, 2),
      d("Riss im Trommelfell", 2, 3, { leiden: ["gleichgewicht"] }),
    ],
    schwer: [
      d("Schwere Gehirnerschütterung", 4, 6, { chronisch: true, leiden: ["gleichgewicht", "konzentrationsnebel"] }),
      d("Gehirnprellung", 5, 8, { leiden: ["konzentrationsnebel", "gleichgewicht"] }),
      d("Wiederholte Gehirnerschütterung", 6, 8, { chronisch: true, leiden: ["konzentrationsnebel", "depression"] }),
      d("Gebrochener Schädelknochen ohne Verschiebung", 4, 8, { leiden: ["konzentrationsnebel"] }),
    ],
    sehr_schwer: [
      d("Schädelbruch", 10, 16, { leiden: ["konzentrationsnebel", "gleichgewicht"] }),
      d("Schädel-Hirn-Trauma", 9, 14, { chronisch: true, leiden: ["konzentrationsnebel", "gleichgewicht", "depression"] }),
      d("Hirnblutung", 12, 16, { leiden: ["konzentrationsnebel", "grobmotorik"] }),
      d("Koma nach Kopftreffer", 9, 16, { leiden: ["konzentrationsnebel", "ptbs"] }),
    ],
  },
  rippen_organe: {
    leicht: [d("Rippenprellung", 1, 1), d("Magenschwinger", 1, 1, { nur: KAMPF }), d("Prellung am Brustkorb", 1, 1), d("Luft weggeblieben nach Aufprall", 1, 1), d("Prellung an der Flanke", 1, 1)],
    mittel: [d("Angeknackste Rippe", 2, 3), d("Nierenprellung", 2, 3), d("Brustbeinprellung", 2, 2), d("Rippenknorpelriss", 3, 3, { chronisch: true })],
    schwer: [
      d("Rippenbruch", 4, 6),
      d("Zusammengefallener Lungenflügel", 6, 8, { leiden: ["kreislaufschwaeche"] }),
      d("Leberquetschung", 4, 7),
      d("Stichwunde in die Seite", 4, 8, { nur: KAMPF, leiden: ["ptbs"] }),
      d("Leistenbruch", 4, 6, { nur: ["gewichtheben"] }),
      d("Mehrere gebrochene Rippen", 7, 8, { leiden: ["chronische-schmerzen"] }),
    ],
    sehr_schwer: [
      d("Milzriss", 9, 12, { leiden: ["kreislaufschwaeche"] }),
      d("Innere Blutungen", 9, 14, { leiden: ["kreislaufschwaeche", "ptbs"] }),
      d("Rippenserienbruch", 10, 16, { leiden: ["chronische-schmerzen"] }),
      d("Durchstoßene Lunge", 11, 16, { leiden: ["kreislaufschwaeche", "angststoerung"] }),
    ],
  },
  handsehne: {
    leicht: [d("Verstauchter Finger", 1, 1), d("Gestauchtes Handgelenk", 1, 1), d("Abgeschürfte Handflächen", 1, 1), d("Eingerissener Fingernagel", 1, 1)],
    mittel: [d("Kapselriss am Finger", 2, 3), d("Sehnenscheidenentzündung", 2, 3, { chronisch: true }), d("Ausgekugelter Daumen", 2, 3, { chronisch: true }), d("Verstauchtes Handgelenk", 2, 2)],
    schwer: [
      d("Handgelenkbruch", 5, 8),
      d("Mittelhandbruch", 4, 7),
      d("Ringbandriss am Finger", 4, 8, { nur: ["climbing"], chronisch: true }),
      d("Sehnenanriss in der Hand", 4, 8, { chronisch: true, leiden: ["feinmotorik"] }),
      d("Gebrochenes Kahnbein", 6, 8, { chronisch: true }),
    ],
    sehr_schwer: [
      d("Handsehnenriss", 9, 14, { leiden: ["feinmotorik"] }),
      d("Zertrümmerte Hand", 11, 16, { leiden: ["feinmotorik", "depression"] }),
      d("Durchtrennte Sehnen an der Hand", 9, 16, { leiden: ["feinmotorik"] }),
      d("Abgetrenntes Fingerglied", 9, 11, { nur: ["fechten", ...KAMPF], leiden: ["feinmotorik", "ptbs"] }),
    ],
  },
  auge: {
    leicht: [d("Blaues Auge", 1, 1), d("Fremdkörper im Auge", 1, 1), d("Aufgeplatzte Augenbraue", 1, 1), d("Gereizte Augen nach Dauerblick", 1, 1, { nur: ["i-spy", "speed-schach"] })],
    mittel: [d("Hornhautverletzung", 2, 3), d("Augapfelprellung", 2, 3, { leiden: ["sehschwaeche"] }), d("Zugeschwollenes Auge", 2, 2), d("Bindehautriss", 2, 3)],
    schwer: [
      d("Netzhautanriss", 4, 8, { leiden: ["sehschwaeche"] }),
      d("Augenhöhlenbruch", 4, 8, { leiden: ["sehschwaeche"] }),
      d("Einblutung im Augapfel", 4, 6, { leiden: ["sehschwaeche"] }),
      d("Verätztes Auge", 5, 8, { leiden: ["sehschwaeche"] }),
    ],
    sehr_schwer: [
      d("Netzhautablösung", 9, 16, { chronisch: true, leiden: ["sehschwaeche"] }),
      d("Durchstochenes Auge", 12, 16, { leiden: ["sehschwaeche", "ptbs"] }),
      d("Zertrümmerte Augenhöhle", 9, 13, { leiden: ["sehschwaeche"] }),
      d("Sehnervschaden", 10, 16, { leiden: ["sehschwaeche", "depression"] }),
    ],
  },
  trauma: {
    leicht: [d("Schreckmoment mit Zittern", 1, 1), d("Nervenflattern", 1, 1), d("Blackout unter Druck", 1, 1), d("Filmriss nach Schock", 1, 1)],
    mittel: [
      d("Panikattacken", 2, 3, { chronisch: true, leiden: ["angststoerung"] }),
      d("Schlaflosigkeit nach dem Einsatz", 2, 3, { leiden: ["ptbs"] }),
      d("Nervliche Überreizung", 2, 3),
      d("Blockade im Kopf", 2, 3, { leiden: ["angststoerung"] }),
    ],
    schwer: [
      d("Akute Belastungsstörung", 4, 8, { leiden: ["ptbs", "angststoerung"] }),
      d("Nervenzusammenbruch", 4, 7, { leiden: ["angststoerung", "depression"] }),
      d("Schock mit Sprachverlust", 4, 8, { leiden: ["ptbs", "abschottung"] }),
      d("Flashbacks nach dem Gemetzel", 5, 8, { nur: KAMPF, chronisch: true, leiden: ["ptbs"] }),
    ],
    sehr_schwer: [
      d("Schwerer seelischer Zusammenbruch", 9, 16, { leiden: ["depression", "abschottung"] }),
      d("Kampftrauma", 9, 16, { nur: [...KAMPF, "breaking"], chronisch: true, leiden: ["ptbs", "abschottung"] }),
      d("Totale Versagensangst", 9, 12, { chronisch: true, leiden: ["angststoerung", "depression"] }),
      d("Psychotische Episode", 11, 16, { leiden: ["depression", "konzentrationsnebel"] }),
    ],
  },
  gesicht: {
    leicht: [d("Aufgeplatzte Lippe", 1, 1), d("Kratzer quer übers Gesicht", 1, 1), d("Nasenbluten mit Prellung", 1, 1), d("Blumenkohlohr", 1, 1, { nur: KONTAKT })],
    mittel: [d("Nasenbruch", 2, 3), d("Tiefe Schnittwunde im Gesicht", 2, 3), d("Ausgeschlagene Zähne", 2, 2), d("Gerissenes Ohr", 2, 3)],
    schwer: [
      d("Jochbeinbruch", 4, 7),
      d("Unterkieferbruch", 5, 8),
      d("Stirnhöhlenbruch", 4, 8, { leiden: ["konzentrationsnebel"] }),
      d("Zerschnittenes Gesicht mit bleibenden Narben", 4, 6, { leiden: ["abschottung"] }),
    ],
    sehr_schwer: [
      d("Zertrümmerter Kiefer", 10, 16, { leiden: ["abschottung", "chronische-schmerzen"] }),
      d("Schwere Gesichtsverbrennung", 9, 14, { leiden: ["abschottung", "depression"] }),
      d("Mittelgesichtsbruch", 9, 12, { leiden: ["abschottung"] }),
      d("Entstellende Gesichtswunde", 12, 16, { leiden: ["abschottung", "depression"] }),
    ],
  },
  folterfolge: {
    leicht: [d("Blutergüsse am ganzen Körper", 1, 1), d("Schürf- und Brandwunden", 1, 1), d("Striemen auf dem Rücken", 1, 1), d("Würgemale am Hals", 1, 1)],
    mittel: [d("Gebrochene Finger", 2, 3, { leiden: ["feinmotorik"] }), d("Tiefe Schnittwunden", 2, 3), d("Ausgekugelte Gelenke", 2, 3, { chronisch: true }), d("Verbrühte Haut", 2, 3)],
    schwer: [
      d("Verbrennungen zweiten Grades", 4, 7),
      d("Nervenquetschung", 4, 8, { leiden: ["grobmotorik", "feinmotorik"] }),
      d("Zertrümmerte Zehen", 4, 6),
      d("Überstreckte Gelenke nach der Streckbank", 5, 8, { chronisch: true, leiden: ["chronische-schmerzen", "ptbs"] }),
    ],
    sehr_schwer: [
      d("Verbrennungen dritten Grades", 10, 16, { leiden: ["chronische-schmerzen", "ptbs"] }),
      d("Schwerer Nervenschaden", 9, 16, { chronisch: true, leiden: ["grobmotorik", "feinmotorik"] }),
      d("Gebrochene Gliedmaßen an beiden Seiten", 12, 16, { leiden: ["ptbs", "depression"] }),
      d("Schockschaden nach Dauerqual", 9, 12, { leiden: ["ptbs", "abschottung"] }),
    ],
  },
  magen: {
    leicht: [d("Verdorbener Magen", 1, 1), d("Sodbrennen mit Krämpfen", 1, 1), d("Schluckauf-Anfall ohne Ende", 1, 1), d("Überfressen", 1, 1)],
    mittel: [d("Magenschleimhautentzündung", 2, 3, { chronisch: true }), d("Lebensmittelvergiftung", 2, 3), d("Gallenkolik", 2, 3, { chronisch: true }), d("Angerissene Speiseröhre", 3, 3)],
    schwer: [
      d("Magengeschwür", 4, 8, { chronisch: true, leiden: ["chronische-schmerzen"] }),
      d("Schwere Vergiftung", 4, 6, { leiden: ["kreislaufschwaeche"] }),
      d("Bauchspeicheldrüsenentzündung", 5, 8, { chronisch: true, leiden: ["kreislaufschwaeche"] }),
      d("Magenriss", 6, 8),
    ],
    sehr_schwer: [
      d("Magendurchbruch", 9, 16, { leiden: ["chronische-schmerzen"] }),
      d("Darmverschluss", 9, 12),
      d("Organversagen nach Überfressen", 12, 16, { leiden: ["kreislaufschwaeche", "depression"] }),
      d("Vergiftung mit Leberschaden", 9, 14, { leiden: ["kreislaufschwaeche"] }),
    ],
  },
  fuss: {
    leicht: [d("Umgeknickter Knöchel", 1, 1), d("Geprellter Knöchel", 1, 1), d("Geprellter Zeh", 1, 1), d("Prellung am Fußrücken", 1, 1)],
    mittel: [
      d("Bänderdehnung im Sprunggelenk", 2, 3, { chronisch: true }),
      d("Verstauchtes Sprunggelenk", 2, 2),
      d("Angebrochener Zeh", 2, 3),
      d("Gereizte Achillessehne", 2, 3, { chronisch: true }),
      d("Durchstochener Fuß", 2, 3, { nur: ["tdm"], gesperrt: { "mini-dm": "Stachelfeld noch nicht gebaut" }, ausloeser: "falle" }),
      d("Gequetschter Fuß", 2, 3, { nur: ["gewichtheben", "battlefield"] }),
    ],
    schwer: [
      d("Bänderriss im Sprunggelenk", 4, 7, { chronisch: true }),
      d("Schienbeinbruch", 6, 8, { leiden: ["chronische-schmerzen"] }),
      d("Mittelfußbruch", 4, 8),
      d("Riss des Syndesmosebands", 5, 8, { chronisch: true }),
    ],
    sehr_schwer: [
      d("Knöchelbruch", 9, 14, { chronisch: true, leiden: ["chronische-schmerzen"] }),
      d("Gebrochenes Fersenbein", 9, 13, { leiden: ["chronische-schmerzen"] }),
      d("Zertrümmertes Sprunggelenk", 10, 16, { chronisch: true, leiden: ["grobmotorik", "chronische-schmerzen"] }),
      d("Offener Schienbeinbruch", 12, 16, { leiden: ["ptbs", "chronische-schmerzen"] }),
    ],
  },
};

const HAI = { football: "Graben und Hai noch nicht gebaut" } as const;

/** Neu dazugekommene Namen in bestehenden Körperteilen. `nur` = hier darf der Name gezogen werden (leer = noch nirgends). */
export const ZUSATZ_DIAGNOSEN: Partial<Record<VerletzungsArt, Partial<Record<VerletzungsSchwere, readonly Diagnose[]>>>> = {
  knieband: {
    leicht: [{ name: "Bissspuren am Hintern", von: 1, bis: 1, nur: [], gesperrt: HAI, ausloeser: "umfeld" }],
    mittel: [{ name: "Haibiss in die Wade", von: 2, bis: 3, nur: [], gesperrt: HAI, ausloeser: "umfeld" }],
    sehr_schwer: [{ name: "Vom Hai zerfetztes Bein", von: 10, bis: 16, nur: [], gesperrt: HAI, ausloeser: "umfeld", leiden: ["ptbs", "grobmotorik"] }],
  },
  schulter: {
    schwer: [{ name: "Tiefer Haibiss am Arm", von: 5, bis: 8, nur: [], gesperrt: HAI, ausloeser: "umfeld", leiden: ["angststoerung"] }],
  },
  muskelriss: {
    sehr_schwer: [
      {
        name: "Schwere Verbrennungen an den Beinen",
        von: 9,
        bis: 14,
        nur: [],
        gesperrt: { "time-trial": "Lava gibt es nur im Höllenschlund; erst ziehen, wenn die Verletzung am Lava-Sturz hängt" },
        ausloeser: "gegner",
        leiden: ["chronische-schmerzen", "ptbs"],
      },
    ],
  },
  rippen_organe: {
    leicht: [{ name: "Angesengte Haut", von: 1, bis: 1, nur: [], gesperrt: { "mini-dm": "Flammendüse noch nicht gebaut" }, ausloeser: "falle" }],
    schwer: [{ name: "Verbrühungen durch heißes Pech", von: 4, bis: 7, nur: [], gesperrt: { battlefield: "Pechfass noch nicht gebaut" }, ausloeser: "gegner" }],
  },
  handsehne: {
    leicht: [
      { name: "Verbrannte Handflächen vom Seil", von: 1, bis: 1, nur: ["climbing"], gesperrt: { gewichtheben: "Tauziehen noch nicht gebaut" }, ausloeser: "mitspieler" },
      { name: "Zerkratzte Arme und Beine", von: 1, bis: 1, nur: [], gesperrt: { "takeshis-castle": "Dornenhecke steht nur im langen Kurs" }, ausloeser: "falle" },
    ],
    mittel: [{ name: "Brandwunden", von: 2, bis: 3, nur: [], gesperrt: { "mini-dm": "Flammendüse noch nicht gebaut", fechten: "Fackel an der Planke noch nicht gebaut" }, ausloeser: "falle" }],
  },
  kopf: {
    leicht: [{ name: "Klingeln im Ohr", von: 1, bis: 1, nur: [], gesperrt: { "speed-schach": "der Ablenker mit Trommel ist noch nicht gebaut" }, ausloeser: "gegner" }],
  },
  magen: {
    leicht: [
      { name: "Vom Essen gebissen", von: 1, bis: 1, nur: [], gesperrt: { wettessen: "lebendes Essen noch nicht gebaut" }, ausloeser: "umfeld" },
      { name: "Gabelstich im Handrücken", von: 1, bis: 1, nur: [], gesperrt: { wettessen: "Klauen noch nicht gebaut" }, ausloeser: "gegner" },
    ],
    schwer: [{ name: "Verätzter Rachen", von: 4, bis: 6, nur: [], gesperrt: { wettessen: "der scharfe Gang noch nicht gebaut" }, ausloeser: "eigener_fehler" }],
  },
};

const GEIST = ["speed-schach", "i-spy", "showcase"] as const;

/** Ausdauerverletzungen (Erschöpfung, immer 1 Spieltag), nach Art der Disziplin. */
export const AUSDAUER_DIAGNOSEN: readonly Diagnose[] = [
  ...(["Wadenkrampf", "Muskelverhärtung", "Überlastete Achillessehne", "Zerrung aus Übermüdung", "Kreislaufkollaps", "Erschöpfungssturz", "Dehydrierung", "Überlastete Leiste"] as const).map((name) =>
    d(name, 1, 1, name === "Kreislaufkollaps" ? { leiden: ["kreislaufschwaeche"] } : name === "Erschöpfungssturz" ? { leiden: ["auszehrung"] } : name === "Überlastete Achillessehne" ? { chronisch: true } : {}),
  ),
];
export const AUSDAUER_DIAGNOSEN_GEIST: readonly Diagnose[] = [
  d("Migräneanfall", 1, 1, { chronisch: true }),
  d("Schwindelanfall", 1, 1),
  d("Völlige Übermüdung", 1, 1, { leiden: ["auszehrung"] }),
  d("Kreislaufkollaps am Tisch", 1, 1, { leiden: ["kreislaufschwaeche"] }),
];
export const AUSDAUER_DIAGNOSEN_ESSEN: readonly Diagnose[] = [d("Magenkrämpfe", 1, 1), d("Übelkeit mit Kreislaufschwäche", 1, 1, { leiden: ["kreislaufschwaeche"] }), d("Völlegefühl mit Ohnmacht", 1, 1)];

function ausListe(liste: readonly Diagnose[], disziplinId: string | null | undefined, dauer: number, u: number): Diagnose {
  const passend = liste.filter((e) => dauer >= e.von && dauer <= e.bis && (!e.nur || (!!disziplinId && e.nur.includes(disziplinId))));
  const auswahl = passend.length > 0 ? passend : liste;
  return auswahl[Math.min(auswahl.length - 1, Math.max(0, Math.floor(u * auswahl.length)))];
}

/** Name einer Einsatzverletzung; `dauer` ist die Dauer ohne Reha-Kürzung, `u` gleichverteilt in [0, 1). */
export function zieheDiagnose(e: { art: VerletzungsArt; schwere: VerletzungsSchwere; dauer: number; disziplinId: string | null | undefined }, u: number): Diagnose {
  return ausListe(DIAGNOSEN[e.art][e.schwere], e.disziplinId, e.dauer, u);
}

/** Name einer Ausdauerverletzung. */
/**
 * VERLETZUNG ALS MOMENT: diese Diagnosen kann niemand mit „Weiter mit halber Kraft“ erleben (Kollaps, Ohnmacht, Gehirnerschütterung). Solange das Ausscheiden bei leicht/mittel
 * noch nicht gebaut ist (Aufgabe 2.7), zieht ein Moment, nach dem weitergemacht wird, stattdessen eine harmlosere Diagnose derselben Stufe (fest zugeordnet, ohne Zufall).
 */
const WEITERSPIELEN_ERSATZ: Readonly<Record<string, string>> = {
  Kreislaufkollaps: "Dehydrierung",
  Erschöpfungssturz: "Wadenkrampf",
  "Kreislaufkollaps am Tisch": "Schwindelanfall",
  "Völlegefühl mit Ohnmacht": "Magenkrämpfe",
  "Zeitweise bewusstlos nach Schlag": "Prellung am Schläfenbein",
  Gehirnerschütterung: "Prellung am Schläfenbein",
};
export function weiterspielbareDiagnose(name: string): string {
  return WEITERSPIELEN_ERSATZ[name] ?? name;
}

export function zieheAusdauerDiagnose(disziplinId: string | null | undefined, u: number): Diagnose {
  const liste =
    disziplinId === "wettessen" ? AUSDAUER_DIAGNOSEN_ESSEN : disziplinId && (GEIST as readonly string[]).includes(disziplinId) ? AUSDAUER_DIAGNOSEN_GEIST : AUSDAUER_DIAGNOSEN;
  return ausListe(liste, disziplinId, 1, u);
}

/** Zu welcher Art ein gespeicherter Name gehört (für Auslandsklubs, die nur den Namen speichern); Ausdauer-Namen: `null`. */
export function artVonDiagnose(name: string): VerletzungsArt | null {
  for (const liste of [DIAGNOSEN, ZUSATZ_DIAGNOSEN]) {
    for (const [art, je] of Object.entries(liste)) {
      if (Object.values(je).some((e) => (e as readonly Diagnose[]).some((d) => d.name === name))) return art as VerletzungsArt;
    }
  }
  return null;
}

/** Der Listeneintrag zu einem gespeicherten Namen (für spätere Schritte: chronisch, Leiden). */
export function diagnoseMitName(name: string): Diagnose | null {
  const alle = [...[...Object.values(DIAGNOSEN), ...Object.values(ZUSATZ_DIAGNOSEN)].flatMap((je) => Object.values(je).flat()), ...AUSDAUER_DIAGNOSEN, ...AUSDAUER_DIAGNOSEN_GEIST, ...AUSDAUER_DIAGNOSEN_ESSEN];
  return alle.find((e) => e.name === name) ?? null;
}
