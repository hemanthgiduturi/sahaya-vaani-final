"""Generate clearly labelled sample bills. No connection to a DISCOM."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1] / "public" / "demo"
ROOT.mkdir(parents=True, exist_ok=True)
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")
INK, NAVY, MUTED = "#192333", "#17365D", "#4C6176"


def font(size, bold=False):
    return ImageFont.truetype(str(FONT_DIR / ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")), size)


def bill(period, start, end, days, readings, units, charges, total):
    image = Image.new("RGB", (1200, 1460), "#f9fbfd")
    draw = ImageDraw.Draw(image)

    def line(position, text, size, color=INK, bold=False):
        draw.text(position, text, font=font(size, bold), fill=color)

    draw.rectangle((0, 0, 1200, 106), fill="#9b2919")
    line((60, 30), "DEMO  /  NOT AN OFFICIAL BILL", 40, "#ffffff", True)
    line((60, 155), "Synthetic electricity statement", 52, NAVY, True)
    line((60, 237), "Sample provider label: APEPDCL", 35, MUTED)
    line((60, 299), period, 34, MUTED, True)
    section = [
        ("Printed billing start", start),
        ("Printed billing end", end),
        ("Billed days", str(days)),
        ("Previous meter reading", str(readings[0])),
        ("Current meter reading", str(readings[1])),
        ("Billed consumption", f"{units} kWh"),
        ("Energy charges", f"INR {charges[0]:.2f}"),
        ("Fixed charges", f"INR {charges[1]:.2f}"),
        ("Arrears", f"INR {charges[2]:.2f}"),
        ("Other charges total", f"INR {charges[3]:.2f}"),
    ]
    for i, (label, value) in enumerate(section):
        y = 365 + 75 * i
        if i % 2 == 0:
            draw.rectangle((56, y - 13, 1144, y + 56), fill="#eaf1f8")
        line((74, y), label, 33)
        line((742, y), value, 34, NAVY, True)
    draw.rectangle((56, 1150, 1144, 1280), fill=NAVY)
    line((74, 1190), "AMOUNT DUE", 38, "#ffffff", True)
    line((742, 1185), f"INR {total:.2f}", 46, "#ffffff", True)
    line((60, 1320), "Practice example. No account, money or official action.", 29, MUTED)
    return image


previous = bill("Previous bill", "2026-01-01", "2026-02-01", 31, (4230, 4300), 70, (310, 60, 0, 30), 400)
current = bill("Current bill", "2026-02-01", "2026-03-01", 28, (4300, 4520), 220, (1190, 60, 500, 50), 1800)
previous.save(ROOT / "previous-bill.png")
current.save(ROOT / "current-bill.png")
blurred = current.filter(ImageFilter.GaussianBlur(radius=12))
ImageDraw.Draw(blurred).rectangle((55, 370, 1145, 1270), fill="#c8d2dc")
blurred.save(ROOT / "unreadable-bill.png")
previous.save(ROOT / "printable-bills.pdf", save_all=True, append_images=[current], resolution=135)
