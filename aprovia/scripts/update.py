"""Build a static list from the PCI national index and the IBGE geography API."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
import json
import hashlib
from pathlib import Path
import re
import unicodedata
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

from lxml import html

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://www.pciconcursos.com.br/concursos/'
GEOGRAPHY = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado'
CLASS = 'contains(concat(" ",normalize-space(@class)," ")," {} ")'
MUNICIPAL = re.compile(r'\b(?:prefeitura|municipio|municipal|municipais|intermunicipal|camara de|camara dos vereadores)\b')
FEDERAL = re.compile(r'\b(?:federal|federais|uniao|ministerio da saude|distrito naval|conselho regional|if[a-z]{2,5}|embrapa|ebserh|ibge|inss|marinha|aeronautica|exercito|trt|tre|trf|uf[a-z]{1,4})\b')
STATE = re.compile(r'\b(?:estadual|estaduais|do estado d[eo]|policia militar|policia civil|corpo de bombeiros|ministerio publico do estado|tribunal de justica|assembleia legislativa|governo do estado|detran|secretaria de estado|procuradoria geral do estado|tce|tjes|tjmg|tjsp|tjsc|tjrs|tjpr|ses)\b')


def download(url):
    req = Request(url, headers={'User-Agent': 'AprovIA public listing reader/1.0'})
    with urlopen(req, timeout=25) as response:
        return response.read()


def clean(value):
    return ' '.join(value.split())


def key(value):
    value = unicodedata.normalize('NFKD', value.lower())
    return ' '.join(re.findall(r'[a-z0-9]+', ''.join(c for c in value if not unicodedata.combining(c))))


def geography(rows):
    states = {}
    cities = defaultdict(list)
    for row in rows:
        uf = row['UF-sigla']
        states[uf] = {'name': row['UF-nome'], 'region': row['regiao-nome']}
        city = row['municipio-nome']
        if key(city):
            cities[uf].append((key(city), city))
    for group in cities.values():
        group.sort(key=lambda item: len(item[0]), reverse=True)
    return states, cities


def node(row, class_name):
    return next(iter(row.xpath('.//div[' + CLASS.format(class_name) + ']')), html.Element('div'))


def municipality(text, uf, cities):
    normalized = ' ' + key(text) + ' '
    return next((label for slug, label in cities[uf] if f' {slug} ' in normalized), '')


def deadline(value):
    matches = re.findall(r'\b(\d{2})/(\d{2})/(\d{4})\b', value)
    if matches:
        day, month, year = map(int, matches[-1])
        try:
            return date(year, month, day).isoformat()
        except ValueError:
            pass
    return ''


def collect(payload, states, cities, today, official):
    tree = html.fromstring(payload)
    result = {}
    for anchor in tree.xpath('//div[@data-url]/div[' + CLASS.format('ca') + ']/a[@rel="bookmark"]'):
        row = anchor.getparent().getparent()
        title = clean(anchor.get('title') or anchor.text_content())
        organization = clean(anchor.text_content())
        if not re.search(r'\bconcursos?\b', key(title)):
            continue
        url = anchor.get('href', '')
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or parsed.netloc != 'www.pciconcursos.com.br' or not parsed.path.startswith('/noticias/'):
            continue
        uf = clean(node(row, 'cc').text_content()).upper()
        if uf not in states:
            uf = ''
        detail = node(row, 'cd')
        facts = clean(detail.text or '')
        span = detail.find('span')
        roles = clean(span.text or '') if span is not None else ''
        education = clean(span.findtext('span', '')) if span is not None else ''
        end = clean(' '.join(node(row, 'ce').itertext()))
        iso = deadline(end)
        institution = key(organization)
        if MUNICIPAL.search(institution):
            sphere = 'Municipal'
        elif uf == 'DF' and re.search(r'\b(?:do distrito federal|distrital)\b', institution):
            sphere = 'Distrital'
        elif FEDERAL.search(institution):
            sphere = 'Federal'
        elif STATE.search(institution):
            sphere = 'Estadual'
        else:
            sphere = ''
        city = ''
        if sphere == 'Municipal':
            city = municipality(organization, uf, cities) or municipality(title.partition(' - ')[0], uf, cities)
        entry = {'title': title, 'organization': organization, 'url': url, 'uf': uf,
                 'city': city, 'sphere': sphere, 'facts': facts, 'roles': roles,
                 'education': education, 'deadline': end, 'deadlineDate': iso}
        entry.update(official.get(url, {}))
        if re.search(r'\b(?:suspens[oa]s?|cancelad[oa]s?)\b', key(entry['deadline'])) or (entry['deadlineDate'] and entry['deadlineDate'] < today):
            continue
        previous = result.get(url)
        if previous and previous['uf'] != entry['uf']:
            # The same announcement can cover postings in more than one state.
            previous['locations'] = sorted(set(previous.get('locations', [previous['uf']]) + [uf]) - {''})
        elif not previous:
            result[url] = entry
    return sorted(result.values(), key=lambda entry: (entry['deadlineDate'] or '9999', entry['title']))


def selection_fields(article):
    result = {'selectionVersion': 2}
    body = article.xpath('.//*[@itemprop="articleBody"]')
    if not body:
        return result
    names = []
    for ul in body[0].xpath('.//ul | .//ol'):
        intro = ul.getprevious()
        if intro is None or not re.search(r'\b(cargos?|oportunidades|funcoes|vagas|especialidades|areas)\b', key(intro.text_content())):
            continue
        for li in ul.xpath('./li'):
            name = clean(li.text_content()).strip(' ;.')
            name = re.sub(r'\s*\((?:\d+\s*(?:vagas?)?|cadastro reserva|cr)\)$','',name,flags=re.I).strip()
            if 2 <= len(name) <= 150:
                names.append(name)
    if names:
        result['jobOptions'] = list(dict.fromkeys(names))
    months = 'janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro'.split()
    dates = set()
    for p in body[0].xpath('.//p'):
        text = key(p.text_content())
        match = re.search(r'\bprovas? objetivas?\b', text)
        if not match or re.search(r'\b(adiada|suspensa|cancelada|inscricoes|gabarito|anteriormente)\w*',text):
            continue
        part = text[match.end():]
        hits = re.findall(r'\b(\d{1,2}) de ([a-z]+) de (20\d\d)\b',part)
        if len(set(hits)) == 1 and not re.search(r'\d+ (?:e|a|ou) \d+',part):
            day, month, year = hits[0]
            try:
                dates.add(date(int(year),months.index(month)+1,int(day)).isoformat())
            except ValueError:
                pass
    if len(dates)==1:
        result['objectiveDate'] = dates.pop()
    return result


def public_details(entry):
    try:
        tree = html.fromstring(download(entry['url']))
    except (OSError, ValueError):
        return {}
    article = next(iter(tree.xpath('//article[@id="noticia"]')), None)
    if article is None:
        return {}
    metadata = article.xpath('.//*[@itemprop="description"]')
    brief = clean(metadata[0].text_content()) if metadata else ''
    result = {'detailChecked': True, **selection_fields(article)}
    if brief:
        result['brief'] = brief[:420]
    date_nodes = article.xpath('.//abbr[@title][contains(@class,"published")]/@title')
    if date_nodes:
        try:
            result['publishedAt'] = datetime.fromisoformat(date_nodes[0]).isoformat()
        except ValueError:
            pass
    # Read only links the publisher exposes publicly in the article body.
    # The source sometimes asks visitors to unlock additional links on its site.
    links = []
    for anchor in article.xpath('.//*[@itemprop="articleBody"]//a[@href]'):
        url = anchor.get('href', '').strip()
        parsed = urlsplit(url)
        if parsed.scheme != 'https' or not parsed.hostname or not parsed.hostname.endswith(('.gov.br', '.leg.br', '.jus.br', '.edu.br')):
            continue
        label = clean(anchor.text_content())
        if re.search(r'\b(?:edital|retifica|cronograma)\w*', key(label)):
            links.append({'label': label, 'url': url, 'kind': 'notice'})
        elif re.search(r'\b(?:inscri[cç]|prefeitura|banca|organizadora|concurso|site)\w*', label, re.I):
            links.append({'label': label, 'url': url, 'kind': 'official'})
    if links:
        result['publicLinks'] = list({link['url']: link for link in links}.values())[:8]
    return result


def attach_details(entries, previous, now, enrich):
    candidates = []
    for entry in entries:
        old = previous.get(entry['url'], {})
        entry['firstSeen'] = old.get('firstSeen') or now
        for field in ('detailChecked', 'brief', 'publishedAt', 'publicLinks', 'selectionVersion', 'jobOptions', 'objectiveDate'):
            if field in old:
                entry[field] = old[field]
        if entry.get('selectionVersion') != 2:
            candidates.append(entry)
    if enrich:
        candidates = candidates[:24]
        with ThreadPoolExecutor(max_workers=6) as executor:
            for entry, detail in zip(candidates, executor.map(public_details, candidates)):
                entry.update(detail)
    entries.sort(key=lambda entry: entry['title'].casefold())
    entries.sort(key=lambda entry: entry['deadlineDate'] or '9999')
    entries.sort(key=lambda entry: entry['firstSeen'], reverse=True)
    entries.sort(key=lambda entry: entry.get('publishedAt', '')[:10] or entry['firstSeen'][:10], reverse=True)


def check_source(link):
    # Only curated URLs from official.json, never student input.
    result = dict(link)
    try:
        request = Request(link['url'], headers={'User-Agent':'AprovIA/1.0'})
        with urlopen(request, timeout=12) as page:
            if link['kind']=='notice':
                content = page.read(16000001)
                if not content.startswith(b'%PDF') or len(content)>16000000:
                    raise ValueError('PDF inválido')
                result['sha256'] = hashlib.sha256(content).hexdigest()
            result['available'] = True
    except (OSError,ValueError):
        result['available'] = False
    return result


def monitor(official):
    with ThreadPoolExecutor(max_workers=4) as pool:
        for item in official.values():
            item['links'] = list(pool.map(check_source,item['links']))


def main():
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--index', type=Path)
    parser.add_argument('--geography', type=Path)
    args = parser.parse_args()
    states, cities = geography(json.loads(args.geography.read_bytes() if args.geography else download(GEOGRAPHY)))
    today = datetime.now(ZoneInfo('America/Sao_Paulo')).date()
    official = json.loads((ROOT / 'data' / 'official.json').read_text(encoding='utf-8'))
    if not args.index:
        monitor(official)
    entries = collect(args.index.read_bytes() if args.index else download(SOURCE), states, cities, today.isoformat(), official)
    if len(entries) < 50 or len(states) != 27:
        raise SystemExit('A coleta está incompleta. O catálogo anterior foi preservado.')
    output = ROOT / 'data' / 'concursos.json'
    previous = {entry['url']: entry for entry in json.loads(output.read_text(encoding='utf-8'))['entries']} if output.exists() else {}
    now = datetime.now(timezone.utc).isoformat(timespec='seconds')
    attach_details(entries, previous, now, not args.index)
    municipalities = {uf: sorted({label for _, label in group}, key=key) for uf, group in cities.items()}
    data = {'updatedAt': now, 'states': states, 'municipalities': municipalities, 'entries': entries}
    temporary = output.with_suffix('.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')
    temporary.replace(output)
    print(f'{len(entries)} anúncios coletados.')


if __name__ == '__main__':
    main()
