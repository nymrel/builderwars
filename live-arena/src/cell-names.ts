import { square, type GameState } from "./games";

const chessPieceNames: Record<string, string> = {
  wk: "white king",
  wq: "white queen",
  wr: "white rook",
  wb: "white bishop",
  wn: "white knight",
  wp: "white pawn",
  bk: "black king",
  bq: "black queen",
  br: "black rook",
  bb: "black bishop",
  bn: "black knight",
  bp: "black pawn",
};
// Checkers promotes a man to a king by upper-casing its token.
const checkersPieceNames: Record<string, string> = {
  w: "white man",
  b: "black man",
  W: "white king",
  B: "black king",
};
const discNames: Record<string, string> = { w: "white disc", b: "black disc" };

/** Spoken name of one board square, never the internal piece token. */
export function cellName(index: number, state: GameState): string {
  const piece = state.cells[index];
  const names = state.rules.kind === "chess" ? chessPieceNames
    : state.rules.kind === "checkers" ? checkersPieceNames
    : discNames;
  const name = piece && Object.hasOwn(names, piece) ? names[piece] : "occupied";
  return `${square(index, state)}, ${piece ? name : "empty"}`;
}
