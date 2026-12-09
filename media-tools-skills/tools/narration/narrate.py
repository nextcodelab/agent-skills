"""Local WAV narration through the same Sherpa ONNX Kokoro packs as the WinUI app."""

import argparse
from array import array
from functools import lru_cache
import json
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
MODELS = ROOT / "models"
FFMPEG = ROOT.parent / "ffmpeg" / "bin" / "ffmpeg.exe"
KOKORO = {"kokoro-1.0": "kokoro-multi-lang-v1_0", "kokoro-1.1": "kokoro-multi-lang-v1_1"}
POCKET = "sherpa-onnx-pocket-tts-2026-01-26"
VITS = {
    "piper-libritts": ("vits-piper-en_US-libritts-high", "en_US-libritts-high.onnx", 904),
    "piper-ljspeech": ("vits-piper-en_US-ljspeech-high", "en_US-ljspeech-high.onnx", 1),
    "meta-tagalog": ("meta-mms-tagalog", "model.onnx", 1),
}
MODEL_NAMES = (*KOKORO, *VITS, "pocket")
VOICES = json.loads((ROOT / "voices.json").read_text(encoding="utf-8"))
PIPER_SPEAKERS = json.loads((ROOT / "piper-speakers.json").read_text(encoding="utf-8"))
sys.path.insert(0, str(ROOT.parent / "python" / "packages" / "narration"))

KOKORO_LOCALES = {
    "a": ("en-US", "US English"), "b": ("en-GB", "UK English"),
    "e": ("es", "Spanish"), "f": ("fr", "French"), "h": ("hi", "Hindi"),
    "i": ("it", "Italian"), "j": ("ja", "Japanese"),
    "p": ("pt-BR", "Brazilian Portuguese"), "z": ("zh-CN", "Mandarin"),
}


def voice_catalog(model):
    if model in VOICES:
        speakers = []
        for sid, code in enumerate(VOICES[model]):
            locale, language = KOKORO_LOCALES[code[0]]
            name = code.split("_", 1)[1]
            name = f"Voice {name}" if name.isdigit() else name.capitalize()
            speakers.append({
                "voice": code, "speaker_id": sid, "name": name,
                "language": language, "locale": locale,
                "gender": "female" if code[1] == "f" else "male",
            })
        return speakers
    if model == "piper-libritts":
        return [
            {"voice": str(sid), "speaker_id": sid, "name": name or f"Speaker {sid}",
             "language": "US English", "locale": "en-US", "gender": gender, "dataset_id": source_id}
            for sid, (source_id, name, gender) in enumerate(PIPER_SPEAKERS)
        ]
    if model == "meta-tagalog":
        return [{"voice": "0", "speaker_id": 0, "name": "Tagalog default",
                 "language": "Tagalog", "locale": "tl", "gender": None}]
    if model == "piper-ljspeech":
        return [{"voice": "0", "speaker_id": 0, "name": "LJ Speech",
                 "language": "US English", "locale": "en-US", "gender": "female"}]
    return [{"voice": None, "speaker_id": None, "name": "Local reference",
             "language": "English", "locale": "en", "gender": None}]


@lru_cache(maxsize=1)
def get_runtime():
    try:
        import sherpa_onnx
    except ImportError as error:
        raise RuntimeError("Run setup.ps1 -Component Runtime to install the local speech engine.") from error
    return sherpa_onnx


