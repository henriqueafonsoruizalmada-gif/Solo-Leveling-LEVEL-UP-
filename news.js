'use strict';

const topics = ['Tudo', 'Política nacional', 'Geopolítica', 'Acordos e tratados', 'Outros estados'];
const stateNames = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará',
  DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná',
  PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina',
  SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins'
};
const dates = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Rio_Branco'});
const batchSize = 12;
const refreshInterval = 5 * 60 * 1000;
const filters = document.querySelector('#filters');
const feed = document.querySelector('#feed');
const heading = document.querySelector('#heading');
const status = document.querySelector('#status');
const states = document.querySelector('#states');
const region = document.querySelector('#region');
const clearStates = document.querySelector('#clear-states');
let regionButton;
const more = document.querySelector('#more');
const search = document.querySelector('#news-search');
const storyDialog = document.querySelector('#story-dialog');
const storyPhoto = document.querySelector('#story-photo');
const storyText = document.querySelector('#story-text');
const storyMedia = document.querySelector('#story-media');
const expandStory = document.querySelector('#story-expand');
const readSource = document.querySelector('#story-read-source');
const sourceDialog = document.querySelector('#sources');
let articles = [];
let matches = [];
let shown = 0;
let active = 'Tudo';
let edition;
let loading = false;
const cardStories = new WeakMap();

function node(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function https(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function normalized(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
}

function videoPlayer(video, article, index) {
  const url = https(video.url);
  if (!url) return null;
  const parsed = new URL(url);
  if (video.kind === 'external' && parsed.hostname === 'globoplay.globo.com' && /^\/v\/\d+\/$/.test(parsed.pathname)) {
    const external = node('a', article.videos.length > 1 ? `Ver vídeo ${index + 1} na fonte ↗` : 'Ver vídeo na fonte ↗', 'original story-video-link');
    external.href = url;
    external.target = '_blank';
    external.rel = 'noopener noreferrer';
    return external;
  }
  const direct = video.kind === 'file';
  if (!direct && !(video.kind === 'embed' && parsed.hostname === 'www.youtube-nocookie.com' &&
    /^\/embed\/[\w-]{11}$/.test(parsed.pathname))) return null;

  const player = node('div', '', 'story-video');
  const button = node('button', article.videos.length > 1 ? `Reproduzir vídeo ${index + 1}` : 'Reproduzir vídeo', 'source-button');
  button.type = 'button';
  player.append(button);
  button.addEventListener('click', () => {
    const media = document.createElement(direct ? 'video' : 'iframe');
    media.src = url;
    if (direct) {
      media.controls = true;
      media.playsInline = true;
      media.poster = https(article.image);
      media.addEventListener('error', () => {
        media.replaceWith(node('p', 'Vídeo indisponível no app. Veja na matéria original.', 'summary'));
      }, {once: true});
    } else {
      media.title = 'Vídeo da notícia';
      media.allowFullscreen = true;
      media.allow = 'encrypted-media; picture-in-picture';
      media.referrerPolicy = 'strict-origin-when-cross-origin';
      media.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
    }
    button.replaceWith(media);
    player.tabIndex = -1;
    player.focus({preventScroll: true});
    if (direct) void media.play().catch(() => {});
  }, {once: true});
  return player;
}

function openStory(article) {
  const url = new URL(article.url);
  document.querySelector('#story-heading').textContent = article.title;
  const body = Array.isArray(article.body) ? article.body : [];
  document.querySelector('#story-meta').textContent =
    [article.source, article.author, dates.format(new Date(article.date))].filter(Boolean).join(' · ');
  const summary = document.querySelector('#story-summary');
  summary.textContent = article.summary || (body.length ? body[0] : '');
  summary.hidden = !summary.textContent || summary.textContent === article.title;
  expandStory.hidden = !body.length;
  expandStory.setAttribute('aria-expanded', 'false');
  readSource.href = url.href;
  readSource.hidden = Boolean(body.length);
  storyText.hidden = true;
  storyText.replaceChildren(...body.map(paragraph => node('p', paragraph)));
  document.querySelector('#story-original').href = url.href;
  const imageUrl = https(article.image);
  const image = document.createElement('img');
  image.className = 'card-image story-photo';
  image.alt = '';
  image.addEventListener('error', () => image.remove(), {once: true});
  if (imageUrl) image.src = imageUrl;
  const players = (article.videos || []).map((video, index) => videoPlayer(video, article, index)).filter(Boolean);
  storyPhoto.replaceChildren(...(imageUrl ? [image] : []));
  storyMedia.replaceChildren(...players);
  storyDialog.showModal();
}

expandStory.addEventListener('click', () => {
  const oldTop = expandStory.getBoundingClientRect().top;
  storyText.hidden = false;
  document.querySelector('#story-summary').hidden = true;
  expandStory.setAttribute('aria-expanded', 'true');
  expandStory.hidden = true;
  storyText.focus({preventScroll: true});
  storyDialog.scrollTop += storyText.getBoundingClientRect().top - oldTop;
});
storyDialog.addEventListener('close', () => {
  storyPhoto.replaceChildren();
  storyText.replaceChildren();
  storyMedia.replaceChildren();
});

function story(article, first) {
  const card = document.createElement('article');
  cardStories.set(card, article);
  const meta = node('div', '', 'card-meta');
  const time = node('time', dates.format(new Date(article.date)));
  time.dateTime = article.date;
  meta.append(node('strong', article.source), document.createTextNode('·'), time);
  card.append(meta);
  const imageUrl = https(article.image);
  if (imageUrl) {
    const image = document.createElement('img');
    image.className = 'card-image';
    image.alt = '';
    image.loading = first ? 'eager' : 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => image.remove(), {once: true});
    image.src = imageUrl;
    card.append(image);
  }
  const body = node('div', '', 'card-body');
  const label = active === 'Tudo' ? article.tags[0] : active;
  body.append(node('p', [label, article.state, article.videos?.length ? 'Vídeo' : ''].filter(Boolean).join(' · '), 'topic'));
  const title = node('h2', '');
  const link = node('a', article.title);
  link.href = https(article.url);
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openStory(article);
  });
  title.append(link);
  card.addEventListener('click', event => {
    if (!event.target.closest('a') && !window.getSelection()?.toString()) openStory(article);
  });
  body.append(title);
  if (article.summary && article.summary !== article.title) {
    body.append(node('p', article.summary, 'summary'));
  }
  const original = node('a', 'Ler na fonte ↗', 'original');
  original.href = link.href;
  original.setAttribute('aria-label', 'Ler na fonte: ' + article.title);
  body.append(original);
  card.append(body);
  return card;
}

