import sys

from PIL import Image
from rembg import new_session, remove

source, target = sys.argv[1], sys.argv[2]
session = new_session("u2net_human_seg")

image = Image.open(source).convert("RGBA")
image.thumbnail((1400, 1400))

cutout = remove(image, session=session)
cutout.save(target, "WEBP", quality=92, method=6)
print("saved", target, cutout.size)
