"""Bundle local sources and our licensed assets into one offline document."""
import base64
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / 'release' / '小满食记.html'
def build():
    root = HERE.parent
    def asset(src):
        path=(HERE/src).resolve()
        assert path.is_relative_to(root) and path.is_file()
        return path
    def data(src):
        t='svg+xml' if src.endswith('svg') else 'png'
        return 'data:image/'+t+';base64,'+base64.b64encode(asset(src).read_bytes()).decode()
    def inline(m):
        code=asset(m[1]).read_text(encoding='utf-8')
        assert '</script' not in code.lower()
        return '<script>\n'+code+'\n</script>'
    page=(HERE/'index.html').read_text(encoding='utf-8')
    page=page.replace("script-src 'self'","script-src 'unsafe-inline'").replace("style-src 'self'","style-src")
    page=page.replace('<link rel="stylesheet" href="style.css">','<style>\n'+asset('style.css').read_text(encoding='utf-8')+'\n</style>')
    page=page.replace('logo.svg',data('logo.svg'))
    page=re.sub(r'<script src="([^"]+)"></script>',inline,page)
    page=page.replace('src="bowl.png"','src="'+data('bowl.png')+'"')
    license_text=(root/'web/icons/LUCIDE-LICENSE.txt').read_text(encoding='utf-8')
    assert '-->' not in license_text
    page=page.replace('</head>','<!--\n'+license_text+'\n-->\n</head>')
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_bytes(page.encode('utf-8'))
    print('Offline HTML',OUT.stat().st_size,'bytes')

if __name__=='__main__': build()