function appendStories(moveFocus = false) {
  const next = matches.slice(shown, shown + batchSize);
  const cards = next.map((article, index) => story(article, !shown && !index));
  feed.append(...cards);
  shown += cards.length;
  if (moveFocus) cards[0]?.querySelector('h2 a')?.focus({preventScroll: true});
  more.hidden = shown >= matches.length;
}

function selectTopic(topic) {
  active = topic;
  const regional = topic === 'Outros estados';
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
  }
  heading.textContent = topic === 'Tudo' ? 'Últimas notícias' : topic;
  if (!regional) setRegionOpen(false);
  feed.replaceChildren();
  shown = 0;
  filterStories();
  appendStories();
}

function filterStories() {
  const terms = normalized(search.value).split(/\s+/).filter(Boolean);
  const selected = new Set([...states.querySelectorAll('input:checked')].map(input => input.value));
  const regional = active === 'Outros estados';
  matches = articles.filter(article => {
    const matchesTopic = regional
      ? Boolean(stateNames[article.state]) && (!selected.size || selected.has(article.state) ||
        (selected.has('rio-branco') && article.state === 'AC' && article.tags.includes('Rio Branco')))
      : active === 'Tudo' || article.tags.includes(active);
    return matchesTopic && terms.every(term => article.searchText.includes(term));
  });
  status.textContent = terms.length
    ? (matches.length === 1 ? '1 notícia encontrada' : `${matches.length} notícias encontradas`)
    : matches.length ? '' : 'Nenhuma notícia disponível nesta editoria.';
}

function refreshStories() {
  const existing = new Map([...feed.children].map(card => [cardStories.get(card).url, card]));
  filterStories();

  // Keep the stories already on screen even when new headlines are prepended.
  let lastVisibleIndex = matches.length - 1;
  while (lastVisibleIndex >= 0 && !existing.has(matches[lastVisibleIndex].url)) lastVisibleIndex--;
  shown = Math.min(matches.length, Math.max(batchSize, shown, lastVisibleIndex + 1));
  const visible = matches.slice(0, shown);
  const retained = new Set(visible.map(article => article.url));
  for (const [url, card] of existing) {
    if (!retained.has(url)) card.remove();
  }
  let cursor = feed.firstElementChild;
  for (const article of visible) {
    let card = existing.get(article.url);
    if (card && JSON.stringify(cardStories.get(card)) !== JSON.stringify(article)) {
      const replacement = story(article, false);
      const focused = [...card.querySelectorAll('a')].indexOf(document.activeElement);
      card.replaceWith(replacement);
      if (card === cursor) cursor = replacement;
      if (focused >= 0) replacement.querySelectorAll('a')[focused]?.focus({preventScroll: true});
      card = replacement;
    }
    card ||= story(article, !cursor && !feed.firstElementChild);
    if (card !== cursor) feed.insertBefore(card, cursor);
    cursor = card.nextElementSibling;
  }
  more.hidden = shown >= matches.length;
}

