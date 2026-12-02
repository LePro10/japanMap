// Tools/deploy-pages — publish the Unity web build to GitHub Pages.
//   node Tools/deploy-pages.mjs              # build release, then publish
//   node Tools/deploy-pages.mjs --no-build   # publish the existing Builds/Web
// How: Builds/Web is force-pushed as a single commit to the orphan branch `web`;
// then `gh workflow run` starts .github/workflows/deploy-pages.yml, which serves that branch via GitHub Pages.
// (Unity cannot build on GitHub's runners without a license, so the build stays local.)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, cpSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from './lib/unity.mjs';

const sh = (cmd, args, opt = {}) => execFileSync(cmd, args, { stdio: 'pipe', encoding: 'utf8', ...opt }).trim();
const web = join(ROOT, 'Builds', 'Web');

if (!process.argv.includes('--no-build')) {
  try { execFileSync('node', [join(ROOT, 'Tools/build-web.mjs')], { stdio: 'inherit' }); }
  catch { console.log('DEPLOY FAILED · build failed'); process.exit(1); }
}
if (!existsSync(join(web, 'index.html'))) { console.log('DEPLOY FAILED · Builds/Web/index.html missing'); process.exit(1); }

const head = sh('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT });
const remote = sh('git', ['remote', 'get-url', 'origin'], { cwd: ROOT });
const tmp = mkdtempSync(join(tmpdir(), 'jm-pages-'));
try {
  cpSync(web, tmp, { recursive: true });
  writeFileSync(join(tmp, '.nojekyll'), '');
  const git = (...a) => sh('git', a, { cwd: tmp });
  git('init', '-q', '-b', 'web');
  git('add', '-A');
  git('-c', 'user.name=japanMap-deploy', '-c', 'user.email=deploy@users.noreply.github.com', 'commit', '-q', '-m', `Web build of ${head}`);
  git('push', '-q', '--force', remote, 'web');
  // A push to `web` cannot start the workflow (that branch holds no workflow file), so start it on master.
  sh('gh', ['workflow', 'run', 'deploy-pages.yml', '--ref', 'master'], { cwd: ROOT });
  writeFileSync(join(ROOT, 'Builds', '.last-deployed'), head);
  console.log(`DEPLOY OK · ${head} pushed to branch web → https://lepro10.github.io/japanMap/ (live in ~1 min)`);
} catch (e) { console.log('DEPLOY FAILED · ' + (e.stderr || e.message)); process.exit(1); }
finally { rmSync(tmp, { recursive: true, force: true }); }
