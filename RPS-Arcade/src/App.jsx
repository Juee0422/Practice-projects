import { useEffect, useMemo, useState } from "react";

/* ============================== TUNABLE CONSTANTS ============================== */
const CONFIG = {
  BEST_OF: 5,                          // Match length in rounds. Ties are replayed and never count.
  SHAKE_BEAT_MS: 480,                  // Duration of each beat in "Rock… Paper… Shoot!"
  REVEAL_HOLD_MS: 1600,                // How long a round result stays on screen
  PATTERN_WINDOW: 8,                   // Recent player moves the Pattern Bot analyses
  CONFETTI_PIECES: 90,                 // Confetti pieces per celebration
  CONFETTI_DURATION_MS: [2200, 3600],  // [min, max] fall time for confetti
  STORAGE_KEY: "rps-arcade-stats-v1",  // localStorage key for persistent stats
  DEFAULT_MODE: "bot",                 // "bot" | "pvp"
  DEFAULT_PERSONALITY: "random",       // "random" | "pattern"
};

const SCORE_TO_WIN = Math.floor(CONFIG.BEST_OF / 2) + 1;
const SHAKE_WORDS = ["Rock…", "Paper…", "Shoot!"];
const ZERO_SCORE = { p1: 0, p2: 0 };
const EMPTY_STATS = { wins: 0, losses: 0, draws: 0, streak: 0, bestStreak: 0 };

const MOVES = {
  rock: { label: "Rock", emoji: "✊", color: "#22d3ee" },
  paper: { label: "Paper", emoji: "✋", color: "#a3e635" },
  scissors: { label: "Scissors", emoji: "✌️", color: "#e879f9" },
};
const MOVE_KEYS = Object.keys(MOVES);
const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };   // key beats value
const COUNTER = { rock: "paper", paper: "scissors", scissors: "rock" }; // key is beaten by value

const BTN =
  "rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-200 active:scale-95 disabled:pointer-events-none disabled:opacity-40";

/* =================================== LOGIC =================================== */
// 1 = first move wins, -1 = second move wins, 0 = tie
function judge(a, b) {
  if (a === b) return 0;
  return BEATS[a] === b ? 1 : -1;
}

// Random bot picks at random. Pattern bot counters the player's most frequent recent move.
function pickBotMove(personality, history) {
  const random = () => MOVE_KEYS[Math.floor(Math.random() * MOVE_KEYS.length)];
  if (personality !== "pattern" || history.length === 0) {
    return { move: random(), predicted: null };
  }
  const recent = history.slice(-CONFIG.PATTERN_WINDOW);
  const counts = { rock: 0, paper: 0, scissors: 0 };
  recent.forEach((m) => {
    counts[m] += 1;
  });
  const max = Math.max(...Object.values(counts));
  const favorites = MOVE_KEYS.filter((k) => counts[k] === max);
  const predicted = favorites[Math.floor(Math.random() * favorites.length)];
  return { move: COUNTER[predicted], predicted };
}

// Stats are round-level. Tied rounds count as draws and are replayed, so streaks are not broken.
function applyOutcome(stats, outcome) {
  if (outcome === 0) return { ...stats, draws: stats.draws + 1 };
  if (outcome === 1) {
    const streak = stats.streak + 1;
    return {
      ...stats,
      wins: stats.wins + 1,
      streak,
      bestStreak: Math.max(stats.bestStreak, streak),
    };
  }
  return { ...stats, losses: stats.losses + 1, streak: 0 };
}

function loadStats() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEY);
    return raw ? { ...EMPTY_STATS, ...JSON.parse(raw) } : EMPTY_STATS;
  } catch {
    return EMPTY_STATS;
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEY, JSON.stringify(stats));
  } catch {
    /* storage unavailable: stats remain in memory for this session */
  }
}

function getHeadline({ phase, shakeStep, lastResult, matchWinner, isBot }) {
  switch (phase) {
    case "pick1":
      return isBot ? "Choose your move" : "Player 1 — choose your move";
    case "pass":
      return "Pass the device to Player 2";
    case "pick2":
      return "Player 2 — choose your move";
    case "shake":
      return SHAKE_WORDS[shakeStep];
    case "reveal":
      if (lastResult.outcome === 0) return "Tie — replaying the round";
      if (isBot) return lastResult.outcome === 1 ? "You win the round!" : "Bot wins the round";
      return lastResult.outcome === 1 ? "Player 1 wins the round!" : "Player 2 wins the round!";
    case "over":
      if (isBot) return matchWinner === "p1" ? "You win the match! 🏆" : "Bot wins the match";
      return matchWinner === "p1" ? "Player 1 wins the match! 🏆" : "Player 2 wins the match! 🏆";
    default:
      return "";
  }
}

