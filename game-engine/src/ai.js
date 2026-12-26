const {
  PLAYERS,
  PHASES,
  GAME_STATUS,
  ACTIONS,
  MILLS,
  CONNECTIONS,
  AI_DIFFICULTIES,
} = require("./constants");

const {
  countPlayerPieces,
  getCompletedMills,
  isMill,
} = require("./board");

const {
  getOpponent,
  getLegalMoves,
  applyAction,
} = require("./engine");

const DIFFICULTY_CONFIG = Object.freeze({
  [AI_DIFFICULTIES.BEGINNER]: { depth: 1, randomness: 0.65, noise: 180, label: "Beginner", rating: 600 },
  [AI_DIFFICULTIES.EASY]: { depth: 1, randomness: 0.25, noise: 90, label: "Easy", rating: 900 },
  [AI_DIFFICULTIES.MEDIUM]: { depth: 2, randomness: 0.08, noise: 35, label: "Medium", rating: 1200 },
  [AI_DIFFICULTIES.HARD]: { depth: 3, randomness: 0.02, noise: 10, label: "Hard", rating: 1500 },
  [AI_DIFFICULTIES.EXPERT]: { depth: 4, randomness: 0, noise: 2, label: "Expert", rating: 1850 },
  [AI_DIFFICULTIES.MASTER]: { depth: 4, randomness: 0, noise: 0, label: "Master", rating: 2200, deepEndgame: true },
});

const JUNCTION_WEIGHT = Object.freeze({
  0: 3, 1: 4, 2: 3, 3: 4, 4: 3, 5: 4, 6: 3, 7: 4,
  8: 6, 9: 6, 10: 6, 11: 6, 12: 6, 13: 6, 14: 6, 15: 6,
  16: 3, 17: 4, 18: 3, 19: 4, 20: 3, 21: 4, 22: 3, 23: 4,
});

function countTwoInRow(board, player) {
  let count = 0;
  for (let i = 0; i < MILLS.length; i++) {
    const [a, b, c] = MILLS[i];
    const va = board[a];
    const vb = board[b];
    const vc = board[c];
    const pCount = (va === player ? 1 : 0) + (vb === player ? 1 : 0) + (vc === player ? 1 : 0);
    const eCount = (va === null ? 1 : 0) + (vb === null ? 1 : 0) + (vc === null ? 1 : 0);
    if (pCount === 2 && eCount === 1) {
      count += 1;
    }
  }
  return count;
}

function countOpenMills(board, player) {
  let count = 0;
  for (let i = 0; i < MILLS.length; i++) {
    const [a, b, c] = MILLS[i];
    const va = board[a];
    const vb = board[b];
    const vc = board[c];
    if (va !== player || vb !== player || vc !== player) continue;
    // Check if any piece in this mill can step out to an empty adjacent square
    for (const pos of [a, b, c]) {
      const neighbors = CONNECTIONS[pos];
      for (let j = 0; j < neighbors.length; j++) {
        if (board[neighbors[j]] === null) {
          count += 1;
          break;
        }
      }
    }
  }
  return count;
}

function countMobility(board, player) {
  let mobility = 0;
  for (let pos = 0; pos < 24; pos++) {
    if (board[pos] !== player) continue;
    const neighbors = CONNECTIONS[pos];
    for (let j = 0; j < neighbors.length; j++) {
      if (board[neighbors[j]] === null) {
        mobility += 1;
      }
    }
  }
  return mobility;
}

function evaluateBoard(state, maximizingPlayer) {
  const opponent = getOpponent(maximizingPlayer);

  if (state.status === GAME_STATUS.FINISHED) {
    if (state.winner === maximizingPlayer) return 100000 - state.moveNumber;
    if (state.winner === opponent) return -100000 + state.moveNumber;
  }
  if (state.status === GAME_STATUS.DRAW) {
    return 0;
  }

  const board = state.board;
  const myPieces = countPlayerPieces(board, maximizingPlayer);
  const oppPieces = countPlayerPieces(board, opponent);

  // Material value (pieces on board + remaining in hand)
  const myTotal = myPieces + state.piecesRemaining[maximizingPlayer];
  const oppTotal = oppPieces + state.piecesRemaining[opponent];
  let score = (myTotal - oppTotal) * 260;

  // Pending capture bonus
  if (state.pendingCapture) {
    score += state.currentPlayer === maximizingPlayer ? 220 : -220;
  }

  // Completed mills
  const myMills = getCompletedMills(board, maximizingPlayer).length;
  const oppMills = getCompletedMills(board, opponent).length;
  score += (myMills - oppMills) * 85;

  // Two-in-a-row threats (huge in Morabaraba!)
  const myTwo = countTwoInRow(board, maximizingPlayer);
  const oppTwo = countTwoInRow(board, opponent);
  score += (myTwo - oppTwo) * 58;

  // Double-mill / open mill bonus during movement
  if (state.phase === PHASES.MOVEMENT) {
    const myOpen = countOpenMills(board, maximizingPlayer);
    const oppOpen = countOpenMills(board, opponent);
    score += (myOpen - oppOpen) * 40;
  }

  // Mobility
  const myMob = countMobility(board, maximizingPlayer);
  const oppMob = countMobility(board, opponent);
  score += (myMob - oppMob) * 12;

  // Positional junction value (middle square & 4-way intersections are strongest)
  for (let pos = 0; pos < 24; pos++) {
    if (board[pos] === maximizingPlayer) {
      score += JUNCTION_WEIGHT[pos];
    } else if (board[pos] === opponent) {
      score -= JUNCTION_WEIGHT[pos];
    }
  }

  return score;
}

