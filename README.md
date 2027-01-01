# Voĉo · Ars Linguarum

[Voĉo ↗](https://arslinguarum.github.io/voco/)

[English](README.en.md) · [Español](README.es.md)

Voĉo laŭtlegas Esperantan tekston rekte en via retumilo. Vi povas aŭskulti la rezulton kaj elŝuti WAV-dosieron sen registriĝo aŭ pago. La teksto restas en via aparato.

## AI-agentoj kaj komandlinio

Per Node.js 22 aŭ pli nova vi povas krei WAV-dosierojn sen retumilo aŭ aldonaj pakaĵoj. Klonu la deponejon unufoje. Por pluraj dosieroj uzu `node voco.mjs --batch`. Vidu la [gvidilon por agentoj](llms.txt).

```sh
git clone --depth 1 https://github.com/arslinguarum/voco.git
cd voco
node voco.mjs "Ĉu vi ŝatas Esperanton?" -o demando.wav
```

## Kiel uzi Voĉon

Skribu ĝis 600 signojn. Uzu la butonojn por ĉ, ĝ, ĥ, ĵ, ŝ, ŭ aŭ tajpu cx, gx, hx, jx, sx, ux. Elektu la rapidecon kaj alklaku **Krei voĉon**. La unua fojo elŝutas ĉirkaŭ 61 MB, kaj la retumilo konservas ilin por la sekvaj. Alklaku **Elŝuti WAV** por konservi la sonon. La butonoj **ES** kaj **EO** ŝanĝas la lingvon de la paĝo.

Voĉo uzas nur la polan voĉon MC Speech. La prononco estas proksimuma, precipe por h kaj ĥ.

## Loka uzo

Elŝutu la projekton kaj rulu la jenan komandon en ĝia dosierujo.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Malfermu http://127.0.0.1:8080 en moderna retumilo kun WebAssembly SIMD. Por haltigi la servilon premu Ctrl+C.

## Kontribuoj

Proponu ŝanĝojn per GitHub. Por raporti prononcan problemon, aldonu la frazon, la atendatan prononcon kaj la retumilon. La dosiero texto.mjs preparas nombrojn, mallongigojn kaj fremdajn literojn. La dosiero motor.mjs enhavas la regulojn pri prononco kaj akcento.

La propra kodo de Voĉo estas disponebla laŭ la [MIT-permesilo](LICENSE). Vidu la [informojn pri la voĉo kaj la aliaj komponantoj](NOTICE.md).
