#!/usr/bin/env node
/**
 * 市场索引发布前验签：registry.json 必须与对其**精确字节**的
 * registry.json.sig（minisign detached 签名）成对交付。
 *
 * 验的是字节而不是语义：索引被重排或重序列化后，旧签名必须失效并重签。
 * 算法与客户端 Rust 侧（apps/desktop/src-tauri/src/marketplace_signature.rs，
 * minisign-verify crate，allow_legacy = false）一致，并已对照客户端自己的
 * 有效 fixture 逐字节核实：
 *   - 签名行 base64 解码 = 算法(2) + key id(8) + Ed25519 签名(64)
 *   - 主签名 = Ed25519(BLAKE2b-512(registry 字节))
 *   - 全局签名 = Ed25519(主签名 64 字节 || trusted comment 内容)
 *   - 只接受当前 minisign / `tauri signer` 写出的算法标签（"ED"），
 *     其他标签（含 legacy）一律拒绝，与客户端 allow_legacy=false 同向。
 *   - 签名支持 raw minisign 文本与整体 base64 包装两种形态（同客户端
 *     decode_signature）。
 *
 * 公钥是公开信息：正式 key 提交为仓库根的 marketplace.pub，或用
 * MARKETPLACE_PUBLIC_KEY 环境变量 / --key 显式给出；私钥只存在于发布
 * 环境，绝不进本仓库。当前 key 或签名缺失时本检查失败（预期红）——
 * 这正是发布门禁的用途，不能为了让 CI 变绿而跳过。
 *
 * 用法（默认在仓库根执行）：
 *   node scripts/verify-signature.mjs \
 *     [--registry <path>] [--signature <path>] [--key <path 或 RW… base64>]
 */
import { readFileSync, existsSync } from "node:fs";
import crypto from "node:crypto";

const fail = (message) => {
  console.error(`marketplace signature check failed: ${message}`);
  process.exit(1);
};

// ─── 参数 ────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const out = { registry: "registry.json", signature: "registry.json.sig", key: null };
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    if (!flag.startsWith("--") || i + 1 >= argv.length) {
      fail(`unexpected arguments: ${argv.join(" ")} (usage: --registry/--signature/--key <value>)`);
    }
    if (flag === "--registry") out.registry = argv[i + 1];
    else if (flag === "--signature") out.signature = argv[i + 1];
    else if (flag === "--key") out.key = argv[i + 1];
    else fail(`unknown flag: ${flag}`);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));

// ─── 公钥 ────────────────────────────────────────────────────────────────────

// Buffer.from(…, "base64") 对非法字符、多余 padding、非零 pad bits 都很宽容；
// 严格校验：先正则，再重编码比对，凡 Node 会“修好”的编码一律拒绝。
const BASE64_STRICT = /^[A-Za-z0-9+/]+={0,2}$/;
const PUB_FILE = "marketplace.pub";

/** 严格 base64：非法字符、多余 padding、非零 pad bits、内嵌空白都拒绝。 */
function strictBase64(text) {
  if (!BASE64_STRICT.test(text)) return null;
  const decoded = Buffer.from(text, "base64");
  return decoded.toString("base64") === text ? decoded : null;
}

/** 严格 UTF-8：非法字节直接失败，不用替代字符掩盖它们。 */
function strictUtf8(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    fail("registry signature is not valid UTF-8 text");
  }
}

/** key 输入：路径（.pub 文件或纯 base64 文件）或 RW… base64 字符串。 */
function resolveKeySource() {
  // 空字符串是显式输入：要报“key 为空”，不能静默落到别的来源。
  if (args.key !== null) return args.key;
  if (process.env.MARKETPLACE_PUBLIC_KEY !== undefined) {
    return process.env.MARKETPLACE_PUBLIC_KEY;
  }
  if (existsSync(PUB_FILE)) return PUB_FILE;
  return null;
}

function extractPublicKeyString(source) {
  // 存在的路径按文件读（minisign .pub 或只含 base64 行的文件）；
  // 不存在则视为 key 字符串本身。
  if (existsSync(source)) source = readFileSync(source, "utf8");
  const line = source
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length > 0 && BASE64_STRICT.test(l));
  return line ?? "";
}

/** minisign 公钥行 → { keyId, ed25519 }，逐项校验形状。 */
function parsePublicKey(keyString) {
  if (keyString === "") fail("the marketplace public key is empty");
  const decoded = strictBase64(keyString);
  if (decoded === null) {
    fail("the marketplace public key is not a canonical minisign base64 key (RW…)");
  }
  if (decoded.length !== 42 || decoded.subarray(0, 2).toString("latin1") !== "Ed") {
    fail("the marketplace public key is malformed: expected Ed + key id + 32-byte key");
  }
  return { keyId: decoded.subarray(2, 10), key: decoded.subarray(10) };
}

