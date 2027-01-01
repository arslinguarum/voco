# Voĉo · Ars Linguarum

[Voĉo ↗](https://arslinguarum.github.io/voco/)

[Esperanto](README.md) · [Español](README.es.md)

Generate Esperanto speech in your browser and download a WAV file for free. No account is needed. Your text stays on your device.

Enter up to 600 characters. Use ĉ, ĝ, ĥ, ĵ, ŝ, ŭ or type cx, gx, hx, jx, sx, ux. Choose a speed and press **Generar voz**, then **Descargar WAV**. The first generation loads about 75 MB. The only voice is Polish MC Speech. Pronunciation is approximate, particularly for h and ĥ.

## Run locally

Download the project and run this command in its directory.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080 in a modern browser with WebAssembly SIMD. Stop with Ctrl+C. To fetch the runtime and model from scratch, run python3 preparar.py with curl installed and an internet connection.

## Contribute

Issues and pull requests are welcome. For pronunciation reports, include the phrase, expected sounds and browser. Test both “Ĉu vi ŝatas Esperanton?” and “Cxu vi sxatas Esperanton?”. The pronunciation rules live in motor.mjs and the interface in index.html, estilo.css and app.js.

Original code is available under [MIT](LICENSE). See [third-party notices](NOTICE.md).
