"""Audit only the pinned classifier's label text. Never import or run third-party code."""
import ast
from collections import Counter
import csv
from hashlib import sha256
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
REV = "91a91addeaa0c89b984494d323fc0527aa04786f"
SOURCE = f"https://raw.githubusercontent.com/frotms/Chinese-and-Western-Food-Classification/{REV}/inference.py"
EXPECTED = "c384647c392f03c790a791814ffa7006145044ca5acea51043b9714729a93990"


def check(source):
    if source.stat().st_size > 1_000_000:
        raise ValueError("Expected a small text file")
    tree = ast.parse(source.read_text(encoding="utf-8"))
    expr = next(n.value for n in tree.body if isinstance(n, ast.Assign)
                and any(isinstance(t, ast.Name) and t.id == "CLASSES" for t in n.targets))
    labels = ast.literal_eval(expr)
    if sha256("\n".join(labels).encode()).hexdigest() != EXPECTED:
        raise ValueError("Label order or content changed. Recheck " + SOURCE)
    with (HERE / "coverage.csv").open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == len({r["餐品"] for r in rows}) == 30
    for row in rows:
        idx, level = row["输出序号"], row["匹配"]
        assert level in {"直接", "近似", "缺少"}
        assert bool(idx) == (level != "缺少")
        if idx:
            assert 0 <= int(idx) < len(labels)
        print(row["餐品"], level, idx, labels[int(idx)] if idx else "-")
    print("输出 / 去重 / 忽略大小写去重", len(labels), len(set(labels)), len(set(x.casefold() for x in labels)))
    print("人工对应统计", dict(Counter(r["匹配"] for r in rows)))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Download this text file separately and pass its path as argument: " + SOURCE)
    check(Path(sys.argv[1]))
