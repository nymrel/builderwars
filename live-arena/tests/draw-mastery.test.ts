import assert from "node:assert/strict";
import test from "node:test";
import { assess, beginAttempt, cellLabel, emptyProgress, MASTERY_KEY, playMove, position, ProgressStore, readProgress, stages, type Progress, type StageId } from "../src/draw-mastery";
import { perfectTicTacToeMove, qualifyTicTacToeOracle } from "../src/competition-baselines";
import { applyMove, createGame, legalMoves, RULES, type GameState } from "../src/runtime";

const source = (moves: number[]) => moves.reduce((state, move) => applyMove(state, String(move)), createGame(RULES.tictactoe));
function finish(state: GameState) {
  while (!state.over) state = applyMove(state, perfectTicTacToeMove(state));
  return state.winner;
}
function solve(stage: StageId, progress = emptyProgress(), id = `attempt-${stage}`) {
  let next = beginAttempt(progress, stage, id);
  for (const round of stages.find(s => s.id === stage)!.rounds) next = playMove(next, round.answers[0]);
  return next;
}
class Storage {
  value: string | null = null;
  deny = false;
  getItem() { return this.value; }
  setItem(_key: string, value: string) { if (this.deny) throw Error("Storage denied"); this.value = value; }
  removeItem() { if (this.deny) throw Error("Storage denied"); this.value = null; }
}

test("all fixed positions are legal and every answer matches the declared objective", () => {
  assert.equal(qualifyTicTacToeOracle().illegalOrSuboptimalMoves, 0);
  for (const stage of stages) for (const [roundIndex, round] of stage.rounds.entries()) {
    const state = source(round.setup);
    assert.equal(state.turn, 1, stage.id);
    assert.equal(state.over, false, stage.id);
    assert.deepEqual(position(round), state.cells.map(c => c === "w" ? "X" : c === "b" ? "O" : ""));
    const accepted: number[] = [];
    for (const move of legalMoves(state)) {
      const next = applyMove(state, move), result = assess(stage.id, roundIndex, Number(move));
      const expected = stage.id === "combine" ? next.over && next.winner === 1 : finish(next) === null;
      assert.equal(result.passed, expected, `${stage.id}/${roundIndex}/${move}`);
      if (result.passed) accepted.push(Number(move));
      else if (stage.id === "master") {
        const reply = round.replies![Number(move)];
        assert.ok(legalMoves(next).includes(String(reply)));
        assert.equal(finish(applyMove(next, String(reply))), 0, "coaching reply really forces X's win");
      } else if (stage.id !== "combine" || Number(move) !== 2) {
        const reply = stage.id === "practice" ? 8 : 2;
        assert.equal(applyMove(next, String(reply)).winner, 0, "claimed immediate reply wins on the actual board");
      }
    }
    assert.deepEqual(accepted, [...round.answers].sort());
    assert.ok(accepted.length, "every stage has a known solution");
    for (const occupied of round.setup) assert.throws(() => assess(stage.id, roundIndex, occupied));
  }
});

test("mastery uses the retained puzzle and its fixed rotation, with both drawing alternatives", () => {
  assert.deepEqual(stages[3].rounds[0].setup, [0, 1, 7]);
  const rotate = (cell: number) => cell % 3 * 3 + 2 - Math.floor(cell / 3);
  assert.deepEqual(stages[3].rounds[1].setup, stages[3].rounds[0].setup.map(rotate));
  assert.deepEqual(stages[3].rounds[1].answers, stages[3].rounds[0].answers.map(rotate));
  assert.equal(cellLabel(8), "c3");
});

test("a mastery miss ends the attempt; retry resets only that stage and preserves prior completions", () => {
  let progress = solve("learn");
  progress = beginAttempt(progress, "master", "master-first");
  progress = playMove(progress, 6);
  assert.equal(progress.active!.status, "active");
  assert.equal(progress.recent.length, 1);
  progress = playMove(progress, 1);
  assert.equal(progress.active!.status, "failed");
  assert.equal(progress.completed.master, undefined);
  assert.ok(progress.completed.learn);
  assert.throws(() => playMove(progress, 0), /Start or continue/);
  progress = beginAttempt(progress, "master", "master-retry");
  assert.deepEqual(progress.active!.moves, []);
  progress = playMove(playMove(progress, 8), 6);
  assert.ok(progress.completed.master);
  assert.equal(progress.recent.filter(a => a.stage === "master").length, 2);
});

