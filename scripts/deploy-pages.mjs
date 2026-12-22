import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distClient = path.join(root, 'dist', 'client');
const distIndex = path.join(distClient, 'index.html');

if (!fs.existsSync(distIndex)) {
  throw new Error('Missing dist/client/index.html. Run vite build first.');
}

const run = (cmd, args, cwd, opts = {}) =>
  execFileSync(cmd, args, { cwd, stdio: 'inherit', encoding: 'utf8', ...opts });

const capture = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim();

const remoteUrl = capture('git', ['remote', 'get-url', 'origin'], root);
if (!remoteUrl) {
  throw new Error('Git remote "origin" is not configured.');
}

const authorName = 'legoonvlad';
const authorEmail = '305761211+legoonvlad@users.noreply.github.com';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hnefatafl-gh-pages-'));

try {
  let hasRemoteBranch = false;
  try {
    const lsRemote = capture('git', ['ls-remote', '--heads', 'origin', 'gh-pages'], root);
    hasRemoteBranch = lsRemote.length > 0;
  } catch {
    hasRemoteBranch = false;
  }

  if (hasRemoteBranch) {
    run('git', ['clone', '--single-branch', '--branch', 'gh-pages', remoteUrl, tmpDir], root);
  } else {
    run('git', ['init', '-b', 'gh-pages'], tmpDir);
    run('git', ['remote', 'add', 'origin', remoteUrl], tmpDir);
  }

  run('git', ['config', 'user.name', authorName], tmpDir);
  run('git', ['config', 'user.email', authorEmail], tmpDir);

  for (const entry of fs.readdirSync(tmpDir)) {
    if (entry === '.git') continue;
    fs.rmSync(path.join(tmpDir, entry), { recursive: true, force: true });
  }

  fs.cpSync(distClient, tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, '.nojekyll'), '', 'utf8');
  fs.copyFileSync(distIndex, path.join(tmpDir, '404.html'));

  run('git', ['add', '-A'], tmpDir);
  const status = capture('git', ['status', '--porcelain'], tmpDir);
  if (!status) {
    console.log('gh-pages is already up to date.');
  } else {
    run('git', ['commit', '-m', 'chore: deploy site to github pages'], tmpDir);
    run('git', ['push', '-u', 'origin', 'gh-pages'], tmpDir);
    console.log('Deployed dist/client to origin/gh-pages.');
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
