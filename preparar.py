"""Descarga y verifica los recursos de Voĉo con Python 3."""
import hashlib
import json
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parent
for name, (url, digest) in json.loads((root / 'recursos.json').read_text()).items():
    print('Verificando', name, flush=True)
    target = root / name
    data = target.read_bytes() if target.exists() else b''
    if hashlib.sha256(data).hexdigest() != digest:
        data = subprocess.check_output(['curl','-fsSL','--retry','2',url])
    if hashlib.sha256(data).hexdigest() != digest:
        raise SystemExit('SHA-256 inesperado para ' + name)
    if name == 'voz.onnx':
        size = 16 * 1024 * 1024
        for i, suffix in enumerate(('aa','ab','ac','ad')):
            (root / ('voz-' + suffix)).write_bytes(data[i*size:(i+1)*size])
    else:
        target.write_bytes(data)
print('Listo. Ejecuta python3 -m http.server 8080 --bind 127.0.0.1 desde esta carpeta.')
