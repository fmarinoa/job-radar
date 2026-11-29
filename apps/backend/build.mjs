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
  outfile: join(process.env.INIT_CWD ?? process.cwd(), 'dist/index.mjs'),
};

await build(config);
