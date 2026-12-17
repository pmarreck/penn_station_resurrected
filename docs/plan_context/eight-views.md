# Eight views of Pennsylvania Station

The original brief below compares the photographs with [r101-cbe152](https://github.com/pmarreck/penn_station_resurrected/tree/cbe1526406e1200908d2b76fa0ba89b216a2c4cf). The numbers follow the photographs in the collection. The camera positions below are estimates. The engineering dimensions have a separate basis.

## What changed in the walk

The [roof and gate revision](https://github.com/pmarreck/penn_station_resurrected/commit/34dac50) brings the three ridges to one west line. The tiled perimeter has recessed lights. The west wall has arched sashes. The high roof, neighboring blocks and stacks follow the 1941 photograph approximately, with no separate 1941 setting. The solid flank of the Eighth Avenue approach remains an interpretation. The shape of the vents and the structure beneath the raised roof strips are still uncertain.

The [platform revision](https://github.com/pmarreck/penn_station_resurrected/commit/1d61d8c) puts two supported rests on each exposed west flight. The shorter stairs meet the fenced bridge. Both ends of the main concourse now have an EXIT stair. The middle level has diffuse light from the lenses overhead. Geometry and browser tests check the landings, the openings through both faces of the deck and the walk in both directions.

The [gallery revision](https://github.com/pmarreck/penn_station_resurrected/commit/d59d9f9) clears the west arch and puts a small clock between the Ionic columns. The north panel suggests the Atlantic shorelines in the print. Its colors and the matching south clock are estimates. The [street revision](https://github.com/pmarreck/penn_station_resurrected/commit/889d8f6) reserves the taxi stand, lane markings, bank signs and telephone booths for 1962.

The original work lists and camera settings below document the comparison. See the [evidence register](../evidence.md) for current assumptions.

## What the rooftop photograph resolves

The [1910 attic plan, p. 247](https://commons.wikimedia.org/wiki/File:Pennsylvania_Station_New_York_attic_level_floor_plan.png) shows three parallel east–west barrels ending together. Read from the waiting room toward Eighth Avenue. There is one narrow bay, a row of three crossed vaults, then **two more bays across all three barrels**. The [third-floor plan](https://commons.wikimedia.org/wiki/File:Pennsylvania_Station_New_York_third_floor_plan.png) shows a border of round and oval lights along three sides. Compare the openings above the left aisle in photograph 4.

Francis and O’Brien describe the framing on pp. 197–201 of [ASCE Transactions 69](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69). [Plate LXIX](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n376/mode/1up) gives the three west window heads. [Plate LXX](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n380/mode/1up) gives the dimensions. All three crowns share a level. The middle bay is 9′6″ wider than either neighbor. The model already follows those column spacings to within a tenth of an inch.

| Barrel | Span between columns | r101 east–west run | Revised run | Change at west end |
| --- | ---: | ---: | ---: | ---: |
| South | 85′10″ | 124′8″ | 180′ | Extend 55′4″ |
| Center | 95′4″ | 209′5″ | 180′ | Shorten 29′5″ |
| North | 85′10″ | 124′8″ | 180′ | Extend 55′4″ |

The revised run is 26′8″ + 98′ + 2 × 27′8″. Starting at the east column line x = 529′6″ gives a common west line at **x = 709′6″**. The remaining 29′5″ goes to the west wall. These are framing lines. The precise glass edges, flashing and skylight profiles still need fitting. Equalizing the spans to 89′ would move each inner row 3′2″ and disturb the gates.

Use the second west column row beyond the crossing in [plan.js](../../site/js/world/plan.js) as the shared boundary. Replace the center-only extension in [concourse-geometry.js](../../site/js/world/concourse-geometry.js) and coordinate the curtains, tiled border, upper windows and trusses in [concourse.js](../../site/js/world/concourse.js) and [concourse-steel.js](../../site/js/world/concourse-steel.js). Retain overhead glass across the causeway through both bays and bring daylight through the final strip with the documented skylights. Check the Atlantic City view from below before revising [E05, E07 and E56](../evidence.md).

## 1. Gates against the ticket-office wall

**Camera.** Southwest side of the main concourse, beside the open track court, looking northeast. The stair to 33rd Street sits at left and the ticket-office window at right. High confidence from the [gate photograph](https://www.loc.gov/item/2016795652/), [identified exit](https://www.loc.gov/item/2016815389/) and [earlier camera fit](concourse-stairs.md).

**Work.** Keep the large central opening and the existing inscription. Add the tilted ventilating sashes, deeper radial stone joints, carved keystone and dentils. Give the paired indicators arched number caps, departure windows, bracketed card boxes and finials. Fit the tall gate leaves, stools and small globe brackets. Break the regular floor grid into framed panels of tiny square lenses. Leave the ropes, work platforms and tools out of the operating station.

**Check.** From the west rail the lettering clears the doors, both faces of the nearest gate head are legible and the floor transmits light down to view 3.

## 2. The long stair in profile

**Camera.** At platform height looking north across the tracks in the western opening. West is left. The stair rises east to the right, under the edge of the departure floor. The [broadside negative](https://www.loc.gov/pictures/item/2016811187/) establishes the orientation much better than the exact island.

**Work.** The foreground stair has three sloping flights, two flat intermediate landings and a slender round support below each. The model has two flights and one landing. Fit one west stair from the side using the known floor rise, then check its footprint against the [waiting-room plan](https://commons.wikimedia.org/wiki/File:Pennsylvania_Station_New_York_waiting_room_level_floor_plan.png). Model the deep riveted side girders, rounded transitions, newel balls and small circular joints in the open X panels. Keep the shorter exit flight a separate design.

**Check.** Drive the treads, side girders, rails, walk surfaces and passenger routes from one profile. Walk up and down each landing and under the structure. Check clearances at the train doors before repeating the design. Confirm east stair dimensions independently.

## 3. Two routes over the tracks

**Camera.** Farther west at platform height, looking northeast along the tracks toward Seventh Avenue. The [oblique view](https://www.loc.gov/item/2016811188/) shows a pair of indicators that appear to read 7 and 8. They identify a gate more securely than the photographer’s platform.

**Work.** Keep three distinct levels. Long stairs connect the main departure floor directly to platforms. Short stairs climb from platforms to the narrower [exit concourse](https://commons.wikimedia.org/wiki/File:Pennsylvania_Station_New_York_concourse_level_floor_plan.png) for arrivals. Separate the low crossed handrail from the taller spear-point barrier behind it. Give the upper deck a molded edge, brackets, pale beams and recessed glass lights. Carry diffuse daylight onto the middle floor, fence, elevator grilles and exposed platform edges. Add column collars, side lamps, platform-face recesses and track hardware.

**Check.** From below, see both stair routes and the light panels between beams. Keep the tracks clear of supports, the elevator landing accessible and the lit tunnel sightline open. Repeat from the neighboring platform to reveal overlaps.

## 4. Looking across the open track court

**Camera.** Near the south rim of the western opening, above track level, looking north and east through the columns. The [high oblique view](https://www.loc.gov/item/2016815392/) shows the west wall on the left and the east ticket window on the right. The height and exact bay are less certain.

**Work.** Restore the narrow west aisle of pale herringbone tile with recessed roof lights, repeating iron arches and round-headed windows. Add the small paired arches in the high steel screen, riveted splice plates and globe brackets. The current view has a large blank stair flank across the middle distance. Check the Eighth Avenue approach against the plans and adjacent camera positions before changing its enclosure.

**Check.** The low aisle, high glass and open tracks should appear together. Verify the view through the lattice to the far stairs and ensure the posts bear on bases clear of the flights. Avoid filling the opening with a new floor.

## 5. The luminous roof from the New Yorker

**Camera.** Roof of the New Yorker Hotel at Eighth Avenue and West 34th Street looking southeast. [Underwood & Underwood, January 26, 1941](https://viewing.nyc/amazing-vintage-photograph-of-the-original-penn-station-at-night-circa-1941/). The viewpoint and date are credited. The model camera height is approximate.

**Work.** Use the common west line above. Fit three curved glazed ends and the raised strips along the crowns, then close the exposed top of the waiting room and the gaps around the lower roofs. In the night render the glass is nearly black. Let interior light show through the sash grid, with a quieter glow in the high waiting-room windows. Add the roofline, illuminated blocks, street lights and powerhouse stacks appropriate to the date.

**Check.** Compare the same camera at noon and night. In daylight, follow all three ridges through the crossing to the aligned west faces. At night, distinguish the individual panes against the dark ribs. Compare the waiting room and street brightness separately. Use 1941 as evidence for this view only.

## 6. The central EXIT opening

**Camera.** On the main concourse centerline just south of the opening, facing north toward 33rd Street. The [axial photograph](https://www.loc.gov/item/2016796407/) shares the end stair and ticket wall of view 1. High confidence.

**Work.** Retain the existing south EXIT stair down to the middle floor. Fit the corresponding north connection against both plans, distinct from the flights rising to street level. Cut both faces of the glass floor, move fixtures clear and verify the lower landing. Fit the coping returns, end panel, distant doors and the smaller arches and braces below the end glazing. Restore long runs of gated fencing with paired indicators along the margins. Keep the central walk clear.

**Check.** Align the opening, distant doors and center of the end window. Check from stair height for a clear descent. The loose cable and absence of later fixtures in this working view do not establish permanent furnishings or a date for removing clocks.

## 7. The general waiting room from the south landing

**Camera.** At the head of the 31st Street stairs looking north to the 33rd Street gallery. The stair toward the Seventh Avenue arcade rises at right. Compare this print with the [related waiting-room view](https://www.loc.gov/item/2016811184/) and the [street plan](https://commons.wikimedia.org/wiki/File:Pennsylvania_Station_New_York_street_level_floor_plan.png). The exact print date is unknown.

**Work.** Leave the west arch at left clear. Remove the large dial and its mounting drum from this location. Move the smaller north dial off the painted surface, below the frame and beam, between the inner Ionic columns just above the fanlight. Fit its fine supports to the print. Check the south end independently. Replace the blank grid with Jules Guérin’s Atlantic composition. Deepen the stepped coffers, diamond recesses, arch panels and Corinthian foliage. Refine the branching globe standards, plinths and information counter.

**Check.** From the landing the entire mural is uninterrupted, the dial clears the door and the left arch has no dial, mount or shadow from the removed assembly. Check the far gallery, both rows of lamps and the side stair in one frame. Record uncertainty in the mural colors and fine lettering.

## 8. Seventh Avenue from near 33rd Street

**Camera.** Across Seventh Avenue northeast of the entrance, looking southwest along the east colonnade toward 31st Street. [Cervin Robinson, HABS NY-5471-2, May 8, 1962](https://www.loc.gov/pictures/item/ny0411.photos.119990p/). High confidence.

**Work.** Keep the existing six eagles around the entrance clock. Refine their silhouettes, the flanking figures, projecting cornice, dentils, panel piers, balusters, column joints and lanterns. Deepen the shadows behind the columns. In the later setting include the bank blades, sidewalk phone booths, traffic signs, cabs and period storefronts.

**Check.** Match the clock pavilion against the receding colonnade and southern corner building. Check street-level clearances and changing sunlight. Keep the 1962 businesses and vehicles out of the opening years.

## Repeating the comparisons

### How the three floors connect in views 2–4 and 6

The [railroad’s 1910 account, p. 16](https://archive.org/details/newyorkimproveme00penn) explains that the two concourses kept arriving and departing crowds apart. Compare [Gibbs Fig. 2](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n460/mode/1up) with [Fig. 3](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n461/mode/1up). The central stairs at the ends line up with the narrower transverse bridge. The stair pairs along the platforms belong to different routes. A person descending a long west flight passes the elevation of the bridge without stepping onto it. Its two intermediate landings in view 2 are local rests.

| Level | Height above platform in r101 | Present and proposed |
| --- | ---: | --- |
| [Main concourse](https://pmarreck.github.io/penn_station_resurrected/?view=incoming&era=1910) | 24′4½″ | Departures, square pavement lights and a south connection to the bridge. Fit the missing north connection separately from street access. |
| [Exit concourse](https://pmarreck.github.io/penn_station_resurrected/?view=walk&t=2026-06-21T17:00:00Z&era=1910&weather=clear&point=191.1096,-9.59815,-23.1648,-2.9,0.055,74) | 13′10½″ | The 60-foot-wide walkable bridge has low guardrails, stationary elevators and a route to the moving stair. Fit tall open fencing around the stair gaps and retain clear paths to the exits. |
| [Train platforms](https://pmarreck.github.io/penn_station_resurrected/?view=platform&era=1910) | 0 | Three islands have walkable short stairs. Check both sides of each bridge entrance. The tracks are another 3′10″ down. |

The 10′6″ difference between the two concourses follows [Plate LXI at 33rd Street](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n340/mode/1up). The modeled platform heights are approximate. See [E06](../evidence.md), [Gibbs pp. 261–262](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n484/mode/1up) and the railroad booklet. Elevator travel and the booklet’s 18-foot figure differ from the modeled walking surfaces. Keep the distinction when fitting the stair profiles.

[Gibbs p. 256](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n479/mode/1up) describes square interior prisms lighting both lower levels. In r101 the underside glows, and the bridge shares the platform lighting. Compare a fixed bridge view under clear midday sun, snow and at night. Check for a broad wash of light below the lenses, darker bands under beams and a further drop in brightness beneath the solid bridge. Keep the white lamps separate from this daylight.

### Reading the north wall in view 7

The [Detroit Publishing negative](https://www.loc.gov/item/2016811184/) shows the same mural from off axis. In the [full scan](https://tile.loc.gov/storage-services/master/pnp/det/4a10000/4a19000/4a19900/4a19905a.tif), inspect the region around x 3720–5310 and y 4240–4970 in the 10,169 × 8,156 image. Compare Florida, the Gulf of Mexico, Central America and the Caribbean on the left with Iberia, the Mediterranean, Italy and the broad North African coastline on the right. Leave the Atlantic open. Fit the visible shoreline to the frame before considering projection, labels or route lines. Neither a full globe nor a specific projection is established by the photographs.

[Gibbs p. 250](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n467/mode/1up) credits six panels to Guérin. [His clock inventory on p. 267](https://archive.org/details/sim_american-society-of-civil-engineers-transactions_1910_69/page/n492/mode/1up) establishes a 15-foot dial in the waiting room but gives no wall location. The former west mounting was inferred. Leave its true position open until a dated view identifies it. The smaller dial in view 7 and the two clocks in the glass concourse are separate questions.

### Camera settings

Starting values for the walk’s matched camera, in feet and degrees. X increases west from Seventh Avenue and Z north from 32nd Street. Eye elevation is absolute relative to the sidewalk. Heading 0° faces west and 90° north. Horizon is the fraction of image height down from the top for a level, shifted lens. The night and day models share a pitched rooftop camera. These are inspection views, including positions outside the walkable area.

| View | X | Z | Eye | Heading | Vertical field | Horizon or pitch |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 645 | −98 | −15.69 | 131° | 82.7° | 0.70 |
| 2 | 673 | −96 | −40 | 84° | 68° | 0.56 |
| 3 | 703 | −91 | −40 | 138° | 68° | 0.64 |
| 4 | 730 | −133.7 | −14.99 | 116° | 70° | 0.55 |
| 5 | 959 | 510 | 405 | 223° | 43° | −20° |
| 6 | 605.17 | −134.5 | −15.69 | 90° | 51° | 0.59 |
| 7 | 407 | −145.1 | 5.3 | 90° | 43° | 0.66 |
| 8 | −110 | 185 | 5.3 | 302° | 46° | 0.69 |

Fit the roof first (5, 4, 1, 6), then the stair and deck section (2, 3, 4), followed by the gate furniture (1, 3, 6), hall (7) and street (8). Use the same poses before and after. Test the shared roof boundary, drainage valleys, skylight openings, shadows and weather cover alongside the existing walking and clearance checks. Compare triangle and draw-call counts at each view before repeating fine ironwork throughout the building.
