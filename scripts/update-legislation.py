"""Collect recent federal legislative activity and official publication records."""
import concurrent.futures
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

OUTPUT = Path(__file__).resolve().parents[1] / 'data' / 'legislation.json'
CAMARA = 'https://dadosabertos.camara.leg.br/api/v2/'
SENADO = 'https://legis.senado.leg.br/dadosabertos/'
NOW = datetime.now(timezone.utc)
TODAY = NOW.astimezone(ZoneInfo('America/Sao_Paulo')).date()
PROPOSALS = ('PEC', 'PL', 'PLP', 'MPV', 'PDL', 'VET')
NORMS = ('EMC', 'LEI', 'LCP', 'DEC', 'DLG', 'MPV', 'RES')


def get(base, path, **params):
    url = base + path + ('?' + urlencode(params) if params else '')
    request = Request(url, headers={'Accept': 'application/json', 'User-Agent': 'Logos Legislation Reader/1.0'})
    with urlopen(request, timeout=10) as response:
        data = response.read(8_000_001)
    if len(data) > 8_000_000:
        raise ValueError('Resposta excede o limite')
    return json.loads(data)


def official_url(value):
    url = urlsplit(value or '')
    if url.scheme == 'https' and url.hostname and url.hostname.endswith(('.leg.br', '.gov.br')):
        return url.geturl()
    return ''


def iso_date(value):
    try:
        return date.fromisoformat(value[:10]).isoformat()
    except (ValueError, TypeError):
        try:
            return datetime.strptime(value, '%d/%m/%Y').date().isoformat()
        except (ValueError, TypeError):
            return ''


def current_date(value):
    parsed = iso_date(value)
    return parsed if parsed and parsed <= TODAY.isoformat() else ''


def rows(value):
    if isinstance(value, list):
        return value
    return [value] if isinstance(value, dict) else []


def camara_list(kind):
    result = get(CAMARA, 'proposicoes', siglaTipo=kind, dataInicio=(TODAY - timedelta(days=45)).isoformat(),
                 itens=12, ordem='DESC', ordenarPor='id')['dados']
    return [entry['id'] for entry in result if isinstance(entry.get('id'), int)]


def camara_detail(identifier):
    data = get(CAMARA, f'proposicoes/{identifier}')['dados']
    status = data.get('statusProposicao') or {}
    state = status.get('descricaoSituacao') or status.get('descricaoTramitacao') or 'Situação não informada'
    kind = data['siglaTipo']
    presented = current_date(data.get('dataApresentacao'))
    status_date = current_date(status.get('dataHora'))
    return {'id': f'camara:{identifier}', 'source': 'Câmara dos Deputados', 'kind': kind,
            'group': 'proposal', 'title': f"{kind} {data['numero']}/{data['ano']}",
            'summary': data.get('ementa') or '', 'status': state, 'presented': presented,
            'date': status_date or presented, 'statusDate': status_date, 'organ': status.get('siglaOrgao') or '',
            'movement': status.get('despacho') or '',
            'url': f'https://www.camara.leg.br/propostas-legislativas/{identifier}',
            'textUrl': official_url(data.get('urlInteiroTeor'))}


def senado_proposals(kind):
    result = get(SENADO, 'processo', sigla=kind, numdias=30)
    if not isinstance(result, list):
        raise ValueError('Lista de processos indisponível')
    entries = []
    for data in result:
        identifier = data.get('id')
        code = data.get('codigoMateria')
        title = data.get('identificacao')
        if not isinstance(identifier, int) or not title:
            continue
        presented = current_date(data.get('dataApresentacao'))
        status_date = current_date(data.get('dataSituacaoAtual'))
        day = status_date or presented
        if not day:
            continue
        url = (f'https://www25.senado.leg.br/web/atividade/materias/-/materia/{code}' if isinstance(code, int)
               else f'{SENADO}processo/{identifier}')
        entries.append({'id': f'senado:{identifier}', 'source': 'Senado Federal / Congresso Nacional',
                        'group': 'proposal', 'kind': kind, 'title': title, 'summary': data.get('ementa') or '',
                        'status': data.get('situacaoAtual') or 'Situação não informada',
                        'presented': presented, 'date': day, 'statusDate': status_date, 'url': url,
                        'textUrl': official_url(data.get('urlDocumento'))})
    return sorted(entries, key=lambda entry: entry['date'], reverse=True)[:30]


def list_norms(kind):
    data = get(SENADO, 'legislacao/lista', tipo=kind, ano=TODAY.year)
    entries = []
    for row in rows((data['ListaDocumento'].get('documentos') or {}).get('documento')):
        identifier = str(row.get('id', ''))
        signed = current_date(row.get('dataassinatura'))
        title = row.get('normaNome')
        if not identifier.isdecimal() or not signed or not title:
            continue
        entries.append({'id': f'norma:{identifier}', 'identifier': identifier, 'kind': kind, 'group': 'norm',
                        'title': title, 'summary': row.get('ementa') or '', 'date': signed, 'signed': signed,
                        'source': 'Legislação Federal · Senado', 'status': 'Consta no catálogo oficial',
                        'url': f'https://legis.senado.leg.br/norma/{identifier}'})
    return sorted(entries, key=lambda entry: entry['date'], reverse=True)[:14]


