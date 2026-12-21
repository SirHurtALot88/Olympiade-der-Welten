#!/usr/bin/env python3
"""Erzeugt die flachen SVG-Icons für Rassen (Kreis-Abzeichen) und Klassen (Schild).

Aufruf: python3 scripts/baue-rassen-klassen-icons.py [--ausgabe <ordner>]
Standard schreibt nach public/race-icons und public/class-icons (je <Name>.svg).
Stil (Chris, 21.12.): flaches Symbol in der Rassen- bzw. Klassenfarbe auf dunklem
Abzeichen, bei 16 bis 20 px lesbar. Klassenfarben wie `.class-color-*` in app/globals.css.
"""
import math
import os
import sys

D = "#141a28"  # Abzeichen-Grund und Details im Symbol
IV = "#f4f1e4"  # Elfenbein (Hauer, Zähne)
HDR = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" role="img" aria-hidden="true">'


def kreis(c):
    return (
        f'<circle cx="32" cy="32" r="28.5" fill="{D}" stroke="{c}" stroke-width="3.5"/>'
        f'<circle cx="32" cy="32" r="23" fill="{c}" opacity=".14"/>'
    )


def schild(c):
    return (
        f'<path d="M32 3 L55 11 V33 C55 46 45 56 32 61 C19 56 9 46 9 33 V11 Z" fill="{D}" stroke="{c}" stroke-width="3.5" stroke-linejoin="round"/>'
        f'<path d="M32 8 L50 14 V33 C50 43 42 51 32 56 C22 51 14 43 14 33 V14 Z" fill="{c}" opacity=".14"/>'
    )


def spiegel(pfad_links):
    """Spiegelt eine Gruppe an der Mittelachse (x = 32)."""
    return f'<g transform="translate(64 0) scale(-1 1)">{pfad_links}</g>'


def stern(cx, cy, R, r, n=5):
    pts = []
    for i in range(n * 2):
        w = -math.pi / 2 + i * math.pi / n
        rad = R if i % 2 == 0 else r
        pts.append(f"{cx + rad * math.cos(w):.1f} {cy + rad * math.sin(w):.1f}")
    return "M" + " L".join(pts) + " Z"


# ---------------------------------------------------------------- Rassen
def rasse_elf(c):
    ohr = f'<path d="M23.5 30 L10 19 L14.5 34 L23.5 38 Z" fill="{c}"/>'
    return (
        kreis(c)
        + f'<path d="M32 14 C25.5 14 23 20 23 27 C23 37 27 45 32 51 C37 45 41 37 41 27 C41 20 38.5 14 32 14 Z" fill="{c}"/>'
        + ohr
        + spiegel(ohr)
        + f'<path d="M23.4 23.6 H40.6" stroke="{D}" stroke-width="1.8"/>'
        + f'<path d="M32 17.2 L34.2 20.6 L32 24 L29.8 20.6 Z" fill="{D}"/>'
        + f'<path d="M25 31.5 L30.5 34 L25.6 35.2 Z M39 31.5 L33.5 34 L38.4 35.2 Z" fill="{D}"/>'
        + f'<path d="M29.5 44 H34.5" stroke="{D}" stroke-width="1.6" stroke-linecap="round"/>'
    )


def rasse_orc(c):
    # Eckiger Blockkopf, schwere Brauen, große Hauer, die über das Kinn nach oben ragen.
    hauer = f'<path d="M19.5 52 L14.5 31 L28 47 Z" fill="{IV}" stroke="{D}" stroke-width="1.4" stroke-linejoin="round"/>'
    return (
        kreis(c)
        + f'<path d="M17 19 H47 L51 30 L48 42 L41 49 H23 L16 42 L13 30 Z" fill="{c}"/>'
        + f'<path d="M15.5 25 L31 31.5 V35 L15.5 30 Z" fill="{D}"/>'
        + spiegel(f'<path d="M15.5 25 L31 31.5 V35 L15.5 30 Z" fill="{D}"/>')
        + f'<path d="M26 40 H38 V43.5 H26 Z" fill="{D}"/>'
        + hauer
        + spiegel(hauer)
    )


