# Fechten: Spruch-Fundus fürs Wortgefecht (Scheibe 2, 15.12.)

Teil von `docs/design/fechten-planke-bau-15-12.md`. Chris 15.12.: Spieler mit viel Torment haben bessere Sprüche. Code: `arena-engine/44-11-fechten-planke.js` (`PLANKE_FUNDUS`), Test `tests/fechten-planke-fundus.test.ts`.

## Wie der Fundus wirkt

- **Reiner Text, keine Wertung.** Ob der Konter sitzt und wie stark der Bonus ist, rechnet allein `plankeKonterChance` (Torment gegen Awareness, Gunst), wie in Scheibe 1. Die Spruchwahl zieht kein `rr()`; Fingerabdruck gleich Soll.
- **Fünf Themen** (Degen, Mut, Füße, Menge, Ende) mit je drei Spott- und drei Konter-Stufen: 30 Sprüche. Der Konter antwortet aufs Thema, deshalb passt jede Konter-Stufe zu jedem Spott des Themas.
- **Stufe nach Attribut:** Spott nach Torment des Sprechers, Konter nach Awareness des Konterers. Unter 40 = Stufe 0 (schwach), 40 bis 64 = Stufe 1, ab 65 = Stufe 2 (stark). Die Schwellen stehen in `plankeStufe` und sind leicht zu verschieben.
- **Auswahl per festem Hash** (FNV-1a über Sprecher, Konterer, Brett, Seite). Das Thema wandert je Gang-Paar um drei weiter, am selben Brett kommt also nie zweimal hintereinander dasselbe Thema.
- **Sitzt der Konter nicht,** steht im Eintrag statt eines Konters eine Regieanweisung (der Konterer „schweigt, den Mund halb offen“ usw.).
- **Im Gang-Eintrag** (`PLANKE_RUNDE`, Feld `wort`): `thema`, `spruch` (= Thema × 3 + Spott-Stufe), `spottStufe`, `konterStufe`, `spott`, `antwort`. Scheibe 3 liest sie für die Sprechblasen; Länge je Spruch höchstens 95 Zeichen.

## Spruchliste

| Thema | Stufe | Spott (Torment des Sprechers) | Konter (Awareness des Konterers) |
|---|---|---|---|
| Degen | 0 schwach | Dein Degen zittert wie ein nasser Hund. | Das sagt der Richtige. Deiner ist geliehen. |
| Degen | 1 solide | Dein Degen hat mehr Rost als Erfahrung, und der Rost trifft öfter. | Er zittert vor Vorfreude. Er kennt dein Ende schon. |
| Degen | 2 stark | Man hat deinem Degen schon Beileid ausgesprochen, nur dir hat es noch keiner gesagt. | Er zittert nur aus Mitleid. Bei dir reicht ein halber Stich. |
| Mut | 0 schwach | Du kämpfst wie ein Hahn im Regen. | Ein nasser Hahn trifft trotzdem öfter als du. |
| Mut | 1 solide | Du rennst vor Gegnern schneller, als dein Vertrag ausläuft. | Wer rennt, kommt wenigstens an. Du bleibst stehen und blutest. |
| Mut | 2 stark | Dein Mut hat sich beurlauben lassen, nur sein Schatten steht noch am Ausgang. | Mein Schatten wartet am Ausgang, weil er deinen Anblick nicht erträgt. |
| Füße | 0 schwach | Deine Fußarbeit ist ein Unfall mit Ansage. | Dafür bleibe ich auf den Beinen. |
| Füße | 1 solide | Du tanzt, als hätte dir jemand die Planke vorher angesägt. | Ein Unfall? Dann bist du das Opfer und ich der Zeuge. |
| Füße | 2 stark | Hätte dein Gleichgewicht ein Rückgrat, müsste die Planke nicht ständig um Verzeihung bitten. | Die Planke kennt mich. Dich kennt sie nur vom Fallen. |
| Menge | 0 schwach | Die Menge klatscht nur, damit du schneller gehst. | Immerhin kennen sie meinen Namen. |
| Menge | 1 solide | Selbst die billigen Plätze verlangen ihr Geld zurück. | Für dich wollten sie das Geld zurück. Für mich gaben sie Zugabe. |
| Menge | 2 stark | Dein Fanclub hat sich aufgelöst. Jetzt klatschen nur noch die Fliegen. | Die Fliegen klatschen für mich. Sie riechen, wer gleich am Boden liegt. |
| Ende | 0 schwach | Dein letzter Sieg ist so alt, dass er nicht mehr auf der Tafel steht. | Der Heiler kennt dich besser als mich. |
| Ende | 1 solide | Der Heiler hat dir schon ein Bett freigehalten, vorsichtshalber das gute. | Der Schreiner soll zwei Maße nehmen. Eines für dich, eines für deine Ausrede. |
| Ende | 2 stark | Sag dem Heiler Bescheid. Der Schreiner hat schon Maß bei dir genommen. | Auf der Rechnung des Heilers steht dein Name. Auf meiner steht der Sieg. |

Wenn der Konter nicht sitzt (Name des Konterers davor), eine von drei Anweisungen: „schweigt, den Mund halb offen.“; „sucht nach einer Antwort, die nicht kommt.“; „hustet, statt zu kontern.“

## Ton

Deadpan und bissig im Stil der Olympiade, gespottet wird über Waffe, Mut, Fußarbeit, Publikum und Ende, nie über Herkunft, Körper oder echte Personen. Chris sichtet die Liste; Änderungen sind reine Textarbeit in `PLANKE_FUNDUS` (danach `node scripts/engine-zusammensetzen.mjs`).
