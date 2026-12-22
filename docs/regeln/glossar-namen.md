# Glossar: englische Kennung ↔ deutscher Anzeigename

**Wozu:** Im Spiel stehen seit 20.12. deutsche Namen für Traits und Gebäude. Chris redet weiter in den alten englischen Begriffen. Wer einen Auftrag mit „Trait“, „Fearless“ oder „Recovery Center“ bekommt, schlägt hier nach, was im Spiel gemeint ist.

> Chris, 20.12.: „Ich hoffe, du speicherst aber die Übersetzung irgendwo, weil ich werde wahrscheinlich trotzdem zukünftig von Traits zum Beispiel reden und nicht von Wesenszüge oder so, weil das einfach so im Kopf drin ist.“

## Regeln

- **Kennungen bleiben englisch.** In Daten, Spielstand, Rechenwegen, Typen und Vergleichen steht weiter `"Fearless"`, `recovery_center`, `power_gym`. Nur die Anzeige ist deutsch.
- **Traits:** jede sichtbare Anzeige geht durch `traitAnzeige()` aus `lib/traits/trait-anzeige.ts`. Kein roher Trait-String auf einer Seite; React-Keys, Filter und Vergleiche bleiben auf der Kennung. Labor-Werkzeuge mit Eingabefeldern für Kennungen zeigen weiter die Kennung.
- **Gebäude:** Namen stehen im `label` in `lib/facilities/facility-catalog.ts`; feste Texte benutzen denselben Namen.
- **Im Gespräch mit Chris** darf weiter „Trait“ gesagt werden. In der App steht „Wesenszug“ bzw. „Wesenszüge“.
- Neuer Trait oder neues Gebäude: deutschen Namen in der Quelle UND in dieser Tabelle eintragen (Wächter `tests/trait-anzeige.test.ts` prüft die Trait-Tabelle gegen diese Datei).
- Namensstil: kurz, natürlich, Eigenschaftswort wo es ein gutes gibt (passt zu jeder Figur), Ton der Spiel-Bibel. Was schon gutes Deutsch ist, bleibt (Fair, Sexy, Diva, Paranoid).

## Sammelbegriff

| Chris sagt | Im Spiel steht |
|---|---|
| Trait, Traits | Wesenszug, Wesenszüge |
| TV-Gelder, TV-Geld | Ligageld (Sockel + Preisgeld nach Platz); in GuV, Saisonstand, Finanzen und Sponsor-Seite steht „TV-Gelder“, Kennung `tvgeld` (nur Anzeige, Rechenweg bleibt `ligageld`) |

## Positive Traits

| Kennung | Im Spiel steht |
|---|---|
| Altruistic | Selbstlos |
| Ambitious | Ehrgeizig |
| Caring | Fürsorglich |
| Cool | Abgeklärt |
| Diligent | Fleißig |
| Disciplined | Diszipliniert |
| Eloquent | Redegewandt |
| Fair | Fair |
| FanFavorite | Fanliebling |
| Fearless | Furchtlos |
| FiredUp | Feurig |
| Flexible | Vielseitig |
| Healthy | Robust |
| Loyal | Treu |
| Motivated | Motiviert |
| Relaxed | Gelassen |
| Resourceful | Findig |
| Sexy | Sexy |

## Negative Traits

| Kennung | Im Spiel steht |
|---|---|
| Timid | Schüchtern |
| Cheater | Betrügerisch |
| ColdBlooded | Kaltblütig |
| Cruel | Grausam |
| Devious | Hinterhältig |
| Diva | Diva |
| Egomaniac | Selbstverliebt |
| FaintHearted | Feige |
| Feisty | Rauflustig |
| Gambler | Zocker |
| Lazy | Faul |
| Manipulative | Intrigant |
| Mercenary | Käuflich |
| Obsessive | Besessen |
| Paranoid | Paranoid |
| Renegade | Aufsässig |
| Scandalous | Skandalnudel |
| Vindictive | Rachsüchtig |

## Gebäude

| Kennung | Alter Name (Chris sagt) | Im Spiel steht |
|---|---|---|
| `training_center` | Trainingszentrum | Trainingszentrum |
| `recovery_center` | Recovery Center | Reha-Zentrum |
| `scouting_office` | Scouting Office, „Office-Stufe“ | Scouting-Büro, „Büro-Stufe“ |
| `analytics_room` | Analytics Room | Lagezentrum |
| `fan_shop` | Fan Shop | Fanshop |
| `marketing_center` | Marketing-Center, Marketing-Zentrale | Marketing-Zentrale (nur neue Spiele, Stempel `gebaeudeArten`) |
| `arena_upgrade` | Arena Upgrade | Arena-Ausbau (altes Gebäude, von der Arena mit Platzarten abgelöst) |
| `academy` | Academy | Akademie |
| `specialist_wing` | Specialist Wing | Spezialtrakt |

## Varianten des Spezialtrakts

| Kennung | Alter Name (Chris sagt) | Im Spiel steht |
|---|---|---|
| `power_gym` | Power Gym | Kraftraum |
| `agility_track` | Agility Track | Parcours |
| `mind_lab` | Mind Lab | Denklabor |
| `social_studio` | Social Studio | Probebühne |

## Noch englisch (bewusst nicht Teil der Runde vom 20.12.)

- Die Seite „Office“ in der Seitenleiste (Seitenname, kein Gebäude).
- Die zwölf Attribute (Power, Torment, Awareness ...).
- Die 16 Gebäude-Kräfte am Spieltag in `lib/lineups/team-powers.ts` (Prepared Drill, Fresh Legs ...).