def rasse_goblin(c):
    ohr = f'<path d="M21.5 29 L7 31 L11 40 L21.5 38 Z" fill="{c}"/>'
    return (
        kreis(c)
        + f'<ellipse cx="32" cy="34" rx="12" ry="14" fill="{c}"/>'
        + ohr
        + spiegel(ohr)
        + f'<path d="M23.5 29 L30 32 L23.5 35.5 Z" fill="{D}"/>'
        + spiegel(f'<path d="M23.5 29 L30 32 L23.5 35.5 Z" fill="{D}"/>')
        + f'<path d="M24 42 H40 V46 H24 Z" fill="{D}"/>'
        + f'<path d="M26 42 L28 45.5 L30 42 M30 46 L32 42.5 L34 46 M34 42 L36 45.5 L38 42" fill="{IV}"/>'
    )


def rasse_human(c):
    return (
        kreis(c)
        + f'<path d="M15 50 C15 41 22 38 32 38 C42 38 49 41 49 50 Z" fill="{c}"/>'
        + f'<circle cx="32" cy="26" r="10.5" fill="{c}"/>'
        + f'<path d="M21.5 25 C21.5 14 42.5 14 42.5 25 C40 19 24 19 21.5 25 Z" fill="{D}" opacity=".75"/>'
        + f'<path d="M27 35.5 H37 V39 H27 Z" fill="{c}"/>'
    )


def rasse_dwarf(c):
    return (
        kreis(c)
        + f'<path d="M20 28 C20 17 25 13 32 13 C39 13 44 17 44 28 Z" fill="{c}"/>'
        + f'<path d="M19 26.5 H45 V30 H19 Z" fill="{D}"/>'
        + f'<path d="M30.5 13 H33.5 V9.5 H30.5 Z" fill="{c}"/>'
        + f'<path d="M21 29 H43 V38 C43 46 38 52 32 52 C26 52 21 46 21 38 Z" fill="{c}" stroke="{D}" stroke-width="1.2"/>'
        + f'<path d="M25.5 32.5 H29 M35 32.5 H38.5" stroke="{D}" stroke-width="2.2" stroke-linecap="round"/>'
        + f'<path d="M29 37 H35 L32 41.5 Z" fill="{D}"/>'
        + f'<path d="M26 44 V49 M32 45 V51 M38 44 V49" stroke="{D}" stroke-width="1.5" stroke-linecap="round"/>'
    )


def rasse_gnom(c):
    return (
        kreis(c)
        + f'<path d="M33 9 C34 17 39 22 45 29 H19 C24 24 30 19 33 9 Z" fill="{c}"/>'
        + f'<path d="M17 28 Q32 24 47 28 Q32 33 17 28 Z" fill="{c}" stroke="{D}" stroke-width="1.2"/>'
        + f'<circle cx="32" cy="36.5" r="7.5" fill="{c}"/>'
        + f'<circle cx="32" cy="38" r="3.4" fill="{D}" opacity=".45"/>'
        + f'<path d="M23 41 C23 50 28 54 32 54 C36 54 41 50 41 41 C37 45 27 45 23 41 Z" fill="{c}" stroke="{D}" stroke-width="1.2"/>'
        + f'<circle cx="28.8" cy="34.2" r="1.3" fill="{D}"/><circle cx="35.2" cy="34.2" r="1.3" fill="{D}"/>'
    )


def rasse_alien(c):
    auge = f'<path d="M20.5 26 C26 28 31.5 33 31.5 39 C26 38 21 33 20.5 26 Z" fill="{D}"/>'
    return (
        kreis(c)
        + f'<path d="M32 11 C45 11 49 24 45 34 C42 43 36 50 32 52 C28 50 22 43 19 34 C15 24 19 11 32 11 Z" fill="{c}"/>'
        + auge
        + spiegel(auge)
    )


