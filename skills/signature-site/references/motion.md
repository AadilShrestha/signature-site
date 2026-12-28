# Motion

## Setup

Plain HTML, CSS and JS is enough. Decide whether you need a library:

| The page has | Use |
|---|---|
| One scene, and a few things that fade in | No library: `scroll-scene.js`. Add `stages.js` only when several things happen in turn. Any drawing works |
| Many separate scroll effects on photographs, headlines rising line by line | GSAP: read [gsap.md](gsap.md) |
| Smooth scrolling for the whole page, because a reference depends on it | Lenis as well |

Serve libraries from the site itself (`node kit/add-library.mjs gsap <folder>`) and log each licence.

Every page loads [motion-switch.js](../snippets/motion-switch.js) first thing. It puts `full` or `calm` on the root element; hang all motion on those classes. Its comments explain the rest. Ask early whether the client can see animation on their computer: if they call a moving page "static", it is switched off there, and `?motion=full` is the link to send.

## Calm is a design, not a switch-off

No pinning, no scrubbing, no sliding, no smooth scroll. Opacity fades only. The set piece rests on its best still frame, and pinned scenes become ordinary stacked sections. If the script never runs, everything is visible.

## The set piece

- Drawn in code or as an SVG: start from an example page in `snippets/`. Which one: [no-photographs.md](no-photographs.md).
- Several stages: `stages.js`, one table of times and one of camera positions, with separate numbers for phones. `front-scene.html` is the worked example.
- Layers of photographs that only scale and move: tall wrapper with a `position: sticky` stage. See [part-layers.html](../snippets/part-layers.html).
- Text leaves before the layers cross it.
- Any layer that lies over the stage, even an empty or invisible one, gets `pointer-events: none`, and the buttons in it get `pointer-events: auto`. Otherwise the main button looks fine and does nothing.

Words that close up and open around pictures: [../snippets/open-sentence.html](../snippets/open-sentence.html). It measures the open layout and animates transforms only, so nothing reflows.

## Plays once

`scroll-scene.js` does this by default. Once the last words have appeared the scene counts as seen: turning back, there or later, shows the finished screen, and the scroll space closes, so the way back up is one screen. Before that point the scene still follows in both directions. `seen: 0.9` sets the point yourself. Links on the page jump past the scene without running it. A reload at the top, or "Play it again", brings it back.

- **The finished screen is your still version**, reached by a short dissolve if somebody is looking. Or `finish: 1` keeps the drawing on its last frame, with the words marked `data-finish`.
- Captions belong to the moving scene: show them only under `.is-live`.
- Your own script moves the page past the scene, for example from a price button to the form? Call `finish()` first.
- Style the button with the class `replay`, quieter than the main one.
- Closing must never be noticeable. The code closes the space only when the finished picture fills the screen, the page rests or a new movement begins, and keeps what is on the screen in place. If you write your own, watch for the browser correcting the position a second time (`overflow-anchor`), and never move the page under a flicking finger: it stops dead.
- Known gap: reloading a phone page while it is still sliding from a flick can land up to a third of a screen off.
- Check it: `node kit/check-back.mjs <url> --scene ".moment"`.

`once: false` turns it off. Only for a scene of about one screen of scroll.

## The rest of the page

Pick one or two small behaviors that echo the moment and repeat them: the way things arrive should feel like this trade. Lines rising from a mask and pictures settling into place are safe defaults, which also makes them the most common; use them knowingly. Uneven staggers, 0.8 to 1.2 s, strong ease-out. One entrance per group: the container moves or its children do.

Animate transform, opacity and clip-path.

## Touch and phones

Native scrolling on touch; Lenis only for a fine pointer. Keep pins shorter on phones. Size stages with `svh`. Hover effects sit behind `@media (hover: hover)` and never carry information.

## Traps that cost time

