"""Serve AprovIA and refresh its public catalog every 30 minutes."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
from threading import Thread
import time
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = {'/', '/index.html', '/styles.css', '/app.js', '/icon.svg', '/data/concursos.json'}
PUBLIC.update(f'/images/{image.name}' for image in (ROOT / 'images').glob('*.webp'))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_head(self):
        if urlsplit(self.path).path not in PUBLIC:
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


def refresh(interval):
    while True:
        started = time.monotonic()
        try:
            subprocess.run([sys.executable, str(ROOT / 'scripts' / 'update.py')],
                           check=True, timeout=180)
        except (subprocess.SubprocessError, OSError) as error:
            print(f'Coleta indisponível. Mantendo o último catálogo: {error}', file=sys.stderr, flush=True)
        time.sleep(max(1, interval - (time.monotonic() - started)))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=3000)
    parser.add_argument('--interval', type=int, default=1800)
    args = parser.parse_args()
    if args.interval <= 0:
        parser.error('O intervalo deve ser maior que zero.')
    with ThreadingHTTPServer(('0.0.0.0', args.port), Handler) as server:
        Thread(target=refresh, args=(args.interval,), daemon=True).start()
        print(f'AprovIA em execução na porta {args.port}.', flush=True)
        server.serve_forever()


if __name__ == '__main__':
    main()
