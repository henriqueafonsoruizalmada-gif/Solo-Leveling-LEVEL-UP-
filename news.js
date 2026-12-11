'use strict';

const regionalTopic = 'regional';
const topics = ['Tudo', 'Política nacional', 'Geopolítica', 'Acordos e tratados', 'Leis e Propostas', regionalTopic];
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
const legislativeTopic = 'Leis e Propostas';
const newsPanel = document.querySelector('#news-panel');
const legislationPanel = document.querySelector('#legislation-panel');
const legislationFeed = document.querySelector('#legislation-feed');
const legislationStatus = document.querySelector('#legislation-status');
const legislationMore = document.querySelector('#legislation-more');
const legislationKinds = {
  PEC: 'PEC', EMC: 'Emenda constitucional', PL: 'Projeto de lei', PLP: 'Projeto de lei complementar',
  LEI: 'Lei', LCP: 'Lei complementar', MPV: 'Medida provisória', PDL: 'Projeto de decreto legislativo',
  DLG: 'Decreto legislativo', DEC: 'Decreto', VET: 'Veto', RES: 'Resolução'
};
let legislationEdition;
let legislationEntries = [];
let legislationLimit = batchSize;
let legislationLoading = false;
const refreshInterval = 5 * 60 * 1000;
const filters = document.querySelector('#filters');
const feed = document.querySelector('#feed');
const heading = document.querySelector('#heading');
const status = document.querySelector('#status');
const localities = {...stateNames, 'rio-branco': 'Rio Branco (AC)'};
const queryByTopic = new Map();
let selectedLocality = 'AC';
try {
  const saved = localStorage.getItem('logos-locality');
  if (Object.hasOwn(localities, saved)) selectedLocality = saved;
} catch {
  // The selector remains usable without local storage.
}
let regionButton;
const more = document.querySelector('#more');
const search = document.querySelector('#news-search');
const storyDialog = document.querySelector('#story-dialog');
const storyPhoto = document.querySelector('#story-photo');
const storyText = document.querySelector('#story-text');
const storyMedia = document.querySelector('#story-media');
const expandStory = document.querySelector('#story-expand');
const readingNote = document.querySelector('#story-reading-note');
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
  if (video.kind === 'external') return null;
  const direct = video.kind === 'file';
  if (!direct && !(video.kind === 'embed' && parsed.hostname === 'www.youtube-nocookie.com' &&
    /^\/embed\/[\w-]{11}$/.test(parsed.pathname))) return null;

  const player = node('div', '', 'story-video');
  const button = node('button', article.videos.length > 1 ? `Reproduzir vídeo ${index + 1}` : 'Reproduzir vídeo', 'source-button');
  button.type = 'button';
  player.append(button);
  button.addEventListener('click', () => {
    const media = document.createElement(direct ? 'video' : 'iframe');
    if (!direct) parsed.searchParams.set('autoplay', '1');
    media.src = parsed.href;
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
      media.allow = 'autoplay; encrypted-media; picture-in-picture';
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
  readingNote.hidden = Boolean(body.length);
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
  if (players.length < (article.videos || []).length) {
    players.push(node('p', 'Vídeo vinculado disponível no site da fonte.', 'summary'));
  }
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
  const label = active === 'Tudo' ? article.tags[0] : active === regionalTopic ? localities[selectedLocality] : active;
  const videos = article.videos || [];
  const videoLabel = videos.some(video => video.kind === 'file' || video.kind === 'embed')
    ? 'Vídeo'
    : videos.length ? 'Vídeo na fonte' : '';
  body.append(node('p', [label, article.state, videoLabel].filter(Boolean).join(' · '), 'topic'));
  const title = node('h2', '');
  const headline = node('button', article.title, 'story-headline');
  headline.type = 'button';
  headline.setAttribute('aria-haspopup', 'dialog');
  headline.addEventListener('click', () => openStory(article));
  title.append(headline);
  card.addEventListener('click', event => {
    if (!event.target.closest('button') && !window.getSelection()?.toString()) openStory(article);
  });
  body.append(title);
  if (article.summary && article.summary !== article.title) {
    body.append(node('p', article.summary, 'summary'));
  }
  card.append(body);
  return card;
}

function appendStories(moveFocus = false) {
  const next = matches.slice(shown, shown + batchSize);
  const cards = next.map((article, index) => story(article, !shown && !index));
  feed.append(...cards);
  shown += cards.length;
  if (moveFocus) cards[0]?.querySelector('.story-headline')?.focus({preventScroll: true});
  more.hidden = shown >= matches.length;
}

function legislativeDate(value) {
  return value ? value.split('-').reverse().join('/') : '';
}

function legislativeLinks(entry) {
  const links = node('div', '', 'legislation-links');
  for (const [label, value] of [
    ['Ficha oficial', entry.url], ['Texto oficial', entry.textUrl], ['Ver no DOU', entry.officialGazette]
  ]) {
    const url = https(value);
    if (!url) continue;
    const link = node('a', label + ' ↗', 'original');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    links.append(link);
  }
  return links;
}

function legislativeCard(entry) {
  const card = node('article', '', 'card-body legislation-card');
  const metadata = [legislationKinds[entry.kind], entry.source].filter(Boolean).join(' · ');
  card.append(node('p', metadata, 'topic'), node('h2', entry.title));
  card.append(node('p', entry.status, 'legislation-state'));
  if (entry.summary) card.append(node('p', entry.summary, 'summary'));
  const detail = document.createElement('details');
  detail.append(node('summary', 'Datas e fontes oficiais'));
  const facts = document.createElement('dl');
  for (const [label, value] of [
    ['Apresentação', legislativeDate(entry.presented)], ['Última situação', legislativeDate(entry.statusDate)],
    ['Órgão', entry.organ], ['Assinatura ou promulgação', legislativeDate(entry.signed)],
    ['Publicação no DOU', legislativeDate(entry.published)]
  ]) {
    if (value) facts.append(node('dt', label), node('dd', value));
  }
  if (facts.children.length) detail.append(facts);
  if (entry.movement) detail.append(node('p', entry.movement, 'summary'));
  if (entry.group === 'norm') {
    if (entry.effectiveText?.length) {
      detail.append(node('h3', 'Vigência no texto oficial'));
      for (const clause of entry.effectiveText) detail.append(node('p', clause, 'summary'));
    } else {
      detail.append(node('p', 'Consulte o texto oficial para verificar a vigência.', 'summary'));
    }
  }
  detail.append(legislativeLinks(entry));
  card.append(detail);
  return card;
}

function showLegislation(reset = false) {
  if (reset) legislationLimit = batchSize;
  const terms = normalized(search.value).split(/\s+/).filter(Boolean);
  const matches = legislationEntries.filter(entry => terms.every(term => entry.searchText.includes(term)));
  legislationStatus.textContent = legislationEdition
    ? `${matches.length} ${matches.length === 1 ? 'registro' : 'registros'} · Atualizado em ${dates.format(new Date(legislationEdition))} (horário do Acre)`
    : 'Carregando registros oficiais…';
  // Preserve opened details and focus when loading the next batch or refreshing.
  const previousCards = [...legislationFeed.children];
  const existing = new Map(previousCards.map(card => [card.dataset.id, card]));
  let cursor = legislationFeed.firstElementChild;
  const kept = new Set();
  for (const entry of matches.slice(0, legislationLimit)) {
    const card = existing.get(entry.id) || legislativeCard(entry);
    if (!card.dataset.id) card.dataset.id = entry.id;
    kept.add(card);
    if (card !== cursor) legislationFeed.insertBefore(card, cursor);
    cursor = card.nextElementSibling;
  }
  for (const card of previousCards) if (!kept.has(card)) card.remove();
  legislationMore.hidden = matches.length <= legislationLimit;
}

async function loadLegislation() {
  if (legislationLoading) return;
  legislationLoading = true;
  const request = new AbortController();
  const deadline = setTimeout(() => request.abort(), 12000);
  try {
    const response = await fetch('data/legislation.json', {cache: 'no-cache', signal: request.signal});
    if (!response.ok) throw new Error('Registros indisponíveis');
    const data = await response.json();
    if (!Array.isArray(data.entries) || (legislationEdition && data.updatedAt <= legislationEdition)) return;
    const old = new Map(legislationEntries.map(entry => [entry.id, entry]));
    legislationEntries = data.entries.filter(entry => https(entry.url)).map(entry => ({
      ...entry,
      searchText: normalized([
        entry.title, entry.kind, legislationKinds[entry.kind], entry.status, entry.summary, entry.source
      ].filter(Boolean).join(' '))
    }));
    const next = new Map(legislationEntries.map(entry => [entry.id, entry]));
    for (const card of legislationFeed.children) {
      if (JSON.stringify(old.get(card.dataset.id)) !== JSON.stringify(next.get(card.dataset.id))) {
        delete card.dataset.id;
      }
    }
    legislationEdition = data.updatedAt;
    showLegislation();
  } catch {
    if (!legislationEdition) legislationStatus.textContent = 'Registros indisponíveis. A próxima atualização tentará novamente.';
  } finally {
    clearTimeout(deadline);
    legislationLoading = false;
  }
}

legislationMore.addEventListener('click', () => {
  legislationLimit += batchSize;
  showLegislation();
});

function searchKey(topic) {
  return topic === 'Tudo' || topic === legislativeTopic ? topic : `${topic}:${selectedLocality}`;
}

function selectTopic(topic) {
  active = topic;
  search.value = queryByTopic.get(searchKey(topic)) || '';
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
  }
  heading.textContent = topic === 'Tudo' ? 'Últimas notícias' : topic === regionalTopic ? localities[selectedLocality] : topic;
  const legislative = topic === legislativeTopic;
  newsPanel.hidden = legislative;
  legislationPanel.hidden = !legislative;
  document.querySelector('#edition').hidden = legislative;
  const searchLabel = legislative ? 'Pesquisar leis e propostas'
    : topic === 'Tudo' ? 'Pesquisar todas as notícias'
    : topic === regionalTopic ? `Pesquisar notícias de ${localities[selectedLocality]}`
    : `Pesquisar em ${topic} · ${localities[selectedLocality]}`;
  search.placeholder = searchLabel;
  search.setAttribute('aria-label', searchLabel);
  if (legislative) {
    showLegislation(true);
    void loadLegislation();
  } else {
    resetStories();
  }
}

