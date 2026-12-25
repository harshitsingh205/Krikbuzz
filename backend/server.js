import { existsSync, readFileSync } from 'node:fs';
import express from 'express';
import cors from 'cors';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { createClient } from '@supabase/supabase-js';
import {
  start, applyBall, randomOutcome, isOver, isExtra, runsFromOutcome,
  openOverNumber, bandForRuns, pointsForPrediction, bowlerForBall, BANDS,
  matchFacts, buildHighlights,
} from './scoring.js';
import { takeSlot } from './chatLimit.js';
import { writeCommentary, fallbackCommentary, moderateMessage, answerQuestion, writeSummary } from './ai.js';

// Hosts such as Render inject environment variables. A local .env file fills anything still empty.
const envFile = new URL('./.env', import.meta.url);
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const splitAt = trimmed.indexOf('=');
    if (splitAt === -1) continue;
    const key = trimmed.slice(0, splitAt).trim();
    const raw = trimmed.slice(splitAt + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = raw;
  }
}

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET;
const origins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((item) => item.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const BALL_MS = 3000;
const DEMO_ID = 'demo';

const db = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY)
  : null;

const app = express();
app.use(cors({ origin: origins }));
app.use(express.json({ limit: '20kb' }));
const server = http.createServer(app);
const io = new Server(server, { path: '/ws', cors: { origin: origins } });

function database() {
  if (!db) {
    const error = new Error('Supabase is not configured');
    error.status = 500;
    throw error;
  }
  return db;
}

// Supabase returns { data, error } instead of throwing.
async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

async function ballsSince(matchId, since) {
  const rows = await run(
    database().from('balls').select('data').eq('match_id', matchId).gt('seq', Number(since) || 0).order('seq'),
  );
  if (!rows?.length) return [];
  const notes = await run(
    database().from('ai_commentaries').select('seq, text').eq('match_id', matchId).gt('seq', Number(since) || 0),
  );
  const textBySeq = new Map((notes || []).map((note) => [note.seq, note.text]));
  return rows.map((row) => ({ ...row.data, commentary: textBySeq.get(row.data.seq) || null }));
}

async function mustMatch(id) {
  const match = await run(database().from('matches').select('*').eq('id', id).maybeSingle());
  if (!match) fail(404, 'Match not found');
  return match;
}

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : '';
}

function userFromRequest(req) {
  if (!JWT_SECRET) fail(500, 'JWT_SECRET is not set');
  try {
    const payload = jwt.verify(readToken(req), JWT_SECRET);
    if (!payload?.id) throw new Error('bad token');
    return payload;
  } catch (error) {
    if (error.status) throw error;
    fail(401, 'Please log in');
  }
}

function requireUser(req, res, next) {
  try {
    req.user = userFromRequest(req);
    next();
  } catch (error) {
    res.status(error.status || 401).json({ error: error.message });
  }
}

// The token proves who you are. The role is read from the database on each admin action.
async function requireAdmin(req, res, next) {
  try {
    req.user = userFromRequest(req);
    const user = await run(database().from('users').select('role').eq('id', req.user.id).maybeSingle());
    if (user?.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
    next();
  } catch (error) {
    if (res.headersSent) return next(error);
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Something went wrong' });
  }
}

app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  database: db ? 'configured' : 'missing',
  jwt: JWT_SECRET ? 'configured' : 'missing',
  ai: process.env.GEMINI_API_KEY ? 'configured' : 'missing',
}));

