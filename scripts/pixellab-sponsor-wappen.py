#!/usr/bin/env python3
"""Sponsor-Wappen (22.11.; seit 07.12. alle 200 Dachmarken, Freigabe Chris 07.12.).

    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-sponsor-wappen.py bestelle <brandId> [<brandId> ...]
    flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-sponsor-wappen.py ersetze <brandId> [<brandId> ...]
    python3 -I scripts/pixellab-sponsor-wappen.py guthaben
    python3 -I scripts/pixellab-sponsor-wappen.py liste

Chris, 22.11.: „generier nur die Sponsorenwappen, die gerade genutzt werden“. Stil der drei Probe-Wappen aus
scripts/pixellab-gm-portraets.py (LOGO_STIL): Wappenschild mit Metallrand, leeres Banner, eigenes Sinnbild, Farben an das
Vorbild angelehnt, kein kopiertes Logo. Das Wappen traegt KEINE Schrift; der Spielname steht in der App als Text daneben
(so kann auf dem Wappen nie ein anderer Name stehen als im Spiel).

Endpunkt /v2/create-image-pixflux, 96x96, no_background. Je Wappen genau EIN POST, KEINE Wiederholung (jede Ausnahme
bricht den Lauf ab; der Auftrag gilt als verbraucht). Ein Ziel, das schon existiert, wird uebersprungen. Reserve 150
Generationen: darunter bestellt das Skript nicht. Schluessel aus PIXELLAB_API_KEY oder (Cloud) aus dem Netzwerk-Proxy.
"ersetze" (07.12.) ist der bewusste zweite Auftrag von Hand fuer ein missratenes Wappen: ueberschreibt die Datei,
der alte quellen.json-Eintrag bleibt unter "ersetzt" am neuen stehen.
Requisiten/UI-Bilder, keine Figuren und keine Animationen. Herkunft: public/sprites/sponsoren/quellen.json.
"""
import base64
import io
import json
import os
import sys
import urllib.request

from PIL import Image

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://api.pixellab.ai/v2"
RESERVE = 150
ZIEL = os.path.join(WURZEL, "public", "sprites", "sponsoren")
STIL = ("heraldic sponsor crest, pointed shield shape with a thick riveted steel border, empty ribbon banner below the shield, "
        "flat bold shapes, centered, pixel art badge, 16-bit RPG style, clean dark outline, no text, no letters")

# Zweiter Auftrag nach einem Fehlgriff (bewusst, von Hand, mit geaendertem Sinnbild): eigener Saat-Versatz.
# Stil 2 (07.12.): der Schild steht VORN im Prompt und das Sinnbild ausdruecklich IM Schild, weil beim Stil vom 22.11. etwa
# jedes vierte Wappen ohne Schild kam (nur Sinnbild mit Banner, Raute, Rahmen; Review docs/design/pixellab-gm-sponsor-items-07-12.md).
# Gilt fuer Block 3 und fuer jedes "ersetze".
STIL2_VORN = "heraldic sponsor crest badge, classic pointed heater shield with a thick riveted steel border, inside the shield: "
STIL2_HINTEN = ("empty blank ribbon banner across the bottom of the shield, flat bold shapes, centered, whole shield visible, "
                "pixel art badge, 16-bit RPG style, clean dark outline, no text, no letters")
# "ersetze": Saat = 6000 + Platz + 300 + 100 je weiterem Versuch (von Hand hochzaehlen).
ERSETZ_VERSUCH = {"asics-running": 1, "fiat-automobili": 1, "hilti-befestigung": 1, "porsche-holding": 1}
SAAT_VERSATZ = {"sennheiser-audio": 200, "fiat-automobili": 100, "trumpf-lasertechnik": 100, "reebok-athletics": 100, "hp-hardware": 200}

