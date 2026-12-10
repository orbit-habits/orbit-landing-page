import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

const workflows = new URL("../workflows/", import.meta.url);
const pinned = /^pullfrog\/pullfrog\/pinned@[0-9a-f]{40}$/;

function pullfrogRefs(text) {
  return text
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#"))
    .flatMap((line) => [...line.matchAll(/\buses["']?:\s*["']?(pullfrog\/pullfrog[^\s"',}]*)/gi)])
    .map((match) => match[1]);
}

test("every Pullfrog action in a workflow is the pinned form at a full commit SHA", () => {
  const refs = readdirSync(workflows)
    .filter((file) => /\.ya?ml$/.test(file))
    .flatMap((file) =>
      pullfrogRefs(readFileSync(new URL(file, workflows), "utf8")).map((ref) => ({ file, ref })),
    );
  assert.ok(refs.length > 0, "a workflow uses Pullfrog");
  for (const { file, ref } of refs) {
    assert.match(ref, pinned, `${file} runs an npm release that is not frozen`);
  }
});

test("the guard rejects each form that does not freeze the release", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";
  const rejected = [
    `pullfrog/pullfrog@${sha}`,
    "pullfrog/pullfrog/pinned@v0",
    `pullfrog/pullfrog/pinned@${sha.slice(1)}`,
  ];
  for (const ref of rejected) {
    for (const line of [`        uses: ${ref} # v0`, `      - uses: "${ref}"`]) {
      assert.deepEqual(pullfrogRefs(line), [ref]);
      assert.doesNotMatch(ref, pinned);
    }
  }
});
