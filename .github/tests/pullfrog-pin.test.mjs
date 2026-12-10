import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { stepBlock } from "./lib/workflow-text.mjs";

const directory = new URL("../workflows/", import.meta.url);
const pinned = /^pullfrog\/pullfrog\/pinned@[0-9a-f]{40}$/;

function pullfrogReferences(text) {
  const code = text
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#"))
    .join("\n");
  return [...code.matchAll(/\buses["']?\s*:\s*["']?(pullfrog\/pullfrog\b[^\s"',}\]]*)/gi)].map(
    (match) => match[1],
  );
}

const read = (name) => readFileSync(new URL(name, directory), "utf8");

test("every workflow runs Pullfrog through the pinned action at a full commit SHA", () => {
  for (const name of readdirSync(directory).filter((file) => /\.ya?ml$/.test(file))) {
    for (const reference of pullfrogReferences(read(name))) {
      assert.match(reference, pinned, `${name} uses ${reference}`);
    }
  }
});

test("the Run agent step uses the pinned action", () => {
  const step = stepBlock(read("pullfrog.yml"), "Run agent");
  assert.ok(step, "the Run agent step exists");
  const references = pullfrogReferences(step);
  assert.equal(references.length, 1);
  assert.match(references[0], pinned);
});

test("the pin rule rejects each form that lets the release move", () => {
  const sha = "a".repeat(40);
  const rejected = [
    `pullfrog/pullfrog@${sha}`,
    "pullfrog/pullfrog/pinned@v0",
    `pullfrog/pullfrog/pinned@${sha.slice(1)}`,
  ];
  for (const reference of rejected) {
    for (const line of [
      `      - uses: ${reference} # note`,
      `        uses: "${reference}"`,
      `      - { uses: ${reference} }`,
    ]) {
      assert.deepEqual(pullfrogReferences(line), [reference]);
    }
    assert.doesNotMatch(reference, pinned);
  }
  assert.match(`pullfrog/pullfrog/pinned@${sha}`, pinned);
  assert.deepEqual(pullfrogReferences(`  # uses: pullfrog/pullfrog@${sha}`), []);
});