def rasse_voidborn(c):
    return (
        kreis(c)
        + f'<path d="M32 8 C33 24 40 31 56 32 C40 33 33 40 32 56 C31 40 24 33 8 32 C24 31 31 24 32 8 Z" fill="{c}"/>'
        + f'<circle cx="32" cy="32" r="6.5" fill="{D}"/><circle cx="32" cy="32" r="2.6" fill="{c}"/>'
    )


def rasse_animal(c):
    def zeh(x, y, w):
        return f'<ellipse cx="{x}" cy="{y}" rx="4.3" ry="6" transform="rotate({w} {x} {y})" fill="{c}"/>'

    return (
        kreis(c)
        + f'<path d="M32 30 C23 30 18 38 20.5 45 C23 51 28 48.5 32 48.5 C36 48.5 41 51 43.5 45 C46 38 41 30 32 30 Z" fill="{c}"/>'
        + zeh(17.5, 29, -25) + zeh(26, 19.5, -8) + zeh(38, 19.5, 8) + zeh(46.5, 29, 25)
    )


def rasse_tauren(c):
    horn = f'<path d="M22 25 C12 26 10 20 14 14 C16 20 19 21 23 21 Z" fill="{c}"/>'
    return (
        kreis(c)
        + horn + spiegel(horn)
        + f'<path d="M21 21 H43 L45 30 C45 36 41 39 40 45 C40 50 36 52 32 52 C28 52 24 50 24 45 C23 39 19 36 19 30 Z" fill="{c}"/>'
        + f'<circle cx="25.5" cy="30" r="2" fill="{D}"/><circle cx="38.5" cy="30" r="2" fill="{D}"/>'
        + f'<ellipse cx="32" cy="45" rx="6.5" ry="5" fill="{D}" opacity=".35"/>'
        + f'<circle cx="29.3" cy="45" r="1.5" fill="{D}"/><circle cx="34.7" cy="45" r="1.5" fill="{D}"/>'
    )


def rasse_demon(c):
    horn = f'<path d="M25 23 C17 23 13 19 17 13 C20 18 24 19 28 20 Z" fill="{c}"/>'
    return (
        kreis(c)
        + horn + spiegel(horn)
        + f'<path d="M32 20 C40 20 44 26 44 32 C44 40 38 48 32 53 C26 48 20 40 20 32 C20 26 24 20 32 20 Z" fill="{c}"/>'
        + f'<path d="M23.5 30 L30.5 34 L24 35.5 Z" fill="{D}"/>'
        + spiegel(f'<path d="M23.5 30 L30.5 34 L24 35.5 Z" fill="{D}"/>')
        + f'<path d="M28 44 L32 41 L36 44" stroke="{D}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>'
    )


def rasse_mutant(c):
    return (
        kreis(c)
        + f'<path d="M32 14 C41 12 49 20 47 30 C46 36 49 42 44 48 C39 53 28 53 22 49 C16 44 18 38 17 32 C15 22 22 15 32 14 Z" fill="{c}"/>'
        + f'<circle cx="32" cy="25" r="5.5" fill="{D}"/><circle cx="32" cy="25" r="2.2" fill="{c}"/>'
        + f'<circle cx="24" cy="37" r="4" fill="{D}"/><circle cx="24" cy="37" r="1.5" fill="{c}"/>'
        + f'<circle cx="40.5" cy="37" r="4" fill="{D}"/><circle cx="40.5" cy="37" r="1.5" fill="{c}"/>'
        + f'<path d="M26 46 L29 43.5 L32 46.5 L35 43.5 L38 46" stroke="{D}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>'
    )


def rasse_construct(c):
    zahn = "".join(
        f'<rect x="29" y="9.5" width="6" height="10" rx="1" transform="rotate({a} 32 32)" fill="{c}"/>'
        for a in range(0, 360, 45)
    )
    return kreis(c) + zahn + f'<circle cx="32" cy="32" r="15" fill="{c}"/><circle cx="32" cy="32" r="6.3" fill="{D}"/>'


