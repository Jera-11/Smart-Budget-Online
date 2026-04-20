// Build script to bundle Vercel Analytics for static HTML usage
import { build } from 'esbuild';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { writeFileSync, mkdirSync, existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Create a temporary source file
const tempSource = join(__dirname, '.temp-analytics.js');
const sourceCode = `import { inject } from '@vercel/analytics';
inject();`;

writeFileSync(tempSource, sourceCode);

const outputDir = join(__dirname, 'js');
const outputPath = join(outputDir, 'vercel-analytics.js');

// Ensure output directory exists
if (!existsSync(outputDir)) {
  mkdirSync(outputDir, { recursive: true });
}

// Bundle the analytics code
build({
  entryPoints: [tempSource],
  bundle: true,
  minify: true,
  format: 'iife',
  outfile: outputPath,
  platform: 'browser',
}).then(() => {
  console.log('✓ Analytics script bundled at:', outputPath);
  // Clean up temp file
  import('fs').then(fs => fs.unlinkSync(tempSource));
}).catch((error) => {
  console.error('Build failed:', error);
  process.exit(1);
});
