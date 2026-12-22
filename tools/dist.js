// Baut die fertige App nach dist/Schleimi-win32-x64 (Modell wird hart verlinkt statt kopiert).
const path = require('path'), fs = require('fs'), root = path.join(__dirname, '..');
(async () => {
  const { packager } = await import('@electron/packager');
  const [out] = await packager({ dir: root, name: 'Schleimi', platform: 'win32', arch: 'x64', out: path.join(root, process.env.OUT || 'dist'), overwrite: true, asar: false, prune: true, icon: path.join(root, 'assets/icon.ico'), win32metadata: { FileDescription: 'Schleimi', ProductName: 'Schleimi', CompanyName: 'Schleimi' },
    ignore: [/^\/(?:dist[\w-]*|docs|installer|test|tools|models|release|release-key)(?:$|\/)/, /^\/native\/(?!SchleimiHelper\.exe$).+/, /node-whisper-win32-x64-cuda/, /node-whisper-wasm/, /onnxruntime-web\/dist/, /\.(?:map|md|ts)$/i, /^\/(?:package-lock\.json|README\.md|LICENSE|THIRD-PARTY\.md)$/] });
  const m = path.join(out, 'resources/models'); fs.mkdirSync(m, { recursive: true }); const f = 'ggml-large-v3-turbo-q5_0.bin'; fs.linkSync(path.join(root, 'models', f), path.join(m, f)); console.log('Fertig:', out);
})().catch((e) => { console.error(e); process.exit(1); });
