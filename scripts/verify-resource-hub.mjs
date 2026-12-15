import { readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docsRoot = join(repositoryRoot, "docs");
const siteOrigin =
  "https://izikipizi.github.io/nizlo-msp-operations-resources/";

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(path)));
    else files.push(path);
  }
  return files;
}

function matchOne(source, pattern, label, path) {
  const match = source.match(pattern);
  if (!match) throw new Error(`${path}: missing ${label}`);
  return match[1];
}

function* datasetEntities(value) {
  if (!value || typeof value !== "object") return;
  const types = [value["@type"]].flat();
  if (types.includes("Dataset") || types.includes("sc:Dataset")) yield value;
  for (const child of Object.values(value)) yield* datasetEntities(child);
}

function localUrlFor(path) {
  const relativePath = relative(docsRoot, path).replaceAll("\\", "/");
  if (relativePath === "index.html") return siteOrigin;
  if (relativePath.endsWith("/index.html")) {
    return `${siteOrigin}${relativePath.slice(0, -"index.html".length)}`;
  }
  return `${siteOrigin}${relativePath}`;
}

function hasHtmlAnchor(source, fragment) {
  const anchors = source.matchAll(/\sid=(?:"([^"]+)"|'([^']+)')/g);
  return [...anchors].some((anchor) => (anchor[1] ?? anchor[2]) === fragment);
}

function parseCsvHeader(source) {
  const fields = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"') {
      if (quoted && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      fields.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      fields.push(field);
      return fields;
    } else {
      field += character;
    }
  }
  fields.push(field);
  return fields;
}

const allFiles = await listFiles(docsRoot);
const notFoundPath = join(docsRoot, "404.html");
const htmlFiles = allFiles.filter((path) => path.endsWith(".html") && path !== notFoundPath);
const sitemap = await readFile(join(docsRoot, "sitemap.xml"), "utf8");
const sitemapEntries = Array.from(
  sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
  ([, url]) => url,
);
const sitemapUrls = new Set(sitemapEntries);
const textSitemap = await readFile(join(docsRoot, "sitemap-pages.txt"), "utf8");
const textSitemapEntries = textSitemap.trim().split(/\r?\n/);
const textSitemapUrls = new Set(textSitemapEntries);

const errors = [];
const publishedUrls = new Set(allFiles.map(localUrlFor));
const publishedHtmlUrls = new Set(htmlFiles.map(localUrlFor));
if (sitemapUrls.size !== sitemapEntries.length) {
  errors.push("docs/sitemap.xml: duplicate URLs");
}
if (sitemapUrls.has(localUrlFor(notFoundPath))) {
  errors.push("docs/sitemap.xml: the 404 page must stay out of the sitemap");
}
for (const url of sitemapUrls) {
  if (!publishedUrls.has(url)) {
    errors.push(`docs/sitemap.xml: URL has no published canonical file: ${url}`);
  }
}
if (textSitemapUrls.size !== textSitemapEntries.length) {
  errors.push("docs/sitemap-pages.txt: duplicate URLs");
}
for (const url of publishedHtmlUrls) {
  if (!textSitemapUrls.has(url)) {
    errors.push(`docs/sitemap-pages.txt: missing published HTML URL: ${url}`);
  }
}
for (const url of textSitemapUrls) {
  if (!publishedHtmlUrls.has(url)) {
    errors.push(`docs/sitemap-pages.txt: URL has no published canonical HTML file: ${url}`);
  }
}

const [repositoryIndex, hostedIndex] = await Promise.all(
  [repositoryRoot, docsRoot].map(async (directory) =>
    JSON.parse(await readFile(join(directory, "resource-index.json"), "utf8")),
  ),
);
for (const group of ["resources", "templates", "datasets"]) {
  for (const index of [repositoryIndex, hostedIndex]) {
    const entries = index[group];
    if (new Set(entries.map(({ id }) => id)).size !== entries.length) {
      errors.push(`resource-index.json: duplicate IDs in ${group}`);
    }
    entries.sort((left, right) => left.id.localeCompare(right.id));
  }
}
if (!isDeepStrictEqual(repositoryIndex, hostedIndex)) {
  errors.push("resource-index.json: the repository and hosted indexes differ");
}

