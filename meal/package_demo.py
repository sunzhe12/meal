"""Package the tested personal edition only. Never include user data or signing keys."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'release'

def main():
    html = OUT / '小满食记.html'
    apk = OUT / '小满食记.apk'
    with ZipFile(apk) as contents:
        if contents.read('assets/index.html') != html.read_bytes():
            raise RuntimeError('APK and HTML differ. Run python android/build.py --meal and test again.')
    demos = {
        html.name: html,
        apk.name: apk,
        '使用说明.md': ROOT / 'docs/MEAL_GUIDE.md',
        **{'预览/' + key + '.png': ROOT / 'docs/preview' / ('meal-' + name + '.png')
           for key, name in [('首页', 'home'), ('周报', 'week'), ('深色模式', 'dark'), ('AI 助手', 'ask'),
                             ('吃前查', 'alerts'), ('营养估算', 'balance'), ('午餐分析', 'analysis')]},
    }
    checksums = OUT / '小满食记-SHA256.txt'
    checksums.write_bytes(''.join(
        f'{sha256(f.read_bytes()).hexdigest()}  {f.name}\n' for f in [html, apk]
    ).encode('utf-8'))
    demos[checksums.name] = checksums
    archive = OUT / '小满食记-个人版.zip'
    with ZipFile(archive, 'w', compression=ZIP_DEFLATED) as bundle:
        for name, path in demos.items():
            bundle.write(path, name)
    with ZipFile(archive) as bundle:
        assert bundle.testzip() is None and set(bundle.namelist()) == set(demos)
        assert all(bundle.read(name) == path.read_bytes() for name, path in demos.items())
    print('Verified', len(demos), 'entries,', archive.stat().st_size, 'bytes')

if __name__ == '__main__':
    main()
