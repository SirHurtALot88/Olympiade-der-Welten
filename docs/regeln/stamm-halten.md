# Stammspieler nicht verschenken (Stempel `stammHalten`, 29.12.)

Nur neue Spiele. Rückweg `OLY_STAMM_HALTEN=alt` (Notbremse `alt-sofort`). Abfrage `stammHaltenAktivFuer`. Code `lib/contracts/stamm-halten.ts`.

Gilt für KI-Klubs und Spieler, die Stammspieler sind (Kaderrang bis 9) oder mindestens 25 C Marktwert haben.

| Was | Regel |
|---|---|
| Kassen-Tor | Passt die Gehaltssumme der nächsten Saison mit dem neuen Gehalt in die festen Einnahmen (`sprengtEinnahmen`), sperrt eine knappe Kasse die Verlängerung nicht mehr. Vorstandsbudget und Nein des Spielers gelten weiter. Braucht `kiVertragsMass`. |
| Nicht „zurückhalten“ | Wen der Klub trotzdem nicht verlängern kann, setzt er auf die Liste (Angebot im Inland), statt ihn bis Saisonende zu halten, denn ab der Mitte holt ihn sonst ein Vorvertrag. |
| Vorletztes Jahr | Auch wertvolle Spieler außerhalb der ersten neun werden vorzeitig gefragt, solange sie noch nicht alt sind. |
| Ausland | Der Schutz „erst fragen, dann verkaufen“ (`erstVerlaengern`) gilt für alle diese Spieler, nicht nur die besten sechs. |

Zahlen: `STAMM_HALTEN_ZAHLEN`.
