"""Rebuild/verify the demonstration's kcal values from the original USDA SR Legacy CSV archive."""
from pathlib import Path
from hashlib import sha256
import argparse
import csv
import io
import json
import zipfile

ARCHIVE = 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip'
DIGEST = 'b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0'
PAGE = Path(__file__).with_name('kitchen.html')
MARKER = '<script type="application/json" id="food-data">'
PICKS = """
169756 大米（生长粒米）
169757 米饭（熟长粒米）
169702 小米（生）
168914 米粉（熟）
169732 鸡蛋面（熟）
170026 土豆（生带皮）
169999 甜玉米粒（水煮）
171287 鸡蛋（生去壳）
173424 水煮蛋（去壳）
171077 鸡胸肉（生去皮）
168249 猪里脊（生瘦肉）
175179 虾仁（生）
172475 硬豆腐（生）
172217 全脂牛奶
175215 强化无糖豆奶
170457 番茄（生）
168409 黄瓜（生带皮）
170379 西兰花（生）
168462 菠菜（生）
170427 青椒（生）
169242 鲜香菇（生）
169230 蒜（生）
170005 小葱（生）
169979 大白菜（生）
171411 大豆油
171016 芝麻油
169655 白砂糖
174277 酱油（含大豆和小麦）
171688 苹果（带皮）
173944 香蕉（去皮）
"""


def extract(path):
    if sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError('Expected the original 2018 CSV archive. Check the file and source.')
    picks = dict(line.split() for line in PICKS.strip().splitlines())
    kcal, names = {}, {}
    with zipfile.ZipFile(path) as z:
        def rows(table):
            filename = next(n for n in z.namelist() if n.endswith('/' + table + '.csv'))
            with io.TextIOWrapper(z.open(filename), encoding='utf-8-sig') as f:
                yield from csv.DictReader(f)
        for row in rows('food'):
            if row['fdc_id'] in picks:
                names[row['fdc_id']] = row['description']
        for row in rows('food_nutrient'):
            i = row['fdc_id']
            if i in picks and row['nutrient_id'] == '1008':
                assert i not in kcal
                kcal[i] = float(row['amount'])
    assert picks.keys() == names.keys() == kcal.keys() and len(picks) == 30
    return [[int(i), label, kcal[i], names[i]] for i, label in picks.items()]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=ARCHIVE)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--update', action='store_true', help='Refresh the data inside kitchen.html')
    options = parser.parse_args()
    table = extract(options.archive)
    before, after = PAGE.read_text(encoding='utf-8').split(MARKER)
    current, suffix = after.split('</script>', 1)
    if options.update:
        data = json.dumps(table, ensure_ascii=False).replace('<', r'\u003c')
        PAGE.write_bytes((before + MARKER + data + '</script>' + suffix).encode('utf-8'))
    elif json.loads(current) != table:
        raise SystemExit('Inconsistent ingredient data')
    print('SR Legacy verified:', len(table), 'entries, kcal per 100 g')
