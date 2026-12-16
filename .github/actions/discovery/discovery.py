"""Audit deployed sitemap pages. Notify IndexNow only on a matching production release."""
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET


def fetch(url):
    request = Request(url, headers={'User-Agent': 'SiteDiscovery/1.0 (owner SEO check)'})
    with urlopen(request, timeout=20) as response:
        if response.status != 200 or response.url != url:
            raise ValueError(f'Expected a direct 200 response for {url}, got {response.status} at {response.url}')
        if 'noindex' in response.headers.get('X-Robots-Tag', '').lower():
            raise ValueError(f'X-Robots-Tag excludes {url}')
        return response.read().decode('utf-8')


def wait_for_release(origin, revision):
    # During Coolify's rolling swap both containers can serve traffic. Require
    # consistent responses for longer than a Docker health check interval.
    deadline = time.monotonic() + 600
    stable_since = None
    while time.monotonic() < deadline:
        try:
            marker = fetch(f'{origin}/site-revision.txt?probe={time.time_ns()}').strip()
        except HTTPError as error:
            if error.code not in (404, 502, 503, 504):
                raise
            marker = None
        if marker != revision:
            stable_since = None
        elif stable_since is None:
            stable_since = time.monotonic()
        elif time.monotonic() - stable_since >= 45:
            return
        time.sleep(15)
    raise TimeoutError(f'{origin} did not stabilize on {revision}')


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.title = ''
        self.description = ''
        self.text = []
        self.headings = 0
        self.noindex = False
        self.ignored = False
        self.in_title = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ('script', 'style'):
            self.ignored = True
        elif tag == 'title':
            self.in_title = True
        elif tag == 'h1':
            self.headings += 1
        elif tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonicals.append(attrs.get('href'))
        elif tag == 'meta':
            name = attrs.get('name')
            value = attrs.get('content', '')
            if name == 'description':
                self.description = value.strip()
            if name in ('robots', 'bingbot', 'googlebot') and re.search(r'\b(noindex|none)\b', value, re.I):
                self.noindex = True
        elif tag == 'a':
            self.text.append(attrs.get('href', ''))

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.ignored = False
        elif tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data.strip()
        if not self.ignored and data.strip():
            self.text.append(data.strip())

    def fingerprint(self, url):
        if self.noindex or self.headings != 1 or not self.title or not self.description:
            raise ValueError(f'{url}: check indexing directives, title, description and single H1')
        if len(self.canonicals) != 1 or canonical(self.canonicals[0]) != url:
            raise ValueError(f'{url}: incorrect canonical {self.canonicals}')
        return hashlib.sha256('\n'.join([self.description, *self.text]).encode()).hexdigest()


def canonical(url):
    parsed = urlsplit(url)
    return url if parsed.path else url + '/'


def submit(host, urls):
    key_file, = [p for p in Path('public').glob('*.txt') if re.fullmatch('[0-9a-f]{32}', p.stem)]
    key_url = f'https://{host}/{key_file.name}'
    if fetch(key_url).strip() != key_file.stem:
        raise ValueError(f'Incorrect IndexNow key at {key_url}')
    payload = dict(host=host, key=key_file.stem, keyLocation=key_url, urlList=urls)
    request = Request('https://api.indexnow.org/IndexNow', json.dumps(payload).encode(),
                      headers={'Content-Type': 'application/json; charset=utf-8'})
    with urlopen(request, timeout=30) as response:
        if response.status not in (200, 202):
            raise ValueError(f'IndexNow returned HTTP {response.status}')
        print(f'IndexNow: HTTP {response.status} for {len(urls)} URLs. This is not confirmation of indexing.')


def main(host, revision):
    origin = f'https://{host}'
    release = os.environ['GITHUB_REF'] == 'refs/heads/main' and os.environ['GITHUB_EVENT_NAME'] in ('push', 'workflow_dispatch')
    suffix = f'?v={revision}-{time.time_ns()}' if release else ''
    print(f'## Search visibility: {host}\n')
    if release:
        wait_for_release(origin, revision)
    if f'{origin}/sitemap.xml' not in fetch(origin + '/robots.txt' + suffix):
        raise ValueError('robots.txt does not advertise the production sitemap')
    root = ET.fromstring(fetch(origin + '/sitemap.xml' + suffix))
    urls = [canonical(loc.text) for loc in root.findall('{*}url/{*}loc')]
    if origin + '/' not in urls or len(set(urls)) != len(urls):
        raise ValueError('Missing home page or duplicate sitemap URLs')
    state = Path('.discovery.json')
    previous = json.loads(state.read_text()) if state.exists() else {}
    current = {}
    titles = set()
    for url in urls:
        if not url.startswith(origin + '/') or urlsplit(url).query or urlsplit(url).fragment:
            raise ValueError(f'Unexpected sitemap entry: {url}')
        page = Page()
        page.feed(fetch(url + suffix))
        page.close()
        current[url] = page.fingerprint(url)
        if page.title in titles:
            raise ValueError(f'Duplicate title at {url}')
        titles.add(page.title)
    print(f'{len(current)} pages passed: HTTP 200, canonical URL, indexing directives, unique title, description and H1.\n')
    changed = sorted(url for url in current.keys() | previous.keys() if current.get(url) != previous.get(url))
    for url in changed:
        if not url.startswith(origin + '/'):
            raise ValueError(f'Unexpected host in cached URL: {url}')
        status = 'Removed' if url not in current else 'Updated' if url in previous else 'New to snapshot'
        print(f'- {status}: {url}')
    if release and changed:
        print()
        submit(host, changed)
        # Never advance the snapshot on a failed notification or a weekly check.
        state.write_text(json.dumps(current, sort_keys=True))
    elif not release:
        print('\nWeekly check only. No URLs submitted.')
        print(f'[Search Console performance](https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3A{host})')
    else:
        print('No page changes since the last successful submission.')


if __name__ == '__main__':
    main(*sys.argv[1:])
