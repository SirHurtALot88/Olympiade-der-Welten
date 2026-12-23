"use client";

import type { AwardsReiterModell, AwardsZusammenfassung } from "@/lib/foundation/spielerprofil-awards-modell";
import type { Pronomen } from "@/lib/text/pronomen";
import { HoverListe } from "../gemeinsam/HoverListe";
import type { KopfKachel } from "../gemeinsam/ProfilKopf";
import { STUFEN_WORT } from "./hover";
import { KroneZeichen, MedaillenZahlen, SternZeichen } from "./zeichen";

/** Die acht Kacheln des Kopfs (Mockup 22.12.); jede mit Auflistung im Hover. */
export function awardsKacheln(m: AwardsReiterModell, z: AwardsZusammenfassung, pronomen: Pronomen): KopfKachel[] {
  const nr = m.aktuell.nummer;
  const stern = z.allStar.eintraege[z.allStar.eintraege.length - 1];
  return [
    {
      id: "liga-awards",
      titel: "Liga-Awards",
      wert: z.liga.gesamt ? <MedaillenZahlen gold={z.liga.gold} silber={z.liga.silber} bronze={z.liga.bronze} /> : "0",
      klein: z.liga.gesamt ? `${z.liga.gesamt} gesamt` : "noch keiner",
      hover: (
        <HoverListe
          titel="Liga-Awards der Laufbahn"
          zeilen={[
            { name: "Erste Plätze", wert: z.liga.gold },
            ...z.liga.erste.slice(-10).map((e) => ({ name: `· ${e.label}`, wert: e.kurz })),
            { name: "Zweite Plätze", wert: z.liga.silber },
            { name: "Dritte Plätze", wert: z.liga.bronze },
          ]}
          fuss="Ohne All-Star-Team. Vergeben wird am Saisonende."
        />
      ),
    },
    {
      id: "all-star",
      titel: "All-Star-Team",
      wert: (
        <>
          <SternZeichen />
          {z.allStar.n} ×
        </>
      ),
      klein: stern ? `zuletzt ${stern.kurz}` : "noch nie",
      hover: (
        <HoverListe
          titel="Im All-Star-Team"
          zeilen={z.allStar.eintraege.map((e) => ({ name: `${e.kurz}${e.team ? ` · ${e.team}` : ""}`, wert: STUFEN_WORT[e.stufe] }))}
          fuss="Sechs Plätze je Farbe: First, Second und Third Team."
        />
      ),
    },
    {
      id: "titel",
      titel: "Kronen und Titel",
      wert: (
        <>
          <KroneZeichen />
          {z.titel.length}
        </>
      ),
      klein: "nur für Sieger",
      hover: <HoverListe titel="Kronen und Titel" zeilen={z.titel.slice(-12).map((t) => ({ name: t.label, wert: t.kurz }))} fuss="Saisonrückblick und Meisterschale." />,
    },
    {
      id: "spieltag",
      titel: "Spieler des Spieltags",
      wert: `${m.spieltag.laufbahn} ×`,
      klein: m.spieltag.zuletzt ? `zuletzt ${m.spieltag.zuletzt.replace("Spieltag", "ST")}` : "noch nie",
      hover: (
        <HoverListe
          titel="Spieler des Spieltags je Saison"
          zeilen={[
            ...m.spieltag.jeSaison.slice(-12).map((s) => ({ name: s.kurz === m.aktuell.kurz && !m.gebucht ? `${s.kurz} (läuft)` : s.kurz, wert: `${s.tage} ×` })),
            { name: "Laufbahn", wert: `${m.spieltag.laufbahn} ×`, summe: true },
          ]}
          fuss="Spieltage mit den meisten Player Points beider Ligen."
        />
      ),
    },
    {
      id: "beste-saison",
      titel: "Beste Saison",
      wert: z.besteSaison?.kurz ?? "–",
      klein: z.besteSaison ? `${z.besteSaison.n} ${z.besteSaison.n === 1 ? "Auszeichnung" : "Auszeichnungen"}` : "noch ohne Vergabe",
      hover: z.besteSaison ? (
        <HoverListe
          titel={`${z.besteSaison.kurz}${z.besteSaison.team ? ` · ${z.besteSaison.team}` : ""}`}
          zeilen={z.besteSaison.eintraege.map((e) => ({ name: e.label, wert: e.art === "medaille" ? STUFEN_WORT[e.stufe] : e.art === "stern" ? "im Team" : "Sieger" }))}
        />
      ) : (
        <HoverListe titel="Beste Saison" fuss="Die erste Vergabe kommt am Saisonende." />
      ),
    },
    {
      id: "im-rennen",
      titel: "Im Rennen",
      wert: (
        <>
          {z.drin.length}
          <small>drin</small>
        </>
      ),
      klein: `${z.inReichweite.length} in Reichweite`,
      hover: (
        <HoverListe
          titel={`Zwischenstand Saison ${nr}`}
          zeilen={[...z.drin, ...z.inReichweite].map((a) => ({ name: a.label, wert: `Rang ${a.jetzt.rang}` }))}
          fuss={`Nach ${m.gespielteSpieltage} von ${m.spieltageGesamt} Spieltagen. In Reichweite: bis Rang 12.`}
        />
      ),
    },
    {
      id: "wirkung",
      titel: "Wirkung der Awards",
      wert: `+${m.wirkung.moral}`,
      klein: `Moral · Werbewert +${m.wirkung.werbewert}`,
      hover: (
        <HoverListe
          titel="Was die Awards gebracht haben"
          zeilen={[
            ...m.wirkung.eintraege.slice(-12).map((e) => ({ name: `Vergabe ${e.kurz}`, wert: `Moral +${e.moral} · Werbewert +${e.werbewert}` })),
            { name: "Zusammen", wert: `Moral +${m.wirkung.moral} · Werbewert +${m.wirkung.werbewert}`, summe: true },
          ]}
          fuss="Moral und Werbewert wirken in der Saison nach dem Award, mit Deckel je Saison."
        />
      ),
    },
    {
      id: "rekorde",
      titel: "Rekorde",
      wert: String(z.rekordeGehalten.length),
      klein: `hält ${pronomen.er} gerade`,
      hover: (
        <HoverListe
          titel="Rekorde dieser Saison"
          zeilen={z.rekordeGehalten.map((r) => ({ name: r.label, wert: r.wert }))}
          fuss="Aus dem Rekordbuch der Liga."
        />
      ),
    },
  ];
}
