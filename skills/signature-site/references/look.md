# Type, color and layout

Do this after the moment and the offer. Both tell you what the page needs.

## Type

1. Write three words for how the owner talks. Look for a typeface that talks that way, not one that "looks modern".
2. Set the real headline in six to eight candidates, at the real size, next to each other. Choose by looking at the headline, not at the alphabet. Keep the test page.
3. One family with a wide range of weights is usually enough. Add a second only when it does a job the first can't.
4. Drop the first three that came to mind. They came to mind because they are everywhere.

**Getting fonts you may use.** Fonts under the SIL Open Font License are free in commercial websites. fontsource.org lists them, and `node kit/add-font.mjs <name> <folder>` fetches the files and the licence, and prints the CSS. Serve fonts from the site itself. For any other font, read whether the licence covers web use on a client's domain, and who has to buy it. Log it either way.

Settings that hold up: body text 16 to 19 px, line height 1.45 to 1.6, lines of 45 to 75 letters. Large headings: line height 1.0 to 1.15 and slightly tighter letters. Look at the real words at the largest size: the tail of a y or g can touch the top of the line below.

**Never let a heading break a word in two.** `overflow-wrap: break-word` and `anywhere` on headings hide a column that is too narrow and print "Wednesda / y". Make the type smaller or the column wider, and set `overflow-wrap: normal; text-wrap: balance`. Keep the breaking rule for things like long addresses in body text.

## Color

1. List the real colors of the business: raw material, finished work, tools, walls, the van, the light. Take them from the things, not from a mood.
2. Choose a ground, an ink and one color for the main action. The action color appears on the action and nowhere else.
3. Check the pairs: 4.5 to 1 for text, 3 to 1 for large type and for the edge of a button. Text over a moving scene needs it at every point of the scroll.
4. Hold it beside three competitors. If the page would vanish among them, change the ground first. It is the largest area.

## Layout

- Decide what each section is for, then give it the shape that does that job. A comparison wants to sit side by side; a sequence wants an order; one strong sentence wants space.
- Two sections in a row should not have the same shape. Three equal cards is the shape everybody reaches for: use it at most once, and only for three things that are equal.
- Line things up on few edges. Uneven columns and one shared left edge look more designed than everything centered.
- Tablets held upright get the worst layouts, because nobody looks. Look at 820 × 1180 before you call a section done.

## Signs of a page nobody designed

Go through these at the end. Each one is a default that nobody chose:

- a small label in capitals above every heading
- a gradient across a word in the headline, or behind everything
- every corner the same radius, every block with the same soft shadow
- an icon in a colored circle above each of three short paragraphs
- a headline that fits any company: "Quality you can trust", "Elevate your space"
- fake screenshots, fake dashboards, fake chat bubbles
- the soft off-white, the serif headline and the one rust or forest green
- a dark page with one glowing color, for a business that isn't open at night

Any one of them can be right for a business. Three together mean the page came from habit.
