# Shanghai Explorer

**Play:** https://aenexyz.github.io/Shanghai-Explorer/

## The game

Locals wave you down for a lift on the back of your bicycle. They speak Mandarin, shown in pinyin with English underneath and read aloud when the device has a Chinese voice. Take them where they want to go, ride smoothly for better tips, and spend the coins in the garage.

| Vehicle | Top speed | Trips people book |
|---|---|---|
| Bicycle | 40 km/h | up to 900 m |
| Motorbike, ¥280 | 60 km/h | up to 1.6 km |
| Tuned engine, ¥380 | 70 km/h | up to 2.4 km |
| Big engine, ¥700 | 80 km/h | anywhere in central Shanghai |
| Racing engine, ¥1200 | 90 km/h | also between the city and the airport |

Crashes and fast rides over kerbs wear the motorbike down. Below 40% it loses speed, below 30% it smokes, and at 0% it limps at 20 km/h and nobody will book it. The garage repairs it for ¥35 to ¥80 depending on the engine, or part of the way with fewer coins. The bicycle never wears out.

People out for a walk say Mandarin words and phrases, shown in characters and pinyin. Go close and choose the English meaning from three answers (tap, or press 1, 2 or 3): a word pays ¥1, a phrase ¥2. The 185 entries in `src/data/flashcards.json` come from the Mandarin Flashcards site. The quiz is in `src/game/talk.js`, the behaviour in `src/game/Bystanders.js`.

A full day lasts 16 minutes: about 11 of daylight and 5 of night (`src/world/daylight.js`). After dark the street lamps, windows, shops, signs, the Bund and the towers across the river light up, and the bike has a lamp. The pause menu can hold it at day or night. Pictures that only float up at night are listed under `PICTURES` in `src/world/places.js`.

The two old department stores at Nanjing Road and Zhejiang Middle Road (Wing On and the Sincere building) are modelled by hand in `src/world/nanjing3d.js`. The watch advertisement on the corner is invented.

Chen Yi Square, the Palace Hotel and Bund 18 are in `src/world/chenyi.js`. The Pudong riverside and the boats are in `src/world/lujiazui.js`: footprints come from the map, while heights and colours are matched to a photograph.

There is no server or database. Progress is saved in the player's own browser. Prices, fares and speeds are all in `src/game/economy.js`; everything people say is in `src/game/speech.js`.

Every push to `main` runs the tests and publishes the game through `.github/workflows/pages.yml`.


A browser-based third-person exploration game. Land at Pudong Airport, ride metro Line 2 into the city, then walk, run or cycle through central Shanghai, built from real map data: Nanjing Road, the Bund, Waibaidu Bridge, People's Square and Yu Garden, with Lujiazui across the river.

## Run it

Needs Node 22.12 or newer.

```
npm install
npm run dev      # then open the address it prints; phones on the same Wi-Fi can use the "Network" address
npm test         # physics, collision and layout tests
npm run build    # static site in dist/, ready for GitHub Pages
```

`npm run build:single` puts the whole game in one HTML file, `dist-single/index.html`.

## Controls

| | Desktop | Touch |
|---|---|---|
| Move | W A S D or arrows | Left stick |
| Run, or pedal harder | Shift | Run (on foot) |
| Look | Mouse (click the view to capture it, Esc to release) | Drag the view |
| Get on or off the bicycle | B | Ride / Get off |
| Brake | S or Space | Brake |
| Open a landmark picture when near | E, or click it | Tap it, or View picture |
| Take the metro at an entrance | E | Take the metro |
| Pick up a passenger | E | Orange button |
| Garage | G | ¥ button |
| Bell, map, pause | R, M, P | Buttons |

## The map

`src/data/city.json` holds about 2,600 buildings, 1,000 road sections, crossings, signals, 56 hotels and a walking network for an area of 2.45 x 2.14 km. To rebuild it, or to move the area:

```
pip install osmium shapely
python tools/build_map.py shanghai.osm.pbf src/data/city.json bund
python tools/build_map.py shanghai.osm.pbf src/data/airport.json airport
python tools/build_metro.py shanghai.osm.pbf src/data/metro.json
```

Download the Shanghai `.osm.pbf` from https://download.geofabrik.de/asia/china.html. `PLAY` and `SCENE` at the top of the script set the area.

## Code map

| Folder | What is in it |
|---|---|
| `tools/build_map.py` | Turns the OpenStreetMap extract into game data |
| `src/world/City.js` | Streams 128 m chunks around the player: a detailed near version and a light far version |
| `src/world/polyBuildings.js` | Builds each building on its real footprint |
| `src/world/bund3d.js` | Peace Hotel, Customs House and the former HSBC building, modelled from photographs on their real footprints |
| `src/world/icons3d.js` | Bank of China, Shanghai Museum, Grand Theatre, Park Hotel, Great World, Waibaidu Bridge, Nanjing Road stone and tram |
| `src/world/oldcity3d.js` | Teahouse, zigzag bridge, Nanxiang, City God Temple gate, Yu Garden rocks and moon gates, and all traditional timber houses |
| `src/world/landmarks3d.js`, `Sky.js` | Hand-modelled landmark details and the Lujiazui skyline |
| `src/world/districts.js`, `airport3d.js`, `structures.js` | The two districts, the terminals and aircraft, elevated roads and metro entrances |
| `src/metro/Ride.js` | The train ride between districts |
| `src/world/paint.js` | Draws every wall, floor and shop as colour, height and gloss |
| `src/world/photoSurfaces.js`, `src/surfaces/` | Photographed brick, granite, plaster, concrete, asphalt, grass, earth and plane-tree bark |
| `src/world/surface.js` | Shader that gives those walls depth, shadows, rooms behind glass and wear. Only runs close to the player (`reach` in `quality.js`) |
| `src/world/materials.js`, `textures.js` | Combines the surfaces so a whole chunk is one draw call; signs |
| `src/entities/` | Character animation, walking, bicycle model and physics |
| `src/core/` | Collision, camera, route finding, input, sound, graphics presets, saving |
| `src/ui/` | HUD, minimap, map, menus |

## Landmark pictures

Each place has a photo in `src/photos/<id>.jpg` of the real Shanghai landmark behind it. `src/world/photoInfo.js` holds its name, photographer and licence, which appear under the enlarged picture. Pictures appear within 10 m of the player and can be enlarged within 3 m (`SHOW` and `EXPAND` in `src/world/Landmarks.js`). The photos come from Wikimedia Commons under CC0, CC BY and CC BY-SA licences, so keep the credits if you reuse them. To swap a photo, replace the file and update its entry.

## What is real and what is not

Real, from OpenStreetMap: street layout and names, building footprints, crossings, traffic signals, parks, water, hotel names and positions, and heights where mapped.

Estimated or invented: heights of unmapped buildings, all facades except the modelled landmarks, rooms, shops and shop signs, and many street trees and lamps. Yards with nothing mapped inside them are shown as fenced building sites.

Map data (c) OpenStreetMap contributors, Open Database License 1.0: https://www.openstreetmap.org/copyright. Keep the credit shown on the map and title screen. Landmark photos are credited in the game. Surface materials: ambientCG.com (CC0): Bricks101, Concrete025, Concrete046, Plaster007, Asphalt031, Ground037, Ground103, Bark009. Libraries: Three.js (MIT), Overpass font (SIL OFL 1.1).
