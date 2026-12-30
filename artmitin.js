'use strict';

const find = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
find('.year').textContent = new Date().getFullYear();

const menu = find('.menu-toggle');
const navigation = find('#navigation');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  navigation.classList.toggle('open', open);
}
menu.addEventListener('click', () => toggleMenu(!navigation.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.bar')) toggleMenu(false);
});
window.matchMedia('(max-width:900px)').addEventListener('change', () => toggleMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});

for (const dialog of all('dialog')) {
  find('.close', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}
function openInstead(link, handler) {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
    event.preventDefault();
    handler();
  });
}
const discuss = find('.discuss');
if (discuss) openInstead(discuss, () => find('#talk').showModal());
for (const button of all('.copy-phone')) {
  const label = find('span', button);
  const reset = label.textContent;
  let timer;
  button.addEventListener('click', async () => {
    const number = find('.phone-link').getAttribute('href').slice(4);
    try {
      await navigator.clipboard.writeText(number);
      label.textContent = 'Номер скопійовано';
    } catch {
      label.textContent = number;
      const range = document.createRange();
      range.selectNodeContents(label);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    clearTimeout(timer);
    timer = setTimeout(() => { label.textContent = reset; }, 5000);
  });
}

// Filter against the complete list. A new page adds items to those already shown.
for (const section of all('.catalogue')) {
  const items = all('.grid > [data-category]', section);
  const buttons = all('button[data-filter]', section);
  const more = find('.more', section);
  const status = find('[role="status"]', section);
  const limit = Number(section.dataset.limit);
  let group = 'all';
  let count = limit;
  function render(adding = false) {
    const matching = items.filter(item => group === 'all' || item.dataset.category === group);
    const visible = matching.slice(0, count);
    for (const item of items) item.hidden = !visible.includes(item);
    for (const button of buttons) button.setAttribute('aria-pressed', String(group === button.dataset.filter));
    if (more) more.hidden = count >= matching.length;
    status.textContent = 'Показано ' + visible.length + ' з ' + matching.length;
    if (adding) {
      const first = visible[count - limit];
      const focus = first.matches('a') ? first : find('a', first);
      focus.focus({preventScroll:true});
      first.scrollIntoView({block:'nearest'});
    }
  }
  for (const button of buttons) button.addEventListener('click', () => {
    group = button.dataset.filter;
    count = limit;
    render();
  });
  more?.addEventListener('click', () => { count += limit; render(true); });
  render();
}

function bindSlides(container, surface, step) {
  find('.prev', container).addEventListener('click', () => step(-1));
  find('.next', container).addEventListener('click', () => step(1));
  container.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  });
  let start = null;
  surface.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  surface.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(48, Math.abs(dy)*1.5)) step(dx < 0 ? 1 : -1);
    start = null;
  }, {passive:true});
}

// Native dialogs handle focus return and Escape. The viewer also works with touch.
const viewer = find('.viewer');
let album = [];
let position = 0;
function display(offset) {
  position = (position + offset + album.length) % album.length;
  const photo = album[position];
  const image = find('.big', viewer);
  image.alt = photo.alt;
  image.src = photo.src;
  find('.caption b', viewer).textContent = photo.title || photo.alt;
  find('.caption span', viewer).textContent = photo.label || (album.length > 1 ? (position + 1) + ' / ' + album.length : '');
  find('.switch', viewer).hidden = album.length < 2;
}
function openPhotos(slides, index, card) {
  album = slides;
  position = index;
  viewer.classList.toggle('service-view', !!card);
  const info = find('.detail', viewer);
  info.hidden = !card;
  if (card) {
    find('p', info).textContent = find('p', card).textContent;
    find('small', info).textContent = find('small', card).textContent;
  }
  display(0);
  viewer.showModal();
  viewer.scrollTop = 0;
}
if (viewer) {
  bindSlides(viewer, find('.big', viewer), display);
  for (const card of all('.service')) {
    const link = find('a', card);
    openInstead(link, () => openPhotos([{
      src: link.href,
      alt: find('img', card).alt,
      title: link.textContent.trim(),
      label: 'Візуалізація'
    }], 0, card));
  }
  for (const tile of all('.tile')) openInstead(tile, () => {
    const tiles = all('.tile:not([hidden])', tile.parentNode);
    openPhotos(tiles.map(item => ({src:item.href,alt:find('img',item).alt})), tiles.indexOf(tile));
  });
}
const hero = find('.hero');
if (hero) {
  const slides = all('li[data-src]', hero).map(item => item.dataset);
  const project = find('.project', hero);
  const photo = find('.photo', hero);
  const image = find('img', photo);
  let current = 0;
  bindSlides(hero, photo, offset => {
    current = (current + offset + slides.length) % slides.length;
    const slide = slides[current];
    photo.classList.remove('flash');
    photo.dataset.slide = current;
    image.src = slide.src;
    image.alt = slide.kind + ' ' + slide.name;
    project.href = slide.src;
    find('b', project).textContent = slide.name;
    find('small', project).textContent = slide.kind;
    find('.meter b', hero).textContent = String(current+1).padStart(2,'0');
    find('.meter span', hero).style.setProperty('--at', (current+1)*100/slides.length + '%');
    requestAnimationFrame(() => photo.classList.add('flash'));
  });
  openInstead(project, () => openPhotos(slides.map(s => ({src:s.src,alt:s.name + ' · ' + s.kind})),current));
}

// Open videos only on request. file:// pages use direct YouTube links.
const cinema = find('.cinema');
for (const video of all('.movie')) {
  const image = find('img',video);
  function fallback() {
    if (!image.dataset.fallback) return;
    image.src = image.dataset.fallback;
    delete image.dataset.fallback;
  }
  image.addEventListener('error', fallback, {once:true});
  image.addEventListener('load', () => { if (image.naturalWidth <= 120) fallback(); });
  if (image.complete && image.naturalWidth <= 120) fallback();
  if (location.protocol === 'file:') continue;
  openInstead(video, () => {
    const frame = document.createElement('iframe');
    frame.title = find('strong',video).textContent;
    frame.allow = 'fullscreen; picture-in-picture; encrypted-media';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = 'https://www.youtube-nocookie.com/embed/' + video.dataset.id;
    find('.player',cinema).replaceChildren(frame);
    find('b',cinema).textContent = frame.title;
    find('.out',cinema).href = video.href;
    cinema.showModal();
  });
}
cinema?.addEventListener('close', () => find('.player',cinema).replaceChildren());