// Ed25519 公钥包成 SPKI DER，让 node:crypto 直接验证（无第三方依赖）。
function ed25519PublicKey(rawKey) {
  const spki = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), rawKey]);
  return crypto.createPublicKey({ key: spki, format: "der", type: "spki" });
}

const keySource = resolveKeySource();
if (keySource === null) {
  fail(
    "no marketplace public key configured — commit marketplace.pub, or set " +
      "MARKETPLACE_PUBLIC_KEY / --key (the public half only; the private key " +
      "never enters this repo)",
  );
}
const publicKey = parsePublicKey(extractPublicKeyString(keySource));
const publicKeyObject = ed25519PublicKey(publicKey.key);

// ─── 签名文件 ────────────────────────────────────────────────────────────────

if (!existsSync(args.signature)) {
  fail(`${args.signature} is missing — the registry index is not signed`);
}
const signatureText = strictUtf8(readFileSync(args.signature));

/** 与客户端 decode_signature 一致：raw minisign 文本，或整体 base64 包装。
 *  这里只做“形态”探测；后续逐行解析不再 trim，任何被 trim 抹掉的尾随
 *  字节都必须导致失败，而不是被当作合法输入。 */
function decodeSignatureText(text) {
  const trimmed = text.trim();
  if (trimmed.startsWith("untrusted comment:")) return text;
  const wrapped = strictBase64(trimmed);
  if (wrapped === null) {
    fail("registry signature is neither minisign text nor canonical base64");
  }
  const inner = strictUtf8(wrapped);
  if (!inner.startsWith("untrusted comment:")) {
    fail("registry signature is not text");
  }
  return inner;
}

// 逐行解析不 trim：行内尾随空格会让 base64/形状校验失败，被签名保护的
// trusted comment 尾随字节则会让全局签名验不过去 —— 都是失败而不是被归一化。
let sigLines = decodeSignatureText(signatureText).split(/\r?\n/);
// 仅容忍结尾单个换行；多余的空行或行内空白都不是合法 minisign 产物。
if (sigLines.length > 0 && sigLines[sigLines.length - 1] === "") sigLines.pop();

const trustedCommentPrefix = "trusted comment: ";
if (sigLines.length !== 4 || !sigLines[2].startsWith(trustedCommentPrefix)) {
  fail("registry signature is malformed: expected 4 lines (comment, signature, trusted comment, global signature)");
}

const sigDecoded = strictBase64(sigLines[1]);
if (sigDecoded === null) {
  fail("registry signature is malformed: the signature line is not canonical base64");
}
if (sigDecoded.length !== 74) {
  fail(`registry signature is malformed: expected 74 bytes, got ${sigDecoded.length}`);
}
const sigAlg = sigDecoded.subarray(0, 2).toString("latin1");
if (sigAlg !== "ED") {
  // 与客户端 allow_legacy = false 同向：只认当前 minisign / tauri signer
  // 的算法标签，legacy 或未知算法一律拒绝。
  fail(`unsupported signature algorithm "${sigAlg}" — only current minisign signatures are accepted`);
}
const sigKeyId = sigDecoded.subarray(2, 10);
const mainSig = sigDecoded.subarray(10);
if (!sigKeyId.equals(publicKey.keyId)) {
  fail("signature was made with a different key than the configured marketplace key");
}
const globalSig = strictBase64(sigLines[3]);
if (globalSig === null) {
  fail("registry signature is malformed: the global signature line is not canonical base64");
}
if (globalSig.length !== 64) {
  fail(`global signature is malformed: expected 64 bytes, got ${globalSig.length}`);
}

// ─── 验证原始字节 ────────────────────────────────────────────────────────────

let registryBytes;
try {
  registryBytes = readFileSync(args.registry);
} catch (error) {
  fail(`cannot read ${args.registry}: ${error.message}`);
}

// 主签名：Ed25519 over BLAKE2b-512(registry 精确字节)。
const prehash = crypto.createHash("blake2b512").update(registryBytes).digest();
if (!crypto.verify(null, prehash, publicKeyObject, mainSig)) {
  fail(
    "registry.json does not match its signature — the index changed after " +
      "signing (even a semantically equal re-serialization must be re-signed)",
  );
}

// 全局签名：Ed25519 over (主签名 || trusted comment 内容)。真 minisign 会
// 验它，交付检查没有理由放松。
const trustedComment = sigLines[2].slice(trustedCommentPrefix.length);
const globalMessage = Buffer.concat([mainSig, Buffer.from(trustedComment, "utf8")]);
if (!crypto.verify(null, globalMessage, publicKeyObject, globalSig)) {
  fail("the trusted comment does not match its signature");
}

console.log(
  `${args.registry}: signature verified against ${args.signature} ` +
    `(key id ${publicKey.keyId.toString("hex")})`,
);
