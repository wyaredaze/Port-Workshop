"""HTTPS for release metadata, checksums and package downloads."""

import json
import ssl
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import (
    HTTPDefaultErrorHandler,
    HTTPErrorProcessor,
    HTTPRedirectHandler,
    HTTPSHandler,
    OpenerDirector,
    Request,
    UnknownHandler,
)


@lru_cache(maxsize=1)
def user_agent():
    try:
        pkg = json.loads((Path(__file__).resolve().parent.parent / "package.json").read_text(encoding="utf-8"))
        ver = pkg.get("version", "")
        if ver:
            return f"PortWorkshop/{ver}"
    except (OSError, ValueError):
        pass
    return "PortWorkshop"


@lru_cache(maxsize=1)
def _ssl_context():
    context = ssl.create_default_context()
    # Decky's embedded OpenSSL may be built with a different CA installation prefix.
    bundle = Path("/etc/ssl/certs/ca-certificates.crt")
    if bundle.is_file():
        context.load_verify_locations(cafile=str(bundle))
    return context


class _StrictHTTPSRedirectHandler(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urlparse(newurl).scheme.lower() != "https":
            raise ValueError("Refused non-HTTPS redirect")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


@lru_cache(maxsize=1)
def _https_opener():
    opener = OpenerDirector()
    for handler in (
        HTTPSHandler(context=_ssl_context()),
        _StrictHTTPSRedirectHandler(),
        HTTPDefaultErrorHandler(),
        HTTPErrorProcessor(),
        UnknownHandler(),
    ):
        opener.add_handler(handler)
    return opener


def open_https(request, *, timeout):
    target = request.full_url if isinstance(request, Request) else str(request)
    if urlparse(target).scheme.lower() != "https":
        raise ValueError("Only HTTPS URLs are allowed")
    return _https_opener().open(request, timeout=timeout)
