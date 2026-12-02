import assert from "node:assert/strict";
import { test } from "node:test";
import { relativeTime } from "../../src/lib/utils";
import { fr } from "../../src/i18n/fr";

test("les dates relatives basculent correctement entre minutes, heures et jours", (t) => {
  const now = Date.parse("2026-01-02T12:00:00Z");
  t.mock.method(Date, "now", () => now);
  const before = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  assert.equal(relativeTime(before(-1)), fr.time.now);
  assert.equal(relativeTime(before(0)), fr.time.now);
  assert.equal(relativeTime(before(1)), `${fr.time.ago} 1 min`);
  assert.equal(relativeTime(before(59)), `${fr.time.ago} 59 min`);
  assert.equal(relativeTime(before(60)), `${fr.time.ago} 1 h`);
  assert.equal(relativeTime(before(1439)), `${fr.time.ago} 23 h`);
  assert.equal(relativeTime(before(1440)), `${fr.time.ago} 1 j`);
});