function resetStories() {
  feed.replaceChildren();
  shown = 0;
  filterStories();
  appendStories();
}

const regionalTopics = {
  'Política nacional': /\b(?:eleicao|eleicoes|eleitoral|congresso nacional|camara dos deputados|deputad[oa]s? federais?|deputad[oa] federal|senador(?:a|es|as)?|governo federal|presidencia da republica|supremo tribunal federal|stf|tse|assembleia legislativa)\b/,
  'Geopolítica': /\b(?:geopolitic\w*|relacoes internacionais|diplomaci\w*|acordo bilateral|fronteira internacional|mercosul|uniao europeia|onu|otan|comercio exterior)\b/,
  'Acordos e tratados': /\b(?:tratado internacional|acordo bilateral|acordo internacional|acordo comercial|acordo de cooperacao internacional|acordo de livre comercio)\b/
};

function matchesLocality(article) {
  if (selectedLocality === 'rio-branco') {
    return article.state === 'AC' && article.tags.includes('Rio Branco');
  }
  if (article.state) return article.state === selectedLocality;
  // For national sources, require an explicit reference to the selected state.
  const place = normalized(stateNames[selectedLocality]);
  const text = normalized([article.title, article.summary].filter(Boolean).join(' '));
  return new RegExp(`\\b(?:estado (?:d[oa] )?${place}|governo (?:d[oa] )${place}|assembleia legislativa (?:d[oa] )${place})\\b`).test(text);
}

