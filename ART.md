# Blood Hunt art and sound

## Visual direction

The landing page uses a screen-printed sunset, cream lettering and an orange play button. The same colors mark interactable panels in the headset. The ducks, weapons, hands, reeds, pier and shores are original meshes assembled in Blood. The painted far shore wraps around a skydome. Near the dock, water mirrors the painted sky with ripples anchored to the world. Farther out, it blends into the painted lake. Each ground has its own light color, sun direction and shoreline plants or rocks, set in Blood to match its painting.

The OpenGame Game UI Database was used for reference. References included the title hierarchy of [Carnival Parry Window](https://opengame.io/gui?set=carnival-parry-window&screen=title-screen) and [Brass Below Zero](https://opengame.io/gui?set=brass-below-zero&screen=stormy-abyssal-lighthouse-title-screen), the first-person HUD in [Scrapyard Loot Skirmish](https://opengame.io/gui?set=scrapyard-loot-skirmish&screen=dusty-badlands-cel-shaded-revolver-and-loot-card-first-person-pov-hud), the signs in [The Red Mat Pits](https://opengame.io/gui?set=the-red-mat-pits&screen=arena-timber-options-wall), the equipment layout in [Cloud Court Riot](https://opengame.io/gui?set=cloud-court-riot&screen=gilded-brass-armory-upgrade-kiosk), and the map in [The Bough at World's End](https://opengame.io/gui?set=the-bough-at-worlds-end&screen=painted-island-world-map). The [mission card](https://opengame.io/gui?set=scrapyard-loot-skirmish&screen=mission-complete-card) and [defeat screen](https://opengame.io/gui?set=carnival-parry-window&screen=defeat-title-card) informed the end-of-run panels. The act selector draws on [Amber Fast Travel Terminal](https://opengame.io/gui?set=scrapyard-loot-skirmish&screen=amber-fast-travel-terminal) and [Illustrated Booklet Map](https://opengame.io/gui?set=fox-shrine-switch&screen=illustrated-booklet-map). The hunt log and save previews draw on [Timberline Lookout](https://opengame.io/gui?set=timberline-lookout&screen=ranger-shield-save-slot-loader) and [Wind over the Mixer](https://opengame.io/gui?set=wind-over-the-mixer&screen=completion-record). The [VR readout](https://opengame.io/gui?set=the-red-mat-pits&screen=hud) and [firefly glade](https://opengame.io/gui?set=thornwick-tale&screen=nocturnal-firefly-glade-spirit-orb-and-miniature-mouse-knight-view) were references for the headset's composition. The fox wardrobe and reward reveal draw on [Costume Mirror](https://opengame.io/gui?set=cloudpost-island-club&screen=costume-mirror), [Animal Editor](https://opengame.io/gui?set=fern-hollow-friends&screen=animal-editor) and [Amber Orb Crossing](https://opengame.io/gui?set=amber-orb-crossing&screen=guardian-vanquished-world-orb-awakening-milestone-screen). The armor meter takes inspiration from the boss encounters in [Creature Camp Workshop](https://opengame.io/gui?set=creature-camp-workshop&screen=snowy-summit-glider-boss-objective-hud) and [The Hound of Falling Leaves](https://opengame.io/gui?set=the-hound-of-falling-leaves&screen=blazing-amber-gold-autumn-clearing-and-shadow-thorn-boss-encounter). [Play Mode Select](https://opengame.io/gui?set=payload-corner-hold&screen=play-mode-select) and [Stage Select](https://opengame.io/gui?set=the-red-mat-pits&screen=stage-select) informed the field guide's practice cards. The offline download and removal panels draw on [Visual Options Card](https://opengame.io/gui?set=carnival-parry-window&screen=visual-options-card) and [Save Data Ledger](https://opengame.io/gui?set=fox-shrine-switch&screen=save-data-ledger). The game ships no images from these references.

The six fox portraits and three legendary birds are captures of the game's 3D models under a close camera. Rebuild them with [the portrait tool](tools/portraits.mjs). The trailer, its poster and the sharing card use frames from the game. An autopilot plays in desktop Chrome and on an emulated Quest 3 while [the trailer tool](tools/trailer.mjs) films. The app icons use [the vector mark](docs/assets/icon.svg) with a dark background and extra padding. Run `node tools/icons.mjs` to render both sizes.

The four 1920 × 1080 WebP stills use the same capture method. [Sunflower Basin](docs/assets/shots/harvest.webp) and [loading at Coral Keys](docs/assets/shots/load.webp) show the view in an emulated Quest 3. [Midnight Sound](docs/assets/shots/flock.webp) and [the Moon Reaver](docs/assets/shots/legend.webp) show desktop play.

## Fonts and audio

- The page uses [Barlow](docs/assets/fonts/Barlow-OFL.txt) and [Barlow Condensed](docs/assets/fonts/BarlowCondensed-OFL.txt). The headset uses the [B612 atlas](docs/assets/font/OFL.txt) from Blood XR. All three fonts carry the SIL Open Font License.
- The browser decodes all 64 [MP3 files](docs/assets/sound) locally. The first 18 Sound plugin recordings include the three act scores, marsh ambience, duck call, reload, hit and splash effects, results, purchases, transitions, four relic attacks and a pickup chime.
- Another 28 files are original foley synthesized by [tools/foley.py](tools/foley.py), including eight gunshots, hinges, shells, magazines, bolts, pumps, wings, coins and the fox's voice. Run it with NumPy and FFmpeg to rebuild them.
- The lake and guide session below adds 18 original Sound recordings. The [Web Audio mixer](docs/js/sound.js) follows the leading bird of each group in stereo and lowers the music and effects while the guide speaks.
- The [icon](docs/assets/icon.svg) and [interface symbols](docs/assets/icons.svg) are SVG. The GitHub mark identifies the source link.

### The lake and guide

The separate sound controls draw on the settings screens in [Timberline Lookout](https://opengame.io/gui?set=timberline-lookout&screen=midnight-pine-graphics-and-audio-settings) and [Thornwick Tale](https://opengame.io/gui?set=thornwick-tale&screen=2018-illuminated-book-audio-subtitles-comfort-and-visual-options).

[Along the Jetty](docs/assets/sound/jetty.mp3) is a 40-second instrumental with fingerpicked guitar, brushes, bass and a higher answering string part. It plays at Ember Marsh, Willow Bayou, Sunflower Basin, Maple Narrows and Ironwood Bend. The remaining lakes keep their act scores. A crossfaded [wind loop](docs/assets/sound/lake-wind.mp3) sits under the original marsh sounds and rises during Gusts.

Two feather sounds, `takeoff` and `flyby`, vary the wing beats at launch. The reload recordings distinguish lifting shells (`shell-lift`), loading the breech (`shell-seat`), feeding the tube or lever action (`tube-seat`), snapping the barrels shut (`break-click`) and finishing an ordinary automatic reload (`reload-done`). Timed loads keep their own closing sound and bell.

One adult field naturalist voice from Sound's catalog recorded the nine original guide lines. The lesson and reload tips play once per visit. Legend calls and campaign results have a cooldown on quick retries. The game shows the same information in the lesson, on the gun or dashboard, on each legend's arrival card and in the results.

| Event | Guide line |
| --- | --- |
| First steps | [Aim for the wooden duck.](docs/assets/sound/guide-aim.mp3) |
| Automatic reload | [Watch the bar.](docs/assets/sound/guide-bar.mp3) |
| Loading shells or a magazine by hand | [Follow the gold ring.](docs/assets/sound/guide-ring.mp3) |
| Cinderwing arrives | [Cinderwing! Watch the dive.](docs/assets/sound/guide-cinderwing.mp3) |
| Sun King arrives | [The Sun King. His embers give you shells.](docs/assets/sound/guide-sun-king.mp3) |
| Moon Reaver arrives | [Moon Reaver. Look for the ruby.](docs/assets/sound/guide-moon-reaver.mp3) |
| Three stars | [Three stars. Fine work.](docs/assets/sound/guide-stars.mp3) |
| One or two stars | [Good hunting.](docs/assets/sound/guide-win.mp3) |
| Missed target | [We'll get the next flock.](docs/assets/sound/guide-retry.mp3) |

## Illustration prompts

The illustrations were made with the built-in ImageGen tool and converted to WebP. The portrait version used the landscape cover as a reference. Each panel below contains the final prompt for the named asset. Use transparent backgrounds for the title and weapon sheets.

<details>
<summary>docs/assets/art/cover.webp</summary>

[Open the illustration](docs/assets/art/cover.webp)

```text
Create a spectacular full-bleed original illustrated key art BACKGROUND for a premium arcade duck hunting game. Wide cinematic 16:9 landscape, 2560x1440. NO WORDS OR UI anywhere. Beautiful hand painted vintage pulp travel poster meets modern punchy cel shaded comic book cover. Rich inky nearly black deep petroleum green shadows, blazing tangerine and persimmon vermilion orange sky with a luminous pale yellow sun disk, antique warm cream highlights. Superb graphic shapes, textured distressed screenprint with coarse ink dry-brush edges and subtle printed halftone grain. Not photorealistic or 3D.
A dynamic, extremely recognizable, handsome wild drake mallard in flight dominates the RIGHT HALF OF THE FRAME. His emerald green head, confident black eye with tiny highlight, open bright golden yellow bill, white collar, chestnut breast, warm ivory belly, iridescent blue speculum and powerful dramatically foreshortened outspread flapping feathered wings are crisply drawn in heroic bold graphic ink shapes with warm sunset rim light. He is coming from the upper RIGHT toward the viewer and LEFT. Head near 62% x 40% y. Entire duck except possibly top wingtip fits inside right half. One wing extends up into the top right, one diagonally down. Behind him, a few much smaller dark flying duck silhouettes of varied sizes in the distance cross the brilliant sunset sun. Bright horizontal golden streaks of sunlight glint on an idyllic winding marsh lake, layered misty red ochre mountains and evergreen wooded ridges, dark pine forests on both banks. Tall silhouette cattails and reeds in the immediate foreground bottom. Lower RIGHT corner includes a richly illustrated close up first person view of the hunter's finely detailed steel double barrel shotgun with handsome lacquered walnut forearm, held in a gloved hand, coming up from OUTSIDE bottom right and pointing diagonally up-left toward the central sky. A couple flecks of glowing orange windblown debris in air.
Essential composition: a beautiful asymmetric poster with the action and sun and bright colors entirely to the RIGHT of center. Reserve the leftmost 40 percent as relatively quiet VERY DARK negative space in deep shadow: a massive dense bank of layered silhouetted evergreen pine trees and near-black sky, naturally framing the golden lake view. Gradually transition into the luminous orange sunset from center to right. Top and bottom edges shadowed, especially top left. Keep this an incredible cohesive adventurous illustration. No human faces, no violence, no blood, no typography, no emblems, no crosshair, no logos, NO text, no borders or frames.
```

</details>

<details>
<summary>docs/assets/art/mobile.webp</summary>

[Open the illustration](docs/assets/art/mobile.webp)

```text
Create a PORTRAIT 9:19.5 full bleed vertical mobile game cover illustration of the same scene. Use the supplied wide artwork as the visual identity. A purposeful tall recomposition for a skinny phone lockscreen. No writing or UI. Preserve its exact wonderful detailed vintage silkscreen ink and warm orange sunset graphic style and coloring, same action pose of the heroic green headed drake mallard with his yellow bill and brilliant cream and blue wings against the sun. But recompose this so that the WHOLE spectacular main duck is in the UPPER THIRD, flying left from the right edge, head near 46% x and 25% y. Its left wing tip reaches across almost to the left edge, 38% down. Small black ducks in the distance. The broad upper part of the sky behind him is brilliant vermilion and yellow, fiery orange sun disk. The first 10 percent at top edge is darker and quiet. Dark silhouettes of pine forests come in on the edges, layers of mountains, an amber glint of the marsh winding through the pines. Keep the horizon near the middle. The lower half of the illustration from center down must fade into shadow, predominantly a dark but illustrated low-contrast layer of black-green trees and shadowed marsh and cattail silhouettes. A few glowing ember flecks. Just at lower right edge can be a glimpse of the double barrel looking up pointing diagonally towards center left. Bottom half significantly dark for overlaying a logo later. Do NOT put a logo or any words in the image. Full unframed vertical image. NOT a phone mockup. No text, no panels or margins, no stickers or graphic elements apart from the landscape and ducks.
```

</details>

<details>
<summary>docs/assets/art/title.webp</summary>

[Open the illustration](docs/assets/art/title.webp)

```text
An original, extremely bold two-line video game title wordmark, the two words spelled exactly
"BLOOD"
"HUNT"
in all caps. Isolated cutout typography on transparent background, almost square aspect. This is just a professionally crafted typographic logo for an adventurous old-school wilderness arcade duck shooting game. Huge thick slightly condensed hand carved heavyweight woodblock sans letters, strong punchy masculine shapes and squared corners with a few chipped cuts like a wild vintage action sports logo, a tiny bit forward leaning and BOTH baselines gently rise toward the right. Stack very tight, with BOTH words exactly equal in width and HUNT the bigger letters. Top word BLOOD is warm pale parchment ivory, bottom word HUNT blazing solid vermilion hunting orange-red. Both words have scattered authentic distressed speckles of eaten-away ink and dry brush cuts in the letters. Excellent legibility. A shallow chunky hard shadow in very dark forest black offset down and right. Flat two ink colors. Gritty beautiful vintage screen print texture. Keep edges raw. Fill the image with just the lettering. No underlines, no outside box, no flourishes, no decorative graphics, no other colors, no blood drips, no scenery, no character, no extra words or marks anywhere. Fully transparent everywhere outside the letters and their tight shadow.
```

</details>

<details>
<summary>docs/assets/art/armory-0.webp</summary>

[Open the illustration](docs/assets/art/armory-0.webp)

```text
Create a high quality game asset sprite sheet of exactly FOUR separate fictional game guns. PORTRAIT 4:5 aspect, transparent background. Layout EXACTLY 4 evenly spaced rows of 1 object, each one presented on its own in a PERFECT HORIZONTAL flat side profile pointing LEFT, barrel on left, stock at right. Show entire silhouette of each gun with padding around it; each gun centered vertically and horizontally within its quarter, at y=12.5%, 37.5%, 62.5%, 87.5%. Leave breathing space so we can slice image horizontally at 25%,50% and 75% and no parts would be clipped.
All rendered as incredible hand-drawn comic book inventory item art. Crisp bold dark ink outlines, cel shading with hard graphic highlights, rich warm saturation, slightly textured screenprinted graphic poster style. Premium highly polished intricate vintage arcade game weapon select artwork. Clear silhouette and small details, pops of orange red & light cream catching the upper edges, black deep shadows. There is NO background at all: genuinely transparent cutouts. Absolutely NO text, lettering, frames, boxes, extra objects, captions, logos, labels, line dividers, glow, shadows on background, hands, FX, environment. Only these four weapons, from top to bottom:
At top: a handsome classic long side by side double barrel hunting shotgun, rich warm reddish mahogany wood forearm and walnut stock, engraved silver receiver, long blued steel barrels, brass details, classic silhouette.
Second row: a rugged pump action shotgun, dark green metal receiver with a tiny cream star, rust brown ribbed wooden pump handle, long dark upper and short lower tube, wooden stock and yellow shell holders.
Third row: a punchy short red taped sawed off break barrel shotgun with wide dark steel barrels and warm brown wood grip, black and gold accents and vivid red open brass shell cases on a holder on the side.
Bottom row: a handsome old western lever action rifle with a thin long dark barrel, ochre wood stock, polished gold receiver and curved brass loop trigger guard, glinting steel sights.
```

</details>

<details>
<summary>docs/assets/art/armory-1.webp</summary>

[Open the illustration](docs/assets/art/armory-1.webp)

```text
Create a high quality game asset sprite sheet of exactly FOUR separate fictional game guns. PORTRAIT 4:5 aspect, transparent background. Layout EXACTLY 4 evenly spaced rows of 1 object, each one presented on its own in a PERFECT HORIZONTAL flat side profile pointing LEFT, barrel on left, stock at right. Show entire silhouette of each gun with padding around it; each gun centered vertically and horizontally within its quarter, at y=12.5%, 37.5%, 62.5%, 87.5%. Leave breathing space so we can slice image horizontally at 25%,50% and 75% and no parts would be clipped.
All rendered as incredible hand-drawn comic book inventory item art. Crisp bold dark ink outlines, cel shading with hard graphic highlights, rich warm saturation, slightly textured screenprinted graphic poster style. Premium highly polished intricate vintage arcade game weapon select artwork. Clear silhouette and small details, pops of orange red & light cream catching the upper edges, black deep shadows. There is NO background at all: genuinely transparent cutouts. Absolutely NO text, lettering, frames, boxes, extra objects, captions, logos, labels, line dividers, glow, shadows on background, hands, FX, environment. Only these four weapons, from top to bottom:
At top: a cool modern tactical black and navy automatic rifle, short banana magazine, a small top red dot scope, narrow steel barrel and angular stock with magenta stripe detail.
Second row: an outrageous old wild west four-barrel volley gun with thick barrels, gilded wide brass bands around barrels, walnut stock with fine ornate silver engraving, rotating brass action.
Third row: a military forest green and black automatic shotgun with big circular drum magazine under it, small white shark teeth painted above its chunky upper muzzle, olive synthetic stock, short reflex sight.
Bottom row: a spectacular fantasy legendary hand cannon shotgun of dark charcoal steel, molten red glowing accents in the barrel, lavish polished gold filigree and a gilded eagle sculpted along its dark wooden stock. Huge, extravagant and majestic.
```

</details>

<details>
<summary>docs/assets/art/ember.webp</summary>

[Open the illustration](docs/assets/art/ember.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. EMBER MARSH, a fiery persimmon orange sunset over a pristine alpine marsh lake, beautiful glowing round creamy pale golden sunset sun hangs at 65% across and 45% down, dramatic vibrant orange and vermilion layered wispy clouds and warm golden light. Beautiful layered receding low rusty sawtooth mountains, dark teal evergreen forests. Light glitters on the lake. A lone rustic wooden fire lookout tower with legs emerging over the pines on the distant left.
```

</details>

<details>
<summary>docs/assets/art/frost.webp</summary>

[Open the illustration](docs/assets/art/frost.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. FROSTLINE LAKE. Majestic glacial alpine valley in crisp winter sunshine. Distant snowy alpine peaks with one towering dramatic snowy spire to the left. A luminous turquoise blue sky studded with just a few elongated cream clouds, brilliant pale winter sun high in the right sky, layered cobalt and lavender mountains, powder snow landscapes, evergreen forests laden with white snow by a bright glacial lake. An idyllic red mountain lodge tiny among snowy trees at right.
```

</details>

<details>
<summary>docs/assets/art/canyon.webp</summary>

[Open the illustration](docs/assets/art/canyon.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. COPPER CANYON. Golden late afternoon light over a lake in the great American Southwest. Massive bold silhouettes of layered distant red and cinnamon sandstone mesas, buttes, desert ridges, a sandstone arch at the right. The cliffs high at the edges, dipping low in center. Turquoise blue sky streaked with dramatic amber and dusty cream clouds fading to sunny golden yellow above the horizon. A beautiful reflection of cliffs on turquoise water. Small saguaro cacti along the distant bank.
```

</details>

<details>
<summary>docs/assets/art/bayou.webp</summary>

[Open the illustration](docs/assets/art/bayou.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. WILLOW BAYOU. A gorgeous mysterious Louisiana marsh at sunrise. Very lush distant layered swampy bayou forest on the far shore with some distinct huge bald cypresses draped with spanish moss at the edges, a small old wooden fishing shack on stilts with a warm light in its single window at far left. Sun just above the treeline in the right part of the sky. Broad open pale golden and sage green glowing misty sky. Low rolling green hills beyond. Deep peacock green shadows. Golden shafts of light streak the water and low dawn mist.
```

</details>

<details>
<summary>docs/assets/art/aurora.webp</summary>

[Open the illustration](docs/assets/art/aurora.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. MIDNIGHT SOUND. Awe inspiring starlit arctic fjord under a magnificent broad rippling mint green and turquoise aurora borealis against navy blue and deep amethyst star speckled sky with a big glowing full ivory moon rising to the left, fading to pale luminous lilac over the horizon. The middle of the sky is bright against the silhouetted dark jagged mountains dotted with snow above a cold fjord of deep blue water. A white lighthouse on a rocky island in distance at right. Warm golden beacon. Magic ultramarine ocean reflections.
```

</details>

<details>
<summary>docs/assets/art/ash.webp</summary>

[Open the illustration](docs/assets/art/ash.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. ASHFALL CALDERA. Intense surreal saturated crimson red sky with a dramatic black solar eclipse with a bright white gold halo in the sky to the right of center. A volcanic island with one volcanic stratocone to left side of frame, tiny glowing orange lava rivers pouring down black slopes, billowing dark teal smoke, distant charcoal black mountains with radiant vermilion rim light on an acidic lake, patches of golden orange glow reflected on very dark indigo water. A deep red mysterious fantasy sunset over a volcanic crater lake.
```

</details>

## Wild Frontiers and Legends

<details>
<summary>docs/assets/art/armory-2.webp</summary>

[Open the illustration](docs/assets/art/armory-2.webp)

```text
Illustrate four magical arcade game prizes, handheld fantasy casting devices inspired by retro toy space adventures, ornate wands and trumpets. They must be completely imaginary, irresistibly colorful cartoon items in an action RPG. No real world objects or realistic weapons. A stylish inventory sprite sheet, transparent background, portrait 4:5 aspect. EXACTLY 4 separate rows of 1 object. Each toy is wide and long, seen fully in PERFECTLY HORIZONTAL SIDE PROFILE with a long magical emitter on the LEFT and a stylized handle with shoulder rest on the RIGHT. Center a single toy within each horizontal quarter at heights 12.5%, 37.5%, 62.5%, 87.5%, leaving plenty of padding between the rows so no object touches another. Bold dark inked outlines, cel shading, graphic highlights on the upper edges, warm deep shadows, fine distressed screen printed texture. Premium polished vintage comic book poster art. No labels, hand, symbols, text, lettering, frames, shadows on background, motion lines or background effects. From top to bottom:
1. Riptide, a brightly colored turquoise magic water squirter toy, curved fin on top, with enamel cream wave stripes, a shiny navy blue grip and chunky silver nozzle like a submarine.
2. Sunstrike, a gorgeous long slender magical brass telescope with a glowing crimson sun lens, golden sunburst details in polished honey-colored wood and sculpted handle.
3. Cyclone, a mad inventor's wildly oversized copper-red whirlwind trumpet, big flared copper funnel at the left end with golden spiral rings, a round turbine at center, orange stripes on the dark leather handle.
4. Blood Moon, a magnificent fantasy moon staff of midnight purple obsidian and radiant red inlaid lines, a faceted glowing red crystal orb at center gripped by two small golden bat wings, gothic sculpted dark handle with crimson tassel.
```

</details>

<details>
<summary>docs/assets/art/basin.webp</summary>

[Open the illustration](docs/assets/art/basin.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. SUNFLOWER BASIN. A luminous rural heartland landscape at the height of summer. Huge open azure sky turning butter yellow near the horizon, chunky white cumulus thunderheads at the extreme edges lit by afternoon sun. Patchwork of ochre rolling hills and sunflower fields on the distant lakeshore. Tall silver farm windmill with a many-spoked metal turbine rises over a weathered vermilion barn and grain silos on the distant LEFT. A magnificent spreading oak tree far on the right. Sparkling sapphire blue lake. No foreground flowers. Quiet, bright and optimistic.
```

</details>

<details>
<summary>docs/assets/art/coral.webp</summary>

[Open the illustration](docs/assets/art/coral.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. CORAL KEYS. A dreamy vivid tropical lagoon on a brilliantly sunny afternoon. Pale cyan and cobalt blue sky streaked with elongated bright peach clouds. A rounded ancient emerald island volcano on the far left and a few far islands, warm ivory beaches, tiny palms leaning into the wind, scarlet clusters of hibiscus on shore and a single thatched island house on stilts in the distance at right, unbelievably luminous turquoise and aqua sea glistening in the sunlight. Rich saturated tropical color.
```

</details>

<details>
<summary>docs/assets/art/maple.webp</summary>

[Open the illustration](docs/assets/art/maple.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. MAPLE NARROWS. A luminous autumn afternoon in the northern Appalachian hills. Pale yellow peach sky with soft pale blue upper corners. Brilliant orange, gold and scarlet maple woods cover a succession of rolling hills. A rustic New England red covered wooden bridge on a few stone piers at the RIGHT side of the distant shore leads into the trees. Dark alpine evergreens to contrast the bright fall colors. Rich navy and russet reflections on a calm mountain reservoir. Nostalgic autumn day.
```

</details>

<details>
<summary>docs/assets/art/tempest.webp</summary>

[Open the illustration](docs/assets/art/tempest.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. TEMPEST CAPE. Dramatic storm at sea with cold blue-black slate thunderclouds. A brilliant warm honey-colored rift of sunlight breaks through the clouds over the calm water on the horizon, a single thin white lightning bolt amid the clouds at far left. A slender historic red and white striped lighthouse shining a beam and a tiny white cottage stand on top of slate cliffs along the far RIGHT shore. Low distant rocky islands. Slate-blue ocean and glints of yellow. A beautiful high contrast stormy coast.
```

</details>

<details>
<summary>docs/assets/art/jade.webp</summary>

[Open the illustration](docs/assets/art/jade.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. JADE FALLS. A misty jungle mountain lake with towering limestone karst mountains on left and right, far away. A glistening multi-tier white WATERFALL pours down into the lagoon at LEFT, a mossy solitary stone arch on the right. Layered intensely lush emerald tropical jungle forests. Beautiful open creamy golden-green sky with pale turquoise at the top, hazy sunlight and a few illuminating shafts slanting through the peaks. Mirror reflection in green-jade lake water. Almost mythical, quiet and wild.
```

</details>

<details>
<summary>docs/assets/art/dunes.webp</summary>

[Open the illustration](docs/assets/art/dunes.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. GILDED DUNES. An enchanting North African desert oasis at golden hour. Two grand ancient ochre Egyptian pyramids on the right, across water, with a long row of tiny silhouetted date palms at the distant shoreline. Layered silky amber and apricot dunes on the left, a single distant sandstone obelisk on a distant ridge. A brilliant flat ivory sun in the pale golden lemon yellow sky to the left, deepening to tangerine near the top, a dust veil. Reflections of amber on rich peacock teal water.
```

</details>

<details>
<summary>docs/assets/art/lantern.webp</summary>

[Open the illustration](docs/assets/art/lantern.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. LANTERN REACH. A lyrical Japanese lakeside vista in cherry blossom season under a lavender and coral pink dusk sky. A single very distant vermilion torii gate on the far left bank, a far-away elegant dark sloping pagoda with little warm lit windows to the RIGHT. Blooming candy pink sakura trees on the distant shore. Misty receding hills and a distant small cone of Mount Fuji with snow at the top. An ivory crescent moon at upper left. Brilliant rose and indigo ripples. No cherry blossoms in the foreground.
```

</details>

<details>
<summary>docs/assets/art/rail.webp</summary>

[Open the illustration](docs/assets/art/rail.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. IRONWOOD BEND. A romantic Pacific Northwest logging valley at early dawn. A distant little antique black and crimson steam locomotive with two carriages crosses an elevated timber trestle bridge along the far left lakeshore. Thin curling plume of white steam goes up-left. Massive distant stands of tall redwood and Douglas fir along the opposite bank with blue dark ink shadows, glowing amber sunlight streaming behind the trees. Vast open luminous powder-blue and pale saffron sky. Foggy layered mountain ridges. Inky spruce green water lit with bright morning gold.
```

</details>

<details>
<summary>docs/assets/art/cavern.webp</summary>

[Open the illustration](docs/assets/art/cavern.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. MIRROR CAVERNS. A fantastical, vast, luminous subterranean cave lake under a magical OPEN expanse of radiant turquoise-blue and lavender mist at center. Cave roof so high it is offscreen. Distant banks at far left and right made of striking massive faceted deep violet, indigo and ultraviolet glowing cyan quartz crystals, grottoes and a few glowing giant mushroom caps. Tiny diamonds of cobalt light drift in the air. Brilliant gradients of light, sci-fi fantasy. Smooth open center sky for wildlife. Reflections of glowing blue on the deep midnight violet lake. No foreground objects anywhere.
```

</details>

<details>
<summary>docs/assets/art/harbor.webp</summary>

[Open the illustration](docs/assets/art/harbor.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. CLOUD HARBOR. At radiant apricot sunset high over a cloud ocean, fantastic distant rocky islands, a few of them floating above the horizon on the extreme far left and far right, trailing thin white waterfalls from their grassy tops. A small old-world port town of towers and spires with brass domes and tiny warm windows perches on the distant shoreline on the right. Exquisite lavender, peach pink, gold and blue clouds, glowing shafts of light. Magical, dreamy sky islands. The whole lower 28 percent of the image is rich periwinkle rippling lake water with golden reflections. No aircraft.
```

</details>

<details>
<summary>docs/assets/art/starfall.webp</summary>

[Open the illustration](docs/assets/art/starfall.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. STARFALL FJORD. A majestic, otherworldly glacier on a bright alien moon. An immense, spectacular pale blue and ivory RINGED PLANET low in the luminous ultramarine starry sky at the left. Rings are tilted at a slight diagonal. Behind the planet the sky is deep sapphire blue at the top, fading to an electric bright ice-blue horizon with a few wisps of lavender nebula. Distant icy mountains, tall white and blue ice shelves and jagged icebergs at the edges of a deep cobalt glacial lake. Lunar arctic fantasy.
```

</details>

<details>
<summary>docs/assets/art/bloodmoon.webp</summary>

[Open the illustration](docs/assets/art/bloodmoon.webp)

```text
A stunning original hand painted panorama for the far scenery of a first person outdoor arcade hunting game, very WIDE landscape format 2.3:1. Authentic beautiful graphic screen printed vintage national park travel poster meets cel shaded action comic environment painting, flat bold graphic shapes, beautifully painted brush textures, vibrant richly saturated color, atmospheric depth with receding layers, inked edges & subtle grain. Full bleed all the way to all edges.
Essential composition: all terrain is VERY FAR AWAY, a quiet horizontal panoramic scenic vista looking straight over a lake, the OPEN SKY occupies the top SIXTY PERCENT of the entire picture; the far shoreline is a flat continuous water line 72% from the top, and rippling lake water fills the whole bottom 28%. Shoreline stretches all the way across in the distance. Dramatic landscape landmarks at LEFT or RIGHT. Keep middle half of sky clear, bright and open for game targets to be overlaid later. NO foreground objects or animals. No objects intruding on the lake at bottom or sides. NO text, birds, ducks, people, guns, labels, HUD, boats, border, branches or foreground plants anywhere. Not photorealistic, not 3D. No distortion, clean graphic painterly poster art. BLOOD MOON LAKE. The breathtaking dramatic final level of a gothic adventure. One ENORMOUS blazing scarlet-orange full moon with subtle surface detail low in the sky to the RIGHT at 69% across and 44% down, a thin fleck of crimson clouds crossing it. Against the moon, jagged black forested mountain crags and a magnificent distant sinister castle silhouette with pointed spires and a few tiny glowing slit windows on the LEFT. Charcoal black pine forests. Radiant red rim light and mist. The wide sky goes from deep ink purple with glowing vermilion streaks above to scarlet at the horizon. Onyx blue-black lake with a streak of crimson moonlight. Stunning rich red and indigo palette.
```

</details>
