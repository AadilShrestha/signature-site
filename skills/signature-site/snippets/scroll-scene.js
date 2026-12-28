/* Scroll scene: turns the scroll through one tall section into a number from 0 to 1, and hands it to your drawing.
   No library. Works for a canvas, an SVG or plain elements. Needs motion-switch.js on the page.

   ScrollScene({ section: '.moment', draw: (p, seconds) => { ... } })

   section   The tall wrapper. Its first child is the stage: position sticky, one screen high.
   draw      Called with p, from 0 (the scene starts) to 1 (it lets go), only while something changes and it is on screen.
   start     Optional. Called once before the first draw; may return a promise. If it fails, the still version is shown,
             the console says why, and so does every check in kit/.
   resize    Optional. Called after the screen changes size.
   lighter   Optional. Called when frames keep arriving late: draw less. Return false when there is nothing left to give.
   follow    How long p takes to catch up with the scroll, in seconds. Default 0.2 with a mouse, 0.1 on touch screens.
             A mouse wheel moves the page in steps. The follow turns the steps into one even movement.
   rehearse  Default true: the whole scene is drawn once behind the still picture, before anyone sees it. The first
             time something appears it is slow, and that stutter would otherwise land in the middle of the scroll.
   once      Default true: the scene plays once. When it has been passed, its space closes and the finished screen stays.
             false lets it run backwards on the way up. Only for very short scenes.
   finish    What the finished screen is. Default 'still': the same as your still version, so that has to hold everything
             people come back up for: headline, main button, anything to fill in. Or a number from 0 to 1: the drawing
             stays, held at that point; mark the words that belong to it with data-finish.
   seen      From which point the scene counts as seen, 0 to 1. Default: just after your last words come in (the highest
             data-from), or 0.97 when the last words come early. Somebody who turns back after it gets the finished screen,
             somebody who turns back before it can still scroll the scene both ways.
   replay    The text of the small button on the finished screen. Default "Play it again". It has the class "replay";
             style it quieter than the main button, or write your own with data-replay.
   live      true keeps drawing while on screen, for things that move by themselves. Default false, which saves battery.

   Words     Give any element inside the section data-from and, if it leaves again, data-to. It gets the class "on"
             between them. The fading itself is CSS, on your page: copy the ".is-live [data-from]" lines from an example.
   Classes   On the section: "is-live" once drawing works, "is-still" when the still version shows, because the scene can't
             run or is finished; "is-over" when it is finished.
   Returned  { finish() }: call it before your own script moves the page past the scene. Links do it by themselves. */

/* A long scene plays once. Used by ScrollScene below; pages with another engine can call it themselves (see gsap.md).

   The scene counts as seen once its last picture and words have appeared. From then on it never runs backwards: its
   scroll space closes and one finished screen stays, so going back up is one screen and not the whole scene in reverse.
   Before that point, somebody who goes back a little still sees it follow. Menu links jump without running it. A reload
   at the top plays it again.

   It works in two steps. The look changes when the scene is out of sight, or, for somebody who turns back while the end
   is still on the screen, with a short dissolve. The space closes when that can't be noticed: the finished picture
   fills the screen, the page is at rest, or a new finger, wheel or key movement is about to begin. */
