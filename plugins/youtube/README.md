# YouTube

## Existing repository tools

- Channel API helpers: [media-tools-skills/tools/youtube-channel](../../media-tools-skills/tools/youtube-channel/)
- YouTube downloader: [media-tools-skills/tools/youtube-downloader](../../media-tools-skills/tools/youtube-downloader/README.md)
- YouTube planning and packaging skills: [media-tools-skills/.agents/skills/README.md](../../media-tools-skills/.agents/skills/README.md)

The channel scripts can verify access and update approved channel branding. Their local OAuth client file is user-provided and must not be committed. Reusable authorization is encrypted with Windows DPAPI for the current Windows user and stored beside the local OAuth client under an ignored `.auth` directory. That encrypted token is machine/user-specific; moving the scripts does not migrate the authorization.

The scripts remain in their existing toolkit location so current media workflows keep working. This page centralizes their discovery.
