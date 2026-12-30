(() => {
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const all = s => [...document.querySelectorAll(s)];

// Red-pen corrections in the hero
const marked = document.querySelector('.marked');
if (marked) {
  const list = [
    ['I ', 'live', 'have lived', ' here for six years.', 'Present perfect: it started in the past and is still true.'],
    ['She ', 'suggested me to go', 'suggested that I go', '.', '"Suggest" does not take "me to".'],
    ['It ', 'depends of', 'depends on', ' the person.', 'The preposition is "on".'],
    ['Yo ', 'soy', 'estoy', ' cansado hoy.', 'Spanish uses "estar" for how you feel today.']];
  let i = 0, timer;
  const next = () => {
    const [a, wrong, right, b, why] = list[i = (i + 1) % list.length];
    const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    marked.replaceChildren(a, el('s', wrong), el('ins', right), b, el('small', why));
    clearTimeout(timer); if (!calm) timer = setTimeout(next, 6000);
  };
  marked.onclick = next; if (!calm) timer = setTimeout(next, 6000);
}

// Roadmap fills as you scroll
const path = document.querySelector('.route');
if (path) {
  const draw = () => {
    const r = path.getBoundingClientRect(), y = innerHeight * .7;
    path.style.setProperty('--p', Math.min(1, Math.max(0, (y - r.top) / r.height)));
    for (const li of path.children) li.classList.toggle('lit', li.getBoundingClientRect().top + 30 < y);
  };
  addEventListener('scroll', draw, { passive: true }); draw();
}

// Numbers count up when first seen
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; seen.unobserve(e.target);
  const end = +e.target.textContent, t0 = performance.now();
  const tick = t => { const k = Math.min(1, (t - t0) / 900); e.target.textContent = Math.round(end * k); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}));
if (!calm) all('.big').filter(e => /^\d+$/.test(e.textContent)).forEach(e => seen.observe(e));

// Flashcards
const deck = document.querySelector('#deck');
if (deck) {
  const cards = JSON.parse(deck.dataset.cards), card = deck.querySelector('.flip'), [front, back] = card.children, left = deck.querySelector('p');
  const show = () => { card.classList.remove('on'); [front.textContent, back.textContent] = cards[0] || ['Deck finished', 'Well done']; left.textContent = `${cards.length} to go`; };
  card.onclick = () => card.classList.toggle('on');
  deck.querySelector('[data-a=again]').onclick = () => { if (cards.length) cards.push(cards.shift()); show(); };
  deck.querySelector('[data-a=got]').onclick = () => { cards.shift(); show(); };
  show();
}

// Card spotlight and portrait colour reveal
addEventListener('pointermove', e => {
  const c = e.target.closest?.('.card,.win');
  if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }
  const me = document.querySelector('.me');
  if (me) { const r = me.getBoundingClientRect(); me.style.setProperty('--cx', e.clientX - r.left + 'px'); me.style.setProperty('--cy', e.clientY - r.top + 'px'); if (!calm) me.style.setProperty('--tx', (e.clientX / innerWidth - .5) * -24 + 'px'); }
});
if (!calm) {
  if (document.body.classList.contains('home') && !sessionStorage.intro) {
    sessionStorage.intro = 1; document.body.append(Object.assign(document.createElement('div'), { className: 'intro', textContent: 'DM' }));
  }
  // Headlines wipe in
  const up = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.querySelectorAll('h2.wait').forEach(h => h.classList.remove('wait')); up.unobserve(e.target); } }));
  all('main h2').forEach(h => { if (h.getBoundingClientRect().top > innerHeight) { h.classList.add('wait'); up.observe(h.parentElement); } });
  // Cursor ring and magnetic buttons
  if (matchMedia('(pointer: fine)').matches) {
    const ring = Object.assign(document.createElement('div'), { className: 'cursor' }); document.body.append(ring);
    addEventListener('pointermove', e => { ring.style.translate = `${e.clientX}px ${e.clientY}px`; ring.classList.toggle('over', !!e.target.closest('a,button,input,summary,.marked')); });
    all('.btn').forEach(b => { b.onpointermove = e => { const r = b.getBoundingClientRect(); b.style.translate = `${(e.clientX - r.left - r.width / 2) * .2}px ${(e.clientY - r.top - r.height / 2) * .35}px`; }; b.onpointerleave = () => b.style.translate = ''; });
  }
}
// Scroll: hero parallax and the sideways story
const story = document.querySelector('.story'), cine = document.querySelector('.cine');
const move = () => {
  if (calm || !story) return;
  cine.style.setProperty('--par', scrollY * .35 + 'px');
  const track = story.querySelector('.track'), r = story.getBoundingClientRect();
  const k = Math.min(1, Math.max(0, (66 - r.top) / (r.height - innerHeight + 66)));
  track.style.setProperty('--x', innerWidth > 820 ? -k * Math.max(0, track.offsetWidth - innerWidth * .95) + 'px' : '0px');
};
addEventListener('scroll', move, { passive: true }); addEventListener('resize', move); move();
})();