window.SceneOnce = function (o) {
  'use strict';
  const root = document.documentElement, { section, stage } = o;
  const query = new URLSearchParams(location.search);
  const off = query.get('once') === '0';                            // ?once=0 keeps the scene open: for filming and for the checks
  let over = false, held = false, touching = false, timer, lowest = scrollY, inside = false, spot = 0, wide = innerWidth;

  const applies = () => !off && o.active();
  const long = () => section.offsetHeight > stage.offsetHeight * 1.2;
  const jump = (y) => scrollTo({ top: y, behavior: 'instant' });

  // the button on the finished screen. Write your own with data-replay, or let this one be made
  let button = section.querySelector('[data-replay]');
  if (!button) {
    const css = document.createElement('style');
    css.textContent = ':where(.replay){position:absolute;right:1rem;bottom:1rem;z-index:3;min-height:2.75rem;padding:.5rem 1rem;border:0;border-radius:0;font:inherit;font-size:.9rem;color:#222;background:#fff;cursor:pointer}';
    document.head.prepend(css);
    button = document.createElement('button');
    button.type = 'button'; button.className = 'replay'; button.textContent = o.replayText || 'Play it again';
    stage.append(button);
  }
  const showButton = () => { button.hidden = !(over && applies()); button.style.display = button.hidden ? 'none' : ''; };
  showButton();

  // step 1: the finished screen, in the old space
  function finish(visible = false) {
    if (over || !applies()) return;
    over = true; held = true;
    section.style.height = section.offsetHeight + 'px';
    stage.style.position = 'sticky'; stage.style.top = '0px';
    section.classList.add('is-over');
    o.finish(visible); showButton();
  }

  // step 2: close the space, and keep what is on the screen exactly where it was
  function close(stay = true) {
    if (!held) return;
    held = false; clearTimeout(timer);
    const anchor = root.style.overflowAnchor, before = stage.getBoundingClientRect().top;
    root.style.overflowAnchor = 'none';                             // or the browser corrects the same thing a second time
    section.style.height = 'auto'; stage.style.position = 'relative';
    if (stay) jump(scrollY + stage.getBoundingClientRect().top - before);
    requestAnimationFrame(() => { root.style.overflowAnchor = anchor; });
    if (o.closed) o.closed();
  }

  function open() {
    held = false; over = false;
    section.style.height = ''; stage.style.position = ''; stage.style.top = '';
    section.classList.remove('is-over');
    showButton();
  }

  // Reload, Back and Forward. The browser puts the page back at the old height, so the layout has to be the same as then.
  // The note is kept with this entry of the tab's own history, not in cookies or storage. At the top there is no note,
  // so a reload there plays the scene again. Written at rest, because the moment of leaving is too late for a reload
  function remember() {
    const note = over && scrollY > innerHeight * 0.6;
    if (!!history.state?.sceneOver === note) return;
    try { history.replaceState({ ...history.state, sceneOver: note }, ''); } catch { /* a sandboxed page */ }
  }

  const passed = () => section.getBoundingClientRect().bottom <= 0;
  const look = () => { if (!over && applies() && long() && passed()) finish(); };
  // seen to the end, and now going back up while it is still on the screen
  const through = () => { const r = section.getBoundingClientRect(), far = r.height - stage.offsetHeight; return far > 0 ? -r.top / far : 0; };
  const seen = () => !over && applies() && long() && section.getBoundingClientRect().top < 0 && (o.seen ? o.seen() : through() >= 0.97 || lowest >= section.offsetTop + (section.offsetHeight - stage.offsetHeight) * 0.97);
  const turn = () => { look(); if (seen()) finish(true); };
  const settle = () => { clearTimeout(timer); timer = setTimeout(() => { if (!touching) close(); remember(); }, 260); };

  // already back over the finished picture: it fills the screen, so the space can go without anything moving
  const pinned = () => { const r = section.getBoundingClientRect(); return r.top < 0 && r.bottom >= stage.offsetHeight; };
  addEventListener('scroll', () => {
    const y = scrollY;
    lowest = Math.max(lowest, y);
    if (innerWidth === wide && !left) { inside = !over && applies() && long() && pinned(); spot = through(); }       // not while a phone is being turned
    if (y < lowest - 12) turn(); else look();                       // a few pixels are a shaky hand, not a decision
    if (held && !touching && pinned()) close();
    settle();
  }, { passive: true });
  // straight back up without a pause: close before the new movement starts
  addEventListener('wheel', (e) => { if (e.deltaY < -3) { turn(); close(); } }, { passive: true });
  addEventListener('touchstart', () => { touching = true; look(); close(); }, { passive: true });
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, (e) => { touching = e.touches.length > 0; settle(); }, { passive: true });
  addEventListener('keydown', (e) => { if (/^(ArrowUp|PageUp|Home|Tab)$/.test(e.key) || (e.key === ' ' && e.shiftKey)) { if (e.key === 'Tab') look(); else turn(); close(); } });

  // links on this page
  const targetOf = (hash) => (hash === '' || hash === '#top' ? document.body : document.getElementById(decodeURIComponent(hash.slice(1))));
  const beyond = (e) => e !== document.body && !section.contains(e) && !!(section.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING);
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href*="#"]');
    if (!a || a.pathname !== location.pathname || a.host !== location.host || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const to = targetOf(a.hash), box = section.getBoundingClientRect();
    if (!to || !applies()) return;
    const crosses = beyond(to) ? box.bottom > 0 : box.top < 0;     // the way there leads through the scene
    if (!crosses) return;
    if (beyond(to) || box.bottom <= 0 || seen()) { finish(); close(); }
    const was = root.style.scrollBehavior;                          // go there at once: gliding would run the scene
    root.style.scrollBehavior = 'auto';
    setTimeout(() => { root.style.scrollBehavior = was; }, 80);
  }, true);

  button.addEventListener('click', () => {
    open(); o.replay();
    jump(section.getBoundingClientRect().top + scrollY); lowest = scrollY;
    section.tabIndex = -1; section.style.outline = 'none';          // the button is gone, so the keyboard goes on from the scene
    section.focus({ preventScroll: true });
  });

  // The window has another size. A phone turned on its side in the middle of the scene gets the still version, which is
  // much shorter: stay with the scene instead of landing somewhere down the page. Turned back, it goes on where it was,
  // unless they have scrolled away in the meantime
  let turning, left = null;
  addEventListener('resize', () => {
    if (innerWidth === wide) return;
    clearTimeout(turning);
    turning = setTimeout(() => {
      const was = inside, top = () => section.getBoundingClientRect().top + scrollY;
      wide = innerWidth; inside = false; lowest = scrollY;
      showButton();
      if (held) close(); else if (was && !over && !(applies() && long())) {
        jump(top());
        left = { place: spot, y: scrollY };
      } else if (left && !over && applies() && long()) {
        if (Math.abs(scrollY - left.y) < 40) jump(top() + left.place * (section.offsetHeight - stage.offsetHeight));
        left = null;
      }
    }, window.ScrollTrigger ? 450 : 150);                           // GSAP measures the page again after 200 ms and moves it: go after that
  });

  addEventListener('pagehide', () => { close(); remember(); });
  const kind = performance.getEntriesByType('navigation')[0]?.type, back = kind === 'reload' || kind === 'back_forward';
  const to = !back && location.hash.length > 1 && targetOf(location.hash);
  if (applies() && long()) {
    if (back && history.state?.sceneOver) { finish(); close(passed()); }                   // the browser's position fits this layout already, unless it was set before this ran
    else if (to && beyond(to)) { finish(); close(false); to.scrollIntoView({ behavior: 'instant' }); }
  }

  return {
    finish: () => { finish(); close(); },
    get over() { return over; },
  };
};

