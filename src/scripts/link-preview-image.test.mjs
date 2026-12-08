import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { parse } from "parse5";
import sharp from "sharp";

const hashedOgImagePattern = /^https:\/\/useorbit\.org\/_astro\/og-image\.[A-Za-z0-9_-]{6,}\.png$/;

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

test("every built HTML page points og:image and twitter:image at the hashed 2400x1260 asset", async () => {
  const htmlFiles = readdirSync("dist", { recursive: true })
    .filter((path) => path.endsWith(".html"))
    .map((path) => path.replaceAll("\\", "/"))
    .sort();
  assert.ok(htmlFiles.includes("index.html"));

  const sourceBytes = readFileSync("src/assets/og-image.png");
  const publicBytes = readFileSync("public/og-image.png");
  const fallbackBytes = readFileSync("dist/og-image.png");
  assert.deepEqual(sourceBytes, publicBytes);
  assert.deepEqual(fallbackBytes, publicBytes);

  for (const relativePath of htmlFiles) {
    const metas = metaTagsFrom(readFileSync(`dist/${relativePath}`, "utf8"));
    const ogImage = metas.find((meta) => meta.property === "og:image");
    const ogWidth = metas.find((meta) => meta.property === "og:image:width");
    const ogHeight = metas.find((meta) => meta.property === "og:image:height");
    const twitterImage = metas.find((meta) => meta.name === "twitter:image");

    assert.ok(ogImage, `${relativePath}: missing og:image`);
    assert.ok(twitterImage, `${relativePath}: missing twitter:image`);
    assert.match(ogImage.content, hashedOgImagePattern, relativePath);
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

    const assetPath = `dist${new URL(ogImage.content).pathname}`;
    const builtBytes = readFileSync(assetPath);
    assert.deepEqual(builtBytes, sourceBytes, relativePath);
    const metadata = await sharp(builtBytes).metadata();
    assert.equal(metadata.format, "png");
    assert.equal(metadata.width, 2400);
    assert.equal(metadata.height, 1260);
  }
});
