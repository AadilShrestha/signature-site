# Checks

Lines marked (kit) are covered by `node kit/check-all.mjs`; commands are in `kit/README.md`. It ends with a list of what it did not look at. That list is yours. A PASS means nothing broke, not that the page is good.

## Look

Use real scrolling, in steps of less than a screen, and read the frames. Full-page screenshots hide pinned scenes and unrevealed content.

- [ ] (kit takes the pictures) 1440×900, a short laptop (1366×650), an upright tablet (820×1180), 390 and 360 wide, a short phone (390×664), a phone on its side (844×390); full motion, and calm at desktop and phone size
- [ ] Anything fixed or floating, review controls included, crosses no text or button at any point of the scroll
- [ ] (kit) Go past the scene, then back up; jump from the menu, then up; reload; play it again. The way back is one screen, and nothing moves when the scene closes
- [ ] Turn a phone on its side in the middle of the scene, and back. Look at both pictures: a scene can be upside down or cut off while every number is right
- [ ] The finished screen has everything people come back up for
- [ ] The set piece frame by frame at desktop, tablet and phone: start, crossing, middle, landing, and the handover to the next section. Words over moving objects readable in every frame; each caption still true (`check-text.mjs --scene` lists which words show when)
- [ ] **The still version, as carefully as the moving one.** First screen on desktop, tablet and phone: words beside or below the picture, nothing blank
- [ ] The scene looks finished, and its payoff is large, whole and uncovered in the last frame: `finished.mjs` and the questions in [good-looking.md](good-looking.md)
- [ ] Side by side with the reference at the same three moments. Name what is weaker and fix it. Also confirm nothing of theirs was copied.
- [ ] (kit) Headline, one sentence and main action visible at 1280×800 and on a small phone
- [ ] (kit) No text overlaps other text or is cut off, no word is broken in two, at every width, with every question and fold-out open. Text is compared with what is really behind it, but only at the points you name: look at the rest
- [ ] Pictures: sharp at their size, right material, not the same one twice in a row

## Work

- [ ] (kit) No console errors, missing files or sideways scroll
- [ ] (kit) Every main button pressed with a real mouse click and a real finger tap, at desktop, tablet and phone size, in full motion. Testing with the keyboard, in calm mode or with a scripted click misses a button that something invisible is covering
- [ ] (kit, except the last part) Form: empty send is caught and focus moves to the gap; a message clears as soon as the field is right; full send completes; the confirmation is honest about where it goes
- [ ] Nothing marked `hidden` still shows: `display: grid` or `flex` beats the attribute. Put `[hidden] { display: none !important; }` in every stylesheet
- [ ] Scroll the scene by hand, slowly and fast. Words that cross while one leaves and the next arrives don't show on frames
- [ ] Anything drawn to the height of a section (lines, side pictures) still fits with every error showing and after sending
- [ ] Product buttons carry their choice into the form; in-page links land clear of the header
- [ ] Main action stays reachable on phone and desktop
- [ ] (kit) Calm mode creates no pins, and everything is readable; so is the page with scripts blocked. Without WebGL, a still picture stands in
- [ ] (kit: `check-states.mjs`) The scene is never empty: mouse and scrolling while it loads, graphics chip lost at the start, middle and end, no 3D, window made narrower
- [ ] Keyboard only, from top to sent form; (kit) visible focus throughout
- [ ] A screen reader pass, or at least the accessibility tree of the split headlines
- [ ] Safari, Firefox and one real phone
- [ ] A shared link shows a title, a line and a picture: `og:title`, `og:description`, `og:image` (1200×630)

## Measure

- [ ] (kit: `lighthouse.mjs`) Lighthouse mobile, one page at a time: performance ≥ 85, accessibility ≥ 95, best practices 100. Test pages carry `noindex`, which lowers the SEO score on purpose.
- [ ] (kit: `frame-times.mjs`) Smooth on a first visit, with a stepped mouse wheel and on a slowed-down phone
- [ ] Rerun after the last edit, not before it

## Words

- [ ] Every number, promise and process detail is a verified fact or a bracket. Read the small print too: captions, option lists, comparison tables and picture subtitles are where inventions slip in.
- [ ] Picture and caption agree, to the eye of someone in the trade: right tool, right step, right material. A control that names an option changes the picture or does not sit beside it.
- [ ] A competitor's product, drawn or described, is as accurate as your own.
- [ ] Where the page answers what a visitor types or picks, every claim is true at the short and the long end, not only in the middle.

## Handover

Report: links with full motion forced, scores, what was checked and what was not (real phones, Safari, Firefox and screen readers are the usual gaps), known weaknesses, and facts the client must supply. Make frame sheets again after the last fix. Once a reviewer is on the pages, leave the files alone.
