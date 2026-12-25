// An app script read as code, by the parser the specs' lint brings (ESLint's
// own): what moved.mjs compares and what main.js's size is counted from
// (apps/web/tests/main-size.test.mjs), and what tells a comment from the code
// around it when the site's copy goes out without them (www/leanplay.mjs).
// apps/web and www have no packages, so the parsers are reached from here.
import { Linter } from "eslint";

/** A stylesheet's tokens in order, comments and white space among them. */
export { tokenize as cssTokens } from "@csstools/css-tokenizer";

/** A module's source as ESLint reads it: `ast`, its tokens and comments, and
 *  `scopeManager`, which says what each name in it is. Throws on source that
 *  does not parse. */
export function parse(text, file = "a script") {
  const linter = new Linter();
  const said = linter.verify(text, { linterOptions: { reportUnusedDisableDirectives: "off" }, languageOptions: { ecmaVersion: "latest", sourceType: "module" } });
  const fatal = said.find((m) => m.fatal);
  if (fatal) throw new SyntaxError(`${file}:${fatal.line}: ${fatal.message}`);
  return linter.getSourceCode();
}

/** The lines of code between two places in a parsed source, by number: those
 *  a token is on, or a string that runs over them. A comment or a blank line
 *  is none. */
export function codeLines(code, [from, to] = [0, Infinity]) {
  const on = new Set();
  for (const t of code.ast.tokens) {
    if (t.range[0] < from || t.range[1] > to) continue;
    for (let i = t.loc.start.line; i <= t.loc.end.line; i++) if (code.lines[i - 1].trim()) on.add(i);
  }
  return on;
}

/** How large a module is: its lines of code, and the variables it declares
 *  with `let` at its top level. */
export function size(text, file) {
  const code = parse(text, file);
  const lets = code.ast.body.filter((n) => n.type === "VariableDeclaration" && n.kind === "let");
  return { lines: codeLines(code).size, lets: lets.reduce((n, d) => n + d.declarations.length, 0) };
}
