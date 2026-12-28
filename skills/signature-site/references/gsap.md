# With GSAP

Only for pages that need it: see the table at the top of [motion.md](motion.md). Start from [motion-gsap.html](../snippets/motion-gsap.html); [part-layers.html](../snippets/part-layers.html) and [open-sentence.html](../snippets/open-sentence.html) build on it.

- Pinned scenes: ScrollTrigger `pin`, with the length as a function of `innerHeight` and `invalidateOnRefresh`.
- One timeline per scene, trigger on the timeline. `scrub` between 0.4 and 0.8 gives weight. Leave a short hold at the end so the result can be seen.
- Separate desktop and phone versions with `gsap.matchMedia()`: a horizontal split on a wide screen often wants to be vertical on a tall one.
- `ScrollTrigger.config({ ignoreMobileResize: true })` stops the page jumping when a phone's address bar slides away.

## Plays once

The rule in [motion.md](motion.md) holds here too. `part-layers.html` shows how: a tall wrapper with a `position: sticky` stage, and `SceneOnce` from `scroll-scene.js` to close it. When a layout is built again after the window changes, it has to stay finished: `if (once.over)`. **Scenes held by ScrollTrigger's own `pin` are not covered.** It adds a spacer that `SceneOnce` doesn't know. Build the scene as a sticky stage with `scrub` instead.

| Symptom | Cause and fix |
|---|---|
| Element settles a few pixels off after `from()` | CSS `transition` on `transform` fights GSAP. Use the separate `scale` and `translate` properties for hover and press. |
| Letters like g and y cut off in rising headlines | The line mask clips them. Give the mask bottom padding and an equal negative margin. |
| Scroll positions wrong | Split text and build triggers after `document.fonts.ready`, in page order, then `ScrollTrigger.refresh()`. |
| Accessibility audit complains about labels on paragraphs | SplitText adds `aria-label`. Use `aria: 'none'` when splitting paragraphs into words. |
| Faint words fail contrast | Start scrubbed words no lower than about 30% opacity; mention the rest as a known trade. |
