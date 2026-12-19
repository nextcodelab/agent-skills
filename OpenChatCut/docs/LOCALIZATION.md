# Localization policy

**English is the default language of OpenChatCut.** All newly written interface labels, dialogs, help text, error messages, tooltips and documentation should be authored in English first. Users can select another language in Settings when a translation is available.

## Current implementation

The current locale module (`src/i18n/locale.ts`) already initializes to English when no language is saved. It persists the user's choice in `localStorage('cc.locale')`. The existing implementation supports English and Chinese, and uses historical Chinese source strings as translation lookup keys. This is **legacy architecture**, not the policy for new strings.

## Rules for new features

1. Write the canonical English text first. Do not introduce Chinese-only user-facing strings.
2. Centralize strings in localization resources, not hardcoded component copy.
3. Provide English as the guaranteed fallback for missing translations. Never expose a Chinese source key as the English fallback for new features.
4. Preserve interpolation placeholders (for example, `{count}`) across translations.
5. Use locale-neutral stable IDs for actions, projects and AI/MCP tools; only their display labels should be translated.
6. Keep documentation, AI tool descriptions and examples understandable in English by default.
7. Adding a language later should mean adding a translation resource and a language selector entry, not editing every component.

## Migration plan

- Keep the existing English/Chinese switch working while migrating legacy labels.
- Introduce stable English message keys and English fallback resources.
- Replace historical Chinese-as-key calls incrementally, with regression tests.
- Audit the UI for untranslated Chinese in English mode.
- Expand language options only after the English baseline is complete and tested.

## Testing checklist

- Fresh installation opens in English.
- Restart preserves the chosen language.
- Missing translations show English, not Chinese.
- Editor, timeline, inspector, documentation, export, errors and agent status are understandable in English.
- Language switching does not alter project data or agent command identifiers.
