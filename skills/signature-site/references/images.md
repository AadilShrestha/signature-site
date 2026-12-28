# Images from very little

A dozen good pictures can feed a whole site, because layers come from editing them. With no pictures at all, start at [no-photographs.md](no-photographs.md).

## Getting pictures

Order of preference: the business's own photos (with permission), licensed stock, generated images. Ask before spending on generation, and agree a cap. Generated or stand-in pictures get a line in the footer saying so.

**Licensed pictures.** Read the terms on the day and log them. Checked 2026-12-21:

| Source | Terms in short |
|---|---|
| unsplash.com/license | Free for commercial use, credit not required. Not for building a similar picture service |
| pexels.com/license | Free, credit not required. Don't suggest that people or brands shown endorse the business; not in a logo |
| polyhaven.com/license | CC0: textures, lighting and 3D models with no conditions |
| openverse.org | Searches many sources. Each picture has its own licence, which Openverse doesn't vouch for: read it at the source |

People, artworks, logos and private buildings in a picture can need their own permission. A library picture may show a material, a place or a mood. **It may never stand in for the client's own work, staff, shop or customers.**

For a generated set:

- Write the shot list from the page plan: whole product, close detail, each process step, the result in use. Include at least one clean object on a plain background per product, for cut-outs.
- Keep one shared ending on every prompt: lens, light direction, time of day, color grade, background. Change only the subject.
- Vary the staging. Repeated props (the same vase, the same curtains) are the quickest tell.
- Match the real business: materials they use, steps they perform, tools they would own. A beautiful picture of the wrong material is a defect.
- Inspect at full size: hands, legs and joints, grain or texture running through, text, reflections. Reject and log.
- Ask for the shape you need. A full-width picture needs twice the display width to look sharp; many generators stop near 1500 px. Plan such pictures smaller, or as moving layers.

## Making layers

The two `part_image.py` commands need Python with `pip install opencv-python-headless numpy pillow`, and `rembg` is a separate Python tool. Nothing else in this skill needs Python.

- **Cut-out:** remove the background locally, for example `rembg` with the `birefnet-general` model (a large first download). Check edges on both a light and a dark color. Cut-outs give colored panels, objects in front of type, and previews that swap.
- **Flatten:** `python snippets/part_image.py flatten` pulls a surface seen at an angle into a straight-on view, good for full-screen texture.
- **Part:** `python snippets/part_image.py part` splits one picture along a real seam into two transparent halves. Finding the gap by color is quick but goes blocky where it holds reflections or shadows; draw a `--mask` for a hero. Look at the result on a loud color: a bad mask shows at once.
- **Same object in a new scene:** warp the flattened surface into the corners of the matching surface in another photo, fit its light to that photo, and rebuild the visible edges. Works when nothing overlaps the surface.
- **Type filled with a texture:** flatten a texture, then `background-clip: text`. Choose an even area, or parts of letters vanish into the ground.

Export WebP at two widths with `srcset`, set `width` and `height`, load the first-screen image early and the rest lazily.

## Log as you go

One file listing every picture: source, licence or prompt and tool, cost, edits made, where used, and rejects with the reason. The same file or a neighbor holds licences for fonts and libraries, with the date checked. Use only fonts whose licence allows free web embedding, or ones the client has bought.
