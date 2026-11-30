"""HTTPS for release metadata, checksums and package downloads."""

import ssl
from pathlib import Path
from urllib.request import urlopen


def open_https(request, *, timeout):
    context = ssl.create_default_context()
    # Decky's embedded OpenSSL may be built with a different CA installation prefix.
    bundle = Path("/etc/ssl/certs/ca-certificates.crt")
    if bundle.is_file():
        context.load_verify_locations(cafile=str(bundle))
    return urlopen(request, context=context, timeout=timeout)
