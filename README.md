# Tamarack Lake

A first-person wilderness survival game that runs in a web browser, on a computer or on a phone.

There are two ways to play it.

- **Ninety days.** A helicopter puts you down alone beside a lake with ten things you chose. Stay until day ninety and it
  comes back for you. Pick Michigan, Alaska or the far north of Australia.
- **Seven days.** A squall swamps your canoe on a lake in Upper Michigan in early October. The float plane comes back on
  the morning of day eight. Be alive, and be on the shore.

## Play it

**https://lifedge-apps.github.io/tamarack-lake/**

It runs in the browser, with nothing to install and no account. It needs WebGL 2, which every current browser has. The
first start downloads about 52 MB on a computer and about 26 MB on a phone, which gets smaller pictures.

## Put it on a phone or tablet like an app

- **iPhone and iPad:** open the address in Safari, tap Share, then Add to Home Screen, then Add.
- **Android:** open the address in Chrome and choose Add to home screen in the game's menu, then Add it now.
- **Computer:** Install on this computer in the game's menu (Chrome, Edge), or File, Add to Dock (Safari on a Mac).

It then opens from its own picture, fills the screen and keeps the screen awake while you play. The first time it opens it
fetches the whole game, and from then on it plays without internet. On Android the back button closes a page or pauses.

Safari clears what a website has saved when nobody has opened it for a week. The app on the home screen is spared, so
that is the place to play on an iPhone or iPad. The newest saved game comes along the first time the app is opened.

## Run it on your own computer

The game is plain HTML, CSS and JavaScript modules. There is nothing to build, but browsers refuse to load modules from a
double-clicked file, so it needs a small web server. From this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Add `?app` to see it the way it looks on a home screen, and `?sw` to switch on the part
that keeps the game on the device.

It has been tested in Chrome and in Safari's engine on a Mac, and with both pretending to be phones and tablets. An earlier
version has been played on a Samsung phone. It has not been tried on a real iPhone or iPad, or in Edge or Firefox.

## Ninety days

1. Build a shelter with a campfire beside it. That is a camp.
2. At camp, open the plan: N on a keyboard, the calendar on a phone. Choose what to do with each part of the day and how
   much to eat, and let the day go by in a few seconds. Or play the day yourself.
3. The days stop by themselves when something needs you: an animal, an injury, weather, a chance at big game.
4. A medic weighs you every ten days. Lose too much and they take you home, so food decides it. Your spirit counts too.
5. On the morning after day ninety, go to the landing place and climb aboard.

| Place | Dates | What is hard about it |
| --- | --- | --- |
| Tamarack Lake, Michigan | September 20 to December 18 | A soft autumn, then snow and ice. Black bears by day, wolves after dark. |
| Grayling Lake, Alaska | September 1 to November 29 | Two weeks of salmon, then a long hard winter. Grizzlies, moose, wolves. |
| Redwall Gorge, Australia | October 1 to December 29 | Heat and thirst, then the storms. A crocodile in the waterhole, snakes in the grass. |

Nobody dies in this version. When you cannot go on, you press the button on the radio and the helicopter comes.

## What you learn on the way

The field guide (L on a keyboard, the book in the journal on a phone) starts empty. It fills with what you meet: trees and
plants, animals, fish, stars, and the skills that keep you alive, such as splitting wood, reading the sky or keeping food
away from bears. Each page says how to know a thing, what it is good for, and what you can try yourself outside. There are
small challenges too, such as skipping a stone ten times, and none of them has to be done.

It is a game, not a survival course. Never eat a wild plant because a game showed it to you.

## Controls on a computer

| Key | Does |
| --- | --- |
| W A S D, mouse | Walk and look (arrow keys also look) |
| Shift, C, Space | Run, crouch, jump |
| E | Use what you are looking at |
| Q or the wheel | Switch between things you can do with it |
| Left, right mouse | Use the tool in your hand |
| 1 to 8 | Quick slots |
| 9, 0 | Eat, drink |
| F | Light on or off |
| G | Drop what you hold |
| V | See him, or look through his eyes |
| Tab, K, B, M, J, N | Pack, craft, build, map, journal, plan the days |
| R | Turn a building, change bait |
| U | Look after a wound |
| X | Put away, cancel |
| T | Rest or sleep |
| H | What to do next |
| L | Field guide |
| Esc or P | Pause, save, settings, full screen |

## Controls on a phone or tablet

The left thumb walks: push the ring to its edge to run. The right thumb looks around. Tap a thing to use it. Eat and Drink
are at the top left, and every button on the right says what it does when you hold a tool. The buttons at the top are What
now, rest, see him, plan, pack and pause. Turning the phone sideways shows more of the country. On an iPhone, full screen
means adding the page to the home screen, as described above.

