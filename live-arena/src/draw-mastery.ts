import referee from "./referee-manifest";

export const MASTERY_VERSION = "hold-the-draw.v1";
export const MASTERY_KEY = "builderwars.draw-mastery.v1";
export type StageId = "learn" | "practice" | "combine" | "master";
type Round = { setup: number[]; answers: number[]; replies?: Record<number, number> };
export type Stage = { id: StageId; name: string; objective: string; hint: string; skill: string; rounds: Round[] };

// Authored, fixed positions. Tests replay every setup and grade every legal move
// against the retained referee and its independently qualified perfect-play Oracle.
export const stages: Stage[] = [
  { id: "learn", name: "Learn · block a row", skill: "immediate-threat",
    objective: "Play one move as O that prevents a forced loss.",
    hint: "X occupies a1 and b1. Close that row at c1 before looking elsewhere.",
    rounds: [{ setup: [0, 4, 1], answers: [2] }] },
  { id: "practice", name: "Practice · find the diagonal", skill: "immediate-threat",
    objective: "Use the same rule on a diagonal. Find O’s only drawing move.",
    hint: "Follow the diagonal from a1 through b2. Which empty square completes it?",
    rounds: [{ setup: [0, 2, 4], answers: [8] }] },
  { id: "combine", name: "Combine · win or defend", skill: "winning-priority",
    objective: "Both sides threaten a line. Win this turn as O.",
    hint: "Check whether O can finish a line before blocking X. Look up the b-file.",
    rounds: [{ setup: [8, 7, 6, 4, 5], answers: [1] }] },
  { id: "master", name: "Master · hold both positions", skill: "fork-prevention",
    objective: "Hold a draw in two fixed positions in one attempt. A miss restarts this stage.",
    hint: "X has no immediate win. Choose a corner that prevents a future fork: two threats you cannot block together.",
    rounds: [
      { setup: [0, 1, 7], answers: [6, 8], replies: { 2: 3, 3: 8, 4: 6, 5: 6 } },
      { setup: [2, 5, 3], answers: [0, 6], replies: { 1: 6, 4: 0, 7: 0, 8: 0 } },
    ] },
];
export const stageFor = (id: StageId) => stages.find(s => s.id === id)!;
export const cellLabel = (cell: number) => "abc"[cell % 3] + (Math.floor(cell / 3) + 1);
export function position(round: Round): string[] {
  const cells = Array<string>(9).fill("");
  round.setup.forEach((cell, index) => { cells[cell] = index % 2 ? "O" : "X"; });
  return cells;
}

export function assess(stageId: StageId, roundIndex: number, move: number) {
  const stage = stageFor(stageId), round = stage?.rounds[roundIndex];
  if (!round || !Number.isInteger(move) || move < 0 || move > 8 || position(round)[move]) throw Error("Choose an empty square in this position.");
  const passed = round.answers.includes(move), label = cellLabel(move);
  if (passed) return { passed, category: "success", reason: stageId === "combine"
    ? `${label} completes O’s column. The game ends before X can win.`
    : stageId === "master" ? `${label} holds a draw against perfect play.`
      : `${label} blocks X’s ${stageId === "learn" ? "top row" : "diagonal"} and preserves a draw.`,
    adjustment: stageId === "master" ? roundIndex === 0 ? "Choose Continue and apply the same idea to the second position." : "Replay this stage or revisit an earlier one." : "Try the next stage or replay this one." };
  if (stageId === "master") return { passed, category: "allowed-forced-loss", reason: `After ${label}, X can play ${cellLabel(round.replies![move])} and force a win.`, adjustment: "Look for a corner that prevents a fork, then retry both positions." };
  if (stageId === "combine") return { passed, category: "missed-immediate-win", reason: move === 2
    ? "c1 blocks X, but O could end the game immediately on b1."
    : `After ${label}, X can win on c1. O had an immediate win on b1.`, adjustment: "Check your own winning line before defending." };
  return { passed, category: "missed-block", reason: `After ${label}, X can win immediately on ${stageId === "learn" ? "c1" : "c3"}.`, adjustment: "Scan rows, columns and diagonals for two X marks before choosing." };
}

export type Attempt = { id: string; stage: StageId; moves: number[]; status: "active" | "passed" | "failed" | "abandoned" };
export type Progress = { schema: typeof MASTERY_KEY; version: typeof MASTERY_VERSION; gameBuild: string;
  selected: StageId; coaching: boolean; active: Attempt | null; completed: Partial<Record<StageId, Attempt>>; recent: Attempt[] };
