# Deepsong

Defend a convoy as a laser-equipped humpback whale in this real-time WebGL game. Sing to drive back swarms and break Cthulhu’s attacks.

**[Play Deepsong](https://monomyth.github.io/deepsong/)** · [Download the offline game](https://github.com/monomyth/deepsong/raw/refs/heads/main/index.html) · [Gameplay preview with audio](./Deepsong.mp4)

![Deepsong title screen with a humpback whale and a submarine above Cthulhu](./preview.png)

Open `index.html` in a WebGL 2 browser. You can move that single file anywhere and play offline. Choose **Listen to whale song** on the title screen to hear the recording, or **Begin dive** to start playing with sound.

## Keep the convoy alive

Swim as a humpback and protect two boats and two submarines. Survive three waves, then defeat Cthulhu with at least one vessel afloat. Your whale has six health segments. Each vessel can take three hits. Between waves you and each surviving vessel recover one hit.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Swim | Drag the whale, WASD or arrow keys | Drag the whale or steer with a thumb on the left |
| Fire laser | Aim and hold the left mouse button | Hold a target on the right, then drag to aim |
| Auto-aim and fire | Hold Space | Hold empty water on the right |
| Sing | E or right click | Tap Whale song |
| Pause and resume | P or Escape | Use the pause button |
| Sound | M | Speaker button |
| Fullscreen | F | Fullscreen button where supported |

Grab the whale anywhere, including the cannon, and drag in any direction. To fire while steering, hold Space or use a second finger. A drag that starts on the whale keeps steering even when you cross the screen.

Manual aim fires faster. Shoot incoming red orbs and keep an eye on the gold marks under each vessel. Blue pearls restore one health segment, shorten the song cooldown and give three seconds of rapid fire.

Whale song clears incoming orbs, knocks back monsters and briefly protects you. It takes ten seconds to recharge. When Cthulhu draws a red line, swim out of its path or sing to cancel the attack.

## Build and test

Run `node build.mjs` from this folder to regenerate the standalone game, then run `node --test game.test.mjs`. The Three.js bundle and Geist font are included in `vendor/` and `fonts/`. Their licenses are included in the HTML. No dependency install is needed.

The simulation in `src/game.js` runs independently of the renderer. The scene, shaders, whale and enemies live in `src/sea.js`, `src/whale.js` and `src/creatures.js`. The controls, scene updates and sound mix are in `src/main.js`, `src/view.js` and `src/audio.js`. Best score is saved in browser storage when available.

## Credits

- The underwater cinematography of Gökay Aydoğan’s [First Song](https://github.com/gokayfem/first-song) and the water and volume examples in [GLSL Studies](https://github.com/gokayfem/glsl-studies) inspired the original geometry and shaders.
- Humpback whale song comes from the NOAA Fisheries Northeast Passive Acoustic Branch’s [Sounds in the Ocean](https://www.fisheries.noaa.gov/national/science-data/sounds-ocean-mammals) collection. The [original MP3](https://www.fisheries.noaa.gov/s3/2023-04/Meno-song-NOAA-PAGroup-13-humpback-clip.mp3) is embedded locally. The ambient track plays it at natural speed. Singing adds a pitched response. Water, sonar, laser pulses and other effects use Web Audio synthesis.
- The preview cuts from the first wave to the final encounter. It captures browser gameplay and the in-game sound mix.
