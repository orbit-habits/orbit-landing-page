import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { stepBlock, topLevelBlock } from "./lib/workflow-text.mjs";

const workflow = readFileSync(new URL("../workflows/build.yml", import.meta.url), "utf8");
const jobs = new Map(
  workflow
    .split(/^jobs:\n/m)[1]
    .split(/^(?=[^\s#])/m)[0]
    .split(/^(?= {2}\S)/m)
    .filter((text) => /^ {2}[^\s#]/.test(text))
    .map((text) => [text.match(/^ {2}["']?([\w-]+)/)[1], text]),
);

test("every step condition names an earlier step of its job", () => {
  let references = 0;
  for (const [job, text] of jobs) {
    const ids = new Set();
    for (const [, key, value] of text.matchAll(/^\s+(?:- )?(id|if):\s*(.+?)\s*$/gm)) {
      if (key === "id") ids.add(value);
      for (const [, id] of value.matchAll(/steps\.([\w-]+)\./g)) {
        references += 1;
        assert.ok(
          ids.has(id),
          `${value} in ${job} reads the step "${id}", and no step before it has that id`,
        );
      }
    }
  }
  assert.ok(references > 0);
});

test("the package scripts run each test file and name no other path", () => {
  const root = new URL("../../", import.meta.url);
  const { scripts } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
  const listed = [scripts.test, scripts.build].flatMap((script) =>
    script.split("node --test ")[1].split(" "),
  );
  const present = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "*.test.*"], {
    cwd: root,
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .filter((file) => existsSync(new URL(file, root)));
  assert.deepEqual(listed.sort(), present.sort());
});

test("the Build step runs when the install passes", () => {
  const build = workflow.match(/- name: Build\n\s+id: build\n\s+if: (.+)\n/);
  assert.ok(build, "the Build step has an id and a condition");
  assert.equal(build[1], "${{ !cancelled() && steps.install.outcome == 'success' }}");
});

test("the required check Build passes only when every other job passes", () => {
  const others = [...jobs.keys()].filter((job) => job !== "build");
  assert.ok(others.length > 0);
  const results = others.map((job) => `\${{ needs.${job}.result }}`).join(" ");
  const success = others.map(() => "success").join(" ");
  assert.equal(
    jobs.get("build").trimEnd(),
    `  build:
    name: Build
    if: always()
    needs: [${others.join(", ")}]
    runs-on: ubuntu-latest
    timeout-minutes: 2

    steps:
      - run: test "${results}" = "${success}"`,
  );
});

test("the two Lighthouse machines together measure each page one time", () => {
  const selections = [...jobs.get("site").matchAll(/^ {10}- \{ pages: (.+) \}$/gm)].map(
    (match) => match[1],
  );
  assert.deepEqual(selections, [
    `home, select: '.ci.collect.url = ["http://localhost/index.html"]'`,
    `others, select: '.ci.collect.autodiscoverUrlBlocklist += ["/index.html"]'`,
  ]);
  assert.equal(
    stepBlock(workflow, "Select the pages of this machine").trimEnd(),
    `        env:
          SELECT: \${{ matrix.select }}
        run: jq "$SELECT" lighthouserc.json > lighthouserc.machine.json`,
  );
  const lighthouse = stepBlock(workflow, "Lighthouse");
  assert.match(
    lighthouse,
    /if: \$\{\{ !cancelled\(\) && steps\.build\.outcome == 'success' \}\}\n/,
  );
  assert.match(lighthouse, /configPath: \.\/lighthouserc\.machine\.json\n/);
});

test("the workflow builds once with the App Store listing set", () => {
  const step = stepBlock(workflow, "Build with the App Store listing");
  assert.ok(step, "the App Store build step exists");
  assert.match(step, /if: \$\{\{ !cancelled\(\) && steps\.install\.outcome == 'success' \}\}/);
  assert.match(step, /run: npm run build\n/);
  assert.match(
    step,
    /PUBLIC_IOS_APP_STORE_URL: https:\/\/apps\.apple\.com\/us\/app\/orbit\/id\d+\n/,
  );
});

test("the Build workflow runs on pull requests only", () => {
  const triggers = topLevelBlock(workflow, "on");
  assert.ok(triggers, "the workflow has a trigger block");
  assert.match(triggers, /^ {2}pull_request:/m);
  assert.doesNotMatch(triggers, /^ {2}push:/m);
});

test("the Build workflow has no Audit step", () => {
  assert.doesNotMatch(workflow, /npm audit/);
  assert.doesNotMatch(workflow, /continue-on-error/);
});

test("a pull request run saves the npm cache after a cache miss", () => {
  const step = stepBlock(workflow, "Save the npm cache");
  assert.ok(step, "the cache save step exists");
  assert.match(step, /cache-hit != 'true'/);
  assert.doesNotMatch(step, /event_name/);
});

const codeql = readFileSync(new URL("../workflows/codeql.yml", import.meta.url), "utf8");

test("the CodeQL workflow runs on a weekly schedule and on dispatch only", () => {
  const triggers = topLevelBlock(codeql, "on");
  assert.ok(triggers, "the CodeQL workflow has a trigger block");
  assert.match(triggers, /^ {2}schedule:/m);
  assert.match(triggers, /^ {2}workflow_dispatch:/m);
  assert.doesNotMatch(triggers, /^ {2}(pull_request|push):/m);
  assert.match(triggers, /cron: "\d+ \d+ \* \* \d"/);
});

test("every action in the CodeQL workflow is pinned to a full commit SHA", () => {
  const uses = [...codeql.matchAll(/uses:\s*(\S+)/g)].map((match) => match[1]);
  assert.ok(uses.length > 0);
  for (const reference of uses) {
    assert.match(reference, /@[0-9a-f]{40}$/, `${reference} is not pinned`);
  }
});

test("the workflow text helpers read a block in linear time", () => {
  const padded = "on:\n" + " \n".repeat(200000) + "jobs:\n";
  const started = performance.now();
  assert.equal(topLevelBlock(padded, "on").startsWith(" \n"), true);
  assert.equal(stepBlock(padded, "Missing"), null);
  assert.ok(performance.now() - started < 1000);
  assert.equal(topLevelBlock("jobs:\n  a: b\n", "on"), null);
  assert.equal(
    stepBlock("steps:\n  - name: One\n    run: a\n  - name: Two\n    run: b\n", "One"),
    "    run: a",
  );
});
