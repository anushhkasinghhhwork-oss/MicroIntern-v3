import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const htmlPages = [
  'index.html',
  'about.html',
  'tasks.html',
  'task-detail.html',
  'profiles.html',
  'contact.html',
  'login.html',
  'register.html',
  'post-task.html',
  'dashboard.html',
  'rate.html',
];

const rollupInputs = Object.fromEntries(
  htmlPages.map((file) => [file.replace('.html', ''), path.resolve(__dirname, file)]),
);

export default defineConfig(() => {
  return {
    plugins: [
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: rollupInputs,
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
