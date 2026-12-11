'use strict';

const query = document.querySelector('#query');
const tabs = document.querySelector('#tabs');
const region = document.querySelector('#region');
const state = document.querySelector('#state');
const city = document.querySelector('#city');
const feed = document.querySelector('#feed');
const status = document.querySelector('#status');
const edition = document.querySelector('#edition');
const more = document.querySelector('#more');
const template = document.querySelector('#contest-card');
const dialog = document.querySelector('#contest-dialog');
const readMore = document.querySelector('#read-more');
const contestDetails = document.querySelector('#contest-details');
const dateFormat = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo'});
const dayFormat = new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Sao_Paulo'});
const batchSize = 18;
const refreshInterval = 5 * 60 * 1000;
const tabQueries = new Map();
const cardEntries = new WeakMap();
let sphere = '';
let geography = {};
let municipalities = {};
let entries = [];
let matches = [];
let shown = 0;
let lastEdition = '';
let loading = false;

function normalize(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}

const contestImageBySphere = {Federal: 'federal', Estadual: 'estadual', Distrital: 'estadual', Municipal: 'municipal'};
const contestImageByArea = [
  ['saude', /\b(?:saude|hospital(?:ar|ares)?|enfermagem|enfermeir[oa]s?|fonoaudiolog[oa]s?|medic[oa]s?|medicina|odontolog[oa]s?|dentistas?|farmaceutic[oa]s?)\b/],
  ['seguranca', /\b(?:policia(?:l|is)?|bombeir[oa]s?|guarda civil|guarda municipal|agente penitenciario|sistema prisional)\b/],
  ['educacao', /\b(?:educacao|educador(?:a|es|as)?|ensino publico|escolares?|professor(?:a|es|as)?|docente|pedagog[oa]s?|pedagogia|universidade|instituto federal)\b/],
  ['justica', /\b(?:tribunal|defensoria|ministerio publico|judiciari[oa]|judicial|magistratura|promotor de justica)\b/]
];

function contestImage(entry) {
  const institution = normalize([entry.organization, entry.title].filter(Boolean).join(' '));
  const roles = normalize(entry.roles || '');
  const area = contestImageByArea.find(([, pattern]) => pattern.test(institution)) ||
    contestImageByArea.find(([, pattern]) => pattern.test(roles));
  return `images/${area?.[0] || contestImageBySphere[entry.sphere] || 'geral'}.webp`;
}

