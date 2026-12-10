const libraryCopy = {
  'Traduzindo páginas…': 'Translating pages…',
  'Tradução automática': 'Machine translation',
  'Tradução indisponível neste momento.': 'Translation is currently unavailable.',
  'Tentar traduzir novamente': 'Retry translation',
  'Leitura traduzida automaticamente no dispositivo.': 'Reading is machine-translated on this device.',
  'Ler na fonte (idioma original)': 'Read at the source (original language)',
  'Autores': 'Authors', 'Livros': 'Books', 'Pesquisar autor': 'Search authors',
  'Autores em destaque': 'Featured authors', 'Todos os autores': 'All authors',
  'Voltar aos autores': 'Back to authors', 'Nenhum autor encontrado.': 'No authors found.',
  'Obras na biblioteca': 'Works in the library', 'Fontes sobre Sócrates': 'Sources on Socrates',
  'Sócrates não deixou escritos. Estas obras de outros autores documentam sua vida, suas ideias ou sua recepção.': 'Socrates left no writings. These works by other authors document his life, ideas, or reception.',
  'Ler na fonte': 'Read at the source', 'Fonte bibliográfica': 'Bibliographic source',
  'Título em português': 'Portuguese title', 'Obras': 'Works',
  'Autor':'Author', 'Primeira publicação':'First published', 'Ano não informado':'Year unavailable',
  'Capítulos':'Chapters', 'Páginas':'Pages', 'Páginas no app':'Pages in the app',
  'Não informado':'Not listed', 'Consultando edição…':'Checking edition…',
  'Edição de referência':'Reference edition', 'Publicação da edição':'Edition publication',
  'A edição digital não tem uma paginação fixa. O total exibido refere-se à edição indicada.':'The digital edition has no fixed pagination. The page count refers to the edition shown.',
  'Catálogo': 'Catalog', 'Edições Logos': 'Logos Editions',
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
let libraryMode = 'books';
let authorFilter;
let authorQuery = '';
let visibleAuthors = resultPageSize;
let authorDirectory;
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
  if (!book.cover) return `<div class="catalog-cover catalog-cover-missing"><span>${lt('Capa indisponível')}</span></div>`;
  const source = `catalog/covers/${book.cover}.webp`;
  return `<div class="catalog-cover"><img src="${source}" loading="${large ? 'eager' : 'lazy'}" decoding="async" width="160" height="240" alt=""><span hidden>${lt('Capa indisponível')}</span></div>`;
}

function catalogTitle(book) {
  const titles = catalogTitles?.[book.id];
  return (language === 'en' ? titles?.en : titles?.pt) || book.title;
}

function catalogAuthor(book) {
  return language === 'en' ? book.authorEn || book.author : book.author;
}