## How long a day lasts

On Standard, a full day and night takes an hour and a half, about 45 minutes of it daylight. Short is half that and Long is
twice. Pick one when you start a new game, or change it while you play: pause, then Settings, then Length of a day, from 30
minutes to 4 hours.

- The clock stops while your pack, crafting, building, map, journal or plan is open.
- T rests or sleeps, which passes hours in seconds. Resting beside a fire ends by itself when your food or water is ready.

## Buildings and saves

- The game asks before you take apart anything you have built, and before you call the helicopter. For a day after a building
  comes down you can put it back up where it stood. It is at the top of the Build page.
- The game saves by itself every few minutes, when you wake, and when you find a new place. Save game has three places of
  your own.
- To go on with a game on another device, choose Load game (or pause and choose Save game), then Copy the link or Send it.
  The whole game is inside the link. Open it on the other device and the game is there.
- Several people can take turns on one computer. When somebody starts another game, the one before it is kept under Load
  game, Earlier games.

## Settings

Low suits built-in graphics, High a dedicated graphics chip. On phones and tablets the choices are Smooth, Balanced and
Beautiful. The game runs a short trial the first time and picks one, and it lowers the resolution a little when a scene is
heavy. Advice, captions for sounds, softer lightning, interface
size, left-handed buttons and metric units are in Settings too.

## What is in the folder

| Folder | Holds |
| --- | --- |
| `js/render` | Lighting, shadows, ambient occlusion, reflections, fog, upscaling, particles |
| `js/world` | Terrain, lake, sky, forest, ground plants, and the models built in code |
| `js/world/worlds` | The three places: their ground, seasons, plants, animals and weather |
| `js/game` | Survival, fire, building, fishing, canoe, the ninety days, items, saves |
| `js/ai`, `js/wild` | Animal behaviour, rigs and movement |
| `js/app`, `sw.js`, `manifest.webmanifest`, `icons` | What makes it an app: keeping it on the device, home screen, links |
| `js/ui`, `css` | Menus, map, journal, pack, planning page, touch buttons, on-screen display |
| `js/audio.js` | Spatial sound, music and captions |
| `assets`, `vendor` | Models, textures, recordings, font, three.js |

Add `?dev` to the address to expose the game's internals as `window.T` in the console.

## Put a new version online

1. Change what you like and try it on your own computer.
2. Run `node tools/release.mjs`. It lists every file in `sw.js`, which is how a phone notices that something is new.
3. Commit and push to the `main` branch. GitHub Pages shows it a minute or two later.

Whoever has the game open sees "A newer version is ready" in the menu, and gets it the next time they open the game. Saved
games are not touched. Without step 2 nobody would get the new files.

## Credits and licences

- Props and many surfaces: [Poly Haven](https://polyhaven.com), CC0.
- Ground, bark, leaf and cloth surfaces: [ambientCG](https://ambientcg.com), CC0.
- The man: built on a body and face from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT,
  © 2020 Microsoft. His three outfits, beard, expressions and hands were made for this game.
- His walk, run and many of his gestures: recordings from the [CMU Graphics Lab Motion Capture
  Database](http://mocap.cs.cmu.edu), free to use. It was created with funding from NSF EIA-0196217.
- The bones of his hands: [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles), MIT, © 2019 Amazon.
- Wildlife and weather recordings: National Park Service, public domain, from the
  [Yellowstone](https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm),
  [Rocky Mountain](https://www.nps.gov/romo/learn/photosmultimedia/soundlibrary.htm) and
  [Natural Sounds](https://www.nps.gov/subjects/sound/gallery.htm) libraries.
- Other sounds: [OpenGameArt.org](https://opengameart.org) contributors, CC0. Names are in `assets/audio/CREDITS.txt`.
- [three.js](https://threejs.org), MIT. The upscaling step follows
  [AMD FidelityFX Super Resolution 1.0](https://github.com/GPUOpen-Effects/FidelityFX-FSR), MIT.
- [National Park](https://fonts.google.com/specimen/National+Park) typeface, SIL Open Font License.
- Terrain, trees, water, sky, lighting, animals and their behaviour, clothes, canoe, plane, helicopter, cabin, most items,
  music, interface, the drawings in the field guide and code were made for this game.

Full licence texts sit beside the files they cover: `vendor/*.LICENSE.txt`, `assets/fonts/OFL.txt`,
`assets/models/LICENSES.txt`, `assets/audio/CREDITS.txt`.
