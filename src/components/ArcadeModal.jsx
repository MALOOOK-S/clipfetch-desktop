import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  RotateCcw,
  Trophy,
  X,
} from 'lucide-react';

// ============ 1. NEON SNAKE ============
function SnakeGame({ best, onBest }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const stateRef = useRef({
    snake: [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }],
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 14, y: 10 },
    score: 0,
    over: false,
  });

  const grid = 20;
  const size = 340;
  const cell = size / grid;

  const spawnFood = (snake) => {
    while (true) {
      const f = { x: Math.floor(Math.random() * grid), y: Math.floor(Math.random() * grid) };
      if (!snake.some((s) => s.x === f.x && s.y === f.y)) return f;
    }
  };

  const reset = () => {
    const snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    stateRef.current = {
      snake,
      dir: { x: 1, y: 0 },
      nextDir: { x: 1, y: 0 },
      food: spawnFood(snake),
      score: 0,
      over: false,
    };
    setScore(0);
    setGameOver(false);
  };

  const setDirection = useCallback((dx, dy) => {
    const cur = stateRef.current.dir;
    if (cur.x === -dx && cur.y === -dy) return;
    stateRef.current.nextDir = { x: dx, y: dy };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') setDirection(0, -1);
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') setDirection(0, 1);
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') setDirection(-1, 0);
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') setDirection(1, 0);
      if (e.key === ' ' && stateRef.current.over) reset();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setDirection]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return undefined;

    const timer = setInterval(() => {
      const st = stateRef.current;
      if (!st.over) {
        st.dir = st.nextDir;
        const head = { x: st.snake[0].x + st.dir.x, y: st.snake[0].y + st.dir.y };
        if (
          head.x < 0 ||
          head.y < 0 ||
          head.x >= grid ||
          head.y >= grid ||
          st.snake.some((s) => s.x === head.x && s.y === head.y)
        ) {
          st.over = true;
          setGameOver(true);
          onBest('snake', st.score);
        } else {
          st.snake.unshift(head);
          if (head.x === st.food.x && head.y === st.food.y) {
            st.score += 10;
            setScore(st.score);
            onBest('snake', st.score);
            st.food = spawnFood(st.snake);
          } else {
            st.snake.pop();
          }
        }
      }

      ctx.fillStyle = '#0c0912';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      for (let i = 0; i <= grid; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cell, 0);
        ctx.lineTo(i * cell, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * cell);
        ctx.lineTo(size, i * cell);
        ctx.stroke();
      }

      // Food
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(st.food.x * cell + cell / 2, st.food.y * cell + cell / 2, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();

      // Snake
      st.snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#d8f64c' : `rgba(199, 229, 56, ${Math.max(0.35, 1 - idx * 0.04)})`;
        ctx.beginPath();
        ctx.roundRect(seg.x * cell + 1.5, seg.y * cell + 1.5, cell - 3, cell - 3, 4);
        ctx.fill();
      });
    }, 105);

    return () => clearInterval(timer);
  }, [onBest]);

  return (
    <div className="arcade-stage">
      <div className="arcade-hud">
        <span>Score: <strong>{score}</strong></span>
        <span>Best: <strong>{best || 0}</strong></span>
        <button className="cf-pill-btn cf-btn-sm" onClick={reset}><RotateCcw size={13} /> Restart</button>
      </div>
      <div className="arcade-canvas-wrap">
        <canvas ref={canvasRef} width={size} height={size} className="arcade-canvas" />
        {gameOver && (
          <div className="arcade-overlay">
            <div className="arcade-over-title">Game Over!</div>
            <div>Score: {score}</div>
            <button className="cf-btn-primary cf-btn-sm" onClick={reset}>Play Again</button>
          </div>
        )}
      </div>
      <div className="arcade-dpad">
        <button className="cf-icon-btn" onClick={() => setDirection(0, -1)}><ArrowUp size={15} /></button>
        <div>
          <button className="cf-icon-btn" onClick={() => setDirection(-1, 0)}><ArrowLeft size={15} /></button>
          <button className="cf-icon-btn" onClick={() => setDirection(0, 1)}><ArrowDown size={15} /></button>
          <button className="cf-icon-btn" onClick={() => setDirection(1, 0)}><ArrowRight size={15} /></button>
        </div>
      </div>
    </div>
  );
}

