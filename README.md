# Tock's Big Night

A one-button jumping game played in time with the music. Tock, a small metronome, crosses a theatre stage by himself. Press to jump. One mistake and it's back to the top of the song.

- Six songs, each with its own stage, from easy to extreme.
- A jump lasts exactly one beat, so holding the button hops in time.
- The stage changes how you move: riding a trumpet, swapping floor and ceiling, sliding between curtains, running upside down, taking small quick steps.
- Every song splits into acts, 37 in all. Play one alone to light its lamp, or light it on the way past in a real take. Three hits in the same act and the game offers to teach it.
- Practice mode puts down flags to carry on from. Best percentages are kept for both modes.
- Every jump is judged against the beat. A streak in time lights the stage up, and finishing a song earns up to three stars for timing.
- After a hit, the next take marks where the press belonged, and says whether it was early or late.
- Three roses hidden in each song, and thirteen performers to unlock.
- **Touch:** tap or hold anywhere. **Keyboard:** Space, ↑ or W. Esc pauses, R restarts, Z and X add and remove a practice flag. **Mouse:** click.
- Settings for music, sounds, less flashing, screen shake and sound delay, with a tapping test for wireless headphones.
- Saves on the device and plays offline after the first visit.

**[Play it in your browser](https://zach-shirley.github.io/tocks-big-night/)**

**Status.** First full version, December 2026. Tested by scripts in Chrome, with simulated touch. Not tested on a real phone or in Safari, and nobody has judged the music or difficulty yet. See `STATUS.md`.

![Bouncing off a drum in Brass Tacks](pictures/2-brass-tacks.jpg)

## Running it

`npm start`, then http://127.0.0.1:5426/. There is nothing to install or build.

## How it is made

- `src/levels.js` holds each stage as a line of characters, one for every half beat.
- `src/build.js` works out where the scenery must stand so that pressing exactly on those beats is right.
- `src/sim.js` holds the rules, counted in 120 steps to a beat, with no page code.
- `src/timing.js` judges each jump and works out which press caused a hit. It only watches, so it can't change a run.
- `tools/music.mjs` writes each song from the same line of characters: every press is a loud note of the tune.
- `src/audio.js` keeps the clock. The game follows the sound card, not the screen.

- `src/acts.js` says where each act starts on its own. `tools/acts.mjs` works it out from a clean run and checks it.

After changing a stage: `node tools/music.mjs <song>` (needs ffmpeg), `node tools/acts.mjs`, `node tools/routes.mjs`, `node tools/prove.mjs`, `node tools/sw.mjs`, `npm test`. `node tests/browser.mjs phone` plays the real page; it and the other browser tools borrow Playwright from a neighbouring project folder.

## Credits

Made by Zach with Claude. The music, sounds, art and stages are all computed by the code in this folder. Fonts: Fraunces and Inter, both SIL Open Font License (texts in `fonts/`).

All rights reserved; source is public to read.
