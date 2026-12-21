"""Build the profile skyline from the public calendar. Run with Python 3.10+."""
import re
import time
from datetime import date, datetime, timezone
from html.parser import HTMLParser
from math import sqrt
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree

URL = "https://github.com/users/bavanvrmk/contributions"
OUTPUT = Path(__file__).resolve().parents[1] / "skyline.svg"


class Calendar(HTMLParser):
    def __init__(self):
        super().__init__()
        self.dates = {}
        self.counts = {}
        self.tip = None
        self.total = None

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        if tag == "td" and "data-date" in fields:
            self.dates[fields["id"]] = date.fromisoformat(fields["data-date"])
        if tag == "tool-tip":
            self.tip = fields.get("for")

    def handle_endtag(self, tag):
        if tag == "tool-tip":
            self.tip = None

    def handle_data(self, text):
        match = re.search(r"([0-9,]+) contributions? in the last year", " ".join(text.split()))
        if match:
            self.total = int(match[1].replace(",", ""))
        match = re.match(r"(No|[0-9,]+) contributions? on ", text.strip())
        if self.tip and match:
            self.counts[self.tip] = int(match[1].replace(",", "").replace("No", "0"))

    def weeks(self):
        days = sorted((day, self.counts[key]) for key, day in self.dates.items())
        if not 365 <= len(days) <= 373 or any(
            (b[0] - a[0]).days != 1 for a, b in zip(days, days[1:])
        ):
            raise ValueError("Incomplete GitHub calendar")
        if abs((datetime.now(timezone.utc).date() - days[-1][0]).days) > 1:
            raise ValueError("Stale GitHub calendar")
        if sum(count for _, count in days) != self.total:
            raise ValueError("Calendar does not match GitHub's annual total")
        weeks = []
        for day, count in days:
            if not weeks or day.weekday() == 6:
                weeks.append([day, 0])
            weeks[-1][1] += count
        return weeks, days[-1][0]


def render(weeks, end):
    total = sum(n for _, n in weeks)
    peak = max(n for _, n in weeks) or 1
    svg = [f"""<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="310" viewBox="0 0 1120 310" role="img" aria-labelledby="title">
<title id="title">{total} contributions in the last year through {end}. Each tower represents one week.</title>
<defs>
  <linearGradient id="sky" x2="0" y2="1">
    <stop stop-color="#0c0c25"/><stop offset=".75" stop-color="#372063"/><stop offset="1" stop-color="#b33790"/>
  </linearGradient>
  <linearGradient id="tower" x2="0" y2="1">
    <stop stop-color="#683ba5"/><stop offset="1" stop-color="#140f35"/>
  </linearGradient>
  <pattern id="stars" width="163" height="73" patternUnits="userSpaceOnUse">
    <path d="M11 13h1v1h-1zM60 58h2v2h-2zM134 30h1v1h-1z" fill="#c7adff"/>
  </pattern>
</defs>
<path fill="url(#sky)" d="M0 0h1120v256H0z"/>
<path fill="url(#stars)" d="M0 85h1120v171H0z"/>
<path fill="#100e29" d="M0 255h1120v55H0z"/>
<g font-family="Consolas,monospace" fill="#dfd5ff" font-size="17">
<text x="32" y="51" fill="#72fce3" font-size="28" font-weight="bold">{total:,} contributions</text>
<text x="1087" y="49" text-anchor="end">Last year · through {end:%d %b %Y}</text>"""]
    step = 1060 / len(weeks)
    for i, (day, count) in enumerate(weeks):
        x = round(30 + step * i)
        if i % 8 == 0:
            svg.append(f'<text x="{x}" y="289">{day:%b %d}</text>')
        if not count:
            svg.append(f'<path d="M{x} 254h16" stroke="#ba83ed" stroke-width="2"/>')
            continue
        height = round(170 * sqrt(count / peak))
        top = 255 - height
        neon = "#ff83c6" if count < peak else "#72fce3"
        svg.append(f'<g><title>Week of {day}: {count}</title>')
        svg.append(f'<rect x="{x}" y="{top}" width="16" height="{height}" fill="url(#tower)"/>')
        svg.append(f'<path d="M{x} {top}h16" stroke="{neon}" stroke-width="3"/>')
        windows = "".join(
            f"M{x + col} {y}h2v3h-2z"
            for y in range(top + 5, 252, 7) for col in (3, 7, 11)
            if (y + col * 3 + i) % 11 > 3
        )
        svg.append(f'<path fill="{neon}" d="{windows}"/></g>')
    return "\n".join(svg + ["</g></svg>", ""])


def main():
    for attempt in range(3):
        try:
            calendar = Calendar()
            with urlopen(Request(URL, headers={"Accept-Language": "en"}), timeout=25) as response:
                calendar.feed(response.read().decode())
            weeks, end = calendar.weeks()
            break
        except (OSError, KeyError, ValueError) as error:
            if attempt == 2:
                raise
            print(f"Retrying calendar download: {error}")
            time.sleep(2 ** attempt)
    svg = render(weeks, end)
    print(ElementTree.fromstring(svg)[0].text)
    OUTPUT.write_text(svg, encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
