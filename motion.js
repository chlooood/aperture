// Motion for the public page: the hero intro and section reveals.
// GSAP + ScrollTrigger drive every timeline; Lenis is the only smooth-scroll engine.
// Without JavaScript or with reduced motion, every element keeps its final state.
import { play as playScan, setDay } from './scan.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { gsap, ScrollTrigger, Lenis } = window;
const cleanups = [];

/* ---------- Words: split a heading for the reveal, keeping its accessible name ---------- */
function split(el) {
  if (!el || el.children.length) return [];
  const text = el.textContent;
  const name = document.createElement('span');
  name.className = 'sr-only';
  name.textContent = text;
  const shown = document.createElement('span');
  shown.setAttribute('aria-hidden', 'true');
  for (const part of text.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) { shown.append(part); continue; }
    const outer = document.createElement('span');
    const inner = document.createElement('span');
    outer.className = 'w';
    inner.className = 'wi';
    inner.textContent = part;
    outer.append(inner);
    shown.append(outer);
  }
  el.replaceChildren(name, shown);
  return [...shown.querySelectorAll('.wi')];
}

const REVEAL = '.points > li, .steps > li, .readout, .teaser-grid > div > *, .teaser .talk, .now > div > p, .dates > li, .story > li, .ledger-cols > div, .real-note, .split > div > p, .offers > div';

if (gsap && ScrollTrigger && Lenis && !reduced) {
  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add('motion');

  const lenis = new Lenis({ autoRaf: false, anchors: { offset: -72 }, lerp: 0.11 });
  lenis.on('scroll', ScrollTrigger.update);
  const tick = (time) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  // Intro: the headline rises word by word, then the instrument runs v2.0 against v1.0 day by day.
  const heroWords = split(document.querySelector('.hero h1'));
  setDay(0);
  const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
  intro.from(heroWords, { yPercent: 105, duration: 0.8, stagger: 0.05 })
    .from('.hero .lead', { y: 12, opacity: 0, duration: 0.7 }, 0.35)
    .from('.scan', { y: 24, opacity: 0, duration: 0.9 }, 0.2)
    .call(() => playScan(), null, 0.7);

  // Each section: heading words, then its content in reading order. Played once.
  for (const section of document.querySelectorAll('main > section:not(.hero)')) {
    const words = split(section.querySelector('h2'));
    const items = [...section.querySelectorAll(REVEAL)];
    gsap.set(words, { yPercent: 105 });
    gsap.set(items, { opacity: 0, y: 18 });
    let played = false;
    const play = () => {
      if (played) return;
      played = true;
      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .to(words, { yPercent: 0, duration: 0.75, stagger: 0.045 })
        .to(items, { opacity: 1, y: 0, duration: 0.6, stagger: 0.06, ease: 'power2.out', clearProps: 'transform,opacity' }, words.length ? '-=0.5' : 0);
    };
    ScrollTrigger.create({ trigger: section, start: 'top 80%', onEnter: play, onEnterBack: play, onLeave: play });
  }

  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);
  addEventListener('load', refresh, { once: true });
  cleanups.push(() => {
    gsap.ticker.remove(tick);
    lenis.destroy();
    ScrollTrigger.getAll().forEach((t) => t.kill());
    intro.kill();
  });
}

addEventListener('pagehide', (event) => {
  if (event.persisted) return;
  cleanups.forEach((fn) => fn());
}, { once: true });
