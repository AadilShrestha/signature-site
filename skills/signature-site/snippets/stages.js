/* Stages: for a scene in which several things happen one after another. Works with any drawing.

   const stages = Stages({ open: [0.1, 0.3], lift: [0.3, 0.5] })
   stages.open(p)      0 before 0.1, 1 after 0.3, and an even start and stop in between

   const camera = Stages.path([
     { at: 0,   x: 0,  z: 160, tall: 420, yaw: 0, shiftX: 0.3, phone: { tall: 560, shiftX: 0 } },
     { at: 0.4, x: 80, z: 120, tall: 160, yaw: -8 },
     { at: 1,   ... },
   ])
   camera(p, size)     every number at that point, on one smooth line through all the rows

   Rows    A number left out keeps the value of the row before. Two rows in a row with the same numbers hold still.
   phone   Numbers for a tall screen, where they differ. Between a phone and a wide screen it mixes the two, so an
           upright tablet gets something sensible. Frame the phone on its own: what fits beside the words on a
           wide screen has to go below them on a phone.
   size    { w, h } of the stage, in pixels. */
(function () {
  'use strict';
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => x * x * (3 - 2 * x);

  function Stages(list) {
    return Object.fromEntries(
      Object.entries(list).map(([name, [from, to]]) => [name, (p) => ease(clamp((p - from) / (to - from)))])
    );
  }

  // sizes are mixed by ratio, not by difference: zooming from 100 to 400 then feels even
  const RATIO = new Set(['tall', 'zoom']);

  // one number through all its rows: smooth, and never past a value you wrote
  function track(times, values) {
    const slope = values.map((_, i) => {
      if (i === 0 || i === values.length - 1) return 0;
      const before = (values[i] - values[i - 1]) / (times[i] - times[i - 1]);
      const after = (values[i + 1] - values[i]) / (times[i + 1] - times[i]);
      return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    });
    return (p) => {
      let i = 0;
      while (i < times.length - 2 && p > times[i + 1]) i++;
      const length = times[i + 1] - times[i], t = clamp((p - times[i]) / length), t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * values[i] + (t3 - 2 * t2 + t) * length * slope[i]
        + (3 * t2 - 2 * t3) * values[i + 1] + (t3 - t2) * length * slope[i + 1];
    };
  }

  Stages.path = function (rows) {
    const names = [...new Set(rows.flatMap((r) => Object.keys({ ...r, ...r.phone })))].filter((n) => n !== 'at' && n !== 'phone');
    const times = rows.map((r) => r.at);
    const make = (pick) => Object.fromEntries(names.map((n) => {
      let last = RATIO.has(n) ? 1 : 0;
      const values = rows.map((r) => (last = pick(r, n) ?? last));
      const f = track(times, RATIO.has(n) ? values.map(Math.log) : values);
      return [n, RATIO.has(n) ? (p) => Math.exp(f(p)) : f];
    }));
    const wide = make((r, n) => r[n]), phone = make((r, n) => r.phone?.[n] ?? r[n]);
    return (p, size) => {
      const k = clamp((size.w / size.h - 0.6) / 0.8);               // 0 on a phone, 1 on a laptop
      return Object.fromEntries(names.map((n) => [n, phone[n](p) + (wide[n](p) - phone[n](p)) * k]));
    };
  };

  Stages.mix = (a, b, t) => a + (b - a) * t;
  // from one '#color' to another
  Stages.color = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(Stages.mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');
  window.Stages = Stages;
})();
