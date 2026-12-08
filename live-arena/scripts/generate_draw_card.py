"""Render the public puzzle card using the same board and fonts as the challenge."""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

PUBLIC = Path(__file__).resolve().parents[1] / "public"
CREAM = "#f6efe6"
ORANGE = "#ff986d"
DARK = "#141311"


def font(size, weight=700):
    return ImageFont.truetype(str(PUBLIC / "fonts" / f"space-grotesk-{weight}.ttf"), size)


def draw_card():
    request = json.loads((PUBLIC / "challenges/hold-the-draw.move.json").read_text())
    image = Image.new("RGB", (1200, 630), DARK)
    draw = ImageDraw.Draw(image)
    draw.text((64, 47), "BuilderWars", font=font(39), fill=CREAM)
    draw.line((64, 115, 1136, 115), fill="#51473f", width=2)
    draw.text((64, 147), "TIC-TAC-TOE   /   MOVE 4", font=font(23), fill=ORANGE)
    draw.text((58, 197), "Hold the", font=font(99), fill=CREAM)
    draw.text((58, 291), "draw.", font=font(99), fill=ORANGE)
    draw.text((64, 432), "You are O. Where would you play?", font=font(27, 500), fill=CREAM)
    draw.text((64, 546), "builderwars.com/hold-the-draw", font=font(23, 500), fill="#c7b7a9")

    for index, piece in enumerate(request["position"]):
        left = 735 + index % 3 * 134
        top = 160 + index // 3 * 134
        draw.rounded_rectangle((left, top, left + 126, top + 126), radius=16,
                               fill="#2b241f", outline="#695747", width=2)
        x, y = left + 63, top + 63
        if piece == "w":
            for slope in [1, -1]:
                draw.line((x - 23, y - slope * 23, x + 23, y + slope * 23),
                          fill=ORANGE, width=10)
        elif piece == "b":
            draw.ellipse((x - 31, y - 31, x + 31, y + 31), outline=CREAM, width=9)
    image.save(PUBLIC / "hold-the-draw.png", optimize=True)


if __name__ == "__main__":
    draw_card()
