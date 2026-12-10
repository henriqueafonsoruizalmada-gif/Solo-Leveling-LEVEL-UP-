const libraryCopy = {
  'Autor':'Author', 'Primeira publicação':'First published', 'Ano não informado':'Year unavailable',
  'Capítulos':'Chapters', 'Páginas':'Pages', 'Páginas no app':'Pages in the app',
  'Não informado':'Not listed', 'Consultando edição…':'Checking edition…',
  'Edição de referência':'Reference edition', 'Publicação da edição':'Edition publication',
  'A edição digital não tem uma paginação fixa. O total exibido refere-se à edição indicada.':'The digital edition has no fixed pagination. The page count refers to the edition shown.',
  'Catálogo': 'Catalog', 'Edições ATHENAEUM': 'ATHENAEUM Editions',
  'Pesquisar por título, autor ou categoria': 'Search by title, author or category',
  'Carregando catálogo…': 'Loading catalog…', 'Voltar às categorias': 'Back to categories',
  'Ver todos': 'See all', 'Mostrar mais': 'Show more', 'Resultados da busca': 'Search results',
  'Nenhum livro encontrado.': 'No books found.', 'livros': 'books', 'livro': 'book',
  'Sinopse': 'Synopsis', 'Categoria': 'Category', 'Subcategoria': 'Subcategory',
  'Dificuldade': 'Difficulty', 'Progresso de leitura': 'Reading progress',
  'Iniciar leitura': 'Start reading', 'Continuar leitura': 'Continue reading',
  'Capa indisponível': 'Cover unavailable', 'Créditos e edição na Open Library': 'Credits and edition at Open Library',
  'Este registro inclui a sinopse. O texto integral não está disponível no app.': 'This record includes the synopsis. The full text is unavailable in the app.',
  'Não foi possível carregar o catálogo.': 'Could not load the catalog.',
  'Não foi possível carregar o texto.': 'Could not load the text.',
  'Tentar novamente': 'Try again', 'Carregando texto…': 'Loading text…',
  'Texto integral e informações da edição': 'Full text and edition information',
  'Estratégia':'Strategy', 'Psicologia':'Psychology', 'Literatura':'Literature',
  'Religião e teologia':'Religion and theology',
  'Introdutório':'Introductory', 'Intermediário':'Intermediate', 'Avançado':'Advanced'
};
const lt = key => language === 'en' ? libraryCopy[key] ?? tr(key) : key;
const htmlEntities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const htmlText = value => String(value).replace(/[&<>"']/g, char => htmlEntities[char]);
const normalized = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const progressKey = 'athenaeum-catalog-progress-v1';
const shelfBookLimit = 8;
const resultPageSize = 24;
let libraryData;
let librarySearchIndex;
let catalogTitles;
let libraryRequest;
let catalogDetail;
let catalogReader;
let categoryFilter;
let searchTerm = '';
let visibleResults = resultPageSize;

function readingRecord(id) {
  try { return JSON.parse(localStorage.getItem(progressKey) || '{}')[id]; }
  catch { return undefined; }
}

function saveCatalogPosition(pagesSeen) {
  const {book, pages} = catalogReader;
  const record = readingRecord(book.id);
  try {
    const progress = JSON.parse(localStorage.getItem(progressKey) || '{}');
    progress[book.id] = {
      page: pos,
      furthest: Math.max(record?.furthest || 0, pagesSeen),
      total: pages.length
    };
    localStorage.setItem(progressKey, JSON.stringify(progress));
  } catch {}
}

function categoryName(category) {
  return language === 'en' ? category.en : category.name;
}

function coverImage(book, large = false) {
  const source = `catalog/covers/${book.cover}.webp`;
  return `<div class="catalog-cover"><img src="${source}" loading="${large ? 'eager' : 'lazy'}" decoding="async" width="160" height="240" alt=""><span hidden>${lt('Capa indisponível')}</span></div>`;
}

function catalogTitle(book) {
  const titles = catalogTitles?.[book.id];
  return (language === 'en' ? titles?.en : titles?.pt) || book.title;
}

function catalogCard(book) {
  return `<button type="button" class="catalog-card" data-book="${book.id}">
    ${coverImage(book)}<strong>${htmlText(catalogTitle(book))}</strong><small>${htmlText(book.author)}</small>
  </button>`;
}

function indexTitle(book, titles, context = []) {
  const keys = titles.filter(Boolean).map(normalized);
  return {book, keys, text: [...keys, normalized([book.author, ...context].join(' '))].join(' ')};
}

function findTitles(entries, query) {
  const terms = query.split(' ');
  const exact = [];
  const partial = [];
  for (const entry of entries) {
    if (entry.keys.includes(query)) exact.push(entry.book);
    else if (terms.every(term => entry.text.includes(term))) partial.push(entry.book);
  }
  return [...exact, ...partial];
}

async function fetchLibraryJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw Error(response.status);
  return response.json();
}

function renderLibrary() {
  shelfObserver.disconnect();
  main.innerHTML = `<h2>${tr('Biblioteca Imperial')}</h2>
    <label class="catalog-search"><span>${lt('Pesquisar por título, autor ou categoria')}</span>
      <input type="search" id="catalog-query" value="${htmlText(searchTerm)}" autocomplete="off">
    </label>
    <div id="catalog-results"></div>`;
  const query = document.getElementById('catalog-query');
  query.addEventListener('input', () => {
    searchTerm = query.value;
    categoryFilter = undefined;
    visibleResults = resultPageSize;
    if (libraryData) renderCatalogResults();
  });
  if (libraryData) { renderCatalogResults(); return; }
  const results = document.getElementById('catalog-results');
  results.innerHTML = `<p role="status">${lt('Carregando catálogo…')}</p>`;
  libraryRequest ||= Promise.all([
    fetchLibraryJSON('catalog/index.json'),
    fetchLibraryJSON('catalog/titles.json')
  ]).then(([data, titles]) => {
    catalogTitles = titles;
    librarySearchIndex = data.flatMap(category => category.books.map(book => {
      const entry = titles[book.id] || {};
      return indexTitle(book, [book.title, entry.pt, entry.en, ...(entry.aliases || [])],
        [category.name, category.en, book.topic, book.topicEn]);
    }));
    libraryData = data;
  }).catch(error => {
    libraryRequest = undefined;
    throw error;
  });
  libraryRequest.then(() => {
    if (results.isConnected) renderCatalogResults();
  }).catch(() => {
    if (!results.isConnected) return;
    results.innerHTML = `<p role="status">${lt('Não foi possível carregar o catálogo.')}</p><button type="button">${lt('Tentar novamente')}</button>`;
    results.querySelector('button').onclick = renderLibrary;
  });
}

function renderCatalogResults() {
  const results = document.getElementById('catalog-results');
  const query = normalized(searchTerm);
  if (query || categoryFilter) {
    const group = libraryData.find(category => category.id === categoryFilter);
    const matches = group?.books || findTitles(librarySearchIndex, query);
    const editions = group ? [] : findTitles(books.map(book =>
      indexTitle(book, [book.title, en[book.title]], [en[book.author]])), query);
    const total = matches.length + editions.length;
    results.innerHTML = `<button type="button" data-library-back>${lt('Voltar às categorias')}</button>
      <h3>${group ? categoryName(group) : lt('Resultados da busca')}</h3>
      <p role="status">${total ? total + ' ' + lt(total === 1 ? 'livro' : 'livros') : lt('Nenhum livro encontrado.')}</p>
      <div class="catalog-grid">${matches.slice(0,visibleResults).map(catalogCard).join('')}</div>
      ${visibleResults < matches.length ? `<button type="button" data-library-more>${lt('Mostrar mais')}</button>` : ''}
      ${editions.length ? shelf(lt('Edições ATHENAEUM'), editions.map(bookCard).join(''), 'book-track') : ''}`;
    const more = results.querySelector('[data-library-more]');
    if (more) more.onclick = () => {
      visibleResults += resultPageSize;
      renderCatalogResults();
      results.querySelectorAll('.catalog-card')[visibleResults-resultPageSize]?.focus({preventScroll:true});
    };
    results.querySelector('[data-library-back]').onclick = () => {
      categoryFilter = undefined;
      searchTerm = '';
      document.getElementById('catalog-query').value = '';
      renderCatalogResults();
      document.getElementById('catalog-query').focus();
    };
  } else {
    results.innerHTML = libraryData.map(category =>
      shelf(categoryName(category), category.books.slice(0,shelfBookLimit).map(catalogCard).join(''), 'catalog-track',
        `<button type="button" class="catalog-all" data-category="${category.id}">${lt('Ver todos')}</button>`)
    ).join('') + shelf(lt('Edições ATHENAEUM'), books.map(bookCard).join(''), 'book-track');
    for (const button of results.querySelectorAll('[data-category]')) button.onclick = () => {
      categoryFilter = button.dataset.category;
      visibleResults = resultPageSize;
      renderCatalogResults();
      results.querySelector('[data-library-back]').focus();
    };
  }
  bindShelves();
}

main.addEventListener('error', event => {
  if (!event.target.matches('.catalog-cover img')) return;
  event.target.hidden = true;
  event.target.nextElementSibling.hidden = false;
}, true);

main.addEventListener('click', event => {
  const card = event.target.closest('.catalog-card');
  if (!card) return;
  const category = libraryData.find(group => group.books.some(book => book.id === card.dataset.book));
  if (!category) return;
  catalogDetail = {category, book: category.books.find(book => book.id === card.dataset.book)};
  showCatalogDetail(true);
});

const knownStructure = {
  OL1089297W: { year: 1532, chapters: 26 },
  OL653987W: { chapters: 47 },
  OL76827W: { chapters: 32 },
  OL102749W: { chapters: 135 },
  OL66513W: { chapters: 55 },
  OL66554W: { chapters: 61 }
};
const editionRequests = new Map();

function catalogFact(label, value) {
  return `<div><dt>${lt(label)}</dt><dd>${htmlText(value)}</dd></div>`;
}

function selectCatalogEdition(entries, cover) {
  const usable = entries.filter(entry =>
    /^\/books\/OL\d+M$/.test(entry.key) &&
    (Number.isSafeInteger(entry.number_of_pages) && entry.number_of_pages > 0 || entry.publish_date));
  const hasPages = entry => Number.isSafeInteger(entry.number_of_pages) && entry.number_of_pages > 0;
  return usable.find(entry => entry.covers?.includes(cover) && hasPages(entry)) ||
    usable.find(hasPages) ||
    usable.find(entry => entry.covers?.includes(cover)) ||
    usable[0];
}

async function showEditionFacts(book, panel) {
  if (!editionRequests.has(book.id)) {
    const request = fetch(`https://openlibrary.org/works/${book.id}/editions.json?limit=30`)
      .then(response => {
        if (!response.ok) throw Error(response.status);
        return response.json();
      }).then(data => selectCatalogEdition(data.entries || [], book.cover))
      .catch(() => undefined);
    editionRequests.set(book.id, request);
  }
  const edition = await editionRequests.get(book.id);
  if (!panel.isConnected) return;
  const pages = Number.isSafeInteger(edition?.number_of_pages) && edition.number_of_pages > 0
    ? new Intl.NumberFormat(language).format(edition.number_of_pages) : lt('Não informado');
  const details = `${catalogFact('Páginas', pages)}
    ${edition?.publish_date ? catalogFact('Publicação da edição', edition.publish_date) : ''}`;
  panel.innerHTML = `<dl>${details}</dl>${edition ? `<p>
    <a href="https://openlibrary.org${edition.key}" target="_blank" rel="noopener">${lt('Edição de referência')} · Open Library</a>
    </p>${book.text && pages !== lt('Não informado') ? `<small>${lt('A edição digital não tem uma paginação fixa. O total exibido refere-se à edição indicada.')}</small>` : ''}` : ''}`;
}

function showCatalogDetail(focus = false) {
  const {category, book} = catalogDetail;
  view = 'catalog-detail';
  shelfObserver.disconnect();
  const record = readingRecord(book.id);
  const structure = knownStructure[book.id] || {};
  const percent = record?.total ? Math.min(100, Math.round(100 * record.furthest / record.total)) : 0;
  main.innerHTML = `<button type="button" id="catalog-back">‹ ${tr('Biblioteca')}</button>
    <article class="catalog-detail">
      ${coverImage(book, true)}
      <div>
        <h2 tabindex="-1">${htmlText(catalogTitle(book))}</h2>
        <dl>
          ${catalogFact('Autor', book.author)}
          ${catalogFact('Primeira publicação', structure.year || book.year || lt('Ano não informado'))}
          ${catalogFact('Categoria', categoryName(category))}
          ${catalogFact('Subcategoria', language === 'en' ? book.topicEn : book.topic)}
          ${catalogFact('Dificuldade', lt(book.level))}
          ${catalogFact('Capítulos', structure.chapters || lt('Não informado'))}
        </dl>
        <div id="catalog-edition-facts"><dl>${catalogFact('Páginas', lt('Consultando edição…'))}</dl></div>
        <h3>${lt('Sinopse')}</h3>
        <p lang="pt-BR" class="catalog-summary">${htmlText(book.summary)}</p>
        <label class="catalog-progress">${lt('Progresso de leitura')} · ${percent}%
          <progress max="100" value="${percent}"></progress>
        </label>
        ${book.text ? `<button type="button" id="read-catalog">${lt(record ? 'Continuar leitura' : 'Iniciar leitura')}</button>
          <span role="status" id="catalog-text-status"></span>
          <p><a href="https://www.gutenberg.org/ebooks/${book.text}" target="_blank" rel="noopener">${lt('Texto integral e informações da edição')} · Project Gutenberg</a></p>` :
          `<p>${lt('Este registro inclui a sinopse. O texto integral não está disponível no app.')}</p>`}
        <a href="https://openlibrary.org/works/${book.id}" target="_blank" rel="noopener">${lt('Créditos e edição na Open Library')}</a>
      </div>
    </article>`;
  document.getElementById('catalog-back').onclick = () => {
    render();
    document.getElementById('catalog-query')?.focus();
  };
  const readButton = document.getElementById('read-catalog');
  if (readButton) readButton.onclick = () => readCatalog(book, readButton);
  showEditionFacts(book, document.getElementById('catalog-edition-facts'));
  if (focus) {
    main.scrollIntoView({block: 'start'});
    main.querySelector('h2').focus({preventScroll: true});
  }
}

function divideText(text) {
  const pages = [];
  let page = '';
  const words = text.trim().match(/\S+\s*/g) || [];
  for (const word of words) {
    if (page.length + word.length > 1050 && page) {
      pages.push(page.trim());
      page = '';
    }
    page += word;
  }
  if (page.trim()) pages.push(page.trim());
  return pages;
}

async function readCatalog(book, button) {
  const status = document.getElementById('catalog-text-status');
  button.disabled = true;
  status.textContent = lt('Carregando texto…');
  try {
    const response = await fetch(`catalog/texts/${book.text}.txt`);
    if (!response.ok) throw Error(response.status);
    const fullText = await response.text();
    const body = fullText.match(/\*{3} START OF THE PROJECT GUTENBERG EBOOK[^\r\n]*\*{3}([\s\S]*?)\*{3} END OF THE PROJECT GUTENBERG EBOOK/i)?.[1];
    if (!body) throw Error('Edition markers missing');
    const pages = divideText(body);
    if (!pages.length) throw Error('Empty text');
    if (tab !== 'Biblioteca' || view !== 'catalog-detail' || catalogDetail.book.id !== book.id || !button.isConnected) return;
    catalogReader = {book, pages};
    pos = Math.min(readingRecord(book.id)?.page || 0, pages.length-1);
    reader.hidden = false;
    draw();
  } catch {
    status.textContent = lt('Não foi possível carregar o texto.');
  } finally {
    button.disabled = false;
    if (!reader.hidden) status.textContent = '';
  }
}

function drawCatalog(first) {
  const {book, pages} = catalogReader;
  left.innerHTML = `<h3>${htmlText(catalogTitle(book))}</h3><p class="catalog-page-text" lang="en">${htmlText(pages[first] || '')}</p>`;
  right.innerHTML = `<p class="catalog-page-text" lang="en">${htmlText(pages[first+1] || '')}</p>`;
  saveCatalogPosition(Math.min(pages.length, first + (portrait.matches ? 1 : 2)));
}
