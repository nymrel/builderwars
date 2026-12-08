import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { answers } from "../src/hold-the-draw";
import { perfectTicTacToeMove } from "../src/competition-baselines";
import { applyMove, createGame, legalMoves, moveLabel, RULES, type GameState } from "../src/runtime";

const matchId = "launch-ttt-v1-02-0-0";
const matchPath = "../public/competition/launch-ttt-v1/matches/" + matchId + ".json";
const { record } = JSON.parse(readFileSync(new URL(matchPath, import.meta.url), "utf8"));
const html = readFileSync(new URL("../hold-the-draw.html", import.meta.url), "utf8");
const start = createGame(RULES.tictactoe);
const puzzle: GameState = record.events.slice(0, 3).reduce(
  (state: GameState, event: { move: string }) => applyMove(state, event.move), start,
);

function finishPerfectly(state: GameState) {
  while (!state.over) state = applyMove(state, perfectTicTacToeMove(state));
  return state.winner;
}

test("the public puzzle sets up the fourth move of the retained nine-move draw", () => {
  assert.equal(record.id, matchId);
  assert.equal(record.events.length, 9);
  assert.equal(record.agents[puzzle.turn].model, "perfect-ttt-v1");
  assert.equal(record.events.reduce(
    (state: GameState, event: { move: string }) => applyMove(state, event.move), start,
  ).reason, "Board full");
  const cellMarkup = [...html.matchAll(/<button[^>]+data-cell="([abc][123])"([^>]*)>/g)];
  assert.equal(cellMarkup.length, puzzle.cells.length);
  cellMarkup.forEach(([_, coordinate, attributes], i) => {
    assert.equal(coordinate, moveLabel(String(i), puzzle));
    const piece = /data-piece="([XO])"/.exec(attributes)?.[1];
    assert.equal(piece, puzzle.cells[i] ? (puzzle.cells[i] === "w" ? "X" : "O") : undefined);
  });
  assert.ok(html.includes('href="/matches/' + matchId + '"'));
  assert.ok(html.includes('href="/#challenge=oracle-duel"'));
});

test("every legal move is graded by its perfect-play outcome, including both drawing alternatives", () => {
  const legal = legalMoves(puzzle);
  const labels = legal.map(move => moveLabel(move, puzzle));
  assert.deepEqual(Object.keys(answers).sort(), labels.sort());
  const drawingMoves = [];
  for (const move of legal) {
    const label = moveLabel(move, puzzle);
    const outcome = answers[label];
    const after = applyMove(puzzle, move);
    if (outcome.draw) {
      assert.equal(finishPerfectly(after), null, label);
      assert.equal(outcome.recorded, move === record.events[3].move, label);
      drawingMoves.push(label);
    } else {
      assert.equal(finishPerfectly(after), 0, label);
      const reply = legalMoves(after).find(next => moveLabel(next, after) === outcome.reply);
      assert.ok(reply, outcome.reply);
      assert.equal(finishPerfectly(applyMove(after, reply)), 0, label + " → " + outcome.reply);
    }
  }
  assert.deepEqual(drawingMoves.sort(), ["a3", "c3"]);
});
