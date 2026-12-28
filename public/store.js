// Store page: lists items from /api/items and sends requests to /api/requests (store/worker.js).
const grid = document.querySelector('#store-items');
const dialog = document.querySelector('.store-dialog');
const form = document.querySelector('#request-form');
const message = document.querySelector('#request-message');
const submit = form.querySelector('.store-submit');
let catalog = [];
let previousFocus = null;
const handleField = form.querySelector('.store-handle-field');
const handleLabels = { discord: 'discord username', twitter: 'twitter / x handle', instagram: 'instagram handle' };

function updateHandleField() {
  const method = form.contactMethod.value;
  const needsHandle = method in handleLabels;
  handleField.hidden = !needsHandle;
  form.contactHandle.required = needsHandle;
  if (needsHandle) document.querySelector('#handle-label').textContent = handleLabels[method];
}
form.contactMethod.addEventListener('change', updateHandleField);

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function progress(item) {
  if (item.target) {
    const wrap = el('div', 'store-progress');
    const bar = el('div', 'store-bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(item.target));
    bar.setAttribute('aria-valuenow', String(item.units));
    bar.setAttribute('aria-label', `${item.units} of ${item.target} requested`);
    const fill = el('span');
    fill.style.width = `${Math.min(100, (item.units / item.target) * 100)}%`;
    bar.append(fill);
    const label = item.units >= item.target ? `${item.units} requested · goal reached` : `${item.units} / ${item.target} requested`;
    wrap.append(bar, el('p', 'store-meta', label));
    return wrap;
  }
  if (item.stock != null) return el('p', 'store-meta', item.remaining ? `${item.remaining} of ${item.stock} left` : 'all requested');
  return null;
}

function artistLink(artist) {
  const link = el('a', 'store-artist-link', artist.name);
  link.href = artist.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(el('span', null, ' ↗'));
  link.lastChild.setAttribute('aria-hidden', 'true');
  return link;
}

function artistLine(artist, className = 'store-artist') {
  const line = el('p', className, 'art by ');
  line.append(artistLink(artist));
  return line;
}

// "en route" items aren't with me yet; "on hand" ones are ready to ship.
// Once every unit is requested, "out of stock" replaces whatever stage was set.
const stageOf = item => item.stock != null && item.remaining === 0 ? 'out-of-stock' : item.stage;
const stageLabel = item => stageOf(item) === 'out-of-stock' ? 'out of stock' : item.stage === 'en-route' ? (item.eta ? `en route · arrives ${item.eta}` : 'en route') : item.stage === 'on-hand' ? 'on hand' : null;
const stageDetail = item => stageOf(item) === 'out-of-stock' ? 'every unit of this item has been requested.' : item.stage === 'en-route'
  ? `this item is en route to me${item.eta ? ` and should arrive in ${item.eta}` : ''}. i'll ship it once it does.`
  : item.stage === 'on-hand' ? "this item is on hand and ready to ship." : null;

// The artwork first, then any photos of the real mat.
const imagesOf = item => [
  { src: item.image, thumb: item.image, alt: `${item.name} artwork` },
  ...(item.photos ?? []).map(({ file, alt }) => ({ src: `/assets/store/photos/${file}.webp`, thumb: `/assets/store/photos/thumbs/${file}.webp`, alt })),
];

// Slides a card's images sideways. The position is a spring that chases the target, so extra clicks mid-slide
// carry the motion on instead of restarting it. It counts past the ends, which makes looping seamless.
function slider(slides) {
  const stiffness = 13; // higher is quicker; at 13 a slide takes about half a second
  const at = index => slides[((index % slides.length) + slides.length) % slides.length];
  let position = 0;
  let target = 0;
  let velocity = 0;
  let last = 0;
  let moving = false;

  function draw() {
    const left = Math.floor(position);
    const offset = position - left;
    for (const img of slides) {
      const x = img === at(left) ? -offset : offset && img === at(left + 1) ? 1 - offset : null;
      img.style.visibility = x === null ? 'hidden' : 'visible';
      img.style.transform = x ? `translate3d(${x * 100}%, 0, 0)` : 'none';
    }
  }

  // Critically damped spring, solved exactly so it looks the same at any refresh rate.
  function tick(now) {
    const dt = Math.min(.05, Math.max(0, now - last) / 1000);
    last = now;
    const distance = position - target;
    const drift = velocity + stiffness * distance;
    const decay = Math.exp(-stiffness * dt);
    position = target + (distance + drift * dt) * decay;
    velocity = (velocity - stiffness * drift * dt) * decay;
    if (Math.abs(position - target) < .0005 && Math.abs(velocity) < .01) {
      position = target;
      velocity = 0;
      moving = false;
    }
    draw();
    if (moving) requestAnimationFrame(tick);
  }

  draw();
  return async step => {
    target += step;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { position = target; velocity = 0; draw(); return; }
    // Have the image decoded before it moves, but don't leave a click hanging on a slow connection.
    await Promise.race([at(target).decode().catch(() => {}), new Promise(done => setTimeout(done, 300))]);
    if (moving || position === target) return;
    moving = true;
    last = performance.now();
    requestAnimationFrame(tick);
  };
}

function card(item) {
  const article = el('article', item.open ? 'store-item' : 'store-item is-closed');
  const media = el('div', 'store-media');
  if (item.image) {
    const button = el('button', 'store-media-button');
    button.type = 'button';
    const images = imagesOf(item);
    // Stacked slides: the browser loads them (at card size) as the card nears the screen, ready before anyone clicks.
    const slides = images.map(({ thumb, alt }) => {
      const img = el('img', 'store-slide');
      img.loading = 'lazy';
      img.src = thumb;
      img.alt = alt;
      return img;
    });
    const track = el('span', 'store-slides');
    track.append(...slides);
    button.append(track);
    let current = 0;
    const label = () => button.setAttribute('aria-label', images.length > 1 ? `view ${item.name} full size, image ${current + 1} of ${images.length}` : `view ${item.name} full size`);
    label();
    button.addEventListener('click', () => openViewer(item, button, current));
    media.append(button);
    if (images.length > 1) {
      const slide = slider(slides);
      for (const [step, name, arrow] of [[-1, 'previous', '←'], [1, 'next', '→']]) {
        const control = el('button', `store-arrow store-arrow--${name}`);
        control.type = 'button';
        control.setAttribute('aria-label', `${name} image of ${item.name}`);
        control.append(el('span', null, arrow));
        control.addEventListener('click', () => {
          current = (current + step + images.length) % images.length;
          label();
          slide(step);
        });
        media.append(control);
      }
    }
  } else {
    const img = el('img', 'store-placeholder');
    img.src = '/assets/blossom.svg';
    img.alt = '';
    media.append(img);
  }
  if (stageLabel(item)) {
    const badge = el('span', `store-stage store-stage--${stageOf(item)}`, stageLabel(item));
    badge.title = stageDetail(item);
    media.append(badge);
  }
  const body = el('div', 'store-body');
  const heading = el('div', 'store-heading');
  const price = el('p', 'store-price', money.format(item.price));
  price.append(el('span', null, ' + shipping'));
  heading.append(el('h3', null, item.name), price);
  body.append(heading);
  if (item.description) body.append(el('p', 'store-description', item.description));
  if (item.artist) body.append(artistLine(item.artist));
  if (item.note) body.append(el('p', 'store-note', item.note));
  // Stock, closing date and button stay together at the bottom so the spacing matches on every card.
  const footer = el('div', 'store-footer');
  const bar = progress(item);
  if (bar) footer.append(bar);
  if (item.closes) footer.append(el('p', 'store-meta', `${item.open ? 'requests close' : 'closed'} ${day.format(new Date(`${item.closes}T00:00:00Z`))}`));
  const button = el('button', 'contact-button store-request', item.open ? 'request' : 'closed');
  button.type = 'button';
  button.disabled = !item.open;
  button.addEventListener('click', () => openForm(item, button));
  footer.append(button);
  body.append(footer);
  article.append(media, body);
  return article;
}

// Closed orders start folded away; remember if the visitor opens them so a reload after a request keeps it.
let closedExpanded = false;

// One titled block of cards: open orders first, then closed ones (sold out, past their date, or marked closed).
// A collapsible section puts its heading in a <details> summary so it can be shown or hidden.
function section(id, title, items, emptyText, collapsible = false) {
  const wrap = el('section', 'store-section');
  wrap.setAttribute('aria-labelledby', id);
  const heading = el(collapsible ? 'summary' : 'div', 'section-heading');
  const h2 = el('h2', null, title);
  h2.id = id;
  const meta = el('span', 'meta', `${items.length} ${items.length === 1 ? 'item' : 'items'}`);
  if (collapsible) meta.append(el('span', 'store-toggle'));
  heading.append(h2, meta);
  const list = el('div', 'store-grid');
  list.append(...(items.length ? items.map(card) : [el('p', 'store-status', emptyText)]));
  if (collapsible) {
    const details = el('details', 'store-collapse');
    details.open = closedExpanded;
    details.addEventListener('toggle', () => { closedExpanded = details.open; });
    const body = el('div', 'store-collapse-body');
    body.append(list);
    details.append(heading, body);
    animateCollapse(details, heading, body);
    wrap.append(details);
  } else {
    wrap.append(heading, list);
  }
  return wrap;
}

// Slide a <details> open and shut instead of letting it snap. Clicking again mid-slide reverses from where it is.
function animateCollapse(details, summary, body) {
  let animation = null;
  let expanded = details.open;
  summary.addEventListener('click', event => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    const from = animation ? body.getBoundingClientRect().height : (details.open ? body.offsetHeight : 0);
    animation?.cancel();
    expanded = !expanded;
    if (expanded) details.open = true;
    const full = body.scrollHeight;
    const to = expanded ? full : 0;
    body.style.overflow = 'hidden';
    animation = body.animate(
      [{ height: `${from}px`, opacity: full ? from / full : 0 }, { height: `${to}px`, opacity: expanded ? 1 : 0 }],
      { duration: 420, easing: 'cubic-bezier(.22, .61, .36, 1)' },
    );
    animation.onfinish = () => {
      animation = null;
      body.style.overflow = '';
      if (!expanded) details.open = false;
    };
  });
}

