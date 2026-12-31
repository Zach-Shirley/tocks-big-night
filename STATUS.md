# Tock's Big Night: status

2026-12-25. First full version, finished and committed locally. Checked by Foundry and live at https://zach-shirley.github.io/tocks-big-night/. Not on the Arcade.

**Open it:** `npm start` in this folder, then http://127.0.0.1:5426/. Nothing to install. Pictures are in `pictures/`.

**In it:** six songs of 84 to 102 seconds, six ways of moving, practice with flags, percentages, 18 roses, 37 acts that can be played alone, 13 performers, sound-delay setting, less flashing, full screen, offline play. Save key: `tocks-big-night-v1`.

**Checked**
- 18 rules tests. The automatic player finishes every song, and again with all three roses. The same presses give the same run at 20, 47, 60, 90 and 144 pictures a second.
- Real page, muted: 25 checks at 390x844 touch, 20 at 812x375 touch, 21 at 1366x768 keyboard. They cover jumping, dying, pausing, leaving the window, practice, all six songs, saving, a broken save and playing with the server off. Touch was simulated.
- Timing: the picture stayed within 6 ms of the sound card's clock. A hit restarts the song in about half a second.
- Every press on foot has at least 40 ms of room each way. All 145 flags that practice places by itself can be carried on from.
- Music, measured and not listened to: about -15 LUFS. A note was found on 94% or more of presses in each song but one; 84% in The Last Encore.
- Sound effects reach the output, and mute silences everything.

**How often the automatic player clears each song from the start** (200 tries, timing off by about 25 / 35 ms)

| Song | 25 ms | 35 ms |
| --- | --- | --- |
| Dress Rehearsal | 100% | 100% |
| Brass Tacks | 100% | 98% |
| Midnight Waltz | 99% | 86% |
| Clockwork | 93% | 53% |
| Broken Strings | 84% | 48% |
| The Last Encore | 31% | 1% |

**Acts** (added 2026-12-31). The same player, off by about 35 ms, 40 tries at each act alone: 85 to 100% in the first three songs, 55 to 100% in Clockwork, 37 to 100% in Broken Strings, 15 to 100% in The Last Encore, whose hardest two are Small steps and Slide. Older saves light the acts their best take passed.

**Known limits**
- People are worse than the automatic player: it knows what is coming. Real difficulty is a guess.
- On a phone held upright you see less of what is ahead: about 0.95 seconds in the two easiest songs, down to 0.79 in The Last Encore. Sideways is better, and the song list says so once. Tock is 33 to 40 pixels wide upright, and about half that in the small-step sections.
- Not tested: a real phone, Safari, wireless headphones, a second monitor, the sound by ear.
- On this PC under full load the picture sometimes hitched. After a hitch longer than a second the game pauses.

**Needs a person:** does the music sound good, does the jump feel right, and are the songs the right difficulty?

**Original:** name, characters, art, music and stages were made here. "From the Top" and "Tempo Hop" were dropped as names because other rhythm games use them. One web search found no game called Tock's Big Night, though a board game and a small itch.io game are called Tock. The shared idea with Geometry Dash is the genre: run by yourself, one button, one hit, back to the start.