class LegalParagraphs(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.parts = []
        self.paragraphs = []
        self.feed(markup)
        self.close()

    def handle_starttag(self, tag, attributes):
        if tag == 'p':
            self.parts = []

    def handle_endtag(self, tag):
        if tag == 'p':
            text = ' '.join(''.join(self.parts).split())
            if text and re.match(r'^Art\.\s*\d', text, re.I):
                self.paragraphs.append(text)
            self.parts = []

    def handle_data(self, value):
        self.parts.append(value)


def read_effective_clause(identifier, binary):
    if not str(binary or '').isdecimal():
        return []
    url = f'https://legis.senado.leg.br/norma/{identifier}/publicacao/{binary}'
    request = Request(url, headers={'User-Agent': 'Logos Legislation Reader/1.0'})
    with urlopen(request, timeout=6) as response:
        markup = response.read(1_500_001)
    if len(markup) > 1_500_000:
        return []
    text = LegalParagraphs(markup.decode('utf-8', errors='replace')).paragraphs
    return [paragraph for paragraph in text if len(paragraph) <= 850 and
            re.search(r'\bentra(?:m)? em vigor\b', paragraph, re.I)][:3]


def norm_detail(entry):
    data = get(SENADO, f"legislacao/{entry['identifier']}")['DetalheDocumento']
    documents = rows((data.get('documentos') or {}).get('documento'))
    if not documents:
        return entry
    document = documents[0]
    publications = rows((document.get('publicacoes') or {}).get('publicacao'))
    original = next((pub for pub in publications if pub.get('tipo') == 'PUB' and
                     'Diário Oficial da União' in (pub.get('fonte') or '') and current_date(pub.get('data'))), None)
    entry = {**entry, 'textUrl': official_url((document.get('identificacao') or {}).get('urlDocumento'))}
    if original:
        day = current_date(original['data'])
        entry.update(status='Publicação confirmada no DOU', published=day, date=day,
                     officialGazette=official_url(original.get('urlPubOficial')))
        try:
            clauses = read_effective_clause(entry['identifier'], original.get('idBinario'))
        except (OSError, ValueError):
            pass
        else:
            entry['effectiveChecked'] = True
            if clauses:
                entry['effectiveText'] = clauses
    return entry


def batch(tasks, workers=10):
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as executor:
        pending = {executor.submit(function, argument): label for label, function, argument in tasks}
        for job in concurrent.futures.as_completed(pending):
            label = pending[job]
            try:
                yield label, job.result()
            except (OSError, ValueError, TypeError, KeyError) as error:
                print(f'{label}: {error}')


def main():
    previous = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    retained = {row['id']: row for row in previous.get('entries', [])}
    proposals = [kind for kind in PROPOSALS if kind != 'VET']
    tasks = [(f'senado:{kind}', senado_proposals, kind) for kind in PROPOSALS]
    tasks += [(f'camara:{kind}', camara_list, kind) for kind in proposals]
    tasks += [(f'norma:{kind}', list_norms, kind) for kind in NORMS]
    fetched = set()
    details = []
    for label, result in batch(tasks):
        group = label.split(':')[0]
        if not result:
            continue
        if group == 'camara':
            details.extend((f'camara:{identifier}', camara_detail, identifier) for identifier in result)
        elif group == 'norma':
            for entry in result:
                cached = retained.get(entry['id'], {})
                if cached.get('published') and cached.get('effectiveChecked') and cached['date'] < (TODAY - timedelta(days=3)).isoformat():
                    continue
                retained.setdefault(entry['id'], entry)
                details.append((entry['id'], norm_detail, entry))
            fetched.add(group)
        else:
            retained.update((entry['id'], entry) for entry in result)
            fetched.add(group)
    for label, result in batch(details):
        retained[result['id']] = result
        fetched.add(label.split(':')[0])
    if not fetched:
        if previous.get('entries'):
            print('Fontes indisponíveis. Edição anterior preservada.')
            return
        raise SystemExit('Nenhum registro legislativo disponível.')

    cutoff = (TODAY - timedelta(days=180)).isoformat()
    ordered = sorted(retained.values(), key=lambda row: (row['date'], row['id']), reverse=True)
    counts = {}
    entries = []
    for row in ordered:
        key = (row['source'], row['kind'])
        if (row['date'] >= cutoff or row['kind'] == 'EMC') and counts.get(key, 0) < 35:
            entries.append(row)
            counts[key] = counts.get(key, 0) + 1
    editions = dict(previous.get('sourcesUpdatedAt', {}))
    editions.update({source: NOW.isoformat(timespec='seconds') for source in fetched})
    data = {'updatedAt': NOW.isoformat(timespec='seconds'), 'sourcesUpdatedAt': editions, 'entries': entries}
    temporary = OUTPUT.with_suffix('.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':')) + '\n',
                         encoding='utf-8')
    temporary.replace(OUTPUT)
    print(f'{len(entries)} registros. Fontes consultadas: {", ".join(sorted(fetched))}.')


if __name__ == '__main__':
    main()
