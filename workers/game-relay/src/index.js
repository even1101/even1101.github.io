// Score relay for every game on even1101.github.io (Cloudflare Worker)
// Players submit a score without a GitHub account: the worker opens the issue with its own token.
// All games share one issues list; each issue gets two labels so games never mix:
//   <game>            e.g. sushi-stealth
//   <game>:<tier>     e.g. sushi-stealth:boss   (the game reads one tab with one label)
//
// Cloudflare settings (Worker → Settings → Variables and Secrets):
//   Secret   GITHUB_TOKEN  fine-grained token, repository even1101/even1101.github.io only,
//                          permission "Issues: Read and write" only. Never put it in a file.
//   Variable REPO          even1101/even1101.github.io
//   Variable ALLOW_ORIGIN  https://even1101.github.io
//
// To add a game: add an entry to GAMES below and push; the labels are created automatically.

const GAMES = {
  'sushi-stealth': {
    title: '壽司大逃亡',
    color: 'ff7a45',
    tiers: { easy: '簡單', normal: '正常', hard: '困難', boss: '魔王', god: '神級' },
    tierOf: v => (v > 100 ? 'god' : v > 90 ? 'boss' : v > 65 ? 'hard' : v > 35 ? 'normal' : 'easy'),
    maxScore: 200,
    maxTime: 3600,
  },
};

const lastHit = new Map();   // best-effort per-IP throttle (resets when the worker restarts)
const madeLabels = new Set(); // labels already ensured by this worker instance

async function gh(env, path, init = {}) {
  return fetch(`https://api.github.com/repos/${env.REPO}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'even1101-score-relay',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
}

// Create a label if it does not exist yet (GitHub answers 422 when it already exists).
async function ensureLabel(env, name, color, description) {
  if (madeLabels.has(name)) return;
  const r = await gh(env, '/labels', { method: 'POST', body: JSON.stringify({ name, color, description }) });
  if (r.ok || r.status === 422) madeLabels.add(name);
}

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOW_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    const reply = (msg, status = 200, json = false) =>
      new Response(msg, { status, headers: { ...cors, 'Content-Type': json ? 'application/json' : 'text/plain' } });

    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST') return reply('POST only', 405);

    const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
    const now = Date.now();
    if (now - (lastHit.get(ip) || 0) < 30000) return reply('Too many submissions, wait 30 seconds', 429);

    let input;
    try { input = await req.json(); } catch { return reply('Bad JSON', 400); }
    const gameId = String(input?.game || 'sushi-stealth');
    const game = GAMES[gameId];
    if (!game) return reply('Unknown game', 400);
    const d = input?.data;

    const name = String(d?.name || '').replace(/[\r\n<>]/g, '').trim().slice(0, 16);
    const score = Math.round(Number(d?.score));
    const time = Math.round(Number(d?.time) * 10) / 10;
    if (!name || !(score >= 1 && score <= game.maxScore) || !(time >= 0 && time <= game.maxTime)) return reply('Invalid score', 400);
    const tier = game.tierOf(score); // recomputed here, never trusted from the client

    // Rebuild the issue text on the server instead of using anything the client wrote.
    const payload = {
      v: 1, game: gameId, name, score, tier, time,
      char: String(d.char || '').slice(0, 12),
      escaped: !!d.escaped,
      diff: String(d.diff || '').slice(0, 10),
    };
    const json = JSON.stringify(payload).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
    const body = [
      `遊戲：${game.title}`,
      `難度：${game.tiers[tier]}（${score} 分）`,
      `存活時間：${time} 秒`,
      `姓名：${name}`,
      `結果：${payload.escaped ? '成功逃脫' : '未逃脫'}`,
      '',
      `<!-- sushi-score ${json} -->`,
    ].join('\n');

    const gameLabel = gameId, tierLabel = `${gameId}:${tier}`;
    await ensureLabel(env, gameLabel, game.color, `${game.title} ranking`);
    await ensureLabel(env, tierLabel, game.color, `${game.title} · ${game.tiers[tier]}`);

    const res = await gh(env, '/issues', {
      method: 'POST',
      body: JSON.stringify({ title: `${game.title}｜${game.tiers[tier]}-${time}-${name}`, body, labels: [gameLabel, tierLabel] }),
    });
    if (!res.ok) {
      // Pass GitHub's status and message back so setup problems are easy to spot (never includes the token).
      let why = '';
      try { why = (await res.json()).message || ''; } catch {}
      const missing = !env.GITHUB_TOKEN ? ' (GITHUB_TOKEN is not set)' : !env.REPO ? ' (REPO is not set)' : '';
      return reply(`GitHub refused the issue: ${res.status} ${why}${missing}`, 502);
    }

    lastHit.set(ip, now);
    const issue = await res.json();
    return reply(JSON.stringify({ url: issue.html_url }), 200, true);
  },
};
