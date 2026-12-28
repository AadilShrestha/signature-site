# Making a scene look good

A scene can be correct and still look plain. This is what the finished ones have in common.

## Why those look rich

| What | In the finished scenes | In a plain one |
|---|---|---|
| **The subject fills the picture** and runs off at least one edge | Things on all four sides; a wall of shelves from edge to edge; a room you stand in | Three things floating in the middle of a color |
| **There are many of something**, and no two are alike | Hundreds of small things; a room full of objects; row after row of jars | One of each, all perfect |
| **The ground carries shadows** | A clear mid tone, or a wooden bench. Shadows are soft, and tinted by the ground | Near-black or pure white, so nothing touches anything |
| **Things are made of something** | Glass bends what is behind it, card has flutes, leather creases | One smooth color, or the same cloudy speckle on everything |
| **Small true things** | A label put on crooked, a chipped edge, stitches, spilled tacks | Only the parts the story needs |
| **Few colors, far apart** | One ground, two or three colors of the trade, one stranger that belongs there | Five browns |
| **Layers** | Something near and cut off, the subject, something behind it | Everything at one distance |
| **The light has a side** | From the upper left, or from a lamp in the scene | The same from everywhere |

## How to get there

Do these in order, and look after each. The first three matter most.

1. **Ground.** A mid or light tone, taken from the place the work is done. Then give the things somewhere to be: `surface` in the object scene (a bench, a counter, stone), a wall and a floor in the front scene. A dark page is possible, but then light the table: `surface` lighter than the page, `strength` 1.2, `sky` 0.8.
2. **Size.** Make the subject twice as big as feels right, until it leaves the picture on one side. Then take away the space nobody uses. Words need clear space; nothing else does. Aim the camera with `ObjectScene.aim`: on a tilted view, raised things show higher than you expect.
3. **Material.** Name one for every object. Never leave `plain`. Give cut edges their own color (raw leather, plywood, plaster), and `wear` to whatever hands touch.
4. **Company.** Ask what lies about when the work is really being done, and add five to ten of those: tools, offcuts, dust, a tin, a mug, string. Most of them half out of the picture, none of them straight. They stay still; the story happens among them.
5. **Repeats.** Wherever something comes in numbers, show the numbers: stitches, nails, tiles, jars, screws. `along` puts them on an edge. Give each its own turn, size (0.9 to 1.1) and shade.
6. **Something printed or written.** A label, a stamp, a price in chalk. It says "this shop" faster than any shape.
7. **Color.** Lay your colors side by side. If they are all neighbors, change one: the red pencil on the brown bench, the green counter on the yellow wall.
8. **Light.** One side, lower than you think. If the shadows don't tell you how high a thing is, lower `from[2]`.
9. **One wrong thing.** The label that sits crooked, the tile that is chipped. It is what people remember, and it has to be true to the trade.

Don't add effects to a plain scene: glow, fog, particles, a spinning camera. They hide nothing.

## Making one object people recognize

![The same watering can: three blocks, its outline, finished](shape-steps.jpg)

The left one was built from ready shapes: cylinder, cylinder, box. The right one from its outline. Same engine, same yellow.

1. **Outline first.** From which side does everybody know it? A boot from the side, a cup with its handle showing, a key from above. Place the thing and the camera so that this side shows. Write down the three parts that make it that thing and no other (the can: rose, spout, handle) and draw them a little too large.
2. **Look at it flat.** Mark its objects `subject: true` and open the page with `&show=outline`: black shapes, nothing else. If somebody who sees only that hesitates, change the outline. No material or detail will save it. This is for solid things. A flat printed thing (a slice, a label, a map) is known by its print: look at the print at the size it is seen.
3. **Lay it across the view.** Long thin things that stand up, a knife on its edge, a sign, a door, are a line when seen along their length. Decide which way the action runs before the first object.
4. **Then the parts,** in centimetres, in the thing's own frame, joined with `ObjectScene.group` (`FrontScene.group`). Bars that bend, such as handles and spouts, are a `tube`. Anything that isn't round is a `loft`: outlines at different heights with a skin over them. A boot is seven of them, long at the sole, short at the ankle.
5. **Hollow things** (a cup, a boot, a box): let the loft go up the outside, over the rim and down the inside, a little smaller than the outside at every height, or it pokes through. Show the inside in another color, put something in it, and look in from above: `tilt` 35 to 55, `lens` 5 or more. A label or writing goes on its floor with `print`.
6. **Where parts meet,** add what is really there: a seam, a rim, a hoop, a strap, rivets. Bare joints look like toys.

The can is example 3 in `snippets/object-scene.html` (`?example=3`), about 40 lines.

## Does it look finished?

Ask this **before you build the page below the scene.** Later there is never time.

```
node kit/finished.mjs <url> --scene ".moment" --out clients/<name>/checks
```

It measures your frames, puts them above any finished scenes you keep as `.jpg` in `skills/signature-site/references/finished/`, and measures the payoff in the last frame at three sizes, once you have marked it (`payoff: true`). Then look at that sheet, small, as a stranger would, and answer:

- [ ] Squint. Is there one clear thing, and is it big?
- [ ] The last frame, at every size: is what they scrolled for large, whole and uncovered? By a card, a caption, or another object in front of it?
- [ ] Look at the subject's outline alone. Would a child name it?
- [ ] Cover the words. Can you still tell the trade?
- [ ] Point at any object. What is it made of? If you have to say "brown", it isn't finished.
- [ ] Do things stand on something, with a shadow that touches them?
- [ ] Find three details that somebody in the trade would smile at.
- [ ] Is anything repeated without a difference?
- [ ] Beside the best scenes you found in step 2, would yours be the one people scroll past?

If the last answer is yes, go back to 1 to 4, not to the details.
