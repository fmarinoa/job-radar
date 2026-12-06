import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const config = {
  entryPoints: ['src/handler.ts'],
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  minify: true,
  // Stack traces con archivo:línea de src/ (requiere NODE_OPTIONS=--enable-source-maps).
  sourcemap: true,
  sourcesContent: false,
  keepNames: true,
  legalComments: 'none',
  loader: { '.md': 'text' },
  // ESM bundle: CJS deps (AWS SDK) call require('node:*'), which esbuild can't resolve in ESM
  banner: {
    js: "import { createRequire } from 'node:module';const require = createRequire(import.meta.url);",
  },
  outfile: fileURLToPath(new URL('./dist/index.mjs', import.meta.url)),
};

await build(config);
