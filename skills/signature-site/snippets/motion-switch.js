/* Motion switch. Every page loads this first thing in <head>, before any stylesheet, without defer or async:

     <script src="motion-switch.js"></script>

   It puts one of two classes on <html>. Hang all motion in CSS and scripts off them, not off the media query:

     full   animation. Also with ?motion=full in the address, for people whose computer has animation turned off
     calm   the still version. For visitors who ask for reduced motion, with ?motion=calm, for phones on their side
            and windows under 460 px high (a pinned scene doesn't fit), and when a script breaks while the page loads

   Small extra: anything with data-fade fades in once, when it comes into view:

     html.ready [data-fade] { opacity: 0; transition: opacity 900ms ease; }
     html.ready [data-fade].in { opacity: 1; }                                                                     */
(function () {
  'use strict';
  var root = document.documentElement;
  var want = new URLSearchParams(location.search).get('motion');
  var less = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var low = matchMedia('(max-height: 460px)');
  var broken = false, width = innerWidth;

  function set() {
    var full = !broken && !low.matches && (want === 'full' || (want !== 'calm' && !less));
    root.classList.add('js');
    root.classList.toggle('full', full);
    root.classList.toggle('calm', !full);
  }
  set();
  addEventListener('resize', function () {
    if (innerWidth === width) return;                    // a phone keyboard changes the height only: leave the page alone
    width = innerWidth; set();
  });

  // without this, one typing mistake leaves visitors with a tall, empty page
  function fail(e) {
    if (e.target !== window && !(e.target && e.target.tagName === 'SCRIPT')) return;     // a missing picture is not a reason
    broken = true; set();
  }
  addEventListener('error', fail, true);
  addEventListener('load', function () { setTimeout(function () { removeEventListener('error', fail, true); }, 0); });

  addEventListener('DOMContentLoaded', function () {
    var seen = new IntersectionObserver(function (list) {
      list.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); seen.unobserve(x.target); } });
    }, { threshold: 0.01 });
    root.classList.add('ready');
    document.querySelectorAll('[data-fade]').forEach(function (e) { seen.observe(e); });
  });
})();