def rasse_aqua(c):
    return (
        kreis(c)
        + f'<path d="M11 32 C19 19 36 19 44 32 C36 45 19 45 11 32 Z" fill="{c}"/>'
        + f'<path d="M42 32 L54 21 L50.5 32 L54 43 Z" fill="{c}"/>'
        + f'<circle cx="21" cy="29.5" r="2.4" fill="{D}"/>'
        + f'<path d="M29 24.5 C32 29 32 35 29 39.5" stroke="{D}" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
    )


def rasse_divine(c):
    strahl = "".join(
        f'<path d="M29.2 32 L32 7.5 L34.8 32 Z" transform="rotate({a} 32 32)" fill="{c}"/>' for a in range(0, 360, 45)
    )
    kurz = "".join(
        f'<path d="M30 32 L32 16 L34 32 Z" transform="rotate({a} 32 32)" fill="{c}" opacity=".7"/>' for a in range(22, 360, 45)
    )
    return kreis(c) + kurz + strahl + f'<circle cx="32" cy="32" r="10" fill="{c}"/><circle cx="32" cy="32" r="5" fill="{D}"/>'


def rasse_dragon(c):
    horn = f'<path d="M27 23 C20 20 18 14 21 8.5 C23 14 27 16 30 17 Z" fill="{c}"/>'
    return (
        kreis(c)
        + horn + spiegel(horn)
        + f'<path d="M32 12 L38 23 L46 22 L43 30 L46.5 37 L39 38.5 L36.5 50 L32 54 L27.5 50 L25 38.5 L17.5 37 L21 30 L18 22 L26 23 Z" fill="{c}"/>'
        + f'<path d="M22.5 28 L29.5 31 L23.5 32.5 Z" fill="{D}"/>'
        + spiegel(f'<path d="M22.5 28 L29.5 31 L23.5 32.5 Z" fill="{D}"/>')
        + f'<circle cx="29.2" cy="43" r="1.5" fill="{D}"/><circle cx="34.8" cy="43" r="1.5" fill="{D}"/>'
    )


def rasse_lizard(c):
    bein = (
        f'<path d="M28.5 25 L17 21 L14.5 27 M28 38 L17 40 L15 47" fill="none" stroke="{c}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>'
    )
    return (
        kreis(c)
        + bein + spiegel(bein)
        + f'<path d="M32 12 C38.5 12 38.5 21 37.5 28 C36.5 38 36.5 44 32 53 C27.5 44 27.5 38 26.5 28 C25.5 21 25.5 12 32 12 Z" fill="{c}"/>'
        + f'<circle cx="29.3" cy="17" r="1.5" fill="{D}"/><circle cx="34.7" cy="17" r="1.5" fill="{D}"/>'
    )


