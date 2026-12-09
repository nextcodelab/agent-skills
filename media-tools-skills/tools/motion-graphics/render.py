"""Render an animated title or lower third to an MP4 or a transparent ProRes MOV."""

import argparse
import math
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FFMPEG = ROOT / "ffmpeg" / "bin" / "ffmpeg.exe"
FONT_DIR = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"


def fit_font(draw, path, text, start, minimum, max_width):
    for size in range(start, minimum - 1, -1):
        font = ImageFont.truetype(str(path), size)
        if draw.textlength(text, font=font) <= max_width:
            return font
    raise ValueError("The text is too wide for this layout. Shorten it or choose a wider frame.")


def make_card(title, subtitle, maximum_width, scale, accent, font_override):
    title_file = font_override or FONT_DIR / "segoeuib.ttf"
    subtitle_file = font_override or FONT_DIR / "segoeui.ttf"
    margin = round(28 * scale)
    gap = round(9 * scale)
    stripe = max(3, round(5 * scale))
    drawing = ImageDraw.Draw(Image.new("RGBA", (1, 1)))

    title_font = fit_font(drawing, title_file, title, round(52 * scale),
                          round(18 * scale), maximum_width - 2 * margin - stripe)
    title_height = title_font.getbbox(title, anchor="lt")[3]
    width = math.ceil(drawing.textlength(title, font=title_font))
    content_height = title_height
    if subtitle:
        subtitle_font = fit_font(drawing, subtitle_file, subtitle, round(24 * scale),
                                 round(14 * scale), maximum_width - 2 * margin - stripe)
        content_height += gap + subtitle_font.getbbox(subtitle, anchor="lt")[3]
        width = max(width, math.ceil(drawing.textlength(subtitle, font=subtitle_font)))

    image = Image.new("RGBA", (width + 2 * margin + stripe, content_height + 2 * margin))
    drawing = ImageDraw.Draw(image)
    drawing.rounded_rectangle((0, 0, image.width - 1, image.height - 1),
                              radius=round(13 * scale), fill=(16, 26, 37, 236))
    drawing.rounded_rectangle((margin // 2, margin // 2, margin // 2 + stripe,
                               image.height - margin // 2), radius=stripe, fill=accent)
    padding = margin + stripe
    drawing.text((padding, margin), title, font=title_font, anchor="lt", fill="#f6f3ec")
    if subtitle:
        drawing.text((padding, margin + title_height + gap), subtitle,
                     font=subtitle_font, anchor="lt", fill="#c6d5e0")
    return image


def ease(position):
    x = max(0.0, min(1.0, position))
    return x * x * (3 - 2 * x)


def render(output, title, subtitle="", layout="lower-third", width=1280, height=720,
           fps=30, duration=4.0, accent="#64d6c6", font=None):
    output = Path(output).resolve()
    if output.exists() or output.suffix.lower() not in {".mov", ".mp4"}:
        raise ValueError("Choose a new .mov or .mp4 output path.")
    if min(width, height) < 240 or width % 2 or height % 2:
        raise ValueError("Use even frame dimensions of at least 240 pixels.")
    if not title.strip() or "\n" in title or "\n" in subtitle:
        raise ValueError("Use a nonempty, single-line title and an optional single-line subtitle.")
    if fps < 1 or not math.isfinite(duration) or duration <= 0 or round(duration * fps) < 2:
        raise ValueError("Choose a positive duration and frame rate with at least two frames.")

    transparent = output.suffix.lower() == ".mov"
    colour = ImageColor.getcolor(accent, "RGBA")
    scale = min(width / 1280, height / 720)
    card = make_card(title, subtitle, int(width * 0.88), scale, colour, font)
    alpha = card.getchannel("A")
    if layout == "title":
        left = (width - card.width) // 2
        base = (height - card.height) // 2
    else:
        left = round(width * 0.06)
        base = height - card.height - round(height * 0.10)

    total_frames = round(duration * fps)
    transition_frames = max(1, min(round(0.46 * fps), total_frames // 3))
    command = [
        str(FFMPEG), "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba",
        "-s", f"{width}x{height}", "-framerate", str(fps), "-i", "pipe:0", "-an",
    ]
    if transparent:
        command += ["-c:v", "prores_ks", "-profile:v", "4", "-pix_fmt", "yuva444p10le", "-alpha_bits", "16"]
    else:
        command += ["-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]

    with TemporaryDirectory(prefix=".motion-", dir=output.parent) as scratch:
        take = Path(scratch) / output.name
        with subprocess.Popen([*command, str(take)], stdin=subprocess.PIPE) as encoder:
            try:
                for index in range(total_frames):
                    visibility = ease(min(index, total_frames - 1 - index) / transition_frames)
                    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0) if transparent else (12, 20, 29, 255))
                    card.putalpha(alpha.point(lambda a: round(a * visibility)))
                    canvas.alpha_composite(card, (left, base + round(24 * scale * (1 - visibility))))
                    encoder.stdin.write(canvas.tobytes())
            except BrokenPipeError as error:
                raise RuntimeError("FFmpeg stopped before the motion graphic finished.") from error
            finally:
                encoder.stdin.close()
            if encoder.wait() != 0:
                raise RuntimeError("FFmpeg could not encode the motion graphic.")
        take.rename(output)
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--title", required=True)
    parser.add_argument("--subtitle", default="")
    parser.add_argument("--layout", choices=["title", "lower-third"], default="lower-third")
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--duration", type=float, default=4.0)
    parser.add_argument("--accent", default="#64d6c6")
    parser.add_argument("--font", type=Path)
    args = parser.parse_args()
    try:
        print(render(**vars(args)))
    except (OSError, RuntimeError, ValueError) as error:
        parser.exit(1, f"Motion render failed: {error}\n")


if __name__ == "__main__":
    main()

