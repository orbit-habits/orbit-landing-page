import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { parse } from "parse5";
import sharp from "sharp";

function metaTagsFrom(html) {
  const metas = [];
  function visit(node) {
    if (node.tagName === "meta") {
      metas.push(Object.fromEntries(node.attrs.map(({ name, value }) => [name, value])));
    }
    for (const child of node.childNodes ?? []) visit(child);
  }
  visit(parse(html));
  return metas;
}

test("every built HTML page points og:image and twitter:image at the 2400x1260 image with the version of its content", async () => {
  const htmlFiles = readdirSync("dist", { recursive: true })
    .filter((path) => path.endsWith(".html"))
    .map((path) => path.replaceAll("\\", "/"))
    .sort();
  assert.ok(htmlFiles.includes("index.html"));

  const builtBytes = readFileSync("dist/og-image.png");
  assert.deepEqual(builtBytes, readFileSync("public/og-image.png"));
  const version = createHash("sha256").update(builtBytes).digest("hex").slice(0, 12);
  const { format, width, height } = await sharp(builtBytes).metadata();
  assert.deepEqual({ format, width, height }, { format: "png", width: 2400, height: 1260 });

  for (const relativePath of htmlFiles) {
    const metas = metaTagsFrom(readFileSync(`dist/${relativePath}`, "utf8"));
    const ogImage = metas.find((meta) => meta.property === "og:image");
    const ogWidth = metas.find((meta) => meta.property === "og:image:width");
    const ogHeight = metas.find((meta) => meta.property === "og:image:height");
    const twitterImage = metas.find((meta) => meta.name === "twitter:image");

    assert.ok(ogImage, `${relativePath}: missing og:image`);
    assert.ok(twitterImage, `${relativePath}: missing twitter:image`);
    assert.equal(ogImage.content, `https://useorbit.org/og-image.png?v=${version}`, relativePath);
    assert.equal(twitterImage.content, ogImage.content, relativePath);
    assert.equal(ogWidth?.content, "2400", relativePath);
    assert.equal(ogHeight?.content, "1260", relativePath);
    assert.ok(
      Object.keys(ogImage).every((attribute) => !attribute.startsWith("data-i18n")),
      `${relativePath}: og:image must stay invariant across locales`,
    );
    assert.ok(
      Object.keys(twitterImage).every((attribute) => !attribute.startsWith("data-i18n")),
      `${relativePath}: twitter:image must stay invariant across locales`,
    );
  }
});
