import { resolve } from 'node:path';
import { build } from 'vite';

await build({
  configFile: false,
  publicDir: false,
  resolve: { alias: { '@': resolve('src'), src: resolve('src') } },
  esbuild: { jsx: 'automatic' },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'dist/public',
    emptyOutDir: false,
    lib: {
      entry: 'src/Services/Auth/McpPage.tsx',
      formats: ['iife'],
      name: 'LearnForgeMcp',
      fileName: () => 'mcp-auth.js',
    },
  },
});
