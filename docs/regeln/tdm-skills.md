# TDM-Skills (Stempel `tdmSkills`, Standard AUS)

Schritt 1 des Skill-Konzepts. Chris, 31.12., wörtlich zum Skilltree: „das konzept mit dem skilltree mag ich sehr“, „1 ulti verdienen ja!“.
Kein Skilltree, kein Lernen, keine Profil-Oberfläche in diesem Schritt.

## Regel
- Ein Skill ersetzt einen Schlag; „Verlangsamen“ kostet nur 60 % davon (der Schlag trifft mit 40 %).
- Die Figur wählt selbst nach Lage, höchstens bei etwa jeder vierten Gelegenheit, mit 3 Takten Pause.
- Stärke: w = Wurzel(A/50 × 150/(100+V)) aus der TDM-Eignung (A Anwender, V Ziel), 0,5 bis 1,6.
- Nach Festhalten und Einfrieren schützt eine Frist von 4 Takten (10 s).
- Treffer nur bei echter Reichweite (wie der Schlag, den der Skill ersetzt).

| Skill | Unterklasse | Wirkung |
|---|---|---|
| Feuerwand | Mage | Fläche quer zum Ziel, 2 Takte, nur Gegner; Umweg, wenn kurz; höchstens 2 je Seite; K.o. zählt für den Zaubernden |
| Eisblock | Mage mit Element Eis | 2 Takte: kein Schritt, kein Schlag, halber Schaden |
| Ranken | Druid | 2 Takte: kein Schritt, Schlagen geht |
| Kalter Griff | Wraith, Controller | 3 Takte: 40 % × w langsamer |
| Heiliger Schild | Cleric | schluckt Schaden, 4 Takte |
| Große Heilung | Healer | ein verletzter Mitspieler in 2 m |

## Technik
- Rechnung `arena-engine/82-15-tdm-skills.js`, Bild `82-16-tdm-skills-bild.js` (Bilder aus PR 3925), Stempel `lib/resolve/tdm-skills.ts`.
- Schalter `OLY_TDM_SKILLS=an` (Server); sonst aus. Neue Spiele sofort, laufende Spielstände erst ab dem nächsten Saisonwechsel (dort wird später auch ausgelost; 31.12.).
- Messhebel `window.__arena.tdmSkills("an"|"aus"|null)`, Messung Nutzen gegen Preis: `node scripts/miss-tdm-skills.mjs 2` (mit `ALLE=1` alle sechs Skills).