const publishedPaths = new Set(
  Array.from(publishedUrls, (url) => new URL(url).pathname),
);
const indexedLandingPaths = new Set();
for (const group of ["resources", "templates", "datasets"]) {
  for (const { id, ...fields } of repositoryIndex[group]) {
    for (const [field, value] of Object.entries(fields)) {
      if (typeof value !== "string" || !value.startsWith(siteOrigin)) continue;
      const path = new URL(value).pathname;
      if (!publishedPaths.has(path)) {
        errors.push(`resource-index.json: ${id} has a missing local ${field}: ${value}`);
      }
      if (field === "landing_page" || field === "url") {
        indexedLandingPaths.add(path);
      }
    }
  }
}
for (const file of htmlFiles) {
  const path = new URL(localUrlFor(file)).pathname;
  if (path.endsWith(".html") && !indexedLandingPaths.has(path)) {
    errors.push(`resource-index.json: published resource is missing a landing entry: ${path}`);
  }
}

const htmlSitemapPath = join(docsRoot, "sitemap-pages.txt");
const expectedHtmlSitemap = `${htmlFiles.map(localUrlFor).sort().join("\n")}\n`;
if (process.argv.includes("--write-html-sitemap")) {
  await writeFile(htmlSitemapPath, expectedHtmlSitemap, "utf8");
}
const htmlSitemap = await readFile(htmlSitemapPath, "utf8");
if (htmlSitemap.replaceAll("\r\n", "\n") !== expectedHtmlSitemap) {
  errors.push(
    "docs/sitemap-pages.txt is stale. Run node scripts/verify-resource-hub.mjs --write-html-sitemap.",
  );
}

const dataPackagePath = join(docsRoot, "datapackage.json");
const dataPackage = JSON.parse(await readFile(dataPackagePath, "utf8"));
const packagePaths = new Set(
  dataPackage.resources.map((resource) => resource.path),
);
const expectedPackagePaths = new Set(
  allFiles
    .filter(
      (path) =>
        path.endsWith(".csv") &&
        relative(docsRoot, path).replaceAll("\\", "/").startsWith("templates/"),
    )
    .map((path) => relative(docsRoot, path).replaceAll("\\", "/")),
);
expectedPackagePaths.add("data/public-rmm-pricing-comparison-2026-11-02.csv");
expectedPackagePaths.add("data/public-rmm-pricing-comparison-2026-11-26.csv");
expectedPackagePaths.add("data/public-rmm-pricing-comparison-2026-12-08.csv");
expectedPackagePaths.add("data/public-rmm-pricing-comparison-2026-12-09.csv");
expectedPackagePaths.add("data/public-rmm-pricing-comparison-2026-12-09-by-fleet.csv");
expectedPackagePaths.add("data/flowrmm-pricing-2026-12-15-by-fleet.csv");
for (const path of expectedPackagePaths) {
  if (!packagePaths.has(path))
    errors.push(`docs/datapackage.json: missing ${path}`);
}
for (const path of packagePaths) {
  if (!expectedPackagePaths.has(path))
    errors.push(`docs/datapackage.json: unexpected ${path}`);
}
for (const resource of dataPackage.resources) {
  const path = join(docsRoot, resource.path);
  try {
    const content = await readFile(path);
    const hash = `sha256:${createHash("sha256").update(content).digest("hex")}`;
    if (resource.bytes !== content.byteLength) {
      errors.push(
        `docs/datapackage.json: ${resource.path} byte count ${resource.bytes} does not match ${content.byteLength}`,
      );
    }
    if (resource.hash !== hash) {
      errors.push(
        `docs/datapackage.json: ${resource.path} hash does not match`,
      );
    }
    const header = parseCsvHeader(content.toString("utf8"));
    const fields = resource.schema?.fields?.map((field) => field.name) ?? [];
    if (JSON.stringify(header) !== JSON.stringify(fields)) {
      errors.push(
        `docs/datapackage.json: ${resource.path} schema fields do not match its CSV header`,
      );
    }
  } catch (error) {
    errors.push(
      `docs/datapackage.json: cannot verify ${resource.path}: ${error.message}`,
    );
  }
}