def rasse_plant(c):
    return (
        kreis(c)
        + f'<path d="M32 53 V34" stroke="{c}" stroke-width="3.6" stroke-linecap="round"/>'
        + f'<path d="M32 40 C21 40 13 34 12 23 C23 23 31 29 32 40 Z" fill="{c}"/>'
        + f'<path d="M32 34 C32 21 40 12 52 12 C52 25 44 34 32 34 Z" fill="{c}"/>'
        + f'<path d="M34.5 31 C38.5 25 43 20 48 16" stroke="{D}" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    )


RASSEN = {
    "Alien": ("#b8a6ff", rasse_alien),
    "Animal": ("#e5a94f", rasse_animal),
    "Aqua": ("#6bd9f0", rasse_aqua),
    "Construct": ("#8fb8d8", rasse_construct),
    "Demon": ("#ff6b5d", rasse_demon),
    "Divine": ("#f3c969", rasse_divine),
    "Dragon": ("#5fdc8a", rasse_dragon),
    "Dwarf": ("#f09a45", rasse_dwarf),
    "Elf": ("#8ee073", rasse_elf),
    "Gnom": ("#64d8f2", rasse_gnom),
    "Goblin": ("#b6d94a", rasse_goblin),
    "Human": ("#d9c4a1", rasse_human),
    "Lizard": ("#a6d65a", rasse_lizard),
    "Mutant": ("#e477c9", rasse_mutant),
    "Orc": ("#9fe14c", rasse_orc),
    "Plant": ("#5fc46a", rasse_plant),
    "Tauren": ("#d9923a", rasse_tauren),
    "Voidborn": ("#7d83ff", rasse_voidborn),
}

# ---------------------------------------------------------------- Klassen
ROT, GRUEN, BLAU, GELB = "#ff7b6e", "#9fe88d", "#8fbfff", "#f5c65b"


def klasse_tank(c):
    return (
        schild(c)
        + f'<path d="M19 16 H25 V21 H29.5 V16 H34.5 V21 H39 V16 H45 V27 H41 V44 H47 V49 H17 V44 H23 V27 H19 Z" fill="{c}"/>'
        + f'<path d="M29 44 V36 Q32 32 35 36 V44 Z" fill="{D}"/>'
    )


def klasse_mage(c):
    return (
        schild(c)
        + f'<path d="M33 9 C36 17 38 22 44 41 H20 C25 32 29 18 33 9 Z" fill="{c}"/>'
        + f'<path d="M16 43 Q32 38 48 43 Q32 50 16 43 Z" fill="{c}"/>'
        + f'<path d="{stern(32, 33, 5.6, 2.4)}" fill="{D}"/>'
    )


def klasse_berserker(c):
    klinge = f'<path d="M31 17 L13 10 C20 20 20 28 13 38 L31 31 Z" fill="{c}"/>'
    return (
        schild(c)
        + f'<rect x="30.4" y="10" width="3.2" height="43" rx="1.2" fill="{c}"/>'
        + klinge + spiegel(klinge)
        + f'<circle cx="32" cy="24" r="2.6" fill="{D}"/>'
    )


def klasse_warlord(c):
    return (
        schild(c)
        + f'<path d="M16 42 L15 21 L24 30 L32 15 L40 30 L49 21 L48 42 Z" fill="{c}"/>'
        + f'<rect x="16" y="44" width="32" height="5" rx="1.5" fill="{c}"/>'
        + f'<circle cx="32" cy="36" r="2.6" fill="{D}"/>'
    )


def klasse_sprinter(c):
    return (
        schild(c)
        + f'<path d="M15 17 L28 32 L15 47" fill="none" stroke="{c}" stroke-width="6" stroke-linejoin="miter" stroke-linecap="butt"/>'
        + f'<path d="M29 17 L42 32 L29 47" fill="none" stroke="{c}" stroke-width="6" stroke-linejoin="miter" stroke-linecap="butt"/>'
        + f'<path d="M43 24 L47 32 L43 40" fill="none" stroke="{c}" stroke-width="3" stroke-linejoin="miter" opacity=".6"/>'
    )


def dolch():
    return (
        '<path d="M32 8 L36.5 34 H27.5 Z" fill="C"/><rect x="21.5" y="34" width="21" height="4.2" rx="1.4" fill="C"/>'
        '<rect x="29.8" y="38" width="4.4" height="10" fill="C"/><circle cx="32" cy="50.5" r="3" fill="C"/>'
    )


def klasse_rogue(c):
    d = dolch().replace("C", c)
    return (
        schild(c)
        + f'<g transform="translate(32 32) scale(.95) rotate(40) translate(-32 -30)">{d}</g>'
        + f'<g transform="translate(32 32) scale(.95) rotate(-40) translate(-32 -30)">{d}</g>'
    )


def klasse_charger(c):
    return schild(c) + f'<path d="M37 10 L18 36 H29.5 L26 53 L46 26 H34.5 Z" fill="{c}"/>'


def klasse_overseer(c):
    return (
        schild(c)
        + f'<path d="M14.5 32 C22 21 42 21 49.5 32 C42 43 22 43 14.5 32 Z" fill="{c}"/>'
        + f'<circle cx="32" cy="32" r="8.4" fill="{D}"/><circle cx="32" cy="32" r="3.8" fill="{c}"/>'
    )


def klasse_templar(c):
    return (
        schild(c)
        + f'<path d="M28.5 20 H35.5 V43 L32 54 L28.5 43 Z" fill="{c}"/>'
        + f'<rect x="19" y="16.5" width="26" height="4.6" rx="1.5" fill="{c}"/>'
        + f'<rect x="29.6" y="9.5" width="4.8" height="8" fill="{c}"/>'
        + f'<path d="M32 24 V42" stroke="{D}" stroke-width="1.6" stroke-linecap="round"/>'
    )


def klasse_bard(c):
    return (
        schild(c)
        + f'<ellipse cx="22.5" cy="42" rx="6.8" ry="5" transform="rotate(-20 22.5 42)" fill="{c}"/>'
        + f'<ellipse cx="40.5" cy="37" rx="6.8" ry="5" transform="rotate(-20 40.5 37)" fill="{c}"/>'
        + f'<rect x="26.6" y="15" width="3.4" height="27" fill="{c}"/><rect x="44.6" y="10" width="3.4" height="27" fill="{c}"/>'
        + f'<path d="M26.6 15 L48 10 V17.5 L26.6 22.5 Z" fill="{c}"/>'
    )


def klasse_hero(c):
    return (
        schild(c)
        + f'<path d="{stern(32, 33, 21, 9)}" fill="{c}"/>'
        + f'<circle cx="32" cy="34" r="3.2" fill="{D}"/>'
    )


def klasse_badass(c):
    return (
        schild(c)
        + f'<path d="M32 12 C42 12 48 19 48 28 C48 33 45.5 36 43 38 V46 H21 V38 C18.5 36 16 33 16 28 C16 19 22 12 32 12 Z" fill="{c}"/>'
        + f'<circle cx="25" cy="29" r="5" fill="{D}"/><circle cx="39" cy="29" r="5" fill="{D}"/>'
        + f'<path d="M32 33 L34.6 39 H29.4 Z" fill="{D}"/>'
        + f'<path d="M26.5 41.5 V46 M32 41.5 V46 M37.5 41.5 V46" stroke="{D}" stroke-width="1.8"/>'
    )


def klasse_tactician(c):
    return (
        schild(c)
        + f'<circle cx="32" cy="19" r="6.6" fill="{c}"/>'
        + f'<rect x="24" y="25.5" width="16" height="3.6" rx="1.5" fill="{c}"/>'
        + f'<path d="M27 29 H37 C37 36 40 39 42.5 43 H21.5 C24 39 27 36 27 29 Z" fill="{c}"/>'
        + f'<rect x="19.5" y="43" width="25" height="5.2" rx="1.6" fill="{c}"/>'
    )


KLASSEN = {
    "Badass": (GELB, klasse_badass),
    "Bard": (GELB, klasse_bard),
    "Berserker": (ROT, klasse_berserker),
    "Charger": (GRUEN, klasse_charger),
    "Hero": (GELB, klasse_hero),
    "Mage": (BLAU, klasse_mage),
    "Overseer": (BLAU, klasse_overseer),
    "Rogue": (GRUEN, klasse_rogue),
    "Sprinter": (GRUEN, klasse_sprinter),
    "Tactician": (GELB, klasse_tactician),
    "Tank": (ROT, klasse_tank),
    "Templar": (BLAU, klasse_templar),
    "Warlord": (ROT, klasse_warlord),
}


def schreibe(ordner, name, inhalt):
    os.makedirs(ordner, exist_ok=True)
    with open(os.path.join(ordner, f"{name}.svg"), "w", encoding="utf-8") as f:
        f.write(HDR + inhalt + "</svg>\n")


def main():
    wurzel = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public")
    if "--ausgabe" in sys.argv:
        wurzel = sys.argv[sys.argv.index("--ausgabe") + 1]
    for n, (c, fn) in RASSEN.items():
        schreibe(os.path.join(wurzel, "race-icons"), n, fn(c))
    for n, (c, fn) in KLASSEN.items():
        schreibe(os.path.join(wurzel, "class-icons"), n, fn(c))
    print(f"{len(RASSEN)} Rassen, {len(KLASSEN)} Klassen nach {os.path.normpath(wurzel)}")


if __name__ == "__main__":
    main()
