import type {
  PluginModule, PluginManifest, PluginVoiceProvider, PluginSpeechError,
  PluginSpeechErrorCode, PluginDomainEvent, PluginBook, PluginAnnotation,
} from "../../types/plugin-api";

export const manifest: PluginManifest = {
  id: "speech-example", name: "Speech example", version: "1.0.0",
  minApiVersion: "1.2.0", permissions: ["service:tts"],
};
const codes: Record<PluginSpeechErrorCode, true> = {
  transient: true, unit_failed: true, quota_exhausted: true,
  not_entitled: true, auth_failed: true,
};
void codes;
export const quotaError: PluginSpeechError = Object.assign(new Error("Allowance used"), {
  code: "quota_exhausted" as const, resetsAt: "2030-01-01T00:00:00Z",
});
const plugin: PluginModule = {
  async activate(ctx) {
    const speech = ctx.speech;
    if (!speech) return;
    const voices = await speech.listHostedVoices();
    const provider: PluginVoiceProvider = {
      id: "hosted", label: "Hosted speech",
      listVoices: () => voices.map(v => ({ id: v.id, label: v.label, languages: [v.language] })),
      synthesize: ({ text, voiceId, language }) =>
        speech.synthesizeHosted({ text, voiceId, language: language ?? "en" }),
    };
    ctx.audio.registerVoiceProvider(provider);
    ctx.shelf?.on("book.progressed", event => {
      const position: string = event.payload.locator;
      void position;
    });
  },
};
export default plugin;

// Read models discriminate annotations and preserve canonical nullability.
export function describe(book: PluginBook, annotation: PluginAnnotation): string {
  const collection: string | null = book.collectionId;
  void collection;
  return annotation.kind === "note" ? annotation.body : annotation.text;
}
export function importName(event: PluginDomainEvent<"book.imported">): string {
  return event.payload.fileName;
}
