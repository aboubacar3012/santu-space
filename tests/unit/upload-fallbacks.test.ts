import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveFileType } from "../../src/lib/upload-rules";
import { isOverQuota } from "../../src/lib/server/upload-quota";

const docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

test("resolveFileType garde le type déclaré", () => {
  assert.equal(resolveFileType("a.docx", "application/pdf"), "application/pdf");
});

test("resolveFileType se rabat sur l'extension quand le type est vide", () => {
  assert.equal(resolveFileType("Cours.DOCX", ""), docx);
  assert.equal(resolveFileType("photo.jpeg", ""), "image/jpeg");
  assert.equal(resolveFileType("x.docx", "application/octet-stream"), docx);
});

test("resolveFileType renvoie le type déclaré si l'extension est inconnue", () => {
  assert.equal(resolveFileType("noext", ""), "");
  assert.equal(resolveFileType("a.exe", ""), "");
});

test("isOverQuota détecte le dépassement de chaque fenêtre", () => {
  assert.equal(isOverQuota([0, 0]), false);
  assert.equal(isOverQuota([9, 99]), false);
  assert.equal(isOverQuota([10, 10]), true);
  assert.equal(isOverQuota([1, 100]), true);
});
