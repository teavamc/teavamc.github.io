"""Wire a deployed Worker into Pages and the page generator."""
import re
import sys
from pathlib import Path

endpoint = sys.argv[1].rstrip('/')
if not re.fullmatch(r'https://teavamc-readers\.[a-zA-Z0-9-]+\.workers\.dev', endpoint):
    raise SystemExit('Expected the HTTPS teavamc-readers workers.dev URL')
root = Path(__file__).resolve().parents[1]
for page in [root / 'index.html',root / '_build/reader.html', *root.glob('notes/**/index.html'), *root.glob('contributions/**/index.html')]:
    html = page.read_text()
    match = re.search(r'<meta name="reader-service" content="([^"]*)">', html)
    if not match:
        raise SystemExit(f'Missing analytics configuration in {page}')
    old = match[1]
    if old:
        html = html.replace("connect-src 'self' "+old,"connect-src 'self'")
    html = html.replace("connect-src 'self'","connect-src 'self' "+endpoint)
    page.write_text(html.replace(match[0], f'<meta name="reader-service" content="{endpoint}">'))
