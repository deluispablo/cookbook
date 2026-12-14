import contextlib, io, sys, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import calc  # noqa: E402

CARBONARA = ROOT / "recipes" / "spaghetti-carbonara.md"


def run(path, es=False):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        calc.recipe(path, es=es)
    return out.getvalue()


def per_serving(output):
    return next(l for l in output.splitlines() if "per serving" in l or "por ración" in l)


class CalcTest(unittest.TestCase):
    def test_en_unchanged(self):
        self.assertIn("| 2.44 | 658 |", per_serving(run(CARBONARA)))

    def test_es_per_serving(self):
        md = CARBONARA.read_text(encoding="utf-8").replace("## Ingredients", "## Ingredientes")
        with tempfile.NamedTemporaryFile("w", suffix=".md", delete=False, encoding="utf-8") as f:
            f.write(md)
        out = run(f.name, es=True)
        self.assertIn("| ingrediente | g | coste € |", out)
        row = per_serving(out)
        self.assertTrue(row.startswith("| **por ración (÷4)** | | 1,48 | 658 |"), row)
        self.assertTrue(row.endswith("| 2,2 |"), row)  # 894 mg sodium = 2.2 g salt


if __name__ == "__main__":
    unittest.main()