/* ================================== AUDIO ==================================== */
let audioCtx = null;

function getCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function tone({ freq, endFreq, dur = 0.12, type = "sine", gain = 0.12, delay = 0 }) {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

const SFX = {
  click: () => tone({ freq: 520, dur: 0.05, type: "triangle", gain: 0.08 }),
  tick: () => tone({ freq: 660, dur: 0.07, type: "square", gain: 0.05 }),
  shoot: () => tone({ freq: 200, endFreq: 900, dur: 0.18, type: "sawtooth", gain: 0.08 }),
  win: () =>
    [523, 659, 784, 1046].forEach((f, i) =>
      tone({ freq: f, dur: 0.22, type: "triangle", gain: 0.12, delay: i * 0.09 })
    ),
  lose: () => tone({ freq: 330, endFreq: 110, dur: 0.45, type: "sawtooth", gain: 0.08 }),
  tie: () =>
    [440, 440].forEach((f, i) => tone({ freq: f, dur: 0.12, type: "sine", gain: 0.1, delay: i * 0.14 })),
};

/* ================================ COMPONENTS ================================= */
function Confetti({ burst }) {
  const pieces = useMemo(() => {
    const [min, max] = CONFIG.CONFETTI_DURATION_MS;
    const colors = ["#22d3ee", "#e879f9", "#a3e635", "#facc15", "#f87171"];
    return Array.from({ length: CONFIG.CONFETTI_PIECES }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      drift: (Math.random() - 0.5) * 320,
      dur: min + Math.random() * (max - min),
      delay: Math.random() * 400,
      color: colors[i % colors.length],
    }));
  }, [burst]);

  return pieces.map((p) => (
    <span
      key={`${burst}-${p.id}`}
      className="confetti-piece"
      style={{
        left: `${p.left}%`,
        background: p.color,
        "--drift": `${p.drift}px`,
        "--dur": `${p.dur}ms`,
        "--delay": `${p.delay}ms`,
      }}
    />
  ));
}

function ScoreCard({ label, value, accent, glowing }) {
  return (
    <div
      className={`rounded-2xl border bg-slate-900/60 p-4 text-center transition duration-300 ${
        glowing ? "animate-glow" : "border-white/10"
      }`}
      style={{ "--glow": `${accent}88`, borderColor: glowing ? accent : undefined }}
    >
      <p className="text-xs uppercase tracking-[0.25em] text-slate-400">{label}</p>
      <p className="mt-1 text-4xl font-black" style={{ color: accent }}>
        {value}
      </p>
    </div>
  );
}

function HandBox({ emoji, shaking, revealed, accent }) {
  return (
    <div className="flex h-44 items-center justify-center rounded-2xl border border-white/10 bg-slate-900/60">
      <span
        key={emoji}
        className={`select-none text-7xl sm:text-8xl ${shaking ? "animate-shake-hand" : "animate-pop-in"}`}
        style={{ filter: revealed ? `drop-shadow(0 0 18px ${accent})` : undefined }}
      >
        {emoji}
      </span>
    </div>
  );
}

