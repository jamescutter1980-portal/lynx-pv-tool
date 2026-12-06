import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { resolve } from 'node:path';

const fontFace = `@font-face{font-family:"LynxComfortaa";font-style:normal;font-weight:400;font-display:swap;src:url("../fonts/comfortaa/comfortaa-400.woff2") format("woff2");}
@font-face{font-family:"LynxComfortaa";font-style:normal;font-weight:600;font-display:swap;src:url("../fonts/comfortaa/comfortaa-600.woff2") format("woff2");}
@font-face{font-family:"LynxComfortaa";font-style:normal;font-weight:700;font-display:swap;src:url("../fonts/comfortaa/comfortaa-700.woff2") format("woff2");}
`;

function comfortaaFaces(): Plugin {
  return {
    name: 'lynx-comfortaa-faces',
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type === 'asset' && item.fileName.endsWith('.css') && typeof item.source === 'string') {
          item.source = fontFace + item.source;
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [preact(), comfortaaFaces()],
  root: resolve(__dirname),
  server: {
    fs: { allow: [resolve(__dirname, '..')] },
  },
  build: {
    outDir: resolve(__dirname, '../lynx-pv-tool/assets/dist'),
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: true,
    rollupOptions: {
      input: resolve(__dirname, 'src/main.tsx'),
      output: {
        entryFileNames: 'lynx-pv-tool.js',
        manualChunks(id) {
          if (id.includes('maplibre') || id.includes('/map/createMap')) return 'map';
          if (id.includes('pdf-lib') || id.includes('/pdf/buildPdf')) return 'pdf';
        },
        chunkFileNames: (chunk) => {
          if (chunk.name === 'pdf') return 'lynx-pv-tool-pdf.js';
          if (chunk.name === 'map') return 'lynx-pv-tool-map.js';
          return 'lynx-pv-tool-[name].js';
        },
        assetFileNames: (asset) => {
          if (asset.name && asset.name.endsWith('.css')) {
            if (asset.name.toLowerCase().includes('map')) return 'lynx-pv-tool-map.css';
            return 'lynx-pv-tool.css';
          }
          return 'lynx-pv-tool-[name][extname]';
        },
      },
    },
  },
});
