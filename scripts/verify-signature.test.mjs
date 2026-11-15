import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const script = fileURLToPath(new URL("./verify-signature.mjs", import.meta.url));
const fixtures = new URL("./fixtures/marketplace-signature/", import.meta.url);
const registry = readFileSync(new URL("marketplace-registry.json", fixtures));
const signature = readFileSync(new URL("marketplace-registry.json.minisig", fixtures), "utf8");
const publicFile = readFileSync(new URL("test-key.pub", fixtures), "utf8");
const publicKey = publicFile.trim().split("\n").at(-1);
const temporaryRoot = fileURLToPath(new URL("../.scratch/marketplace-signature-tests/", import.meta.url));

function run(options = {}) {
  mkdirSync(temporaryRoot, { recursive: true });
  const directory = mkdtempSync(join(temporaryRoot, "libriox-signature-test-"));
  try {
    writeFileSync(join(directory, "registry.json"), options.registry ?? registry);
    if (!options.missingSignature) {
      writeFileSync(join(directory, "registry.json.sig"), options.signature ?? signature);
    }
    if (options.defaultKey !== undefined) {
      writeFileSync(join(directory, "marketplace.pub"), options.defaultKey);
    }
    writeFileSync(join(directory, "fixture.pub"), options.keyFile ?? publicFile);
    const environment = { ...process.env };
    delete environment.MARKETPLACE_PUBLIC_KEY;
    if (options.envKey !== undefined) environment.MARKETPLACE_PUBLIC_KEY = options.envKey;
    const result = spawnSync(process.execPath, [
      script, ...(options.args ?? ["--key", options.key ?? publicKey]),
    ], { cwd: directory, env: environment, encoding: "utf8", timeout: 10_000 });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function refused(options, reason) {
  const result = run(options);
  assert.equal(result.status, 1, `accepted invalid input: ${result.stdout}\n${result.stderr}`);
  assert.doesNotMatch(result.stdout, /signature verified/);
  assert.match(result.stderr, reason ?? /marketplace signature check failed/);
}

function changeLine(lineIndex, transform) {
  const lines = signature.trimEnd().split("\n");
  lines[lineIndex] = transform(lines[lineIndex]);
  return `${lines.join("\n")}\n`;
}

test("public fixture packets have the Rust minisign layout", { timeout: 120_000 }, () => {
  const keyPacket = Buffer.from(publicKey, "base64");
  const sigPacket = Buffer.from(signature.split("\n")[1], "base64");
  assert.equal(keyPacket.length, 42);
  assert.equal(keyPacket.subarray(0, 2).toString(), "Ed");
  assert.equal(sigPacket.length, 74);
  assert.equal(sigPacket.subarray(0, 2).toString(), "ED");
  assert.deepEqual(sigPacket.subarray(2, 10), keyPacket.subarray(2, 10));
});

for (const [name, encodedSignature] of [
  ["raw", signature],
  ["base64 wrapped", Buffer.from(signature).toString("base64")],
]) {
  test(`verifies real ${name} fixture with Node crypto`, { timeout: 120_000 }, () => {
    const result = run({ signature: encodedSignature });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /signature verified/);
  });
  test(`refuses a single changed registry byte with ${name} signature`, { timeout: 120_000 }, () => {
    const changed = Buffer.from(registry);
    changed[changed.indexOf("p")] ^= 32;
    refused({ registry: changed, signature: encodedSignature }, /does not match/);
  });
}

test("accepts a public key file, environment, and isolated default file", () => {
  for (const options of [
    { key: "fixture.pub" },
    { args: [], envKey: publicKey },
    { args: [], defaultKey: publicFile },
  ]) assert.equal(run(options).status, 0);
});

test("explicit key takes priority over environment and default file", () => {
  assert.equal(run({ envKey: "invalid", defaultKey: "invalid" }).status, 0);
});

test("equivalent JSON still needs a new signature", () => {
  const equivalent = '{ "plugins": [] }\n';
  assert.deepEqual(JSON.parse(equivalent), JSON.parse(registry.toString()));
  assert.notDeepEqual(Buffer.from(equivalent), registry);
  refused({ registry: equivalent }, /does not match/);
});

test("refuses changed trusted comment and global signature", () => {
  refused({ signature: changeLine(2, (line) => line.replace("1793861834", "1793861835")) }, /trusted comment/);
  refused({ signature: changeLine(3, (line) => {
    const bytes = Buffer.from(line, "base64");
    bytes[0] ^= 1;
    return bytes.toString("base64");
  }) }, /trusted comment/);
});

test("refuses a changed main signature with correct algorithm and key id", () => {
  refused({ signature: changeLine(1, (line) => {
    const bytes = Buffer.from(line, "base64");
    bytes[10] ^= 1;
    return bytes.toString("base64");
  }) }, /does not match/);
});

test("matching key id does not authorize a different public key", () => {
  const wrongKey = Buffer.from(publicKey, "base64");
  wrongKey[10] ^= 1;
  refused({ key: wrongKey.toString("base64") }, /does not match/);
});

test("refuses a different key id", () => {
  const wrongKey = Buffer.from(publicKey, "base64");
  wrongKey[2] ^= 1;
  refused({ key: wrongKey.toString("base64") }, /different key/);
});

test("empty and malformed keys fail closed", () => {
  for (const key of ["", "%%%", "AAAA", "Ed", " ", "/missing/key.pub"]) refused({ key });
  refused({ key: "fixture.pub", keyFile: "" });
  refused({ key: "fixture.pub", keyFile: "untrusted comment: no key\n" });
});

test("explicit empty key never falls back to environment or default file", () => {
  refused({ key: "", envKey: publicKey, defaultKey: publicFile }, /empty/);
  refused({ args: [], envKey: "", defaultKey: publicFile }, /empty/);
});

test("missing key, signature, and registry are refused", () => {
  refused({ args: [] }, /no marketplace public key/);
  refused({ missingSignature: true }, /missing.*not signed/);
  refused({ args: ["--key", publicKey, "--registry", "missing.json"] }, /cannot read/);
});

test("refuses legacy and unknown algorithm labels", () => {
  for (const label of ["Ed", "XX"]) {
    refused({ signature: changeLine(1, (line) => {
      const bytes = Buffer.from(line, "base64");
      bytes.write(label, 0, "ascii");
      return bytes.toString("base64");
    }) }, /unsupported signature algorithm/);
  }
});

test("refuses malformed signatures and packet lengths", () => {
  for (const invalid of ["", "%%%", "AAAA", signature.split("\n").slice(0, 3).join("\n"),
    changeLine(1, () => "AAAA"), changeLine(3, () => "AAAA"),
    changeLine(1, (line) => `!${line}`)]) refused({ signature: invalid });
});

test("CLI rejects unknown flags, positional arguments and missing values", () => {
  for (const args of [["--unknown", "x"], ["registry.json"], ["--key"],
    ["--registry"], ["--signature"], ["--key", publicKey, "extra"]]) refused({ args });
});

test("refuses excess base64 padding in the public key", () => {
  refused({ key: `${publicKey}=` });
});

test("refuses excess base64 padding in the signature packet", () => {
  refused({ signature: changeLine(1, (line) => `${line}=`) });
});

test("refuses nonzero base64 pad bits in the signature packet", () => {
  refused({ signature: changeLine(1, (line) => line.replace(/k=$/, "l=")) });
});

test("refuses trailing bytes masked by signature-line trimming", () => {
  refused({ signature: changeLine(2, (line) => `${line} `) });
});

test("refuses non-UTF8 bytes hidden by replacement decoding", () => {
  const corrupt = Buffer.concat([Buffer.from("untrusted comment: "), Buffer.from([0xff]),
    Buffer.from(signature.slice(signature.indexOf("\n")))]);
  refused({ signature: corrupt.toString("base64") }, /not text|malformed|signature/);
});

test("refuses an altered trusted comment separator without discarding a byte", () => {
  for (const separator of ["X", "\t"]) {
    refused({ signature: changeLine(2, (line) =>
      line.replace("trusted comment: ", `trusted comment:${separator}`)) });
  }
});

test("refuses non-UTF8 bytes in a raw signature file", () => {
  const corrupt = Buffer.concat([Buffer.from("untrusted comment: "), Buffer.from([0xff]),
    Buffer.from(signature.slice(signature.indexOf("\n")))]);
  refused({ signature: corrupt }, /not text|malformed|signature/);
});
