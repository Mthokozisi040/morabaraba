const PLAYERS = Object.freeze({
  WHITE: "white",
  BLACK: "black",
});

const PHASES = Object.freeze({
  PLACEMENT: "placement",
  MOVEMENT: "movement",
  FINISHED: "finished",
});

const GAME_STATUS = Object.freeze({
  ACTIVE: "active",
  FINISHED: "finished",
  DRAW: "draw",
});

const ACTIONS = Object.freeze({
  PLACE: "PLACE",
  MOVE: "MOVE",
  CAPTURE: "CAPTURE",
  RESIGN: "RESIGN",
});

/*
 * 24-position Morabaraba board indices:
 *
 * Outer square:   0(tl) - 1(tc) - 2(tr) - 3(rc) - 4(br) - 5(bc) - 6(bl) - 7(lc)
 * Middle square:  8(tl) - 9(tc) -10(tr) -11(rc) -12(br) -13(bc) -14(bl) -15(lc)
 * Inner square:  16(tl) -17(tc) -18(tr) -19(rc) -20(br) -21(bc) -22(bl) -23(lc)
 *
 * Traditional Morabaraba includes all four diagonal corner rays connecting
 * outer, middle, and inner squares (0-8-16, 2-10-18, 4-12-20, 6-14-22).
 */
const POSITIONS = Object.freeze(
  Array.from({ length: 24 }, (_, id) => id)
);

const POSITION_COORDS = Object.freeze({
  // Outer square
  0: { row: 0, col: 0, label: "a7" },
  1: { row: 0, col: 3, label: "d7" },
  2: { row: 0, col: 6, label: "g7" },
  3: { row: 3, col: 6, label: "g4" },
  4: { row: 6, col: 6, label: "g1" },
  5: { row: 6, col: 3, label: "d1" },
  6: { row: 6, col: 0, label: "a1" },
  7: { row: 3, col: 0, label: "a4" },

  // Middle square
  8: { row: 1, col: 1, label: "b6" },
  9: { row: 1, col: 3, label: "d6" },
  10: { row: 1, col: 5, label: "f6" },
  11: { row: 3, col: 5, label: "f4" },
  12: { row: 5, col: 5, label: "f2" },
  13: { row: 5, col: 3, label: "d2" },
  14: { row: 5, col: 1, label: "b2" },
  15: { row: 3, col: 1, label: "b4" },

  // Inner square
  16: { row: 2, col: 2, label: "c5" },
  17: { row: 2, col: 3, label: "d5" },
  18: { row: 2, col: 4, label: "e5" },
  19: { row: 3, col: 4, label: "e4" },
  20: { row: 4, col: 4, label: "e3" },
  21: { row: 4, col: 3, label: "d3" },
  22: { row: 4, col: 2, label: "c3" },
  23: { row: 3, col: 2, label: "c4" },
});

const CONNECTIONS = Object.freeze({
  // Outer square
  0: [1, 7, 8],
  1: [0, 2, 9],
  2: [1, 3, 10],
  3: [2, 4, 11],
  4: [3, 5, 12],
  5: [4, 6, 13],
  6: [5, 7, 14],
  7: [6, 0, 15],

  // Middle square
  8: [9, 15, 0, 16],
  9: [8, 10, 1, 17],
  10: [9, 11, 2, 18],
  11: [10, 12, 3, 19],
  12: [11, 13, 4, 20],
  13: [12, 14, 5, 21],
  14: [13, 15, 6, 22],
  15: [14, 8, 7, 23],

  // Inner square
  16: [17, 23, 8],
  17: [16, 18, 9],
  18: [17, 19, 10],
  19: [18, 20, 11],
  20: [19, 21, 12],
  21: [20, 22, 13],
  22: [21, 23, 14],
  23: [22, 16, 15],
});

/*
 * Every possible mill (three-in-a-row alignment) in Morabaraba.
 * 20 total lines: 12 square sides + 4 cardinal spokes + 4 corner diagonals.
 */
const MILLS = Object.freeze([
  // Outer square
  [0, 1, 2],
  [2, 3, 4],
  [4, 5, 6],
  [6, 7, 0],

  // Middle square
  [8, 9, 10],
  [10, 11, 12],
  [12, 13, 14],
  [14, 15, 8],

  // Inner square
  [16, 17, 18],
  [18, 19, 20],
  [20, 21, 22],
  [22, 23, 16],

  // Cardinal midpoints
  [1, 9, 17],
  [3, 11, 19],
  [5, 13, 21],
  [7, 15, 23],

  // Diagonal corner rays (authentic Morabaraba)
  [0, 8, 16],
  [2, 10, 18],
  [4, 12, 20],
  [6, 14, 22],
]);

const DEFAULT_RULES = Object.freeze({
  piecesPerPlayer: 12,

  /*
   * When a player has exactly three pieces on the board in movement phase,
   * they may fly to any empty position.
   */
  allowFlyingAtThree: true,

  /*
   * A player cannot capture an opponent's piece inside a mill if the
   * opponent has any pieces outside mills.
   */
  protectMillsWhenPossible: true,

  /*
   * Threefold repetition draw & stalemate-free non-capture move limit.
   */
  repetitionLimit: 3,
  nonCaptureMoveLimit: 40,
});

const AI_DIFFICULTIES = Object.freeze({
  BEGINNER: "beginner",
  EASY: "easy",
  MEDIUM: "medium",
  HARD: "hard",
  EXPERT: "expert",
  MASTER: "master",
});

module.exports = {
  PLAYERS,
  PHASES,
  GAME_STATUS,
  ACTIONS,
  POSITIONS,
  POSITION_COORDS,
  CONNECTIONS,
  MILLS,
  DEFAULT_RULES,
  AI_DIFFICULTIES,
};