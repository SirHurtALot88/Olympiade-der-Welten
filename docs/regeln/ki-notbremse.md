# Notbremse für teure KI-Klubs (Stempel `kiNotbremse`, 31.12.)

**Chris (31.12.):** teure Klubs verlieren, sparsame sind bevorzugt. „Angriff mit Notbremse finde ich okay“, Stars rechtzeitig verkaufen ist sinnvoll, auch starke Klubs sollen Talente fördern, „nur weil ein Team unbedingt Erfolg haben will, heißt es ja nicht, dass es dumm handeln muss“.

Befund (ein Lauf, Saisons 2 bis 5, Liga 1, Vermögen mit Gebäuden je Klub und Saison, teures gegen mittleres Gehaltsdrittel: +1 gegen +33 C): rund 20 C laufendes Geld (Apron), dazu Vertragsende, Wertverlust Älterer und Verkäufe. Nicht die Ursache: überzahlte Ablösen (Median 1,00 × Marktwert).

| Was | Regel |
|---|---|
| Wer | KI-Klubs (auch delegierte), die teuer sind: erwartete Apron-Abgabe oder Gehalt über der Grenze des Geldplans |
| Alte Stars | höchstens einer ab 33 unter den fünf teuersten Gehältern kommt auf die Liste |
| Winter | liegt der Tabellenplatz mindestens 4 hinter dem Gehaltsplatz der Liga (Spieltag Mitte−3 bis Mitte+1), kommen bis zu 2 teure Spieler (Gehalt je Marktwert) auf die Liste |
| Geschützt | bis 23 Jahre (nur Winter), Entwicklungsplätze, frisch Verlängerte, Haltefrist (gilt bei Gehalt über der Grenze nicht), Mindestkader |
| Preis | unteres Ende der Preisvorstellung; ob jemand kauft, entscheidet der Markt (Liga oder Ausland) |

Code: `lib/market/ki-notbremse.ts`, angeschlossen in `ki-markt-liste.ts` (braucht `OLY_KI_MARKT_LISTE`). Gilt für neue und laufende Spiele ab dem nächsten gewerteten Spieltag, Rückweg `OLY_KI_NOTBREMSE=alt`.

## Offen

- Nachgespielt an drei Saisonständen (Lauf 5, als stünde man an Spieltag 9): 12 bis 16 Spieler neu auf der Liste, 20 von 40 Klubs gelten als teuer. Ob sie verkauft werden und was das am Vermögen ändert, ist nicht gemessen (kein Saisonlauf).