function filterStories() {
  const terms = normalized(search.value).split(/\s+/).filter(Boolean);
  matches = articles.filter(article => {
    const matchesTopic = active === 'Tudo' || (matchesLocality(article) &&
      (active === regionalTopic || article.tags.includes(active) ||
        regionalTopics[active]?.test(normalized([article.title, article.summary].filter(Boolean).join(' ')))));
    return matchesTopic && terms.every(term => article.searchText.includes(term));
  });
  status.textContent = terms.length
    ? (matches.length === 1 ? '1 notícia encontrada' : `${matches.length} notícias encontradas`)
    : matches.length ? '' : active === 'Tudo' ? 'Nenhuma notícia disponível.'
      : `Nenhuma notícia desta editoria para ${localities[selectedLocality]}.`;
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
      const focused = card.contains(document.activeElement);
      card.replaceWith(replacement);
      if (card === cursor) cursor = replacement;
      if (focused) replacement.querySelector('.story-headline').focus({preventScroll: true});
      card = replacement;
    }
    card ||= story(article, !cursor && !feed.firstElementChild);
    if (card !== cursor) feed.insertBefore(card, cursor);
    cursor = card.nextElementSibling;
  }
  more.hidden = shown >= matches.length;
}

function installFilters() {
  for (const topic of topics) {
    const regional = topic === regionalTopic;
    const button = node('button', regional ? localities[selectedLocality] : topic);
    button.type = 'button';
    button.dataset.topic = topic;
    button.addEventListener('click', () => {
      if (active !== topic) {
        selectTopic(topic);
        window.scrollTo(0, 0);
      }
    });
    if (!regional) {
      filters.append(button);
      continue;
    }
    regionButton = button;
    const choice = document.createElement('select');
    choice.id = 'state-select';
    choice.setAttribute('aria-label', 'Escolher estado ou cidade');
    const places = Object.entries(stateNames).sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    places.splice(places.findIndex(([uf]) => uf === 'AC') + 1, 0, ['rio-branco', localities['rio-branco']]);
    for (const [value, name] of places) choice.add(new Option(name, value));
    choice.value = selectedLocality;
    const arrow = node('span', '⌄', 'state-arrow');
    arrow.setAttribute('aria-hidden', 'true');
    const wrapper = node('div', '', 'state-tab');
    wrapper.append(button, arrow, choice);
    filters.append(wrapper);
    choice.addEventListener('change', () => {
      selectedLocality = choice.value;
      regionButton.textContent = localities[selectedLocality];
      try {
        localStorage.setItem('logos-locality', selectedLocality);
      } catch {
        // Keeping the current selection is enough if storage is disabled.
      }
      if (active !== 'Tudo' && active !== legislativeTopic && active !== regionalTopic) {
        selectTopic(active);
      } else {
        selectTopic(regionalTopic);
      }
      window.scrollTo(0, 0);
    });
  }
  search.addEventListener('input', () => {
    queryByTopic.set(searchKey(active), search.value);
    if (active === legislativeTopic) showLegislation(true);
    else resetStories();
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
    articles = incoming;
    edition = data.updatedAt;
    document.querySelector('#source-list').replaceChildren(...sources);
    document.querySelector('#edition').textContent = 'Atualizado em ' + updated + ' · horário do Acre';
    if (active !== legislativeTopic) refreshStories();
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
  if (!document.hidden) {
    void loadNews();
    if (active === legislativeTopic) void loadLegislation();
  }
}

setInterval(checkVisibleFeed, refreshInterval);
document.addEventListener('visibilitychange', checkVisibleFeed);
window.addEventListener('online', checkVisibleFeed);
installFilters();
status.textContent = 'Carregando notícias…';
void loadNews();
