/* Front scene: rooms, shelves, products, shop fronts, streets. Anything you look AT.
   (For things lying on a table, seen from above, use object-scene.js.)
   Plain WebGL2, no library, no pictures to load. front-scene.html is a worked example.

   THE WORLD   x runs right, y runs toward you, z runs up. z = 0 is the floor.
               Centimetres are a good unit: a door is 80 wide and 200 high.

   THINGS      A thing is a shape with a size, a place and a color. x, y, z is the middle of its underside.
                 { x, y, z, w, d, h, color }              a box, unless you name another shape
                 shape    'box', 'cylinder', 'ball', 'cone', or one of your own (see shapes)
                 turn, tip, roll   degrees: turn like a dancer, tip toward you, roll sideways
                 round    how much of the edge is rounded (boxes only)
                 material 'leather' 'suede' 'wood' 'paper' 'card' 'cloth' 'rubber' 'clay' 'stone' 'metal' 'paint' 'glass'.
                          'card' is corrugated, with flutes: a carton. Tickets, labels and packets are 'paper'.
                          Sets texture, shine and grain together. Start here: a color without a material looks like plastic
                 shine, grain   0 to 1, only to differ from the material
                 glow     0 to 1: lamps, screens, lit windows. It does not light other things
                 pattern  'stripes', 'spots', 'tiles', 'boards', 'checks', 'wood'; with color2 and scale (cm)
                 subject, payoff   true marks it for finished.mjs: what the picture is about, what the visitor scrolls for
                 print    the name of a print: a label, a sign, a painting. On the front of a box,
                          or wrapped round the front half of a round thing

   GROUPS      const shelf = FrontScene.group([thing, thing, ...])
               Things in a group move together. Everything that moves separately is its own group.

   THE SCENE   const scene = await FrontScene(canvas, { shapes, prints, fonts, light })
                 shapes   { bottle: FrontScene.turned([...]), roof: FrontScene.slab([...]) }
                 prints   { sign: { w: 200, h: 40, draw(ctx, w, h) { ... } } }   w and h as large as the face, in cm
                 fonts    ['800 60px "Your Font"'], every font the prints use, so they are loaded in time
                 light    { from: [-0.4, 0.8, 0.5], strength: 1, sky: 1 }   y positive = from your side.
                          strength 1.3 with sky 0.6: one lamp in a dim room. More from the side: longer shadows

   EVERY FRAME scene.draw({ ground, camera, light, show(add) { add(shelf, { x: 0, turn: 10 }); } })
                 add(group, place) or add(group, [place, place]): the second place is inside the first,
                 such as a door hinged on a moving van. Leave a group out and it isn't there.
                 camera   { x, z, tall, yaw, pitch, shiftX, shiftY }
                          x, z  the point it looks at.  tall  how many cm fit from top to bottom there
                          yaw   degrees round to the right.  pitch  degrees up
                          shiftX, shiftY  move the picture on the screen, 1 = half a screen: room for words
*/
(function () {
  'use strict';

  /* ---------- small helpers ---------- */

  const DEG = Math.PI / 180;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const unit = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
  };

  // '#c84a2e' to the three numbers the light sums work with. Remembered, because it is asked for every frame
  const known = new Map();
  const rgb = (c) => {
    if (Array.isArray(c)) return c;
    if (!/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`"${c}" is not a color. Write it like #a9764a`);
    if (!known.has(c)) {
      known.set(c, [1, 3, 5].map((i) => Math.pow(parseInt(c.slice(i, i + 2), 16) / 255, 2.2)));
    }
    return known.get(c);
  };

  /* ---------- places: 9 numbers of turning, then 3 of position ---------- */

  function join(a, b, out = new Array(12)) {
    for (let c = 0; c < 4; c++) {
      const x = b[c * 3], y = b[c * 3 + 1], z = b[c * 3 + 2];
      for (let r = 0; r < 3; r++) {
        out[c * 3 + r] = a[r] * x + a[3 + r] * y + a[6 + r] * z + (c === 3 ? a[9 + r] : 0);
      }
    }
    return out;
  }

  // { x, y, z, turn, tip, roll } to those twelve numbers
  function place(o = {}) {
    const [st, ct, sp, cp, sr, cr] = [o.turn, o.tip, o.roll].flatMap((d) => [Math.sin((d || 0) * DEG), Math.cos((d || 0) * DEG)]);
    const turn = [ct, st, 0, -st, ct, 0, 0, 0, 1, o.x || 0, o.y || 0, o.z || 0];
    if (!o.tip && !o.roll) return turn;
    const tip = [1, 0, 0, 0, cp, sp, 0, -sp, cp, 0, 0, 0];
    const roll = [cr, 0, -sr, 0, 1, 0, sr, 0, cr, 0, 0, 0];
    return join(join(turn, tip), roll);
  }

  /* ---------- shapes. Seven numbers a corner: position, direction it faces, and which side of a box ---------- */

  // One box serves every size: the edges are rounded while drawing, so a plank and a crate have the same soft edge
  function boxShape() {
    const v = [], ix = [], id = {};
    const signs = [-1, 1];
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3;
      for (const s of signs) for (const t of signs) for (const u of signs) {
        const p = [0, 0, 0], n = [0, 0, 0];
        p[a] = s; p[b] = t; p[c] = u; n[a] = s;
        id[a + ':' + p] = v.length / 7;
        v.push(...p.map((q) => q / 2), ...n, a + 1);
      }
    }
    const square = (k) => ix.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    for (let a = 0; a < 3; a++) {
      const b = (a + 1) % 3, c = (a + 2) % 3;
      const corner = (s, t, u) => { const p = [0, 0, 0]; p[a] = s; p[b] = t; p[c] = u; return p; };
      for (const s of signs) {                                      // a face
        square([corner(s, -1, -1), corner(s, 1, -1), corner(s, 1, 1), corner(s, -1, 1)].map((p) => id[a + ':' + p]));
      }
      for (const t of signs) for (const u of signs) {               // the strips between two faces
        const p = corner(-1, t, u), q = corner(1, t, u);
        square([id[b + ':' + p], id[b + ':' + q], id[c + ':' + q], id[c + ':' + p]]);
      }
    }
    for (const x of signs) for (const y of signs) for (const z of signs) {   // the corners
      ix.push(...[0, 1, 2].map((a) => id[a + ':' + [x, y, z]]));
    }
    return { v: new Float32Array(v), i: new Uint16Array(ix) };
  }

  // Round things: one side of the outline as [distance from the middle, height] points, from bottom to top.
  // Distances run to 0.5 and heights from -0.5 to 0.5, because the size comes from w, d and h.
  function turned(profile, sides = 32) {
    const v = [], ix = [], facing = [];
    for (let i = 0; i < profile.length - 1; i++) {
      const a = profile[i], b = profile[i + 1];
      facing.push(unit([b[1] - a[1], a[0] - b[0]]));
    }
    const smooth = (i, k) => {                                      // gentle bends are smoothed, sharp ones stay sharp
      const a = facing[i], b = facing[k];
      return !b || a[0] * b[0] + a[1] * b[1] < 0.6 ? a : unit([a[0] + b[0], a[1] + b[1]]);
    };
    for (let i = 0; i < facing.length; i++) {
      const start = v.length / 7;
      for (const [p, n] of [[profile[i], smooth(i, i - 1)], [profile[i + 1], smooth(i, i + 1)]]) {
        for (let s = 0; s <= sides; s++) {
          const c = Math.cos((s / sides) * 2 * Math.PI), d = Math.sin((s / sides) * 2 * Math.PI);
          v.push(p[0] * c, p[0] * d, p[1], n[0] * c, n[0] * d, n[1], 0);
        }
      }
      for (let s = 0; s < sides; s++) {
        const a = start + s, b = a + sides + 1;
        ix.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    return { v: new Float32Array(v), i: new Uint16Array(ix) };
  }

  // Flat things that aren't square, such as a gable or the side of a car: the outline seen from the front
  // as [x, z] points between -0.5 and 0.5. No dents: build a dented shape from two.
  function slab(points) {
    const v = [], ix = [], n = points.length;
    const area = points.reduce((s, a, i) => { const b = points[(i + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const P = area < 0 ? points.slice().reverse() : points;
    P.forEach((a, i) => {
      const b = P[(i + 1) % n], [x, z] = unit([b[1] - a[1], a[0] - b[0]]), k = v.length / 7;
      for (const [q, y] of [[a, -0.5], [b, -0.5], [b, 0.5], [a, 0.5]]) v.push(q[0], y, q[1], x, 0, z, 0);
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    });
    for (const s of [-1, 1]) {
      const k = v.length / 7;
      P.forEach((q) => v.push(q[0], s / 2, q[1], 0, s, 0, 0));
      for (let i = 1; i < n - 1; i++) ix.push(k, k + i, k + i + 1);
    }
    return { v: new Float32Array(v), i: new Uint16Array(ix) };
  }

  const arc = (n) => Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n - 0.5) * Math.PI;
    return [Math.max(0, Math.cos(a) / 2), Math.sin(a) / 2];
  });
  const READY_SHAPES = () => ({
    box: boxShape(),
    cylinder: turned([[0, -0.5], [0.47, -0.5], [0.5, -0.47], [0.5, 0.47], [0.47, 0.5], [0, 0.5]]),
    ball: turned(arc(14)),
    cone: turned([[0, -0.5], [0.5, -0.5], [0.01, 0.5], [0, 0.5]]),
  });

  /* ---------- materials ---------- */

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

  /* ---------- groups ---------- */

  const PATTERNS = { stripes: 1, spots: 2, tiles: 3, boards: 4, checks: 5, wood: 6 };

  // ?show=outline   the things as flat black shapes on the bare ground (only those with subject: true, if there are any)
  // ?show=payoff    the things with payoff: true in plain magenta, so finished.mjs can measure them; payoff-only leaves out the rest
  const show = new URLSearchParams(location.search).get('show');
  let subjects = false;

  function group(things) {
    return things.map((t, i) => {
      try {
        return look(t);
      } catch (why) {
        throw new Error(`thing ${i} of the group, a ${t.shape || 'box'}: ${why.message}`, { cause: why });
      }
    });
  }
  function look(t) {
    {
      const m = t.material ? materialOf(t.material) : { kind: 0, shine: 0.2, grain: 0.1 };
      const s = { w: 10, d: 10, h: 10, color: '#999999', shine: m.shine, grain: m.grain, glow: 0, scale: 20, ...t };
      if (s.pattern && !PATTERNS[s.pattern]) throw new Error(`There is no pattern called "${s.pattern}"`);
      if (t.subject) subjects = true;
      return {
        subject: t.subject,
        payoff: t.payoff,
        shape: s.shape || 'box',
        print: s.print,
        at: join(place(s), place({ z: s.h / 2 })),
        row: [
          s.w, s.d, s.h, s.round ?? Math.min(1.5, Math.min(s.w, s.d, s.h) * 0.25),
          ...rgb(s.color), s.shine + (m.metal ? 2 : 0),
          ...rgb(s.color2 || s.color), (PATTERNS[s.pattern] || 0) + 16 * m.kind,
          s.grain, s.glow, s.scale, -1,
        ],
      };
    }
  }

  /* ---------- the programs that run on the graphics card ---------- */

  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';

  const VERTEX = HEAD + `
  layout(location=0) in vec3 pos;
  layout(location=1) in vec3 nor;
  layout(location=2) in float side;
  layout(location=3) in vec3 mx; layout(location=4) in vec3 my;
  layout(location=5) in vec3 mz; layout(location=6) in vec3 mt;
  layout(location=7) in vec4 dims; layout(location=8) in vec4 color;
  layout(location=9) in vec4 second; layout(location=10) in vec4 more;
  uniform mat4 view;
  out vec3 vW, vN, vL, vF;
  flat out vec4 vDims, vColor, vSecond, vMore;
  flat out float vSeed;
  void main() {
    vec3 p = pos * dims.xyz;
    if (side > .5) {                                   // pull the faces of a box in, to leave room for rounded edges
      vec3 m = vec3(1.); m[int(side) - 1] = 0.;
      p -= sign(pos) * dims.w * m;
    }
    mat3 R = mat3(mx, my, mz);
    vL = p; vF = nor;
    vN = R * (side > .5 ? nor : normalize(nor / max(dims.xyz, vec3(.001))));
    vW = R * p + mt;
    vDims = dims; vColor = color; vSecond = second; vMore = more;
    vSeed = float(gl_InstanceID) * .618;
    gl_Position = view * vec4(vW, 1.);
  }`;

  // two shadow pictures: one from the lamp (sharp), one from the sky (soft, darkens corners)
  const SHADOWS = `
  uniform highp sampler2DShadow sun, sky;
  uniform mat4 sunView, skyView;
  uniform vec3 toLight, eye, ground;
  uniform vec2 level;                                  // strength of the lamp, strength of the sky
  uniform float sunBlur, skyBlur;
  uniform int samples;
  float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  float lit(highp sampler2DShadow map, mat4 m, vec3 w, float blur, float bias, float turn) {
    vec3 q = (m * vec4(w, 1.)).xyz * .5 + .5;
    if (q.x < .01 || q.y < .01 || q.x > .99 || q.y > .99 || q.z > 1.) return 1.;
    q.z -= bias;
    float sum = 0.;
    for (int i = 0; i < samples; i++) {
      float a = float(i) * 2.4 + turn;
      vec2 off = vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / float(samples)) * blur;
      sum += texture(map, vec3(q.xy + off, q.z));
    }
    return sum / float(samples);
  }`;

  const THING = HEAD + SHADOWS + `
  in vec3 vW, vN, vL, vF;
  flat in vec4 vDims, vColor, vSecond, vMore;
  flat in float vSeed;
  uniform sampler2D prints;
  uniform float cells;
  out vec4 result;

  float rand(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float noise(vec2 x) {
    vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(rand(i), rand(i + vec2(1, 0)), f.x), mix(rand(i + vec2(0, 1)), rand(i + vec2(1, 1)), f.x), f.y);
  }
  float h31(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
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
  float line(float x, float w) { float d = abs(fract(x - .5) - .5), f = fwidth(x); return 1. - smoothstep(w - f, w + f, d); }

  void main() {
    if (vMore.y < -.5 && vMore.y > -2.5) { result = vec4(vMore.y > -1.5 ? vec3(1., 0., 1.) : vec3(.05), 1.); return; }     // ?show=, for the checks
    vec3 n = normalize(vN), f = abs(vF);
    vec2 q = f.y > .5 ? vL.xz : f.x > .5 ? vL.yz : vL.xy;        // where we are on this face, in cm
    vec3 paint = vColor.rgb;
    int code = int(vSecond.a + .5), kind = code % 16, stuff = code / 16;
    float metal = step(1.5, vColor.a), shine = vColor.a - 2. * metal;
    float size = vMore.z, second = 0., gap = 0.;

    if (kind == 1) { float s = sin(q.x / size * 6.283), w = fwidth(s); second = smoothstep(-w, w, s); }
    else if (kind == 2) {
      vec2 c = q / size; c.x += .5 * mod(floor(c.y), 2.);
      float d = length(fract(c) - .5), w = fwidth(c.x);
      second = 1. - smoothstep(.2 - w, .2 + w, d);
    }
    else if (kind == 3) second = max(line(q.x / size, .03), line(q.y / size, .03));
    else if (kind == 4) {
      float row = floor(q.y / size), along = (q.x + row * size * 3.4) / (size * 8.);
      gap = max(line(q.y / size, .035), line(along, .006));
      paint *= .9 + .2 * rand(vec2(row, floor(along + .5)));
    }
    else if (kind == 5) {
      vec2 c = sin(q / size * 3.14159), w = fwidth(c), t = smoothstep(-w, w, c);
      second = mix(t.x, 1. - t.x, t.y);
    }
    else if (kind == 6) {
      vec2 g = vDims.x > vDims.z ? q : q.yx;
      paint *= .86 + .28 * noise(g * vec2(.05, .8) + vSeed * 9.);
    }
    paint = mix(paint, vSecond.rgb, second) * (1. - gap * .45);

    if (vMore.w > -.5) {                                          // a printed face
      vec2 u = vec2(-1.);
      if (f.y > .5 && vF.y > 0. && vL.y > 0.) u = vL.xz / vDims.xz + .5;
      if (vDims.w < 0. && vL.y > 0.) u = vec2(atan(vL.x, vL.y) / 3.14159 + .5, vL.z / vDims.z + .5);
      if (u.x >= 0. && u.x <= 1. && u.y >= 0. && u.y <= 1.) {
        vec2 cell = vec2(mod(vMore.w, cells), floor(vMore.w / cells));
        vec4 t = texture(prints, (cell + vec2(u.x, 1. - u.y) * .98 + .01) / cells);
        if (vMore.y < -2.5 && t.a > .5) { result = vec4(1., 0., 1., 1.); return; }
        paint = mix(paint, pow(t.rgb / max(t.a, .001), vec3(2.2)), t.a);
      }
    }
    if (stuff > 0) {                                              // a material: long things carry their grain along their length
      vec3 along = vDims.x >= vDims.z && vDims.x >= vDims.y ? vec3(vL.x, vL.y, vL.z) : vDims.z >= vDims.y ? vec3(vL.z, vL.x, vL.y) : vec3(vL.y, vL.x, vL.z);
      vec3 m = matter(stuff, along * 3.2, vSeed);
      n = bump(n, vW, m.x * .11, vMore.x);
      paint *= 1. + m.y * vMore.x * 1.5;
      shine *= mix(1., m.z, vMore.x);
    }
    else paint *= 1. + (noise(q * .55 + vSeed * 17.) * .6 + noise(q * 1.9) * .4 - .5) * vMore.x;

    float turn = dither(gl_FragCoord.xy) * 6.283, facing = max(dot(n, toLight), 0.);
    float direct = facing > 0. ? lit(sun, sunView, vW + n * 1.6, sunBlur, .0006, turn) : 0.;
    float open = lit(sky, skyView, vW + n * 7., skyBlur, .002, turn + 1.7);
    vec3 V = normalize(eye - vW), H = normalize(toLight + V);
    float up = n.z * .5 + .5;
    vec3 around = mix(mix(ground, vec3(.5), .45) * .62, vec3(.80, .84, .92), up) * (.36 + .44 * open) * level.y;
    vec3 lamp = vec3(.90, .83, .74) * facing * direct * level.x;
    float spot = pow(max(dot(n, H), 0.), mix(10., 110., shine)) * shine * shine * (.25 + .75 * direct) * level.x;
    float rim = pow(1. - max(dot(n, V), 0.), 4.) * shine * .35 * level.y;
    vec3 c = paint * (around + lamp) + spot * .85 + rim * vec3(.8, .85, .95) * (.3 + .7 * open);
    if (metal > .5) {                                             // metal has no color of its own: it shows the room, tinted
      vec3 R = reflect(-V, n);
      vec3 room = mix(ground * .35, vec3(.78, .82, .88), smoothstep(-.5, .9, R.z + R.x * .3)) + smoothstep(.55, .8, dot(R, toLight)) * .8 * direct * level.x;
      c = paint * room * (.45 + .55 * open) * 1.15 + spot * paint;
    }
    c = mix(c, paint * 1.15, max(vMore.y, 0.));
    c /= 1. + max(max(max(c.r, c.g), c.b) - .7, 0.) * .35;        // bright things keep their color instead of going white
    result = vec4(pow(c, vec3(1. / 2.2)), 1.);
  }`;

  // the floor has the color of the page, so the scene has no edge
  const FLOOR = HEAD + SHADOWS + `
  in vec3 vW;
  out vec4 result;
  void main() {
    float turn = dither(gl_FragCoord.xy) * 6.283;
    float direct = lit(sun, sunView, vW + vec3(0., 0., 1.), sunBlur, .0006, turn);
    float open = lit(sky, skyView, vW + vec3(0., 0., 5.), skyBlur, .002, turn + 1.7);
    vec3 shade = mix(vec3(.50, .52, .60), vec3(1.), mix(1., direct, min(level.x, 1.)));
    result = vec4(pow(ground * shade * (.66 + .34 * open), vec3(1. / 2.2)), 1.);
  }`;
  const NOTHING = HEAD + 'void main() {}';

  const ROW = 28;                                                   // numbers per thing: 12 of place, 16 of looks

  /* ---------- the scene ---------- */

  async function FrontScene(canvas, opt = {}) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no WebGL2 on this device');
    let lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
    const breathe = () => new Promise((r) => setTimeout(r, 0));     // start-up in small pieces, so the page never freezes
    const small = () => canvas.clientWidth < 700;

    // Programs. Ask for the result only when it is ready: asking early freezes the page until it is
    const program = (fragment) => {
      const p = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
        const s = gl.createShader(kind);
        gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      return { p, u: {} };
    };
    const thing = program(THING);
    await breathe();
    const depth = program(NOTHING), floor = program(FLOOR);
    const all = [thing, depth, floor], ext = gl.getExtension('KHR_parallel_shader_compile');
    while (ext && !lost && !all.every((o) => gl.getProgramParameter(o.p, ext.COMPLETION_STATUS_KHR))) {
      await new Promise((r) => setTimeout(r, 12));
    }
    for (const o of all) {
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) {
        throw new Error('shader: ' + gl.getProgramInfoLog(o.p) + gl.getAttachedShaders(o.p).map((s) => gl.getShaderInfoLog(s)));
      }
      for (let i = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i--;) {
        const name = gl.getActiveUniform(o.p, i).name;
        o.u[name] = gl.getUniformLocation(o.p, name);
      }
    }

    // One store per shape. It grows when more things are shown than before
    const stores = {};
    const makeStore = (shape) => {
      const s = { vao: gl.createVertexArray(), rows: gl.createBuffer(), corners: shape.i.length, n: 0, data: new Float32Array(ROW * 8), room: 0 };
      gl.bindVertexArray(s.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, shape.v, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 3], [2, 1, 6]].forEach(([at, n, from]) => {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, n, gl.FLOAT, false, 28, from * 4);
      });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shape.i, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, s.rows);
      [[3, 3, 0], [4, 3, 3], [5, 3, 6], [6, 3, 9], [7, 4, 12], [8, 4, 16], [9, 4, 20], [10, 4, 24]].forEach(([at, n, from]) => {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, n, gl.FLOAT, false, ROW * 4, from * 4);
        gl.vertexAttribDivisor(at, 1);
      });
      gl.bindVertexArray(null);
      return s;
    };
    for (const [name, shape] of Object.entries({ ...READY_SHAPES(), ...opt.shapes })) {
      stores[name] = makeStore(shape);
      await breathe();
    }
    const plane = makeStore({ v: new Float32Array([-1, -1, 0, 0, 0, 1, 0, 1, -1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 0, -1, 1, 0, 0, 0, 1, 0]), i: new Uint16Array([0, 1, 2, 0, 2, 3]) });

    // Prints: all of them on one sheet, a square each
    const names = Object.keys(opt.prints || {}), cells = Math.max(1, Math.ceil(Math.sqrt(names.length)));
    await Promise.all((opt.fonts || []).map((f) => document.fonts.load(f)));
    const sheet = document.createElement('canvas'), square = Math.floor((small() ? 1024 : 2048) / cells);
    sheet.width = sheet.height = square * cells;
    const ctx = sheet.getContext('2d');
    names.forEach((name, i) => {
      const print = opt.prints[name], tall = (1000 * print.h) / print.w;       // you always draw on something 1000 wide
      ctx.save();
      ctx.translate((i % cells) * square, Math.floor(i / cells) * square);
      ctx.beginPath(); ctx.rect(0, 0, square, square); ctx.clip();
      ctx.scale(square / 1000, square / tall);
      print.draw(ctx, 1000, tall);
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
    await breathe();

    // Shadow pictures
    const shadowMap = (size) => {
      const t = gl.createTexture(), f = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
      ]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      return { t, f, size };
    };
    const sun = shadowMap(small() ? 1536 : 2048), sky = shadowMap(512);

    // Looks at the middle of the scene from a light. Moves in whole dots, so shadows don't crawl when the camera does
    function lightView(from, middle, reach, size) {
      const R = unit(cross([0, 0, 1], from)), U = cross(from, R), step = (2 * reach) / size, far = reach * 2.4;
      const r = Math.round(dot(R, middle) / step) * step, u = Math.round(dot(U, middle) / step) * step;
      const m = new Float32Array(16);
      for (let i = 0; i < 3; i++) { m[i * 4] = R[i] / reach; m[i * 4 + 1] = U[i] / reach; m[i * 4 + 2] = -from[i] / far; }
      m[12] = -r / reach; m[13] = -u / reach; m[14] = dot(from, middle) / far; m[15] = 1;
      return m;
    }

    const LENS = 1 / Math.tan(11 * DEG);                            // a long lens: rooms look like rooms, not like tunnels
    function cameraView(c) {
      const [sy, cy, sp, cp] = [c.yaw, c.pitch].flatMap((d) => [Math.sin(d * DEG), Math.cos(d * DEG)]);
      const back = [sy * cp, cy * cp, sp], right = [cy, -sy, 0], up = [-sy * sp, -cy * sp, cp];
      const away = (c.tall / 2) * LENS, eye = [c.x + back[0] * away, c.y + back[1] * away, c.z + back[2] * away];
      const near = Math.max(4, away * 0.08), far = away * 9, A = (far + near) / (near - far), B = (2 * far * near) / (near - far);
      const m = new Float32Array(16), wide = (LENS * size.h) / size.w;
      for (let i = 0; i < 4; i++) {
        const [r, u, b] = i < 3 ? [right[i], up[i], back[i]] : [-dot(right, eye), -dot(up, eye), -dot(back, eye)];
        m[i * 4] = wide * r - c.shiftX * b;
        m[i * 4 + 1] = LENS * u - c.shiftY * b;
        m[i * 4 + 2] = A * b + (i === 3 ? B : 0);
        m[i * 4 + 3] = -b;
      }
      return { m, eye };
    }

    const size = { w: 1, h: 1, small: false };
    let quality = 1;
    function resize() {
      size.w = canvas.clientWidth || 1; size.h = canvas.clientHeight || 1; size.small = small();
      const dots = Math.max(0.8, Math.min(devicePixelRatio || 1, small() ? 2 : 1.75) * quality);
      canvas.width = Math.round(size.w * dots); canvas.height = Math.round(size.h * dots);
    }

    const world = new Array(12);
    let marked = 0;
    function add(things, where) {
      const at = [].concat(where || {}).map(place).reduce((a, b) => join(a, b));
      for (const t of things) {
        const some = show === 'outline' ? !subjects || t.subject : t.payoff;
        if (show && !some && show !== 'payoff') continue;
        if (show && some) marked++;
        const s = stores[t.shape];
        if (!s) throw new Error(`There is no shape called "${t.shape}"`);
        if ((s.n + 1) * ROW > s.data.length) { const d = new Float32Array(s.data.length * 2); d.set(s.data); s.data = d; }
        const from = s.n++ * ROW;
        s.data.set(join(at, t.at, world), from);
        s.data.set(t.row, from + 12);
        if (t.shape !== 'box') s.data[from + 15] = -1;              // tells the paint program that a print wraps round
        if (t.print) {
          const cell = names.indexOf(t.print);
          if (cell < 0) throw new Error(`There is no print called "${t.print}"`);
          s.data[from + 27] = cell;
        }
        if (show && some) s.data[from + 25] = show === 'outline' ? -2 : t.payoff === 'print' ? -3 : -1;
      }
    }

    function draw(frame) {
      if (lost) throw new Error('the graphics card dropped the scene');
      const c = { x: 0, y: 0, z: 100, tall: 300, yaw: 0, pitch: 5, shiftX: 0, shiftY: 0, ...frame.camera };
      const light = { from: [-0.4, 0.8, 0.5], strength: 1, sky: 1, ...opt.light, ...frame.light };
      for (const s of Object.values(stores)) s.n = 0;
      marked = 0;
      frame.show(add);
      if (show) canvas.dataset.show = show === 'outline' && !subjects ? 0 : marked;
      plane.n = 1; plane.data.set(place({ x: c.x, y: c.y })); plane.data.set([60000, 60000, 1, 0], 12);
      for (const s of [...Object.values(stores), plane]) {
        if (!s.n) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, s.rows);
        if (s.data.length > s.room) { gl.bufferData(gl.ARRAY_BUFFER, s.data.byteLength, gl.DYNAMIC_DRAW); s.room = s.data.length; }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.data, 0, s.n * ROW);
      }

      const ratio = size.w / size.h, ground = rgb(frame.ground);
      const need = Math.max(c.tall, c.tall * ratio) * 0.66 + 160;
      const reach = Math.pow(1.2, Math.ceil(Math.log(need) / Math.log(1.2)));    // changes in steps, for steady shadows
      const middle = [c.x - (c.shiftX * c.tall * ratio) / 2, c.y, c.z - (c.shiftY * c.tall) / 2];
      const lamp = unit(light.from), above = unit([0.22, 0.62, 0.75]);
      const sunView = lightView(lamp, middle, reach, sun.size), skyView = lightView(above, middle, reach * 1.15, sky.size);
      const { m: view, eye } = cameraView(c);
      const drawStore = (s) => {
        gl.bindVertexArray(s.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, s.corners, gl.UNSIGNED_SHORT, 0, s.n);
      };
      const drawThings = () => { for (const s of Object.values(stores)) if (s.n) drawStore(s); };

      gl.enable(gl.DEPTH_TEST);                                     // first the shadows
      for (const unitNo of [0, 1]) { gl.activeTexture(gl.TEXTURE0 + unitNo); gl.bindTexture(gl.TEXTURE_2D, null); }
      gl.useProgram(depth.p);
      for (const [map, m] of [[sun, sunView], [sky, skyView]]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, map.f);
        gl.viewport(0, 0, map.size, map.size);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(depth.u.view, false, m);
        drawThings();
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);                     // then the picture
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(...ground.map((x) => Math.pow(x, 1 / 2.2)), 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      [sun.t, sky.t, printed].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      for (const o of [thing, floor]) {
        const u = o.u;
        gl.useProgram(o.p);
        gl.uniformMatrix4fv(u.view, false, view);
        gl.uniformMatrix4fv(u.sunView, false, sunView);
        gl.uniformMatrix4fv(u.skyView, false, skyView);
        gl.uniform1i(u.sun, 0); gl.uniform1i(u.sky, 1); gl.uniform1i(u.prints ?? null, 2);
        gl.uniform1f(u.cells ?? null, cells);
        gl.uniform3fv(u.toLight ?? null, lamp); gl.uniform3fv(u.eye ?? null, eye);
        gl.uniform3fv(u.ground, ground);
        gl.uniform2f(u.level, light.strength, light.sky);
        gl.uniform1f(u.sunBlur, 1.6 / reach); gl.uniform1f(u.skyBlur, 23 / reach);
        gl.uniform1i(u.samples, small() ? 6 : 8);
        if (o === thing) drawThings(); else if (!show || show === 'payoff') drawStore(plane);
      }
      gl.bindVertexArray(null);
    }

    // fewer dots when a device can't keep up. Returns false when there is nothing left to give
    function lighter() {
      if (quality < 0.6) return false;
      quality *= 0.8; resize(); return true;
    }

    resize();
    await breathe();
    return { draw, resize, lighter, size };
  }

  window.FrontScene = Object.assign(FrontScene, { group, turned, slab });
})();