// ============ 2. FLAPPY FETCH ============
function FlappyGame({ best, onBest }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [mode, setMode] = useState('ready'); // ready | play | over
  const stateRef = useRef({ y: 170, vy: 0, pipes: [], frame: 0, score: 0, mode: 'ready' });
  const W = 340;
  const H = 340;

  const startOrJump = useCallback(() => {
    const st = stateRef.current;
    if (st.mode === 'ready' || st.mode === 'over') {
      st.y = 170;
      st.vy = -6.2;
      st.pipes = [];
      st.frame = 0;
      st.score = 0;
      st.mode = 'play';
      setScore(0);
      setMode('play');
    } else {
      st.vy = -6.2;
    }
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space' || e.key === 'ArrowUp') {
        e.preventDefault();
        startOrJump();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [startOrJump]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return undefined;
    let raf;
    const loop = () => {
      const st = stateRef.current;
      ctx.fillStyle = '#0d0916';
      ctx.fillRect(0, 0, W, H);

      // Subtle horizon glow
      const g = ctx.createRadialGradient(W * 0.5, H * 0.85, 10, W * 0.5, H * 0.85, 220);
      g.addColorStop(0, 'rgba(199, 229, 56, 0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      if (st.mode === 'play') {
        st.frame += 1;
        st.vy += 0.34;
        st.y += st.vy;

        if (st.frame % 82 === 1) {
          const gapY = 70 + Math.random() * 140;
          st.pipes.push({ x: W + 10, gapY, gap: 108, scored: false });
        }

        for (const p of st.pipes) {
          p.x -= 2.4;
          if (!p.scored && p.x + 42 < 86) {
            p.scored = true;
            st.score += 1;
            setScore(st.score);
            onBest('flappy', st.score);
          }
          if (86 + 13 > p.x && 86 - 13 < p.x + 42) {
            if (st.y - 13 < p.gapY || st.y + 13 > p.gapY + p.gap) {
              st.mode = 'over';
              setMode('over');
            }
          }
        }
        st.pipes = st.pipes.filter((p) => p.x > -60);
        if (st.y > H - 14 || st.y < 14) {
          st.mode = 'over';
          setMode('over');
        }
      }

      // Draw pipes
      ctx.fillStyle = '#c7e538';
      for (const p of st.pipes) {
        ctx.fillRect(p.x, 0, 42, p.gapY);
        ctx.fillRect(p.x, p.gapY + p.gap, 42, H - p.gapY - p.gap);
      }

      // Draw bird
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(86, st.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(91, st.y - 3, 3.5, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [onBest]);

  return (
    <div className="arcade-stage">
      <div className="arcade-hud">
        <span>Score: <strong>{score}</strong></span>
        <span>Best: <strong>{best || 0}</strong></span>
        <button className="cf-pill-btn cf-btn-sm" onClick={startOrJump}><RotateCcw size={13} /> Jump / Start</button>
      </div>
      <div className="arcade-canvas-wrap" onClick={startOrJump} style={{ cursor: 'pointer' }}>
        <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" />
        {mode !== 'play' && (
          <div className="arcade-overlay">
            <div className="arcade-over-title">{mode === 'ready' ? 'Flappy Fetch' : 'Game Over!'}</div>
            <div style={{ fontSize: 13, opacity: 0.8 }}>Click or press Space to fly</div>
            {mode === 'over' && <div>Score: {score}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

// ============ 3. BREAKOUT ============
function BreakoutGame({ best, onBest }) {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState('play'); // play | won | over
  const W = 380;
  const H = 320;
  const stRef = useRef(null);

  const init = () => {
    const bricks = [];
    const cols = 7;
    const rows = 4;
    const colors = ['#f472b6', '#a78bfa', '#38bdf8', '#c7e538'];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        bricks.push({ x: 16 + c * 50, y: 34 + r * 24, w: 44, h: 16, alive: true, color: colors[r] });
      }
    }
    stRef.current = {
      px: W / 2 - 42,
      pw: 84,
      bx: W / 2,
      by: H - 48,
      vx: 3.1,
      vy: -3.4,
      bricks,
      score: 0,
      status: 'play',
    };
    setScore(0);
    setStatus('play');
  };

  if (!stRef.current) init();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const movePaddle = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * W;
      stRef.current.px = Math.max(0, Math.min(W - stRef.current.pw, x - stRef.current.pw / 2));
    };
    canvas.addEventListener('mousemove', movePaddle);

    let raf;
    const loop = () => {
      const st = stRef.current;
      ctx.fillStyle = '#0c0912';
      ctx.fillRect(0, 0, W, H);

      if (st.status === 'play') {
        st.bx += st.vx;
        st.by += st.vy;
        if (st.bx < 7 || st.bx > W - 7) st.vx *= -1;
        if (st.by < 7) st.vy *= -1;

        if (st.by > H - 28 && st.by < H - 14 && st.bx > st.px && st.bx < st.px + st.pw) {
          st.vy = -Math.abs(st.vy);
          const hit = (st.bx - (st.px + st.pw / 2)) / (st.pw / 2);
          st.vx = hit * 4.4;
        }

        for (const b of st.bricks) {
          if (!b.alive) continue;
          if (st.bx > b.x && st.bx < b.x + b.w && st.by > b.y && st.by < b.y + b.h) {
            b.alive = false;
            st.vy *= -1;
            st.score += 10;
            setScore(st.score);
            onBest('breakout', st.score);
            break;
          }
        }

        if (st.bricks.every((b) => !b.alive)) {
          st.status = 'won';
          setStatus('won');
        } else if (st.by > H) {
          st.status = 'over';
          setStatus('over');
        }
      }

      for (const b of st.bricks) {
        if (!b.alive) continue;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 4);
        ctx.fill();
      }

      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.roundRect(st.px, H - 24, st.pw, 10, 5);
      ctx.fill();

      ctx.fillStyle = '#c7e538';
      ctx.beginPath();
      ctx.arc(st.bx, st.by, 7, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      canvas.removeEventListener('mousemove', movePaddle);
      cancelAnimationFrame(raf);
    };
  }, [onBest]);

  return (
    <div className="arcade-stage">
      <div className="arcade-hud">
        <span>Score: <strong>{score}</strong></span>
        <span>Best: <strong>{best || 0}</strong></span>
        <button className="cf-pill-btn cf-btn-sm" onClick={init}><RotateCcw size={13} /> Restart</button>
      </div>
      <div className="arcade-canvas-wrap">
        <canvas ref={canvasRef} width={W} height={H} className="arcade-canvas" />
        {status !== 'play' && (
          <div className="arcade-overlay">
            <div className="arcade-over-title">{status === 'won' ? 'You Cleared It!' : 'Ball Dropped!'}</div>
            <button className="cf-btn-primary cf-btn-sm" onClick={init}>Play Again</button>
          </div>
        )}
      </div>
      <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Move mouse over the board to control the paddle.</div>
    </div>
  );
}

// ============ 4. 2048 NEON ============
function Game2048({ best, onBest }) {
  const emptyBoard = () => Array.from({ length: 4 }, () => Array(4).fill(0));
  const addTile = (b) => {
    const empties = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (b[r][c] === 0) empties.push([r, c]);
    if (!empties.length) return b;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    const next = b.map((row) => [...row]);
    next[r][c] = Math.random() < 0.9 ? 2 : 4;
    return next;
  };
  const makeInitial = () => addTile(addTile(emptyBoard()));

  const [board, setBoard] = useState(makeInitial);
  const [score, setScore] = useState(0);

  const slideRow = (row) => {
    const arr = row.filter((v) => v !== 0);
    let gained = 0;
    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i] === arr[i + 1]) {
        arr[i] *= 2;
        gained += arr[i];
        arr.splice(i + 1, 1);
      }
    }
    while (arr.length < 4) arr.push(0);
    return { row: arr, gained };
  };

  const move = useCallback((dir) => {
    setBoard((prev) => {
      let next = prev.map((r) => [...r]);
      let gainedTotal = 0;
      const transpose = (m) => m[0].map((_, c) => m.map((r) => r[c]));

      if (dir === 'right') next = next.map((r) => r.reverse());
      if (dir === 'up' || dir === 'down') next = transpose(next);
      if (dir === 'down') next = next.map((r) => r.reverse());

      next = next.map((r) => {
        const res = slideRow(r);
        gainedTotal += res.gained;
        return res.row;
      });

      if (dir === 'down') next = next.map((r) => r.reverse());
      if (dir === 'up' || dir === 'down') next = transpose(next);
      if (dir === 'right') next = next.map((r) => r.reverse());

      if (JSON.stringify(next) === JSON.stringify(prev)) return prev;
      setScore((s) => {
        const ns = s + gainedTotal;
        onBest('g2048', ns);
        return ns;
      });
      return addTile(next);
    });
  }, [onBest]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); move('left'); }
      if (e.key === 'ArrowRight') { e.preventDefault(); move('right'); }
      if (e.key === 'ArrowUp') { e.preventDefault(); move('up'); }
      if (e.key === 'ArrowDown') { e.preventDefault(); move('down'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  const tileStyle = (v) => {
    if (!v) return { background: 'rgba(255,255,255,0.05)', color: 'transparent' };
    if (v <= 4) return { background: 'rgba(255,255,255,0.14)', color: '#fff' };
    if (v <= 16) return { background: 'rgba(167,139,250,0.45)', color: '#fff' };
    if (v <= 64) return { background: 'rgba(244,114,182,0.55)', color: '#fff' };
    if (v <= 256) return { background: 'rgba(56,189,248,0.6)', color: '#fff' };
    return { background: '#c7e538', color: '#121506' };
  };

  return (
    <div className="arcade-stage">
      <div className="arcade-hud">
        <span>Score: <strong>{score}</strong></span>
        <span>Best: <strong>{best || 0}</strong></span>
        <button className="cf-pill-btn cf-btn-sm" onClick={() => { setBoard(makeInitial()); setScore(0); }}>
          <RotateCcw size={13} /> Reset
        </button>
      </div>
      <div className="g2048-grid">
        {board.flat().map((val, idx) => (
          <div key={idx} className="g2048-tile" style={tileStyle(val)}>{val || '.'}</div>
        ))}
      </div>
      <div className="arcade-dpad">
        <button className="cf-icon-btn" onClick={() => move('up')}><ArrowUp size={15} /></button>
        <div>
          <button className="cf-icon-btn" onClick={() => move('left')}><ArrowLeft size={15} /></button>
          <button className="cf-icon-btn" onClick={() => move('down')}><ArrowDown size={15} /></button>
          <button className="cf-icon-btn" onClick={() => move('right')}><ArrowRight size={15} /></button>
        </div>
      </div>
    </div>
  );
}

// ============ 5. MEMORY MATCH ============
const SYMBOLS = ['🎬', '🎧', '⚡', '🚀', '🌙', '🎮', '💎', '🔥'];
function MemoryGame({ best, onBest }) {
  const buildDeck = () =>
    [...SYMBOLS, ...SYMBOLS]
      .sort(() => Math.random() - 0.5)
      .map((sym, i) => ({ id: i, sym, matched: false }));

  const [deck, setDeck] = useState(buildDeck);
  const [flipped, setFlipped] = useState([]);
  const [moves, setMoves] = useState(0);

  const flip = (idx) => {
    if (flipped.length === 2 || flipped.includes(idx) || deck[idx].matched) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      const m = moves + 1;
      setMoves(m);
      const [a, b] = nextFlipped;
      if (deck[a].sym === deck[b].sym) {
        const nextDeck = deck.map((c, i) => (i === a || i === b ? { ...c, matched: true } : c));
        setDeck(nextDeck);
        setFlipped([]);
        if (nextDeck.every((c) => c.matched)) onBest('memory', m, true);
      } else {
        setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  const won = deck.every((c) => c.matched);

  return (
    <div className="arcade-stage">
      <div className="arcade-hud">
        <span>Moves: <strong>{moves}</strong></span>
        <span>Best: <strong>{best ? `${best} moves` : '—'}</strong></span>
        <button className="cf-pill-btn cf-btn-sm" onClick={() => { setDeck(buildDeck()); setFlipped([]); setMoves(0); }}>
          <RotateCcw size={13} /> Shuffle
        </button>
      </div>
      <div className="memory-grid">
        {deck.map((card, i) => {
          const open = card.matched || flipped.includes(i);
          return (
            <button
              key={card.id}
              className={`memory-card ${open ? 'open' : ''} ${card.matched ? 'matched' : ''}`}
              onClick={() => flip(i)}
            >
              {open ? card.sym : '?'}
            </button>
          );
        })}
      </div>
      {won && <div style={{ color: 'var(--accent)', fontWeight: 700 }}>All pairs matched in {moves} moves!</div>}
    </div>
  );
}

// ============ 6. TIC-TAC-TOE VS AI ============
function TicTacToeGame({ best, onBest }) {
  const [board, setBoard] = useState(Array(9).fill(null));
  const [vsAi, setVsAi] = useState(true);
  const [turn, setTurn] = useState('X');

  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  const checkWinner = (b) => {
    for (const [a, c, d] of lines) {
      if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
    }
    return b.every(Boolean) ? 'Draw' : null;
  };
  const winner = checkWinner(board);

  const playAt = (idx) => {
    if (board[idx] || winner) return;
    const next = [...board];
    next[idx] = turn;
    const w = checkWinner(next);
    if (w === 'X') onBest('tttWins', (best || 0) + 1);
    setBoard(next);
    if (w) return;

    if (vsAi && turn === 'X') {
      setTimeout(() => {
        const aiBoard = [...next];
        const empties = aiBoard.map((v, i) => (v ? null : i)).filter((v) => v !== null);
        // Simple smart AI: win -> block -> center -> random
        let pick = empties.find((i) => {
          const test = [...aiBoard]; test[i] = 'O'; return checkWinner(test) === 'O';
        });
        if (pick === undefined) pick = empties.find((i) => {
          const test = [...aiBoard]; test[i] = 'X'; return checkWinner(test) === 'X';
        });
        if (pick === undefined && empties.includes(4)) pick = 4;
        if (pick === undefined) pick = empties[Math.floor(Math.random() * empties.length)];
        if (pick !== undefined) {
          aiBoard[pick] = 'O';
          setBoard(aiBoard);
        }
      }, 240);
    } else {
      setTurn(turn === 'X' ? 'O' : 'X');
    }
  };

  return (
    <div className="arcade-stage">
      <div className="arcade-hud">
        <span>{winner ? (winner === 'Draw' ? 'Draw!' : `${winner} Wins!`) : `Turn: ${turn}`}</span>
        <span>Wins: <strong>{best || 0}</strong></span>
        <button className="cf-pill-btn cf-btn-sm" onClick={() => setVsAi((v) => !v)}>
          {vsAi ? 'vs AI' : '2 Players'}
        </button>
        <button className="cf-pill-btn cf-btn-sm" onClick={() => { setBoard(Array(9).fill(null)); setTurn('X'); }}>
          <RotateCcw size={13} /> Reset
        </button>
      </div>
      <div className="ttt-grid">
        {board.map((cell, i) => (
          <button
            key={i}
            className={`ttt-cell ${cell === 'X' ? 'x' : cell === 'O' ? 'o' : ''}`}
            onClick={() => playAt(i)}
          >
            {cell || ''}
          </button>
        ))}
      </div>
    </div>
  );
}

const GAMES = [
  { id: 'snake', name: 'Neon Snake' },
  { id: 'flappy', name: 'Flappy Fetch' },
  { id: 'breakout', name: 'Brick Breaker' },
  { id: 'g2048', name: '2048 Neon' },
  { id: 'memory', name: 'Memory Match' },
  { id: 'ttt', name: 'Tic-Tac-Toe' },
];

export default function ArcadeModal({ scores = {}, onSaveScore, onClose }) {
  const [active, setActive] = useState('snake');

  return (
    <div className="cf-modal-backdrop" onClick={onClose}>
      <div className="cf-modal arcade-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cf-modal-head">
          <h3 className="cf-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Gamepad2 size={20} style={{ color: 'var(--accent)' }} />
            Clipfetch Arcade
            <span className="cf-badge cf-badge-accent"><Trophy size={12} /> 6 Games</span>
          </h3>
          <button className="cf-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="arcade-tabs">
          {GAMES.map((g) => (
            <button
              key={g.id}
              className={`cf-subtab ${active === g.id ? 'active' : ''}`}
              onClick={() => setActive(g.id)}
            >
              {g.name}
            </button>
          ))}
        </div>

        {active === 'snake' && <SnakeGame best={scores.snake} onBest={onSaveScore} />}
        {active === 'flappy' && <FlappyGame best={scores.flappy} onBest={onSaveScore} />}
        {active === 'breakout' && <BreakoutGame best={scores.breakout} onBest={onSaveScore} />}
        {active === 'g2048' && <Game2048 best={scores.g2048} onBest={onSaveScore} />}
        {active === 'memory' && <MemoryGame best={scores.memory} onBest={onSaveScore} />}
        {active === 'ttt' && <TicTacToeGame best={scores.tttWins} onBest={onSaveScore} />}
      </div>
    </div>
  );
}