function make(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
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

function locations(entry) {
  return entry.locations?.length ? entry.locations : entry.uf ? [entry.uf] : [];
}

function locationLabel(entry) {
  const ufs = locations(entry);
  const stateLabel = ufs.map(uf => geography[uf]?.name || uf).join(', ');
  const regionLabel = [...new Set(ufs.map(uf => geography[uf]?.region).filter(Boolean))].join(', ');
  return [entry.sphere || 'Esfera não informada', entry.city, stateLabel, regionLabel].filter(Boolean).join(' · ');
}

function deadlineLabel(entry) {
  if (entry.deadlineDate && entry.deadline === entry.deadlineDate.split('-').reverse().join('/')) {
    return 'Inscrições até ' + entry.deadline;
  }
  return entry.deadline || '';
}

function facts(id, pairs) {
  const list = document.querySelector(id);
  const fields = pairs.filter(([, value]) => value).flatMap(([label, value]) => [make('dt', label), make('dd', value)]);
  list.replaceChildren(...fields);
  list.hidden = !fields.length;
  return fields.length;
}

function openContest(entry) {
  document.querySelector('#contest-title').textContent = entry.title;
  document.querySelector('#contest-location').textContent = locationLabel(entry);
  const figure = document.querySelector('#contest-figure');
  const image = figure.querySelector('img');
  image.onerror = () => { figure.hidden = true; };
  figure.hidden = false;
  image.src = contestImage(entry);
  const brief = document.querySelector('#contest-brief');
  brief.textContent = entry.brief || '';
  brief.hidden = !entry.brief;
  facts('#contest-highlight', [
    ['Órgão', entry.organization], ['Vagas e salário', entry.facts], ['Inscrições', deadlineLabel(entry)]
  ]);
  const count = facts('#contest-facts', [
    ['Cargos', entry.roles], ['Escolaridade', entry.education],
    ['Municípios', entry.cities?.join(', ') || entry.city], ['Banca', entry.board],
    ['Taxa', entry.fee], ['Provas', entry.exam],
    ['Notícia publicada', entry.publishedAt ? dateFormat.format(new Date(entry.publishedAt)) : '']
  ]);
  contestDetails.hidden = true;
  readMore.hidden = !count;
  readMore.setAttribute('aria-expanded', 'false');

  const links = [...(entry.links || []), ...(entry.publicLinks || [])].filter(link => https(link.url));
  const officialUrl = https(entry.officialUrl) || https(links.find(link => link.kind === 'official')?.url);
  const official = document.querySelector('#official-link');
  official.hidden = !officialUrl;
  if (officialUrl) official.href = officialUrl;
  const source = document.querySelector('#source-link');
  source.href = https(entry.url);

  const notices = links.filter(link => link.kind === 'notice');
  const targets = notices.length ? notices : [{label: 'Consultar editais na fonte', url: entry.url + '#links'}];
  document.querySelector('#notice-links').replaceChildren(...targets.map(item => {
    const link = make('a', item.label + ' ↗');
    link.href = https(item.url);
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    return link;
  }));
  const note = document.querySelector('#notice-note');
  note.textContent = 'Os documentos disponibilizados pelo veículo podem estar na página original do anúncio.';
  note.hidden = Boolean(notices.length);
  dialog.showModal();
  dialog.scrollTop = 0;
}

readMore.addEventListener('click', () => {
  contestDetails.hidden = false;
  readMore.setAttribute('aria-expanded', 'true');
  readMore.hidden = true;
  contestDetails.focus();
});

function contestCard(entry) {
  const card = template.content.firstElementChild.cloneNode(true);
  cardEntries.set(card, entry);
  const image = card.querySelector('.contest-image');
  image.addEventListener('error', () => { image.hidden = true; }, {once: true});
  image.src = contestImage(entry);
  card.querySelector('.topic').textContent = locationLabel(entry);
  const headline = card.querySelector('.headline');
  headline.textContent = entry.title;
  headline.addEventListener('click', () => openContest(entry));
  card.addEventListener('click', event => {
    if (!event.target.closest('button') && !window.getSelection()?.toString()) openContest(entry);
  });
  const summary = card.querySelector('.summary');
  summary.textContent = [entry.organization, entry.facts].filter(Boolean).join(' · ');
  summary.hidden = !summary.textContent;
  const deadline = card.querySelector('.deadline');
  deadline.textContent = deadlineLabel(entry);
  deadline.hidden = !deadline.textContent;
  return card;
}

function appendBatch() {
  const batch = matches.slice(shown, shown + batchSize);
  for (const entry of batch) feed.append(contestCard(entry));
  shown += batch.length;
  more.hidden = shown >= matches.length;
}

function replaceOptions(select, label, options) {
  const selected = select.value;
  select.replaceChildren(new Option(label, ''), ...options.map(([value, name]) => new Option(name, value)));
  select.value = options.some(([value]) => value === selected) ? selected : '';
}

function selectGeography() {
  const regions = [...new Set(Object.values(geography).map(area => area.region))].sort();
  replaceOptions(region, 'Todas', regions.map(name => [name, name]));
  const areas = Object.entries(geography).filter(([, area]) => !region.value || area.region === region.value)
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, 'pt-BR'));
  replaceOptions(state, 'Todos', areas.map(([uf, area]) => [uf, area.name]));
  const options = areas.filter(([uf]) => !state.value || state.value === uf)
    .flatMap(([uf]) => (municipalities[uf] || []).map(name => [`${uf}:${name}`, state.value ? name : `${name} (${uf})`]))
    .sort(([, a], [, b]) => a.localeCompare(b, 'pt-BR'));
  replaceOptions(city, 'Todos', options);
}

function matchingEntries() {
  const terms = normalize(query.value).trim().split(/\s+/).filter(Boolean);
  const today = dayFormat.format(new Date());
  return entries.filter(entry =>
    (!entry.deadlineDate || entry.deadlineDate >= today) &&
    (!sphere || entry.sphere === sphere) &&
    (!state.value || locations(entry).includes(state.value)) &&
    (!region.value || locations(entry).some(uf => geography[uf]?.region === region.value)) &&
    (!city.value || entry.cityKeys.includes(city.value)) &&
    terms.every(term => entry.search.includes(term)));
}

