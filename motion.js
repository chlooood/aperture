const preferences = matchMedia('(prefers-reduced-motion: reduce)');
const { gsap, ScrollTrigger, Lenis } = window;
let stopMotion = () => {};

function splitHeading(heading) {
  const original = [...heading.childNodes];
  const name = document.createElement('span');
  name.className = 'sr-only';
  name.textContent = heading.textContent;
  const visible = document.createElement('span');
  visible.setAttribute('aria-hidden', 'true');
  const words = [];

  for (const node of original) {
    const line = node.nodeType === Node.TEXT_NODE ? visible : node.cloneNode(false);
    for (const part of node.textContent.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        line.append(part);
        continue;
      }
      const word = document.createElement('span');
      word.className = 'reveal-word';
      word.textContent = part;
      line.append(word);
      words.push(word);
    }
    if (line !== visible) visible.append(line);
  }
  heading.replaceChildren(name, visible);
  return { words, restore: () => heading.replaceChildren(...original) };
}

function startMotion() {
  if (preferences.matches || !gsap || !Lenis || !ScrollTrigger) return () => {};
  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.12 });
  const timelines = [];
  const restoreHeadings = [];
  const tick = (time) => lenis.raf(time * 1000);
  const refresh = () => ScrollTrigger.refresh();
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(tick);
  addEventListener('load', refresh, { once: true });
  document.fonts?.ready.then(refresh);

  const intro = gsap.timeline({ defaults: { ease: 'power3.out', clearProps: 'transform' } });
  intro.from('.hero-copy h1', { y: 9, duration: .66 })
    .from('.scan', { y: 15, duration: .78 }, 0);
  timelines.push(intro);

  const reveals = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      reveals.unobserve(target);
      const { words, restore } = splitHeading(target);
      restoreHeadings.push(restore);
      timelines.push(gsap.from(words, {
        y: 9, opacity: .55, duration: .53, stagger: .035, ease: 'power3.out',
        onComplete: restore,
      }));
    }
  }, { threshold: .2 }) : null;
  document.querySelectorAll('[data-reveal]').forEach((heading) => reveals?.observe(heading));

  const readoutIntro = gsap.from('.readout', {
    y: 10, duration: .6, ease: 'power3.out', clearProps: 'transform',
    scrollTrigger: { trigger: '.readout', start: 'top 88%', once: true },
  });
  return () => {
    reveals?.disconnect();
    timelines.forEach((timeline) => timeline.revert());
    restoreHeadings.forEach((restore) => restore());
    readoutIntro.scrollTrigger?.kill();
    readoutIntro.revert();
    removeEventListener('load', refresh);
    gsap.ticker.remove(tick);
    lenis.destroy();
  };
}

function updateMotion() {
  stopMotion();
  stopMotion = startMotion();
}
preferences.addEventListener('change', updateMotion);
addEventListener('pagehide', (event) => {
  if (!event.persisted) {
    preferences.removeEventListener('change', updateMotion);
    stopMotion();
  }
});
updateMotion();
