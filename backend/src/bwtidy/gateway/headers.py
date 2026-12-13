"""The headers that tell a browser how far to trust a page, on every answer of the gateway.

`SecurityHeadersMiddleware` is the outermost middleware, so the answers of the gateway's own
routes, of the proxy, of the documentation site and of the static files all carry them:

- No page of another origin may show an answer in a frame (X-Frame-Options and the policy's
  frame-ancestors), so no page can lay its own content over the web UI to steer a click.
- The browser takes each answer as the type it says it is (X-Content-Type-Options).
- The Content-Security-Policy lets a page load and run only what the gateway itself serves.
  The frontend runs no inline script. The documentation site does, so its pages get the
  policy that allows it.
"""

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

## the styles are inline in both: MUI and AG Grid write style elements, the site style attributes
_SHARED = (
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
)
APP_POLICY = "; ".join(("default-src 'self'", "script-src 'self'", *_SHARED))
## the site's theme starts with inline scripts and runs its search in a worker made from a blob
DOCS_POLICY = "; ".join(
    (
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "worker-src 'self' blob:",
        *_SHARED,
    )
)
FRAME_OPTIONS = "DENY"
CONTENT_TYPE_OPTIONS = "nosniff"


class SecurityHeadersMiddleware:
    """Sets the headers on every HTTP answer, replacing what an inner layer set.

    docs_path is the prefix of the documentation site, whose pages get DOCS_POLICY.
    """

    def __init__(self, app: ASGIApp, docs_path: str) -> None:
        self.app = app
        self.docs_path = docs_path

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        path = scope["path"]
        docs = path == self.docs_path or path.startswith(self.docs_path + "/")
        policy = DOCS_POLICY if docs else APP_POLICY

        async def with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(raw=list(message["headers"]))
                headers["Content-Security-Policy"] = policy
                headers["X-Frame-Options"] = FRAME_OPTIONS
                headers["X-Content-Type-Options"] = CONTENT_TYPE_OPTIONS
                message = {**message, "headers": headers.raw}
            await send(message)

        await self.app(scope, receive, with_headers)
