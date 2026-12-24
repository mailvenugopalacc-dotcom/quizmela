"""Builds the document fixtures for tests/gen.test.ts. Needs: reportlab python-docx python-pptx pillow, and Noto fonts.
Run from the project folder: python3 tests/fixtures/make.py  (the outputs are committed)."""
import io
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from docx import Document
from docx.shared import Inches
from pptx import Presentation
from pptx.util import Inches as In

OUT = Path(__file__).parent
FONT = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
HINDI = "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf"


def diagram():
    im = Image.new("RGB", (480, 320), "white")
    d = ImageDraw.Draw(im)
    for i, name in enumerate(["Evaporation", "Condensation", "Rain"]):
        d.rectangle([30 + i * 150, 120, 150 + i * 150, 200], outline="black", width=4)
        d.text((40 + i * 150, 150), name, fill="black", font=ImageFont.truetype(FONT, 18))
    # some grain, so the file is not tiny enough to be taken for a logo
    for x in range(0, 480, 3):
        for y in range(230, 320, 3):
            d.point((x, y), fill=((x * 7) % 255, (y * 5) % 255, (x + y) % 255))
    b = io.BytesIO()
    im.save(b, "PNG")
    b.seek(0)
    return b


def lines(c, x, y, texts, step=18):
    for t in texts:
        c.drawString(x, y, t)
        y -= step
    return y


c = canvas.Canvas(str(OUT / "water.pdf"))
c.setFont("Helvetica", 12)
lines(c, 72, 780, ["The Water Cycle", "Evaporation is the process by which liquid water becomes vapour.",
                   "Condensation turns water vapour into tiny droplets that form clouds.", "The Sun provides the energy that drives the water cycle."])
c.drawImage(ImageReader(diagram()), 72, 420, width=360, height=240)
c.showPage()
c.setFont("Helvetica", 11)
lines(c, 60, 780, ["Precipitation falls as rain, snow", "sleet or hail from the clouds", "when droplets grow too heavy."])
lines(c, 330, 780, ["Infiltration is water soaking", "into the soil and rocks below", "where it becomes groundwater."])
c.showPage()
c.setFont("Helvetica", 12)
c.drawString(72, 780, "Where the water on Earth is held")
y = 750
for row in [("Store", "Share", "State"), ("Oceans", "97 percent", "liquid"), ("Ice caps", "2 percent", "solid"), ("Ground", "1 percent", "liquid")]:
    for i, cell in enumerate(row):
        c.drawString(72 + i * 150, y, cell)
    y -= 20
c.save()


def scan(name, font, texts):
    im = Image.new("RGB", (1240, 1754), "white")
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(font, 44)
    for i, t in enumerate(texts):
        d.text((100, 140 + i * 90), t, fill="black", font=f)
    b = io.BytesIO()
    im.save(b, "PNG")
    b.seek(0)
    c = canvas.Canvas(str(OUT / name))
    c.drawImage(ImageReader(b), 0, 0, width=595, height=842)
    c.save()


scan("scanned.pdf", FONT, ["Photosynthesis happens in the chloroplast.", "Plants release oxygen as a by-product.", "Chlorophyll absorbs red and blue light."])
scan("scanned-hindi.pdf", HINDI, ["भारत की राजधानी नई दिल्ली है।", "गंगा भारत की एक प्रमुख नदी है।"])

d = Document()
d.add_heading("The Solar System", level=1)
d.add_paragraph("The Sun is a star at the centre of the Solar System.")
d.add_paragraph("Mercury is the closest planet to the Sun.", style="List Bullet")
d.add_paragraph("Jupiter is the largest planet.", style="List Bullet")
d.add_heading("Moons & rings", level=2)
d.add_paragraph("Saturn is known for its bright rings.")
t = d.add_table(rows=3, cols=2)
for r, row in enumerate([("Planet", "Moons"), ("Earth", "1"), ("Mars", "2")]):
    for i, v in enumerate(row):
        t.rows[r].cells[i].text = v
d.add_picture(diagram(), width=Inches(4))
d.save(OUT / "solar.docx")

p = Presentation()
for n, (title, body, note) in enumerate([("Cells", "The cell is the basic unit of life.", "Robert Hooke named the cell in 1665."),
                                         ("Nucleus", "The nucleus holds the genetic material.", ""), ("Mitochondria", "Mitochondria release energy from glucose.", "")]):
    s = p.slides.add_slide(p.slide_layouts[1])
    s.shapes.title.text = title
    s.placeholders[1].text = body
    if note:
        s.notes_slide.notes_text_frame.text = note
    if n == 1:
        s.shapes.add_picture(diagram(), In(1), In(3), width=In(4))
p.save(OUT / "cells.pptx")

(OUT / "broken.pdf").write_bytes(b"%PDF-1.7\nthis is not really a pdf")
(OUT / "broken.docx").write_bytes(b"PK\x03\x04 truncated zip")
print("ok")
