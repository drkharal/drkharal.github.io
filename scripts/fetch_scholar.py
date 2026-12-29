#!/usr/bin/env python3
"""Fetch publications from Anish Kharal's Google Scholar profile and write data/publications.json."""

from __future__ import annotations

import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

SCHOLAR_USER = "6iDSWIkAAAAJ"
SCHOLAR_URL = f"https://scholar.google.com/citations?user={SCHOLAR_USER}&hl=en&pagesize=100"
REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = REPO_ROOT / "data" / "publications.json"
JEKYLL_DATA_PATH = REPO_ROOT / "_data" / "publications.json"


def strip_tags(text: str) -> str:
    return html.unescape(re.sub(r"<.*?>", "", text)).strip()


def classify_topic(title: str, venue: str) -> str:
    blob = f"{title} {venue}".lower()
    if any(k in blob for k in ("transcriptom", "cell atlas", "single-nuclei", "snrna")):
        return "transcriptomics"
    if any(k in blob for k in ("blood flow", "capillary", "vessel", "vascular", "flicker", "iop challenge")):
        return "vascular"
    if any(k in blob for k in ("choroid", "vep", "quality of life", "refractive error", "myopic", "anisometropia", "eye shell")):
        return "clinical"
    return "rnfl"


def fetch_html(url: str) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
            ),
            "Accept-Language": "en-US,en;q=0.9",
        },
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        return resp.read().decode("utf-8", errors="replace")


def parse_scholar(page: str) -> dict:
    lower = page.lower()
    if "captcha" in lower or "sorry/index" in lower or "unusual traffic" in lower:
        raise RuntimeError("Google Scholar returned an anti-bot/CAPTCHA page.")

    # Parse citation summary table (All time: citations, h-index, i10-index)
    stat_cells = re.findall(r'<td class="gsc_rsb_std">(\d+)</td>', page)
    stats = {}
    if len(stat_cells) >= 5:
        stats = {
            "totalCitations": int(stat_cells[0]),
            "hIndex": int(stat_cells[2]),
            "i10Index": int(stat_cells[4]),
        }

    rows = re.findall(r'<tr class="gsc_a_tr">(.*?)</tr>', page, re.S)
    if not rows:
        raise RuntimeError("No publication rows found in Google Scholar response.")

    seen_titles: set[str] = set()
    publications = []

    for row in rows:
        title_match = re.search(r'<a[^>]*href="([^"]*)"[^>]*class="gsc_a_at"[^>]*>(.*?)</a>', row, re.S)
        if not title_match:
            title_match = re.search(r'class="gsc_a_at"[^>]*href="([^"]*)"[^>]*>(.*?)</a>', row, re.S)

        href = html.unescape(title_match.group(1)) if title_match else ""
        title = strip_tags(title_match.group(2)) if title_match else ""
        if not title:
            continue

        # Normalize key to collapse duplicate Scholar index entries (e.g., "Research Article ...")
        norm_title = re.sub(r"^research article\s+", "", title.lower()).strip()
        norm_title = re.sub(r"[^a-z0-9]+", " ", norm_title).strip()
        if norm_title in seen_titles:
            continue
        seen_titles.add(norm_title)

        metas = re.findall(r'<div class="gs_gray">(.*?)</div>', row, re.S)
        authors = strip_tags(metas[0]) if len(metas) > 0 else ""
        venue = strip_tags(metas[1]) if len(metas) > 1 else ""

        year_match = re.search(r'class="gsc_a_h gsc_a_hc gs_ibl">(.*?)</span>', row, re.S)
        year_str = strip_tags(year_match.group(1)) if year_match else ""
        year = int(year_str) if year_str.isdigit() else None

        cite_match = re.search(r'class="gsc_a_ac gs_ibl">(.*?)</a>', row, re.S)
        cite_str = strip_tags(cite_match.group(1)) if cite_match else ""
        citations = int(cite_str) if cite_str.isdigit() else 0

        item_url = f"https://scholar.google.com{href}" if href.startswith("/") else SCHOLAR_URL

        publications.append(
            {
                "title": title,
                "authors": authors,
                "venue": venue,
                "year": year,
                "citations": citations,
                "topic": classify_topic(title, venue),
                "url": item_url,
            }
        )

    # Sort newest year first, then highest citations
    publications.sort(key=lambda p: (p["year"] or 0, p["citations"]), reverse=True)

    return {
        "profile": {
            "name": "Anish Kharal, B. Optom., Ph.D.",
            "scholarUser": SCHOLAR_USER,
            "scholarUrl": f"https://scholar.google.com/citations?user={SCHOLAR_USER}&hl=en",
        },
        "stats": stats,
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "count": len(publications),
        "publications": publications,
    }


def main() -> int:
    try:
        raw_html = fetch_html(SCHOLAR_URL)
        payload = parse_scholar(raw_html)
    except (urllib.error.URLError, RuntimeError, ValueError) as exc:
        print(f"[warn] Could not refresh from Google Scholar: {exc}", file=sys.stderr)
        # Keep existing JSON intact in CI rather than overwriting or failing loudly if desired
        if OUT_PATH.exists() and os.environ.get("ALLOW_KEEP_EXISTING") == "1":
            print("[info] Keeping existing data/publications.json untouched.")
            return 0
        return 1

    serialized = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    for target in (OUT_PATH, JEKYLL_DATA_PATH):
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(serialized, encoding="utf-8")
    print(f"[ok] Wrote {payload['count']} publications to {OUT_PATH} and {JEKYLL_DATA_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
