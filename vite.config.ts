import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Dev-only routes to let the user download clean source or Netlify-Drop-ready dist zips
      // without including them in production dist/ builds.
      {
        name: 'serve-clean-project-zip-dev',
        apply: 'serve',
        configureServer(server) {
          const serveZip = (route: string, filename: string) => {
            server.middlewares.use(route, (_req, res, next) => {
              const zipPath = path.resolve(__dirname, '.aistudio', filename);
              if (!fs.existsSync(zipPath)) {
                return next();
              }
              const stat = fs.statSync(zipPath);
              res.setHeader('Content-Type', 'application/zip');
              res.setHeader('Content-Length', String(stat.size));
              res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
              fs.createReadStream(zipPath).pipe(res);
            });
          };
          serveZip('/adi-subudh-jewellers.zip', 'adi-subudh-jewellers.zip');
          serveZip('/adi-subudh-jewellers-netlify-drop.zip', 'adi-subudh-jewellers-netlify-drop.zip');
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
