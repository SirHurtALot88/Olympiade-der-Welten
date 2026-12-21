# Leiden-Icons (21.12.)

Symbole für die 14 Langzeit-Leiden (Konzept „Spieler-Leiden“, Bauplan L4 Anzeige). Nur Zeichnung und Texte, keine Spiel-Logik.

- **Zeichnung:** `lib/leiden/leiden-icons.ts`, eigener Satz im Stil von `BcIcon` (24er-Raster, Strich 2, runde Enden, `currentColor`), kein fremdes Icon-Set (keine Lizenz nötig). Lesbar ab 16 px.
- **Farbe:** nach Bereich über `ACHSEN_FARBE_HEX` (Power rot, Speed grün, Mental blau, Social gelb).
- **Texte:** `lib/leiden/leiden-anzeige.ts` (Name, Bereich, Primär-/Zweitattribut, Verlauf, Hover). Ton ernst und knapp, ohne Zahlen. `leidenHoverText(id, stufe?)` für das Icon, `leidenAttributGrund(id, attribut, stufe?)` für den Hover an einem verminderten Attribut.
- **Komponente:** `components/foundation/leiden/LeidenIcon.tsx` (`<LeidenIcon id stufe? groesse? />`, Hover per `title`). Überall einsetzen, wo ein Spieler gezeigt wird: Profil, Kader, Einsatzliste, Depth Chart, Markt/Kauf, Draft.
- **Übersichtsbild:** `node --experimental-strip-types scripts/leiden-icons-uebersicht.mjs <ausgabe.png>`.
- Eingebaut ist noch nichts: die Leiden selbst gibt es erst mit L1 bis L3, die Anzeige-Scheibe (L4) setzt die Komponente ein.
