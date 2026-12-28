/* Object scene: things lying on a table or a floor, seen from above. Up to a few hundred, with real light and shadow.
   For anything you look AT (rooms, shelves, products, shop fronts) use front-scene.js: here the light comes from
   overhead, so upright things turn dark. Plain WebGL2, no library, no pictures to load. object-scene.html is an example.
   Before you build, read references/good-looking.md: it is about what makes a scene look rich instead of merely correct.

   const scene = await ObjectScene(canvas, {
     ground: '#e9e4d8',                       // the page color behind the canvas, so the two meet without an edge.
                                              // Not darker than a mid tone, or no shadow can be seen on it
     surface: { material: 'wood', color: '#a9764a', planks: 170 },   // optional: what the things lie on. It fades into the
                                              // ground toward the edges; fade: false fills the whole picture. center: [0.4, 0]
                                              // puts its middle under the subject (-1 to 1 across the screen), or (size) => [x, y]
     light: { from: [-0.44, -0.55, 0.71], strength: 1, sky: 1, pool: 0.12 },   // optional. x, y negative = from the upper left.
                                              // Lower from[2]: longer shadows. strength 1.3 with sky 0.7: one lamp in a dim room.
                                              // pool: how much brighter the middle of the table is
     unit: 90,                                // width in px of a typical object: sets how soft shadows are and how fine materials
     shapes: { coin: ObjectScene.turned([...]), tile: ObjectScene.cut([...]) },   // () => cut(...) when it is slow to make
     prints: { note: { w: 300, h: 110, draw(ctx, w, h) {} } },   // labels, stamps, handwriting. As large as the face it goes on;
                                              // you draw on something 1000 wide. For writing that appears line by line, add
                                              // lines: 3 and area: [left, top, right, bottom], the part with the writing (0 to 1).
                                              // written uncovers the WHOLE print line by line, area or not. Text that is always there
                                              // goes on a print of its own, or start written at (lines already there) / lines
     fonts: ['400 60px "Your Hand"'],         // every font the prints use
     objects: (size, random) => [ ... ],      // your list. Each needs a shape name. seed (a number) fixes its grain; subject and
                                              // payoff mark it for the checks; every other name is yours
     pose: (o, p, out, size, seconds) => {},  // where object o is at p: write to out
     camera: (p, size) => ({ tilt: 0 }),      // optional: x, y (looks at), zoom, tilt (0 straight down, 80 nearly level), spin
     lens: 2.4,                               // optional: how far away the eye is, in picture widths. Looking down into something
                                              // deep, or at anything tall: 6 or 7, or its rim swells and hides the bottom
     height: 700,                             // optional: the highest point of the scene, in px (default 8 x unit). Things above it
                                              // lose their shadow; much too high makes shadows coarse
     fine: 2,                                 // optional: finer texture. Set by itself from the closest zoom
   });
   scene.draw(p)       0 to 1. The same p always gives the same picture, so scrolling back works
   scene.lighter()     fewer dots, for slow devices. Give it to ScrollScene
   scene.resize()      after the canvas changes size: builds the objects again
   scene.toScreen(p, x, y, z)     where a point of the scene is on the stage, in px: for words laid over an object

   UNITS    CSS pixels. 0,0 is the middle of the canvas, x runs right, y runs toward you (down the screen), z up off the table.
            size: w, h, small (under 700 px wide), box(element) = { x, y, w, h } of an element on the page, in scene units

   OUT      x, y, z, size (px for 1 shape unit), turn, tip, roll (degrees), wide, deep, tall (stretch, 1 = as drawn)
            material   'leather' 'suede' 'wood' 'paper' 'card' 'cloth' 'rubber' 'clay' 'stone' 'metal' 'paint' 'glass' 'plain'.
                       'card' is corrugated, with flutes: a carton. Tickets, labels and packets are 'paper'.
                       Sets texture, shine and grain together. Start here: a color without a material looks like plastic
            color, edge (the cut side: often lighter, like raw leather or plywood), wear (0-1: rubbed high spots)
            shine 0-1, grain 0-1, metal true/false     only to differ from the material
            print (a name from prints: on the upper face of a cut shape, the floor or top of a loft, round the side of a
                       turned one, so a turned cup needs a flat cut piece on its bottom to write on), written (0-1: how much of it has appeared, line by line)

   POSES    x, y, z is where the shape's own 0,0,0 goes. A cut shape has it in the middle of its thickness, so it lies flat on
            the table at z = thick / 2 * size. A turned shape has it at height 0 of the profile you gave.
            Order: roll first, then tip, then turn. turn: clockwise on the screen. tip: positive lifts the edge nearest you.
            roll: positive lowers the right side, negative lifts it.
              A pencil, bottle or can lying down     roll: 90 points its top to the right; then turn swings it round.
                                                     z = its radius * size
              Turned over along its length           tip: 180 * t   z: rest + Math.sin(t * Math.PI) * depth / 2 * size
              Peeled up from its left end by a       roll: -a   x: left + Math.cos(a) * length / 2   z: rest + Math.sin(a) * length / 2
                                                     (x and z move the middle, because it turns around its middle)
              Thrown off, dropped, set down          let z follow Math.sin(t * Math.PI), and add 5 to 15 degrees of turn on the way
              A turned thing lying toward you        roll: 90, turn: 90 (its top toward you; -90 away). A loaf, a tomato on
                                                     its side, a rolling pin. z = its radius * size
              A flat piece standing on an edge       tip: 90 stands it on its near edge, roll: 90 on its left one
            Long thin things that stand up (a knife on its edge, a sign, a door) go ACROSS the view, not along it: seen
            along their length they are a line. Decide which way the action runs before the first object.
            In group(), a part's x, y, z is where its own 0,0,0 goes: the middle of a cut piece, not its end.

   CAMERA   zoom works around the point it looks at. Something raised off the table shows higher on a tilted view than
            its x, y say, so the camera has to look lower. Let aim() do the sums:
              camera: (p, size) => ObjectScene.aim(size, { x, y, z, at: [room.x, room.y], zoom: 1.6, tilt: 40, lens })
            puts the scene point x, y, z at the point `at` of the screen (px from its middle), for that zoom, tilt, spin.

   HELPERS  ObjectScene.smooth(points, closed)       a few points to a flowing outline
            ObjectScene.parts({ sole: [...], heel: [...] })   outlines drawn in one frame, any units, ready for cut(). Each gets
                                                     outline, x and y: its place in the whole, where 1 = the width of the whole.
                                                     Without this, separately cut pieces of one thing never line up again
            ObjectScene.inset(points, 0.02)          the same outline, smaller all round: a second layer, a lining, a seam
            ObjectScene.along(points, 0.03, 0.015)   places every 0.03 along an outline, 0.015 inside it: { x, y, turn }.
                                                     Stitches, nails, studs, screws. Cheap, and they do more than any texture
            ObjectScene.loft([[0, outline], [0.4, outline], ...])   a shape that changes on its way up: bottles that aren't round,
                                                     boots, bags. Go on over the rim and down the inside, and it is hollow; the
                                                     last layer is its floor. Keep the inside smaller than the
                                                     outside at every height. Outside in color, rim and inside in edge. Every
                                                     outline has the same number of points, starting at the same place
            ObjectScene.scaled(points, wide, deep, x, y)   the same outline stretched and moved: for those layers
            ObjectScene.tube([[x, y, z], ...], 0.05)  a round bar along points in space: handles, spouts, hoses, wire. The
                                                     thickness may be a function of the way along (0-1); smooth() works on the points
            ObjectScene.group(out, whole, part)      in pose: a part of a bigger thing. whole is where the thing is (x, y, z, size,
                                                     turn, tip, roll), part is the part's place in the thing's own units, with its
                                                     color and material. All parts move as one. whole can be an out that was grouped
            ObjectScene.place(out, x, y, z)          where a point of a posed thing, or of a whole, is in the scene
            ObjectScene.spot(shape, out, u, v)       the scene point at u, v (0-1) of the face that carries the print
            ObjectScene.pen(written, print)          { u, v } of the nib while that print is being written; spot() turns it into a place
            path(svg)  an SVG outline, scaled to 1 wide, y down as in the SVG: give it size = its real width in the pose
            box(w, h, r), regular(n), ramp, spread, mix, step, clamp */
