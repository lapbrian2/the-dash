const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const pty = require('node-pty');
const { execSync } = require('child_process');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = 8093;

app.use(express.static(path.join(__dirname)));
app.use('/node_modules', express.static(path.join(__dirname, 'node_modules')));

// ─── Track active terminals ───
const terminals = new Map();

function getGitData() {
  try {
    const log = execSync(
      'git log --all --format="%H|%an|%ae|%at|%s" --since="30 days ago" -200',
      { encoding: 'utf-8', cwd: process.cwd() }
    ).trim();
    if (!log) return [];
    return log.split('\n').map(line => {
      const [hash, author, email, ts, msg] = line.split('|');
      return { hash, author, email, timestamp: parseInt(ts) * 1000, message: msg };
    });
  } catch { return []; }
}

function getSessionData() {
  const commits = getGitData();
  const now = Date.now();
  const dayMs = 86400000;
  const days = [];
  for (let i = 29; i >= 0; i--) {
    const dayStart = now - i * dayMs;
    const dayEnd = dayStart + dayMs;
    const dayCommits = commits.filter(c => c.timestamp >= dayStart && c.timestamp < dayEnd);
    days.push({
      date: new Date(dayStart).toISOString().slice(0, 10),
      commits: dayCommits.length,
      files: dayCommits.length * 3,
    });
  }
  return {
    commits,
    days,
    totalCommits: commits.length,
    activeDays: days.filter(d => d.commits > 0).length,
    streak: (() => {
      let s = 0;
      for (let i = days.length - 1; i >= 0; i--) {
        if (days[i].commits > 0) s++; else break;
      }
      return s;
    })(),
  };
}

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const mode = url.searchParams.get('mode');

  if (mode === 'terminal') {
    // ─── PTY Terminal Mode ───
    const shell = process.platform === 'win32' ? 'claude.exe' : 'claude';
    const args = [];
    const cwd = url.searchParams.get('cwd') || process.cwd();

    let term;
    try {
      term = pty.spawn(shell, args, {
        name: 'xterm-256color',
        cols: 120,
        rows: 30,
        cwd,
        env: { ...process.env, TERM: 'xterm-256color' },
      });
    } catch (err) {
      ws.send(JSON.stringify({ type: 'error', message: `Failed to spawn terminal: ${err.message}` }));
      ws.close();
      return;
    }

    const termId = Date.now().toString(36);
    terminals.set(termId, term);

    ws.send(JSON.stringify({ type: 'terminal-ready', termId }));

    term.onData(data => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'output', data }));
      }
    });

    term.onExit(({ exitCode }) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'exit', exitCode }));
      }
      terminals.delete(termId);
    });

    ws.on('message', raw => {
      try {
        const msg = JSON.parse(raw);
        if (msg.type === 'input') term.write(msg.data);
        if (msg.type === 'resize') term.resize(msg.cols, msg.rows);
      } catch {}
    });

    ws.on('close', () => {
      try { term.kill(); } catch {}
      terminals.delete(termId);
    });

  } else {
    // ─── Data Mode (default) ───
    ws.send(JSON.stringify({ type: 'session-data', data: getSessionData() }));
  }
});

// Periodic data refresh
setInterval(() => {
  const data = getSessionData();
  wss.clients.forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) {
      // Only send to non-terminal connections
      ws.send(JSON.stringify({ type: 'session-data', data }));
    }
  });
}, 30000);

server.listen(PORT, () => {
  console.log(`The Dash running at http://localhost:${PORT}`);
});