const citation = await readFile(join(repositoryRoot, "CITATION.cff"), "utf8");
const citationVersion = matchOne(
  citation,
  /^version:\s*"([^"]+)"/m,
  "version",
  "CITATION.cff",
);
if (citationVersion !== dataPackage.version) {
  errors.push(
    `CITATION.cff: version ${citationVersion} does not match Data Package ${dataPackage.version}`,
  );
}
for (const relativePath of [
  "README.md",
  "docs/citation.html",
  "docs/index.html",
]) {
  const source = await readFile(join(repositoryRoot, relativePath), "utf8");
  if (!source.includes(`v${dataPackage.version}`)) {
    errors.push(
      `${relativePath}: missing current version v${dataPackage.version}`,
    );
  }
}

const feed = await readFile(join(docsRoot, "feed.xml"), "utf8");
const feedUpdated = matchOne(
  feed,
  /<feed[^>]*>[\s\S]*?<updated>([^<]+)<\/updated>/,
  "feed updated timestamp",
  "docs/feed.xml",
);
const feedEntries = [...feed.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(
  ([, entry]) => ({
    id: matchOne(entry, /<id>([^<]+)<\/id>/, "entry id", "docs/feed.xml"),
    linkRelations: [...entry.matchAll(/<link\b[^>]*>/g)].map(
      ([link]) => /\srel="([^"]+)"/.exec(link)?.[1] ?? "alternate",
    ),
    updated: matchOne(
      entry,
      /<updated>([^<]+)<\/updated>/,
      "entry updated timestamp",
      "docs/feed.xml",
    ),
  }),
);
for (const { id, linkRelations } of feedEntries) {
  if (
    linkRelations[0] !== "alternate" ||
    linkRelations.filter((relation) => relation === "alternate").length !== 1
  ) {
    errors.push("docs/feed.xml: " + id + " must put its single primary link first");
  }
}
const latestFeedEntry = [...feedEntries].sort((left, right) =>
  right.updated.localeCompare(left.updated),
)[0];
if (!latestFeedEntry)
  errors.push("docs/feed.xml: feed must contain at least one entry");
else {
  if (feedUpdated !== latestFeedEntry.updated) {
    errors.push(
      `docs/feed.xml: feed updated ${feedUpdated} does not match latest entry ${latestFeedEntry.updated}`,
    );
  }
  if (feedEntries[0].updated !== latestFeedEntry.updated) {
    errors.push(
      "docs/feed.xml: an entry with the latest update must appear first",
    );
  }
}
if (new Set(feedEntries.map((entry) => entry.id)).size !== feedEntries.length) {
  errors.push("docs/feed.xml: entry IDs must be unique");
}

const intuneMatrixCanonical = await readFile(
  join(docsRoot, "templates", "rmm-vs-mdm-responsibility-matrix.csv"),
  "utf8",
);
const intuneMatrixSubmissionAlias = await readFile(
  join(
    docsRoot,
    "downloads",
    "rmm-vs-remote-support-vs-mdm-vs-endpoint-management.csv",
  ),
  "utf8",
);
if (intuneMatrixSubmissionAlias !== intuneMatrixCanonical) {
  errors.push(
    "Awesome Intune download alias must match templates/rmm-vs-mdm-responsibility-matrix.csv",
  );
}

