"""Generate data/marketplace-fixture.json from Josh's Bookshop sheet (docs/Bookshop Aviation Spreadsheet.xlsx).

Stand-in for the backend's public marketplace reads (Backend docs/plans/marketplace.md) until they are hosted.
Mirrors the backend importer: Bookshop link + ISBN-13 checksum + data-sku cross-check, trimmed fields, newlines
kept. The Image cell's <script> is never copied (ruling M2): only its data-sku is compared, then dropped.
Needs openpyxl. Usage: python scripts/marketplace-fixture.py [path-to-xlsx]
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

import openpyxl

SITE = Path(__file__).resolve().parents[1]
SHEET = Path(sys.argv[1]) if len(sys.argv) > 1 else SITE.parent / "docs" / "Bookshop Aviation Spreadsheet.xlsx"
LINK = re.compile(r"^https://bookshop\.org/a/(\d+)/(\d{13})$")
SKU = re.compile(r'data-sku="(\d{13})"')
HEADERS = ["Title", "Author", "Category", "Subcategory", "Affiliate Link", "Image", "Description"]


def slugify(value, limit=80):
    """Same rule as the backend's slugify (src/marketplace/bookshop-import.ts)."""
    value = "".join(c for c in unicodedata.normalize("NFKD", value) if not 0x300 <= ord(c) <= 0x36F)
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")[:limit].rstrip("-")


def isbn13_ok(isbn):
    return sum(int(d) * (1 if i % 2 == 0 else 3) for i, d in enumerate(isbn)) % 10 == 0


rows = list(openpyxl.load_workbook(SHEET, read_only=True).active.iter_rows(values_only=True))
header = [str(c).strip() if c else "" for c in rows[0]]
col = {name: header.index(name) for name in HEADERS}  # ValueError = the sheet changed shape
products, seen, errors = [], set(), []
for number, row in enumerate(rows[1:], start=2):
    cell = lambda name: str(row[col[name]] or "")
    if not any(cell(name).strip() for name in HEADERS):
        continue
    title, author, category, subcategory, link = (cell(n).strip() for n in HEADERS[:5])
    description = cell("Description").replace("\r\n", "\n").strip()
    match = LINK.match(link)
    skus = SKU.findall(cell("Image"))
    if not all([title, author, category, subcategory, description]) or not match:
        errors.append(f"row {number}: missing field or not a Bookshop link")
        continue
    affiliate_id, isbn = match.groups()
    if not isbn13_ok(isbn) or skus != [isbn] or isbn in seen:
        errors.append(f"row {number}: ISBN {isbn} fails checksum, data-sku or is repeated")
        continue
    seen.add(isbn)
    products.append({
        "slug": f"{slugify(title, 60) or 'book'}-{isbn}",
        "title": title,
        "author": author,
        "category": {"slug": slugify(category), "name": category},
        "subcategory": {"slug": slugify(subcategory), "name": subcategory},
        "retailer": "bookshop",
        "affiliateUrl": link,
        "isbn": isbn,
        "bookshop": {"affiliateId": affiliate_id, "isbn": isbn},
        "description": description,
        "featured": False,
        "sourceRow": number,
    })

if errors:
    sys.exit("\n".join(errors))
out = SITE / "data" / "marketplace-fixture.json"
out.write_text(json.dumps({"source": SHEET.name, "products": products}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"{len(products)} products -> {out.relative_to(SITE)}")
