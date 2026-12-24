import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Static hosts such as GitHub Pages cannot send headers, so the policy ships in the page.
 * It is added at build time only, because the development server injects inline styles.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
      injectTo: 'head-prepend',
    },
  ],
};

export default defineConfig({
  // Relative paths let the same build run on any host and in any subfolder.
  base: './',
  plugins: [contentSecurityPolicy],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  // GitHub Pages allows every origin too. A sandboxed iframe needs it to load the scripts.
  preview: { cors: true },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