@lru_cache(maxsize=1)
def load_model(model):
    sherpa = get_runtime()
    if model in KOKORO:
        folder = MODELS / KOKORO[model]
        paths = {name: str(folder / name) for name in (
            "model.onnx", "voices.bin", "tokens.txt", "lexicon-us-en.txt", "lexicon-zh.txt",
        )}
        if any(not Path(path).is_file() for path in paths.values()):
            raise FileNotFoundError(f"Install the full precision {model} pack under {folder}.")
        settings = sherpa.OfflineTtsModelConfig(
            kokoro=sherpa.OfflineTtsKokoroModelConfig(
                model=paths["model.onnx"],
                voices=paths["voices.bin"],
                tokens=paths["tokens.txt"],
                lexicon=",".join([paths["lexicon-us-en.txt"], paths["lexicon-zh.txt"]]),
            ),
            num_threads=4,
            provider="cpu",
        )
    elif model in VITS:
        directory, filename, _ = VITS[model]
        folder = MODELS / directory
        required = [folder / filename, folder / "tokens.txt"]
        if any(not path.is_file() for path in required):
            raise FileNotFoundError(f"Install {model} under {folder}.")
        settings = sherpa.OfflineTtsModelConfig(
            vits=sherpa.OfflineTtsVitsModelConfig(
                model=str(folder / filename),
                tokens=str(folder / "tokens.txt"),
                noise_scale=0.667,
                noise_scale_w=0.8,
                length_scale=1,
            ),
            num_threads=4,
            provider="cpu",
        )
    else:
        folder = MODELS / POCKET
        files = {
            "lm_flow": "lm_flow.onnx",
            "lm_main": "lm_main.onnx",
            "encoder": "encoder.onnx",
            "decoder": "decoder.onnx",
            "text_conditioner": "text_conditioner.onnx",
            "vocab_json": "vocab.json",
            "token_scores_json": "token_scores.json",
        }
        if any(not (folder / name).is_file() for name in files.values()):
            raise FileNotFoundError(f"Run setup.ps1 -Component Pocket to install {folder.name}.")
        settings = sherpa.OfflineTtsModelConfig(
            pocket=sherpa.OfflineTtsPocketModelConfig(**{
                key: str(folder / name) for key, name in files.items()
            }),
            num_threads=4,
            provider="cpu",
        )
    config = sherpa.OfflineTtsConfig(model=settings)
    if not config.validate():
        raise RuntimeError(f"Sherpa ONNX could not load {model}.")
    return sherpa.OfflineTts(config)


