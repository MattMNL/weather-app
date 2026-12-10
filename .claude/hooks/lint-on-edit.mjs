// PostToolUse hook (Write|Edit): lint the edited file with ESLint and feed problems back to Claude.
// Exit 2 shows stderr to Claude. Any other failure (offline, npx crash) exits 0 so edits never stall.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// npx adds several seconds per call, so run ESLint 10 straight from npx's cache when it's there.
function cachedEslintBin() {
  const npxCache = path.join(os.homedir(), '.npm', '_npx');
  let dirs = [];
  try {
    dirs = readdirSync(npxCache);
  } catch {
    return null;
  }
  for (const dir of dirs) {
    const pkg = path.join(npxCache, dir, 'node_modules', 'eslint');
    try {
      const { version } = JSON.parse(readFileSync(path.join(pkg, 'package.json'), 'utf8'));
      if (version.startsWith('10.')) return path.join(pkg, 'bin', 'eslint.js');
    } catch {}
  }
  return null;
}

let input = '';
for await (const chunk of process.stdin) input += chunk;

let file;
try {
  const { tool_input = {}, tool_response = {} } = JSON.parse(input);
  file = tool_input.file_path || tool_response.filePath;
} catch {
  process.exit(0);
}
if (!file) process.exit(0);

// Only lint what `npm run lint` covers: js/**/*.js and gulpfile.js.
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const rel = path.relative(root, file);
const covered = rel === 'gulpfile.js' || (rel.startsWith('js' + path.sep) && rel.endsWith('.js'));
if (!covered) process.exit(0);

const bin = cachedEslintBin();
const [cmd, args] = bin
  ? [process.execPath, [bin, rel]]
  : ['npx', ['--yes', '--loglevel=error', 'eslint@10', rel]];
const result = spawnSync(cmd, args, { cwd: root, encoding: 'utf8' });

// ESLint exits 1 when it finds problems.
if (result.status === 1) {
  process.stderr.write(result.stdout);
  process.exit(2);
}
