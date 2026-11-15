import type { PluginModule, PluginVoiceProvider, PluginOcrProvider } from "../../types/plugin-api";

// API 1.0: synchronous voice listing; no optional voiceFor or hosted speech.
const voice10: PluginVoiceProvider = {
  id: "legacy-voice", label: "Legacy voice",
  listVoices: () => [{ id: "default", label: "Default" }],
  async synthesize({ text, voiceId }) {
    void text; void voiceId;
    return new ArrayBuffer(0);
  },
};

// API 1.1: async localized voices and language hint, encoded typed bytes.
const voice11: PluginVoiceProvider = {
  id: "localized-voice", label: { default: "Voice", translations: { "zh-Hans": "语音" } },
  async listVoices() { return [{ id: "zh", label: "中文", languages: ["zh"] }]; },
  voiceFor: language => language.startsWith("zh") ? "zh" : "en",
  async synthesize({ text, voiceId, language }) {
    void text; void voiceId; void language;
    return new Uint8Array();
  },
};
const ocr11: PluginOcrProvider = {
  id: "legacy-ocr", label: "OCR", version: "1.0.0", runsOnDevice: true,
  async recognize({ image, width, height, languages }) {
    void image; void width; void height; void languages;
    return { lines: [{ text: "Example", box: { x1: 0, y1: 0, x2: 1, y2: 1 } }] };
  },
};
const plugin: PluginModule = {
  activate(ctx) {
    ctx.audio.registerVoiceProvider(voice10);
    ctx.audio.registerVoiceProvider(voice11);
    ctx.ocr.registerProvider(ocr11);
  },
};
export default plugin;