def synthesize(text, output, *, model="kokoro-1.0", voice=None, speed=1.0, pitch=0.0, reference=None):
    """Generate an offline 24-bit mono PCM WAV. Output must be a new path."""
    if model not in MODEL_NAMES:
        raise ValueError(f"Unknown model: {model}")
    if not text.strip() or not 0.5 <= speed <= 2.0:
        raise ValueError("Provide text and a speed from 0.5 through 2.0.")
    if not -12 <= pitch <= 12:
        raise ValueError("Pitch must be between -12 and +12 semitones.")
    output = Path(output).resolve()
    if output.suffix.lower() != ".wav" or output.exists():
        raise ValueError("Choose a new .wav path.")
    if not output.parent.is_dir():
        raise FileNotFoundError(f"Output folder does not exist: {output.parent}")

    generation = get_runtime().GenerationConfig()
    generation.speed = 1.0 if model == "pocket" else speed
    phonemizer = None
    if model in KOKORO:
        if reference is not None:
            raise ValueError("Select pocket to use a voice reference.")
        choices = VOICES[model]
        voice = voice or ("af_heart" if model == "kokoro-1.0" else "af_maple")
        try:
            generation.sid = choices.index(voice)
        except ValueError as error:
            raise ValueError(f"Unknown voice {voice} for {model}. Use --list-voices.") from error
        locale = KOKORO_LOCALES[voice[0]][0]
        if locale == "ja" or not re.search(r"[\u3400-\u9fff]", text):
            phonemizer = "en-us" if locale == "zh-CN" else locale.lower()
    elif model in VITS:
        if reference is not None:
            raise ValueError("Select pocket to use a voice reference.")
        count = VITS[model][2]
        try:
            speaker_id = int(voice) if voice is not None else 0
        except (TypeError, ValueError) as error:
            raise ValueError("Use a numeric speaker ID for this model.") from error
        if not 0 <= speaker_id < count:
            raise ValueError(f"Use a speaker ID from 0 to {count - 1} for {model}.")
        generation.sid = speaker_id
        if model.startswith("piper-"):
            phonemizer = "en-us"
    else:
        if voice is not None or reference is None:
            raise ValueError("Provide a local reference recording with Pocket.")
        reference = Path(reference).resolve(strict=True)
        result = subprocess.run(
            [str(FFMPEG), "-v", "error", "-i", str(reference),
             "-t", "10", "-ac", "1", "-ar", "24000", "-f", "f32le", "pipe:1"],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False,
        )
        if result.returncode:
            raise ValueError(result.stderr.decode("utf-8", errors="replace").strip())
        samples = array("f")
        samples.frombytes(result.stdout)
        if not samples:
            raise ValueError("The reference contains no audio.")
        generation.reference_audio = samples.tolist()
        generation.reference_sample_rate = 24000
        generation.num_steps = 5

    if phonemizer:
        from piper_phonemize import phonemize_espeak

        sentences = ["".join(sentence) for sentence in phonemize_espeak(text, phonemizer) if sentence]
        if model in KOKORO:
            # Kokoro's English token set splits rhotic vowels into vowel and R.
            rhotic = str.maketrans({"ɚ": "əɹ", "ɝ": "ɜɹ"})
            sentences = [sentence.translate(rhotic) for sentence in sentences]
        generation.phoneme_codepoints = [
            [ord(phoneme) for phoneme in sentence] for sentence in sentences
        ]
        if not generation.phoneme_codepoints:
            raise ValueError("The text could not be converted to spoken phonemes.")
        text = ""
    audio = load_model(model).generate(text, generation)
    if len(audio.samples) == 0:
        raise RuntimeError("The model returned no speech.")
    samples = array("f", audio.samples)
    with TemporaryDirectory(prefix=".narration-", dir=output.parent) as temp:
        take = Path(temp) / "speech.wav"
        filters = []
        tempo = speed if model == "pocket" else 1.0
        if pitch or tempo != 1:
            ratio = 2 ** (pitch / 12)
            filters = ["-af", f"rubberband=tempo={tempo}:pitch={ratio:.10f}:formant=preserved"]
        result = subprocess.run(
            [str(FFMPEG), "-v", "error", "-f", "f32le", "-ar", str(audio.sample_rate),
             "-ac", "1", "-i", "pipe:0", *filters, "-c:a", "pcm_s24le", str(take)],
            input=samples.tobytes(), stderr=subprocess.PIPE, check=False,
        )
        if result.returncode:
            raise RuntimeError(result.stderr.decode("utf-8", errors="replace").strip())
        take.rename(output)
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", choices=MODEL_NAMES, default="kokoro-1.0")
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--text")
    source.add_argument("--text-file", type=Path)
    source.add_argument("--list-voices", action="store_true")
    parser.add_argument("--json", action="store_true", help="Print the selected voice catalog as JSON")
    parser.add_argument("--voice")
    parser.add_argument("--reference", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--rate", "--speed", dest="speed", type=float, default=1.0,
                        help="Speech rate multiplier. 1.0 is the model default")
    parser.add_argument("--pitch", type=float, default=0.0, help="Pitch adjustment in semitones")
    args = parser.parse_args()
    if args.list_voices:
        speakers = voice_catalog(args.model)
        if args.json:
            print(json.dumps(speakers, indent=2, ensure_ascii=False))
        else:
            print("Voice\tName\tLocale\tLanguage\tGender")
            for speaker in speakers:
                print("\t".join(speaker[key] or "unspecified" for key in
                                ("voice", "name", "locale", "language", "gender")))
        return
    if args.output is None or (args.text is None and args.text_file is None):
        parser.error("--output and either --text or --text-file are required")
    try:
        text = args.text if args.text is not None else args.text_file.read_text(encoding="utf-8-sig")
        print(synthesize(text, args.output, model=args.model, voice=args.voice,
                         speed=args.speed, pitch=args.pitch, reference=args.reference))
    except (OSError, RuntimeError, ValueError) as error:
        parser.exit(1, f"Narration failed: {error}\n")


if __name__ == "__main__":
    main()

