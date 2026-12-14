import { mountMastery } from "./draw-mastery-ui";

// The focused test replays the source game and checks every answer with the circuit Oracle.
// Keep the six verified continuations here so the shared puzzle can open without the arena engine.
export const answers: Record<string, { draw: true; recorded: boolean } | { draw: false; reply: string }> = {
  c1: { draw: false, reply: "a2" },
  a2: { draw: false, reply: "c3" },
  b2: { draw: false, reply: "a3" },
  c2: { draw: false, reply: "a3" },
  a3: { draw: true, recorded: true },
  c3: { draw: true, recorded: false },
};

function mountPuzzle() {
  const answer = document.querySelector<HTMLParagraphElement>("#answer")!;
  const choices = document.querySelectorAll<HTMLButtonElement>("[data-cell]:not([data-piece])");

  for (const button of choices) {
    button.disabled = false;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      const cell = button.dataset.cell!;
      for (const choice of choices) {
        const selected = choice === button;
        choice.querySelector<HTMLElement>(".piece")!.textContent = selected ? "O" : "";
        choice.setAttribute("aria-pressed", String(selected));
      }
      const result = answers[cell];
      answer.dataset.solved = String(result.draw);
      if (result.draw) {
        answer.textContent = result.recorded
          ? cell + " holds the draw. The Oracle played this corner in the original match."
          : cell + " holds the draw. You found a different move from the Oracle, which played a3.";
      } else {
        answer.textContent = "After " + cell + ", X can play " + result.reply + " and force a win. Try another square.";
      }
    });
  }

  const share = document.querySelector<HTMLButtonElement>("#share")!;
  const status = document.querySelector<HTMLParagraphElement>("#share-status")!;
  const field = document.querySelector<HTMLInputElement>("#share-url")!;
  const url = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href;
  share.hidden = false;
  share.addEventListener("click", async () => {
    status.textContent = "";
    field.hidden = true;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Hold the draw · BuilderWars", url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = "Puzzle link copied.";
    } catch {
      field.value = url;
      field.hidden = false;
      field.focus();
      field.select();
      status.textContent = "Copy the selected puzzle link.";
    }
  });
}

if (typeof document !== "undefined") { mountPuzzle(); mountMastery(); }