function quickScoreMove(state, move) {
  let priority = 0;
  const board = state.board;
  const player = move.player;
  const opponent = getOpponent(player);

  if (move.type === ACTIONS.CAPTURE) {
    // Prefer capturing opponent pieces that threaten mills
    for (let i = 0; i < MILLS.length; i++) {
      const line = MILLS[i];
      if (!line.includes(move.position)) continue;
      const oppCount = line.filter((p) => board[p] === opponent).length;
      if (oppCount === 2) priority += 120;
    }
    priority += JUNCTION_WEIGHT[move.position] * 4;
    return priority;
  }

  const target = move.type === ACTIONS.PLACE ? move.position : move.to;

  // Check if move completes a mill
  const temp = { ...board };
  if (move.type === ACTIONS.MOVE) temp[move.from] = null;
  temp[target] = player;
  if (isMill(temp, target, player)) {
    priority += 250;
  }

  // Check if move blocks an opponent two-in-a-row
  for (let i = 0; i < MILLS.length; i++) {
    const line = MILLS[i];
    if (!line.includes(target)) continue;
    const oppCount = line.filter((p) => board[p] === opponent).length;
    if (oppCount === 2) priority += 95;
  }

  priority += JUNCTION_WEIGHT[target] * 2;
  return priority;
}

function minimax(state, depth, alpha, beta, maximizingPlayer, deadline) {
  if (
    depth <= 0 ||
    state.status !== GAME_STATUS.ACTIVE ||
    (deadline && Date.now() > deadline)
  ) {
    return evaluateBoard(state, maximizingPlayer);
  }

  const legalMoves = getLegalMoves(state);
  if (legalMoves.length === 0) {
    return evaluateBoard(state, maximizingPlayer);
  }

  // Order moves to maximize alpha-beta cutoffs
  const ordered = legalMoves
    .map((move) => ({ move, p: quickScoreMove(state, move) }))
    .sort((a, b) => b.p - a.p);

  // Limit branching factor slightly at higher depths during early placement
  const maxBranch =
    state.phase === PHASES.PLACEMENT && depth >= 3 ? 16 : ordered.length;
  const slice = ordered.slice(0, maxBranch);

  const isMaximizing = state.currentPlayer === maximizingPlayer;

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (let i = 0; i < slice.length; i++) {
      const next = applyAction(state, slice[i].move);
      const nextDepth = next.pendingCapture ? depth : depth - 1;
      const val = minimax(next, nextDepth, alpha, beta, maximizingPlayer, deadline);
      if (val > maxEval) maxEval = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (let i = 0; i < slice.length; i++) {
      const next = applyAction(state, slice[i].move);
      const nextDepth = next.pendingCapture ? depth : depth - 1;
      const val = minimax(next, nextDepth, alpha, beta, maximizingPlayer, deadline);
      if (val < minEval) minEval = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

function getBestMove(state, difficulty = AI_DIFFICULTIES.MEDIUM) {
  if (state.status !== GAME_STATUS.ACTIVE) {
    return null;
  }

  const legalMoves = getLegalMoves(state);
  if (legalMoves.length === 0) {
    return null;
  }

  if (legalMoves.length === 1) {
    return legalMoves[0];
  }

  const cfg = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG[AI_DIFFICULTIES.MEDIUM];

  // Beginner / Easy occasional blunder randomness
  if (cfg.randomness > 0 && Math.random() < cfg.randomness) {
    const scored = legalMoves
      .map((move) => ({ move, p: quickScoreMove(state, move) }))
      .sort((a, b) => b.p - a.p);
    const poolSize = Math.max(2, Math.ceil(scored.length * 0.5));
    return scored[Math.floor(Math.random() * poolSize)].move;
  }

  const aiPlayer = state.currentPlayer;
  let searchDepth = cfg.depth;
  if (cfg.deepEndgame && state.phase === PHASES.MOVEMENT && legalMoves.length <= 16) {
    searchDepth = 5;
  }

  const deadline = Date.now() + (difficulty === AI_DIFFICULTIES.MASTER ? 800 : 450);

  const ordered = legalMoves
    .map((move) => ({ move, p: quickScoreMove(state, move) }))
    .sort((a, b) => b.p - a.p);

  let bestScore = -Infinity;
  let bestMoves = [ordered[0].move];

  for (let i = 0; i < ordered.length; i++) {
    const move = ordered[i].move;
    const next = applyAction(state, move);
    const nextDepth = next.pendingCapture ? searchDepth : searchDepth - 1;
    let score = minimax(next, nextDepth, -Infinity, Infinity, aiPlayer, deadline);
    if (cfg.noise > 0) {
      score += (Math.random() * 2 - 1) * cfg.noise;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (Math.abs(score - bestScore) < 1e-6) {
      bestMoves.push(move);
    }

    if (Date.now() > deadline && i >= 3) {
      break;
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

module.exports = {
  DIFFICULTY_CONFIG,
  evaluateBoard,
  getBestMove,
};
