"""Build the static Logos feed from publishers' public RSS feeds."""
import concurrent.futures
import gzip
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

OUTPUT = Path(__file__).resolve().parents[1] / 'data' / 'news.json'
SOURCES = [
    ('brasil', 'Agência Brasil', 'Política nacional', '', 'https://agenciabrasil.ebc.com.br/rss/politica/feed.xml'),
    ('mundo', 'Agência Brasil', 'Geopolítica', '', 'https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml'),
    ('dw', 'DW Brasil', 'Geopolítica', '', 'https://rss.dw.com/xml/rss-br-all'),
    ('acre', 'g1 Acre', 'Acre', 'AC', 'https://g1.globo.com/rss/g1/ac/acre/'),
    ('agencia-ac', 'Agência de Notícias do Acre · Governo estadual', 'Acre', 'AC', 'https://agencia.ac.gov.br/feed/'),
    ('rio-branco', 'Prefeitura de Rio Branco · Fonte oficial', 'Rio Branco', 'AC', 'https://www.riobranco.ac.gov.br/feed/'),
    ('df-correio', 'Correio Braziliense', 'Outros estados', 'DF',
     'https://www.correiobraziliense.com.br/cidades-df/rss.xml'),
    ('mg-centro', 'g1 Centro-Oeste de Minas', 'Outros estados', 'MG',
     'https://g1.globo.com/rss/g1/mg/centro-oeste/'),
    ('rj-lagos', 'g1 Região dos Lagos', 'Outros estados', 'RJ',
     'https://g1.globo.com/rss/g1/rj/regiao-dos-lagos/'),
]
REGIONAL_FEEDS = {
    'AL': ('Alagoas', 'al/alagoas'), 'AP': ('Amapá', 'ap/amapa'),
    'AM': ('Amazonas', 'am/amazonas'), 'BA': ('Bahia', 'ba/bahia'),
    'CE': ('Ceará', 'ce/ceara'), 'DF': ('Distrito Federal', 'df/distrito-federal'),
    'ES': ('Espírito Santo', 'es/espirito-santo'), 'GO': ('Goiás', 'go/goias'),
    'MA': ('Maranhão', 'ma/maranhao'), 'MT': ('Mato Grosso', 'mt/mato-grosso'),
    'MS': ('Mato Grosso do Sul', 'ms/mato-grosso-do-sul'), 'MG': ('Zona da Mata', 'mg/zona-da-mata'),
    'PA': ('Pará', 'pa/para'), 'PB': ('Paraíba', 'pb/paraiba'),
    'PR': ('Paraná', 'pr/parana'), 'PE': ('Pernambuco', 'pe/pernambuco'),
    'PI': ('Piauí', 'pi/piaui'), 'RJ': ('Sul do Rio e Costa Verde', 'rj/sul-do-rio-costa-verde'),
    'RN': ('Rio Grande do Norte', 'rn/rio-grande-do-norte'),
    'RS': ('Rio Grande do Sul', 'rs/rio-grande-do-sul'),
    'RO': ('Rondônia', 'ro/rondonia'), 'RR': ('Roraima', 'rr/roraima'),
    'SC': ('Santa Catarina', 'sc/santa-catarina'), 'SP': ('São Paulo', 'sp/sao-paulo'),
    'SE': ('Sergipe', 'se/sergipe'), 'TO': ('Tocantins', 'to/tocantins'),
}
SOURCES.extend((uf.lower(), f'g1 {name}', 'Outros estados', uf, f'https://g1.globo.com/rss/g1/{path}/')
               for uf, (name, path) in REGIONAL_FEEDS.items())
DIPLOMACY = re.compile(r'\b(?:tratados?|acordos?|convenções|memorandos?|protocolos?)\b.{0,65}\b(?:comerci\w+|internaciona\w+|bilatera\w+|Mercosul|União Europeia|livre.comércio|cooperação|paz|cessar.fogo|entre|nuclear|climáti\w+)\b|\btratado de\b', re.I)
WORLD = re.compile(r'\b(?:diplomaci\w+|geopolític\w+|guerra|sanções|OTAN|ONU|Mercosul|União Europeia|Conselho de Segurança|cessar.fogo|fronteira\w+|eleições em|embaixad\w+)\b', re.I)
CAPITAL = re.compile(r'\bRio Branco\b', re.I)
NOW = datetime.now(timezone.utc)


