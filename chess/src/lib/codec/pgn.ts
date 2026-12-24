/** Writes one game. Headers are for people only; the decoder ignores them. */
export function writeGame(moves: string[], name: string, index: number, total: number): string {
  const label = name.replace(/[^\x20-\x7e]|["\\]/g, "_").slice(0, 80);
  const headers = [
    `[Event "${label} (${index + 1}/${total})"]`,
    `[Site "?"]`,
    `[Date "????.??.??"]`,
    `[Round "${index + 1}"]`,
    `[White "?"]`,
    `[Black "?"]`,
    `[Result "*"]`,
  ];
  const tokens = moves.flatMap((san, ply) => (ply % 2 ? [san] : [`${ply / 2 + 1}.`, san]));
  const lines: string[] = [];
  let line = "";
  for (const token of [...tokens, "*"]) {
    if (line && line.length + 1 + token.length > 80) {
      lines.push(line);
      line = "";
    }
    line += (line ? " " : "") + token;
  }
  lines.push(line);
  return `${headers.join("\n")}\n\n${lines.join("\n")}\n`;
}

// Alternatives: tag pair, {comment}, ;comment, variation bracket, NAG, other word.
const TOKEN =
  /\[\s*\w+\s+"(?:\\.|[^"\\])*"\s*\]|\{[^}]*\}|;[^\n]*|[()]|\$\d+|[^\s[\]{}();$]+/g;
const RESULT = /^(?:1-0|0-1|1\/2-1\/2|\*)$/;
const SAN = /^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBN])?)$/;

/** Extracts the main-line moves of every game, ignoring everything else. */
export function readGames(text: string): string[][] {
  const games: string[][] = [];
  let moves: string[] = [];
  let depth = 0;
  const finish = () => {
    if (moves.some((move) => SAN.test(move))) games.push(moves);
    moves = [];
    depth = 0;
  };
  for (const [token] of text.matchAll(TOKEN)) {
    if (token[0] === "[") finish();
    else if (token === "(") depth++;
    else if (token === ")") depth = Math.max(0, depth - 1);
    else if (depth > 0 || /^[{;$]/.test(token)) continue;
    else if (RESULT.test(token)) finish();
    else {
      // "1." starts a new game, but "1..." only continues one after a comment.
      const number = /^(\d+)(\.*)(?!-)/.exec(token);
      if (number?.[1] === "1" && number[2].length < 2) finish();
      const move = token
        .slice(number?.[0].length ?? 0)
        .replace(/^\.+|[!?+#]+$/g, "")
        .replace(/^0-0-0$/, "O-O-O")
        .replace(/^0-0$/, "O-O");
      if (move) moves.push(move);
    }
  }
  finish();
  return games;
}
