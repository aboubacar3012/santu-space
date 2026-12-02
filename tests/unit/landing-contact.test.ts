import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLandingContactEmail } from "../../src/lib/landing-contact";
import { fr } from "../../src/i18n/fr";

test("prépare un e-mail de contact avec les coordonnées et le projet", () => {
  const result = buildLandingContactEmail({
    name: "  Nom Exemple  ",
    email: "exemple@example.invalid",
    phone: "+224 600 000 000",
    project: "Former & réunir\nune communauté",
  });
  const url = new URL(result.href);
  assert.equal(url.protocol, "mailto:");
  assert.equal(url.pathname, fr.landing.mailRecipient);
  assert.equal(url.searchParams.get("subject"), fr.landing.mailSubject);
  assert.equal(url.searchParams.get("body"), result.body);
  assert.ok(result.body.includes("Nom Exemple"));
  assert.ok(result.body.includes("exemple@example.invalid"));
  assert.ok(result.body.includes("+224 600 000 000"));
  assert.ok(result.body.includes("Former & réunir\nune communauté"));
});

test("les caractères du projet ne peuvent pas ajouter de paramètres au mail", () => {
  const result = buildLandingContactEmail({
    name: "Exemple",
    email: "exemple@example.invalid",
    phone: "123456",
    project: "Projet ?cc=autre@example.invalid&subject=autre",
  });
  const url = new URL(result.href);
  assert.deepEqual([...url.searchParams.keys()], ["subject", "body"]);
  assert.equal(url.searchParams.get("subject"), fr.landing.mailSubject);
  assert.ok(url.searchParams.get("body")?.includes("Projet ?cc=autre@example.invalid&subject=autre"));
});