| Symptom | Cause and fix |
|---|---|
| The main button does nothing when pressed, but works from the keyboard | An invisible layer lies over it. `pointer-events: none` on that layer. `kit/check-clicks.mjs` finds it. |
| Words unreadable at one point of the scene | Objects pass under them on one screen shape only. Look at the scene at tablet size too, and move the objects' path, not only the words. |
| Floating pictures bunch toward the middle | Perspective shrinks offsets with depth. Place by where they should appear, then multiply the distance from center by (perspective − z) / perspective. |
| First screen cut at the bottom | Review bar or header height not subtracted from the stage. Grid rows in a fixed-height hero need `minmax(0, 1fr)`. |
| A stripe down the gap between two layers | Each layer was shaded on its own. Put one shade over the whole stage. |
| Scene feels stuck near the end | The last ease spends its travel on almost no change. Shorten the pin and bring the caption in earlier. |
| Clear header collides with scene text | Turn the header solid as soon as the scene starts to leave the screen. |
| Captions unreadable over a zooming object | Put a gradient between the object and the text. |
| Something that should appear on scroll never does | It starts as `clip-path: inset(0 100% 0 0)`, so to the browser it has no visible area and never enters the screen. Watch its parent. |
| Turning back at the last frame runs the scene backwards, on a page with its own play-once code | It counts the scene as seen only once it has left the screen. Count it seen when the last words have appeared, as `scroll-scene.js` does. `kit/check-back.mjs` finds it. |
| After the scene closes on a phone, the page jumps thousands of pixels | It closed while a flick was still sliding, and the phone finished the flick from the old place. Let the browser's scroll anchoring make the correction, and correct in script only where it doesn't. |
| The scene shows only its still picture | It broke. The console says "The scene failed to start" and why. |

## Light that changes

Anything that brightens, flickers or turns from day to night with the scroll can be replayed as fast as somebody scrolls, and fast flashing can cause seizures. Let brightness follow slowly on its own clock, whatever the scroll does, and never let a large area flash more than three times in a second. Try to make it flash by scrolling up and down hard.

## Smoothness

Lighthouse says nothing about it, and your own computer flatters you. Measure it: `node kit/frame-times.mjs <url> "<scene>"` scrolls a first visit, a stepped mouse wheel and a slowed-down phone, and says where the scene stuttered. `--trace` says what the browser was doing. A stutter you can feel on a first visit is often gone on the second, so always test in a fresh browser.

What usually causes it:

| Cause | What to do |
|---|---|
| **A layer fading in.** At opacity 0 the browser prepares nothing, so the cost lands in the frame where it appears. Full-screen layers cost 100 ms and more | Uncover instead of fading: put the ready layer underneath and take the cover away. Small texts: `will-change: opacity` |
| **Something appears for the first time** in a drawn scene | Rehearse: draw every stage once behind the still picture. `scroll-scene.js` does |
| **Shaders asked for too early** freeze the page for up to a second | Start them all, wait until the browser says they are ready, then draw. Both scene files do |
| **Fonts arriving late,** or a canvas drawing text before its font is there | Wait for `document.fonts.load(...)` by name. A font used only in a canvas is never loaded by itself |
| **Styles changed on every frame,** such as a CSS variable on a big section | Change classes, and only when something changes |
| **Blur filters, large gradients and tall `will-change` layers** passing by | Draw glow as a few see-through strokes. Put many moving labels in the canvas |
| **Too many dots** on a sharp screen | Draw fewer dots before you draw fewer frames: `lighter` in `scroll-scene.js` |
| **Movement tied to the frame rate:** a fixed share of the way per frame is faster on a 144 Hz screen | Smooth by the time that has passed |
| **A mouse wheel moves in steps** | Let the scene follow the scroll softly: `follow` in `scroll-scene.js`. About 0.2 seconds; more feels like dragging something |

On your own computer the drawing code should need only a few milliseconds a frame, because a phone needs many times that.

## Speed

Aim for Lighthouse mobile performance of at least 85 with full motion, and no layout shift. The usual cost is the first-screen picture, not the animation code. A scene that loads late does not show in that score: measure its own start-up with the processor slowed down.
