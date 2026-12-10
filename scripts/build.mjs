// Builds build/app.min.js and build/app.min.css without Gulp, which crashes on Node 12+.
// Run with `npm run build`. Output matches the Gulp tasks: JS is concatenated in the same order
// (Babel and uglify are disabled there), and the root-relative Bootstrap @import is inlined with
// its font URLs rebased, as gulp-minify-css did. Autoprefixer is skipped.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'build');
mkdirSync(out, { recursive: true });

// JS: same order as gulp's script task.
const jsDir = (dir) =>
  readdirSync(path.join(root, dir))
    .filter((name) => name.endsWith('.js'))
    .sort()
    .map((name) => path.join(dir, name));

const scripts = [
  'bower_components/angular/angular.min.js',
  'bower_components/angular-resource/angular-resource.min.js',
  'js/app.js',
  ...['filters', 'services', 'factories', 'components', 'controllers'].flatMap((dir) => jsDir(`js/${dir}`)),
];
writeFileSync(
  path.join(out, 'app.min.js'),
  scripts.map((file) => readFileSync(path.join(root, file), 'utf8')).join('\n'),
);

// CSS: `-p sass@1` because a Ruby Sass on PATH would otherwise win.
const sass = spawnSync(
  'npx',
  ['--yes', '--loglevel=error', '-p', 'sass@1', 'sass', '--no-source-map', '--quiet', '--style=compressed', 'scss/main.scss'],
  { cwd: root, encoding: 'utf8' },
);
if (sass.status !== 0) {
  process.stderr.write(sass.stderr || 'sass failed\n');
  process.exit(1);
}

const bootstrapImport = /@import ?(url\()?"\/bower_components\/bootstrap\/dist\/css\/bootstrap\.min\.css"\)?;/;
if (!bootstrapImport.test(sass.stdout)) {
  process.stderr.write('Bootstrap @import not found in compiled CSS\n');
  process.exit(1);
}
const bootstrap = readFileSync(path.join(root, 'bower_components/bootstrap/dist/css/bootstrap.min.css'), 'utf8')
  .replace(/\/\*# sourceMappingURL=[^*]*\*\//, '')
  .replace(/url\(\.\.\/fonts\//g, 'url(../bower_components/bootstrap/dist/fonts/');
writeFileSync(path.join(out, 'app.min.css'), sass.stdout.replace(bootstrapImport, () => bootstrap));

console.log(`Built build/app.min.js (${scripts.length} files) and build/app.min.css`);