const pageLinks = new Map();
const languageAlternates = new Map();
const hostedFiles = new Map(allFiles.map((path) => [localUrlFor(path), path]));
const notFoundPage = await readFile(notFoundPath, "utf8");
if (!/<meta name="robots" content="noindex, follow">/.test(notFoundPage)) {
  errors.push("docs/404.html: expected noindex so missing URLs do not appear in search");
}
for (const [, href] of notFoundPage.matchAll(/<a href="([^"]+)">/g)) {
  const destination = new URL(href, siteOrigin);
  const target = hostedFiles.get(destination.origin + destination.pathname);
  if (!href.startsWith("/nizlo-msp-operations-resources/") || !target || target === notFoundPath) {
    errors.push(`docs/404.html: recovery link must work from a nested missing path: ${href}`);
  } else if (destination.hash && !hasHtmlAnchor(await readFile(target, "utf8"), destination.hash.slice(1))) {
    errors.push(`docs/404.html: missing recovery link anchor: ${href}`);
  }
}
for (const path of htmlFiles) {
  const relativePath = relative(repositoryRoot, path).replaceAll("\\", "/");
  const source = await readFile(path, "utf8");
  try {
    const description = matchOne(
      source,
      /<meta\s+name="description"\s+content="([^"]+)"\s*\/?>/s,
      "meta description",
      relativePath,
    );
    if (description.length < 50 || description.length > 400) {
      throw new Error(
        `${relativePath}: meta description length is ${description.length}`,
      );
    }

    const shareImage = matchOne(
      source,
      /<meta\s+property="og:image"\s+content="(https:\/\/[^"]+)"\s*\/?>/s,
      "Open Graph image",
      relativePath,
    );
    matchOne(
      source,
      /<meta\s+property="og:image:alt"\s+content="([^"]*[^\s"][^"]*)"\s*\/?>/s,
      "Open Graph image text alternative",
      relativePath,
    );
    const xImage = matchOne(
      source,
      /<meta\s+name="twitter:image"\s+content="(https:\/\/[^"]+)"\s*\/?>/s,
      "X card image",
      relativePath,
    );
    if (xImage !== shareImage) {
      throw new Error(`${relativePath}: share card image URLs must match`);
    }

    const canonical = matchOne(
      source,
      /<link\s+rel="canonical"\s+href="([^"]+)"\s*\/?>/s,
      "canonical URL",
      relativePath,
    );
    const expectedCanonical = localUrlFor(path);
    if (canonical !== expectedCanonical) {
      throw new Error(
        `${relativePath}: canonical ${canonical} does not match ${expectedCanonical}`,
      );
    }
    if (!sitemapUrls.has(canonical)) {
      throw new Error(`${relativePath}: canonical is absent from sitemap.xml`);
    }
    const head = source.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";
    const alternates = new Map();
    for (const [tag] of head.matchAll(/<link\b[^>]*>/gi)) {
      const attributes = Object.fromEntries(
        [...tag.matchAll(/\s([\w-]+)\s*=\s*(["'])(.*?)\2/g)]
          .map(([, key, , value]) => [key.toLowerCase(), value]),
      );
      if (attributes.rel?.toLowerCase() !== "alternate" || !attributes.hreflang) continue;
      const language = attributes.hreflang.toLowerCase();
      const target = URL.parse(attributes.href);
      if (!target || !["http:", "https:"].includes(target.protocol) || target.search || target.hash) {
        throw new Error(`${relativePath}: hreflang ${language} must target a full canonical page URL`);
      }
      if (alternates.has(language)) {
        throw new Error(`${relativePath}: duplicate hreflang ${language}`);
      }
      alternates.set(language, target.href);
    }
    if (alternates.size) {
      const language = matchOne(source, /<html\b[^>]*\slang=["']([^"']+)["']/i, "HTML language", relativePath)
        .toLowerCase();
      if (alternates.get(language) !== canonical) {
        throw new Error(`${relativePath}: hreflang ${language} must reference its own canonical URL`);
      }
      languageAlternates.set(canonical, { language, alternates });
    }
    const links = [];
    for (const [, , href] of source.matchAll(/<a\b[^>]*?\shref\s*=\s*(["'])(.*?)\1/gi)) {
      const destination = new URL(href.replaceAll("&amp;", "&"), canonical);
      if (!destination.href.startsWith(siteOrigin)) continue;
      destination.search = "";
      destination.hash = "";
      links.push(destination.href.replace(/\/index\.html$/, "/"));
    }
    pageLinks.set(canonical, links);
    for (const [meta] of source.matchAll(/<meta\b[^>]*>/gi)) {
      if (!/\sname\s*=\s*(["'])(?:robots|googlebot)\1/i.test(meta)) continue;
      const content = meta.match(/\scontent\s*=\s*(["'])(.*?)\1/i)?.[2] ?? "";
      if (/(?:^|[\s,])(?:noindex|none)(?=$|[\s,])/i.test(content)) {
        throw new Error(`${relativePath}: sitemap page is marked noindex`);
      }
    }

    const h1Count = (source.match(/<h1(?:\s|>)/g) ?? []).length;
    if (h1Count !== 1)
      throw new Error(`${relativePath}: expected one h1, found ${h1Count}`);

    const jsonLdBlocks = [
      ...source.matchAll(
        /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g,
      ),
    ];
    if (jsonLdBlocks.length === 0)
      throw new Error(`${relativePath}: missing JSON-LD`);
    const structuredData = jsonLdBlocks.map(([, json]) => JSON.parse(json));
    const datasets = [...datasetEntities(structuredData)];
    for (const dataset of datasets) {
      for (const field of ["name", "description"]) {
        if (typeof dataset[field] !== "string" || !dataset[field].trim()) {
          throw new Error(`${relativePath}: Dataset is missing ${field}`);
        }
      }
      if (!dataset.creator) {
        throw new Error(`${relativePath}: Dataset is missing creator`);
      }
      if ("citation" in dataset) {
        // Use text citations for Dataset markup to avoid the object-type warning
        // Search Console reported for the patch compliance calculator.
        const citations = [dataset.citation].flat();
        if (
          citations.length === 0 ||
          citations.some((citation) => typeof citation !== "string" || !citation.trim())
        ) {
          throw new Error(`${relativePath}: Dataset citation must use non-empty text`);
        }
      }
    }
    if (relativePath === "docs/public-rmm-pricing-dataset.html") {
      if (
        datasets.length !== 1 ||
        datasets[0]["@context"] !== "https://schema.org"
      ) {
        throw new Error(
          `${relativePath}: expected one Schema.org Dataset with a name and description; keep Croissant metadata in its linked file`,
        );
      }

      const [dataset] = datasets;
      if (typeof dataset.license !== "string" || !dataset.license.trim()) {
        throw new Error(
          `${relativePath}: pricing Dataset is missing its published license`,
        );
      }

      if (typeof dataset.creator.name !== "string" || !dataset.creator.name.trim()) {
        throw new Error(
          `${relativePath}: pricing Dataset is missing its creator name`,
        );
      }

      const metadataLinks = [
        [
          /<link rel="alternate" type="application\/ld\+json" href="([^"]+)" title="Dataset metadata"/,
          "Schema.org and DCAT metadata",
          "schema:",
        ],
        [
          /<link rel="alternate" type="application\/ld\+json" href="([^"]+)" title="MLCommons Croissant metadata"/,
          "Croissant metadata",
          "",
        ],
      ];
      for (const [pattern, label, prefix] of metadataLinks) {
        const href = matchOne(source, pattern, label, relativePath);
        const metadata = JSON.parse(
          await readFile(resolve(dirname(path), href), "utf8"),
        );
        for (const field of ["name", "description"]) {
          const value = metadata[prefix + field];
          if (typeof value !== "string" || !value.trim()) {
            throw new Error(`${href}: pricing Dataset is missing ${field}`);
          }
        }
        if (
          metadata["@id"] !== dataset["@id"] ||
          metadata[prefix + "creator"]?.[prefix + "name"] !== dataset.creator.name ||
          metadata[prefix + "license"] !== dataset.license
        ) {
          throw new Error(
            `${href}: pricing Dataset identity, creator, or license differs from the landing page`,
          );
        }
      }
    }

    for (const match of source.matchAll(/<a\s+[^>]*\bhref=["'](https:\/\/(?:app\.)?nizlo\.com\/signup(?:[?#][^"']*)?)["'][^>]*>/gi)) {
      const destination = new URL(match[1].replaceAll("&amp;", "&"));
      if (
        destination.searchParams.getAll("plan").length !== 1 ||
        !["core", "scale"].includes(destination.searchParams.get("plan"))
      ) {
        errors.push(`${relativePath}: trial link must select exactly one plan, Core or Scale`);
      }
      const campaignFields = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
      if (campaignFields.some((field) =>
        destination.searchParams.getAll(field).length !== 1 ||
        !destination.searchParams.get(field)?.trim()
      )) {
        errors.push(`${relativePath}: trial link must contain exactly one nonempty value for each campaign field`);
      }
      if (!/\sdata-trial-campaign(?=\s|=|>)/i.test(match[0])) {
        errors.push(`${relativePath}: trial link cannot carry incoming campaign attribution`);
      }
    }

    for (const [, , href] of source.matchAll(/\shref\s*=\s*(["'])(.*?)\1/gi)) {
      const url = new URL(href.replaceAll("&amp;", "&"), canonical);
      const publicPath = `${url.origin}${decodeURIComponent(url.pathname)}`;
      if (!publicPath.startsWith(siteOrigin)) continue;

      const target = hostedFiles.get(publicPath.replace(/\/index\.html$/, "/"));
      if (!target) throw new Error(`${relativePath}: broken internal link ${href}`);
      if (!url.hash || !target.endsWith(".html")) continue;

      const fragment = decodeURIComponent(url.hash.slice(1));
      const targetSource = target === path ? source : await readFile(target, "utf8");
      if (!hasHtmlAnchor(targetSource, fragment)) {
        throw new Error(`${relativePath}: missing internal anchor ${href}`);
      }
    }
  } catch (error) {
    errors.push(error.message);
  }
}

const reachablePages = new Set([siteOrigin]);
for (const url of reachablePages) {
  for (const destination of pageLinks.get(url) ?? []) {
    if (pageLinks.has(destination)) reachablePages.add(destination);
  }
}
for (const url of pageLinks.keys()) {
  if (!reachablePages.has(url)) {
    errors.push(`No HTML link path from the resource hub homepage: ${url}`);
  }
}

let feedLinksChecked = 0;
for (const feed of ["feed.xml", "intune-feed.xml"]) {
  const atom = await readFile(join(docsRoot, feed), "utf8");
  for (const [, href] of atom.matchAll(/<link\b[^>]*\bhref="([^"]+)"/g)) {
    if (!href.startsWith(siteOrigin)) continue;
    feedLinksChecked += 1;
    const url = new URL(href.replaceAll("&amp;", "&"));
    const target = hostedFiles.get(`${url.origin}${url.pathname}`);
    if (!target) {
      errors.push(`docs/${feed}: missing resource for ${href}`);
      continue;
    }
    if (!url.hash || !target.endsWith(".html")) continue;
    const source = await readFile(target, "utf8");
    if (!hasHtmlAnchor(source, decodeURIComponent(url.hash.slice(1)))) {
      errors.push(`docs/${feed}: missing resource anchor for ${href}`);
    }
  }
}

const homepage = await readFile(join(docsRoot, "index.html"), "utf8");
const homepageJsonLd = [
  ...homepage.matchAll(
    /<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g,
  ),
].map((match) => JSON.parse(match[1]));
const collectionPage = homepageJsonLd.find(
  (entry) => entry["@type"] === "CollectionPage",
);
if (!collectionPage)
  errors.push("docs/index.html: missing CollectionPage JSON-LD");
else {
  const itemList = collectionPage.mainEntity;
  const items = itemList?.itemListElement ?? [];
  const positions = items.map((item) => Number(item.position));
  const expectedPositions = Array.from(
    { length: items.length },
    (_, index) => index + 1,
  );
  if (itemList.numberOfItems !== items.length) {
    errors.push(
      `docs/index.html: numberOfItems is ${itemList.numberOfItems}, but ${items.length} items exist`,
    );
  }
  if (
    JSON.stringify([...positions].sort((a, b) => a - b)) !==
    JSON.stringify(expectedPositions)
  ) {
    errors.push(
      "docs/index.html: ItemList positions must be unique and contiguous",
    );
  }
}

for (const [canonical, { language, alternates }] of languageAlternates) {
  for (const [alternateLanguage, target] of alternates) {
    if (!target.startsWith(siteOrigin) || alternateLanguage === "x-default") continue;
    const other = languageAlternates.get(target);
    if (other?.language !== alternateLanguage || other.alternates.get(language) !== canonical) {
      errors.push(`${canonical}: missing matching hreflang ${alternateLanguage} and return link on ${target}`);
    }
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    `Verified ${htmlFiles.length} reachable HTML pages, ${sitemapUrls.size} XML sitemap URLs, ${textSitemapUrls.size} text sitemap URLs, ${feedLinksChecked} local Atom links, JSON-LD, canonicals, metadata, headings, reciprocal language links, and internal links.`,
  );
}
