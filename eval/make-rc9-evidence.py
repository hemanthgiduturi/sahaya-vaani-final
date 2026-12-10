"""Generate the RC9 synthetic print kit from fictional records."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

TARGET = Path(__file__).resolve().parents[1] / "public" / "demo" / "rc9"
FONT = Path("/usr/share/fonts/truetype/dejavu")
NAVY = "#1b3656"
INK = "#1b2537"


def font(size, bold=False):
    return ImageFont.truetype(str(FONT / ("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf")), size)


def page(title, subtitle, rows):
    image = Image.new("RGB", (1250, 1530), "white")
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 1250, 108), fill="#8e271c")
    draw.text((62, 29), "SYNTHETIC DEMO / NOT OFFICIAL", font=font(39, True), fill="white")
    draw.text((62, 149), title, font=font(48, True), fill=NAVY)
    draw.text((62, 220), subtitle, font=font(30), fill=INK)
    draw.line((62, 275, 1188, 275), fill=NAVY, width=3)
    for index, (label, value) in enumerate(rows):
        y = 306 + index * 71
        if index % 2 == 0:
            draw.rectangle((60, y - 8, 1190, y + 56), fill="#eef3f8")
        draw.text((76, y), label, font=font(30), fill=INK)
        draw.text((565, y), value, font=font(29, True), fill=NAVY)
    draw.line((62, 1430, 1188, 1430), fill=NAVY, width=2)
    draw.text((62, 1452), "Fictional record. No payment, identification or official use.", font=font(27), fill=INK)
    return image


def bill(start, end, days, reading_start, reading_end, units, energy, arrears, other, total):
    return page("Electricity statement", "Eastern Power Distribution Company of Andhra Pradesh · APEPDCL", [
        ("Service reference", "DEMO-SVC-026"), ("Meter serial", "DEMO-MTR-K26"), ("Tariff category", "LT-I(A) Domestic"),
        ("Billing period start", start), ("Billing period end", end), ("Billing days", days),
        ("Meter register", "Total kWh"), ("Previous meter reading", reading_start),
        ("Current meter reading", reading_end), ("Billed consumption", units + " kWh"),
        ("Energy charges", "INR " + energy), ("Fixed charges", "INR 35.50"),
        ("Arrears", "INR " + arrears), ("Other charges total", "INR " + other), ("Amount due", "INR " + total)
    ])


previous = bill("2026-05-01", "2026-06-01", "31", "4200", "4310", "110", "349.50", "0.00", "15.00", "400.00")
current = bill("2026-06-01", "2026-07-01", "30", "4310", "4625", "315", "1804.50", "500.00", "10.00", "2350.00")
higher_use = bill("2026-06-01", "2026-07-01", "30", "4310", "4625", "315", "1804.50", "0.00", "10.00", "1850.00")
meter = page("Meter display", "Photographed specimen · service DEMO-SVC-026", [
    ("Meter serial", "DEMO-MTR-K26"), ("Capture date", "2026-07-02"), ("Register", "Total kWh")
])
meter_draw = ImageDraw.Draw(meter)
meter_draw.rounded_rectangle((200, 680, 1050, 1060), 50, fill="#293d4e")
meter_draw.rounded_rectangle((252, 751, 997, 989), 22, fill="#dae8c9")
meter_draw.text((303, 788), "004550", font=font(116, True), fill="#24351f")
meter_draw.text((810, 911), "kWh", font=font(29), fill="#24351f")

notice = page("Pension verification notice", "Demo Ward Secretariat · Notice date 2026-11-02", [
    ("Beneficiary name", "Lakshmi Narasamma"),
    ("Payment month under review", "2026-10"),
    ("Reason for payment hold", "Bank details verification"),
    ("Action requested", "Bring documents in person"),
    ("Office", "Ward Secretariat"),
    ("Officer role", "Verification officer"),
    ("Documents requested", "Household record and bank record")
])
household = page("Household record extract", "Fictional household register · Issued 2026-10-14", [
    ("Head of household", "Lakshmi Narasamma"), ("Household reference", "DEMO-HH-K26"),
    ("Electricity service reference", "DEMO-SVC-026")
])
mismatch = page("Bank record summary", "Fictional bank record · Issued 2026-11-03", [
    ("Account holder name", "Narasamma L."), ("Account status", "Inactive")
])
corrected = page("Bank record summary", "Fictional bank record · Issued 2026-11-04", [
    ("Account holder name", "Lakshmi Narasamma"), ("Account status", "Active")
])
unreadable = page("Record copy", "Specimen scan", [("Holder", "Lakshmi Narasamma"), ("Date", "2026-11-05")])
blur = unreadable.crop((52, 282, 1194, 1400)).filter(ImageFilter.GaussianBlur(23))
unreadable.paste(blur, (52, 282))

documents = {
    "electricity-previous.png": previous, "electricity-current.png": current,
    "electricity-usage.png": higher_use, "meter-display.png": meter, "pension-notice.png": notice,
    "household-record.png": household, "bank-record.png": mismatch, "bank-record-updated.png": corrected,
    "unreadable-record.png": unreadable
}
TARGET.mkdir(parents=True, exist_ok=True)
for name, image in documents.items():
    image.save(TARGET / name, optimize=True)
previous.save(TARGET / "printable-evidence.pdf", save_all=True, append_images=list(documents.values())[1:],
              resolution=145, title="Sahaya Vaani synthetic evidence")
