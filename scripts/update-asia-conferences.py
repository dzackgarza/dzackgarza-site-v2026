import argparse
import json
import re
from datetime import date, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.request import urlopen
from zoneinfo import ZoneInfo

SOURCE = "https://www.hiroleetanaka.com/index.php?pageID=conferences"
TOKYO = "https://www.ms.u-tokyo.ac.jp/~konno/Conference/Trends27.html"
ASIA = re.compile(
    r"\b(?:afghanistan|armenia|azerbaijan|bahrain|bangladesh|bhutan|brunei|cambodia|china|cyprus|georgia|"
    r"hong kong|india|indonesia|iran|iraq|israel|japan|jordan|kazakhstan|kuwait|kyrgyzstan|laos|lebanon|"
    r"macao|macau|malaysia|maldives|mongolia|myanmar|nepal|oman|pakistan|palestine|philippines|qatar|"
    r"saudi arabia|singapore|south korea|north korea|korea|sri lanka|syria|taiwan|tajikistan|thailand|"
    r"timor.leste|turkmenistan|turkey|türkiye|uae|united arab emirates|uzbekistan|vietnam|viet nam|yemen|"
    r"tokyo|kyoto|osaka|tohoku|nagoya|hokkaido|okinawa|saitama|tsukuba|waseda|hiroshima|kobe|"
    r"taipei|hsinchu|taichung|tainan|kaohsiung|beijing|peking|shanghai|shenzhen|hangzhou|chengdu|"
    r"nanjing|wuhan|guangzhou|fudan|tsinghua|westlake|seoul|daejeon|busan|kaist|postech|"
    r"bangkok|hanoi|ho chi minh|jakarta|bandung|manila|kuala lumpur|delhi|mumbai|bengaluru|"
    r"bangalore|chennai|hyderabad|kolkata|pune|tifr|iisc|icts|iiser|chandigarh|jerusalem|tel aviv|istanbul)\b",
    re.I,
)
NON_ASIA = re.compile(
    r"\b(?:lancaster|london|slmath|chicago|sydney|melbourne|uk|usa|united states|united kingdom|"
    r"canada|australia|new zealand|france|germany|switzerland|italy|spain|portugal|netherlands|"
    r"belgium|sweden|norway|denmark|finland|austria|poland|brazil|mexico|argentina|chile|"
    r"colombia|south africa|icerm|oberwolfach|banff|cirm|msri)\b",
    re.I,
)
COUNT = re.compile(r"^(Ongoing|Future) events \((\d+)\)$")
MONTH = r"Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec"
WHEN = re.compile(rf"^(\d{{4}}) ({MONTH}) (\d{{1,2}})(?:\s*[-–]\s*(?:(\d{{4}}) )?(?:({MONTH}) )?(\d{{1,2}}))?$")


def clean(text):
    return " ".join(text.split())


class Listing(HTMLParser):
    def __init__(self):
        super().__init__()
        self.heading = None
        self.section = None
        self.counts = {}
        self.tables = {}
        self.in_table = False
        self.cells = None
        self.pieces = None
        self.anchor = None
        self.href = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "h3":
            self.heading = []
        elif tag == "table" and self.section is not None and "conference" in attrs.get("class", "").split():
            self.in_table = True
        elif tag == "tr" and self.in_table:
            self.cells = []
        elif tag == "td" and self.cells is not None:
            self.pieces, self.anchor, self.href = [[]], None, None
        elif tag == "a" and self.pieces is not None and self.href is None:
            self.href = attrs.get("href")
            self.anchor = []
        elif tag == "br" and self.pieces is not None:
            self.pieces.append([])

    def handle_endtag(self, tag):
        if tag == "h3" and self.heading is not None:
            title = clean("".join(self.heading))
            self.heading = None
            self.section = None
            if match := COUNT.fullmatch(title):
                self.section = match[1]
                self.counts[self.section] = int(match[2])
                self.tables[self.section] = []
        elif tag == "a" and isinstance(self.anchor, list):
            self.anchor = clean("".join(self.anchor))
        elif tag == "td" and self.pieces is not None:
            self.cells.append((clean("".join(self.pieces[0])), self.anchor, self.href))
            self.pieces = None
        elif tag == "tr" and self.cells is not None:
            self.tables[self.section].append(self.cells)
            self.cells = None
        elif tag == "table":
            self.in_table = False

    def handle_data(self, data):
        if self.heading is not None:
            self.heading.append(data)
        if self.pieces is not None:
            self.pieces[-1].append(data)
            if isinstance(self.anchor, list):
                self.anchor.append(data)


def date_range(text):
    match = WHEN.fullmatch(text)
    if not match:
        raise ValueError(f"Unrecognized date range: {text}")
    year, month, day, end_year, end_month, end_day = match.groups()
    start = datetime.strptime(f"{year} {month} {day}", "%Y %b %d").date()
    end = datetime.strptime(f"{end_year or year} {end_month or month} {end_day or day}", "%Y %b %d").date()
    if end < start:
        raise ValueError(f"Reversed date range: {text}")
    return start, end


def events(html, today):
    source = Listing()
    source.feed(html)
    if set(source.counts) != {"Future", "Ongoing"}:
        raise ValueError("Expected the source's Future and Ongoing sections.")
    for name, count in source.counts.items():
        if count != len(source.tables[name]):
            raise ValueError(f"{name}: expected {count} source entries, parsed {len(source.tables[name])}.")
    found, unknown = {}, set()
    for row in source.tables["Ongoing"] + source.tables["Future"]:
        (combined, linked, link), (when, _, _) = row
        if linked:
            title, venue = linked, combined.removeprefix(linked).lstrip(". ")
        else:
            title, venue = combined.rsplit(". ", 1)
        if not title or not venue:
            raise ValueError(f"Missing title or venue: {combined}")
        start, end = date_range(when)
        if end < today:
            continue
        in_asia, outside_asia = ASIA.search(venue), NON_ASIA.search(venue)
        if bool(in_asia) == bool(outside_asia):
            unknown.add(venue)
            continue
        if not in_asia:
            continue
        if title == "Trends in Modern Geometry: Second Series, 2027" and not link:
            link = TOKYO
        url = urljoin(SOURCE, link.strip()) if link else None
        if url and (urlsplit(url).scheme not in {"http", "https"} or not urlsplit(url).hostname):
            raise ValueError(f"Invalid organizer link for {title}")
        record = {"title": title, "venue": venue, "dates": when,
                  "start": start.isoformat(), "end": end.isoformat(), "url": url}
        key = (title.casefold(), venue.casefold(), start, end)
        if key not in found or (url and not found[key]["url"]):
            found[key] = record
    return sorted(found.values(), key=lambda x: (x["start"], x["title"].casefold())), sorted(unknown)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("--source-file", type=Path)
    parser.add_argument("--today", type=date.fromisoformat)
    args = parser.parse_args()
    today = args.today or datetime.now(ZoneInfo("Asia/Taipei")).date()
    if args.source_file:
        html = args.source_file.read_text()
    else:
        with urlopen(SOURCE, timeout=30) as response:
            data = response.read(2_000_001)
            if len(data) > 2_000_000:
                raise ValueError("Conference source too large.")
            html = data.decode(response.headers.get_content_charset() or "utf-8")
    records, unknown = events(html, today)
    if unknown:
        print("Unclassified venues (not included): " + "; ".join(unknown))
    snapshot = {"checked": today.isoformat(), "events": records}
    args.output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