export function emptyProgress(): Progress {
  return { schema: MASTERY_KEY, version: MASTERY_VERSION, gameBuild: referee.digest, selected: "learn", coaching: true, active: null, completed: {}, recent: [] };
}
function retain(progress: Progress, attempt: Attempt) {
  progress.recent = [...progress.recent.filter(a => a.id !== attempt.id), structuredClone(attempt)].slice(-24);
  if (attempt.status === "passed" && !progress.completed[attempt.stage]) progress.completed[attempt.stage] = structuredClone(attempt);
}
export function beginAttempt(raw: Progress, stage: StageId, id: string): Progress {
  if (!stageFor(stage) || !/^[a-zA-Z0-9-]{1,80}$/.test(id)) throw Error("Invalid challenge attempt.");
  const progress = structuredClone(raw);
  if (progress.active?.status === "active") retain(progress, { ...progress.active, status: "abandoned" });
  progress.selected = stage;
  progress.active = { id, stage, moves: [], status: "active" };
  return progress;
}
export function playMove(raw: Progress, move: number): Progress {
  const progress = structuredClone(raw), attempt = progress.active;
  if (!attempt || attempt.status !== "active" || attempt.stage !== progress.selected) throw Error("Start or continue this stage first.");
  const result = assess(attempt.stage, attempt.moves.length, move);
  attempt.moves.push(move);
  attempt.status = result.passed ? attempt.moves.length === stageFor(attempt.stage).rounds.length ? "passed" : "active" : "failed";
  if (attempt.status !== "active") retain(progress, attempt);
  return progress;
}
function readAttempt(raw: unknown): Attempt {
  if (!raw || typeof raw !== "object") throw Error("Missing attempt.");
  const a = raw as Attempt, stage = stageFor(a.stage);
  if (!stage || typeof a.id !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(a.id) || !Array.isArray(a.moves) || a.moves.length > stage.rounds.length) throw Error("Invalid attempt.");
  let outcome: Attempt["status"] = "active";
  a.moves.forEach((move, index) => {
    if (outcome !== "active") throw Error("Moves after the attempt ended.");
    outcome = assess(a.stage, index, move).passed ? index + 1 === stage.rounds.length ? "passed" : "active" : "failed";
  });
  if (a.status !== outcome && !(a.status === "abandoned" && outcome === "active")) throw Error("Attempt result does not match its moves.");
  return { id: a.id, stage: a.stage, moves: [...a.moves], status: a.status };
}
export function readProgress(raw: string | null): { kind: "empty" | "valid" | "invalid" | "unsupported"; progress: Progress } {
  const progress = emptyProgress();
  if (raw === null) return { kind: "empty", progress };
  try {
    if (raw.length > 32000) throw Error("Oversized progress.");
    const p = JSON.parse(raw);
    if (!p || p.schema !== MASTERY_KEY || p.version !== MASTERY_VERSION || p.gameBuild !== referee.digest) return { kind: "unsupported", progress };
    if (!stageFor(p.selected) || typeof p.coaching !== "boolean" || !Array.isArray(p.recent) || p.recent.length > 24 || !p.completed || typeof p.completed !== "object" || Array.isArray(p.completed)) throw Error("Invalid progress.");
    progress.selected = p.selected; progress.coaching = p.coaching;
    progress.active = p.active === null ? null : readAttempt(p.active);
    progress.recent = p.recent.map(readAttempt);
    if (progress.recent.some(a => a.status === "active") || new Set(progress.recent.map(a => a.id)).size !== progress.recent.length) throw Error("Invalid recent attempts.");
    for (const [id, rawAttempt] of Object.entries(p.completed)) {
      const a = readAttempt(rawAttempt);
      if (id !== a.stage || a.status !== "passed") throw Error("Invalid completion.");
      progress.completed[a.stage] = a;
    }
    return { kind: "valid", progress };
  } catch { return { kind: "invalid", progress }; }
}

type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type SaveStatus = "saved" | "unavailable" | "unsupported" | "invalid" | "conflict";
/** Browser-local practice only. Preserve unfamiliar data and stop writing when
 * another tab has changed the value we read; no atomic multi-tab/cloud claim. */
export class ProgressStore {
  progress = emptyProgress();
  status: SaveStatus = "unavailable";
  private expected: string | null = null;
  constructor(private storage?: StoragePort) { this.reload(); }
  reload() {
    try {
      if (!this.storage) throw Error("No device storage.");
      this.expected = this.storage.getItem(MASTERY_KEY);
      const loaded = readProgress(this.expected);
      this.progress = loaded.progress;
      this.status = loaded.kind === "empty" || loaded.kind === "valid" ? "saved" : loaded.kind;
    } catch { this.status = "unavailable"; }
  }
  save(progress: Progress) {
    this.progress = structuredClone(progress);
    if (this.status !== "saved") return;
    try {
      if (this.storage!.getItem(MASTERY_KEY) !== this.expected) { this.status = "conflict"; return; }
      const next = JSON.stringify(progress);
      this.storage!.setItem(MASTERY_KEY, next);
      if (this.storage!.getItem(MASTERY_KEY) !== next) { this.status = "conflict"; return; }
      this.expected = next;
    } catch { this.status = "unavailable"; }
  }
  clear() {
    this.progress = emptyProgress();
    try {
      if (!this.storage) throw Error("No device storage.");
      this.storage.removeItem(MASTERY_KEY);
      if (this.storage.getItem(MASTERY_KEY) !== null) throw Error("Removal unconfirmed.");
      this.expected = null; this.status = "saved";
    } catch { this.status = "unavailable"; }
  }
}
