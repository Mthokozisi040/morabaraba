const constants = require("./constants");
const board = require("./board");
const engine = require("./engine");
const ai = require("./ai");

module.exports = {
  ...constants,
  ...board,
  ...engine,
  ...ai,
};