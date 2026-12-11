#!/usr/bin/env node
/* eslint-disable no-undef */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");
const defaultsPath = path.join(rootDir, "src/assets/default-models.json");
const registryPath = path.join(rootDir, "src/lib/ai/providers/registry.ts");

const DIRECTORY_URL =
  "https://raw.githubusercontent.com/The-Best-Codes/ai-model-directory/main/data/all.min.json";
const AA_BASE_URL =
  process.env.ARTIFICIAL_ANALYSIS_BASE_URL?.trim() ||
  "https://artificialanalysis.ai/api/v2/language/models/free";

const PRICE_WEIGHT = 6;
const MAX_INTELLIGENCE_GAP = 10;
const MIN_BLENDED_PRICE = 0.1;
const KEEP_CURRENT_MARGIN = 1;

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const verbose = args.includes("--verbose");
const aaFileIndex = args.indexOf("--aa-file");
const aaFile = aaFileIndex === -1 ? undefined : args[aaFileIndex + 1];
const saveAaIndex = args.indexOf("--save-aa");
const saveAaFile = saveAaIndex === -1 ? undefined : args[saveAaIndex + 1];

const NON_CHAT_PATTERN =
  /(^|[^a-z])(ocr|guard|embed|embedding|rerank|moderation|whisper|tts)([^a-z]|$)/i;

const FUZZY_QUALIFIERS =
  /\b(high|medium|low|xhigh|thinking|reasoning|instruct|chat|preview|experimental)\b/g;

const KNOWN_PREFIXES = [
  "ai21",
  "alibaba",
  "anthropic",
  "baidu",
  "bytedance",
  "cohere",
  "deepcogito",
  "deepseek",
  "deepseek-ai",
  "dots-studio",
  "google",
  "inclusionai",
  "liquid",
  "meituan",
  "meta",
  "meta-llama",
  "microsoft",
  "minimax",
  "minimaxai",
  "mistral",
  "mistralai",
  "mimo",
  "moonshot",
  "moonshotai",
  "nex-agi",
  "nvidia",
  "openai",
  "poolside",
  "prism-ml",
  "qwen",
  "qwen2",
  "qwen2-5",
  "qwen3",
  "sarvam",
  "sarvamai",
  "siliconflow",
  "stealth",
  "stepfun",
  "tencent",
  "thinkingmachines",
  "thudm",
  "x-ai",
  "xai",
  "z-ai",
  "zai-org",
  "zhipu",
];

function normalizeSlug(value, fuzzy) {
  let slug = value
    ?.toLowerCase()
    .replace(/:free$/i, "")
    .replace(/-free$/i, "")
    .replace(/\bfree\b/g, "");
  if (fuzzy) {
    slug = slug?.replace(/\([^)]*\)/g, "").replace(FUZZY_QUALIFIERS, "");
  }
  return slug?.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function withoutKnownPrefix(value) {
  for (const prefix of KNOWN_PREFIXES) {
    if (value.startsWith(`${prefix}-`)) return value.slice(prefix.length + 1);
  }
  return value;
}

function compactModelSlug(value) {
  return withoutKnownPrefix(value)
    .replace(/-0-([0-9]+b)/g, "-$1")
    .replace(/-([0-9]+)-([0-9]+b)/g, "-$1.$2")
    .replace(/-([0-9]+)-([0-9]+)-/g, "-$1.$2-");
}

function getCandidateSlugs(model) {
  const lastSegment = model.id.split("/").pop();
  const rawCandidates = [
    model.id,
    model.name,
    lastSegment,
    lastSegment?.replace(/-\d{8}$/, ""),
    model.id.split("/").slice(1).join("/"),
    model.name?.split(":").pop(),
    model.name?.replace(/^Google Gemini /i, "Gemini "),
    model.name?.replace(/^[A-Za-z0-9.-]+: /, ""),
    model.id.replace(/:free$/i, "").replace(/-free$/i, ""),
  ];

  const candidates = new Set();
  for (const fuzzy of [false, true]) {
    for (const raw of rawCandidates) {
      const normalized = normalizeSlug(raw, fuzzy);
      if (!normalized) continue;
      candidates.add(normalized);
      candidates.add(withoutKnownPrefix(normalized));
      candidates.add(compactModelSlug(normalized));
    }
  }
  return [...candidates];
}

