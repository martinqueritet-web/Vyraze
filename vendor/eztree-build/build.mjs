import * as esbuild from 'esbuild';
import path from 'path';
await esbuild.build({
  entryPoints: ['entry.js'], bundle: true, format: 'iife', target: 'es2019', minify: true, outfile: '../eztree.bundle.js',
  legalComments: 'none',
  plugins: [{ name: 'alias', setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: path.resolve('three-shim.js') }));
    b.onResolve({ filter: /textures(\.js)?$/ }, (a) => a.importer.includes('eztree') ? { path: path.resolve('textures-shim.js') } : undefined);
  } }],
  banner: { js: '/* EZ-Tree 1.1.0 — (c) 2024 Daniel Greenheck — licence MIT — https://github.com/dgreenheck/ez-tree */' },
});
