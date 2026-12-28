# The tools

Run them from the main folder. Start your site in one window and leave it running:

```
node kit/serve.mjs clients/<name>/site 4800
```

## Everything at once

```
node kit/check-all.mjs http://127.0.0.1:4800/ clients/<name>/checks <name> --scene ".moment" --action ".hero .btn" --form "form"
```

`--scene` is the tall wrapper of the signature moment, `--action` the main button, `--form` the form. If it can't guess a field, add for example `--fill "#zip=55802"`. The usual set takes about four minutes, one check at a time. While you fix, run only the part you are fixing:

```
node kit/check-all.mjs <the same> --only text           also: buttons, page, frames, scene, back. Several with commas
node kit/check-all.mjs <the same> --full                every size, and the way back up. Once, before a review. About ten minutes
```

It ends with what failed and with **what it did not look at**. That second list is your work. Then open `<name>-first-screens.jpg` and the other sheets in `checks/`.

A letter that is hard to read on purpose, such as one drawn over a shape of its own color: look at it, then put `data-by-eye` on it in the page. The report lists it as yours to answer for, and no longer fails it.

## On their own, with nothing else running

```
node kit/finished.mjs <url> --scene ".moment" --out clients/<name>/checks      does the scene look finished, and is what they scrolled for
                                                        large, whole and uncovered? Before you build the page below it
node kit/frame-times.mjs <url> ".moment"                smoothness: where the scene stutters. Add --trace for the cause
node kit/check-back.mjs <url> --scene ".moment"        goes past the scene and back up: the scene must have closed, and nothing may jump
node kit/check-states.mjs <url> --scene ".moment" --out clients/<name>/checks      is the scene ever empty: moving while it
                                                        loads, graphics chip lost, no 3D, window made narrower
node kit/lighthouse.mjs <url> clients/<name>/checks     loading speed and accessibility
```

## One at a time, while you build

```
node kit/shoot.mjs <url> <out> <name> 390 844 full      a sheet of frames down the page. Sizes: 1440 900, 1366 650, 820 1180, 390 844, 390 664, 360 740, 844 390
node kit/shoot.mjs <url> <out> <name> 390 844 calm      the still version
node kit/shoot.mjs <url> <out> <name> 390 844 full --scene ".moment" --at 0,0.25,0.5,0.75,1     inside the pinned scene
node kit/check-text.mjs <url> 390                       overlapping, cut-off, broken or hard-to-read text
node kit/check-text.mjs <url> 390 844 --scene ".moment" --at 0,0.25,0.5,0.75,1                  the same inside the scene
node kit/check-clicks.mjs <url> --action ".hero .btn"   presses every main button with a real mouse and a real tap
node kit/check-page.mjs <url> --scene ".moment" --action ".hero .btn" --form "form"             first screens, no scripts, no 3D, keyboard, links, form
```

## Making things

```
node kit/capture-refs.mjs <id> <url> <out>              one reference site: 5 desktop and 4 phone frames
node kit/capture-refs.mjs --list sites.txt <out>        many: a text file with "id url" on every line. About 30 seconds a site
node kit/still.mjs <url> ".moment canvas" <file.webp> --scene ".moment" --at 0      a picture of a drawn scene, without its words
node kit/add-font.mjs <name> <folder>                   an open font, its licence, and the CSS
node kit/add-library.mjs gsap <folder>                  GSAP or Lenis, from the official package
node kit/sheet.mjs <out.jpg> <frame.jpg> ...            frames side by side
```

The kit adds `?motion=full` or `calm` and `?bare=1` to the address. `bare` is yours to use: hide anything there that isn't part of the page. It also adds `?once=0`, which keeps the scene from closing, so that every part of it can be photographed. Use that address for filming too. Only `check-back.mjs` leaves it out.
