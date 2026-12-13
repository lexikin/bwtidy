"""The headers on every answer of the gateway: no framing, no type sniffing and a
Content-Security-Policy, the documentation site with a policy of its own."""

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi import APIRouter
from fastapi.responses import HTMLResponse
from fastapi.testclient import TestClient
from httpx2 import Response
from starlette.applications import Starlette
from starlette.responses import PlainTextResponse
from starlette.routing import Route

from bwtidy.gateway.app import create_gateway_app
from bwtidy.gateway.headers import APP_POLICY, DOCS_POLICY, SecurityHeadersMiddleware
from tests.support.gateway_env import settings


def directives(policy: str) -> dict[str, list[str]]:
    parts = [part.split() for part in policy.split("; ")]
    return {name: values for name, *values in parts}


def assert_headers(response: Response, policy: str = APP_POLICY) -> None:
    ## get_list: a header that came twice would be two entries
    assert response.headers.get_list("content-security-policy") == [policy]
    assert response.headers.get_list("x-frame-options") == ["DENY"]
    assert response.headers.get_list("x-content-type-options") == ["nosniff"]


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    static = tmp_path / "static"
    docs = tmp_path / "site"
    for path, text in [
        (static / "index.html", "<title>the frontend</title>"),
        (static / "assets" / "index.js", "console.log(1)"),
        (docs / "index.html", "<title>the docs</title>"),
        (docs / "assets" / "site.js", "console.log(2)"),
    ]:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)
    router = APIRouter()

    @router.get("/routed")
    def routed() -> HTMLResponse:
        ## an inner layer cannot loosen the headers
        return HTMLResponse(
            "routed",
            headers={"Content-Security-Policy": "default-src *", "X-Frame-Options": "SAMEORIGIN"},
        )

    gateway_settings = settings(tmp_path, static_dir=static, docs_dir=docs)
    with TestClient(create_gateway_app(gateway_settings, routers=[router])) as test_client:
        yield test_client


def test_no_page_may_frame_an_answer():
    for policy in (APP_POLICY, DOCS_POLICY):
        assert directives(policy)["frame-ancestors"] == ["'none'"]


def test_the_frontend_runs_and_loads_only_what_the_gateway_serves():
    policy = directives(APP_POLICY)
    assert policy["default-src"] == ["'self'"]
    assert policy["script-src"] == ["'self'"]
    assert policy["connect-src"] == ["'self'"]
    assert policy["object-src"] == ["'none'"]
    assert policy["base-uri"] == ["'self'"]
    assert policy["form-action"] == ["'self'"]


def test_the_docs_policy_differs_only_in_the_scripts_the_site_needs():
    app, docs = directives(APP_POLICY), directives(DOCS_POLICY)
    assert docs["script-src"] == ["'self'", "'unsafe-inline'"]
    assert docs["worker-src"] == ["'self'", "blob:"]
    del docs["worker-src"]
    assert {**docs, "script-src": app["script-src"]} == app


@pytest.mark.parametrize(
    "path",
    ["/", "/index.html", "/assets/index.js", "/api/health", "/gateway/account", "/no-such-file"],
)
def test_the_page_its_files_the_api_and_a_404_carry_the_headers(client: TestClient, path: str):
    assert_headers(client.get(path))


def test_an_answer_without_an_account_carries_them(client: TestClient):
    response = client.get("/api/session")
    assert response.status_code == 401
    assert_headers(response)
    assert_headers(client.post("/mcp", json={}))


@pytest.mark.parametrize("path", ["/docs", "/docs/", "/docs/assets/site.js", "/docs/nope/"])
def test_the_docs_site_carries_them_with_its_own_policy(client: TestClient, path: str):
    assert_headers(client.get(path, follow_redirects=False), DOCS_POLICY)


@pytest.mark.parametrize("path", ["/docsx", "/docs.html", "/Docs/"])
def test_a_path_that_only_starts_like_the_docs_gets_the_frontends_policy(
    client: TestClient, path: str
):
    assert_headers(client.get(path))


def test_what_an_inner_layer_set_is_replaced(client: TestClient):
    response = client.get("/routed")
    assert response.text == "routed"
    assert_headers(response)


def test_the_other_headers_and_the_body_stay(client: TestClient):
    response = client.get("/assets/index.js")
    assert response.text == "console.log(1)"
    assert response.headers["content-type"].startswith("text/javascript")
    assert response.headers["content-length"] == str(len("console.log(1)"))


def test_a_scope_that_is_not_http_passes_untouched():
    async def page(request):
        return PlainTextResponse("ok")

    seen = []

    async def lifespan_only(scope, receive, send):
        seen.append(scope["type"])
        await inner(scope, receive, send)

    inner = Starlette(routes=[Route("/", page)])
    with TestClient(SecurityHeadersMiddleware(lifespan_only, docs_path="/docs")) as test_client:
        assert_headers(test_client.get("/"))
    assert seen == ["lifespan", "http"]