function updateCount() {
  status.textContent = matches.length === 1 ? '1 concurso encontrado' : `${matches.length} concursos encontrados`;
}

function filter() {
  if (!lastEdition) return;
  matches = matchingEntries();
  shown = 0;
  feed.replaceChildren();
  updateCount();
  appendBatch();
}

function refreshCards() {
  const old = new Map([...feed.children].map(card => [cardEntries.get(card).url, card]));
  matches = matchingEntries();
  let last = matches.length - 1;
  while (last >= 0 && !old.has(matches[last].url)) last--;
  shown = Math.min(matches.length, Math.max(batchSize, shown, last + 1));
  const keep = new Set();
  let cursor = feed.firstElementChild;
  for (const entry of matches.slice(0, shown)) {
    const current = old.get(entry.url);
    const card = current && JSON.stringify(cardEntries.get(current)) === JSON.stringify(entry) ? current : contestCard(entry);
    keep.add(card);
    if (card !== cursor) feed.insertBefore(card, cursor);
    if (current && current !== card && current.contains(document.activeElement)) {
      card.querySelector('.headline').focus({preventScroll: true});
    }
    cursor = card.nextElementSibling;
  }
  for (const card of old.values()) if (!keep.has(card)) card.remove();
  more.hidden = shown >= matches.length;
  updateCount();
}

async function load() {
  if (loading) return;
  loading = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('data/concursos.json', {cache: 'no-cache', signal: controller.signal});
    if (!response.ok) throw new Error('Catálogo indisponível');
    const data = await response.json();
    if (lastEdition && data.updatedAt <= lastEdition) return;
    const first = !lastEdition;
    const geographyChanged = first || JSON.stringify(geography) !== JSON.stringify(data.states) ||
      JSON.stringify(municipalities) !== JSON.stringify(data.municipalities || {});
    geography = data.states;
    municipalities = data.municipalities || {};
    entries = data.entries.filter(entry => https(entry.url)).map(entry => {
      const names = [...new Set([entry.city, ...(entry.cities || [])].filter(Boolean))];
      const ufs = locations(entry);
      return {
        ...entry,
        cityKeys: names.flatMap(name => ufs.filter(uf => municipalities[uf]?.includes(name)).map(uf => `${uf}:${name}`)),
        search: normalize([entry.title, entry.organization, entry.sphere, entry.roles, entry.education,
          ...names, ...ufs.flatMap(uf => [uf, geography[uf]?.name, geography[uf]?.region])].filter(Boolean).join(' '))
      };
    });
    if (geographyChanged) selectGeography();
    lastEdition = data.updatedAt;
    edition.textContent = 'Coleta de ' + dateFormat.format(new Date(lastEdition));
    if (first) filter();
    else refreshCards();
  } catch {
    if (!lastEdition) status.textContent = 'Catálogo indisponível. Uma nova tentativa será feita automaticamente.';
  } finally {
    clearTimeout(timeout);
    loading = false;
  }
}

document.querySelector('.filters').addEventListener('submit', event => event.preventDefault());
query.addEventListener('input', () => {
  tabQueries.set(sphere, query.value);
  filter();
});
tabs.addEventListener('click', event => {
  const button = event.target.closest('[data-sphere]');
  if (!button || button.dataset.sphere === sphere) return;
  sphere = button.dataset.sphere;
  document.querySelector('#heading').textContent = sphere ? `Concursos · ${sphere}` : 'Concursos públicos';
  for (const tab of tabs.querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab === button));
  query.value = tabQueries.get(sphere) || '';
  filter();
  window.scrollTo(0, 0);
});
for (const select of [region, state]) select.addEventListener('change', () => {
  selectGeography();
  filter();
});
city.addEventListener('change', filter);
more.addEventListener('click', () => {
  const firstNew = shown;
  appendBatch();
  feed.children[firstNew]?.querySelector('.headline')?.focus({preventScroll: true});
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !more.hidden && document.activeElement !== more) appendBatch();
  }, {rootMargin: '0px 0px 200px'}).observe(more);
}

function refreshWhenVisible() {
  if (!document.hidden) void load();
}
setInterval(refreshWhenVisible, refreshInterval);
document.addEventListener('visibilitychange', refreshWhenVisible);
window.addEventListener('online', refreshWhenVisible);
void load();
