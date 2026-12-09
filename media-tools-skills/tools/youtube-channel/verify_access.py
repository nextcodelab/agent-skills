"""Verify YouTube API access to Everyday Crossroads without changing the channel."""

import argparse
import base64
import hashlib
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
import re
import secrets
import sys
import time
import os
from tempfile import NamedTemporaryFile
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
from windows_secret import protect, unprotect

CHANNEL_ID = "UCBzilKj7uxU1q7PueeDYZYw"
READ_SCOPE = "https://www.googleapis.com/auth/youtube.readonly"
MANAGEMENT_SCOPE = "https://www.googleapis.com/auth/youtube"
CAPTIONS_SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl"
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
CHANNELS_URL = "https://www.googleapis.com/youtube/v3/channels"


def authorize(client, scope, *, offline=False):
    state = secrets.token_urlsafe(32)
    verifier = secrets.token_urlsafe(64)
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")
    result = {}

    class Callback(BaseHTTPRequestHandler):
        def do_GET(self):
            url = urlsplit(self.path)
            query = parse_qs(url.query)
            if url.path != "/" or not secrets.compare_digest(query.get("state", [""])[0], state):
                self.send_error(400, "OAuth callback did not match this request.")
                return
            result["code"] = query.get("code", [""])[0]
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(b"Return to Codex to see the channel verification result.")

        def log_message(self, *args):
            # Callback query strings contain authorization codes.
            return

    with HTTPServer(("127.0.0.1", 0), Callback) as server:
        server.timeout = 1
        redirect = f"http://127.0.0.1:{server.server_port}/"
        params = {
            "client_id": client["client_id"],
            "redirect_uri": redirect,
            "response_type": "code",
            "scope": scope,
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "access_type": "offline" if offline else "online",
        }
        if offline:
            params["prompt"] = "consent"
        print(AUTH_URL + "?" + urlencode(params), flush=True)
        deadline = time.monotonic() + 300
        while "code" not in result and time.monotonic() < deadline:
            server.handle_request()

    if not result.get("code"):
        raise ValueError("Google authorization was declined or timed out.")

    token = token_exchange(client, {
        "code": result["code"],
        "code_verifier": verifier,
        "grant_type": "authorization_code",
        "redirect_uri": redirect,
    })
    if scope not in token.get("scope", "").split():
        raise ValueError("Google did not grant the requested YouTube scope.")
    return token


def token_exchange(client, params):
    request = Request(TOKEN_URL, data=urlencode({
        "client_id": client["client_id"],
        "client_secret": client["client_secret"],
        **params,
    }).encode("ascii"))
    with urlopen(request, timeout=20) as response:
        return json.load(response)


def authorization_path(client_path, scope=MANAGEMENT_SCOPE):
    parent = client_path.resolve().parent
    auth_dir = parent if parent.name.lower() == ".auth" else parent / ".auth"
    suffix = "-captions" if scope == CAPTIONS_SCOPE else ""
    return auth_dir / f"youtube-{CHANNEL_ID}{suffix}.dpapi"


def save_authorization(client, client_path, scope=MANAGEMENT_SCOPE):
    token = authorize(client, scope, offline=True)
    verify(token["access_token"])
    refresh_token = token.get("refresh_token")
    if not refresh_token:
        raise ValueError("Google did not provide a reusable authorization.")
    path = authorization_path(client_path, scope)
    payload = protect(json.dumps({
        "client_id": client["client_id"],
        "refresh_token": refresh_token,
    }).encode("utf-8"))
    path.parent.mkdir(exist_ok=True)
    temp_path = None
    try:
        with NamedTemporaryFile(dir=path.parent, delete=False) as temp:
            temp_path = Path(temp.name)
            temp.write(payload)
        os.replace(temp_path, path)
    finally:
        if temp_path is not None:
            temp_path.unlink(missing_ok=True)
    print("Encrypted YouTube authorization saved.", flush=True)


def access_token(client, client_path, scope):
    path = authorization_path(client_path, scope)
    if scope not in (MANAGEMENT_SCOPE, CAPTIONS_SCOPE) or not path.is_file():
        return authorize(client, scope)["access_token"]
    saved = json.loads(unprotect(path.read_bytes()))
    if saved["client_id"] != client["client_id"]:
        raise ValueError("The saved YouTube authorization belongs to a different OAuth client.")
    token = token_exchange(client, {
        "grant_type": "refresh_token",
        "refresh_token": saved["refresh_token"],
    })
    return token["access_token"]


def verify(access_token):
    params = urlencode({"part": "id,snippet", "mine": "true"})
    request = Request(CHANNELS_URL + "?" + params, headers={
        "Authorization": f"Bearer {access_token}",
    })
    with urlopen(request, timeout=20) as response:
        channels = json.load(response).get("items", [])
    for channel in channels:
        if channel["id"] == CHANNEL_ID:
            print(f"Verified {channel['snippet']['title']} ({CHANNEL_ID})", flush=True)
            return
    raise ValueError(f"The authorized account did not return the expected channel ({CHANNEL_ID}).")


def http_error_message(error):
    stage = "Google token exchange" if urlsplit(error.url).hostname == "oauth2.googleapis.com" else "YouTube Data API"
    try:
        detail = json.loads(error.read(16384)).get("error", {})
    except (ValueError, AttributeError):
        detail = {}
    if isinstance(detail, dict):
        reasons = [entry.get("reason") for key in ("details", "errors")
                   for entry in detail.get(key, []) if isinstance(entry, dict)]
        reasons.append(detail.get("status"))
    else:
        reasons = [detail]
    safe_reasons = list(dict.fromkeys(reason for reason in reasons
                                     if isinstance(reason, str) and re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,79}", reason)))
    suffix = f" ({', '.join(safe_reasons)})" if safe_reasons else ""
    return f"{stage} returned HTTP {error.code}{suffix}."


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("client", type=Path, help="Local Google OAuth Desktop app client JSON")
    parser.add_argument("--manage", action="store_true", help="Verify management scope using a read-only request")
    save = parser.add_mutually_exclusive_group()
    save.add_argument("--save", action="store_true", help="Save reusable management authorization encrypted for this Windows account")
    save.add_argument("--save-captions", action="store_true", help="Save authorization for uploading caption tracks")
    args = parser.parse_args()
    try:
        client = json.loads(args.client.read_text(encoding="utf-8-sig"))["installed"]
        if not client.get("client_id") or not client.get("client_secret"):
            raise ValueError("The Desktop app OAuth JSON is missing its client credentials.")
        if args.save or args.save_captions:
            save_authorization(client, args.client, CAPTIONS_SCOPE if args.save_captions else MANAGEMENT_SCOPE)
            return
        scope = MANAGEMENT_SCOPE if args.manage else READ_SCOPE
        verify(access_token(client, args.client, scope))
        if args.manage:
            print("Google granted YouTube channel-management scope. Only a read request was sent to YouTube.")
    except (HTTPError, OSError, ValueError, KeyError, TypeError, AttributeError) as error:
        if isinstance(error, HTTPError):
            parser.exit(1, http_error_message(error) + "\n")
        if isinstance(error, (KeyError, TypeError, AttributeError)):
            parser.exit(1, "YouTube access check needs a valid Desktop app OAuth client and Google response.\n")
        if isinstance(error, json.JSONDecodeError):
            parser.exit(1, "YouTube access check could not read the OAuth JSON or Google response.\n")
        parser.exit(1, f"YouTube access check failed: {error}\n")


if __name__ == "__main__":
    main()
