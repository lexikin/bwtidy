"""The headers of the gateway as a browser acts on them: no page of another origin can frame
the web UI, and the Content-Security-Policy blocks nothing the frontend or the docs site need.
"""

import re
import threading
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

import pytest
from playwright.sync_api import BrowserContext, ConsoleMessage, Page, expect
from support.pages import grid

BLOCKED = re.compile(r"Content Security Policy|Refused to", re.IGNORECASE)


@pytest.fixture
def framing_page(base_url: str) -> Iterator[str]:
    """The address of a page that frames the app, on another port of the app's host: another
    origin, yet the same site, so the browser sends the session cookie along with the frame.

    A real server and no routed answer: Chromium keeps a page it cannot place on the local
    network from loading anything there.
    """
    body = f'<!doctype html><title>framing</title><iframe src="{base_url}/"></iframe>'.encode()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, format: str, *args: object) -> None:
            pass

    host = urlsplit(base_url).hostname or "127.0.0.1"
    server = ThreadingHTTPServer((host, 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://{host}:{server.server_port}/"
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


def violations(page: Page) -> list[str]:
    found: list[str] = []

    def note(message: ConsoleMessage) -> None:
        if BLOCKED.search(message.text):
            found.append(message.text)

    page.on("console", note)
    return found


def test_a_page_of_another_origin_cannot_frame_the_unlocked_app(
    unlocked_page: Page, context: BrowserContext, base_url: str, framing_page: str
):
    page = context.new_page()
    with page.expect_response(base_url + "/") as framed:
        page.goto(framing_page)
    assert framed.value.request.frame.parent_frame is page.main_frame
    assert framed.value.ok
    page.wait_for_load_state("load")
    ## the browser shows its own error page in the frame, never the app
    frame = page.frame_locator("iframe")
    expect(frame.locator("#root")).to_have_count(0)
    expect(frame.locator(".ag-row")).to_have_count(0)
    assert framed.value.headers["x-frame-options"] == "DENY"
    assert "frame-ancestors 'none'" in framed.value.headers["content-security-policy"]
    ## the tab that was open keeps working
    expect(unlocked_page.locator(".ag-row").first).to_be_visible()


def test_the_policy_blocks_nothing_of_the_app(unlocked_page: Page):
    page = unlocked_page
    found = violations(page)
    page.reload()
    grid(page)
    page.get_by_role("button", name="Color mode: System").click()
    page.get_by_role("menuitemradio", name="Dark").click()
    page.reload()
    grid(page)
    assert page.evaluate("document.documentElement.style.colorScheme") == "dark"
    page.locator(".ag-row").first.locator(".ag-cell").first.dblclick()
    page.keyboard.press("Escape")
    page.get_by_role("button", name="Color mode: Dark").click()
    page.get_by_role("menuitemradio", name="System").click()
    assert found == []


def test_the_policy_blocks_nothing_of_the_docs_site(page: Page):
    found = violations(page)
    page.goto("/docs/")
    expect(page.get_by_role("heading", name="bwtidy documentation", level=1)).to_be_visible()
    page.keyboard.press("/")
    page.get_by_placeholder("Search").fill("backup")
    expect(page.get_by_text(re.compile(r"^\d+ results$"))).to_be_visible()
    page.goto("/docs/architecture/gateway/")
    images = page.locator("article img")
    expect(images.first).to_be_visible()
    for index in range(images.count()):
        assert images.nth(index).evaluate("img => img.complete && img.naturalWidth > 0")
    assert found == []