function sessionFor(user) {
  return {
    token: jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' }),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

app.post('/api/auth/signup', async (req, res) => {
  if (!JWT_SECRET) fail(500, 'JWT_SECRET is not set');
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (name.length < 2 || name.length > 40 || !email.includes('@') || password.length < 6) {
    return res.status(400).json({ error: 'Enter a name, a valid email, and a password of at least 6 characters' });
  }
  const { data, error } = await database().from('users').insert({
    name,
    email,
    password_hash: await bcrypt.hash(password, 10),
  }).select('id, name, email, role').single();
  if (error?.code === '23505') return res.status(409).json({ error: 'Email already registered' });
  if (error) throw error;
  res.status(201).json(sessionFor(data));
});

app.post('/api/auth/login', async (req, res) => {
  if (!JWT_SECRET) fail(500, 'JWT_SECRET is not set');
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = await run(database().from('users').select('*').eq('email', email).maybeSingle());
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json(sessionFor(user));
});

app.get('/api/auth/me', requireUser, async (req, res) => {
  const user = await run(database().from('users').select('id, name, email, role').eq('id', req.user.id).maybeSingle());
  if (!user) return res.status(401).json({ error: 'Please log in' });
  res.json({ user });
});

app.get('/api/matches', async (req, res) => {
  const matches = await run(database().from('matches').select('id, team_a, team_b, status, score, summary'));
  res.json(matches || []);
});

app.get('/api/matches/:id', async (req, res) => {
  res.json(await mustMatch(req.params.id));
});

app.get('/api/matches/:id/balls', async (req, res) => {
  await mustMatch(req.params.id);
  res.json(await ballsSince(req.params.id, req.query.since));
});

app.get('/api/matches/:id/predictions', async (req, res) => {
  const match = await mustMatch(req.params.id);
  const balls = await ballsSince(match.id, 0);
  const score = balls.at(-1)?.score;
  const openOver = !score || !isOver(score) ? openOverNumber(score?.legal || 0) : null;
  let mine = [];
  try {
    if (readToken(req) && JWT_SECRET) {
      const payload = jwt.verify(readToken(req), JWT_SECRET);
      const rows = await run(
        database().from('predictions').select('over_number, choice, points, actual_runs, actual_band')
          .eq('match_id', match.id).eq('user_id', payload.id).order('over_number'),
      );
      mine = (rows || []).map(presentPrediction);
    }
  } catch {
    mine = [];
  }
  res.json({ openOver, mine });
});

function presentPrediction(row) {
  return {
    overNumber: row.over_number,
    choice: row.choice,
    points: row.points,
    actualRuns: row.actual_runs,
    actualBand: row.actual_band,
  };
}

app.post('/api/matches/:id/predictions', requireUser, async (req, res) => {
  const match = await mustMatch(req.params.id);
  const choice = req.body?.choice;
  if (!BANDS.includes(choice)) return res.status(400).json({ error: 'Choose 0-5, 6-10, or 11+' });

  const balls = await ballsSince(match.id, 0);
  const score = balls.at(-1)?.score;
  if (score && isOver(score)) return res.status(400).json({ error: 'The innings is complete' });
  const overNumber = openOverNumber(score?.legal || 0);
  if (!overNumber) return res.status(400).json({ error: 'Predictions are closed for this match' });

  const { data, error } = await database().from('predictions').insert({
    match_id: match.id,
    user_id: req.user.id,
    over_number: overNumber,
    choice,
  }).select('over_number, choice, points, actual_runs, actual_band').single();
  if (error?.code === '23505') return res.status(409).json({ error: 'You already predicted this over' });
  if (error) throw error;
  res.status(201).json(presentPrediction(data));
});

app.get('/api/matches/:id/leaderboard', async (req, res) => {
  await mustMatch(req.params.id);
  const rows = await run(database().from('predictions').select('user_id, points').eq('match_id', req.params.id));
  const people = await run(database().from('users').select('id, name'));
  const names = new Map((people || []).map((person) => [String(person.id), person.name]));
  const totals = new Map();
  for (const row of rows || []) {
    const id = String(row.user_id);
    const current = totals.get(id) || { name: names.get(id) || 'Fan', points: 0, correct: 0 };
    if (row.points != null) current.points += row.points;
    if (row.points === 10) current.correct += 1;
    totals.set(id, current);
  }
  const board = [...totals.values()]
    .sort((a, b) => b.points - a.points || b.correct - a.correct || a.name.localeCompare(b.name))
    .map((row, index) => ({ rank: index + 1, ...row }));
  res.json(board);
});

app.get('/api/matches/:id/chat', async (req, res) => {
  await mustMatch(req.params.id);
  const rows = await run(
    database().from('chat_messages').select('id, username, message, created_at')
      .eq('match_id', req.params.id).order('id', { ascending: false }).limit(100),
  );
  res.json((rows || []).reverse().map(presentChat));
});

const chatTimes = new Map();

app.post('/api/matches/:id/chat', requireUser, async (req, res) => {
  const match = await mustMatch(req.params.id);
  const message = String(req.body?.message || '').replace(/\s+/g, ' ').trim();
  if (!message || message.length > 200) {
    return res.status(400).json({ error: 'Enter a message of 1 to 200 characters' });
  }

  const slot = takeSlot(chatTimes.get(req.user.id) || [], Date.now());
  if (!slot.allowed) return res.status(429).json({ error: 'You can send 5 messages every 10 seconds' });
  chatTimes.set(req.user.id, slot.recent);

  let decision;
  try {
    decision = await moderateMessage(message);
  } catch (error) {
    console.error('moderation', error.message);
    chatTimes.set(req.user.id, slot.recent.slice(0, -1));
    return res.status(503).json({ error: 'Moderation is unavailable. Try again in a moment.' });
  }
  if (!decision.allowed) {
    chatTimes.set(req.user.id, slot.recent.slice(0, -1));
    return res.status(400).json({ error: 'Message blocked by moderation' });
  }

  const user = await run(database().from('users').select('name').eq('id', req.user.id).maybeSingle());
  if (!user) return res.status(401).json({ error: 'Please log in' });
  const saved = await run(
    database().from('chat_messages').insert({
      match_id: match.id,
      user_id: req.user.id,
      username: user.name,
      message,
    }).select('id, username, message, created_at').single(),
  );
  const payload = presentChat(saved);
  io.to(match.id).emit('chat', payload);
  res.status(201).json(payload);
});

function presentChat(row) {
  return { id: row.id, username: row.username, message: row.message, createdAt: row.created_at };
}

app.post('/api/matches/:id/ask', requireUser, async (req, res) => {
  const match = await mustMatch(req.params.id);
  const question = String(req.body?.question || '').trim();
  if (!question || question.length > 500) {
    return res.status(400).json({ error: 'Enter a question of 1 to 500 characters' });
  }
  const balls = await ballsSince(match.id, 0);
  const facts = matchFacts(balls, match);
  if (match.summary) facts.summary = match.summary;
  try {
    const answer = await answerQuestion(question, facts);
    res.json({ answer });
  } catch (error) {
    console.error('ask', error.message);
    res.status(503).json({ error: error.message.includes('GEMINI_API_KEY') ? error.message : 'AI is unavailable. Try again in a moment.' });
  }
});

// One queue per match so a restart cannot overlap a ball that is being saved.
const queues = new Map();
function enqueue(id, task) {
  const previous = queues.get(id) || Promise.resolve();
  const next = previous.then(task, task);
  queues.set(id, next.then(() => {}, () => {}));
  return next;
}

const loops = new Map();
let epoch = 0;

async function wipeMatch(id) {
  epoch += 1;
  const client = database();
  await run(client.from('chat_messages').delete().eq('match_id', id));
  await run(client.from('predictions').delete().eq('match_id', id));
  await run(client.from('ai_commentaries').delete().eq('match_id', id));
  await run(client.from('balls').delete().eq('match_id', id));
  await run(client.from('matches').update({ score: null, summary: null, status: 'upcoming' }).eq('id', id));
}

function commentate(matchId, seenEpoch, ball) {
  writeCommentary(ball).then(async (text) => {
    if (seenEpoch !== epoch) return;
    await run(database().from('ai_commentaries').upsert({ match_id: matchId, seq: ball.seq, text }));
    if (seenEpoch !== epoch) return;
    io.to(matchId).emit('commentary', { seq: ball.seq, text });
  }).catch(async (error) => {
    console.error('commentary', error.message);
    if (seenEpoch !== epoch) return;
    const text = fallbackCommentary(ball);
    try {
      await run(database().from('ai_commentaries').upsert({ match_id: matchId, seq: ball.seq, text }));
      if (seenEpoch !== epoch) return;
      io.to(matchId).emit('commentary', { seq: ball.seq, text });
    } catch (saveError) {
      console.error('commentary save', saveError.message);
    }
  });
}

async function settleOver(matchId, overNumber) {
  const balls = await ballsSince(matchId, 0);
  const runs = balls.filter((ball) => ball.overNumber === overNumber).reduce((sum, ball) => sum + (ball.runs || 0), 0);
  const band = bandForRuns(runs);
  const rows = await run(
    database().from('predictions').select('id, choice, points').eq('match_id', matchId).eq('over_number', overNumber),
  );
  for (const row of rows || []) {
    if (row.points != null) continue;
    await run(database().from('predictions').update({
      points: pointsForPrediction(row.choice, band),
      actual_runs: runs,
      actual_band: band,
    }).eq('id', row.id));
  }
  io.to(matchId).emit('over', { overNumber, runs, band });
}

async function finishMatch(matchId) {
  const match = await mustMatch(matchId);
  const balls = await ballsSince(matchId, 0);
  const highlights = buildHighlights(balls);
  const facts = matchFacts(balls, match);
  let text = highlights.join(' · ');
  let ai = false;
  try {
    text = await writeSummary(highlights, facts);
    ai = true;
  } catch (error) {
    console.error('summary', error.message);
  }
  const summary = { highlights, text, ai };
  await run(database().from('matches').update({
    status: 'completed',
    summary,
    score: balls.at(-1)?.score || null,
  }).eq('id', matchId));
  io.to(matchId).emit('summary', summary);
}

// Reads the database, saves the next ball, then broadcasts it. Commentary starts after the broadcast.
async function bowlOnce(matchId, token) {
  if (loops.get(matchId) !== token) return false;
  const seenEpoch = epoch;
  const balls = await ballsSince(matchId, 0);
  const last = balls.at(-1);
  if (last && isOver(last.score)) {
    loops.delete(matchId);
    return false;
  }

  const score = last?.score || start();
  const outcome = randomOutcome();
  const overNumber = Math.floor(score.legal / 6) + 1;
  const batsman = score.batters?.[score.striker - 1]?.name || `Batter ${score.striker}`;
  const bowler = bowlerForBall(score.legal);
  const next = applyBall(score, outcome);
  const ball = {
    seq: (last?.seq || 0) + 1,
    outcome,
    runs: runsFromOutcome(outcome),
    over: next.overs,
    overNumber,
    bowler,
    batsman,
    score: next,
  };

  if (loops.get(matchId) !== token) return false;
  await run(database().from('balls').insert({ match_id: matchId, seq: ball.seq, data: ball }));
  io.to(matchId).emit('ball', ball);
  commentate(matchId, seenEpoch, ball);
  await run(database().from('matches').update({ status: 'live', score: next }).eq('id', matchId));

  const overFinished = !isExtra(outcome) && next.legal % 6 === 0;
  if (overFinished || isOver(next)) await settleOver(matchId, overNumber);
  if (isOver(next)) {
    loops.delete(matchId);
    await finishMatch(matchId);
    return false;
  }
  return true;
}

function loop(matchId, token) {
  const runLoop = async () => {
    while (loops.get(matchId) === token) {
      let keepGoing = true;
      try {
        keepGoing = await enqueue(matchId, () => bowlOnce(matchId, token));
      } catch (error) {
        console.error('simulator', error.message);
      }
      if (!keepGoing || loops.get(matchId) !== token) return;
      await new Promise((resolve) => setTimeout(resolve, BALL_MS));
    }
  };
  runLoop();
}

app.post('/api/matches/:id/simulate', requireAdmin, async (req, res) => {
  const { id } = req.params;
  if (id !== DEMO_ID) return res.status(404).json({ error: 'Only the demo match can be simulated' });
  const restart = req.body?.restart === true;
  let payload = { status: 'started' };
  let code = 200;

  try {
    await enqueue(id, async () => {
      if (restart) {
        loops.set(id, null);
        await wipeMatch(id);
        io.to(id).emit('reset');
      } else if (loops.get(id)) {
        payload = { status: 'already running' };
        return;
      } else {
        const last = (await ballsSince(id, 0)).at(-1);
        if (last && isOver(last.score)) {
          payload = { error: 'Innings complete' };
          code = 409;
          return;
        }
      }
      const token = Symbol(id);
      loops.set(id, token);
      loop(id, token);
      payload = { status: restart ? 'restarted' : 'started' };
    });
  } catch (error) {
    console.error('simulate', error.message);
    return res.status(500).json({ error: 'Could not start the simulator' });
  }

  if (payload.error) return res.status(code).json({ error: payload.error });
  res.json(payload);
});

// Join the room before replaying, so a ball bowled during the replay is not missed.
io.on('connection', async (socket) => {
  const matchId = String(socket.handshake.query.matchId || '');
  if (!matchId) return socket.disconnect(true);
  socket.join(matchId);
  try {
    const missed = await ballsSince(matchId, socket.handshake.query.since);
    for (const ball of missed) socket.emit('ball', ball);
  } catch (error) {
    console.error('replay', error.message);
    socket.emit('replay_error', { error: 'Could not load missed balls' });
  }
});

app.use((error, req, res, next) => {
  console.error(error.message);
  res.status(error.status || 500).json({ error: error.status ? error.message : 'Something went wrong' });
});

async function resumeDemo() {
  try {
    const match = await run(database().from('matches').select('status').eq('id', DEMO_ID).maybeSingle());
    if (match?.status !== 'live' || loops.get(DEMO_ID)) return;
    const token = Symbol(DEMO_ID);
    loops.set(DEMO_ID, token);
    loop(DEMO_ID, token);
    console.log('Resumed the live demo match');
  } catch (error) {
    console.error('resume', error.message);
  }
}

server.listen(PORT, () => {
  console.log(`API on ${PORT}`);
  if (!db) console.log('Add SUPABASE_URL and SUPABASE_SERVICE_KEY before using the match API');
  if (!JWT_SECRET) console.log('Add JWT_SECRET before signing in');
  resumeDemo();
});
