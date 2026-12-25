import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API, api } from './api.js';

// Keeps balls in sequence order. A reconnect asks the server for everything after the last gap-free ball.
export function useBalls(matchId, onEvent) {
  const [balls, setBalls] = useState([]);
  const [status, setStatus] = useState('Connecting');
  const [caughtUp, setCaughtUp] = useState(0);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    const bySeq = new Map();
    const notes = new Map();
    let last = 0;
    let cancelled = false;

    function publish() {
      const list = [];
      for (let seq = 1; seq <= last; seq += 1) list.push(bySeq.get(seq));
      setBalls(list);
      setCaughtUp(last);
      sessionStorage.setItem(`krikbuzz:${matchId}:seq`, String(last));
    }

    function add(ball) {
      if (!ball?.seq) return;
      const previous = bySeq.get(ball.seq);
      const commentary = ball.commentary || notes.get(ball.seq) || previous?.commentary || null;
      bySeq.set(ball.seq, { ...(previous || {}), ...ball, commentary });
      while (bySeq.has(last + 1)) last += 1;
      publish();
    }

    api(`/api/matches/${matchId}/balls?since=0`)
      .then((rows) => {
        if (!cancelled) rows.forEach(add);
      })
      .catch(() => {});

    const socket = io(API, { path: '/ws', query: { matchId, since: '0' } });
    const askForGap = () => {
      socket.io.opts.query = { matchId, since: String(last) };
    };

    socket.on('connect', () => setStatus('Connected'));
    socket.on('disconnect', () => {
      setStatus('Reconnecting');
      askForGap();
    });
    socket.on('connect_error', () => setStatus('Cannot reach server, retrying'));
    socket.io.on('reconnect_attempt', askForGap);
    socket.on('ball', add);
    socket.on('commentary', ({ seq, text }) => {
      notes.set(seq, text);
      const previous = bySeq.get(seq);
      if (!previous) return;
      bySeq.set(seq, { ...previous, commentary: text });
      publish();
    });
    socket.on('chat', (data) => onEventRef.current?.('chat', data));
    socket.on('over', (data) => onEventRef.current?.('over', data));
    socket.on('summary', (data) => onEventRef.current?.('summary', data));
    socket.on('reset', () => {
      bySeq.clear();
      notes.clear();
      last = 0;
      publish();
      onEventRef.current?.('reset');
    });

    return () => {
      cancelled = true;
      socket.disconnect();
    };
  }, [matchId]);

  return { balls, status, caughtUp };
}