function fillSelect(select, values, placeholder) {
  select.replaceChildren(new Option(placeholder, '', true, true), ...values.map(value => new Option(value, value)));
  select.options[0].disabled = true;
  select.value = '';
}

function openForm(item, opener) {
  previousFocus = opener;
  form.reset();
  message.textContent = '';
  message.classList.remove('is-error');
  form.hidden = false;
  form.itemId.value = item.id;
  updateHandleField();
  form.querySelector('#request-title').textContent = item.name;
  form.querySelector('#request-price').textContent = `${money.format(item.price)} each + shipping`;
  const stage = form.querySelector('#request-stage');
  stage.textContent = stageDetail(item) ?? '';
  stage.hidden = !stage.textContent;
  const max = Math.max(1, Math.min(item.maxPerOrder, item.remaining ?? Infinity));
  form.quantity.max = String(max);
  form.quantity.closest('label').hidden = max === 1;
  const optionField = form.querySelector('.store-option-field');
  optionField.hidden = !item.options.length;
  form.option.required = item.options.length > 0;
  if (item.options.length) fillSelect(form.option, item.options, 'choose one');
  submit.disabled = false;
  submit.textContent = 'send request';
  dialog.showModal();
  dialog.scrollTop = 0;
}

function showMessage(text, isError) {
  message.textContent = text;
  message.classList.toggle('is-error', isError);
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form));
  data.quantity = Number(data.quantity || 1);
  submit.disabled = true;
  submit.textContent = 'sending…';
  showMessage('', false);
  try {
    const response = await fetch('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'something went wrong. please try again.');
    showMessage("request sent — thank you! i'll contact you to confirm.", false);
    submit.textContent = 'sent';
    load();
  } catch (error) {
    showMessage(error.message === 'Failed to fetch' ? "couldn't reach the server. please try again." : error.message, true);
    submit.disabled = false;
    submit.textContent = 'send request';
  }
});