function intelligenceOf(analysis) {
  return analysis?.evaluations?.artificial_analysis_intelligence_index ?? undefined;
}

async function fetchJson(url, headers) {
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`Request failed for ${url}: ${response.status} ${await response.text()}`);
  }
  return response.json();
}

async function loadArtificialAnalysisModels() {
  if (aaFile) return JSON.parse(fs.readFileSync(aaFile, "utf8"));

  const apiKey = process.env.ARTIFICIAL_ANALYSIS_API_KEY;
  if (!apiKey) {
    throw new Error("ARTIFICIAL_ANALYSIS_API_KEY is required (or pass --aa-file <path>).");
  }

  const models = [];
  for (let page = 1; ; page++) {
    const url = page === 1 ? AA_BASE_URL : `${AA_BASE_URL}?page=${page}`;
    const body = await fetchJson(url, { "x-api-key": apiKey });
    models.push(...(body.data ?? []));
    if (!body.pagination?.has_more) break;
  }

  if (saveAaFile) fs.writeFileSync(saveAaFile, JSON.stringify(models));
  return models;
}

function indexArtificialAnalysis(models) {
  const bySlug = new Map();
  for (const model of models) {
    if (intelligenceOf(model) === undefined) continue;
    for (const slug of getCandidateSlugs({ id: model.slug ?? "", name: model.name })) {
      const list = bySlug.get(slug) ?? [];
      list.push(model);
      bySlug.set(slug, list);
    }
  }
  return bySlug;
}

function findAnalysis(model, bySlug) {
  for (const slug of getCandidateSlugs(model)) {
    const matches = bySlug.get(slug);
    if (!matches?.length) continue;
    return matches.reduce((best, match) =>
      intelligenceOf(match) > intelligenceOf(best) ? match : best,
    );
  }
  return undefined;
}

function directoryPrice(model) {
  const input = model.pricing?.input;
  const output = model.pricing?.output;
  if (input === undefined || output === undefined) return undefined;
  return (3 * input + output) / 4;
}

function analysisPrice(analysis) {
  const input = analysis?.pricing?.price_1m_input_tokens;
  const output = analysis?.pricing?.price_1m_output_tokens;
  if (typeof input !== "number" || typeof output !== "number") return undefined;
  return (3 * input + output) / 4;
}

function isChatCandidate(model) {
  const input = model.modalities?.input;
  const output = model.modalities?.output;
  if (input && !input.includes("text")) return false;
  if (output && output.length > 0 && !output.includes("text")) return false;
  if (output?.some((modality) => modality !== "text")) return false;
  if (NON_CHAT_PATTERN.test(model.id)) return false;
  return model.features?.tool_call !== false;
}

function isRoutingVariant(id, ids) {
  const base = id.replace(/:[^:/]+$/, "");
  return base !== id && ids.has(base);
}

function newestModel(models) {
  return [...models].sort(
    (a, b) =>
      Number(b.features?.tool_call === true) - Number(a.features?.tool_call === true) ||
      Number(b.release_date ?? 0) - Number(a.release_date ?? 0),
  )[0];
}

function readRegistryProviderIds() {
  const source = fs.readFileSync(registryPath, "utf8");
  const start = source.indexOf("export const PROVIDER_REGISTRY = [");
  const end = source.indexOf("] as const satisfies", start);
  if (start === -1 || end === -1) throw new Error("Could not find PROVIDER_REGISTRY");
  return [...source.slice(start, end).matchAll(/^ {4}id: "([^"]+)",$/gm)].map((match) => match[1]);
}

