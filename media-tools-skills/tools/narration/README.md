# Offline narration with Kokoro, Piper, Pocket TTS, and Meta Tagalog

Generate uncompressed 24-bit mono PCM WAVs from a script. Narration text and reference recordings stay on the computer.

| Model | Use |
| --- | --- |
| Kokoro 1.0 Full Precision | The WinUI app's English and Mandarin pack, with voices such as `af_heart` and `am_adam`. |
| Kokoro 1.1 Full Precision | The WinUI app's newer Mandarin, US English, and UK English pack, with voices such as `af_maple` and `bf_vale`. |
| Piper LibriTTS High | US English with 904 speakers. The catalog connects each Piper ID to the name and gender in the published LibriTTS metadata. |
| Piper LJ Speech High | A single US English female voice from the public-domain LJ Speech dataset. Use model `piper-ljspeech` and voice `0`. |
| Meta MMS Tagalog | Tagalog with a single default voice. Meta publishes the weights under CC BY-NC 4.0. |
| Pocket TTS Full Precision | English speech in a voice matched to a local reference recording. |

## Run from the toolkit root

```powershell
$python = '.\tools\python\python.cmd'
$narrate = '.\tools\narration\narrate.py'

& $python $narrate --model kokoro-1.0 --list-voices
& $python $narrate --model kokoro-1.0 --voice af_heart --text-file 'D:\Video\script.txt' --output 'D:\Video\narration.wav'
& $python $narrate --model pocket --reference 'D:\Video\my-voice-reference.wav' --text-file 'D:\Video\script.txt' --output 'D:\Video\matched-narration.wav'
```

Save scripts as UTF-8. Pocket uses the first ten seconds of the reference. Use a clean sample of your own voice or a voice you have permission to use.

Use `--rate 0.95` for a rate 5% below the model default, and `--pitch -1` for a semitone lower. Pitch shifts preserve tempo. The allowed rate is 0.5 to 2.0, and pitch is -12 to +12 semitones.

Python scripts can import `synthesize` from `narrate.py`. It takes the text and an unused WAV path, with optional `model`, `voice`, `speed`, `pitch`, and `reference` keyword arguments. It returns the generated WAV path.

## Voice catalog

```powershell
$models = 'kokoro-1.0', 'kokoro-1.1', 'piper-libritts', 'meta-tagalog', 'pocket'
foreach ($model in $models) {
    & $python $narrate --model $model --list-voices --json
}
```

Each entry includes the script-ready voice ID, name, locale, and documented gender. Kokoro 1.0 lists speaker locales for US and UK English, Spanish, French, Hindi, Italian, Japanese, Brazilian Portuguese, and Mandarin. Kokoro 1.1 lists US English, UK English, and Mandarin. Speaker locale describes the published voice profile. The narration routes have been tested for English, Mandarin, and Tagalog. Pocket takes a local reference instead of a preset speaker. Meta does not publish a gender label for its default Tagalog voice.

Piper IDs and reader metadata come from the [Piper model configuration](https://huggingface.co/rhasspy/piper-voices/blob/217ddc79818708b078d0d14a8fae9608b9d77141/en/en_US/libritts/high/en_US-libritts-high.onnx.json) and the [LibriTTS metadata](https://huggingface.co/datasets/sdialog/voices-libritts/blob/abd763ad4f63c6df094bd63c54407ca4a66b27c4/metadata.csv).

## Several narrators or characters

Write a UTF-8 JSON file with one entry per spoken take.

```json
{
  "lines": [
    {"id": "host", "text": "Here is how the lens works.", "model": "kokoro-1.1", "voice": "af_maple", "rate": 1, "pitch": -1, "gap_after": 0.2},
    {"id": "guest", "text": "What happens to the light?", "model": "piper-libritts", "voice": "5", "rate": 1.04, "pitch": 1}
  ]
}
```

Run `tools/python/python.cmd tools/narration/narrate-batch.py plan.json takes` with a new output folder. The tool writes one 24-bit WAV per entry and `timings.json` with measured durations and start times.

Use [character-voice-auditions.json](character-voice-auditions.json) as a batch plan to hear and reuse childlike, adult female and male, and older-sounding female and male character voices. Age labels describe the delivery created with voice, rate, and pitch settings. The portable renderer uses the Kokoro ONNX pack. The matching upstream voice files were downloaded and hash-verified under `models/kokoro-role-source-voices/`. [Kokoro voice files](https://huggingface.co/hexgrad/Kokoro-82M/tree/main/voices)

## Restore model files

Run `setup.ps1 -Component Runtime` to provision the shared Python packages. Download a model by choosing `Kokoro10`, `Kokoro11`, `Pocket`, `Piper`, `PiperLJSpeech`, or `MetaTagalog` as the component. The installer checks the file hashes. Subsequent generation uses the portable Python and local files.

Keep this folder, the bundled Python, and FFmpeg inside the toolkit when copying it to removable storage. The local weights in `models/` and the speech packages in `tools/python/packages/narration/` are excluded from Git.

See the [Piper model card](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/libritts/high/MODEL_CARD) and the [Meta MMS Tagalog model card and license](https://huggingface.co/facebook/mms-tts-tgl).

