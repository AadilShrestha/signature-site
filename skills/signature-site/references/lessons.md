# Lessons from real builds

Faults that passed every check until a person saw them, and tricks that cost time to find. Read the first part before writing a scene, the rest when the subject comes up.

## The scene may never be empty

- **A picture of the finished screen always lies under the drawing.** The drawing can be late, fail, or lose the graphics chip, also while the page is at rest. `scroll-scene.js` goes back to the still version then. If you write your own engine, handle `webglcontextlost` yourself, and test it.
- **When the still version takes over, keep the visitor's place.** It is shorter than the scene. Without a correction they end up somewhere below it, on an empty stretch.
- **People move the mouse and scroll while the page loads.** A handler may not use a value that the start-up sets later: a division by a width that isn't there yet gives `NaN`, and in a smoothed value it never goes away. Use `innerWidth`, and test with `Number.isFinite` before a number goes into anything smoothed. No error appears anywhere; only pictures show it.
- **Place the first picture with CSS or a script inside the page,** not from a script file. Before the file arrives the browser can paint one frame with the picture in the wrong place. Film from the very first frame to see it.
- Run `node kit/check-states.mjs <url> --scene ".moment" --out <folder>` and judge by the pictures. Class names can be right on an empty screen.

## Weak and missing graphics chips

- `failIfMajorPerformanceCaveat` still lets a browser through that draws with the processor. Measure the first frames, or read the driver's name, and change to the still version. Ask before the 3D library sets anything up.
- Lighthouse results for pages with 3D swing by about 10 points between runs. Prove a cause with a control run, for example `?motion=calm`, before changing anything.

## Stutters we traced

| Cause | What helped |
|---|---|
| Large `linear-gradient`, blurred `box-shadow`, `filter: drop-shadow()` coming into view for the first time: 60 to 275 ms | Bake it into a small picture. The same gradient as a tiny picture took 15 ms. `will-change` did not help |
| Words at `opacity: 0` are not prepared: 195 ms when they appear | Start at `opacity: .012` with `will-change: opacity`: 45 ms |
| A second 3D scene further down: 100 to 185 ms for each new object | Send its pictures to the chip beforehand (three.js: `renderer.initTexture`), one per quiet moment |
| three.js `PMREMGenerator`: about 530 ms on a slowed phone | Work the surroundings out beforehand and load the result |
| `classList.add` with a class that is already there still wakes a `MutationObserver` | Check first. A watcher on `<html>` can freeze the page |

Measure the page's main action too, such as switching a product. It can stutter while every scroll test passes.

## Composing a scene

- The first frame already holds the best thing in the scene. Keep the product for the end, not the view.
- Look at the scene at every 0.9 screen of scroll, not only at chosen moments. Chosen stills hide faults.
- Phones are about 390 × 664 with the address bar open. Hang the first screen's words from the bottom edge.
- Landscapes: keep the sun 40 to 90 degrees off the camera's direction. Flying into a low sun shows only dark sides.
- Satellite pictures smear near the camera. Draw finer detail on top, or put cloud over the nearest ground.
- Things falling in from above pass behind a sticky heading. Give the heading the ground's color, with a short soft edge.
- A pinned sideways section needs resting points: one screen per item, settling on the nearest when scrolling stops.
- Compare drawn products with their photographs in numbers (average color), not by eye.
- Falling and tumbling things: work the physics out beforehand and let the scroll play it back. About 60 kB, no engine on the page, and every landing can be checked.
- One script places both the picture and the canvas, so nothing jumps when the drawing takes over.
- A very small version of the first picture (4 to 6 kB) in the page's head fills the gap on a slow phone.
- Never recolor a logo. Light, gold and foil effects count as recoloring.
- Building an idea on an order or a ranking? Check the facts behind it first.

## three.js

- Newer versions have their own `pivot` on every object. Writing a number to it makes the object vanish without an error.
- `ShadowMaterial`: place the wall first, or shadows land inside the objects.
- A texture on your own shader input isn't found by looking through `map` and `normalMap`. Send it to the chip by name.

## Working method

- **Two builders at once choose the same look.** Before building, put the planned first screens beside each other.
- **Speed tests mean nothing while the computer does other heavy work.** Run them alone, and print the time of the build on every sheet, so nobody judges an old version.
- **Filming the page:** follow how far the picture moves from frame to frame. A single frame that hardly moves, followed by one that jumps double, is a stumble people feel, and a test for shaking misses it. Keep flashes at three a second or fewer.
- **Decoration that sticks out sideways** makes phone browsers zoom out, and taps land beside the buttons, even with `overflow-x: clip`. Check that `innerWidth` equals the width of the device.
- Python helpers named `copy.py`, `json.py` or `random.py` break every script beside them.

## False alarms in the kit

| It says | Look at |
|---|---|
| A button in the scene is hard to read, on the full-page run | It may still be fading in. If the run with `--scene` passes, it is fine |
| "a message clears once the field is right" fails | The field takes an email or a phone number and got a plain word. Give it one with `--fill` |
| "no send button in it" | The form is a set of choices and never sends |
