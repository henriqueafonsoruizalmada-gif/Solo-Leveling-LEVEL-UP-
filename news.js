'use strict';

const topics = ['Tudo', 'Política nacional', 'Geopolítica', 'Acordos e tratados', 'Acre', 'Rio Branco', 'Outros estados'];
const stateNames = {AM: 'Amazonas', BA: 'Bahia', DF: 'Distrito Federal', PA: 'Pará', RO: 'Rondônia', SP: 'São Paulo'};
const dates = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Rio_Branco'});
const batchSize = 12;
const filters = document.querySelector('#filters');
const feed = document.querySelector('#feed');
const heading = document.querySelector('#heading');
const status = document.querySelector('#status');
const states = document.querySelector('#states');
const more = document.querySelector('#more');
const sourceDialog = document.querySelector('#sources');
let articles = [];
let matches = [];
let shown = 0;
let active = 'Tudo';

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

function story(article, first) {
  const card = document.createElement('article');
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
  body.append(node('p', [label, article.state].filter(Boolean).join(' · '), 'topic'));
  const title = node('h2', '');
  const link = node('a', article.title);
  link.href = https(article.url);
  title.append(link);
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
    button.setAttribute('aria-pressed', String(button.textContent === topic));
  }
  heading.textContent = topic === 'Tudo' ? 'Últimas notícias' : topic;
  document.querySelector('#region').hidden = !regional;
  matches = articles.filter(article => (topic === 'Tudo' || article.tags.includes(topic)) &&
    (!regional || !states.value || article.state === states.value));
  shown = 0;
  feed.replaceChildren();
  status.textContent = matches.length ? '' : 'Nenhuma notícia disponível nesta editoria.';
  appendStories();
}

function installFilters() {
  for (const topic of topics) {
    const button = node('button', topic);
    button.type = 'button';
    button.addEventListener('click', () => {
      selectTopic(topic);
      window.scrollTo(0, 0);
    });
    filters.append(button);
  }
  const regions = [...new Set(articles.filter(item => item.tags.includes('Outros estados')).map(item => item.state))].sort();
  for (const region of regions) {
    states.add(new Option(stateNames[region] || region, region));
  }
  states.addEventListener('change', () => selectTopic(active));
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

async function loadNews() {
  try {
    const response = await fetch('data/news.json');
    if (!response.ok) throw new Error('Feed indisponível');
    const data = await response.json();
    articles = data.articles.filter(article => https(article.url));
    for (const source of Object.values(data.sources)) {
      const item = node('li', '');
      const link = node('a', source.name);
      link.href = https(source.url);
      item.append(link);
      document.querySelector('#source-list').append(item);
    }
    document.querySelector('#edition').textContent = 'Atualizado em ' + dates.format(new Date(data.updatedAt)) + ' · horário do Acre';
    installFilters();
  } catch {
    status.textContent = 'As notícias estão indisponíveis no momento.';
    const retry = node('button', 'Tentar novamente', 'source-button');
    retry.type = 'button';
    retry.addEventListener('click', () => {
      retry.remove();
      status.textContent = 'Carregando notícias…';
      void loadNews();
    }, {once: true});
    status.after(retry);
  }
}

void loadNews();
