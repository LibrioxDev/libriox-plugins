#!/usr/bin/env node
/**
 * 市场索引校验：registry.json 与 plugins/<id>/manifest.json 必须自洽。
 * CI 与本地跑的是同一份，PR 合进来之前就该全绿。
 *
 * 校验的东西刻意与应用侧的 manifest 解析保持一致（见 LibrioX 的
 * plugins/lib/manifest.ts）：索引只是声明，清单才是权威，两者对不上
 * 应用会在安装时拒绝——那时候才发现就太晚了。
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PERMISSIONS = new Set([
  "reader:modes",
  "ui:themes",
  "shelf:read",
  "shelf:write",
  "annotations:read",
  "annotations:write",
  "conversations:read",
  "agent:tools",
  "service:network",
  "service:llm",
  "service:clipboard",
]);

const ID = /^[a-z0-9-]{1,64}$/;
const VERSION = /^\d+(\.\d+)*([-+].+)?$/;
/** 入口与附加文件都必须是普通相对文件名，不许 .. 或绝对路径。 */
const PLAIN_FILE = /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/;

const errors = [];
const fail = (message) => errors.push(message);

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(`${path}: 不是合法 JSON —— ${error.message}`);
    return null;
  }
}

const registry = readJson("registry.json");
if (registry && !Array.isArray(registry.plugins)) {
  fail("registry.json 里没有 plugins 数组");
}

const listed = new Set();
for (const [index, entry] of (registry?.plugins ?? []).entries()) {
  const where = `registry.json plugins[${index}]`;
  if (typeof entry?.id !== "string" || !ID.test(entry.id)) {
    fail(`${where}: id 必须是小写字母/数字/连字符，且不超过 64 字符`);
    continue;
  }
  const { id } = entry;
  if (listed.has(id)) fail(`${where}: id "${id}" 重复`);
  listed.add(id);

  for (const field of ["name", "version"]) {
    if (typeof entry[field] !== "string" || entry[field].trim() === "") {
      fail(`${where}: ${field} 必填`);
    }
  }
  if (typeof entry.version === "string" && !VERSION.test(entry.version)) {
    fail(`${where}: version "${entry.version}" 不是版本号`);
  }
  for (const permission of entry.permissions ?? []) {
    if (!PERMISSIONS.has(permission)) {
      fail(`${where}: 未知权限 "${permission}"`);
    }
  }

  const dir = join("plugins", id);
  const manifestPath = join(dir, "manifest.json");
  if (!existsSync(manifestPath)) {
    fail(`${where}: 缺少 ${manifestPath}`);
    continue;
  }
  const manifest = readJson(manifestPath);
  if (!manifest) continue;

  if (manifest.id !== id) {
    fail(`${manifestPath}: id "${manifest.id}" 与索引里的 "${id}" 不一致`);
  }
  if (manifest.version !== entry.version) {
    fail(
      `${manifestPath}: version "${manifest.version}" 与索引里的 "${entry.version}" 不一致`,
    );
  }
  for (const permission of manifest.permissions ?? []) {
    if (!PERMISSIONS.has(permission)) {
      fail(`${manifestPath}: 未知权限 "${permission}"`);
    }
  }
  const declared = [...(manifest.permissions ?? [])].sort();
  const claimed = [...(entry.permissions ?? [])].sort();
  if (declared.join(",") !== claimed.join(",")) {
    fail(
      `${manifestPath}: 权限与索引不一致（清单 [${declared}] vs 索引 [${claimed}]）`,
    );
  }

  // 应用安装时会下载 main 与索引里列出的 files，缺一个就装成半截。
  const main = manifest.main ?? "main.js";
  for (const file of new Set([main, ...(entry.files ?? [])])) {
    if (!PLAIN_FILE.test(file)) {
      fail(`${manifestPath}: 文件名 "${file}" 不是普通相对路径`);
      continue;
    }
    if (!existsSync(join(dir, file))) fail(`${dir}: 缺少 ${file}`);
  }
}

// 目录里躺着但没进索引的插件，市场根本看不见——多半是漏改索引。
if (existsSync("plugins")) {
  for (const name of readdirSync("plugins", { withFileTypes: true })) {
    if (name.isDirectory() && !listed.has(name.name)) {
      fail(`plugins/${name.name}/ 没有出现在 registry.json 里`);
    }
  }
}

if (errors.length > 0) {
  console.error(`校验未通过（${errors.length} 项）：`);
  for (const message of errors) console.error(`  - ${message}`);
  process.exit(1);
}
console.log(`校验通过：${listed.size} 个插件。`);
