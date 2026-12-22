"""Puts the layer map (coco.json) into coco.src.js and writes coco.js."""
import pathlib
d = pathlib.Path(__file__).parent
s = (d / 'coco.src.js').read_text().replace('/*ATLAS*/null', (d / 'coco.json').read_text().strip(), 1)
(d / 'coco.js').write_text(s)
print('coco.js', len(s), 'bytes; coco.webp', (d / 'coco.webp').stat().st_size, 'bytes')