(function () {
  'use strict';
  const TAU = Math.PI * 2,
    RAD = Math.PI / 180,
    clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x),
    mix = (a, b, t) => a + (b - a) * t;
  const step = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
  const seeded = (s) => () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const known = new Map(),
    rgb = (c) => {
      if (Array.isArray(c)) return c;
      if (!/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`"${c}" is not a color. Write it like #a9764a`);
      if (!known.has(c))
        known.set(
          c,
          [1, 3, 5].map((i) => Math.pow(parseInt(c.slice(i, i + 2), 16) / 255, 2.2)),
        );
      return known.get(c);
    };

  /* ---------- shapes ---------- */

  // cuts a flat outline into triangles
  function triangles(inner) {
    const left = inner.map((_, i) => i),
      tri = [],
      turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); // cut the face into triangles
    for (let strict = true; left.length > 2;) {
      const before = left.length;
      for (let k = 0; k < left.length; k++) {
        const m = left.length,
          i = left[(k + m - 1) % m],
          j = left[k],
          l = left[(k + 1) % m],
          a = inner[i],
          b = inner[j],
          c = inner[l];
        if (strict && turn(a, b, c) <= 0) continue;
        if (
          left.some(
            (q) =>
              q !== i &&
              q !== j &&
              q !== l &&
              turn(a, b, inner[q]) > 0 &&
              turn(b, c, inner[q]) > 0 &&
              turn(c, a, inner[q]) > 0,
          )
        )
          continue;
        tri.push(i, j, l);
        left.splice(k, 1);
        break;
      }
      if (left.length === before) {
        if (!strict) break;
        strict = false;
      } // what is left lies on one line
    }
    return tri;
  }
  // flat things: an outline as [x, y] points, about 1 wide, given a thickness and a rounded edge
  function cut(points, { thick = 0.15, bevel = 0.03 } = {}) {
    let P = points.map((p) => p.slice()),
      area = 0;
    const n = P.length,
      v = [],
      ix = [],
      t = thick / 2;
    bevel = Math.min(bevel, t);
    for (let i = 0; i < n; i++) {
      const a = P[i],
        b = P[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    if (area < 0) P.reverse();
    const N = P.map((a, i) => {
      const b = P[(i + 1) % n],
        x = b[1] - a[1],
        y = a[0] - b[0],
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    }); // outward, one per edge
    const M = P.map((_, i) => {
      const a = N[(i + n - 1) % n],
        b = N[i],
        x = a[0] + b[0],
        y = a[1] + b[1],
        l = Math.hypot(x, y) || 1,
        k = Math.max(0.35, (x * b[0] + y * b[1]) / l);
      return [x / l / k, y / l / k, a[0] * b[0] + a[1] * b[1]];
    });
    const inner = P.map((p, i) => [p[0] - M[i][0] * bevel, p[1] - M[i][1] * bevel]),
      xs = P.map((p) => p[0]),
      ys = P.map((p) => p[1]),
      area2 = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) },
      add = (x, y, z, a, b, c, s) =>
        v.push(x, y, z, a, b, c, s, (x - area2.x) / area2.w, (y - area2.y) / area2.h) / 9 - 1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        soft = (k) => {
          if (M[k][2] < 0.77) return N[i];
          const l = Math.hypot(M[k][0], M[k][1]);
          return [M[k][0] / l, M[k][1] / l];
        },
        A = soft(i),
        B = soft(j),
        row = [];
      for (const [z, up] of [
        [-t, -1],
        [-t + bevel, 0],
        [t - bevel, 0],
        [t, 1],
      ]) {
        const Q = up ? inner : P;
        row.push([
          add(...Q[i], z, up ? 0 : A[0], up ? 0 : A[1], up, up ? 0 : 1),
          add(...Q[j], z, up ? 0 : B[0], up ? 0 : B[1], up, up ? 0 : 1),
        ]);
      }
      for (let k = 0; k < 3; k++)
        ix.push(row[k][0], row[k][1], row[k + 1][0], row[k][1], row[k + 1][1], row[k + 1][0]);
    }
    const tri = triangles(inner);
    for (const up of [-1, 1]) {
      const at = inner.map((p) => add(p[0], p[1], up * t, 0, 0, up, 0));
      tri.forEach((k) => ix.push(at[k]));
    }
    return { v: new Float32Array(v), i: new Uint16Array(ix), area: area2, top: t };
  }
  // round things: the outline of one side as [distance from the middle, height] points, bottom to top, spun around
  function turned(profile, { sides = 40 } = {}) {
    const low = Math.min(...profile.map((q) => q[1])),
      high = Math.max(...profile.map((q) => q[1]));
    const v = [],
      ix = [],
      n = profile.length,
      N = [];
    for (let i = 0; i < n - 1; i++) {
      const a = profile[i],
        b = profile[i + 1],
        x = b[1] - a[1],
        y = a[0] - b[0],
        l = Math.hypot(x, y) || 1;
      N.push([x / l, y / l]);
    }
    for (let i = 0; i < n - 1; i++) {
      const soft = (k, o) => {
          const a = N[i],
            b = N[o];
          if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a;
          const x = a[0] + b[0],
            y = a[1] + b[1],
            l = Math.hypot(x, y);
          return [x / l, y / l];
        },
        base = v.length / 9;
      for (const [q, m] of [
        [profile[i], soft(i, i - 1)],
        [profile[i + 1], soft(i + 1, i + 1)],
      ])
        for (let s = 0; s <= sides; s++) {
          const a = (s / sides) * TAU,
            c = Math.cos(a),
            d = Math.sin(a);
          v.push(q[0] * c, q[0] * d, q[1], m[0] * c, m[0] * d, m[1], 0, s / sides, 1 - (q[1] - low) / (high - low || 1));
        }
      for (let s = 0; s < sides; s++) {
        const a = base + s,
          b = a + sides + 1;
        ix.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    return { v: new Float32Array(v), i: new Uint16Array(ix) };
  }
  // outlines for cut()
  const box = (w = 1, h = 1, r = 0.04, n = 4) =>
    [
      [1, 1, 0],
      [-1, 1, 1],
      [-1, -1, 2],
      [1, -1, 3],
    ].flatMap(([x, y, q]) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const a = ((q + i / n) * Math.PI) / 2;
        return [x * (w / 2 - r) + Math.cos(a) * r, y * (h / 2 - r) + Math.sin(a) * r];
      }),
    );
  const regular = (n, r = 0.5) =>
    Array.from({ length: n }, (_, i) => [
      Math.cos(((i + 0.5) / n) * TAU) * r,
      Math.sin(((i + 0.5) / n) * TAU) * r,
    ]);
  // any closed SVG path, scaled to 1 wide: draw the silhouette of the real thing. One shape without holes
  function path(d, n = 96) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    e.setAttribute('d', d);
    const L = e.getTotalLength(),
      q = Array.from({ length: n }, (_, i) => {
        const o = e.getPointAtLength((L * i) / n);
        return [o.x, o.y];
      });
    const xs = q.map((o) => o[0]),
      ys = q.map((o) => o[1]),
      w = Math.max(...xs) - Math.min(...xs),
      cx = (Math.max(...xs) + Math.min(...xs)) / 2,
      cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    return q.map((o) => [(o[0] - cx) / w, (o[1] - cy) / w]);
  }

  /* ---------- outlines ---------- */

  // a few points to a flowing line through all of them. An open run keeps its two ends sharp
  function smooth(points, closed = true, between = 6) {
    const out = [],
      n = points.length;
    const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      for (let k = 0; k < between; k++) {
        const t = k / between,
          t2 = t * t,
          t3 = t2 * t;
        out.push(
          b.map(
            (_, q) =>
              0.5 *
              (2 * b[q] +
                (c[q] - a[q]) * t +
                (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 +
                (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3),
          ),
        );
      }
    }
    if (!closed) out.push(points[n - 1].slice());
    return out;
  }
  const edges = (points) => {
    const x = points.map((p) => p[0]),
      y = points.map((p) => p[1]);
    return { left: Math.min(...x), right: Math.max(...x), top: Math.min(...y), bottom: Math.max(...y) };
  };
  // pieces of one thing, drawn in one frame: 1 = the width of the whole
  function parts(list) {
    const all = edges(Object.values(list).flat()),
      wide = all.right - all.left,
      mx = (all.left + all.right) / 2,
      my = (all.top + all.bottom) / 2;
    return Object.fromEntries(
      Object.entries(list).map(([name, points]) => {
        const e = edges(points),
          cx = (e.left + e.right) / 2,
          cy = (e.top + e.bottom) / 2;
        return [name, { outline: points.map(([x, y]) => [(x - cx) / wide, (y - cy) / wide]), x: (cx - mx) / wide, y: (cy - my) / wide }];
      }),
    );
  }
  const around = (points) => {
    const area = points.reduce((t, a, i) => {
      const b = points[(i + 1) % points.length];
      return t + a[0] * b[1] - b[0] * a[1];
    }, 0);
    return Math.sign(area) || 1;
  };
  // the same outline, stretched and moved: for the layers of a loft
  const scaled = (points, wide, deep = wide, x = 0, y = 0) => points.map((p) => [p[0] * wide + x, p[1] * deep + y]);
  function inset(points, by) {
    const n = points.length,
      side = around(points);
    return points.map((p, i) => {
      const a = points[(i + n - 1) % n],
        b = points[(i + 1) % n],
        x = b[0] - a[0],
        y = b[1] - a[1],
        l = Math.hypot(x, y) || 1;
      return [p[0] - (y / l) * by * side, p[1] + (x / l) * by * side];
    });
  }
  function along(points, gap, inside = 0) {
    const line = inside ? inset(points, inside) : points,
      n = line.length,
      out = [],
      lengths = line.map((a, i) => Math.hypot(line[(i + 1) % n][0] - a[0], line[(i + 1) % n][1] - a[1])),
      total = lengths.reduce((a, b) => a + b, 0),
      count = Math.max(1, Math.round(total / gap));
    let i = 0,
      gone = 0;
    for (let k = 0; k < count; k++) {
      const want = (k / count) * total;
      while (gone + lengths[i] < want) gone += lengths[i++];
      const a = line[i],
        b = line[(i + 1) % n],
        t = (want - gone) / (lengths[i] || 1);
      out.push({ x: mix(a[0], b[0], t), y: mix(a[1], b[1], t), turn: Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD });
    }
    return out;
  }

  // any outline that changes on its way up, and hollow things: a skin over [height, outline] layers, from the bottom of the
  // outside to the rim, then down the inside. The last layer is closed: the top of a solid thing, the floor of a hollow one
  function loft(layers, { sharp = 0.7 } = {}) {
    const n = layers[0][1].length,
      rows = layers.length,
      wrong = layers.findIndex((l) => l[1].length !== n);
    if (wrong > 0) throw new Error(`loft: every outline needs the same number of points. Layer 0 has ${n}, layer ${wrong} has ${layers[wrong][1].length}`);
    const turnIt = around(layers[0][1]) < 0,
      P = layers.map(([z, o]) => (turnIt ? o.slice().reverse() : o).map(([x, y]) => [x, y, z])),
      highest = layers.reduce((k, l, i) => (l[0] > layers[k][0] + 1e-6 ? i : k), 0),
      hollow = layers[rows - 1][0] < layers[highest][0] - 1e-6,
      v = [],
      ix = [];
    const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
      dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
      long = (a) => {
        const l = Math.hypot(...a) || 1;
        return a.map((x) => x / l);
      };
    const N = [];
    for (let k = 0; k < rows - 1; k++)
      N.push(
        P[k].map((a, i) => {
          const b = P[k][(i + 1) % n],
            c = P[k + 1][(i + 1) % n],
            d = P[k + 1][i],
            s = less(c, a),
            t = less(d, b);
          return long([s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]);
        }),
      );
    for (let k = 0; k < rows - 1; k++)
      for (let i = 0; i < n; i++) {
        const own = N[k][i],
          soft = (row, col) => {
            const sum = [0, 0, 0];
            for (const kk of [row - 1, row])
              for (const ii of [(col + n - 1) % n, col % n]) {
                const m = N[kk] && N[kk][ii];
                if (m && dot(m, own) > sharp) m.forEach((x, q) => (sum[q] += x));
              }
            return long(sum);
          },
          at = v.length / 9;
        for (const [r, c] of [[k, i], [k, i + 1], [k + 1, i + 1], [k + 1, i]])
          v.push(...P[r][c % n], ...soft(r, c), hollow && k >= highest ? 1 : 0.02, -1, -1);
        ix.push(at, at + 1, at + 2, at, at + 2, at + 3);
      }
    const e = edges(layers[rows - 1][1]),
      area = { x: e.left, y: e.top, w: e.right - e.left, h: e.bottom - e.top };
    for (const [row, up] of [[0, -1], [rows - 1, 1]]) {
      const at = v.length / 9;
      P[row].forEach(([x, y, z]) => v.push(x, y, z, 0, 0, up, up > 0 && hollow ? 1 : 0.02, up > 0 ? (x - area.x) / area.w : -1, up > 0 ? (y - area.y) / area.h : -1));
      triangles(P[row]).forEach((k) => ix.push(at + k));
    }
    return finished(v, ix, { area, top: layers[rows - 1][0] });
  }
  // handles, spouts, hoses, cables, straps: a round bar along [x, y, z] points. r may be a function of the way along, 0 to 1
  function tube(points, r = 0.05, { sides = 14, flat = 1 } = {}) {
    const n = points.length,
      v = [],
      ix = [],
      long = (a) => {
        const l = Math.hypot(...a) || 1;
        return a.map((x) => x / l);
      },
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let A = null;
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(n - 1, i + 1)],
        T = long([0, 1, 2].map((q) => b[q] - a[q]));
      if (!A) A = Math.abs(T[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      const B = long(cross(T, A));
      A = cross(B, T); // carried along, so the bar never twists
      const thick = typeof r === 'function' ? r(i / (n - 1)) : r;
      for (let s = 0; s < sides; s++) {
        const c = Math.cos((s / sides) * TAU),
          d = Math.sin((s / sides) * TAU);
        v.push(...p.map((x, q) => x + (A[q] * c * flat + B[q] * d) * thick), ...long(A.map((x, q) => x * c + B[q] * d * flat)), 0.02, -1, -1);
        if (i < n - 1) {
          const j = i * sides + s,
            k = i * sides + ((s + 1) % sides);
          ix.push(j, k, j + sides, k, k + sides, j + sides);
        }
      }
    });
    for (const [i, way] of [[0, -1], [n - 1, 1]]) {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(n - 1, i + 1)],
        T = long([0, 1, 2].map((q) => (b[q] - a[q]) * way)),
        at = v.length / 9;
      for (let s = 0; s < sides; s++) v.push(...v.slice((i * sides + s) * 9, (i * sides + s) * 9 + 3), ...T, 0.02, -1, -1);
      for (let s = 1; s < sides - 1; s++) ix.push(at, at + s, at + s + 1);
    }
    return finished(v, ix);
  }
  function finished(v, ix, more) {
    if (v.length / 9 > 65535) throw new Error('This shape has too many points. Use fewer in the outline, or fewer layers');
    return { v: new Float32Array(v), i: new Uint16Array(ix), ...more };
  }

  /* ---------- helpers for pose ---------- */

  // where a point of a shape ends up, for the pose in out. The same turning as on the graphics card
  function place(out, x, y, z) {
    const [st, ct, sp, cp, sr, cr] = [out.turn, out.tip, out.roll].flatMap((d) => [Math.sin((d || 0) * RAD), Math.cos((d || 0) * RAD)]);
    x *= (out.wide ?? 1) * out.size;
    y *= (out.deep ?? 1) * out.size;
    z *= (out.tall ?? 1) * out.size;
    const x1 = x * cr + z * sr,
      z1 = -x * sr + z * cr,
      y2 = y * cp - z1 * sp,
      z2 = y * sp + z1 * cp;
    return [out.x + x1 * ct - y2 * st, out.y + x1 * st + y2 * ct, (out.z || 0) + z2];
  }
  // one part of a bigger thing. whole: where the thing is. part: where the part sits in it, in the thing's own units, and
  // anything else for out (color, material). The two turns become one, so spot, prints and shadows go on working
  function group(out, whole, part) {
    const at = { x: 0, y: 0, z: 0, size: 1, turn: 0, tip: 0, roll: 0 },
      big = { ...at, ...whole, wide: 1, deep: 1, tall: 1 },
      own = { ...at, ...part },
      sides = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((q) => {
        const a = place({ ...at, turn: own.turn, tip: own.tip, roll: own.roll }, ...q);
        return place({ ...at, turn: big.turn, tip: big.tip, roll: big.roll }, ...a);
      }); // where the part's own x, y and z point in the end
    const [x, y, z] = place(big, own.x, own.y, own.z),
      up = clamp(sides[1][2], -1, 1),
      straight = Math.abs(up) > 0.99999;
    return Object.assign(out, part, {
      x,
      y,
      z,
      size: own.size * big.size,
      tip: Math.asin(up) / RAD,
      roll: straight ? 0 : Math.atan2(-sides[0][2], sides[2][2]) / RAD,
      turn: (straight ? Math.atan2(sides[0][1], sides[0][0]) : Math.atan2(-sides[1][0], sides[1][1])) / RAD,
    });
  }
  // the camera that puts scene point x, y, z at screen point `at` (px from the middle), with perspective
  function aim(size, { x = 0, y = 0, z = 0, at = [0, 0], zoom = 1, tilt = 0, spin = 0, lens = 2.4 }) {
    const t = clamp(tilt, 0, 82) * RAD,
      a = spin * RAD,
      away = lens * Math.max(size.w, size.h);
    let k = zoom;
    for (let i = 0; i < 4; i++) {
      // the same sum as toScreen, solved for the camera; the perspective k depends on the answer, so it is repeated
      const rx = at[0] / k,
        ry = (at[1] / k + z * Math.sin(t)) / Math.cos(t),
        dx = rx * Math.cos(a) + ry * Math.sin(a),
        dy = -rx * Math.sin(a) + ry * Math.cos(a);
      k = (zoom * away) / (away - (ry * Math.sin(t) + z * Math.cos(t)) * zoom);
      if (i === 3) return { x: x - dx, y: y - dy, zoom, tilt, spin };
    }
  }
  const spot = (shape, out, u, v) => place(out, shape.area.x + u * shape.area.w, shape.area.y + v * shape.area.h, shape.top);
  function pen(written, { lines = 1, area = [0, 0, 1, 1] } = {}) {
    const t = clamp(written) * lines,
      line = Math.min(lines - 1, Math.floor(t));
    return { u: mix(area[0], area[2], clamp(t - line)), v: mix(area[1], area[3], (line + 0.62) / lines) };
  }

  // ramp([[0, '#9a7'], [0.6, '#c84'], [1, '#421']]) returns a function: number in, color out
  const ramp = (stops) => {
    const s = stops.map(([t, c]) => [t, rgb(c)]);
    return (x) => {
      let i = 1;
      while (i < s.length - 1 && x > s[i][0]) i++;
      const a = s[i - 1],
        b = s[i],
        k = clamp((x - a[0]) / (b[0] - a[0]));
      return [0, 1, 2].map((j) => mix(a[1][j], b[1][j], k));
    };
  };
  // moves [x, y] points apart until none sit closer than gap. keep(point) may push a point back inside your area
  function spread(points, gap, rounds = 40, keep) {
    for (let r = 0; r < rounds; r++) {
      for (let i = 0; i < points.length; i++)
        for (let j = i + 1; j < points.length; j++) {
          const a = points[i],
            b = points[j],
            x = b[0] - a[0],
            y = b[1] - a[1],
            q = x * x + y * y;
          if (q >= gap * gap || !q) continue;
          const l = Math.sqrt(q),
            m = ((gap - l) / l) * 0.25;
          a[0] -= x * m;
          a[1] -= y * m;
          b[0] += x * m;
          b[1] += y * m;
        }
      if (keep) points.forEach(keep);
    }
    return points;
  }

  /* ---------- drawing ---------- */

  // what a material brings along. Anything you write yourself goes first
  const MATERIALS = {
    plain: { kind: 0, shine: 0.2, grain: 0.2 },
    leather: { kind: 1, shine: 0.42, grain: 0.75 },
    suede: { kind: 2, shine: 0.05, grain: 0.9 },
    wood: { kind: 3, shine: 0.3, grain: 0.9 },
    paper: { kind: 4, shine: 0.05, grain: 0.7 },
    card: { kind: 5, shine: 0.08, grain: 0.8 },
    cloth: { kind: 6, shine: 0.04, grain: 0.85 },
    rubber: { kind: 7, shine: 0.22, grain: 0.7 },
    clay: { kind: 8, shine: 0.12, grain: 0.8 },
    stone: { kind: 9, shine: 0.16, grain: 0.9 },
    metal: { kind: 10, shine: 0.72, grain: 0.6, metal: true },
    paint: { kind: 11, shine: 0.62, grain: 0.5 },
    glass: { kind: 12, shine: 0.95, grain: 0 },
  };
  const materialOf = (name) => {
    const m = MATERIALS[name || 'plain'];
    if (!m) throw new Error(`There is no material called "${name}". There are: ${Object.keys(MATERIALS).join(', ')}`);
    return m;
  };

  const HEAD = '#version 300 es\nprecision highp float; precision highp int;\n';
  const VERT =
    HEAD +
    `
  layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in float side;
  layout(location=3) in vec4 iPos; layout(location=4) in vec4 iRot; layout(location=5) in vec4 iCol; layout(location=6) in vec4 iEdge; layout(location=7) in vec4 iWide;
  layout(location=8) in vec4 iMore; layout(location=9) in vec2 uv;
  uniform vec4 look; uniform vec4 lens; uniform vec4 map; uniform float flat_;      // look: x, y, tilt, spin; lens: width, height, zoom, distance; map: shear x, shear y, reach, height
  out vec3 vW, vN, vL, vF; out vec4 vCol, vEdge; out vec2 vUv; out float vSide, vSeed, vStreak, vSize; flat out vec4 vMore;
  void main(){
    float a=iRot.x,b=iRot.y,c=iRot.z;
    mat3 Rx=mat3(1.,0.,0., 0.,cos(b),sin(b), 0.,-sin(b),cos(b)), Ry=mat3(cos(c),0.,-sin(c), 0.,1.,0., sin(c),0.,cos(c)), Rz=mat3(cos(a),sin(a),0., -sin(a),cos(a),0., 0.,0.,1.), R=Rz*Rx*Ry;
    vL=pos*iWide.xyz; vN=R*(nor/iWide.xyz); vW=iPos.xyz+R*(vL*iPos.w); vCol=iCol; vEdge=iEdge; vSide=side; vSeed=iRot.w; vStreak=iWide.w; vF=nor; vUv=uv; vMore=iMore; vSize=iPos.w;
    vec3 d=vW-vec3(look.xy,0.);
    if(flat_>.5){ gl_Position=vec4((d.xy+map.xy*vW.z)/map.z, 1.-2.*(vW.z+map.w*.1)/(map.w*1.1), 1.); return; }
    d.xy=mat2(cos(look.w),sin(look.w),-sin(look.w),cos(look.w))*d.xy;
    vec3 s=vec3(d.x, d.y*cos(look.z)-d.z*sin(look.z), d.y*sin(look.z)+d.z*cos(look.z))*lens.z;
    float w=(lens.w-s.z)/lens.w; gl_Position=vec4(s.x/lens.x*2., -s.y/lens.y*2., (w*20.05-2.)/19.95, w);
  }`;
  const LIGHT = `
  uniform highp sampler2D sun, over; uniform vec4 look, map; uniform vec3 ground, L, V; uniform float unit, fine; uniform int taps; uniform vec3 level;       // lamp, sky, pool
  float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float zAt(highp sampler2D s, vec2 q){ q=(q-look.xy)/map.z*.5+.5; if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return -1e6; return (1.-texture(s,q).r)*map.w*1.1-map.w*.1; }
  // broad, soft variation without the squares that simple noise shows
  float soft2(vec3 p) {
    return noise(p) * .5 + noise(vec3(p.x * .8 - p.y * .6, p.x * .6 + p.y * .8, p.z) * 1.9 + 11.) * .32 + noise(vec3(p.x * .3 + p.y * .95, p.y * .3 - p.x * .95, p.z) * 3.7 + 23.) * .18;
  }
  // What things are made of. p: the place on the object, about a hundred steps across a typical object.
  // Gives x: height, for the light to catch; y: lighter or darker; z: how much of the shine is left
  vec3 matter(int kind, vec3 p, float seed) {
    vec3 s = vec3(seed * 53., seed * 29., seed * 71.);
    float blur = clamp(1.5 - max(length(fwidth(p.xy)), length(fwidth(p.yz))) * .45, 0., 1.);     // no finer than the screen can show
    vec2 q = p.xy + vec2(0., p.z);
    float broad = soft2(p * .022 + s);
    if (kind == 1 || kind == 2) {                                  // leather, suede
      float pore = noise(p * .42 + s), fine = noise(p * .85 + s), pebble = mix(pore, fine, .45);
      float fold = 1. - abs(soft2(p * .05 + s + 7.) * 2. - 1.), crease = smoothstep(.945, .998, fold);
      if (kind == 2) return vec3(fine * .7 * blur, (broad - .5) * .5 + (fine - .5) * .5 * blur + (noise(p * .2 + s) - .5) * .16, .15);
      return vec3((pebble * 1.0 - crease * .28) * blur, (broad - .5) * .46 + ((pebble - .5) * .22 - crease * .07) * blur, 1. - crease * .5);
    }
    if (kind == 3) {                                               // wood
      float warp = soft2(vec3(p.x * .006, q.y * .018, seed * 9.)) * 14., y = q.y * .16 + warp;
      float ring = fract(y), late = smoothstep(.0, .75, ring) * (1. - smoothstep(.88, 1., ring));           // slow light growth, then a dark line
      float fibre = noise(vec3(p.x * .03, q.y * .8, seed * 31.)), pore = smoothstep(.66, .9, noise(vec3(p.x * .06, q.y * 1.1, seed * 17.)));
      return vec3((fibre * .6 - pore * .8) * blur, .06 - late * .20 + (broad - .5) * .20 + ((fibre - .5) * .26 - pore * .16) * blur, 1. - pore * .5);
    }
    if (kind == 4) return vec3(noise(p * .7 + s) * .35 * blur, (broad - .5) * .07 + (noise(vec3(p.x * .25, q.y * .8, seed)) - .5) * .06 * blur, 1.);                     // paper
    if (kind == 5) return vec3(sin(p.x * .7) * .35 * blur, (broad - .5) * .10 + (sin(p.x * .7) * .04 + (noise(vec3(p.x * .5, q.y * .05, seed * 9.)) - .5) * .12) * blur, 1.);   // card
    if (kind == 6) {                                               // cloth: threads over and under
      vec2 t = q * .75; float over = step(0., sin(t.x) * sin(t.y)), thread = mix(abs(sin(t.x)), abs(sin(t.y)), over);
      return vec3(thread * 1.1 * blur, (broad - .5) * .16 + ((thread - .6) * .30 + (noise(vec3(p.x * .04, q.y * .6, seed)) - .5) * .14) * blur, 1.);
    }
    if (kind == 7) return vec3(noise(p * .8 + s) * .8 * blur, (broad - .5) * .22 + (noise(p * .8 + s) - .5) * .30 * blur, 1.);                                      // rubber
    if (kind == 8 || kind == 9) {                                  // clay, stone
      float mid = soft2(p * .13 + s), fine = noise(p * .7 + s), k = kind == 9 ? 1.5 : 1.;
      return vec3((mid * 1.2 + fine * .6) * blur * k, ((broad - .5) * .30 + (mid - .5) * .30 + (fine - .5) * .16 * blur) * k, 1.);
    }
    if (kind == 10) {                                              // metal, brushed along its length
      float line = noise(vec3(p.x * .02, q.y * 1.1, seed * 13.)) * .6 + noise(vec3(p.x * .05, q.y * .45, seed * 7.)) * .4;
      return vec3(line * .8 * blur, (broad - .5) * .50 + (line - .5) * .34 * blur, 1.);
    }
    if (kind == 11) return vec3(soft2(p * .09 + s) * .5, (broad - .5) * .10, 1.);                                                                                 // paint
    if (kind == 12) return vec3(0., 0., 1.);                                                                                                                      // glass
    return vec3(noise(p * .5 + s) * .5 * blur, (broad - .5) * .22 + (noise(p * .5 + s) - .5) * .30 * blur, 1.);
  }
  // turns a height into a slope the light can catch, without knowing the shape
  vec3 bump(vec3 n, vec3 w, float h, float strength) {
    vec3 dx = dFdx(w), dy = dFdy(w), r1 = cross(dy, n), r2 = cross(n, dx);
    float d = dot(dx, r1);
    vec3 slope = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(d) * n - strength * slope);
  }
  float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
  float shade(vec3 w){ vec2 q=w.xy+map.xy*w.z; float s=0.,r=ign(gl_FragCoord.xy)*6.283; for(int i=0;i<taps;i++){float f=(float(i)+.5)/float(taps),a=float(i)*2.4+r; s+=smoothstep(unit*.03,unit*.14,zAt(sun,q+vec2(cos(a),sin(a))*sqrt(f)*unit*.16)-w.z);} return s/float(taps); }
  float cover(vec3 w){ float s=0.,r=ign(gl_FragCoord.xy+31.)*6.283; for(int i=0;i<taps;i++){float f=(float(i)+.5)/float(taps),a=float(i)*2.4+r; s+=clamp((zAt(over,w.xy+vec2(cos(a),sin(a))*sqrt(f)*unit*.6)-w.z)/(unit*.55),0.,1.);} return s/float(taps); }`;
  const FRAG =
    HEAD +
    LIGHT +
    `
  in vec3 vW, vN, vL, vF; in vec4 vCol, vEdge; in vec2 vUv; in float vSide, vSeed, vStreak, vSize; flat in vec4 vMore;
  uniform highp sampler2D prints; uniform vec3 cells;                 // cells: how many side by side, 0, 0
  uniform float lines[32]; uniform vec4 area[32];                   // where the writing is on a print: left, top, right, bottom
  out vec4 o;
  void main() {
    if (vMore.w < -.5 && vMore.w > -2.5) { o = vec4(vMore.w > -1.5 ? vec3(1., 0., 1.) : vec3(.05), 1.); return; }     // ?show=, for the checks
    vec3 smoothN = normalize(vN), p = vL * vSize / unit * 100. * fine;
    float metal = step(1.5, vCol.a), shine = vCol.a - 2. * metal, grain = vEdge.a;
    int kind = int(vMore.x + .5);
    p = mix(p, p * vec3(.08, 1.6, 1.), vStreak);
    vec3 m = matter(kind, p, vSeed);
    vec3 n = bump(smoothN, vW, m.x * unit / fine * .012, grain);
    shine *= mix(1., m.z, grain);
    vec3 at = vW + smoothN * max(unit * .05, map.z * .0035);
    float s = shade(at), c = 1. - .85 * cover(at);
    vec3 alb = mix(vCol.rgb, vEdge.rgb, smoothstep(.35, .65, vSide)) * (1. + m.y * grain * 1.5) * (.95 + .1 * fract(vSeed * 91.));

    float rub = max(vMore.w, 0.) * smoothstep(.48, .72, soft2(p * .03 + vSeed * 19.));         // worn: high spots rubbed light and smooth
    alb = mix(alb, alb * 1.35 + .02, rub * .7); shine = mix(shine, max(shine, .5), rub * .6);
    alb *= 1. + .22 * smoothstep(.02, .3, vSide) * (1. - smoothstep(.45, .75, vSide)) * step(0., vN.z);   // a rounded edge catches the light

    if (vMore.y > -.5 && vUv.x > -.5 && abs(vF.z) > .7 || vMore.y > -.5 && vSide < .01 && abs(vF.z) < .7) {              // printed or written on
      int cell = int(vMore.y + .5);
      vec2 u = vUv; if (vF.z < -.7) u.x = 1. - u.x;
      vec4 a = area[cell];
      float line = clamp(floor((u.y - a.y) / (a.w - a.y) * lines[cell]), 0., lines[cell] - 1.);
      float done = vMore.z * lines[cell] - line, across = (u.x - a.x) / (a.z - a.x);
      vec4 t = texture(prints, (vec2(mod(float(cell), cells.x), floor(float(cell) / cells.x)) + u * .98 + .01) / cells.x);
      t *= vMore.z > .999 ? 1. : smoothstep(-.004, .004, done - across);
      if (vMore.w < -2.5 && t.a > .5) { o = vec4(1., 0., 1., 1.); return; }
      alb = mix(alb, pow(t.rgb / max(t.a, .001), vec3(2.2)), t.a);
    }

    float nl = max(dot(n, L), 0.), up = n.z * .5 + .5, nv = max(dot(n, V), 0.), fr = pow(1. - nv, 4.);
    vec3 H = normalize(L + V), R = reflect(-V, n);
    R.xy += (vW.xy - look.xy) / map.z * mix(.12, .7, metal);                      // things further out see another part of the room
    vec3 amb = mix(ground * .55, vec3(.74, .77, .83), up * up) * .6 * c * level.y, key = vec3(1.02, .97, .88) * nl * (1. - s) * level.x;
    float soft = smoothstep(.05, .3, R.z) * smoothstep(-.95, -.6, R.x) * smoothstep(.12, -.2, R.x) * smoothstep(.12, -.2, R.y);     // a window reflected in shiny things
    float spec = pow(max(dot(n, H), 0.), mix(12., 90., shine)) * mix(.04, .9, shine * shine) * (1. - s * .85) * level.x;
    vec3 plain = alb * (amb + key) + spec * vec3(1., .97, .92) + soft * shine * shine * .3 * c + fr * ground * .22 * c * (.3 + shine);
    vec3 room = mix(ground * .35, vec3(.72, .75, .8), smoothstep(-.3, .9, R.z) * (.72 - .45 * R.x)) + soft * .95;
    vec3 met = alb * (room * c * (.82 + m.y * 1.2) + key * .16) + spec * alb * .6;
    vec3 k = mix(plain, met, metal);
    k = k / (1. + max(max(max(k.r, k.g), k.b) - .6, 0.) * .3);
    o = vec4(pow(k, vec3(1. / 2.2)), 1.);
  }`;
  const FLOOR =
    HEAD +
    LIGHT +
    `
  in vec3 vW; out vec4 o;
  uniform vec4 top, second; uniform vec4 table; uniform vec4 dots;       // table: material (-1 none), width of a plank, grain, how much fades out
  void main() {
    vec3 w = vec3(vW.xy, 0.), base = ground;
    vec2 screen = gl_FragCoord.xy / dots.xy * 2. - 1.;
    screen = (screen - dots.zw) / (1. + sign(dots.zw - screen) * dots.zw);              // measured from the middle of the table
    vec2 far = pow(abs(screen), vec2(2.6)); float edge = 1. - smoothstep(.42, 1., pow(far.x + far.y, .385));        // 1 in the middle, 0 at the rim of the picture
    float here = mix(1., edge, table.w), shine = 0.;
    vec3 n = vec3(0., 0., 1.);
    if (table.x > -.5) {
      vec3 p = vec3(w.xy / unit * 100. * fine, 0.); float seed = .3, gap = 0.;
      if (table.y > 1.) {                                               // planks: each its own piece of wood, with a dark line between
        float row = floor(w.y / table.y), y = fract(w.y / table.y);
        seed = fract(sin(row * 12.9898) * 43758.5); p.x += seed * 900.;
        float f = fwidth(w.y / table.y); gap = 1. - smoothstep(.006 + f, .012 + 2. * f, min(y, 1. - y));
      }
      vec3 m = matter(int(table.x + .5), p, seed);
      vec3 wood = mix(top.rgb, second.rgb, seed * .6) * (1. + m.y * table.z * 1.5) * (1. - gap * .7);
      n = bump(n, w, m.x * unit / fine * .01, table.z); shine = top.a * m.z;
      base = mix(ground, wood, here);
    }
    float lift = (1. + level.z * edge) * mix(1., dot(n, L) / L.z, .8 * here);
    vec3 dark = mix(vec3(.4, .4, .48), vec3(.62, .6, .62), clamp(1.4 - level.x, 0., 1.) * .5);
    vec3 c = base * lift * mix(vec3(1.), dark, shade(w)) * (1. - .45 * cover(w));
    c += pow(max(dot(n, normalize(L + V)), 0.), 24.) * shine * shine * .5 * (1. - shade(w)) * here;
    o = vec4(pow(c, vec3(1. / 2.2)), 1.);
  }`;
  const NONE = HEAD + 'void main(){}';

  async function ObjectScene(canvas, opt) {
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('no WebGL2 on this device');
    const rest = () => new Promise((r) => setTimeout(r, 0));
    await rest(); // start-up in small pieces, so the page never freezes
    let lost = false;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      lost = true;
    });
    const make = (f) => {
      const p = gl.createProgram();
      [
        [gl.VERTEX_SHADER, VERT],
        [gl.FRAGMENT_SHADER, f],
      ].forEach(([k, t]) => {
        const s = gl.createShader(k);
        gl.shaderSource(s, t);
        gl.compileShader(s);
        gl.attachShader(p, s);
      });
      gl.linkProgram(p);
      return { p, u: {} };
    };
    const solid = make(FRAG);
    await rest();
    const depth = make(NONE),
      floor = make(FLOOR),
      all = [solid, depth, floor],
      ext = gl.getExtension('KHR_parallel_shader_compile');
    while (ext && !lost && !all.every((o) => gl.getProgramParameter(o.p, ext.COMPLETION_STATUS_KHR)))
      await new Promise((r) => setTimeout(r, 12)); // the page stays quick while this prepares
    all.forEach((o) => {
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS))
        throw new Error('shader: ' + gl.getProgramInfoLog(o.p));
      for (let i = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i--;) {
        const a = gl.getActiveUniform(o.p, i);
        o.u[a.name] = gl.getUniformLocation(o.p, a.name);
      }
    });

    // ?show=outline   the things as flat black shapes on the bare ground (only those with subject: true, if there are any)
    // ?show=payoff    the things with payoff: true in plain magenta, so finished.mjs can measure them; payoff-only leaves out the rest
    const show = new URLSearchParams(location.search).get('show'),
      seeds = new WeakMap(); // kept apart, so that nothing you write on your objects is touched
    let fine = 1,
      warned = false;
    const F = 24,
      shapes = {
        ...opt.shapes,
        __floor: {
          v: new Float32Array([
            -1, -1, 0, 0, 0, 1, 0, 0, 0, 1, -1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, -1, 1, 0, 0, 0, 1, 0, 0, 1,
          ]),
          i: new Uint16Array([0, 1, 2, 0, 2, 3]),
        },
      },
      kits = {};
    for (const [name, made] of Object.entries(shapes)) {
      const s = typeof made === 'function' ? made() : made;
      const k = (kits[name] = {
        vao: gl.createVertexArray(),
        data: gl.createBuffer(),
        n: s.i.length,
        list: [],
        buf: null,
      });
      gl.bindVertexArray(k.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, s.v, gl.STATIC_DRAW);
      [
        [0, 3, 0],
        [1, 3, 12],
        [2, 1, 24],
        [9, 2, 28],
      ].forEach(([l, n, o]) => {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o);
      });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.i, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, k.data);
      for (let l = 0; l < 6; l++) {
        gl.enableVertexAttribArray(3 + l);
        gl.vertexAttribPointer(3 + l, 4, gl.FLOAT, false, F * 4, l * 16);
        gl.vertexAttribDivisor(3 + l, 1);
      }
      await rest();
    }
    const target = () => ({ t: gl.createTexture(), f: gl.createFramebuffer() }),
      sun = target(),
      over = target(),
      ground = rgb(opt.ground),
      light = { from: [-0.44, -0.55, 0.71], strength: 1, sky: 1, pool: 0.12, ...opt.light },
      far = Math.hypot(...light.from),
      lamp = light.from.map((x) => x / far),
      SHEAR = [0, 1].map((i) => (-lamp[i] / Math.max(0.3, lamp[2])) * 0.75);
    const table = opt.surface ? { material: 'wood', color: '#a9764a', planks: 0, fade: true, ...opt.surface } : null,
      made = table && materialOf(table.material);

    // prints: all of them on one sheet, a square each
    const names = Object.keys(opt.prints || {}),
      cells = Math.max(1, Math.ceil(Math.sqrt(names.length)));
    if (names.length > 32) throw new Error('No more than 32 prints');
    await Promise.all((opt.fonts || []).map((f) => document.fonts.load(f)));
    const sheet = document.createElement('canvas'),
      square = Math.floor(2048 / cells);
    sheet.width = sheet.height = square * cells;
    const ctx = sheet.getContext('2d');
    names.forEach((name, i) => {
      const print = opt.prints[name],
        high = (1000 * print.h) / print.w; // you always draw on something 1000 wide
      ctx.save();
      ctx.translate((i % cells) * square, Math.floor(i / cells) * square);
      ctx.beginPath();
      ctx.rect(0, 0, square, square);
      ctx.clip();
      ctx.scale(square / 1000, square / high);
      print.draw(ctx, 1000, high);
      ctx.restore();
    });
    const printed = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, printed);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    const lineCount = new Float32Array(32).fill(1);
    const areas = new Float32Array(128);
    names.forEach((name, i) => {
      lineCount[i] = opt.prints[name].lines || 1;
      areas.set(opt.prints[name].area || [0, 0, 1, 1], i * 4);
    });
    await rest();
    const size = {
      w: 0,
      h: 0,
      small: false,
      box: (e) => {
        const a = canvas.getBoundingClientRect(),
          r = e.getBoundingClientRect();
        return {
          x: r.left - a.left + r.width / 2 - size.w / 2,
          y: r.top - a.top + r.height / 2 - size.h / 2,
          w: r.width,
          h: r.height,
        };
      },
    };
    let objects = [],
      M = 0,
      unit = 80,
      quality = 1;

    function resize() {
      size.w = canvas.clientWidth || 1;
      size.h = canvas.clientHeight || 1;
      size.small = size.w < 700;
      const dpr = Math.min(devicePixelRatio || 1, size.small ? 2 : 1.75);
      canvas.width = Math.round(size.w * dpr * quality);
      canvas.height = Math.round(size.h * dpr * quality);
      unit = typeof opt.unit === 'function' ? opt.unit(size) : opt.unit || 80;
      const m = size.small ? 1024 : 1600;
      if (m !== M) {
        M = m;
        for (const o of [sun, over]) {
          gl.bindTexture(gl.TEXTURE_2D, o.t);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.DEPTH_COMPONENT24,
            M,
            M,
            0,
            gl.DEPTH_COMPONENT,
            gl.UNSIGNED_INT,
            null,
          );
          for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
            gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST);
          for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
            gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE);
          gl.bindFramebuffer(gl.FRAMEBUFFER, o.f);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.t, 0);
          gl.drawBuffers([gl.NONE]);
          gl.readBuffer(gl.NONE);
        }
      }
      const random = seeded(opt.seed || 7);
      objects = opt.objects(size, random);
      objects.forEach((o, i) => {
        if (!opt.shapes[o.shape]) throw new Error(`object ${i} asks for a shape called "${o.shape}"`);
        seeds.set(o, typeof o.seed === 'number' ? o.seed : random());
      });
      if (show) canvas.dataset.show = objects.filter((o) => (show === 'outline' ? o.subject : o.payoff)).length;
      // seen from closer, a material needs a finer grain, or the threads of a cloth become as thick as ropes
      fine = opt.fine ?? Math.pow(clamp(Math.max(...[0, 0.25, 0.5, 0.75, 1].map((p) => view(p).zoom)), 1, 5), 0.8);
      for (const [name, k] of Object.entries(kits)) {
        k.list = name === '__floor' ? [0] : objects.filter((o) => o.shape === name);
        k.buf = new Float32Array(Math.max(1, k.list.length) * F);
        gl.bindBuffer(gl.ARRAY_BUFFER, k.data);
        gl.bufferData(gl.ARRAY_BUFFER, k.buf.byteLength, gl.DYNAMIC_DRAW);
      }
    }
    const out = {};
    const view = (p) => ({ x: 0, y: 0, zoom: 1, tilt: 0, spin: 0, ...(opt.camera ? opt.camera(p, size) : {}) });
    // the same sum as on the graphics card, for laying words over an object
    function toScreen(p, x, y, z = 0) {
      const cam = view(p),
        t = clamp(cam.tilt, 0, 82) * RAD,
        a = cam.spin * RAD,
        away = (opt.lens || 2.4) * Math.max(size.w, size.h);
      const dx = x - cam.x,
        dy = y - cam.y,
        rx = dx * Math.cos(a) - dy * Math.sin(a),
        ry = dx * Math.sin(a) + dy * Math.cos(a),
        near = (ry * Math.sin(t) + z * Math.cos(t)) * cam.zoom,
        k = (cam.zoom * away) / (away - near);
      return [size.w / 2 + rx * k, size.h / 2 + (ry * Math.cos(t) - z * Math.sin(t)) * k];
    }
    function mark(o) {
      const some = show === 'outline' ? !objects.some((x) => x.subject) || o.subject : o.payoff;
      out.wear = !some ? clamp(out.wear) : show === 'outline' ? -2 : o.payoff === 'print' ? -3 : -1;
      if (!some && show !== 'payoff') out.size = 0;
    }
    function draw(p, seconds = 0) {
      if (lost) throw new Error('the graphics card dropped the scene');
      const cam = view(p),
        tilt = clamp(cam.tilt, 0, 82) * RAD,
        spin = cam.spin * RAD,
        reach = (Math.hypot(size.w, size.h) / cam.zoom) * (0.6 + 0.75 * Math.sin(tilt)),
        high = opt.height || unit * 8;
      for (const [name, k] of Object.entries(kits)) {
        k.list.forEach((o, i) => {
          if (name === '__floor') {
            k.buf.set([cam.x, cam.y, 0, reach * 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, -1, 1, 0]);
            return;
          }
          Object.assign(out, {
            x: 0,
            y: 0,
            z: 0,
            size: unit,
            turn: 0,
            tip: 0,
            roll: 0,
            color: '#888888',
            edge: null,
            material: o.material || 'plain',
            shine: null,
            metal: null,
            grain: null,
            wear: 0,
            print: null,
            written: 1,
            streak: 0,
            wide: 1,
            deep: 1,
            tall: 1,
          });
          let c, e, m, cell;
          try {
            opt.pose(o, p, out, size, seconds);
            c = rgb(out.color);
            e = rgb(out.edge || out.color);
            m = materialOf(out.material);
            cell = out.print ? names.indexOf(out.print) : -1;
            if (cell < 0 && out.print) throw new Error(`There is no print called "${out.print}"`);
          } catch (why) {
            throw new Error(`object ${objects.indexOf(o)}, a "${name}": ${why.message}`, { cause: why });
          }
          if (!warned && !Number.isFinite(out.x + out.y + out.z + out.size + out.turn + out.tip + out.roll + out.wide + out.deep + out.tall)) {
            warned = true;
            const wrong = ['x', 'y', 'z', 'size', 'turn', 'tip', 'roll', 'wide', 'deep', 'tall'].filter((q) => !Number.isFinite(out[q]));
            console.error(`object ${objects.indexOf(o)}, a "${name}", can't be seen at ${p}: ${wrong.map((q) => `${q} is ${out[q]}`).join(', ')}`);
          }
          if (show) mark(o);
          const big = Math.max(out.size, 0.001);
          k.buf.set(
            [
              out.x,
              out.y,
              out.z,
              big,
              out.turn * RAD,
              out.tip * RAD,
              out.roll * RAD,
              seeds.get(o),
              c[0],
              c[1],
              c[2],
              clamp(out.shine ?? m.shine) + ((out.metal ?? m.metal) ? 2 : 0),
              e[0],
              e[1],
              e[2],
              out.grain ?? m.grain,
              out.wide || 0.001,
              out.deep || 0.001,
              out.tall || 0.001,
              out.streak,
              m.kind,
              cell,
              out.written,
              out.wear,
            ],
            i * F,
          );
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, k.data);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, k.buf);
      }
      const set = (P, sx, sy, isFlat) => {
        gl.useProgram(P.p);
        const u = P.u;
        gl.uniform4f(u.look, cam.x, cam.y, tilt, spin);
        if (u.lens)
          gl.uniform4f(u.lens, size.w, size.h, cam.zoom, (opt.lens || 2.4) * Math.max(size.w, size.h));
        gl.uniform4f(u.map, sx, sy, reach, high);
        gl.uniform1f(u.flat_, isFlat);
        if (u.unit) {
          gl.uniform1i(u.sun, 0);
          gl.uniform1i(u.over, 1);
          gl.uniform1f(u.unit, unit);
          gl.uniform1f(u.fine, fine);
          gl.uniform1i(u.taps, size.small ? 10 : 16);
          gl.uniform3fv(u.ground, ground);
          gl.uniform3f(u.level, light.strength, light.sky, light.pool);
          if (u.prints) gl.uniform1i(u.prints, 2);
          if (u.cells) gl.uniform3f(u.cells, cells, 0, 0);
          if (u['lines[0]']) {
            gl.uniform1fv(u['lines[0]'], lineCount);
            gl.uniform4fv(u['area[0]'], areas);
          }
          if (u.table) {
            const a = rgb(table ? table.color : '#000000'),
              b = rgb((table && table.color2) || (table ? table.color : '#000000'));
            gl.uniform4f(u.table, table ? made.kind : -1, table ? table.planks : 0, table ? (table.grain ?? made.grain) : 0, !table || table.fade ? 1 : 0);
            gl.uniform4f(u.top, a[0], a[1], a[2], table ? (table.shine ?? made.shine) : 0);
            gl.uniform4f(u.second, b[0], b[1], b[2], 0);
            const mid = (table && (typeof table.center === 'function' ? table.center(size) : table.center)) || [0, 0];
            gl.uniform4f(u.dots, canvas.width, canvas.height, clamp(mid[0], -0.9, 0.9), clamp(-mid[1], -0.9, 0.9));
          }
          if (u.L) gl.uniform3fv(u.L, lamp);
          if (u.V)
            gl.uniform3f(
              u.V,
              Math.sin(spin) * Math.sin(tilt),
              Math.cos(spin) * Math.sin(tilt),
              Math.cos(tilt),
            );
        }
      };
      const things = () => {
        for (const [name, k] of Object.entries(kits))
          if (name !== '__floor' && k.list.length) {
            gl.bindVertexArray(k.vao);
            gl.drawElementsInstanced(gl.TRIANGLES, k.n, gl.UNSIGNED_SHORT, 0, k.list.length);
          }
      };
      gl.enable(gl.DEPTH_TEST);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.viewport(0, 0, M, M);
      for (const [t, sx, sy] of [
        [sun, ...SHEAR],
        [over, 0, 0],
      ]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.f);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        set(depth, sx, sy, 1);
        things();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...ground.map((c) => Math.pow(c, 1 / 2.2)), 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sun.t);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, over.t);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, printed);
      set(solid, ...SHEAR, 0);
      things();
      if (!show || show === 'payoff') {
        set(floor, ...SHEAR, 0);
        gl.bindVertexArray(kits.__floor.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, 1);
      }
      gl.bindVertexArray(null);
    }
    // fewer dots when a device can't keep up. Returns false when there is nothing left to give
    const lighter = () => {
      if (quality < 0.6) return false;
      quality *= 0.8;
      const d = Math.min(devicePixelRatio || 1, size.small ? 2 : 1.75) * quality;
      canvas.width = Math.round(size.w * d);
      canvas.height = Math.round(size.h * d);
      return true;
    };
    resize();
    await rest();
    return {
      lighter,
      toScreen,
      size,
      draw,
      resize,
      get objects() {
        return objects;
      },
    };
  }
  window.ObjectScene = Object.assign(ObjectScene, {
    cut,
    turned,
    box,
    regular,
    path,
    smooth,
    parts,
    inset,
    along,
    scaled,
    loft,
    tube,
    group,
    place,
    aim,
    spot,
    pen,
    ramp,
    spread,
    mix,
    step,
    clamp,
  });
})();
