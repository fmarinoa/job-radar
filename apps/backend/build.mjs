import { join } from 'node:path';
import { build } from 'esbuild';

const config = {
  entryPoints: ['src/serve.ts'],
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  minify: true,
  legalComments: 'none',
  // ESM bundle: CJS deps (AWS SDK) call require('node:*'), which esbuild can't resolve in ESM
  banner: {
    js: "import { createRequire } from 'node:module';const require = createRequire(import.meta.url);",
  },
  outfile: join(process.env.INIT_CWD ?? process.cwd(), 'dist/index.mjs'),
};

await build(config);