# brandId -> (Spielname, Sinnbild). Reihenfolge = Saat (6000 + Platz).
# Block 1: Vertraege im Spielstand new-game-1795114260527-nzr0z9 (Chris, Saison 1), Block 2: zusaetzlich
# new-game-1785412846578-h0z7cl (zweiter aktiver Spielstand).
WAPPEN = [
    ("evonik-materials", "Evonix Materials", "glowing violet hexagonal crystal with a small molecule of three linked spheres on a deep purple field"),
    ("sennheiser-audio", "Sennhauser Audio", "silver studio microphone with blue sound wave rings on a bright teal field"),
    ("kuka-automation", "Kuxa Automation", "orange industrial robot arm with a gripper claw on a light grey field with an orange band"),
    ("porsche-holding", "Porschen Holding", "silver steering wheel with a pair of white feathered wings on a dark red field with a silver band"),
    ("rewe-united", "Rewo United", "red shopping basket filled with a carrot, an apple and a bread loaf on a white field with a red band"),
    ("hannover-rueck", "Hannober Rück", "open blue umbrella sheltering a small grey stone tower on a navy blue and white field"),
    ("hilti-befestigung", "Hilto Befestigung", "red power hammer drill with a steel drill bit on a white field with a red band"),
    ("miele-hausgeraete", "Miela Hausgeräte", "white front loading washing machine with a round glass door and soap bubbles on a dark red field"),
    ("wdr-sport", "WRD Sportpartner", "broadcast television camera on a tripod with a silver referee whistle on a blue field"),
    ("schaeffler-antrieb", "Schäffner Antrieb", "steel ball bearing ring inside a green gear wheel on a white and green field"),
    ("hella-fahrzeuglicht", "Hellix Fahrzeuglicht", "round car headlight shining bright yellow light beams on a dark blue field"),
    ("mahle-motoren", "Mahlke Motoren", "steel engine piston with connecting rod on a blue field with an orange stripe"),
    ("toom-werkstadt", "Tumm Werkstatt", "crossed hammer and wrench above a small workbench on a green field with a red band"),
    ("basf-chemie", "BASK Chemie Partner", "glass laboratory flask with bubbling bright blue liquid on a white and blue field"),
    ("deichmann-schuhe", "Deichmeier Schuhe", "brown leather ankle boot with laces on a green and white field"),
    ("hermes-paket", "Hermos Paket", "brown parcel box with two white feathered wings on a light blue field"),
    ("conrad-elektronik", "Konradin Elektronik", "green circuit board chip with a yellow lightning bolt on a blue field"),
    ("webasto-comfort", "Webasco Comfort", "orange flame and white snowflake side by side on a field split into dark blue and light blue"),
    ("trumpf-lasertechnik", "Trumpfel Lasertechnik", "bright red laser beam hitting a steel gear wheel with yellow sparks on a royal blue field"),
    ("montblanc-writing", "Montblanko Writing", "golden fountain pen nib below a white snowy mountain peak on a midnight blue field"),
    ("leica-kamera", "Leiko Kamera", "silver vintage rangefinder photo camera with a round lens on a red field"),
    ("fressnapf-tierbedarf", "Fresstrog Tierbedarf", "pet food bowl with a white bone and a paw print above it on a green field"),
    ("dr-oetker", "Dr. Oedeker Gastronomie", "white chef hat above a whisk and a wobbly pudding on a red field with a white band"),
    ("fiat-automobili", "Fiato Automobili", "little red city car with round headlights seen from the front in the middle of a white field with a green stripe on the left and a red stripe on the right"),
    ("fischer-duebelwerke", "Fischler Dübelwerke", "grey wall plug dowel with a steel screw and a small red fish above it on a white field with a red band"),
    ("general-motors", "Generic Motors", "silver V8 engine block on a royal blue field with a white underline stripe"),
    ("penny-markt", "Pfennig Markt", "big shiny copper penny coin on a red field with a yellow band"),
    ("toyota-way", "Toyato Way Mobility", "silver compact car silhouette in front of a red rising sun disc on a white field"),
    ("hornbach-co", "Hornberg & Co", "curled ram horn above a grey mountain peak on an orange field with a black band"),
    ("deutsche-bank", "Teutonia Bank Partner", "stone bank building with columns and a gold coin above it on a deep blue field with a white diagonal stripe"),
    ("chrysler-motors", "Kreisler Motors", "muscle car front grille with a pair of silver wings on a dark blue field"),
    ("jaguar-land-rover", "Jagwar Land Roamer", "leaping spotted jaguar cat above a green hill on a dark green field"),
    # Block 2
    ("bertelsmann-content", "Bertelsmeier Content", "open book with a film strip rising out of its pages on a blue field"),
    ("douglas-beauty", "Dougall Beauty", "elegant glass perfume bottle with a golden cap on a mint turquoise field"),
    ("infineon-chips", "Infinitron Chips", "square microchip with golden pins and a glowing infinity loop on a blue field with a red corner"),
    ("prosieben-media", "ProAcht Media", "red retro television set with an eight pointed white star on its screen on a dark red field"),
    ("ferrari-corse", "Ferrali Corse", "red racing car seen from the front on a yellow field with a green white red stripe on top"),
    ("apple-core", "Apfelkern Technology", "eaten apple core with a green leaf on a light silver field"),
    ("zalando-fashion", "Zalendo Fashion", "orange clothes hanger carrying a white dress on a white field with an orange band"),
    ("renault-mobility", "Renolt Mobility", "silver faceted diamond gemstone above a black car wheel on a bright yellow field"),
    ("reebok-athletics", "Reebuk Athletics", "plain white sports sneaker without any logo next to a red dumbbell on a royal blue field with a red band"),
    ("metaworld-social", "Metaworld Social", "blue globe surrounded by three white speech bubbles on a bright blue field"),
    ("netto-markendiscount", "Nettio Markendiscount", "red shopping cart with a price tag on a yellow field with a red band"),
    ("kuehne-nagel-fracht", "Kühle & Nagel Fracht", "container cargo ship above a silver anchor on a navy blue field"),
    ("loreal-cosmetics", "LaRoyal Cosmetics", "golden lipstick with a small golden crown above it on a deep magenta field"),
    ("adobe-creative", "Abode Creative", "crossed paintbrush and pencil in front of a small white house on a bright red field"),
    ("unilever-brands", "Unilover Brands", "white heart shape made of leaves and flowers on a blue field"),
    ("nike-just-do-it", "Nikay Sportswear", "white running shoe with a feathered wing at the heel on a bright orange field"),
    ("carlsberg-brewery", "Karlsbrau Brewery", "glass beer mug with white foam and green hop leaves on a dark green field"),
    ("hp-hardware", "HQ Hardware", "beige desktop computer with monitor, keyboard and a small printer, in the middle of a royal blue field"),
    ("enbw-strom", "EnWB Strom", "white wind turbine with a yellow lightning bolt on a blue field with an orange band"),
    ("canon-imaging", "Kanon Imaging", "big camera lens with a red ring and glass reflections on a white field with a red band"),
    # Block 3 (07.12., Freigabe Chris „ALLE benötigten für die Sponsoren“): die uebrigen 145 Dachmarken des Katalogs
    # lib/sponsor/sponsor-brand-parents.ts. Eigene Sinnbilder aus Branche und Spielname, bewusst NICHT das Logo des Vorbilds.
    ("obi-baumarkt", "Oberbau Baumarkt", "orange beaver holding a wooden hammer on a white field with an orange band"),
    ("bauhaus-arena", "Bauhütte Arena", "red brick wall being built with a steel trowel on a white field with a red band"),
    ("hagebau-united", "Hagelbau United", "garden shovel and rake crossed over a small green hedge on a white field with a red band"),
    ("aldi-nordpack", "Alldi Nordpack", "stack of three cardboard boxes with a low price tag on a dark blue field with an orange and light blue stripe"),
    ("lidl-plus", "Liedl Plus", "yellow shopping bag full of groceries with a big plus sign on a blue field with a red band"),
    ("kaufland-gruppe", "Kaufwald Gruppe", "green fir forest with a red market stall in front on a white field with a red band"),
    ("metro-grosshandel", "Metra Großhandel", "wooden pallet stacked high with yellow crates on a dark blue field with a yellow band"),
    ("siemenswerk", "Simmenswerk AG", "steel turbine wheel with teal blades on a white field with a teal band"),
    ("bosch-hausgeraete", "Bosko Hausgeräte", "silver spark plug crossed with a red wrench on a white field with a red band"),
    ("sap-business", "SOP Business Cloud", "white cloud with three small blue data bars inside on a bright blue field with a gold stripe"),
    ("bayer-pharma", "Baier Pharma Labs", "green and blue medicine capsule pill crossed with a glass test tube on a white field"),
    ("linde-gases", "Lindau Gases", "two steel gas cylinders with blue caps and rising bubbles on a light blue field"),
    ("thyssen-stahl", "Thürsen Stahl", "glowing orange steel beam on a black anvil on a dark blue field with sparks"),
    ("continental-reifen", "Kontinent Reifen", "black rubber tire with deep tread rolling on an orange field with a black band"),
    ("zf-getriebe", "ZG Getriebe", "three interlocking steel gear wheels on a royal blue field with a white band"),
    ("bmw-motoren", "BMV Motoren", "six cylinder engine block with a blue and white checkered pennant flag behind it on a black field"),
    ("mercedes-mobilitaet", "Mercator-Bänz Mobilität", "silver luxury limousine car seen from the front under a silver compass rose on a black field"),
    ("volkswagen-gruppe", "Völkerwagen Gruppe", "small round friendly beetle shaped blue car seen from the side on a white field with a blue band"),
    ("audi-sport", "Audix Sport Partner", "silver racing car seen from the front with a black and white checkered flag behind it on a red and black field, no writing"),
    ("opel-motors", "Opelt Motors", "yellow family car with a white speed stripe on a black field with a yellow band"),
    ("man-truck", "MÄN Truck & Bus", "big heavy truck seen from the front with a chrome grille on a dark blue field with a silver band"),
    ("allianz-versicherung", "Alleanz Versicherung", "blue shield guarded by a golden eagle feather and a small house on a white field with a blue band"),
    ("muenchener-rueck", "Münchhausen Rück", "old baron in a tricorn hat riding a flying cannonball on a dark blue field"),
    ("commerzbank-sport", "Kommerzbank Sport", "yellow piggy bank with a golden coin dropping in on a dark grey field with a yellow band"),
    ("sparkassen-allianz", "Sparkasten Allianz", "red savings box with a coin slot and a golden coin above it on a white field with a red band"),
    ("dws-investments", "DVS Investments", "rising green stock chart arrow over three gold coin stacks on a navy blue field"),
    ("talanx-gruppe", "Talanix Gruppe", "red falcon talon gripping a golden ring on a white field with a red band"),
    ("ergo-versicherung", "Ergono Versicherung", "red safety helmet over two shaking hands on a white field with a red band"),
    ("uniper-finance", "Unipor Energy Finance", "blue gas flame above a stack of gold coins on a dark teal field"),
    ("telekom-mobil", "Telecom Teutonia Mobil", "magenta telephone handset with signal waves on a white field with a magenta band"),
    ("vodafone-arena", "Wodaphone Arena Partner", "red mobile phone with a white speech bubble above it on a white field with a red band"),
    ("o2-telefonica", "Oh2 Telefonika", "cluster of blue water bubbles with a small phone antenna tower on a deep blue field"),
    ("rtl-deutschland", "RTK Deutschland", "retro television with three screens colored red, yellow and blue on a dark field"),
    ("axel-springer", "Axel Sprenger Media", "old printing press with a rolled newspaper on a white field with a blue and red band"),
    ("deutsche-bahn", "Teutonia Bahn Mobilität", "red and white high speed train seen from the front on rails on a white field with a red band"),
    ("lufthansa-sky", "Luftbansa Sky Partner", "white swallow bird flying above white clouds in front of a yellow sun disc on a dark blue field"),
    ("eurowings-connect", "Euroschwingen Connect", "small passenger airplane with magenta wing tips on a white and sky blue field"),
    ("dhl-logistik", "DXL Logistik", "yellow delivery van with a red speed stripe on a yellow field with a red band"),
    ("tchibo-kaffee", "Tschimbo Kaffee", "steaming blue coffee cup with a golden coffee bean on a dark blue field with a gold band"),
    ("haribo-suesswaren", "Harimbo Süßwaren", "glass jar full of colorful gummy fruit sweets with a red lid on a white field with a red and yellow band"),
    ("ritter-sport", "Ritterburg Sport", "square chocolate bar held by a small knight helmet with a red plume on a field of colorful squares"),
    ("henkel-waschmittel", "Henkelmann Waschmittel", "white laundry detergent bottle with soap bubbles on a red field with a white band"),
    ("adidas-sport", "Adivas Sport Performance", "white football boot with a laurel wreath around it on a black field with a white band"),
    ("puma-athletica", "Pumao Athletica", "black panther head roaring seen from the front on a red field with a white band"),
    ("hugo-boss", "Hugo Bosser Premium", "black tuxedo jacket with a bow tie on a tailor dummy on a silver grey field"),
    ("otto-versand", "Ottokar Versand", "red parcel with a white ribbon bow and a mail order catalogue on a white field with a red band"),
    ("mediamarkt-saturn", "Medienmarkt Jupiter", "red flat screen television with a ringed planet on its screen on a black field with a red band"),
    ("beiersdorf-nivea", "Beiersburg Nivella", "round dark blue cream tin with a white cream swirl on a white field with a blue band"),
    ("wuerth-handwerk", "Würtz Handwerk", "steel screw and hex nut crossed with a red screwdriver on a white field with a red band"),
    ("teslara-motors", "Teslara Motors", "sleek white electric car with a blue lightning bolt above it on a dark red field"),
    ("microsoft-dynamics", "Mikroweich Dynamics", "soft white cloud above an open laptop computer on a blue field with four small colored squares in the corners"),
    ("flixnet-media", "Flixnet Media", "red film clapperboard with a bucket of popcorn on a black field with a red band"),
    ("oracle-enterprise", "Orakel Enterprise", "glowing crystal ball on a golden stand with a red database cylinder behind it on a dark red field"),
    ("ibm-watson", "IBN Wattson Tech", "blue robot brain with glowing circuit lines on a dark blue field with horizontal light blue stripes"),
    ("salesforce-crm", "Salesforge CRM", "blue anvil with a hammer forging a small white cloud on a sky blue field"),
    ("honda-engineering", "Hanta Engineering", "red motorcycle engine with a silver wing on one side on a white field with a red band"),
    ("volvo-safety", "Volvox Safety Motor", "steel seat belt buckle in front of a sturdy blue station wagon car on a silver field with a blue band"),
    ("shell-energy", "Muschel Energy", "spiral conch sea shell with a small orange flame on top on a yellow field with a red band"),
    ("total-energies", "Totalis Energies", "oil drilling tower with a sun of red, orange and blue rays behind it on a white field"),
    ("nike-just-win", "Nyke Just Win", "golden winner trophy cup with a pair of white wings on a black field with an orange band"),
    ("cola-classic", "Koka-Kolla Beverages", "glass bottle of dark brown cola with fizzy bubbles on a red field with a white band"),
    ("golden-arches", "Mac Dougall's Restaurants", "cheeseburger with a paper box of golden french fries on a red field with a yellow band"),
    ("starbucks-coffee", "Sternbucks Coffee Co", "white paper coffee cup with a green sleeve and a small white star above it on a dark green field"),
    ("mastercard-payments", "Meistercard Payments", "golden credit card with a master craftsman crown above it on a dark field with a red and orange band"),
    ("visa-worldwide", "Visum Worldwide", "blue passport booklet with a golden stamp and a small globe on a white field with a blue and gold band"),
    ("fedex-express", "Fedox Express", "purple and orange delivery truck with speed lines on a white field with a purple band"),
    ("ups-brown", "UPZ Braun Logistics", "brown parcel box with a golden cord and a brown delivery cap on top on a dark brown field with a gold band"),
    ("pfizer-pharma", "Pfeifer Pharma", "blue oval pill tablet with a silver pan flute on a white field with a blue band"),
    ("johnson-health", "Jackson & Jackson Health", "white first aid kit box with a red cross and a roll of bandage on a red field with a white band"),
    ("emirates-airlines", "Emiratos Airlines", "large white jumbo jet above golden desert dunes on a red field with a gold band"),
    ("qatar-sky", "Qatara Sky Airways", "white airplane tail fin with a maroon falcon head on a maroon field with a grey band"),
    ("heineken-brewery", "Heinicken Brewery", "green beer bottle with a white foam crown and hop cones on a green field with a silver band"),
    ("ikea-home", "IKEO Home Arena", "wooden flat pack bookshelf with a small hex key tool on a blue field with a yellow band"),
    ("edeka-frischemarkt", "Edeko Frischemarkt", "fresh vegetables basket with lettuce, tomato and cheese on a yellow field with a blue band"),
    ("dm-drogeriemarkt", "dn Drogeriemarkt", "white shampoo bottle with a red heart and a yellow flower on a white field with a red and yellow band"),
    ("rossmann-drogerie", "Rossmeier Drogerie", "red seahorse with a toothbrush on a white field with a red band"),
    ("galeria-kaufhof", "Galeria Kaufhalle", "grand department store building with green awnings on a white field with a green band"),
    ("zeiss-optik", "Zeuss Optik", "brass microscope with a blue glass lens on a white field with a deep blue band"),
    ("stihl-motorgeraete", "Stiehl Motorgeräte", "orange chainsaw cutting a wooden log on a white field with an orange band"),
    ("sky-deutschland-sport", "Himmel Deutschland Sport", "satellite dish under a sky of blue, purple and orange stripes with a white football on a dark field"),
    ("brose-fahrzeugteile", "Brosse Fahrzeugteile", "car door with an electric window motor and a small gear on a white field with a red band"),
    ("recaro-sitze", "Rekaro Sitze", "black racing bucket seat with red stripes on a silver field with a red band"),
    ("dekra-pruef", "Dekrax Prüfstelle", "green check mark on a clipboard with a magnifying glass on a white field with a green band"),
    ("knorr-bremssysteme", "Knarr Bremssysteme", "steel brake disc with a red brake caliper on a dark blue field with a white band"),
    ("eon-energie", "E.ONN Energie", "red power plug with a glowing light bulb on a white field with a red band"),
    ("rwe-power-partner", "RVE Power Partner", "three wind turbines over a blue power pylon on a white field with a blue band"),
    ("viessmann-waerme", "Wiessmann Wärmesysteme", "orange boiler heater with a warm red flame and a house outline on a white field with an orange band"),
    ("db-schenker-fracht", "TB Schenkel Fracht", "freight train locomotive pulling a blue container wagon on a white field with a blue and red band"),
    ("dachser-logistik", "Dachsbau Logistik", "badger carrying a yellow parcel on its back on a blue field with a yellow band"),
    ("samsung-electronics", "Samsang Electronics", "blue smartphone with three small stars on its screen on a dark blue field with a white band"),
    ("lg-electronics", "LJ Electronics", "thin flat television showing a pink and red sunset on a white field with a dark red band"),
    ("sony-entertainment", "Sonnie Entertainment", "black game controller with a pair of headphones above it on a white field with a black band"),
    ("panasonic-systems", "Panasonik Systems", "silver rechargeable battery with a blue lightning bolt on a white field with a blue band"),
    ("intel-processors", "Inteil Processors", "square blue processor chip with golden pins seen from above on a white field with a light blue band"),
    ("nvidia-graphics", "Envidia Graphics", "green graphics card with two fans and glowing green light on a black field with a green band"),
    ("amd-semiconductor", "AMB Semiconductor", "red and black processor chip with an orange arrowhead on a black field with a red band"),
    ("dell-technologies", "Dahl Technologies", "grey office tower computer with a tilted blue monitor on a white field with a blue band"),
    ("lenovo-computing", "Lenavo Computing", "open red and black laptop computer with a small red dot in the middle of its keyboard on a white field with a red band"),
    ("xiaomi-mobile", "Xiaomu Mobile", "orange smartphone with a small white rabbit with a red star cap on an orange field"),
    ("huawei-networks", "Huwai Networks", "red radio antenna tower sending red signal waves on a white field with a red band"),
    ("philips-healthtech", "Filipps Healthtech", "white heart monitor screen with a green pulse line under two small stars on a blue field"),
    ("cisco-networking", "Cisko Networking", "blue network router with two antennas and three glowing network cables on a white field with a blue band"),
    ("ford-motor-company", "Fjord Motor Company", "classic old black model car with big spoked wheels in front of a blue fjord with mountains on a blue field"),
    ("hyundai-motor-group", "Hyondai Motor Group", "silver sedan car driving over a blue slanted road on a white field with a dark blue band"),
    ("kia-motors", "Kiya Motors", "red sporty hatchback car with a tiger nose grille on a white field with a red and black band"),
    ("nissan-motor", "Nissen Motor", "silver electric car in front of a red sun disc with a horizontal silver bar on a white field"),
    ("mazda-motor", "Mazdi Motor", "red sports roadster car with a pair of small silver wings above it on a dark grey field"),
    ("peugeot-automobiles", "Peujot Automobiles", "small blue hatchback car under a ribbon in blue, white and red on a silver field with a dark blue band"),
    ("lamborghini-automobili", "Lambargini Automobili", "low yellow wedge shaped supercar seen from the front on a black field with a gold band"),
    ("skoda-auto", "Skodra Auto", "green racing bicycle next to a small green car on a white field with a green band"),
    ("michelin-reifen", "Mitchelin Reifen", "black car tire wearing a white chef hat with a golden star above it on a blue field with a yellow band"),
    ("pirelli-tyres", "Pirelo Tyres", "black racing tire with a yellow stripe on its sidewall on a red field with a yellow band"),
    ("goodyear-tires", "Goodyard Tires", "silver airship blimp flying above a black tire on a blue field with a yellow band"),
    ("harley-davidson", "Harly-Davison", "heavy black chopper motorcycle with chrome pipes on an orange field with a black band"),
    ("carrefour-retail", "Carrefort Retail", "crossroads signpost with a red arrow and a blue arrow above a shopping cart on a white field"),
    ("walmart-stores", "Walmarkt Stores", "big blue shopping cart filled with boxes on a blue field with a yellow band"),
    ("costco-wholesale", "Costko Wholesale", "giant bulk pack of stacked tin cans on a warehouse shelf on a white field with a red and blue band"),
    ("zara-fashion", "Zora Fashion", "elegant black coat on a clothes hanger with a shopping bag on a cream white field with a black band"),
    ("hm-fashion", "H&N Fashion", "red t-shirt and a red shopping bag on a white field with a red band"),
    ("uniqlo-basics", "Uniklo Basics", "neatly folded stack of plain colorful t-shirts on a white field with a red square corner"),
    ("levis-jeans", "Levvi's Jeans", "blue denim jeans with copper rivets and a brown leather patch on a red field"),
    ("gucci-luxury", "Gucchi Luxury", "elegant brown leather handbag with a golden clasp and a golden tassel on a black field with a gold band"),
    ("rolex-timepieces", "Rolux Timepieces", "golden wrist watch with a small diamond above it on a dark green field with a gold band"),
    ("nestle-nutrition", "Nestel Nutrition", "milk bottle next to a spoon of brown cocoa powder and a wheat ear on a white field with a brown band"),
    ("pepsico-beverages", "PapsiCo Beverages", "blue soda can next to a bag of potato chips on a field split into red, white and blue"),
    ("danone-dairy", "Danona Dairy", "white yogurt cup with a spoon and a strawberry on a white field with a blue band"),
    ("procter-gamble", "Prokter & Gambel", "crescent moon with stars above a bar of soap with bubbles on a dark blue field"),
    ("kelloggs-cereals", "Kellock's Cereals", "bowl of golden corn flakes with milk and a spoon under a rising sun on a white field with a red band"),
    ("mars-confectionery", "Mors Confectionery", "chocolate caramel bar in front of a small red planet on a black field with a red band"),
    ("ferrero-suesswaren", "Ferrara Süßwaren", "golden wrapped round chocolate praline with a hazelnut on a brown field with a gold band"),
    ("lindt-schokolade", "Lindtz Schokolade", "chocolate bar with a golden ribbon in front of a white alpine mountain on a light blue field with a gold band"),
    ("guinness-stout", "Guinnis Stout", "pint glass of black stout beer with a creamy white head and a green shamrock leaf on a black field with a gold band"),
    ("under-armour-gear", "Unter Amour Gear", "black compression sports shirt with a steel shoulder armor plate on a red field with a black band"),
    ("new-balance-running", "Neu Balanz Running", "big plain grey running shoe without any logo standing on a brass balance scale on a white field with a red band"),
    ("asics-running", "Asyx Running", "blue stopwatch above a red running track curve with white lanes on a white field with a blue band"),
    ("converse-classics", "Conversa Classics", "black high top canvas sneaker with white rubber toe cap and a basketball on a white field with a black band"),
    ("decathlon-sport", "Dekathlon Sport", "tennis racket, football and bicycle wheel arranged together on a bright blue field with a white band"),
    ("paypal-payments", "PayPol Payments", "two overlapping blue coins with a white hand shake between them on a white field with a blue band"),
    ("american-express", "Americano Express", "small espresso cup on a blue credit card with a roman centurion helmet above it on a blue field with a white band"),
    ("hsbc-banking", "HSBK Banking", "red and white lantern above a stone bank vault door on a white field with a red band"),
    ("barclays-bank", "Barkley's Bank", "turquoise bank building with columns and a flag on the roof on a white field with a turquoise band"),
    ("ubs-wealth", "UBX Wealth", "three golden keys crossed over a stack of gold bars on a black field with a red band"),
    ("jpmorgan-chase", "JPMorgen Chaser", "sunrise over a skyscraper skyline with a golden coin sun on a dark blue field with a brown band"),
    ("santander-bank-partner", "Santandor Bank Partner", "red flame shaped torch above a golden coin on a white field with a red band"),
    ("zurich-insurance", "Zürick Insurance", "blue lake with a white swan and a small clock tower on a white field with a blue band"),
]
BLOCK3_AB = next(i for i, w in enumerate(WAPPEN) if w[0] == "obi-baumarkt")
# Die drei Probe-Wappen vom 22.11. stehen in scripts/pixellab-gm-portraets.py (ICONS); fuer "ersetze" hier ihr Sinnbild.
PROBE = {
    "red-stag-energy": ("Red Stag Energy", "red stag head with big antlers in front of a yellow sun disc on a dark blue and silver field"),
    "rainforest-commerce": ("Rainforest Commerce", "green jungle tree growing out of an open brown shipping box on a black field with an orange band"),
    "alphasearch-global": ("Alphasearch Global", "golden magnifying glass over a blue globe on a white field with a blue, red, yellow and green band"),
}


