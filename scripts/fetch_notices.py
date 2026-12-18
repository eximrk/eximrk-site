"""Reads the latest DGFT notifications, public notices, trade notices and circulars
from dgft.gov.in and saves them to data/notices.json for the website."""
import json
import re
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser

SOURCES = [
    ("notification", "Notification", "https://www.dgft.gov.in/CP/?opt=notification"),
    ("public-notice", "Public notice", "https://www.dgft.gov.in/CP/?opt=public-notice"),
    ("trade-notice", "Trade notice", "https://www.dgft.gov.in/CP/?opt=trade-notice"),
    ("circular", "Policy circular", "https://www.dgft.gov.in/CP/?opt=circular"),
]
KEEP = 10
OUT = "data/notices.json"
IST = timezone(timedelta(hours=5, minutes=30))
DATE = re.compile(r"\b(\d{2})/(\d{2})/(\d{4})\b")
NUMBER = re.compile(r"^\d{1,4}\s*/\s*\d{4}")
PDF_HOST = "https://content.dgft.gov.in/"


class TableRows(HTMLParser):
    """Collects each table row's cell texts and links."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows, self.row, self.cell = [], None, None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = {"cells": [], "links": []}
        elif tag in ("td", "th") and self.row is not None:
            self.cell = []
        elif tag == "a" and self.row is not None:
            href = dict(attrs).get("href")
            if href:
                self.row["links"].append(href.strip())

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.row is not None and self.cell is not None:
            self.row["cells"].append(" ".join("".join(self.cell).split()))
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = None

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)


def fetch(url):
    request = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9",
        "Referer": "https://www.dgft.gov.in/CP/",
    })
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read().decode("utf-8", "replace")


def parse(html):
    parser = TableRows()
    parser.feed(html)
    items = []
    for order, row in enumerate(parser.rows):
        cells = [c for c in row["cells"] if c]
        found = DATE.search(" ".join(cells))
        link = next((h for h in row["links"] if h.startswith(PDF_HOST)), None)
        if len(cells) < 3 or not found or not link:
            continue
        day, month, year = found.groups()
        try:
            date = datetime(int(year), int(month), int(day)).strftime("%Y-%m-%d")
        except ValueError:
            continue
        number = next((c for c in cells if NUMBER.match(c)), "")
        title = max(cells, key=len)
        if len(title) < 15:
            continue
        items.append({
            "number": re.sub(r"\s+", "", number),
            "title": title,
            "date": date,
            "url": urllib.parse.quote(link, safe=":/%()-_.~"),
            "_order": order,
        })
    items.sort(key=lambda x: (x["date"], -x["_order"]), reverse=True)
    for item in items:
        del item["_order"]
    return items[:KEEP]


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            old = json.load(f)
    except (OSError, ValueError):
        old = {"items": {}}
    items, worked = {}, 0
    for kind, label, url in SOURCES:
        try:
            found = parse(fetch(url))
            if not found:
                raise ValueError("no rows recognised; the page layout may have changed")
            items[kind] = found
            worked += 1
            print(f"{label}: {len(found)} items, latest {found[0]['number']} of {found[0]['date']}")
        except Exception as error:  # keep the last good list for this source
            items[kind] = old.get("items", {}).get(kind, [])
            print(f"::warning::{label}: could not update ({error})")
    if worked == 0:
        # DGFT sometimes blocks automated reads; keep the last good list and finish without an error
        print("::warning::No DGFT page could be read; keeping the last saved notices.")
        return
    if items == old.get("items"):
        print("No new notices.")
        return
    data = {
        "source": "Directorate General of Foreign Trade, dgft.gov.in",
        "updated": datetime.now(IST).isoformat(timespec="minutes"),
        "labels": {kind: label for kind, label, _ in SOURCES},
        "pages": {kind: url for kind, _, url in SOURCES},
        "items": items,
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("Saved new notices.")


if __name__ == "__main__":
    main()