function median(values) {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function pickDefault(provider, currentId, bySlug) {
  const allModels = Object.values(provider.models ?? {});
  const ids = new Set(allModels.map((model) => model.id));
  let candidates = allModels.filter(
    (model) =>
      isChatCandidate(model) &&
      !/(^|[^a-z])batch([^a-z]|$)/i.test(model.id) &&
      !isRoutingVariant(model.id, ids),
  );
  if (candidates.some((model) => !model.id.endsWith(":free"))) {
    candidates = candidates.filter((model) => !model.id.endsWith(":free"));
  }
  if (candidates.length === 0) {
    const fallback = allModels.find((model) => model.id === currentId) ?? newestModel(allModels);
    return { id: fallback?.id, reason: "no chat models", rows: [] };
  }

  const rated = candidates
    .map((model) => {
      const analysis = findAnalysis(model, bySlug);
      return {
        model,
        analysis,
        intelligence: intelligenceOf(analysis),
        providerPrice: directoryPrice(model),
        listPrice: analysisPrice(analysis),
      };
    })
    .filter((row) => row.intelligence !== undefined);

  const priceRatio =
    median(
      rated
        .filter((row) => row.providerPrice !== undefined && row.listPrice > 0)
        .map((row) => row.providerPrice / row.listPrice),
    ) ?? 1;
  for (const row of rated) {
    row.price =
      row.providerPrice ?? (row.listPrice === undefined ? undefined : row.listPrice * priceRatio);
  }

  const current = candidates.find((model) => model.id === currentId);

  if (rated.length === 0) {
    if (current) return { id: current.id, reason: "kept (no AA data)", rows: [] };
    const newest = newestModel(candidates);
    return { id: newest.id, reason: "newest (no AA data)", rows: [] };
  }

  const fallbackPrice = median(rated.map((row) => row.price).filter((p) => p !== undefined));
  const topIntelligence = Math.max(...rated.map((row) => row.intelligence));
  for (const row of rated) {
    const price = Math.max(row.price ?? fallbackPrice ?? MIN_BLENDED_PRICE, MIN_BLENDED_PRICE);
    row.eligible = row.intelligence >= topIntelligence - MAX_INTELLIGENCE_GAP;
    row.score = row.intelligence - PRICE_WEIGHT * Math.log2(price);
  }

  const ranked = rated
    .filter((row) => row.eligible)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.price ?? Infinity) - (b.price ?? Infinity) ||
        b.intelligence - a.intelligence,
    );
  const best = ranked[0];
  const currentRow = ranked.find((row) => row.model.id === currentId);
  const rows = [...rated].sort(
    (a, b) => Number(b.eligible) - Number(a.eligible) || b.score - a.score,
  );

  if (currentRow && currentRow !== best && currentRow.score >= best.score - KEEP_CURRENT_MARGIN) {
    return { id: currentRow.model.id, reason: "kept (close to best)", rows };
  }
  return { id: best.model.id, reason: "best value", rows };
}

function formatRow(row, chosenId) {
  const marker = row.model.id === chosenId ? "*" : " ";
  const price = row.price === undefined ? "?" : `$${row.price.toFixed(2)}`;
  const flag = row.eligible ? "" : " (too far below top)";
  return `   ${marker} ${row.model.id.padEnd(48)} iq ${row.intelligence.toFixed(1).padStart(5)}  ${price.padStart(8)}  score ${row.score.toFixed(1).padStart(6)}${flag}`;
}

async function main() {
  const existing = JSON.parse(fs.readFileSync(defaultsPath, "utf8"));
  const pinned = existing.pinned ?? {};
  const previous = existing.defaults ?? {};

  const [directory, aaModels] = await Promise.all([
    fetchJson(DIRECTORY_URL),
    loadArtificialAnalysisModels(),
  ]);
  const bySlug = indexArtificialAnalysis(aaModels);
  const providerIds = readRegistryProviderIds();

  const defaults = {};
  const changes = [];
  for (const providerId of providerIds) {
    if (pinned[providerId]) continue;
    const provider = directory[providerId];
    if (!provider) {
      if (previous[providerId]) defaults[providerId] = previous[providerId];
      continue;
    }

    const result = pickDefault(provider, previous[providerId], bySlug);
    if (!result.id) continue;
    defaults[providerId] = result.id;

    const changed = previous[providerId] !== result.id;
    if (changed) changes.push(`${providerId}: ${previous[providerId] ?? "(none)"} -> ${result.id}`);
    if (verbose || changed) {
      console.log(`${providerId}: ${result.id} [${result.reason}]`);
      const rows = verbose ? result.rows : result.rows.slice(0, 5);
      for (const row of rows) console.log(formatRow(row, result.id));
    }
  }

  console.log(`\n${Object.keys(defaults).length} defaults, ${changes.length} changed`);
  for (const change of changes) console.log(`  ${change}`);

  if (dryRun) return;
  const output = { pinned, defaults };
  fs.writeFileSync(defaultsPath, `${JSON.stringify(output, null, 2)}\n`);
  console.log(`\nWrote ${path.relative(rootDir, defaultsPath)}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
