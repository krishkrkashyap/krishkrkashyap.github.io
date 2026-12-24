"""Draw the 1200 x 630 picture shown when an article is shared.

    python build-cards.py            all articles
    python build-cards.py my-slug    one article

Uses the homepage portrait as the background. Needs Node, Pillow and
Playwright with Chromium. Run `node build-seo.js` afterwards.
"""
import functools
import http.server
import io
import json
import os
import subprocess
import sys
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'assets', 'cards')

CSS = """
.nav, .dock, #ribbon, #spark, .hero-copy { display: none !important; }
html, body { overflow: hidden !important; }
#card { position: fixed; left: 64px; top: 58px; width: 600px; color: #eceaea; }
#card p { font: 900 118px/.92 Display; letter-spacing: -.01em; text-wrap: balance; }
#site { position: fixed; left: 64px; bottom: 44px; color: #eceaea; font: 700 27px/1.4 Archivo; }
#site b { display: block; color: #e63a32; }
"""

# largest size that keeps the title inside its column and clear of the address
FIT = """title => {
  const p = document.querySelector('#card p');
  p.textContent = title;
  for (let s = 118; s > 50; s -= 2) {
    p.style.fontSize = s + 'px';
    if (p.offsetHeight <= 410 && p.scrollWidth <= 600) return s;
  }
  return 0;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    posts = json.loads(subprocess.check_output(
        ['node', '-e', "console.log(JSON.stringify(require('./posts.js').map((p) => [p.slug, p.searchTitle || p.title])))"], cwd=ROOT))
    wanted = [p for p in posts if len(sys.argv) < 2 or p[0] in sys.argv[1:]]
    os.makedirs(OUT, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        # the portrait refuses software drawing unless it is asked for by name
        browser = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader'])
        # reduced motion holds the portrait still, so every picture matches
        page = browser.new_page(viewport={'width': 1200, 'height': 630}, reduced_motion='reduce')
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.add_style_tag(content=CSS)
        page.evaluate("""() => document.body.insertAdjacentHTML('beforeend',
          '<div id="card"><p></p></div><div id="site">Krish Kumar<b>krishkrkashyap.github.io</b></div>')""")
        # a resize makes the portrait redraw for this frame
        for width in (1201, 1200):
            page.set_viewport_size({'width': width, 'height': 630})
            page.wait_for_timeout(700)
        page.evaluate('() => document.fonts.ready.then(() => 0)')
        for slug, title in wanted:
            size = page.evaluate(FIT, title.replace("'", '\u2019'))
            assert size, f'title does not fit: {title}'
            page.wait_for_timeout(60)
            shot = Image.open(io.BytesIO(page.screenshot())).convert('RGB')
            path = os.path.join(OUT, slug + '.jpg')
            shot.save(path, quality=82, optimize=True, progressive=True)
            print(f'{size}px {os.path.getsize(path) // 1024:4} KB  {slug}')
        browser.close()
    server.shutdown()


if __name__ == '__main__':
    main()
