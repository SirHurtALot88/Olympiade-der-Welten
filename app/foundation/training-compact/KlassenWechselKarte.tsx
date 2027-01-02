"use client";

import { useState } from "react";

import KlassenFarbTag from "@/app/foundation/KlassenFarbTag";
import type { KlassenListenZeile } from "@/lib/training/klassen-liste";
import { SpielerLink } from "@/components/foundation/broadcast";

/** KLASSEN-AUSGLEICH: wer zum Saisonstart von welcher in welche Klasse gegangen ist, mit Grund. Eigene Spieler zuerst, ganze Liga per Schalter. */
export default function KlassenWechselKarte({ zeilen, onOpenPlayerDetails }: { zeilen: KlassenListenZeile[]; onOpenPlayerDetails?: (input: { playerId: string }) => void }) {
  const [alle, setAlle] = useState(false);
  if (!zeilen.length) return null;
  const eigene = zeilen.filter((z) => z.eigen);
  const liga = zeilen.filter((z) => z.teamId != null);
  const gezeigt = alle ? liga : eigene;
  return (
    <section className="nl-klassenwechsel" data-testid="klassenwechsel-karte">
      <header>
        <h3>Neue Klassen zum Saisonstart</h3>
        <span className="nl-tnum">
          {eigene.length} in deinem Kader · {liga.length} in den Ligen
        </span>
        <button type="button" className="nl-training-filter" aria-pressed={alle} onClick={() => setAlle(!alle)}>
          {alle ? "Nur mein Kader" : "Alle Klubs"}
        </button>
      </header>
      {gezeigt.length === 0 ? (
        <p>In deinem Kader wechselt niemand die Klasse.</p>
      ) : (
        <ul>
          {gezeigt.map((z) => (
            <li key={z.playerId}>
              {onOpenPlayerDetails ? (
                <button type="button" className="nl-klassenwechsel-name" onClick={() => onOpenPlayerDetails({ playerId: z.playerId })}>
                  {z.name}
                </button>
              ) : (
                <strong><SpielerLink id={z.playerId}>{z.name}</SpielerLink></strong>
              )}
              <span className="nl-klassenwechsel-team">{alle ? z.teamKurz : ""}</span>
              <span className="nl-klassenwechsel-weg">
                <KlassenFarbTag className={z.von} mitAchse={false} />
                <i aria-label="wechselt zu">→</i>
                <KlassenFarbTag className={z.nach} mitAchse={false} />
              </span>
              <small>{z.grund}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
