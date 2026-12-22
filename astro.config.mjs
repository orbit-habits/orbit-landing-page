// @ts-check
import { readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { loadEnv } from "vite";

import tailwindcss from "@tailwindcss/vite";
import { appStoreEntryUrl } from "./src/config/app-store.ts";

const metaTagPattern = /<meta\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi;
const htmlAttributePattern = /(?:^|\s)([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

/** @param {string} pageHtml */
export function hasNoindexRobotsMeta(pageHtml) {
  return [...pageHtml.matchAll(metaTagPattern)].some(([metaTag]) => {
    const attributes = new Map(
      [...metaTag.matchAll(htmlAttributePattern)].map((match) => [
        match[1].toLowerCase(),
        match[2] ?? match[3] ?? match[4] ?? "",
      ]),
    );

    return (
      attributes.get("name")?.toLowerCase() === "robots" &&
      /(?:^|[,\s])noindex(?:$|[,\s])/i.test(attributes.get("content") ?? "")
    );
  });
}

/** @type {import("vite").Rolldown.OutputBundle} */
let clientBundle = {};

/** @param {string} fileName @param {Set<string>} graph */
function staticGraph(fileName, graph = new Set()) {
  const chunk = clientBundle[fileName];
  if (graph.has(fileName) || chunk?.type !== "chunk") return graph;
  graph.add(fileName);
  for (const imported of chunk.imports) staticGraph(imported, graph);
  return graph;
}

/**
 * Keeps only the preloads that start a request: the importer's static graph is already loaded,
 * and with no stylesheet to await, `import()` requests its own chunk in the same task:
 * https://github.com/vitejs/vite/blob/v8.3.8/packages/vite/src/node/plugins/importAnalysisBuild.ts
 * @type {import("vite").ResolveModulePreloadDependenciesFn}
 */
function preloadDependencies(fileName, dependencies, { hostId }) {
  const loaded = staticGraph(hostId);
  return dependencies.filter((dependency) => dependency !== fileName && !loaded.has(dependency));
}

/**
 * Astro replaces `build.modulePreload` in its build config, so the option is set from a plugin:
 * https://github.com/withastro/astro/blob/astro@7.4.12/packages/astro/src/core/build/vite-build-config.ts
 * @type {import("vite").Plugin}
 */
const preloadPlugin = {
  name: "orbit:preload-dependencies",
  config: () => ({ build: { modulePreload: { resolveDependencies: preloadDependencies } } }),
  generateBundle: {
    order: "pre",
    handler(_options, bundle) {
      clientBundle = bundle;
    },
  },
};

/** @type {import("vite").Plugin} */
const appStoreEnvPlugin = {
  name: "orbit:app-store-env",
  config(_, { mode }) {
    const storeUrl = appStoreEntryUrl(
      loadEnv(mode, process.cwd(), "PUBLIC_").PUBLIC_IOS_APP_STORE_URL,
    );
    return {
      define: {
        "import.meta.env.PUBLIC_IOS_APP_STORE_URL": storeUrl
          ? JSON.stringify(storeUrl)
          : "undefined",
      },
    };
  },
};

export default defineConfig({
  site: "https://useorbit.org",
  integrations: [
    sitemap({
      filter(page) {
        const pathname = new URL(page).pathname;
        const outputPath = pathname.endsWith("/") ? `${pathname}index.html` : `${pathname}.html`;
        const pageHtml = readFileSync(new URL(`./dist${outputPath}`, import.meta.url), "utf8");

        return !hasNoindexRobotsMeta(pageHtml);
      },
    }),
  ],
  vite: {
    build: { assetsInlineLimit: 0 },
    /* The source modules of three lose more unused code than its bundle, 45 KB to 32 KB compressed:
       https://github.com/mrdoob/three.js/blob/r187/src/Three.Core.js */
    resolve: { alias: [{ find: /^three$/, replacement: "three/src/Three.Core.js" }] },
    plugins: [tailwindcss(), preloadPlugin, appStoreEnvPlugin],
  },
});
