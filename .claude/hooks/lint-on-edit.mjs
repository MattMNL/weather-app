// PostToolUse hook (Write|Edit): format the edited file under src/ with Prettier, then lint it with
// ESLint, and feed problems back to Claude. Exit 2 shows stderr to Claude. Anything else that goes
// wrong (no node_modules yet, a tool crash) exits 0 so edits never stall.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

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

// Only what `npm run format` and `npm run lint` cover: src/**/*.{ts,html,scss}.
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const rel = path.relative(root, file);
const ext = path.extname(rel);
if (!rel.startsWith('src' + path.sep) || !['.ts', '.html', '.scss'].includes(ext)) process.exit(0);

const bin = (name) => path.join(root, 'node_modules', '.bin', name);
if (!existsSync(bin('prettier')) || !existsSync(bin('eslint'))) process.exit(0);

const run = (name, args) => spawnSync(bin(name), args, { cwd: root, encoding: 'utf8' });
const problems = [];

// Prettier exits 2 when it can't parse the file, which usually means a syntax error.
const prettier = run('prettier', ['--write', '--log-level=warn', rel]);
if (prettier.status === 2) problems.push(prettier.stderr);

// ESLint covers .ts and .html, and exits 1 when it finds problems.
if (ext !== '.scss') {
  const eslint = run('eslint', [rel]);
  if (eslint.status === 1) problems.push(eslint.stdout);
}

if (problems.length) {
  process.stderr.write(problems.join('\n'));
  process.exit(2);
}
