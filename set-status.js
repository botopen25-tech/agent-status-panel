const fs = require('fs');
const path = require('path');

const statePath = path.join(__dirname, 'status.json');
const [, , state, title, detail, needsInput, blocker, checkpoint] = process.argv;

if (!state) {
  console.error('Usage: node set-status.js <state> [title] [detail] [needsInput:true|false] [blocker] [checkpoint]');
  process.exit(1);
}

const current = fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, 'utf8')) : {};
const now = new Date().toISOString();
const next = {
  ...current,
  state,
  title: title ?? current.title ?? '',
  detail: detail ?? current.detail ?? '',
  needsInput: needsInput ? needsInput === 'true' : (current.needsInput ?? false),
  blocker: blocker ?? current.blocker ?? '',
  lastCheckpoint: checkpoint ?? current.lastCheckpoint ?? '',
  updatedAt: now,
  stateSince: current.state === state ? (current.stateSince ?? now) : now,
};

fs.writeFileSync(statePath, JSON.stringify(next, null, 2));
console.log('Updated status:', next);