async function load() {
  try {
    const response = await fetch('/api/items');
    if (!response.ok) throw new Error();
    const data = await response.json();
    catalog = data.items;
    if (!form.region.options.length) fillSelect(form.region, data.regions, 'choose one');
    if (!catalog.length) {
      grid.replaceChildren(el('p', 'store-status', 'nothing for sale right now. check back soon.'));
      return;
    }
    const open = catalog.filter(item => item.open);
    const closed = catalog.filter(item => !item.open);
    const sections = [section('open-orders', 'open group orders', open, 'no group orders are open right now. check back soon.')];
    if (closed.length) sections.push(section('closed-orders', 'closed group orders', closed, '', true));
    grid.replaceChildren(...sections);
  } catch {
    grid.replaceChildren(el('p', 'store-status', "the store couldn't load right now. please try again later."));
  }
}

const viewer = document.querySelector('.store-viewer');
const viewerImage = viewer.querySelector('img');
const viewerThumbs = viewer.querySelector('.store-viewer-thumbs');
let viewerOpener = null;
let viewerImages = [];
let viewerIndex = 0;

function showImage(index) {
  viewerIndex = (index + viewerImages.length) % viewerImages.length;
  viewerImage.src = viewerImages[viewerIndex].src;
  viewerImage.alt = viewerImages[viewerIndex].alt;
  [...viewerThumbs.children].forEach((thumb, i) => thumb.setAttribute('aria-pressed', String(i === viewerIndex)));
}