def kopf():
    h = {"Content-Type": "application/json"}
    k = os.environ.get("PIXELLAB_API_KEY")
    if k:
        h["Authorization"] = f"Bearer {k}"
    return h


def einmal(method, pfad, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + pfad, data=data, method=method, headers=kopf())
    with urllib.request.urlopen(req, timeout=240) as r:
        return json.loads(r.read())


def guthaben():
    return einmal("GET", "/balance")["subscription"]["generations"]


def bestelle(brand_id, ersetzen=False):
    if brand_id in PROBE:
        platz = 900 + sorted(PROBE).index(brand_id)
        name, sinnbild = PROBE[brand_id]
    else:
        platz = next(i for i, w in enumerate(WAPPEN) if w[0] == brand_id)
        _, name, sinnbild = WAPPEN[platz]
    datei = brand_id + ".png"
    ziel = os.path.join(ZIEL, datei)
    if os.path.exists(ziel) != ersetzen:
        print(f"{datei}: {'fehlt, nichts zu ersetzen' if ersetzen else 'existiert schon'}, uebersprungen")
        return
    vorher = guthaben()
    if vorher - 1 < RESERVE:
        sys.exit(f"Guthaben {vorher:.1f}: Reserve {RESERVE} waere beruehrt, Abbruch")
    stil2 = ersetzen or brand_id in PROBE or platz >= BLOCK3_AB
    prompt = f"{STIL2_VORN}{sinnbild}, {STIL2_HINTEN}" if stil2 else f"{sinnbild}, {STIL}"
    saat = 6000 + platz + (300 + 100 * ERSETZ_VERSUCH.get(brand_id, 0) if ersetzen else SAAT_VERSATZ.get(brand_id, 0))
    body = {"description": prompt, "image_size": {"width": 96, "height": 96}, "no_background": True, "seed": saat}
    r = einmal("POST", "/create-image-pixflux", body)  # genau ein POST; jede Ausnahme bricht den Lauf ab
    b = r["image"]["base64"]
    if "," in b[:40]:
        b = b.split(",", 1)[1]
    Image.open(io.BytesIO(base64.b64decode(b))).convert("RGBA").save(ziel, "PNG", optimize=True)
    gen = (r.get("usage") or {}).get("generations")
    nachher = guthaben()
    qpfad = os.path.join(ZIEL, "quellen.json")
    q = json.load(open(qpfad))
    alt = q.get(datei) if ersetzen else None
    q[datei] = {"paket": "PixelLab", "endpunkt": "/create-image-pixflux", "groesse": "96x96",
                "bezug": f"Sponsor {brand_id} ({name}), Banner leer", "saat": saat, "generationen": gen,
                "guthaben_vorher": round(vorher, 2), "guthaben_nachher": round(nachher, 2), "prompt": prompt}
    if alt:
        q[datei]["ersetzt"] = [*alt.pop("ersetzt", []), alt]
    json.dump(q, open(qpfad, "w"), indent=1, ensure_ascii=False)
    print(json.dumps({"datei": datei, "usage": r.get("usage"), "vorher": round(vorher, 2), "nachher": round(nachher, 2)}), flush=True)


def main():
    art = sys.argv[1] if len(sys.argv) > 1 else ""
    if art == "guthaben":
        print(guthaben())
    elif art == "liste":
        for b, n, _ in WAPPEN:
            print(b, "|", n, "|", "da" if os.path.exists(os.path.join(ZIEL, b + ".png")) else "fehlt")
    elif art in ("bestelle", "ersetze"):
        for b in sys.argv[2:]:
            bestelle(b, ersetzen=art == "ersetze")
    else:
        sys.exit("bestelle <brandId> ... | ersetze <brandId> ... | guthaben | liste")


if __name__ == "__main__":
    main()
