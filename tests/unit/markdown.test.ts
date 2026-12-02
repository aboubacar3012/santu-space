import assert from "node:assert/strict";
import { test } from "node:test";
import { isSafeHref, parseInline, parseMarkdown } from "../../src/lib/markdown";

test("parseMarkdown reconnaît titres, listes, citations et code", () => {
  const blocks = parseMarkdown("# Titre\n\nUn paragraphe\nsur deux lignes.\n\n- a\n- b\n\n1. un\n2. deux\n\n> citation\n\n```\nlet x = 1;\n```");
  assert.deepEqual(blocks.map((block) => block.type), ["heading", "paragraph", "list", "list", "quote", "code"]);
  assert.equal(blocks[1].type === "paragraph" && blocks[1].inline[0].type === "text" && blocks[1].inline[0].value, "Un paragraphe sur deux lignes.");
  assert.deepEqual(blocks[2], { type: "list", ordered: false, items: [[{ type: "text", value: "a" }], [{ type: "text", value: "b" }]] });
  assert.equal(blocks[3].type === "list" && blocks[3].ordered, true);
  assert.deepEqual(blocks[5], { type: "code", value: "let x = 1;" });
});

test("parseMarkdown gère l'entrée vide et les blocs de code non fermés", () => {
  assert.deepEqual(parseMarkdown(""), []);
  assert.deepEqual(parseMarkdown("   \n\n"), []);
  assert.deepEqual(parseMarkdown("```\nabc"), [{ type: "code", value: "abc" }]);
});

test("parseInline gère gras, italique, code et liens", () => {
  assert.deepEqual(parseInline("a **b** *c* `d` [e](https://x.fr)"), [
    { type: "text", value: "a " }, { type: "strong", value: "b" }, { type: "text", value: " " },
    { type: "em", value: "c" }, { type: "text", value: " " }, { type: "code", value: "d" },
    { type: "text", value: " " }, { type: "link", value: "e", href: "https://x.fr" },
  ]);
});

test("les liens dangereux sont rendus comme du texte et le HTML reste du texte", () => {
  assert.equal(isSafeHref("javascript:alert(1)"), false);
  assert.equal(isSafeHref("data:text/html,x"), false);
  assert.equal(isSafeHref("/relatif"), false);
  assert.equal(isSafeHref("https://exemple.com"), true);
  assert.ok(parseInline("[clic](javascript:alert(1))").every((item) => item.type === "text"));
  assert.deepEqual(parseInline("<img src=x onerror=alert(1)>"), [{ type: "text", value: "<img src=x onerror=alert(1)>" }]);
});
