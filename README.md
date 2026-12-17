# Penn Station Resurrected

Walk freely through a full-scale reconstruction of McKim, Mead & White's
Pennsylvania Station in New York, as it stood when it opened in 1910. The
station was demolished from 1963. This project rebuilds it in the browser from
the 1910 drawings, engineering papers and photographs, so that anyone can
enter from Seventh Avenue, cross the arcade and the great waiting room, and
stand under the glass and steel of the concourse.

[Walk through the station](https://pmarreck.github.io/penn_station_resurrected/) in a browser with WebGL 2, or start in the [concourse at dusk](https://pmarreck.github.io/penn_station_resurrected/?view=concourse&t=2026-06-22T00:35:00Z).

[Look north under the clocks in April 1962](https://pmarreck.github.io/penn_station_resurrected/?era=1962&view=clockHall&t=2026-04-24T17:03:00Z).
The time menu switches between the opening years and selected 1962 details inside and on Seventh Avenue. Compare [six earlier viewpoints](docs/plan_context/photographic-views.md) and [eight additional archival views](docs/plan_context/eight-views.md) with the reconstruction.

## Install the walk

Use your browser’s install command or Add to Home Screen to launch **Old Penn Station Live** in its own window. The clock icon opens the station entrance. On systems that support app shortcuts, the same icon offers the waiting room, glass concourse and train platform. The walk needs an internet connection to load. Copy the address in a browser to share a particular position.

## What is modeled

- Horse cabs and early motorcars on Seventh Avenue in 1910, and a taxi rank and telephone booths in 1962.
- The Seventh and Eighth Avenue entrances, side streets, bridges, carriage drives and cab stands.
- The vestibule, furnished arcade windows, [shoe stand](https://pmarreck.github.io/penn_station_resurrected/?view=shoeshine), loggia and grand stairway with the [Cassatt bronze](https://pmarreck.github.io/penn_station_resurrected/?view=cassatt). Shop names and merchandise are imagined.
- The general waiting room with its Corinthian columns, coffered vault and
  lunette windows, ticket counters, parcel racks, telephone booths, two smaller waiting rooms and the passage west.
- The concourse: the three east–west glass barrels crossed by the north–south
  barrel, the double-latticed columns branching into cantilever arch trusses,
  the groin trusses, the east screen, lower roofs and glazed end walls, the platform stairs
  with their gates and indicators.
- Three scheduled trains with furnished coaches. Watch a [train emerge from the tunnel](https://pmarreck.github.io/penn_station_resurrected/?view=platform&t=2026-06-21T19:52:11Z) or [passengers board](https://pmarreck.github.io/penn_station_resurrected/?view=walk&point=226.1616,-13.82776,2.1336,-3.14159,-0.06981,56&t=2026-06-21T19:59:25.600Z).
- [Ride the platform 6 elevator](https://pmarreck.github.io/penn_station_resurrected/?view=elevator). With time running, approach the grille and step inside. Step out and back in for a return trip. The lifts at platforms 5 and 7 work the same way.
- Walk from the glass hall to either side street. From the exit concourse, follow the sign toward 34th Street or start at the [moving stair](https://pmarreck.github.io/penn_station_resurrected/?view=movingStair). Step on to ride up. With time paused or reduced motion enabled, walk up.
- Adjustable New York time, dusk lamps, clouds, rain and snow.

Dimensions and levels come from primary sources: the Pennsylvania Railroad's
1910 description of the station and the papers and plates in *Transactions
of the American Society of Civil Engineers*, volume 69 (1910). Every estimate
is recorded with its basis in the [evidence register](docs/evidence.md); the
[source guide](docs/sources.md) lists the documents. The walk uses modeled geometry, procedural materials, original texture studies and a scan of the April 16, 1912 Times.

## Controls

- Keyboard and mouse: click to look around, `W` `A` `S` `D` or the arrow
  keys to walk, `Shift` to run, `Esc` for the menu, `T` for time and weather,
  `M` for the plan, `P` to turn museum
  placards off or on, `H` to hide everything.
- On touch the left thumb walks and the right thumb looks. Tap the time to change it or the weather.
- Choose a destination under **Go to**, or tap a floor on the plan. Copy the
  address to share that spot. Back and Forward revisit your selections.
  As you walk or turn, the address follows your position, viewing angle and
  time without adding history entries. All destinations
  share a preview of the concourse at dusk.
- The time control follows modern New York. During daylight saving time,
  the toolbar also shows station time, one hour earlier. The railroad clocks
  and trains keep Eastern Standard Time year-round, as they did in 1910.
- Hold `F` or Stories for directions to nearby placards. Across Seventh Avenue, press `C` or tap the clock prompt to look up. Repeat to return.
- Open the time menu and choose Arrival or Last call to watch a train on platform 6. These controls set the simulation time. The timetable and calls are imagined. Firefox on macOS plays local audio clips. Other browsers use a local English system voice when available.
- Sound starts when you enter. The menu lets you mute sound, conversation or music separately, or turn off the
  people for a solitary walk.

## Building and running

Nix is the only requirement.

```sh
./build          # nix build: the static site lands in ./result
./run            # build, then serve at http://127.0.0.1:8410/penn_station_resurrected/
./test           # build, unit tests, then headless Chromium checks
./test --unit    # unit tests only
```

Every push to `yolo` publishes the site to GitHub Pages through
`.github/workflows/pages.yml`, which builds `.#site` with Nix. Pushes are
gated locally on the flake's checks: `checks.x86_64-linux.site`, `unit` and
`browser` (the headless-browser walk), listed in `.push-checks`.

The browser checks serve the build at the GitHub Pages project subpath, render
every named viewpoint to `artifacts/screenshots/`, walk the whole route from
Seventh Avenue to a platform with the keyboard, and drive mouse and touch
input. Set `PENN_GPU=gl` to render with the GPU instead of SwiftShader, and
`PENN_ONLY=shots` to render the viewpoints only.

Nix bundles the station and the parts of Three.js it imports into one
ES module with esbuild. Unused exports are removed during the build.
The unit tests load individual modules with the same pinned Three.js
package. The browser checks exercise the bundle.

The browser check reports encoded and decoded resource bodies for the
scripted walk, including the audio checks. It excludes response headers and
the initial HTML. Both counts must stay within the project's 3.5 MB
regression limit. The local server sends the files uncompressed. To see
the effect of compression on Pages, run the browser checks with
`PENN_URL=https://pmarreck.github.io/penn_station_resurrected/`.

In the [waiting room at four](https://pmarreck.github.io/penn_station_resurrected/?view=waitingRoom&t=2026-06-21T20:00:00Z&weather=clear),
watch the sunlight climb the stone as you move the time slider toward six.
The window shapes follow the plan. The haze, reflections and colors are
interpretations. Medium and high quality add soft shadows and a glow around
bright lights when the graphics hardware supports multisampled HDR.

## Layout

- `site/` is the static site. `site/js/core/` holds the pure, tested core
  (walking and collision, sun position, New York and station time).
  `site/js/world/` builds the station; `plan.js` holds every dimension with
  its source.
- `tests/` holds the unit tests, a minimal static server and a small Chrome
  DevTools Protocol driver.
- `docs/` holds the evidence register and the source guide.

## Contribute

Help make the station more accurate and more immersive. We welcome
[issues](https://github.com/pmarreck/penn_station_resurrected/issues)
and pull requests, from a single corrected sign to a better way to hear
a train approaching from the concourse.

- **Show us where.** Walk to the spot, look at the detail, press Esc and
  paste the address into your issue. Mention anything that only happens
  while moving, and include your browser and device for rendering issues.
- **Share evidence.** A dated photograph, plan, timetable or first-hand
  account helps distinguish opening day from later changes. Link to the
  source and tell us what to look for. We welcome corrections to our
  [interpretations](docs/evidence.md).
- **Try a change.** For a pull request, describe how to see or hear the
  difference and run `./test` with Nix. Include the provenance and usage
  rights for any material you add.

## License and credits

The project's original code and model are available under the
[MIT License](LICENSE). Third-party materials retain their own terms.
[three.js](https://threejs.org) (MIT
license) renders the scene; its license ships in `vendor/three/LICENSE`.
The sky adapts light scattering from [Cloud Lab](https://github.com/lovisdotio/cloud-lab)
by Lovis Odin. Its MIT license ships in `vendor/cloud-lab/LICENSE`.
Comparison photographs: Detroit Publishing Company, Library of Congress
Prints and Photographs Division, no known restrictions on publication; none
are distributed with the site.

The conversation uses a filtered mono edit of IENBA's
[Small Crowd Walla](https://freesound.org/people/IENBA/sounds/653920/)
([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). See the
[source guide](docs/sources.md) for the recording and edits.
