export type ShareKind = "replay" | "caption" | "setup" | "watch";
export type ShareOutcome = "copied" | "manual" | import("./file-transfer").TransferOutcome;

const prompts: Record<ShareKind, [string,string]> = {
  replay: ["Replay link", "This link includes public names, model labels and moves. Strategies, comments, keys and endpoints stay out of it."],
  caption: ["Result caption and replay link", "Review the caption and public replay before sharing. Nothing has been posted."],
  setup: ["Setup link", "This opens a preview. It excludes keys, prompts and harness addresses."],
  watch: ["Live spectator link", "Keep this tab open for viewers. The broadcast shares public moves, strategies and connection metadata."],
};

/** Accept the same prefiltered string that would have gone to the clipboard. */
export function showManualShare(text: string, kind: ShareKind) {
  const prior = document.querySelector<HTMLDialogElement>("#manual-share");
  prior?.close();
  prior?.remove();
  const dialog = document.createElement("dialog");
  dialog.id = "manual-share";
  dialog.setAttribute("aria-labelledby", "manual-share-title");
  dialog.innerHTML = `
    <form method="dialog">
      <div class="dialog-heading">
        <h2 id="manual-share-title">Copy manually</h2>
        <button type="submit" aria-label="Close manual copy">×</button>
      </div>
      <p id="manual-share-guide">Automatic copy is unavailable. Use your device’s Copy command on the selected text.</p>
      <label for="manual-share-value"></label>
      <textarea id="manual-share-value" spellcheck="false" readonly rows="4" aria-describedby="manual-share-guide manual-share-scope"></textarea>
      <p class="muted" id="manual-share-scope"></p>
      <div class="manual-share-actions">
        <button type="button" class="primary">Select all</button>
        <button type="submit">Done</button>
      </div>
    </form>`;
  const [label, note] = prompts[kind];
  dialog.querySelector("label")!.textContent = label;
  dialog.querySelector("#manual-share-scope")!.textContent = note;
  const field = dialog.querySelector("textarea")!;
  field.value = text;
  const select = () => {
    field.focus({ preventScroll: true });
    field.select();
    field.setSelectionRange(0, text.length);
    field.scrollTop = 0;
  };
  dialog.querySelector<HTMLButtonElement>("button[type=button]")!.onclick = select;
  dialog.addEventListener("close", () => {
    field.value = "";
    dialog.remove();
  }, { once: true });
  document.body.appendChild(dialog);
  dialog.showModal();
  select();
}
