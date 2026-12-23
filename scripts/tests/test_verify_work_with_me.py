import importlib.util
import tempfile
import unittest
from pathlib import Path


REPO = Path(__file__).resolve().parents[2]
SCRIPT = REPO / "scripts" / "verify_work_with_me.py"


def load():
    spec = importlib.util.spec_from_file_location("verify_work_with_me", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


OFFER = """<!doctype html><html><head><title>Finish the app</title></head><body>
<form id="work-with-me-intake" data-endpoint="https://api.sulemanji.com/v1/intakes"></form>
<script src="/assets/js/work-with-me.js"></script>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>
</body></html>"""

REDIRECT = """<!doctype html><html><head><meta http-equiv="refresh" content="0; url=/work-with-me/">
<meta name="robots" content="noindex,follow"></head><body><a href="/work-with-me/">Work with me</a></body></html>"""

SERVICE_PAGE = """<!doctype html><html><head><meta name="robots" content="noindex,follow"></head><body>servicing<script src="/assets/js/work-with-me-quote.js"></script></body></html>"""


class OfferSiteChecks(unittest.TestCase):
    def setUp(self):
        self.module = load()
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.site = self.root / "_site"

    def write(self, route, html):
        path = self.site / route.strip("/") / "index.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(html, encoding="utf-8")

    def test_passes_for_an_active_offer(self):
        self.write("/work-with-me/", OFFER)
        for route in ("/work-with-me/personal/", "/work-with-me/priority/"):
            self.write(route, REDIRECT)
        for route in ("/work-with-me/quote/", "/work-with-me/thanks/", "/work-with-me/terms/"):
            self.write(route, SERVICE_PAGE)
        self.assertEqual(self.module.check_offer_site(self.site), [])

    def test_fails_when_the_offer_page_is_missing_the_form(self):
        self.write("/work-with-me/", "<html><body>moved</body></html>")
        failures = self.module.check_offer_site(self.site)
        self.assertTrue(any("intake form" in failure for failure in failures))

    def test_fails_when_a_retired_route_still_has_a_form(self):
        self.write("/work-with-me/", OFFER)
        for route in ("/work-with-me/personal/", "/work-with-me/priority/"):
            self.write(route, OFFER)
        failures = self.module.check_offer_site(self.site)
        self.assertIn("work-with-me/priority: retired intake form remains", failures)

    def test_reads_a_servicing_page_written_as_a_flat_file(self):
        self.write("/work-with-me/", OFFER)
        for route in ("/work-with-me/personal/", "/work-with-me/priority/"):
            self.write(route, REDIRECT)
        for route in ("/work-with-me/thanks/", "/work-with-me/terms/"):
            self.write(route, SERVICE_PAGE)
        path = self.site / "work-with-me/quote.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(SERVICE_PAGE, encoding="utf-8")
        self.assertEqual(self.module.check_offer_site(self.site), [])

    def test_fails_when_the_quote_page_lost_its_servicing_script(self):
        self.write("/work-with-me/", OFFER)
        for route in ("/work-with-me/personal/", "/work-with-me/priority/"):
            self.write(route, REDIRECT)
        for route in ("/work-with-me/thanks/", "/work-with-me/terms/"):
            self.write(route, SERVICE_PAGE)
        self.write("/work-with-me/quote/", "<!doctype html><html><body>quote</body></html>")
        failures = self.module.check_offer_site(self.site)
        self.assertIn("work-with-me/quote: existing paid-case servicing script is missing", failures)


if __name__ == "__main__":
    unittest.main()
