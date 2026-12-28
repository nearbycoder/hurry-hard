# Hurry Hard

**One stone. One broom. Eleven kilometres of ice.**

[Play it free in your browser](https://nearbycoder.github.io/hurry-hard/play/) · [Site and trailer](https://nearbycoder.github.io/hurry-hard/) · [Buy me a coffee](https://buymeacoffee.com/nearbycoder)

![Una sweeps a curling stone down a frozen fjord under the northern lights](docs/media/cover.jpg)

You are Una Brack. Every winter the fjord freezes, and you slide a curling stone
down it to see how far it goes. The trick isn't the throw. It's the broom: rub
the ice in front of the stone and it melts a little, so the stone runs further
and drifts towards the wet side. Ring bells, dodge seals, crack lanterns out of
the ice, and bring the whole village out to sweep.

- A campaign with an ending, about two hours long, and more to do after it
- 88 upgrades, 26 knitted patterns, nine stones, seven brooms, ten village works
- Three ways to play: one long glide, glorious carnage, or a drilled crew. Swap whenever you like
- Mouse, touch, keyboard or gamepad, from the first throw to the credits
- Two commentators, one microphone, and a goat called Bailiff
- No sign-in, no tracking, no adverts. The save stays in your browser, and you can export it

## Controls

| | Mouse | Touch | Keyboard | Gamepad |
| --- | --- | --- | --- | --- |
| Throw | Hold, let go on the green | Press and hold, let go | Hold Space | Hold A |
| Sweep | Move over the ice | Rub the ice | A D or arrows | Left stick |
| Scrub hard | Hold the button | Hold still | Hold Space | Hold A |
| "Hurry hard!" | Right click | Second finger | F | X |
| Village | Click | Tap | B | Y |

Comfort sweeping in the options brushes for you and pays the same.

## Build it

The rules are written in [Blood](https://blood-lang.org) and compiled to
WebAssembly. The page is plain JavaScript modules with its own WebGL2 renderer.
There is no bundler, and the built game is checked in, so it runs as it is:

```sh
node tools/serve.mjs 8080     # then open http://localhost:8080/hurry-hard/
```

To rebuild the rules you need Blood 0.0.24, plus LLVM and LLD with WebAssembly
support (on a Mac, `brew install llvm lld`):

```sh
tools/build.sh                # src/*.blood  ->  docs/play/game.wasm
tools/build.sh check          # the same, after the Blood tests, checker and linter
npm test                      # whole campaigns, every upgrade, saves, shaders
node tests/play.mjs           # first throw to credits in a real browser; options at the top of the file
npm run models                # tools/sculpt ->  docs/play/assets/models.bin.gz
npm run catalogue             # tools/catalogue.py -> src/catalogue.blood
```

## Where things are

| Folder | What |
| --- | --- |
| `src` | The simulation: ice, stones, crew, economy, story, saves |
| `docs` | The site. The game is in `docs/play` |
| `tests` | Simulated players who finish the game, proof that every upgrade works, save tests, a scan of the shaders, a check that nothing on screen overlaps |
| `tools` | Build scripts, the upgrade table and the code that sculpts the models |
| `studio` | Films the trailer, the clips and the screenshots from the real game, and mixes the sound |

To make the trailer again: `npm i`, `npx playwright install chromium`,
`node studio/trailer.mjs film`, then `python3 studio/mix.py` (needs ffmpeg, numpy).

## Licences

The code is [MIT](LICENSE). Pictures, models, sound, video and story are
[CC BY 4.0](LICENSE-MEDIA.md). Voices, music, effects and icons were generated
with AI tools and the code was written by Claude. [CREDITS.md](CREDITS.md) says exactly which tool made what.
