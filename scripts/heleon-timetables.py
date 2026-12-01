"""Hele-On (Hawaiʻi County) weekday morning-peak buses per stop, from the
county's PDF timetables, for scripts/inputs/heleon_peak_stops.csv. Hele-On's
published GTFS feed is from 2024; its 2026 schedules are PDFs only.

Reads each PDF with `pdftotext -table` (xpdf or poppler). A timetable is a
grid: a row of stop IDs ("ID#"), then one row of times per trip ("---" = not
served). Sunday/holiday and Saturday-only grids are skipped. A layover "a to
b" is one bus, counted at its departure, and a grid's last stop is the
trip's arrival, where no one boards, so it is not counted (as
scripts/bus-stops.mjs leaves out pickup_type 1). Counts buses in 7:00-7:59
and 8:00-8:59 at each stop by route: main rule = one route 4+ in each hour;
combined = all routes at the stop together.

Limits: the intercity routes (1, 2, 10, 12, 40, 60, 76, 80, 90, 301) and
Route 204 use other layouts and are reported with 0 grids; their peak buses
at a hub must be added by hand from the PDF. Rows shorter than the stop row
(a trip that skips stops) are skipped and counted on stderr.

Usage: python scripts/heleon-timetables.py <folder of route PDFs>
"""
import os
import re
import subprocess
import sys
from collections import defaultdict

ROOT = sys.argv[1]
CELL = re.compile(r"^(?:---|\d{1,2}:\d\d\s*(?:AM|PM)?(?:\s*to\s*\d{1,2}:\d\d\s*(?:AM|PM)?)?)$")


def minutes(cell):
    parts = re.findall(r"(\d{1,2}):(\d\d)", cell)
    ampm = re.findall(r"AM|PM", cell)
    if not parts or not ampm:
        return None
    h, m = map(int, parts[-1])
    if ampm[-1] == "PM" and h != 12:
        h += 12
    if ampm[-1] == "AM" and h == 12:
        h = 0
    return h * 60 + m


counts = defaultdict(lambda: defaultdict(lambda: [0, 0]))
report = {}
short = defaultdict(int)
for dirpath, _, files in os.walk(ROOT):
    for f in sorted(files):
        if not f.lower().endswith(".pdf"):
            continue
        route = re.match(r"Route (\d+)", f).group(1)
        text = subprocess.run(["pdftotext", "-table", os.path.join(dirpath, f), "-"], capture_output=True, text=True).stdout
        lines = text.splitlines()
        heading, ids, grids, trips = "", None, 0, 0
        for line in lines:
            if re.search(r"Route \d+.*\(|Monday|Sunday|Saturday|Daily|Weekday", line):
                heading = line
            cells = [c.strip() for c in re.split(r"\s{2,}", line.strip()) if c.strip()]
            id_row = False
            if cells and re.match(r"(Stop )?(ID)?#", cells[0]):
                head = re.sub(r"^(Stop )?(ID)?#\s*", "", cells[0])
                cells = ([head] if head else []) + cells[1:]
                id_row = True
            elif cells and all(re.fullmatch(r"\d{3,4}|TBA", c) for c in cells) and len(cells) >= 3:
                id_row = True  # "Bus Stop ID" heading, IDs on their own line
            if id_row:
                ids = cells if cells and all(re.fullmatch(r"\d{3,4}|TBA", c) for c in cells) else None
                if ids:
                    grids += 1
                    weekday = not re.search(r"Sunday|Holiday", heading) or re.search(r"Monday|Daily|Weekday", heading)
                    if re.search(r"\(Saturday", heading):
                        weekday = False
                continue
            if ids and cells and all(CELL.match(c) for c in cells):
                if not weekday:
                    continue
                if len(cells) != len(ids):
                    # a short row: which stops it skips is not in the text
                    if any(t is not None and 420 <= t < 540 for t in map(minutes, cells)):
                        short[route] += 1
                    continue
                trips += 1
                # the last stop is the trip's arrival, where no one boards
                # (as bus-stops.mjs leaves out pickup_type 1)
                for sid, c in zip(ids[:-1], cells[:-1]):
                    t = minutes(c)
                    if t is None:
                        continue
                    if 420 <= t < 480:
                        counts[sid][route][0] += 1
                    elif 480 <= t < 540:
                        counts[sid][route][1] += 1
            elif ids and cells and not any(re.search(r"\d:\d\d", c) for c in cells):
                pass
        report[route] = (grids, trips)

for r, (g, t) in sorted(report.items(), key=lambda kv: int(kv[0])):
    print(f"route {r}: {g} grids, {t} weekday trips, {short[r]} short peak rows skipped", file=sys.stderr)
print("stop,routes,peak7,peak8,one_route,combined")
for sid, by in sorted(counts.items(), key=lambda kv: -sum(min(a, b) for a, b in kv[1].values())):
    p7 = sum(a for a, _ in by.values())
    p8 = sum(b for _, b in by.values())
    if p7 + p8 == 0:
        continue
    one = any(a >= 4 and b >= 4 for a, b in by.values())
    print(f'{sid},{"+".join(sorted(by, key=int))},{p7},{p8},{one},{p7 >= 4 and p8 >= 4}')
