#!/usr/bin/env python3
"""Verify the active offer page while retaining the servicing return pages."""
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
OFFER_ROUTE = "work-with-me"
MOVED_ROUTES = ("work-with-me/personal", "work-with-me/priority")
SERVICING_ROUTES = ("work-with-me/quote", "work-with-me/thanks", "work-with-me/terms")


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.forms = 0
        self.scripts = []
        self.meta_refresh = []
        self.robots = []
        self.links = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "form":
            self.forms += 1
        elif tag == "script" and attrs.get("src"):
            self.scripts.append(attrs.get("src"))
        elif tag == "meta":
            if attrs.get("http-equiv", "").lower() == "refresh":
                self.meta_refresh.append(attrs.get("content", ""))
            if attrs.get("name", "").lower() == "robots":
                self.robots.append(attrs.get("content", ""))
        elif tag == "a":
            self.links.append(attrs.get("href"))


def load(site_dir, route):
    for path in (
        site_dir / route.strip("/") / "index.html",
        site_dir / (route.strip("/") + ".html"),
    ):
        if path.exists():
            return Page(path.read_text(encoding="utf-8"))
    return None


def sitemap_paths(text):
    """Return the path of every <loc> in a sitemap, or None when it is not well-formed."""
    try:
        root = ET.fromstring(text)
    except ET.ParseError:
        return None
    return {urlsplit((element.text or "").strip()).path for element in root.iter() if element.tag.split("}")[-1] == "loc"}


def check_offer_site(site_dir: Path):
    failures = []

    offer = load(site_dir, OFFER_ROUTE)
    if offer is None:
        failures.append(f"{OFFER_ROUTE}: offer page is missing")
    else:
        if offer.forms < 1:
            failures.append(f"{OFFER_ROUTE}: intake form is missing")
        if not any("work-with-me.js" in src for src in offer.scripts):
            failures.append(f"{OFFER_ROUTE}: intake script is missing")
        if not any("turnstile" in src for src in offer.scripts):
            failures.append(f"{OFFER_ROUTE}: Turnstile script is missing")
        if offer.meta_refresh:
            failures.append(f"{OFFER_ROUTE}: offer page still redirects")
        if any("noindex" in value for value in offer.robots):
            failures.append(f"{OFFER_ROUTE}: offer page must be indexed")

    for route in MOVED_ROUTES:
        page = load(site_dir, route)
        if page is None:
            failures.append(f"{route}: compatibility route is missing")
            continue
        if page.forms:
            failures.append(f"{route}: retired intake form remains")
        if any("work-with-me.js" in src or "turnstile" in src for src in page.scripts):
            failures.append(f"{route}: retired intake scripts remain")
        if not any("/work-with-me/" in value for value in page.meta_refresh):
            failures.append(f"{route}: reviewed redirect to /work-with-me/ is missing")
        if not any("noindex" in value for value in page.robots):
            failures.append(f"{route}: noindex control is missing")
        if not any("/work-with-me/" in (href or "") for href in page.links):
            failures.append(f"{route}: visible link to /work-with-me/ is missing")

    for route in SERVICING_ROUTES:
        page = load(site_dir, route)
        if page is None:
            failures.append(f"{route}: obligation servicing route is missing")

    quote = load(site_dir, "work-with-me/quote")
    if quote is not None and not any("work-with-me-quote.js" in src for src in quote.scripts):
        failures.append("work-with-me/quote: existing paid-case servicing script is missing")

    assets = site_dir.parent / "assets"
    if assets.is_dir() and not (assets / "js" / "work-with-me-quote.js").is_file():
        failures.append("assets/js/work-with-me-quote.js: paid-case servicing script is missing")

    sitemap = site_dir / "sitemap.xml"
    if sitemap.exists():
        loc_paths = sitemap_paths(sitemap.read_text(encoding="utf-8"))
        if loc_paths is None:
            failures.append("sitemap.xml: sitemap cannot be parsed")
        else:
            paths = {path.rstrip("/") or "/" for path in loc_paths}
            if f"/{OFFER_ROUTE}" not in paths:
                failures.append(f"{OFFER_ROUTE}: offer page is missing from the sitemap")
            for route in (*MOVED_ROUTES, *SERVICING_ROUTES):
                if f"/{route}" in paths:
                    failures.append(f"{route}: retired or servicing route is promoted in sitemap")

    return failures


def main():
    failures = check_offer_site(ROOT / "_site")
    if failures:
        print("Offer verification failed:")
        for failure in failures:
            print(f"- {failure}")
        return 1

    print("Offer verification passed: the offer page is active and servicing routes remain.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