function openViewer(item, opener, index = 0) {
  viewerOpener = opener;
  viewerImages = imagesOf(item);
  const multiple = viewerImages.length > 1;
  viewer.classList.toggle('has-thumbs', multiple);
  viewerThumbs.hidden = !multiple;
  viewerThumbs.replaceChildren(...(multiple ? viewerImages : []).map(({ thumb, alt }, index) => {
    const button = el('button');
    button.type = 'button';
    button.setAttribute('aria-label', `show ${alt}`);
    const img = el('img');
    img.src = thumb;
    img.alt = '';
    button.append(img);
    button.addEventListener('click', () => showImage(index));
    return button;
  }));
  showImage(index);
  const caption = viewer.querySelector('figcaption');
  caption.textContent = item.description ? `${item.name} — ${item.description}` : item.name;
  if (item.artist) caption.append(' ', artistLine(item.artist, 'store-artist store-artist--inline'));
  viewer.showModal();
}

viewer.addEventListener('keydown', event => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step || viewerImages.length < 2) return;
  event.preventDefault();
  showImage(viewerIndex + step);
  // Keep focus with the selection when a thumbnail is focused.
  if (viewerThumbs.contains(document.activeElement)) viewerThumbs.children[viewerIndex].focus();
});

for (const [modal, onClose] of [[dialog, () => previousFocus?.focus()], [viewer, () => viewerOpener?.focus()]]) {
  modal.querySelector('.close-dialog').addEventListener('click', () => modal.close());
  modal.addEventListener('click', event => {
    const bounds = modal.getBoundingClientRect();
    if (event.target === modal && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) modal.close();
  });
  modal.addEventListener('close', onClose);
}
document.querySelector('#year').textContent = new Date().getFullYear();
load();
