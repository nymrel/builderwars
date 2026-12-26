import test from "node:test";
import assert from "node:assert/strict";
import { applyMove, createGame, RULES, square, type GameState } from "../src/games";
import { cellName } from "../src/cell-names";

const names = (state: GameState) => state.cells.map((_, i) => cellName(i, state));

test("chess squares keep their existing spoken names", () => {
  const state = createGame(RULES.chess);
  assert.equal(cellName(0, state), "a8, black rook");
  assert.equal(cellName(60, state), "e1, white king");
  assert.equal(cellName(16, state), "a6, empty");
});

test("checkers distinguishes men from promoted kings", () => {
  const state = createGame(RULES.checkers);
  const black = state.cells.indexOf("b"), white = state.cells.indexOf("w");
  assert.equal(cellName(black, state), `${square(black, state)}, black man`);
  assert.equal(cellName(white, state), `${square(white, state)}, white man`);
  state.cells[black] = "B";
  state.cells[white] = "W";
  assert.equal(cellName(black, state), `${square(black, state)}, black king`);
  assert.equal(cellName(white, state), `${square(white, state)}, white king`);
});

test("disc games name both players' discs, including forged boards", () => {
  const custom = { ...RULES.tictactoe, kind: "custom" as const, name: "Forged", rows: 4, cols: 4 };
  for (const rules of [RULES.tictactoe, RULES.connect4, custom]) {
    const state = applyMove(applyMove(createGame(rules), "0"), "1");
    const spoken = names(state);
    assert.equal(spoken.filter((name) => name.endsWith(", white disc")).length, 1, rules.kind);
    assert.equal(spoken.filter((name) => name.endsWith(", black disc")).length, 1, rules.kind);
    assert.equal(spoken.filter((name) => name.endsWith(", empty")).length, state.cells.length - 2, rules.kind);
  }
});

test("an unknown token is announced as occupied, never leaked", () => {
  const state = createGame(RULES.tictactoe);
  for (const token of ["zz", "constructor"]) {
    state.cells[0] = token;
    assert.equal(cellName(0, state), `${square(0, state)}, occupied`, token);
  }
});