test("all four stages complete without prerequisites, timers or connected contenders", () => {
  let progress = emptyProgress();
  for (const stage of [...stages].reverse()) progress = solve(stage.id, progress);
  assert.equal(Object.keys(progress.completed).length, 4);
  assert.equal(progress.recent.length, 4);
  const first = structuredClone(progress.completed.learn);
  progress = solve("learn", progress, "voluntary-retry");
  assert.deepEqual(progress.completed.learn, first, "a retry cannot overwrite prior completion");
  assert.equal(progress.recent.length, 5);
});

test("refresh preserves an unfinished stage, completed proofs, selected difficulty and coaching choice", () => {
  const storage = new Storage(), store = new ProgressStore(storage);
  let progress = solve("learn");
  progress.coaching = false;
  progress = playMove(beginAttempt(progress, "master", "paused-master"), 6);
  store.save(progress);
  const restored = new ProgressStore(storage);
  assert.deepEqual(restored.progress, progress);
  assert.equal(restored.progress.active!.status, "active");
  assert.equal(restored.progress.active!.moves.length, 1);
  assert.equal(restored.progress.coaching, false);
  assert.equal(restored.progress.selected, "master");
  assert.equal(restored.status, "saved");
});

test("leaving a partial attempt is recorded, history is bounded, and completions survive history pruning", () => {
  let p = solve("learn");
  p = playMove(beginAttempt(p, "master", "left-early"), 6);
  p = beginAttempt(p, "practice", "new-stage");
  assert.equal(p.recent.find(a => a.id === "left-early")!.status, "abandoned");
  for (let i = 0; i < 30; i++) p = solve("practice", p, `retry-${i}`);
  assert.equal(p.recent.length, 24);
  assert.ok(p.completed.learn);
  assert.equal(readProgress(JSON.stringify(p)).kind, "valid");
});

test("stored completion is recomputed from legal choices, never trusted from a supplied flag", () => {
  const complete = solve("master");
  for (const change of [
    (p: Progress) => { p.completed.master!.moves = [6, 1]; },
    (p: Progress) => { p.completed.master!.moves = [6]; },
    (p: Progress) => { p.completed.master!.moves = [0, 6]; },
    (p: Progress) => { p.completed.master!.moves = [6, 0, 6]; },
    (p: Progress) => { p.recent.push(p.recent[0]); },
    (p: Progress) => { p.completed.learn = p.completed.master; },
  ]) {
    const p = structuredClone(complete); change(p);
    assert.equal(readProgress(JSON.stringify(p)).kind, "invalid");
  }
  assert.equal(readProgress("{").kind, "invalid");
  assert.equal(readProgress("x".repeat(32001)).kind, "invalid");
});

test("older builds, changed challenge versions and malformed saves remain untouched until explicit clear", () => {
  for (const raw of [JSON.stringify({ ...solve("learn"), gameBuild: "old-build" }), JSON.stringify({ ...solve("learn"), version: "future" }), "{"]) {
    const storage = new Storage(); storage.value = raw;
    const store = new ProgressStore(storage);
    assert.notEqual(store.status, "saved");
    store.save(solve("practice", store.progress));
    assert.equal(storage.value, raw);
    assert.ok(store.progress.completed.practice, "practice still works in memory");
    store.clear(); assert.equal(storage.value, null); assert.equal(store.status, "saved");
  }
});

test("denied storage keeps the attempt usable and never reports durable saving or deletion", () => {
  const storage = new Storage(), store = new ProgressStore(storage);
  store.save(solve("learn")); const old = storage.value;
  storage.deny = true;
  store.save(solve("practice", store.progress));
  assert.equal(store.status, "unavailable"); assert.ok(store.progress.completed.practice);
  assert.equal(storage.value, old);
  store.clear(); assert.equal(store.status, "unavailable"); assert.equal(storage.value, old);
  assert.equal(new ProgressStore().status, "unavailable");
});

test("observed cross-tab changes stop writes and require explicit adoption of the saved version", () => {
  const storage = new Storage(), a = new ProgressStore(storage), b = new ProgressStore(storage);
  a.save(solve("learn")); const saved = storage.value;
  b.save(solve("practice"));
  assert.equal(b.status, "conflict"); assert.equal(storage.value, saved);
  assert.ok(b.progress.completed.practice, "unsaved tab progress remains available");
  b.reload(); assert.ok(b.progress.completed.learn); assert.equal(b.progress.completed.practice, undefined);
  b.save(solve("practice", b.progress)); assert.equal(b.status, "saved");
  a.clear(); b.save(solve("combine", b.progress));
  assert.equal(b.status, "conflict"); assert.equal(storage.value, null, "stale tab cannot resurrect a cleared save it observed");
  assert.equal(MASTERY_KEY, emptyProgress().schema);
});