class Excerpt(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.parts = []
        self.image = ''
        self.feed(markup)

    def handle_data(self, value):
        self.parts.append(value)

    def handle_starttag(self, tag, attrs):
        if tag == 'img' and not self.image:
            self.image = safe_url(dict(attrs).get('src') or '')

    @property
    def text(self):
        text = ' '.join(' '.join(self.parts).split())
        return text if len(text) <= 220 else text[:219].rsplit(' ', 1)[0] + '…'


class ArticleText(HTMLParser):
    blocks = {'p', 'div', 'br', 'li', 'blockquote', 'h2', 'h3', 'h4', 'figcaption'}
    ignored = {'script', 'style', 'iframe', 'noscript', 'svg'}

    def __init__(self, markup):
        super().__init__()
        self.parts = []
        self.skip = []
        self.feed(markup)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag in self.ignored:
            self.skip.append(tag)
        elif not self.skip and tag in self.blocks:
            self.parts.append('\n')

    def handle_endtag(self, tag):
        if self.skip:
            if tag == self.skip[-1]:
                self.skip.pop()
        elif tag in self.blocks:
            self.parts.append('\n')

    def handle_data(self, value):
        if not self.skip:
            self.parts.append(value)

    @property
    def paragraphs(self):
        return [' '.join(line.split()) for line in ''.join(self.parts).split('\n') if line.strip()]


def authorized_article(key, item, url):
    # Agência Brasil authorizes journalistic republication with attribution.
    # Partner articles and items with a restriction notice are excluded.
    # https://agenciabrasil.ebc.com.br/sobre
    if key not in {'brasil', 'mundo'} or urlsplit(url).hostname != 'agenciabrasil.ebc.com.br':
        return {}
    author = ' '.join(item.findtext('{http://purl.org/dc/elements/1.1/}creator', '').split())
    if not re.search(r'(?:^Agência Brasil|repórter(?:es)? da Agência Brasil)\*?$', author, re.I):
        return {}
    paragraphs = ArticleText(item.findtext('description', '')).paragraphs
    text = ' '.join(paragraphs)
    if re.search(r'(?:proibid\w+|não (?:é )?autorizad\w+|veda\w+).{0,70}reprodu|reprodu.{0,70}(?:proibid\w+|não (?:é )?autorizad\w+|veda\w+)|direitos reservados', text, re.I):
        return {}
    if len(text) < 400 or len(paragraphs) < 2 or text.endswith(('…', '...')):
        return {}
    return {'body': paragraphs, 'author': author}


def safe_url(value):
    url = urlsplit(value.strip())
    return url.geturl() if url.scheme == 'https' and url.hostname and not url.username else ''


def video_source(value, mime=''):
    value = safe_url(value)
    if not value:
        return None
    url = urlsplit(value)
    if mime in {'video/mp4', 'video/webm'} or url.path.lower().endswith(('.mp4', '.webm')):
        return {'kind': 'file', 'url': value}
    if url.hostname in {'youtube.com', 'www.youtube.com', 'www.youtube-nocookie.com', 'youtu.be'}:
        match = re.fullmatch(r'/embed/([\w-]{11})', url.path, re.ASCII)
        params = parse_qs(url.query)
        video_id = match[1] if match else ''
        if url.hostname == 'youtu.be':
            video_id = url.path.strip('/')
        elif url.hostname in {'youtube.com', 'www.youtube.com'} and url.path == '/watch':
            video_id = params.get('v', [''])[0]
        if re.fullmatch(r'[\w-]{11}', video_id, re.ASCII):
            start = params.get('start', [''])[0]
            suffix = f'?start={start}' if start.isascii() and start.isdecimal() else ''
            return {'kind': 'embed', 'url': f'https://www.youtube-nocookie.com/embed/{video_id}{suffix}'}
    return None


class FeedVideos(HTMLParser):
    def __init__(self, *fields):
        super().__init__()
        self.videos = []
        for field in fields:
            self.feed(field)
        self.close()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag in {'video', 'source', 'iframe'}:
            video = video_source(attributes.get('src') or '', attributes.get('type') or '')
            if video:
                self.videos.append(video)


def g1_videos(url):
    request = Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urlopen(request, timeout=6) as response:
        if urlsplit(response.url).hostname != 'g1.globo.com':
            return []
        markup = response.read(3_000_000).decode('utf-8', errors='replace')
    videos = []
    for block in re.split(r'<div[^>]+itemtype="https?://schema.org/VideoObject"[^>]*>', markup)[1:]:
        block = block.split('</bs-player>', 1)[0].split(' /> </div> </section>', 1)[0]
        if not re.search(r'<bs-player[^>]+subscriber-only="false"', block):
            continue
        match = re.search(r'data-video-id="(\d+)"', block)
        if match:
            video = {'kind': 'external', 'url': f'https://globoplay.globo.com/v/{match[1]}/'}
            if video not in videos:
                videos.append(video)
    return videos


def enrich_regional_videos(entries, previous):
    counts = {}
    candidates = []
    for article in sorted(entries.values(), key=lambda item: item['date'], reverse=True):
        if article.get('videos') or urlsplit(article['url']).hostname != 'g1.globo.com':
            continue
        prior = previous.get(article['url'], {})
        if 'g1VideoChecked' in prior:
            article['g1VideoChecked'] = True
            if prior.get('videos'):
                article['videos'] = prior['videos']
            continue
        key = article['state']
        if counts.get(key, 0) < 3:
            counts[key] = counts.get(key, 0) + 1
            candidates.append(article)
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as executor:
        jobs = {executor.submit(g1_videos, article['url']): article for article in candidates}
        for job in concurrent.futures.as_completed(jobs):
            try:
                videos = job.result()
            except (OSError, ValueError):
                continue
            article = jobs[job]
            article['g1VideoChecked'] = True
            if videos:
                article['videos'] = videos


def fetch(source):
    key, name, section, state, url = source
    request = Request(url, headers={'User-Agent': 'Logos News RSS Reader/1.0', 'Accept-Encoding': 'identity'})
    with urlopen(request, timeout=18) as response:
        payload = response.read(6_000_001)
    if payload.startswith(b'\x1f\x8b'):
        payload = gzip.decompress(payload)
    if len(payload) > 6_000_000:
        raise ValueError('RSS excede o limite')
    items = ET.fromstring(payload).findall('./channel/item')
    if not items:
        raise ValueError('RSS sem notícias')
    entries = []
    for item in items[:30]:
        try:
            date = parsedate_to_datetime(item.findtext('pubDate', '')).astimezone(timezone.utc)
            link = safe_url(item.findtext('link', ''))
            title = Excerpt(item.findtext('title', '')).text
            excerpt = Excerpt(item.findtext('description', ''))
        except (ValueError, TypeError, OverflowError):
            continue
        if not title or not link or not NOW - timedelta(days=120) < date <= NOW + timedelta(minutes=10):
            continue
        video_fields = FeedVideos(item.findtext('description', ''),
                                  item.findtext('{http://purl.org/rss/1.0/modules/content/}encoded', ''))
        videos = video_fields.videos
        featured = item.findtext('imagem-destaque', '')
        image = (safe_url(featured) if featured.startswith('https://') else Excerpt(featured).image) or excerpt.image
        found_media_image = False
        for child in item.iter():
            if child.tag == '{http://search.yahoo.com/mrss/}player':
                video = video_source(child.get('url', ''))
                if video and video['kind'] == 'embed':
                    videos.append(video)
            if child.tag in ('{http://search.yahoo.com/mrss/}thumbnail', '{http://search.yahoo.com/mrss/}content', 'enclosure'):
                media_type = child.get('type', '')
                media_url = child.get('url', '')
                if child.tag != '{http://search.yahoo.com/mrss/}thumbnail':
                    video = video_source(media_url, media_type)
                    if video:
                        videos.append(video)
                        continue
                if child.get('medium') == 'video' or (media_type and not media_type.startswith('image/')):
                    continue
                if not found_media_image and (media_image := safe_url(media_url)):
                    image = media_image
                    found_media_image = True
        tags = [section]
        combined = f'{title} {excerpt.text}'
        treaty = DIPLOMACY.search(combined)
        if key == 'dw' and not (treaty or WORLD.search(combined)):
            continue
        if section == 'Geopolítica' and treaty:
            tags.append('Acordos e tratados')
        if section == 'Acre' and CAPITAL.search(combined):
            tags.append('Rio Branco')
        if section == 'Rio Branco':
            tags.append('Acre')
        multimedia = {'videos': list({video['url']: video for video in videos}.values())} if videos else {}
        entries.append({'feed': key, 'source': name, 'title': title, 'summary': excerpt.text,
                        'date': date.isoformat(), 'url': link, 'image': image,
                        'tags': tags, 'state': state, **authorized_article(key, item, link), **multimedia})
    if not entries:
        raise ValueError('RSS sem notícias recentes válidas')
    return entries


def main():
    previous = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    entries = {entry['url']: entry for entry in previous.get('articles', [])
               if datetime.fromisoformat(entry['date']) > NOW - timedelta(days=120)}
    previous_entries = dict(entries)
    available = dict(previous.get('sources', {}))
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as executor:
        jobs = {executor.submit(fetch, source): source for source in SOURCES}
        for job in concurrent.futures.as_completed(jobs):
            key, name, *_, url = jobs[job]
            try:
                batch = job.result()
            except Exception as error:
                print(f'{key}: {error}')
                continue
            available[key] = {'name': name, 'url': url}
            entries.update((entry['url'], entry) for entry in batch)
            print(f'{key}: {len(batch)} notícias')
    if not entries:
        raise SystemExit('Nenhuma notícia válida disponível.')
    enrich_regional_videos(entries, previous_entries)
    # Bound each publisher independently so national volume cannot displace local news.
    articles = sorted(entries.values(), key=lambda entry: entry['date'], reverse=True)
    counts = {}
    result = []
    for article in articles:
        key = article['feed']
        if counts.get(key, 0) < 48:
            counts[key] = counts.get(key, 0) + 1
            result.append(article)
    data = {'sources': available, 'articles': result}
    if all(data[key] == previous.get(key) for key in data):
        return
    data['updatedAt'] = NOW.isoformat(timespec='seconds')
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':')) + '\n')


if __name__ == '__main__':
    main()