function catalogCard(book) {
  return `<button type="button" class="catalog-card" data-book="${book.id}">
    ${coverImage(book)}<strong>${htmlText(catalogTitle(book))}</strong><small>${htmlText(catalogAuthor(book))}</small>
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

function createAuthorDirectory(data, priorities) {
  const authors = new Map(Object.entries(priorities).map(([id, names]) =>
    [id, {id, ...names, priority: true, books: []}]));
  for (const category of data) {
    for (const book of category.books) {
      const groups = book.authorGroups || [];
      if (groups.length) {
        for (const id of groups) authors.get(id)?.books.push(book);
      } else {
        const id = 'byline:' + book.author;
        if (!authors.has(id)) authors.set(id, {id, pt: book.author, en: book.author, books: []});
        authors.get(id).books.push(book);
      }
    }
  }
  return authors;
}

function catalogCount(count, label = 'Obras') {
  return `<span class="catalog-count" aria-label="${lt(label)}: ${count}">${new Intl.NumberFormat(language).format(count)}</span>`;
}

function renderLibrary() {
  shelfObserver.disconnect();
  const byAuthor = libraryMode === 'authors';
  main.innerHTML = `<div class="library-heading">
      <h2>${tr('Biblioteca Imperial')}</h2><span id="library-total"></span>
    </div>
    <nav class="library-modes" aria-label="${lt('Catálogo')}">
      <button type="button" data-library-mode="books" aria-pressed="${!byAuthor}">${lt('Livros')}</button>
      <button type="button" data-library-mode="authors" aria-pressed="${byAuthor}">${lt('Autores')}</button>
    </nav>
    <label class="catalog-search"><span>${lt(byAuthor ? 'Pesquisar autor' : 'Pesquisar por título, autor ou categoria')}</span>
      <input type="search" id="catalog-query" value="${htmlText(byAuthor ? authorQuery : searchTerm)}" autocomplete="off">
    </label>
    <div id="catalog-results"></div>`;
  for (const button of main.querySelectorAll('[data-library-mode]')) button.onclick = () => {
    if (libraryMode === button.dataset.libraryMode) return;
    libraryMode = button.dataset.libraryMode;
    renderLibrary();
    main.querySelector('[aria-pressed="true"]').focus();
  };
  const query = document.getElementById('catalog-query');
  query.addEventListener('input', () => {
    if (byAuthor) {
      authorQuery = query.value;
      authorFilter = undefined;
      visibleAuthors = resultPageSize;
    } else {
      searchTerm = query.value;
      categoryFilter = undefined;
    }
    visibleResults = resultPageSize;
    if (libraryData) renderCatalogResults();
  });
  if (libraryData) { renderCatalogResults(); return; }
  const results = document.getElementById('catalog-results');
  results.innerHTML = `<p role="status">${lt('Carregando catálogo…')}</p>`;
  libraryRequest ||= Promise.all([
    fetchLibraryJSON('catalog/index.json'),
    fetchLibraryJSON('catalog/titles.json'),
    fetchLibraryJSON('catalog/authors.json')
  ]).then(([data, titles, priorities]) => {
    authorDirectory = createAuthorDirectory(data, priorities);
    catalogTitles = titles;
    librarySearchIndex = data.flatMap(category => category.books.map(book => {
      const entry = titles[book.id] || {};
      return indexTitle(book, [book.title, entry.pt, entry.en, ...(entry.aliases || [])],
        [category.name, category.en, book.topic, book.topicEn, book.authorEn, ...(book.authorGroups || []).flatMap(id => [priorities[id]?.pt, priorities[id]?.en, ...(priorities[id]?.aliases || [])])]);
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

function resultGrid(matches) {
  return `<div class="catalog-grid">${matches.slice(0,visibleResults).map(catalogCard).join('')}</div>
    ${visibleResults < matches.length ? `<button type="button" data-library-more>${lt('Mostrar mais')}</button>` : ''}`;
}

function bindMoreBooks(results) {
  const more = results.querySelector('[data-library-more]');
  if (more) more.onclick = () => {
    const firstNew = visibleResults;
    visibleResults += resultPageSize;
    renderCatalogResults();
    results.querySelectorAll('.catalog-card')[firstNew]?.focus();
  };
}

function renderAuthors(results) {
  const author = authorDirectory.get(authorFilter);
  if (author) {
    const name = language === 'en' ? author.en : author.pt;
    results.innerHTML = `<button type="button" data-authors-back>${lt('Voltar aos autores')}</button>
      <div class="library-heading"><h3>${htmlText(name)}</h3>${catalogCount(author.books.length)}</div>
      ${author.id === 'socrates' ? `<p>${lt('Sócrates não deixou escritos. Estas obras de outros autores documentam sua vida, suas ideias ou sua recepção.')}</p>` : ''}
      ${resultGrid(author.books)}`;
    results.querySelector('[data-authors-back]').onclick = () => {
      authorFilter = undefined;
      visibleResults = resultPageSize;
      renderCatalogResults();
      document.getElementById('catalog-query').focus();
    };
    bindMoreBooks(results);
    return;
  }
  const query = normalized(authorQuery);
  const authors = [...authorDirectory.values()].filter(item => item.books.length &&
    normalized([item.pt, item.en, ...(item.aliases || [])].join(' ')).includes(query));
  const featured = authors.filter(item => item.priority);
  const other = authors.filter(item => !item.priority).sort((a,b) => a.pt.localeCompare(b.pt,language));
  const authorCards = items => items.map(item => `<button type="button" data-author="${htmlText(item.id)}" class="author-card">
    <strong>${htmlText(language === 'en' ? item.en : item.pt)}</strong>${catalogCount(item.books.length)}
    </button>`).join('');
  results.innerHTML = `${featured.length ? `<h3>${lt('Autores em destaque')}</h3><div class="author-grid">${authorCards(featured)}</div>` : ''}
    ${other.length ? `<h3>${lt('Todos os autores')}</h3><div class="author-grid">${authorCards(other.slice(0,visibleAuthors))}</div>` : ''}
    ${visibleAuthors < other.length ? `<button type="button" data-authors-more>${lt('Mostrar mais')}</button>` : ''}
    ${authors.length ? '' : `<p role="status">${lt('Nenhum autor encontrado.')}</p>`}`;
  for (const button of results.querySelectorAll('[data-author]')) button.onclick = () => {
    authorFilter = button.dataset.author;
    visibleResults = resultPageSize;
    renderCatalogResults();
    results.querySelector('[data-authors-back]').focus();
  };
  const more = results.querySelector('[data-authors-more]');
  if (more) more.onclick = () => {
    const firstNew = featured.length + visibleAuthors;
    visibleAuthors += resultPageSize;
    renderCatalogResults();
    results.querySelectorAll('[data-author]')[firstNew]?.focus();
  };
}

function renderCatalogResults() {
  const results = document.getElementById('catalog-results');
  const totalWorks = librarySearchIndex.length + books.length;
  document.getElementById('library-total').innerHTML = catalogCount(totalWorks, 'Obras na biblioteca');
  if (libraryMode === 'authors') {
    shelfObserver.disconnect();
    renderAuthors(results);
    return;
  }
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
      ${resultGrid(matches)}
      ${editions.length ? shelf(lt('Edições Logos'), editions.map(bookCard).join(''), 'book-track', catalogCount(editions.length)) : ''}`;
    bindMoreBooks(results);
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
        `<button type="button" class="catalog-all" data-category="${category.id}">${lt('Ver todos')} ${catalogCount(category.books.length)}</button>`)
    ).join('') + shelf(lt('Edições Logos'), books.map(bookCard).join(''), 'book-track', catalogCount(books.length));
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
  const fallback = event.target.nextElementSibling;
  if (!fallback) return;
  event.target.hidden = true;
  fallback.hidden = false;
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
  const editionId = book.openLibraryId || book.id;
  if (!/^OL\d+W$/.test(editionId)) {
    panel.innerHTML = `<dl>${catalogFact('Páginas', lt('Não informado'))}</dl>`;
    return;
  }
  if (!editionRequests.has(book.id)) {
    const request = fetch(`https://openlibrary.org/works/${editionId}/editions.json?limit=30`)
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
  const isEnglish = language === 'en';
  const synopsis = isEnglish ? book.summaryEn : book.summary;
  const percent = record?.total ? Math.min(100, Math.round(100 * record.furthest / record.total)) : 0;
  main.innerHTML = `<button type="button" id="catalog-back">‹ ${tr('Biblioteca')}</button>
    <article class="catalog-detail">
      ${coverImage(book, true)}
      <div>
        <h2 tabindex="-1">${htmlText(catalogTitle(book))}</h2>
        <dl>
          ${catalogFact('Autor', catalogAuthor(book))}
          ${language === 'en' && catalogTitles[book.id]?.pt && catalogTitles[book.id].pt !== catalogTitle(book) ? catalogFact('Título em português', catalogTitles[book.id].pt) : ''}
          ${catalogFact('Primeira publicação', structure.year || book.year || lt('Ano não informado'))}
          ${catalogFact('Categoria', categoryName(category))}
          ${catalogFact('Subcategoria', language === 'en' ? book.topicEn : book.topic)}
          ${catalogFact('Dificuldade', lt(book.level))}
          ${catalogFact('Capítulos', book.chaptersLabel?.[language === 'en' ? 'en' : 'pt'] || book.chapters || structure.chapters || lt('Não informado'))}
        </dl>
        <div id="catalog-edition-facts"><dl>${catalogFact('Páginas', lt('Consultando edição…'))}</dl></div>
        <h3>${lt('Sinopse')}</h3>
        <p lang="${isEnglish ? 'en' : 'pt-BR'}" class="catalog-summary">${htmlText(synopsis || lt('Não informado'))}</p>
        <label class="catalog-progress">${lt('Progresso de leitura')} · ${percent}%
          <progress max="100" value="${percent}"></progress>
        </label>
        ${book.text ? `<button type="button" id="read-catalog">${lt(record ? 'Continuar leitura' : 'Iniciar leitura')}</button>
          <span role="status" id="catalog-text-status"></span>
          ${readingLanguage() !== (book.textLang || 'en') ? `<p><small>${lt('Leitura traduzida automaticamente no dispositivo.')}</small></p>` : ''}
          <p><a href="https://www.gutenberg.org/ebooks/${book.text}" target="_blank" rel="noopener">${lt('Texto integral e informações da edição')} · Project Gutenberg</a></p>` :
          book.readUrl ? `<p><a class="source-read" href="${htmlText(book.readUrl)}" target="_blank" rel="noopener">${lt('Ler na fonte (idioma original)')}${book.readUrl === book.sourceUrl && book.sourceName ? ' · ' + htmlText(book.sourceName) : ''}</a></p>` :
          `<p>${lt('Este registro inclui a sinopse. O texto integral não está disponível no app.')}</p>`}
        ${book.readUrl && book.readUrl === book.sourceUrl && !book.text ? '' : `<a href="${htmlText(book.sourceUrl || 'https://openlibrary.org/works/' + book.id)}" target="_blank" rel="noopener">${book.sourceName ? lt('Fonte bibliográfica') + ' · ' + htmlText(book.sourceName) : lt('Créditos e edição na Open Library')}</a>`}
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
    let readingText = body;
    if (book.textSection) {
      const lines = body.split(/\r?\n/);
      const start = lines.findIndex(line => line === book.textSection[0]);
      const end = lines.findIndex((line, index) => index > start && line.trim() === book.textSection[1]);
      if (start < 0 || end <= start + 1) throw Error('Edition section missing');
      readingText = lines.slice(start, end).join('\n');
    }
    const pages = divideText(readingText);
    if (!pages.length) throw Error('Empty text');
    if (view !== 'catalog-detail' || catalogDetail.book.id !== book.id || !button.isConnected) return;
    catalogReader = {book, pages, translations: new Map()};
    pos = Math.min(readingRecord(book.id)?.page || 0, pages.length-1);
    showReaderCover(catalogTitle(book), book.cover ? `catalog/covers/${book.cover}.webp` : undefined);
  } catch {
    status.textContent = lt('Não foi possível carregar o texto.');
  } finally {
    button.disabled = false;
    if (!reader.hidden) status.textContent = '';
  }
}

function readingLanguage() {
  return language === 'en' ? 'en' : 'pt';
}

let translationModule;
let readingFrame;
const translationCacheSize = 64;

function cleanReadingPage(text) {
  return text.replace(/\r\n/g, '\n').split(/\n[ \t]*\n+/)
    .map(paragraph => paragraph.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');
}

async function drawCatalog(first) {
  const session = catalogReader;
  const {book, pages, translations} = session;
  const target = readingLanguage();
  const source = book.textLang || 'en';
  const needsTranslation = source !== target;
  const frame = readingFrame = {};
  const isActive = () => !reader.hidden && catalogReader === session && readingFrame === frame;
  const end = Math.min(pages.length, first + (portrait.matches ? 1 : 2));

  const footer = reader.querySelector('footer');
  footer.dataset.translation = needsTranslation ? lt('Tradução automática') : '';
  const renderPages = content => {
    const paragraph = text => `<p class="catalog-page-text" lang="${target}">${htmlText(text || '')}</p>`;
    left.innerHTML = `<h3>${htmlText(catalogTitle(book))}</h3>${paragraph(content[0])}`;
    right.innerHTML = paragraph(content[1]);
    saveCatalogPosition(end);
  };

  const visible = pages.slice(first, end).map(cleanReadingPage);
  if (!needsTranslation) {
    renderPages(visible);
    return;
  }

  const keys = visible.map((_, index) => `${target}:${first + index}`);
  if (keys.every(key => translations.has(key))) {
    renderPages(keys.map(key => translations.get(key)));
    return;
  }
  left.innerHTML = `<h3>${htmlText(catalogTitle(book))}</h3><p role="status">${lt('Traduzindo páginas…')}</p>`;
  right.textContent = '';
  try {
    translationModule ||= import('./reader-translation/translate.js');
    const {translatePage, discardQueuedTranslations} = await translationModule;
    if (!isActive()) return;
    discardQueuedTranslations(frame);
    const result = await Promise.all(visible.map(async (page, index) => {
      const key = keys[index];
      if (translations.has(key)) return translations.get(key);
      const translated = await translatePage(page, source, target, frame);
      if (translations.size >= translationCacheSize) translations.delete(translations.keys().next().value);
      translations.set(key, translated);
      return translated;
    }));
    if (isActive()) renderPages(result);
  } catch {
    if (!isActive()) return;
    left.innerHTML = `<h3>${htmlText(catalogTitle(book))}</h3><p role="status">${lt('Tradução indisponível neste momento.')}</p>
      <button type="button">${lt('Tentar traduzir novamente')}</button>`;
    left.querySelector('button').onclick = () => drawCatalog(first);
  }
}
