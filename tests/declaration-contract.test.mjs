import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const declaration = new URL("../types/plugin-api.d.ts", import.meta.url).pathname;
const text = readFileSync(declaration, "utf8");
const ast = ts.createSourceFile(declaration, text, ts.ScriptTarget.Latest, true);

test("standalone declaration has only types and the three sync preservation boundaries", () => {
  for (const statement of ast.statements) {
    const emptyExportMarker = ts.isExportDeclaration(statement) &&
      !statement.moduleSpecifier && statement.exportClause &&
      ts.isNamedExports(statement.exportClause) && statement.exportClause.elements.length === 0;
    assert.ok(ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement) || emptyExportMarker,
      `Unexpected statement kind: ${ts.SyntaxKind[statement.kind]}`);
  }
  for (const anchor of ["/**\n * MIRROR", "// ─── Permissions", "// ─── Events",
    "/** Everything library management emits", "// ─── Read models", "// ─── Domain APIs"]) {
    assert.ok(text.includes(anchor), `Missing sync anchor: ${anchor}`);
  }
  assert.ok(text.includes("host implements 1.2.0"));
  assert.doesNotMatch(text, /reader:modes|PluginReaderMode|sessionToken|DomainEventEnvelope|HlcStamp/);
  assert.doesNotMatch(text, /(?:from\s*|import\s*\()?["']@libriox\//);
});

test("compiler exports exactly the explicitly public declarations", () => {
  const program = ts.createProgram([declaration], { noEmit: true, types: [] });
  const checker = program.getTypeChecker();
  const module = checker.getSymbolAtLocation(program.getSourceFile(declaration));
  const actual = checker.getExportsOfModule(module).map(symbol => symbol.name).sort();
  const expected = ast.statements.filter(statement =>
    (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) &&
    statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.ExportKeyword)
  ).map(statement => statement.name.text).sort();
  assert.deepEqual(actual, expected);
});

function diagnostics(snippet) {
  const filename = new URL("./types/__contract_probe.ts", import.meta.url).pathname;
  const options = { strict: true, noEmit: true, skipLibCheck: false,
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, types: [] };
  const host = ts.createCompilerHost(options);
  const originalRead = host.readFile.bind(host);
  const originalExists = host.fileExists.bind(host);
  host.readFile = file => file === filename ? snippet : originalRead(file);
  host.fileExists = file => file === filename || originalExists(file);
  return ts.getPreEmitDiagnostics(ts.createProgram([filename], options, host));
}

for (const [helper, diagnosticCode] of [["Id", 2459], ["DomainEventPayloadMap", 2459], ["ReadingState", 2724]]) {
  test(`compiler rejects import of internal helper ${helper}`, () => {
    const errors = diagnostics(`import type { ${helper} } from "../../types/plugin-api";`);
    assert.deepEqual(errors.map(error => error.code), [diagnosticCode]);
  });
}

const preamble = 'import type * as API from "../../types/plugin-api";\n';
test("compiler accepts the public hosted speech request", () => {
  assert.deepEqual(diagnostics(preamble + `
    declare const ctx: API.PluginContext;
    const bytes: Promise<Uint8Array> | undefined = ctx.speech?.synthesizeHosted({
      text: "Example", voiceId: "en", language: "en"
    });
  `), []);
});

test("compiler accepts a localized manifest name and a hosted-speech option marker", () => {
  const messages = errors => errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n"));
  assert.deepEqual(messages(diagnostics(preamble + `
    const localized: API.PluginManifest = {
      id: "demo", version: "1.0.0",
      name: { default: "Read Aloud Voices", translations: { "zh-Hans": "文本朗读语音" } },
      description: { default: "Voices" },
    };
    const plain: API.PluginManifest = { id: "demo", name: "Demo", version: "1.0.0", description: "Plain" };
    const option: API.PluginSelectOption = { value: "plus", label: "Plus", requiresHosted: "tts" };
  `)), []);
});

for (const [name, snippet, code] of [
  ["reserved permission", 'const permission: API.PluginPermission = "reader:modes";', 2322],
  ["reserved reader registration", 'declare const ctx: API.PluginContext; ctx.reader.modes;', 2339],
  ["host session token", 'declare const ctx: API.PluginContext; ctx.sessionToken;', 2339],
  ["host token in speech request", `declare const ctx: API.PluginContext;
    ctx.speech?.synthesizeHosted({text:"x", voiceId:"v", language:"en", sessionToken:"private"});`, 2353],
  ["unknown error code", 'const code: API.PluginSpeechErrorCode = "unknown";', 2322],
  ["missing speech voice", 'declare const ctx: API.PluginContext; ctx.speech?.synthesizeHosted({ text: "x", language: "en" });', 2345],
  ["incorrect event payload", 'const event: API.PluginDomainEvent<"book.timeRecorded">["payload"] = { bookId:"b", ms:"wrong", atEpochMs:0, localDay:"2030-01-01", localHour:0 };', 2322],
  ["persistence envelope", 'declare const event: API.PluginDomainEvent; event.hlc;', 2339],
  ["unknown hosted service on an option", 'const option: API.PluginSelectOption = { value: "x", label: "X", requiresHosted: "ai" };', 2322],
  ["runtime API constant", 'type Version = API.PLUGIN_API_VERSION;', 2694],
]) {
  test(`compiler rejects ${name}`, () => {
    const errors = diagnostics(preamble + snippet);
    assert.deepEqual(errors.map(d => d.code), [code], errors.map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")).join("\n"));
  });
}