function positionRegion() {
  const header = region.parentElement.getBoundingClientRect();
  const button = regionButton.getBoundingClientRect();
  const left = Math.max(8, Math.min(button.right - header.left - region.offsetWidth,
    header.width - region.offsetWidth - 8));
  region.style.left = `${left}px`;
  region.style.top = `${button.bottom - header.top + 4}px`;
}

function setRegionOpen(open, restoreFocus = false) {
  region.hidden = !open;
  regionButton?.setAttribute('aria-expanded', String(open));
  if (open) positionRegion();
  if (restoreFocus) regionButton.focus({preventScroll: true});
}

function updateRegionFilter() {
  const count = states.querySelectorAll('input:checked').length;
  regionButton.textContent = count ? `Outros estados (${count}) ▾` : 'Outros estados ▾';
  if (!region.hidden) positionRegion();
  clearStates.hidden = !count;
  selectTopic(active);
}

function installFilters() {
  for (const topic of topics) {
    const regional = topic === 'Outros estados';
    const button = node('button', regional ? 'Outros estados ▾' : topic);
    button.type = 'button';
    button.dataset.topic = topic;
    if (regional) {
      regionButton = button;
      button.setAttribute('aria-controls', 'region');
      button.setAttribute('aria-expanded', 'false');
    }
    button.addEventListener('click', () => {
      const openRegion = regional && region.hidden;
      if (active !== topic) {
        selectTopic(topic);
        window.scrollTo(0, 0);
      }
      if (regional) setRegionOpen(openRegion);
    });
    filters.append(button);
  }
  const places = Object.entries(stateNames).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  places.splice(places.findIndex(([uf]) => uf === 'AC') + 1, 0, ['rio-branco', 'Rio Branco (AC)']);
  for (const [value, name] of places) {
    const label = node('label', name);
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = value;
    label.prepend(checkbox);
    states.append(label);
  }
  states.addEventListener('change', updateRegionFilter);
  clearStates.addEventListener('click', () => {
    states.querySelectorAll('input:checked').forEach(input => { input.checked = false; });
    updateRegionFilter();
    states.querySelector('input').focus({preventScroll: true});
  });
  document.addEventListener('click', event => {
    if (!region.hidden && !region.contains(event.target) && !regionButton.contains(event.target)) {
      setRegionOpen(false);
    }
  });
  document.addEventListener('keydown', event => {
    if (!region.hidden && event.key === 'Escape') {
      event.preventDefault();
      setRegionOpen(false, true);
    }
  });
  filters.addEventListener('scroll', () => {
    if (!region.hidden) positionRegion();
  }, {passive: true});
  window.addEventListener('resize', () => {
    if (!region.hidden) positionRegion();
  });
  search.addEventListener('input', () => {
    selectTopic(active);
    window.scrollTo(0, 0);
  });
  more.addEventListener('click', () => appendStories(true));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !more.hidden && document.activeElement !== more) appendStories();
    }, {rootMargin: '0px 0px 200px'});
    observer.observe(more);
  }
  selectTopic('Tudo');
}

document.querySelector('#open-sources').addEventListener('click', () => sourceDialog.showModal());

const retry = node('button', 'Tentar novamente', 'source-button');
retry.type = 'button';
retry.hidden = true;
retry.addEventListener('click', () => void loadNews());
status.after(retry);

async function loadNews() {
  if (loading) return;
  loading = true;
  retry.hidden = true;
  const request = new AbortController();
  const deadline = setTimeout(() => request.abort(), 15000);
  try {
    const response = await fetch('data/news.json', {cache: 'no-cache', signal: request.signal});
    if (!response.ok) throw new Error('Feed indisponível');
    const data = await response.json();
    if (edition && Date.parse(data.updatedAt) <= Date.parse(edition)) return;

    const updated = dates.format(new Date(data.updatedAt));
    const incoming = data.articles.filter(article => https(article.url)).map(article => ({
      ...article,
      searchText: normalized([
        article.title, article.summary, article.source, article.state,
        stateNames[article.state], ...article.tags
      ].filter(Boolean).join(' '))
    }));
    const sources = Object.values(data.sources).map(source => {
      const item = node('li', '');
      const link = node('a', source.name);
      link.href = https(source.url);
      item.append(link);
      return item;
    });
    const firstLoad = !edition;
    articles = incoming;
    edition = data.updatedAt;
    document.querySelector('#source-list').replaceChildren(...sources);
    document.querySelector('#edition').textContent = 'Atualizado em ' + updated + ' · horário do Acre';
    if (firstLoad) installFilters();
    else refreshStories();
  } catch {
    if (!edition) {
      status.textContent = 'As notícias estão indisponíveis no momento.';
      retry.hidden = false;
    }
  } finally {
    clearTimeout(deadline);
    loading = false;
  }
}

function checkVisibleFeed() {
  if (!document.hidden) void loadNews();
}

setInterval(checkVisibleFeed, refreshInterval);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void loadNews();
});
window.addEventListener('online', () => void loadNews());
void loadNews();
