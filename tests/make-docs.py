"""Large test documents for the processing load test:  python3 tests/make-docs.py <folder>"""
import io, sys, zipfile
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from PIL import Image, ImageDraw

out = sys.argv[1]
line = "Photosynthesis lets a green plant turn light, water and carbon dioxide into sugar and oxygen."

c = canvas.Canvas(f"{out}/text-500-pages.pdf")
for p in range(500):
    for i in range(40):
        c.drawString(40, 800 - i * 18, f"{p}.{i} {line}")
    c.showPage()
c.save()

c = canvas.Canvas(f"{out}/scanned-40-pages.pdf")
for p in range(40):
    img = Image.new("RGB", (1240, 1754), "white")
    d = ImageDraw.Draw(img)
    for i in range(30):
        d.text((80, 100 + i * 50), f"Page {p} line {i}. {line}", fill="black", font_size=22)
    b = io.BytesIO(); img.save(b, "PNG"); b.seek(0)
    c.drawImage(ImageReader(b), 0, 0, 595, 842)
    c.showPage()
c.save()

with zipfile.ZipFile(f"{out}/large.docx", "w", zipfile.ZIP_DEFLATED) as z:
    body = "".join(f"<w:p><w:r><w:t>{i}. {line}</w:t></w:r></w:p>" for i in range(9000))
    z.writestr("word/document.xml", f'<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>{body}</w:body></w:document>')

# a file that unpacks to far more than its size: it must be refused, not expanded
with zipfile.ZipFile(f"{out}/bomb.docx", "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("word/document.xml", "<w:document>" + " " * (400 * 1024 * 1024) + "</w:document>")
