const test = require("node:test");
const assert = require("node:assert/strict");

const {
  PLAYERS,
  PHASES,
  GAME_STATUS,
  ACTIONS,
  AI_DIFFICULTIES,
  MILLS,
  isMill,
  createInitialState,
  applyAction,
  getBestMove,
  replayMoves,
} = require("./index");

test("Morabaraba board has 20 mills including 4 diagonal corner lines", () => {
  assert.equal(MILLS.length, 20);
  const state = createInitialState();
  state.board[0] = PLAYERS.WHITE;
  state.board[8] = PLAYERS.WHITE;
  state.board[16] = PLAYERS.WHITE;
  assert.equal(isMill(state.board, 8, PLAYERS.WHITE), true);
  assert.equal(isMill(state.board, 16, PLAYERS.WHITE), true);
});

test("AI selects a legal move at every difficulty level", () => {
  const state = createInitialState();
  for (const level of Object.values(AI_DIFFICULTIES)) {
    const move = getBestMove(state, level);
    assert.ok(move, `Expected a move for ${level}`);
    assert.equal(move.type, ACTIONS.PLACE);
    assert.equal(move.player, PLAYERS.WHITE);
    const next = applyAction(state, move);
    assert.equal(next.board[move.position], PLAYERS.WHITE);
  }
});

test("Hard/Expert/Master AI completes an obvious mill when available", () => {
  const state = createInitialState();
  state.board[0] = PLAYERS.WHITE;
  state.board[1] = PLAYERS.WHITE;
  state.piecesOnBoard.white = 2;
  state.piecesRemaining.white = 10;
  state.board[8] = PLAYERS.BLACK;
  state.piecesOnBoard.black = 1;
  state.piecesRemaining.black = 11;
  state.currentPlayer = PLAYERS.WHITE;

  const move = getBestMove(state, AI_DIFFICULTIES.HARD);
  assert.equal(move.type, ACTIONS.PLACE);
  assert.equal(move.position, 2);
});

test("replayMoves reconstructs game snapshots deterministically", () => {
  let state = createInitialState();
  state = applyAction(state, { type: ACTIONS.PLACE, player: PLAYERS.WHITE, position: 0 });
  state = applyAction(state, { type: ACTIONS.PLACE, player: PLAYERS.BLACK, position: 8 });
  state = applyAction(state, { type: ACTIONS.PLACE, player: PLAYERS.WHITE, position: 1 });

  const snapshots = replayMoves(state.moveHistory);
  assert.equal(snapshots.length, 4);
  assert.equal(snapshots[0].moveNumber, 0);
  assert.equal(snapshots[1].board[0], PLAYERS.WHITE);
  assert.equal(snapshots[2].board[8], PLAYERS.BLACK);
  assert.equal(snapshots[3].board[1], PLAYERS.WHITE);
});

test("capture winning move transitions to finished phase cleanly", () => {
  const state = createInitialState();
  state.phase = PHASES.MOVEMENT;
  state.piecesRemaining = { white: 0, black: 0 };
  state.board[0] = PLAYERS.WHITE;
  state.board[1] = PLAYERS.WHITE;
  state.board[2] = PLAYERS.WHITE;
  state.board[8] = PLAYERS.BLACK;
  state.board[9] = PLAYERS.BLACK;
  state.board[10] = PLAYERS.BLACK;
  state.piecesOnBoard = { white: 3, black: 3 };
  state.currentPlayer = PLAYERS.WHITE;
  state.pendingCapture = true;

  const next = applyAction(state, { type: ACTIONS.CAPTURE, player: PLAYERS.WHITE, position: 8 });
  assert.equal(next.status, GAME_STATUS.FINISHED);
  assert.equal(next.phase, PHASES.FINISHED);
  assert.equal(next.winner, PLAYERS.WHITE);
  assert.equal(next.loser, PLAYERS.BLACK);
});