/* ================================== APP ====================================== */
export default function App() {
  const [mode, setMode] = useState(CONFIG.DEFAULT_MODE);
  const [personality, setPersonality] = useState(CONFIG.DEFAULT_PERSONALITY);
  const [phase, setPhase] = useState("pick1"); // pick1 | pass | pick2 | shake | reveal | over
  const [picks, setPicks] = useState({ p1: null, p2: null });
  const [shakeStep, setShakeStep] = useState(0);
  const [score, setScore] = useState(ZERO_SCORE);
  const [lastResult, setLastResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [stats, setStats] = useState(loadStats);
  const [botNote, setBotNote] = useState("");
  const [muted, setMuted] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  const isBot = mode === "bot";
  const matchWinner = score.p1 >= SCORE_TO_WIN ? "p1" : score.p2 >= SCORE_TO_WIN ? "p2" : null;
  const canPick = phase === "pick1" || phase === "pick2";
  const showMoves = phase === "shake" || phase === "reveal" || phase === "over";

  const sfx = (name) => {
    if (!muted) SFX[name]();
  };

  useEffect(() => {
    saveStats(stats);
  }, [stats]);

  // Drives the "Rock… Paper… Shoot!" hand-shake, then resolves the round.
  useEffect(() => {
    if (phase !== "shake") return;
    const t = setTimeout(() => {
      if (shakeStep < 2) {
        sfx("tick");
        setShakeStep((s) => s + 1);
      } else {
        resolveRound();
      }
    }, CONFIG.SHAKE_BEAT_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, shakeStep]);

  // Holds the reveal, then starts the next round or ends the match.
  useEffect(() => {
    if (phase !== "reveal") return;
    const t = setTimeout(() => {
      if (matchWinner) {
        setPhase("over");
        if (!isBot || matchWinner === "p1") setConfettiKey((k) => k + 1);
      } else {
        startRound();
      }
    }, CONFIG.REVEAL_HOLD_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const startRound = () => {
    setPicks({ p1: null, p2: null });
    setLastResult(null);
    setBotNote("");
    setPhase("pick1");
  };

  const newMatch = () => {
    setScore(ZERO_SCORE);
    startRound();
  };

  const resetAll = () => {
    setStats(EMPTY_STATS);
    setHistory([]);
    setScore(ZERO_SCORE);
    startRound();
  };

  const switchMode = (next) => {
    if (next === mode) return;
    setMode(next);
    newMatch();
  };

  const resolveRound = () => {
    const outcome = judge(picks.p1, picks.p2);
    setScore({
      p1: score.p1 + (outcome === 1 ? 1 : 0),
      p2: score.p2 + (outcome === -1 ? 1 : 0),
    });
    setLastResult({ outcome, p1: picks.p1, p2: picks.p2 });
    setHistory((h) => [...h, picks.p1]);
    if (isBot) setStats((s) => applyOutcome(s, outcome));
    if (outcome === 0) sfx("tie");
    else if (!isBot || outcome === 1) sfx("win");
    else sfx("lose");
    setPhase("reveal");
  };

  const handlePick = (move) => {
    if (phase === "pick1") {
      sfx("click");
      if (isBot) {
        const { move: botMove, predicted } = pickBotMove(personality, history);
        setPicks({ p1: move, p2: botMove });
        setBotNote(
          predicted
            ? `Bot predicted ${MOVES[predicted].label} and is countering with ${MOVES[botMove].label}.`
            : "Bot is rolling the dice."
        );
        setShakeStep(0);
        setPhase("shake");
        sfx("tick");
      } else {
        setPicks({ p1: move, p2: null });
        setPhase("pass");
      }
    } else if (phase === "pick2") {
      sfx("click");
      setPicks((p) => ({ ...p, p2: move }));
      setShakeStep(0);
      setPhase("shake");
      sfx("tick");
    }
  };

  const handOff = () => {
    sfx("click");
    setPhase("pick2");
  };

  const headline = getHeadline({ phase, shakeStep, lastResult, matchWinner, isBot });

  const handEmoji = (side) => {
    const move = picks[side];
    if (phase === "shake") return "✊";
    if (showMoves && move) return MOVES[move].emoji;
    if (side === "p1" && !isBot && move) return "🔒";
    return "❔";
  };

  const names = isBot ? { p1: "You", p2: "Bot" } : { p1: "Player 1", p2: "Player 2" };
  const statItems = [
    ["Wins", stats.wins, "text-lime-300"],
    ["Losses", stats.losses, "text-rose-400"],
    ["Draws", stats.draws, "text-amber-300"],
    ["Streak", stats.streak, "text-cyan-300"],
    ["Best", stats.bestStreak, "text-fuchsia-300"],
  ];

  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-6 sm:py-10">
      <div className="w-full max-w-3xl space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black tracking-widest sm:text-3xl">
              <span className="text-cyan-300">ROCK</span> · <span className="text-lime-300">PAPER</span> ·{" "}
              <span className="text-fuchsia-300">SCISSORS</span>
            </h1>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Best of {CONFIG.BEST_OF} · First to {SCORE_TO_WIN}</p>
          </div>
          <button
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            className={`${BTN} border border-white/10 bg-white/5 px-3 text-lg hover:bg-white/10 hover:scale-105`}
          >
            {muted ? "🔇" : "🔊"}
          </button>
        </header>

        {/* Controls */}
        <section className="rounded-3xl border border-white/10 bg-white/5 p-4 shadow-2xl backdrop-blur-xl">
          <div className="flex gap-2 rounded-2xl bg-slate-900/70 p-1">
            {[
              ["bot", "Vs Smart Bot"],
              ["pvp", "2-Player Pass & Play"],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => switchMode(value)}
                className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition duration-200 active:scale-95 ${
                  mode === value
                    ? "bg-cyan-400 text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.5)]"
                    : "text-slate-300 hover:bg-white/10"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {isBot && (
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-xs uppercase tracking-[0.2em] text-slate-400">Bot personality</span>
              <div className="flex gap-2">
                {[
                  ["random", "🎲 Random"],
                  ["pattern", "🧠 Pattern"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setPersonality(value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition duration-200 active:scale-95 ${
                      personality === value
                        ? "bg-fuchsia-400 text-slate-950"
                        : "border border-white/10 text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Arena */}
        <section className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl backdrop-blur-xl sm:p-7">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <ScoreCard
              label={names.p1}
              value={score.p1}
              accent="#22d3ee"
              glowing={phase === "over" && matchWinner === "p1"}
            />
            <span className="text-xl font-black text-slate-500">VS</span>
            <ScoreCard
              label={names.p2}
              value={score.p2}
              accent="#e879f9"
              glowing={phase === "over" && matchWinner === "p2"}
            />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <HandBox
              emoji={handEmoji("p1")}
              shaking={phase === "shake"}
              revealed={showMoves}
              accent="#22d3ee"
            />
            <HandBox
              emoji={handEmoji("p2")}
              shaking={phase === "shake"}
              revealed={showMoves}
              accent="#e879f9"
            />
          </div>

          <p
            key={headline}
            className="animate-pop-in mt-6 min-h-[2rem] text-center text-xl font-bold tracking-wide sm:text-2xl"
          >
            {headline}
          </p>
          <p className="mt-1 min-h-[1.25rem] text-center text-sm italic text-slate-400">
            {isBot && phase !== "pick1" ? botNote : ""}
          </p>
        </section>

        {/* Actions */}
        <section>
          {phase === "pass" ? (
            <button
              onClick={handOff}
              className={`${BTN} w-full bg-fuchsia-400 py-4 text-base text-slate-950 shadow-[0_0_25px_rgba(232,121,249,0.5)] hover:scale-[1.01]`}
            >
              Player 2 — I'm ready 🎮
            </button>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {MOVE_KEYS.map((key) => (
                <button
                  key={key}
                  disabled={!canPick}
                  onClick={() => handlePick(key)}
                  style={{ "--c": MOVES[key].color }}
                  className="group flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-5 transition duration-200 hover:-translate-y-1 hover:bg-white/10 hover:shadow-[0_0_25px_var(--c)] active:scale-95 disabled:pointer-events-none disabled:opacity-40"
                >
                  <span className="text-5xl transition duration-200 group-hover:scale-110">{MOVES[key].emoji}</span>
                  <span className="text-sm font-semibold tracking-wide">{MOVES[key].label}</span>
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              onClick={newMatch}
              disabled={phase === "shake" || phase === "reveal"}
              className={`${BTN} bg-cyan-400 text-slate-950 hover:scale-105 hover:shadow-[0_0_20px_rgba(34,211,238,0.5)]`}
            >
              Play Again
            </button>
            <button
              onClick={resetAll}
              className={`${BTN} border border-rose-400/40 bg-rose-500/10 text-rose-300 hover:scale-105 hover:bg-rose-500/20`}
            >
              Reset Scores
            </button>
          </div>
        </section>

        {/* Stats */}
        <section className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl backdrop-blur-xl">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
            {statItems.map(([label, value, color]) => (
              <div
                key={label}
                className="rounded-2xl border border-white/10 bg-slate-900/60 p-3 text-center transition duration-200 hover:-translate-y-0.5"
              >
                <p className="text-[10px] uppercase tracking-[0.25em] text-slate-400">{label}</p>
                <p className={`mt-1 text-2xl font-black ${color}`}>{value}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-slate-500">
            {isBot
              ? "Round stats vs the bot. Tied rounds are replayed and counted as draws."
              : "Pass & Play does not track stats. Use Vs Smart Bot to build your record."}
          </p>
        </section>
      </div>

      {confettiKey > 0 && <Confetti burst={confettiKey} />}
    </div>
  );
}