window.ScrollScene = function (opt) {
  'use strict';
  const root = document.documentElement;
  const section = typeof opt.section === 'string' ? document.querySelector(opt.section) : opt.section;
  const stage = section.firstElementChild;
  const touch = matchMedia('(pointer: coarse)').matches;
  const follow = opt.follow ?? (touch ? 0.1 : 0.2);
  const words = [...section.querySelectorAll('[data-from]')].map((e) => {
    return { e, from: +e.dataset.from, to: +(e.dataset.to || 9) };
  });

  let p = 0, speed = 0;                                             // where the scene is, and how fast it moves
  let waiting = 0, last = 0, late = 0, rest = 0;
  let seen = false, ready = false, started = false, again = true, failed = false, once = null;
  const hold = typeof opt.finish === 'number' ? opt.finish : null;  // the finished screen keeps the drawing
  let w = innerWidth, h = innerHeight, timer, best = 0;
  const lastWords = Math.max(0, ...words.map((x) => x.from));
  const seenAt = opt.seen ?? (lastWords > 0.5 ? Math.min(0.97, lastWords + 0.04) : 0.97);

  const full = () => root.classList.contains('full') && !failed;
  const over = () => !!once && once.over;
  const moving = () => full() && (!over() || hold !== null);

  function goal() {
    if (over()) return hold;
    const far = section.offsetHeight - stage.offsetHeight;
    return far > 0 ? Math.min(1, Math.max(0, -section.getBoundingClientRect().top / far)) : 0;
  }

  function still(why) {
    if (why instanceof Error) {                                     // in red, with the place in the code; the checks in kit/ report it too
      section.dataset.sceneError = why.message;
      console.error(ready ? 'The scene stopped, so the still version is shown.' : 'The scene failed to start, so the still version is shown.', why);
    } else if (why) console.warn('Scene shown still:', why);
    failed = true;
    // The still version is much shorter than the scene. Stay with it, or, further down the page, with what is on the screen
    const box = section.getBoundingClientRect(), past = box.bottom <= 0, within = box.top < 0 && !past, anchor = root.style.overflowAnchor;
    root.style.overflowAnchor = 'none';                             // or the browser corrects the same thing a second time
    section.classList.remove('is-live');
    section.classList.add('is-still');
    if (within) scrollBy({ top: section.getBoundingClientRect().top, behavior: 'instant' });
    else if (past) scrollBy({ top: section.getBoundingClientRect().bottom - box.bottom, behavior: 'instant' });
    requestAnimationFrame(() => { root.style.overflowAnchor = anchor; });
  }

  // a soft spring that never overshoots, and feels the same on a 60 and a 144 Hz screen
  function chase(to, dt) {
    const k = 2 / Math.max(0.01, follow), fade = Math.exp(-k * dt), off = p - to, push = (speed + k * off) * dt;
    speed = (speed - k * push) * fade;
    p = to + (off + push) * fade;
    if (Math.abs(p - to) < 0.00005 && Math.abs(speed) < 0.0005) { p = to; speed = 0; }
  }

  // several late frames in a row: ask the drawing for less detail. Fewer dots beat fewer frames
  function pace(ms) {
    if (!opt.lighter || ms > 400) return;
    if (rest) { rest--; return; }
    late = Math.max(0, late + (ms > 45 ? 3 : ms > 21 ? 1 : -0.35));
    if (late > 8) { late = 0; rest = 15; opt.lighter(); again = true; }
  }

  function frame(now) {
    waiting = 0;
    if (!ready || !seen || document.hidden || !moving()) { last = 0; return; }
    const ms = last ? now - last : 16, to = goal(), before = p;
    if (last) pace(ms);
    last = now;
    chase(to, Math.min(50, ms) / 1000);
    if (p !== before || again || opt.live) {
      try { opt.draw(p, now / 1000); } catch (e) { return still(e); }
      for (const x of words) {                                      // touch the page only when something changes
        const on = over() ? x.e.hasAttribute('data-finish') : p >= x.from && p < x.to;
        if (on !== x.on) { x.on = on; x.e.classList.toggle('on', on); }
      }
      if (!over()) best = Math.max(best, p);
      again = false;
    }
    if (!section.classList.contains('is-live')) section.classList.add('is-live');
    if (p !== to || speed || opt.live) waiting = requestAnimationFrame(frame); else last = 0;
  }
  function wake() {
    if (!waiting && ready) waiting = requestAnimationFrame(frame);
  }

  async function start() {
    if (started || !moving()) return;
    started = true;
    try {
      await document.fonts.ready;
      await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 600 }) : setTimeout(r, 60)));
      if (opt.start) await opt.start();
      if (opt.rehearse !== false) {
        for (const q of [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.1]) {
          opt.draw(q, 0);
          await new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 200); });       // a hidden tab has no frames
        }
      }
      for (const i of section.querySelectorAll('img')) i.loading = 'eager';                 // the finished screen has to be there in time
      p = goal(); ready = true; wake();
    } catch (e) { still(e); }
  }

  new IntersectionObserver((list) => {
    const was = seen;
    seen = list[list.length - 1].isIntersecting;
    if (!seen) return;
    if (!was && Math.abs(goal() - p) > 0.5) { p = goal(); speed = 0; again = true; }        // came back from far away: don't race through
    start(); wake();
  }, { rootMargin: '50% 0px' }).observe(section);

  // From the last frame to the finished screen while somebody is looking. They can be different pictures, so the last frame,
  // with its caption, stays on top as a copy and dissolves, and the headline comes in under it
  function dissolve() {
    const box = stage.getBoundingClientRect(), cover = document.createElement('div');
    const put = (e, r) => {
      Object.assign(e.style, { position: 'absolute', left: r.left - box.left + 'px', top: r.top - box.top + 'px', right: 'auto', bottom: 'auto', width: r.width + 'px', height: r.height + 'px', margin: 0, translate: 'none', transition: 'none' });
      cover.append(e);
    };
    cover.setAttribute('aria-hidden', 'true'); cover.inert = true;
    cover.style.cssText = 'position:absolute;inset:0;z-index:2;overflow:hidden;pointer-events:none';
    const drawn = [...section.querySelectorAll('canvas')].filter((c) => c.width && c.checkVisibility());
    try { opt.draw(drawn.length ? p : 1, 0); } catch (e) { return still(e); }
    for (const c of drawn) {                                        // copied in the same breath as the drawing: later it is empty
      const copy = document.createElement('canvas');
      copy.width = c.width; copy.height = c.height;
      copy.style.cssText = 'display:block;visibility:visible;opacity:1';       // the page hides its canvas on the finished screen
      copy.getContext('2d').drawImage(c, 0, 0);
      put(copy, c.getBoundingClientRect());
    }
    for (const { e, on } of words) {
      if (!on) continue;
      const copy = e.cloneNode(true), css = getComputedStyle(e);
      copy.removeAttribute('id'); copy.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
      for (const k of css) copy.style.setProperty(k, css.getPropertyValue(k));
      put(copy, e.getBoundingClientRect());
    }
    if (cover.childNodes.length) stage.append(cover);
    section.classList.remove('is-live'); section.classList.add('is-still');
    const pictures = [...section.querySelectorAll('img')].filter((i) => i.checkVisibility());
    Promise.race([Promise.all(pictures.map((i) => i.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 500))]).then(() => {
      const how = { duration: 600, easing: 'ease', fill: 'both' };
      cover.animate([{ opacity: 1 }, { opacity: 0 }], how).finished.then(() => cover.remove(), () => cover.remove());
    });
  }

  if (opt.once !== false) {
    once = window.SceneOnce({
      section, stage, replayText: opt.replay, active: full,
      seen: () => best >= seenAt,
      finish(visible) {
        if (visible && ready && hold === null) return dissolve();
        if (hold === null) {
          if (ready) { try { opt.draw(1, 0); } catch (e) { return still(e); } }             // for drawings that have no still picture
          section.classList.remove('is-live'); section.classList.add('is-still');
        } else { if (!visible) { p = hold; speed = 0; } again = true; start(); wake(); }     // in sight, it glides there
      },
      replay() {
        section.classList.remove('is-still');
        p = 0; speed = 0; last = 0; best = 0; again = true;
        start(); wake();
      },
    });
  }

  // The graphics chip can drop a canvas at any time, also while the page is at rest and nothing is being drawn. The canvas
  // is empty from then on, so show the still version. The event doesn't bubble: catch it on its way down
  section.addEventListener('webglcontextlost', (e) => { e.preventDefault(); still('the graphics chip dropped the scene'); }, true);

  addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', wake);
  addEventListener('resize', () => {
    if (innerWidth === w && Math.abs(innerHeight - h) < 130) return wake();                 // a phone's address bar sliding away
    clearTimeout(timer);
    timer = setTimeout(() => {
      w = innerWidth; h = innerHeight;
      if (!full()) section.classList.remove('is-live');                                    // or the still version stays hidden behind a scene that stopped
      start();
      if (ready && moving() && opt.resize) { try { opt.resize(); } catch (e) { return still(e); } }
      again = true; wake();
    }, 140);
  });

  return { still, finish: () => once && once.finish(), refresh: () => { again = true; wake(); }, get progress() { return p; } };
};
