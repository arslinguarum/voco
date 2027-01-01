# Voĉo · Ars Linguarum

[Voĉo ↗](https://arslinguarum.github.io/voco/)

Aplicación gratuita para escuchar esperanto y descargar WAV. Utiliza únicamente la voz polaca MC Speech. La síntesis se realiza en el navegador. El texto nunca se envía al servidor. La página está en español y en esperanto.

## Agentes de IA y terminal

Con Node.js 22 o posterior puedes generar WAV sin navegador, extensiones ni paquetes adicionales. Clona el repositorio una vez. Para generar varios archivos con el modelo en memoria, usa `node voco.mjs --batch`. Consulta la [guía para agentes](llms.txt) para usar JSON Lines, entrada estándar o la API de JavaScript.

```sh
git clone --depth 1 https://github.com/arslinguarum/voco.git
cd voco
node voco.mjs "Ĉu vi ŝatas Esperanton?" -o demando.wav
```

## Uso local

Descarga el proyecto y, desde su carpeta, ejecuta

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Abre http://127.0.0.1:8080 en un navegador moderno con WebAssembly SIMD. Escribe «Ĉu vi ŝatas Esperanton?», pulsa Generar voz y descarga el WAV. Usa Ctrl+C para detener el servidor. El repositorio ya incluye el modelo. Para descargar de nuevo el motor y la voz desde su origen, ejecuta python3 preparar.py con curl y conexión a internet.

## Cómo contribuir

La interfaz está en index.html, estilo.css y app.js. Los números, las abreviaturas y las letras ajenas al esperanto se tratan en texto.mjs. La pronunciación, el acento y la síntesis están en motor.mjs. Para proponer una mejora fonética incluye el texto, la pronunciación esperada y el navegador de prueba. Comprueba también el sistema X con «Cxu vi sxatas Esperanton?». La voz aproxima algunos sonidos, en particular h y ĥ.

## Licencias y recursos

El código original de la web y de preparación se ofrece bajo MIT (LICENSE). Conserva el aviso al compartirlo. La muestra ejemplo.wav es una síntesis de MC Speech. La web incluye los recursos de inferencia. preparar.py descarga versiones fijas y verifica sus SHA-256 con recursos.json.

- ONNX Runtime Web 1.22.0 de Microsoft, MIT. Véanse LICENSE-ORT.txt y ThirdPartyNotices.txt.
- [MC Speech](https://huggingface.co/rhasspy/piper-voices/tree/8d2c956a41f53fda9e69322732b123196795ab29/pl/pl_PL/mc_speech/medium) procede de rhasspy/piper-voices. El repositorio declara MIT. MC-Speech.txt identifica los datos como CC0. Esa ficha no especifica por separado los términos de los pesos. Revisa sus condiciones antes de realojarlos. Servir la web ya preparada también entrega los pesos al navegador.

El servidor de Python es solo para pruebas locales. Para un sitio estático, el servidor debe servir .mjs como JavaScript y .wasm como application/wasm.
