# Voĉo · Ars Linguarum

[Voĉo ↗](https://arslinguarum.github.io/voco/)

[Esperanto](README.md) · [Español](README.es.md)

Generate Esperanto speech in your browser and download a WAV file for free. No account is needed. Your text stays on your device.

Enter up to 600 characters. Use ĉ, ĝ, ĥ, ĵ, ŝ, ŭ or type cx, gx, hx, jx, sx, ux. Choose a speed and press **Generar voz**, then **Descargar WAV**. The page is also available in Esperanto with the **EO** button. The first generation downloads about 61 MB and the browser keeps them for later. The only voice is Polish MC Speech. Pronunciation is approximate, particularly for h and ĥ.

## AI agents and CLI

With Node.js 22+ you can generate WAV files offline without a browser or extra packages. Clone once and use `node voco.mjs --batch` for multiple files. See the [agent guide](llms.txt) for JSON Lines, stdin and the JavaScript API.

```sh
git clone --depth 1 https://github.com/arslinguarum/voco.git
cd voco
node voco.mjs "Ĉu vi ŝatas Esperanton?" -o demando.wav
```

## Run locally

Download the project and run this command in its directory.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080 in a modern browser with WebAssembly SIMD. Stop with Ctrl+C. To fetch the runtime and model from scratch, run python3 preparar.py with curl installed and an internet connection.

## Contribute

Issues and pull requests are welcome. For pronunciation reports, include the phrase, expected sounds and browser. Test both “Ĉu vi ŝatas Esperanton?” and “Cxu vi sxatas Esperanton?”. Numbers, abbreviations and foreign letters are handled in texto.mjs, the pronunciation rules in motor.mjs and the interface in index.html, estilo.css and app.js.

Original code is available under [MIT](LICENSE). See [third-party notices](NOTICE.md).
