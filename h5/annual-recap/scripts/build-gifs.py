#!/usr/bin/env python3
"""Split a 2×2 illustration sheet and make one-pass GIF reveals (requires Pillow)."""

import argparse
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps, ImageStat


SCENES = ("opening", "miles", "moments", "tomorrow")
FRAME_COUNT = 24
FRAME_MS = 60
TRAIL_COLORS = ((255, 178, 77), (255, 227, 150), (160, 214, 176))


def ease(value):
    value = min(1.0, max(0.0, value))
    return value * value * (3 - 2 * value)


def shade(color, opacity):
    return tuple(round(channel * opacity) for channel in color)


def backdrop(poster):
    """Approximate the original background before the illustration appears."""
    size = poster.width
    sample = size // 12
    corners = Image.new("RGB", (2, 2))
    for row in range(2):
        for column in range(2):
            x = column * (size - sample)
            y = row * (size - sample)
            median = ImageStat.Stat(poster.crop((x, y, x + sample, y + sample))).median
            corners.putpixel((column, row), tuple(map(int, median)))
    return corners.resize(poster.size, Image.Resampling.BILINEAR)


def poster_edges(poster, background):
    red, green, blue = ImageChops.difference(poster, background).split()
    contrast = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    foreground = contrast.point([round(255 * ease((value - 25) / 80)) for value in range(256)])
    silhouette = ImageChops.subtract(
        foreground.filter(ImageFilter.MaxFilter(3)), foreground.filter(ImageFilter.MinFilter(3))
    )
    texture = poster.convert("L").filter(ImageFilter.FIND_EDGES)
    texture = ImageChops.multiply(texture, foreground)
    return ImageChops.lighter(silhouette, texture)


def reveal_field(size, phase):
    """Store the reveal order in one mask so every frame reuses the same geometry."""
    field = Image.new("L", (size, size))
    values = []
    for y in range(size):
        dy = y / (size - 1) - 0.51
        for x in range(size):
            dx = x / (size - 1) - 0.5
            radius = math.hypot(dx * 0.83, dy)
            angle = math.atan2(dy, dx)
            value = radius * 1.36 + 0.065 * math.sin(angle * 3 - radius * 18 + phase)
            values.append(round(255 * min(1, max(0, value))))
    field.putdata(values)
    return field


def trail_point(size, phase, time, radius_scale=1.0):
    angle = phase + time * 3.7
    radius = (0.63 - 0.53 * time) * radius_scale
    return (
        size * (0.5 + math.cos(angle) * radius),
        size * (0.51 + math.sin(angle) * radius * 0.78),
    )


def light_trails(size, progress, phase, particles):
    light = Image.new("RGB", (size, size))
    draw = ImageDraw.Draw(light)
    trail_fade = ease(progress / 0.13) * (1 - ease((progress - 0.57) / 0.28))
    for index, color in enumerate(TRAIL_COLORS):
        head = progress * 1.12 - index * 0.035
        trail_phase = phase + index * math.tau / 3
        start = max(0, head - 0.20)
        if head <= 0 or trail_fade <= 0:
            continue
        previous_point = trail_point(size, trail_phase, start)
        for step in range(1, 17):
            fraction = step / 16
            point = trail_point(size, trail_phase, start + (head - start) * fraction)
            draw.line([previous_point, point], fill=shade(color, trail_fade * fraction), width=2)
            previous_point = point
        x, y = previous_point
        draw.ellipse((x - 3, y - 3, x + 3, y + 3), fill=shade(color, trail_fade))

    for angle, delay, scale, radius, color in particles:
        time = (progress - delay) / 0.68
        if not 0 < time < 1:
            continue
        fade = ease(time / 0.12) * (1 - ease((time - 0.55) / 0.45))
        x, y = trail_point(size, angle, time, scale)
        radius *= 1 - time * 0.45
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=shade(color, fade))

    glow = light.filter(ImageFilter.GaussianBlur(radius=5))
    glow = glow.point([min(255, value * 3) for value in range(256)] * 3)
    return ImageChops.screen(light, glow)


def reveal_frames(poster, scene_index):
    size = poster.width
    phase = scene_index * math.pi / 3
    background = backdrop(poster)
    field = reveal_field(size, phase)
    edges = poster_edges(poster, background)
    color = Image.new("RGB", poster.size, (255, 189, 86))
    rng = random.Random(scene_index)
    particles = [
        (
            rng.uniform(0, math.tau),
            rng.uniform(0, 0.24),
            rng.uniform(0.72, 1.14),
            rng.uniform(0.9, 2.7),
            rng.choice(TRAIL_COLORS),
        )
        for _ in range(35)
    ]

    frames = [background]
    for index in range(1, FRAME_COUNT - 1):
        progress = index / (FRAME_COUNT - 1)
        front = -21 + 304 * ease((progress - 0.20) / 0.72)
        mask = field.point([round(255 * ease((front - value) / 42)) for value in range(256)])
        frame = Image.composite(poster, background, mask)

        highlight = field.point([
            round(205 * ease(1 - abs(value - front + 11) / 29)) for value in range(256)
        ])
        contour = ImageChops.multiply(edges, highlight)
        halo = contour.filter(ImageFilter.GaussianBlur(radius=2.3))
        frame = Image.composite(color, frame, ImageChops.add(contour, halo))
        frames.append(ImageChops.screen(frame, light_trails(size, progress, phase, particles)))
    return [*frames, poster]


def write_gif(frames, path):
    """Use one palette for the whole animation to avoid colors flickering mid-reveal."""
    samples = [*frames[1:-1:3], frames[-1], frames[-1]]
    sample_size = frames[0].width // 3
    atlas = Image.new("RGB", (sample_size * len(samples), sample_size))
    for index, frame in enumerate(samples):
        atlas.paste(frame.resize((sample_size, sample_size)), (index * sample_size, 0))
    palette = atlas.quantize(colors=192, method=Image.Quantize.MEDIANCUT)
    indexed = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in frames]

    # Omit the looping extension so the GIF freezes after one play.
    indexed[0].save(
        path, save_all=True, append_images=indexed[1:], duration=FRAME_MS, disposal=1, optimize=False
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="Square 2×2 illustration sheet")
    parser.add_argument("--output-dir", required=True, type=Path, help="Directory for GIFs and posters")
    parser.add_argument("--size", default=480, choices=range(480, 561), type=int, metavar="480–560")
    args = parser.parse_args()

    with Image.open(args.input) as source:
        sheet = ImageOps.exif_transpose(source).convert("RGB")
    if sheet.width != sheet.height or sheet.width < 2:
        parser.error("the input must be a square sheet with four equally sized quadrants")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    quadrant = sheet.width // 2
    for index, name in enumerate(SCENES):
        row, column = divmod(index, 2)
        left, top = column * quadrant, row * quadrant
        poster = sheet.crop((left, top, left + quadrant, top + quadrant))
        poster = poster.resize((args.size, args.size), Image.Resampling.LANCZOS)
        poster.save(args.output_dir / f"{name}.webp", quality=90, method=6)
        write_gif(reveal_frames(poster, index), args.output_dir / f"{name}.gif")


if __name__ == "__main__":
    main()
