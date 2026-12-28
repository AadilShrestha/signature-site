# No photographs

The usual case for a first site. Ask for phone pictures first: five honest ones, taken near a window, beat most of what follows, and they carry proof that no drawing can.

Otherwise choose **one** route for the whole page:

| The scene is | Route | Start from |
|---|---|---|
| Something you look **at**: a room, a shelf, a product, a shop front, a street, a vehicle | Front scene | [front-scene.html](../snippets/front-scene.html) |
| Things lying on a table or floor, seen from **above**: tiles, coins, seeds, tools, cards | Object scene | [object-scene.html](../snippets/object-scene.html) |
| A plan, route, repair, fold, cut or diagram | A drawing that moves | [drawn-scene.html](../snippets/drawn-scene.html) |
| One great sentence, or a service made of words, time or numbers | Type as the picture | [signature-moment.md](signature-moment.md) |
| A place or material that somebody has photographed | Licensed pictures | [images.md](images.md) |

Work that leaves nothing to photograph: draw what it leaves behind. The straightened wheel, the sorted papers, the pressed shirt.

## Scenes drawn in code

Read [good-looking.md](good-looking.md) first: it is the difference between a diagram and a scene. Each example page is complete: pinning, loading, still version, fallbacks. The comments at the top of `front-scene.js` and `object-scene.js` explain every setting, and how to turn and place things. Work in this order:

1. **Look up the real sizes.** Proportions sell it. Use centimetres.
2. **Build things from few parts,** outline first: "Making one object people recognize" in [good-looking.md](good-looking.md). A chair is six boxes.
3. **A `material` for every thing,** and its color raw, worked and finished. Cut edges get their own color.
4. **Print what is printed:** signs, labels, paintings. They say what a shape can't, and make it this business and no other. Name their font under `fonts`. Writing can appear line by line (`written`), with a pen that follows it (`pen`, `spot`).
5. **Group what moves together:** a door, a lid, a van.
6. **Name the stages** and give each a stretch of the scroll. Let them overlap a little. The same number must always give the same picture: no random numbers while drawing.
7. **Then the camera.** Hold still while there is something to read, move between. Frame the phone on its own: what stands beside the words on a wide screen goes below them on a phone. Look at an upright tablet too.
8. **End on what the customer gets,** large, whole and uncovered.

Not possible: people, faces, hair, hanging cloth, moving liquid, a hole cut through a flat piece. Don't try.

## All pictures from one scene

`kit/still.mjs` photographs a scene without its words, at any point and size. The scene itself needs four stills: the first frame (wide and tall), shown while it loads, and the finished scene (wide and tall) for the still version.

The finished one needs **its own framing**, beside or below the words, never behind them. `?shot=last` in both example pages shows how: a named camera in the address, only for photographing. Use the same trick for close-ups in the sections below.

**On an upright or short screen the scene gets the room the words leave.** Measure it, don't guess: `room` in `object-scene.html` does, with `size.box(element)`. Look at 820 × 1180 and 360 × 640, moving and still.

Say in the footer that the pictures are drawn, not photographs of the work. Hand the client a list of the photographs that would improve the page most.
