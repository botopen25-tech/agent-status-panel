const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const panelRoot = __dirname;
const statePath = path.join(panelRoot, 'status.json');
const targetRepo = process.env.WATCHDOG_REPO || '/home/kdot/projects/challenge-escrow';
const staleMinutes = Number(process.env.WATCHDOG_STALE_MINUTES || 20);

function readState() {
  return JSON.parse(fs.readFileSync(statePath, 'utf8'));
}

function writeState(next) {
  fs.writeFileSync(statePath, JSON.stringify(next, null, 2));
}

function safeExec(command, cwd) {
  try {
    return execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function getRepoSnapshot(repoPath) {
  const head = safeExec('git rev-parse --short HEAD', repoPath);
  const lastCommitIso = safeExec('git log -1 --format=%cI', repoPath);
  const lastCommitTitle = safeExec('git log -1 --format=%s', repoPath);
  const dirty = safeExec('git status --short', repoPath);
  return { head, lastCommitIso, lastCommitTitle, dirty };
}

function minutesSince(iso) {
  if (!iso) return Infinity;
  const ms = Date.now() - new Date(iso).getTime();
  return ms / 60000;
}

function updateWatchdog() {
  const current = readState();
  const repo = getRepoSnapshot(targetRepo);
  const stale = minutesSince(repo.lastCommitIso) > staleMinutes;

  const next = {
    ...current,
    repoPath: targetRepo,
    lastCommitHash: repo.head || current.lastCommitHash || '',
    lastCommitTitle: repo.lastCommitTitle || current.lastCommitTitle || '',
    lastCommitAt: repo.lastCommitIso || current.lastCommitAt || '',
    repoDirty: Boolean(repo.dirty),
    repoDirtySummary: repo.dirty || '',
  };

  if (stale && current.state === 'coding') {
    next.state = 'stuck';
    next.stateSince = current.stateSince || new Date().toISOString();
    next.blocker = current.blocker || `No commit detected in the last ${staleMinutes} minutes.`;
    next.needsInput = current.needsInput || false;
    next.detail = current.detail || 'Watchdog flagged stale progress.';
    next.updatedAt = new Date().toISOString();
  } else {
    next.updatedAt = new Date().toISOString();
  }

  writeState(next);
  return next;
}

if (require.main === module) {
  const next = updateWatchdog();
  console.log(JSON.stringify(next, null, 2));
}

module.exports = { updateWatchdog };
