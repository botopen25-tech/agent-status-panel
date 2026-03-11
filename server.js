const http = require('http');
const fs = require('fs');
const path = require('path');
const { updateWatchdog } = require('./watchdog');

const root = __dirname;
const publicDir = path.join(root, 'public');
const statePath = path.join(root, 'status.json');
const port = process.env.PORT || 4317;

const defaultState = {
  state: 'coding',
  title: 'Building local status screen',
  detail: 'Working on making loops and blockers visible instead of mysterious.',
  updatedAt: new Date().toISOString(),
  stateSince: new Date().toISOString(),
  needsInput: false,
  blocker: '',
  lastCheckpoint: 'Initial local panel is live.',
  lastCommitHash: '',
  lastCommitTitle: '',
  lastCommitAt: '',
  repoPath: '/home/kdot/projects/challenge-escrow',
  repoDirty: false,
  repoDirtySummary: '',
};

function ensureState() {
  if (!fs.existsSync(statePath)) {
    fs.writeFileSync(statePath, JSON.stringify(defaultState, null, 2));
    return;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    const merged = { ...defaultState, ...parsed };
    fs.writeFileSync(statePath, JSON.stringify(merged, null, 2));
  } catch {
    fs.writeFileSync(statePath, JSON.stringify(defaultState, null, 2));
  }
}

function readState() {
  ensureState();
  return JSON.parse(fs.readFileSync(statePath, 'utf8'));
}

function writeState(next) {
  fs.writeFileSync(statePath, JSON.stringify(next, null, 2));
}

function contentType(file) {
  if (file.endsWith('.html')) return 'text/html; charset=utf-8';
  if (file.endsWith('.css')) return 'text/css; charset=utf-8';
  if (file.endsWith('.js')) return 'application/javascript; charset=utf-8';
  if (file.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

ensureState();

const server = http.createServer(async (req, res) => {
  const url = req.url || '/';

  if (url === '/api/status' && req.method === 'GET') {
    const next = updateWatchdog();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(next));
  }

  if (url === '/api/status' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const incoming = body ? JSON.parse(body) : {};
        const current = readState();
        const nextState = incoming.state && incoming.state !== current.state
          ? { ...current, ...incoming, updatedAt: new Date().toISOString(), stateSince: new Date().toISOString() }
          : { ...current, ...incoming, updatedAt: new Date().toISOString() };
        writeState(nextState);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(nextState));
      } catch (error) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Invalid JSON payload' }));
      }
    });
    return;
  }

  let filePath = url === '/' ? path.join(publicDir, 'index.html') : path.join(publicDir, url.replace(/^\//, ''));
  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': contentType(filePath) });
    res.end(data);
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Agent status panel running on http://localhost:${port}`);
});
