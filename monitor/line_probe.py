#!/usr/bin/env python3
"""Measure catalog endpoints from the host running this program."""
import argparse
import concurrent.futures
import datetime
import http.client
import json
import os
from pathlib import Path
import sqlite3
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request

SPEED_TEST_URL = "http://172.19.178.178/speedtest/index.html"
DAY = 24 * 60 * 60


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, response, code, message, headers, new_url):
        return None


def read_endpoints(catalog_path):
    source = catalog_path.read_text(encoding="utf-8")
    catalog, _ = json.JSONDecoder().raw_decode(source.split("window.KSB_CATEGORIES =", 1)[1].lstrip())
    endpoints = {"speedtest": SPEED_TEST_URL}
    for category in catalog:
        for entry in category["links"]:
            url = urllib.parse.urlsplit(entry["url"])
            if url.scheme in {"http", "https"} and url.hostname and url.username is None:
                endpoints[str(entry["id"])] = entry["url"]
    return endpoints


def check_url(url):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    request = urllib.request.Request(url, headers={
        "User-Agent": "XtremeX-Line-Monitor/1", "Cache-Control": "no-cache"
    })
    started = time.monotonic()
    try:
        with opener.open(request, timeout=5) as response:
            code = response.status
    except urllib.error.HTTPError as response:
        code = response.code
        response.close()
    except (OSError, ValueError, http.client.HTTPException):
        return {"state": "offline", "latencyMs": None, "code": None}
    latency = round((time.monotonic() - started) * 1000)
    state = "online" if 200 <= code < 400 else "limited" if 400 <= code < 500 else "offline"
    return {"state": state, "latencyMs": latency, "code": code}


def write_snapshot(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as output:
        temporary = Path(output.name)
        json.dump(data, output, separators=(",", ":"))
    try:
        os.chmod(temporary, 0o644)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def record_checks(database, endpoints, results, timestamp):
    database.executemany(
        "INSERT INTO checks (url, timestamp, available) VALUES (?, ?, ?)",
        [(url, timestamp, int(result["state"] == "online")) for url, result in results.items()]
    )
    database.execute("DELETE FROM checks WHERE timestamp < ?", (timestamp - DAY,))
    totals = {
        url: (count, up)
        for url, count, up in database.execute(
            "SELECT url, COUNT(*), SUM(available) FROM checks GROUP BY url"
        )
    }
    database.commit()
    records = {}
    for key, url in endpoints.items():
        samples, up = totals[url]
        records[key] = {
            **results[url], "url": url, "samples": samples,
            "upSamples": up, "uptime": round(100 * up / samples, 1)
        }
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=Path(__file__).resolve().parents[1] / "assets/js/catalog.js")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--database", type=Path, required=True)
    parser.add_argument("--interval", type=int, default=60)
    parser.add_argument("--once", action="store_true")
    args = parser.parse_args()
    if not args.once and args.interval < 30:
        parser.error("--interval must be at least 30 seconds")
    args.database.parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(args.database) as database, concurrent.futures.ThreadPoolExecutor(max_workers=12) as workers:
        database.execute("CREATE TABLE IF NOT EXISTS checks (url TEXT, timestamp INTEGER, available INTEGER)")
        database.execute("CREATE INDEX IF NOT EXISTS checks_timestamp ON checks(timestamp)")
        while True:
            cycle_start = time.monotonic()
            endpoints = read_endpoints(args.catalog)
            urls = list(dict.fromkeys(endpoints.values()))
            results = dict(zip(urls, workers.map(check_url, urls)))
            measured_at = datetime.datetime.now(datetime.timezone.utc)
            records = record_checks(database, endpoints, results, int(measured_at.timestamp()))
            write_snapshot(args.output, {"version": 1, "checkedAt": measured_at.isoformat(), "results": records})
            if args.once:
                return
            time.sleep(max(1, args.interval - (time.monotonic() - cycle_start)))


if __name__ == "__main__":
    main()
