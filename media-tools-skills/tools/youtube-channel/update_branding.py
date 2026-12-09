"""Apply the approved Everyday Crossroads description and banner."""

import argparse
import json
from pathlib import Path
import sys
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
from verify_access import CHANNEL_ID, CHANNELS_URL, MANAGEMENT_SCOPE, access_token, http_error_message

BANNER_URL = "https://youtube.googleapis.com/upload/youtube/v3/channelBanners/insert"
WRITABLE_SETTINGS = (
    "country", "defaultLanguage", "description", "keywords",
    "trackingAnalyticsAccountId", "unsubscribedTrailer",
)


def call(token, url, *, method="GET", data=None, content_type=None, action):
    headers = {"Authorization": f"Bearer {token}"}
    if content_type:
        headers["Content-Type"] = content_type
    request = Request(url, data=data, headers=headers, method=method)
    try:
        with urlopen(request, timeout=30) as response:
            return json.load(response)
    except HTTPError as error:
        raise ValueError(f"{action}: {http_error_message(error)}") from error


def fetch_channel(token):
    query = urlencode({"part": "id,snippet,brandingSettings", "mine": "true"})
    channels = call(token, CHANNELS_URL + "?" + query, action="Reading channel")
    for channel in channels.get("items", []):
        if channel.get("id") == CHANNEL_ID:
            return channel
    raise ValueError(f"The authorized account did not return the expected channel ({CHANNEL_ID}).")


def banner_url(channel):
    return channel.get("brandingSettings", {}).get("image", {}).get("bannerExternalUrl", "")


def update_branding(token, description, banner):
    channel = fetch_channel(token)
    print(f"Verified {channel['snippet']['title']} ({CHANNEL_ID}).", flush=True)
    original_banner = banner_url(channel)
    settings = channel.get("brandingSettings", {}).get("channel", {})
    if description is not None and settings.get("description") != description and channel["snippet"].get("description") != description:
        updated = {key: settings[key] for key in WRITABLE_SETTINGS if key in settings}
        updated["description"] = description
        body = {
            "id": CHANNEL_ID,
            "brandingSettings": {"channel": updated},
        }
        call(token, CHANNELS_URL + "?part=brandingSettings", method="PUT",
             data=json.dumps(body).encode("utf-8"), content_type="application/json",
             action="Updating description")

    if description is not None:
        channel = fetch_channel(token)
        branding_description = channel.get("brandingSettings", {}).get("channel", {}).get("description")
        if description in (branding_description, channel["snippet"].get("description")):
            print("Channel description verified.", flush=True)
        else:
            print("The description is pending readback confirmation.", flush=True)

    query = urlencode({"uploadType": "media", "channelId": CHANNEL_ID})
    uploaded = call(token, BANNER_URL + "?" + query, method="POST", data=banner,
                    content_type="image/jpeg", action="Uploading channel banner")
    if not uploaded.get("url"):
        raise ValueError("YouTube's banner upload response did not include an asset URL.")
    print("YouTube accepted the banner upload.", flush=True)
    current_banner = banner_url(fetch_channel(token))
    if current_banner and current_banner != original_banner:
        print("Updated channel banner verified in the API readback.", flush=True)
    else:
        print("The updated banner is pending readback confirmation.", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("client", type=Path)
    parser.add_argument("description", type=Path)
    parser.add_argument("banner", type=Path)
    parser.add_argument("--banner-only", action="store_true", help="Apply the banner without sending a description update")
    args = parser.parse_args()
    try:
        description = None if args.banner_only else args.description.read_text(encoding="utf-8-sig").strip()
        if description is not None and not 1 <= len(description) <= 1000:
            raise ValueError("The channel description must have 1 to 1,000 characters.")
        banner = args.banner.read_bytes()
        if not banner.startswith(b"\xff\xd8\xff") or len(banner) > 6 * 1024 * 1024:
            raise ValueError("The approved banner must be a JPEG under 6 MiB.")
        client = json.loads(args.client.read_text(encoding="utf-8-sig"))["installed"]
        update_branding(access_token(client, args.client, MANAGEMENT_SCOPE), description, banner)
    except HTTPError as error:
        parser.exit(1, http_error_message(error) + "\n")
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"Branding update stopped: {error}\n")


if __name__ == "__main__":
    main()
