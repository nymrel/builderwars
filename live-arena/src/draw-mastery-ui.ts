import { assess, beginAttempt, cellLabel, playMove, position, ProgressStore, stageFor, stages, type StageId } from "./draw-mastery";

export function mountMastery() {
  const root = document.querySelector<HTMLElement>("#mastery");
  if (!root) return;
  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  let store: ProgressStore;
  try { store = new ProgressStore(localStorage); } catch { store = new ProgressStore(); }
  let open = false, playing = false;
  let feedback = "";
  const select = $<HTMLSelectElement>("mastery-stage"), board = $("mastery-board");
  for (const stage of stages) {
    const option = document.createElement("option"); option.value = stage.id; option.textContent = stage.name; select.append(option);
  }
  const cells = Array.from({ length: 9 }, (_, cell) => {
    const button = document.createElement("button"); button.type = "button";
    button.dataset.masteryCell = String(cell);
    const label = document.createElement("small"); label.textContent = cellLabel(cell);
    const piece = document.createElement("span"); piece.className = "piece"; piece.setAttribute("aria-hidden", "true");
    button.append(label, piece); board.append(button);
    button.onclick = () => {
      if (!playing) return;
      const attempt = store.progress.active!;
      const result = assess(attempt.stage, attempt.moves.length, cell);
      store.save(playMove(store.progress, cell));
      feedback = `${result.reason} ${result.adjustment}`;
      // Each position needs an explicit start. A queued second tap must not
      // answer the next board after the first answer replaces the position.
      playing = false;
      render();
    };
    return button;
  });
  function render() {
    const progress = store.progress, stage = stageFor(progress.selected);
    const attempt = progress.active?.stage === stage.id ? progress.active : null;
    const complete = attempt?.status === "passed", failed = attempt?.status === "failed";
    const roundIndex = attempt ? Math.min(attempt.moves.length - (attempt.status === "active" ? 0 : 1), stage.rounds.length - 1) : 0;
    const round = stage.rounds[Math.max(0, roundIndex)], marks = position(round);
    if (attempt && (complete || failed)) marks[attempt.moves.at(-1)!] = "O";
    $("mastery-workspace").hidden = !open;
    $("mastery-launch").hidden = open;
    $("mastery-launch").textContent = progress.active || Object.keys(progress.completed).length ? "Continue practice" : "Play four stages";
    select.value = progress.selected;
    $("mastery-objective").textContent = stage.objective;
    $("mastery-round").textContent = `Position ${Math.max(0, roundIndex) + 1} of ${stage.rounds.length} · ${complete || failed ? "Move checked" : "O to play"}`;
    $<HTMLInputElement>("mastery-coaching").checked = progress.coaching;
    $("mastery-hint").textContent = stage.hint;
    $("mastery-hint").hidden = !progress.coaching;
    const completed = stages.filter(s => progress.completed[s.id]);
    $("mastery-progress").textContent = `${completed.length} of 4 stages completed${completed.length ? ": " + completed.map(s => s.name.split(" · ")[0]).join(", ") : ""}.`;
    $("mastery-attempts").textContent = progress.recent.length
      ? `Recent attempts: ${progress.recent.length} · ${progress.recent.filter(a => a.status === "passed").length} completed · ${progress.recent.filter(a => a.status === "failed").length} missed · ${progress.recent.filter(a => a.status === "abandoned").length} left early.` : "No completed attempts yet.";
    $("mastery-result").textContent = feedback || (complete ? "Stage complete. Replay it or choose another stage." : failed ? "This attempt ended with a missed move. Retry the same fixed position." : "Choose Play or Continue when you are ready. There is no timer.");
    $("mastery-result").dataset.outcome = complete ? "passed" : failed ? "failed" : "active";
    const start = $("mastery-start"); start.hidden = playing;
    start.textContent = complete || failed ? "Retry this stage" : attempt ? "Continue this stage" : "Play this stage";
    const next = $("mastery-next"); next.hidden = !complete || stage.id === "master";
    cells.forEach((button, cell) => {
      button.querySelector<HTMLElement>(".piece")!.textContent = marks[cell];
      if (marks[cell]) button.dataset.piece = marks[cell]; else delete button.dataset.piece;
      button.disabled = !playing || !!marks[cell];
      button.setAttribute("aria-label", marks[cell] ? `${cellLabel(cell)}, ${marks[cell]}` : `Play O on ${cellLabel(cell)}`);
      button.setAttribute("aria-pressed", String(!!attempt && attempt.status !== "active" && cell === attempt.moves.at(-1)));
    });
    const messages = {
      saved: "Progress stays in this browser. These are local practice completions.",
      unavailable: "Saving is unavailable or unconfirmed. You can keep practicing in this tab; earlier device data may still exist.",
      unsupported: "Saved progress belongs to a different challenge or game build. It has been left untouched. Practice here, or clear saved progress to start saving this version.",
      invalid: "Saved progress could not be verified and has been left untouched. Practice here, or clear saved progress to start again.",
      conflict: "Another tab changed saved progress. This tab stopped saving. Reload saved progress to use that version; your current tab’s unsaved attempt will be replaced.",
    };
    $("mastery-storage").textContent = messages[store.status];
    $("mastery-reload").hidden = store.status !== "conflict";
  }
  function start() {
    const p = store.progress;
    if (!p.active || p.active.stage !== p.selected || p.active.status !== "active") store.save(beginAttempt(p, p.selected, crypto.randomUUID()));
    playing = true; feedback = "Choose an empty square. Your move is checked under the same rules on every attempt."; render();
    cells.find(button => !button.disabled)?.focus();
  }
  $("mastery-launch").onclick = () => { open = true; render(); start(); };
  $("mastery-start").onclick = start;
  select.onchange = () => {
    store.save({ ...store.progress, selected: select.value as StageId });
    playing = false; feedback = ""; render();
  };
  $("mastery-next").onclick = () => {
    const index = stages.findIndex(s => s.id === store.progress.selected);
    store.save({ ...store.progress, selected: stages[index + 1].id });
    playing = false; feedback = ""; render(); start();
  };
  $<HTMLInputElement>("mastery-coaching").onchange = event => {
    store.save({ ...store.progress, coaching: (event.target as HTMLInputElement).checked }); render();
  };
  $("mastery-clear").onclick = () => {
    if (!confirm("Clear this four-stage challenge’s saved progress and recent attempts? Other matches and practice memory stay separate.")) return;
    store.clear(); playing = false; feedback = ""; render();
  };
  $("mastery-reload").onclick = () => { store.reload(); playing = false; feedback = ""; render(); };
  render();
}
