/**
 * MIRROR of the public LibrioX plugin contract (API 1.2.0).
 * Type-only: import with `import type`; this file provides no runtime module.
 * The host contract is authoritative. See README.md for the source map and sync policy.
 */

// Explicit exports keep unmarked helper declarations private in this .d.ts.
export {};

// ─── Core vocabulary ─────────────────────────────────────────────────────────

// Source: packages/core/src/entities.ts#Id
// Core domain entities for the local-first reading model.
// These are plain, platform-agnostic types — no React, no storage, no I/O.
// Field names and nullability are kept in lock-step with docs/sqlite-schema.sql
// (the authoritative DDL) and the event payloads in events.ts.

type Id = string;

// Source: packages/core/src/entities.ts#IsoDate
/** ISO-8601 timestamp string (UTC). */
type IsoDate = string;

// Source: packages/core/src/entities.ts#BookFormat
/**
 * "virtual" marks a plugin-provided book: no imported file, content served by
 * a registered content provider at open time.
 */
export type BookFormat =
  | "epub"
  | "mobi"
  | "azw3"
  | "fb2"
  | "cbz"
  | "cbr"
  | "txt"
  | "html"
  | "pdf"
  | "virtual";

// Source: packages/core/src/entities.ts#CoverStatus
/** Cover-extraction outcome; replaces the old coverChecked + coverUrl pair. */
type CoverStatus = "unchecked" | "ready" | "none" | "failed";

// Source: packages/core/src/entities.ts#ReadingStatus
export type ReadingStatus = "unread" | "reading" | "finished";

// Source: packages/core/src/entities.ts#HighlightColor
export type HighlightColor = "yellow" | "green" | "blue" | "pink";

// Source: packages/core/src/entities.ts#HighlightStyle
export type HighlightStyle = "highlight" | "underline";

// Source: packages/core/src/entities.ts#MemoryFeedbackSignal
/** Explicit user feedback on a long-term memory. */
type MemoryFeedbackSignal = "pin" | "correct" | "reject";

// Source: packages/core/src/entities.ts#EventOrigin
/**
 * Which software actor produced an event, orthogonal to `actorId` (operator
 * identity). "user" = a direct user action through the app UI; "agent" = the
 * reading agent's runtime; "system" = background machinery (cover extraction,
 * migrations); "plugin:<id>" = a plugin write through the plugin data API.
 */
export type EventOrigin = "user" | "agent" | "system" | `plugin:${string}`;

// Source: packages/core/src/entities.ts#DictionaryEntrySnapshot
/**
 * Snapshot of a dictionary entry as produced by the dictionary service. Structurally
 * mirrors the dictionary feature's entry shape — the log must stay
 * self-contained, so the payload carries the full snapshot instead of a
 * reference into a rebuildable cache.
 */
export interface DictionaryEntrySnapshot {
  headword: string;
  pronunciation?: string;
  senses: { partOfSpeech: string; definition: string; examples: string[] }[];
  etymology?: string;
  contextualMeaning?: string;
}

// Source: packages/core/src/entities.ts#CreatorRole
/**
 * How someone is credited on a book. Normalized from the MARC relator codes
 * EPUB uses (`aut`/`trl`/`edt`); a credit whose role is stated but unrecognized
 * stays `contributor` rather than being guessed into a specific one.
 */
type CreatorRole = "author" | "translator" | "editor" | "contributor";

// Source: packages/core/src/entities.ts#BookCreator
interface BookCreator {
  name: string;
  role: CreatorRole;
}

// Source: packages/core/src/entities.ts#BookBibliographicMetadata
/**
 * The bibliographic long tail. Every field is optional — most files supply
 * almost none of it — and nothing filters on these yet, so they travel as one
 * object rather than as columns. Promote a field to its own column when a query
 * needs it.
 */
interface BookBibliographicMetadata {
  publisher?: string;
  /** `dc:date` verbatim; often just a year, so it is not coerced to a date. */
  publishedDate?: string;
  /** BCP-47 where the file supplies it (e.g. `zh-CN`). */
  language?: string;
  isbn?: string;
  series?: string;
  seriesIndex?: number;
}

// Source: packages/core/src/entities.ts#KnowledgeKind
type KnowledgeKind =
  | "excerpt"
  | "summary"
  | "explanation"
  | "card"
  | "judgement"
  | "example"
  | "other";

// Source: packages/core/src/entities.ts#TextQuoteSelector
/** Text-quote selector (Locator v1 §3.1); prefix/suffix ≤ 64 Unicode scalars. */
interface TextQuoteSelector {
  exact: string;
  prefix?: string;
  suffix?: string;
}

// Source: packages/core/src/entities.ts#TextPositionSelector
interface TextPositionSelector {
  start: number;
  end: number;
}

// Source: packages/core/src/entities.ts#NormalizedRect
interface NormalizedRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

// Source: packages/core/src/entities.ts#Locator
/**
 * Versioned, re-anchorable reference position (Locator v1, 专题2 §3.1). One
 * shape for reading progress, annotations, and knowledge evidence. Pixel
 * coordinates are never persisted; PDF rects are normalized to [0,1].
 */
interface Locator {
  version: 1;
  docType: BookFormat;
  href?: string;
  chapterIndex?: number;
  spineIndex?: number;
  tocPath?: string[];
  progression?: number;
  cfi?: string;
  /** @deprecated Read-only migration alias; new writes use `cfi`. */
  epubCfi?: string;
  pdf?: {
    /** 1-based page number. */
    page: number;
    charStart?: number;
    charEnd?: number;
    rects?: NormalizedRect[];
  } | null;
  textPosition?: TextPositionSelector;
  textQuote?: TextQuoteSelector;
}

// Source: packages/core/src/entities.ts#KnowledgeEvidence
/**
 * One original-text citation. The stable, portable triple is
 * `bookId + locator + excerptHash` — never a private annotation id (专题2 §3.2).
 */
interface KnowledgeEvidence {
  evidenceId: Id;
  bookId: Id;
  locator: Locator;
  excerpt: string;
  /** `sha256:<lowercase-hex>` over the NFC/LF-normalized excerpt (专题2 §3.2). */
  excerptHash: string;
  /** Optional provenance hint; does not replace the citation triple. */
  sourceHighlightId?: Id;
  sourceNoteId?: Id;
  /** Display order within the knowledge object. */
  ordinal: number;
}

// Source: packages/core/src/entities.ts#KnowledgeModelMeta
/**
 * Generation provenance for an AI-produced knowledge version. Never carries
 * credentials or the full hidden system prompt (专题2 §6.2).
 */
interface KnowledgeModelMeta {
  provider: string;
  modelId: string;
  promptTemplateVersion?: string;
  parameters?: Record<string, unknown>;
  generatedAt?: IsoDate;
}

// Source: packages/core/src/entities.ts#TagTargetType
// --- Tags (cross-cutting; 标签体系与集合组织 PRD) --------------------------
// The one many-to-many classification axis. Collections stay single-membership
// folders ("where does this book live"); tags answer "what is this about" and
// reach every annotatable object, not just books.

/** Everything a tag can be attached to. */
type TagTargetType =
  | "book"
  | "highlight"
  | "note"
  | "knowledge_item"
  | "ask";

// Source: packages/core/src/entities.ts#TaggingLayer
/**
 * Who proposed a tagging. Deliberately the same two words as `KnowledgeLayer`:
 * an AI-proposed tagging and the personal one a user confirms it into are two
 * separate rows, never one row changing hands (PRD 决策 C).
 */
type TaggingLayer = "personal" | "ai_suggestion";

// Source: packages/core/src/entities.ts#TaggingStatus
/**
 * Tagging lifecycle. `personal` taggings are always `active`; `ai_suggestion`
 * ones walk the knowledge model's existing vocabulary
 * (`pending | edited | confirmed | rejected | expired`) rather than a second
 * state machine invented for tags.
 */
type TaggingStatus =
  | "active"
  | "pending"
  | "edited"
  | "confirmed"
  | "rejected"
  | "expired";

// Source: packages/core/src/entities.ts#TagColor
/** One color per number key, so 1–9 can each carry a distinct swatch. */
type TagColor =
  | "gray"
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "teal"
  | "blue"
  | "purple"
  | "pink";

// ─── Permissions ─────────────────────────────────────────────────────────────

/**
 * Permission domains a manifest may declare (docs/plugin-system.md §4).
 *
 * - `<domain>:read` / `<domain>:write` — data access per domain; write
 *   implies the domain's read surface. `shelf` covers the whole of library
 *   management: books (incl. content reads), collections, and reading stats.
 * - `ui:themes` — declare app/reader themes and bundled fonts in the
 *   manifest. The only UI contribution that needs a permission: unlike
 *   actions and commands it has visual authority over the whole app, so the
 *   install consent must surface it.
 * - `agent:tools` — register tools on the reading agent.
 * - `service:*` — platform and AI services (network, one-shot LLM,
 *   clipboard, hosted text-to-speech).
 *
 * Namespaced storage, UI contributions, session events, and ambient reader
 * control are not permissions — every plugin has them.
 */
export type PluginPermission =
  | "ui:themes"
  | "shelf:read"
  | "shelf:write"
  | "annotations:read"
  | "annotations:write"
  | "conversations:read"
  | "agent:tools"
  | "service:network"
  | "service:llm"
  | "service:clipboard"
  | "service:tts";

// ─── Manifest ────────────────────────────────────────────────────────────────

export type PluginManifest = {
  /** Directory name and namespace: lowercase, digits, hyphens. */
  id: string;
  /**
   * Display name. A plain string, or a localized bundle resolved against the
   * app language (same shape and resolution as field labels). The bundle's
   * `default` must be non-empty; `translations` keys must be app locales.
   */
  name: PluginText;
  version: string;
  /** Short description; a plain string or a localized bundle, like `name`. */
  description?: PluginText;
  author?: string;
  /**
   * Lowest plugin API version the plugin works against, e.g. "1.0.0" — this
   * host implements 1.2.0. It is the binding constraint: a plugin asking
   * for more than the host implements is refused at activation, and the
   * marketplace refuses it before install.
   */
  minApiVersion?: string;
  /**
   * Lowest app version the plugin supports, e.g. "0.3.0". Advisory and
   * optional — prefer `minApiVersion`, which does not move with the release
   * line. An unreadable value here never blocks activation.
   */
  minAppVersion?: string;
  permissions?: PluginPermission[];
  /** Entry module relative to the plugin folder. Defaults to "main.js". */
  main?: string;
  /**
   * Declarative settings: rendered by the app from the Plugins panel; edits
   * write through as one object under the plugin's storage key `settings`
   * (read with `ctx.storage.get("settings")`).
   */
  settings?: PluginFormField[];
  /**
   * Declarative schedules (shown at install and in the Plugins panel). The
   * host runs each one AT LEAST every `everyMinutes` while the app is open,
   * with a catch-up run at launch when overdue — never an exact-time
   * guarantee, and nothing runs while the app is closed. The plugin binds
   * the actual work at activate() via `ctx.schedule.on(id, run)`.
   */
  schedules?: PluginScheduleDeclaration[];
  /**
   * Declarative themes (`ui:themes`). Registered while the plugin is enabled;
   * they appear alongside the built-in choices in Settings → Appearance
   * (app part) and the reader's page-color control (reader part), and apply
   * only when the user selects them. Purely data — the host generates and
   * injects all CSS.
   */
  themes?: PluginThemeContribution[];
  /**
   * Font faces bundled with the plugin (`ui:themes`), served from the plugin
   * folder. Each becomes a `plugin:<pluginId>:<fontId>` entry in the reader's
   * font picker; a theme's typography defaults may reference its own fonts
   * as `plugin:<fontId>`.
   */
  fonts?: PluginFontContribution[];
};

// ─── Voice providers (read-aloud) ────────────────────────────────────────────

/** One selectable voice a provider offers. */
export type PluginVoice = {
  /** Unique within the provider. */
  id: string;
  label: PluginText;
  /** BCP-47 tags this voice speaks well — informational, shown in pickers. */
  languages?: string[];
};

/**
 * Why a speech call failed. A provider (or `ctx.speech`) rejects with a
 * `PluginSpeechError` so the host can react per cause instead of guessing:
 * - `transient` — retry later; the host may retry the same sentence.
 * - `unit_failed` — this one sentence cannot be synthesized; skip it.
 * - `quota_exhausted` — the allowance is used up until `resetsAt`.
 * - `not_entitled` — the account has no access to this voice service.
 * - `auth_failed` — the session or credentials are no longer valid.
 */
export type PluginSpeechErrorCode =
  | "transient"
  | "unit_failed"
  | "quota_exhausted"
  | "not_entitled"
  | "auth_failed";

export type PluginSpeechError = Error & {
  code: PluginSpeechErrorCode;
  /** ISO timestamp when a `quota_exhausted` allowance renews. */
  resetsAt?: string;
};

/**
 * A text-to-speech engine for the reader's read-aloud. The plugin only turns
 * text into ENCODED AUDIO BYTES (mp3/wav/ogg — anything the webview can
 * decode); the host owns playback, sentence pacing, prefetch, and the
 * follow-along highlight, and reports failures with a `PluginSpeechErrorCode`
 * (throw a `PluginSpeechError`). Voices are listed once at registration and
 * re-listed when the plugin's settings change.
 *
 * `voiceFor` lets the host ask which of the provider's voices to use for a
 * book language; `synthesize` receives that language as a hint.
 */
export type PluginVoiceProvider = {
  id: string;
  /** Provider name shown alongside its voices in the voice picker. */
  label: PluginText;
  listVoices(): PluginVoice[] | Promise<PluginVoice[]>;
  /** The voice id this provider would use for a BCP-47 language. */
  voiceFor?(language: string): string;
  synthesize(input: {
    text: string;
    voiceId: string;
    language?: string;
  }): Promise<ArrayBuffer | Uint8Array>;
};

/** A box in page-relative coordinates: both axes in [0,1], origin top-left. */
export type PluginOcrBox = { x1: number; y1: number; x2: number; y2: number };

export type PluginOcrLine = {
  text: string;
  box: PluginOcrBox;
  confidence?: number;
};

/**
 * An OCR engine for scanned PDF pages. The plugin only turns ONE page image
 * into recognized text lines with page-relative boxes; the host owns when to
 * run, caching, language choice, sanitizing the result, and the text layer
 * built from it. A failed call surfaces as an error — the host never falls
 * back to another engine on its own.
 */
export type PluginOcrProvider = {
  id: string;
  /** Engine name shown in the OCR engine picker. */
  label: PluginText;
  version: string;
  /** true = the image never leaves the device (settings shows "free, on-device"). */
  runsOnDevice: boolean;
  recognize(input: {
    /** Encoded page image bytes (PNG). */
    image: Uint8Array;
    width: number;
    height: number;
    /** e.g. ["zh-Hans", "en"]. */
    languages: string[];
  }): Promise<{ lines: PluginOcrLine[] }>;
};

// ─── Schedule declarations ───────────────────────────────────────────────────

export type PluginScheduleDeclaration = {
  /** Unique within the plugin: lowercase letters, digits, hyphens. */
  id: string;
  /** Shown at install time and in the Plugins panel. */
  label: string;
  /** Cadence in minutes, floored at 15. */
  everyMinutes: number;
};

// ─── Theme contributions (`ui:themes`) ───────────────────────────────────────

/**
 * Whether a theme reads as light or dark. Drives everything polarity-keyed in
 * the host: `color-scheme`, the dark token defaults an app theme inherits for
 * tokens it leaves unset, the `dark:` styling variant, and how the reader's
 * "auto" page color resolves while the theme is active.
 */
export type PluginThemePolarity = "light" | "dark";

/**
 * A color in one of the strict grammars the host accepts: `#rgb[a]` /
 * `#rrggbb[aa]` hex, or `rgb()` / `rgba()` / `hsl()` / `hsla()` with numeric
 * bodies only. Anything else — keywords, `var()`, `url()`, gradients — is
 * rejected at manifest validation. The grammar is the injection boundary:
 * these values end up inside host-generated stylesheets.
 */
export type PluginThemeColor = string;

/**
 * The app-chrome token vocabulary a theme may override. Every key is optional:
 * unset tokens keep the host's own values for the theme's polarity, so a
 * near-default theme only states its differences. This vocabulary is a
 * long-term contract (only ever extended, never renamed).
 */
export type PluginAppThemeTokens = {
  /** The app canvas. */
  paper?: PluginThemeColor;
  /** The warmer secondary canvas tint. */
  paperWarm?: PluginThemeColor;
  /** Hairline borders. */
  border?: PluginThemeColor;
  /** Primary text. */
  fg?: PluginThemeColor;
  /** Secondary text. */
  fgMuted?: PluginThemeColor;
  /** Tertiary/disabled text. */
  fgSubtle?: PluginThemeColor;
  /** Text on inverted (fg-colored) surfaces. */
  inverseFg?: PluginThemeColor;
  /** Raised surfaces: cards, dialogs, inputs. */
  surface?: PluginThemeColor;
  /** Quiet fills: hovers, wells, code spans. */
  fill?: PluginThemeColor;
  /** Stronger fills: active states, tracks. */
  fillStrong?: PluginThemeColor;
  /** Emphasized borders. */
  borderStrong?: PluginThemeColor;
  /** The main content surface behind panels. */
  mainSurface?: PluginThemeColor;
  /** Overlay scrollbar thumbs. */
  scrollbar?: PluginThemeColor;
};

/**
 * The six-color palette a reader theme paints book pages with — the same
 * vocabulary the built-in light/warm/dark page colors use. All six are
 * required: book pages have no polarity fallback to inherit from.
 */
export type PluginReaderPalette = {
  /** Page background. */
  bg: PluginThemeColor;
  /** Body text. */
  text: PluginThemeColor;
  /** Text selection background. */
  selection: PluginThemeColor;
  /** Rules and table borders. */
  rule: PluginThemeColor;
  /** Quiet fills (code blocks, inline code). */
  faint: PluginThemeColor;
  /** De-emphasized ink: link underlines, list markers, captions. */
  muted: PluginThemeColor;
};

export type PluginReaderFontSize =
  | "xx-small"
  | "x-small"
  | "small"
  | "medium"
  | "large"
  | "x-large"
  | "xx-large"
  | "xxx-large";
export type PluginReaderFontWeight = "light" | "regular" | "medium" | "bold";
export type PluginReaderLineSpacing = "compact" | "comfortable" | "relaxed";
export type PluginReaderParagraphSpacing = "tight" | "normal" | "loose";

/**
 * Typography a reader theme suggests. Applied as a one-shot preset when the
 * user SELECTS the theme — seeding the ordinary reader settings, which the
 * user can then adjust freely (re-selecting the theme re-applies). Never a
 * live constraint.
 *
 * `fontFamily` accepts `plugin:<fontId>` (a font this manifest declares),
 * `curated:<id>` (a host curated font), or `system:<family>`.
 */
export type PluginReaderTypographyDefaults = {
  fontFamily?: string;
  fontSize?: PluginReaderFontSize;
  fontWeight?: PluginReaderFontWeight;
  lineSpacing?: PluginReaderLineSpacing;
  paragraphSpacing?: PluginReaderParagraphSpacing;
};

/**
 * One named theme. The two mount points are independent and optional — a
 * theme may skin only the app chrome, only the book page, or both; each part
 * is offered only on the surface it targets.
 */
export type PluginThemeContribution = {
  /** Theme id within the plugin: lowercase, digits, hyphens. */
  id: string;
  /** Display name in the theme pickers. */
  name: PluginText;
  polarity: PluginThemePolarity;
  /** App-chrome token overrides (Settings → Appearance). */
  app?: PluginAppThemeTokens;
  /** Book-page palette and optional typography preset (reader page color). */
  reader?: {
    palette: PluginReaderPalette;
    typography?: PluginReaderTypographyDefaults;
  };
};

/**
 * One font face file inside the plugin folder. `path` is folder-relative
 * (forward slashes, `[A-Za-z0-9._-]` segments, no leading dots) and must end
 * in `.woff2`, `.woff`, `.ttf`, or `.otf`.
 */
export type PluginFontFile = {
  path: string;
  /** CSS numeric weight of this face. Defaults to 400. */
  weight?: number;
  /** Defaults to "normal". */
  style?: "normal" | "italic";
  /** Optional `unicode-range` for split/subset files. */
  unicodeRange?: string;
};

/**
 * A font bundled with the plugin. Its faces are served straight from the
 * plugin folder (no download step); the host writes the `@font-face` rules
 * and lists the family in the reader's font picker while the plugin is
 * enabled.
 */
export type PluginFontContribution = {
  /** Font id within the plugin: lowercase, digits, hyphens. */
  id: string;
  /** CSS font-family name; also the picker label. */
  family: string;
  /** Chooses the generic fallback stack appended after the family. */
  kind?: "sans" | "serif" | "cjk";
  files: PluginFontFile[];
};

/** Returned by every `register*`/`on` call; disposing removes the contribution. */
export type PluginDisposable = { dispose: () => void };

// ─── View vocabulary ─────────────────────────────────────────────────────────

export type PluginMarkdownView = {
  kind: "markdown";
  title?: string;
  markdown: string;
};

/** An app-rendered action. Plugins provide behavior and content, never UI. */
export type PluginAction = {
  id: string;
  label: string;
  /** Icon name from the curated Phosphor set. */
  icon?: string;
  variant?: "solid" | "outline" | "ghost" | "danger";
  run: () => PluginViewResult | Promise<PluginViewResult>;
};

export type PluginListAccessory =
  | { kind: "text"; text: string }
  | { kind: "tag"; text: string }
  | { kind: "icon"; icon: string; label?: string };

export type PluginListItem = {
  id: string;
  title: string;
  subtitle?: string;
  /** ISO timestamp used by the host timeline, never formatted by the plugin. */
  timestamp?: string;
  /** Icon name from the curated Phosphor set. */
  icon?: string;
  /** Additional terms used by the host's built-in filtering. */
  keywords?: string[];
  /** Quiet, host-rendered values at the trailing edge of the item. */
  accessories?: PluginListAccessory[];
  /** Open returned views in-place or in a host-owned modal Dialog. */
  presentation?: "push" | "dialog";
  /** Optional drill-down: return `{ view }` for the selected item. */
  onSelect?: () => PluginViewResult | Promise<PluginViewResult>;
};

export type PluginListView = {
  kind: "list";
  title?: string;
  items: PluginListItem[];
  /** Host-rendered list-level actions; timelines place them after the tabs. */
  actions?: PluginAction[];
  /** Shown when `items` is empty. */
  emptyText?: string;
  /** Adds host-rendered local filtering over title, subtitle, and keywords. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /**
   * Sort and group items by `timestamp`, with host-owned Today / This week /
   * This month / All tabs. Search is debounced by the host.
   */
  timeline?: boolean;
};

/**
 * Shared field attributes. `agentHidden` keeps a declared setting out of the
 * reading agent's settings catalog (the Plugins panel still shows it); text
 * fields with `inputMode: "password"` are agent-hidden automatically — and
 * real credentials belong in `ctx.secrets`, not in settings at all.
 *
 * `visibleWhen` renders the field only while another field of the same form
 * holds one of the given values (compared as strings). Hidden fields keep
 * their stored values — this is how one settings object carries a value set
 * per variant (e.g. one voice per TTS provider) without the variants
 * overwriting each other.
 *
 * Every user-visible string on a field (`label`, `helperText`,
 * `placeholder`, `description`, option labels) is a `PluginText`: a plain
 * string, or a localized bundle resolved against the app language.
 */
type PluginFormFieldBase = {
  agentHidden?: boolean;
  visibleWhen?: { field: string; equals: string | string[] };
};

/** One option of a select/choice field. */
export type PluginSelectOption = {
  value: string;
  label: PluginText;
  /**
   * Marks an option that uses a host-provided service (`"tts"`: the host's
   * hosted speech). Only plugins declaring `service:tts` may use it — the
   * manifest is rejected otherwise. While the option is selected, the host
   * renders its own notice about what that service needs; the plugin is told
   * nothing about the user's account.
   */
  requiresHosted?: "tts";
};

export type PluginFormField = PluginFormFieldBase &
  (
  | {
      kind: "text";
      id: string;
      label: PluginText;
      value?: string;
      placeholder?: PluginText;
      helperText?: PluginText;
      inputMode?: "text" | "email" | "url" | "password";
    }
  | {
      kind: "textarea";
      id: string;
      label: PluginText;
      value?: string;
      placeholder?: PluginText;
      helperText?: PluginText;
      rows?: number;
    }
  | {
      kind: "number";
      id: string;
      label: PluginText;
      value?: number;
      helperText?: PluginText;
      min?: number;
      max?: number;
      step?: number;
    }
  | {
      kind: "select";
      id: string;
      label: PluginText;
      value?: string;
      /** Static options; may be empty when `dynamicOptions` is set. */
      options: PluginSelectOption[];
      helperText?: PluginText;
      /**
       * Options resolved at runtime instead of listed in the declaration —
       * for lists only the plugin can know (an account's voices, what a
       * local endpoint serves). Declared settings bind the source via
       * `ctx.settings.provideOptions`; a plugin-authored form view carries
       * it as `resolveOptions`. While the source yields options the field
       * renders as a select (the stored value is kept selectable even when
       * the list no longer contains it); when it errors or yields none, the
       * field falls back to a free text input — a listing failure must
       * never lock the user out of typing the value.
       */
      dynamicOptions?: boolean;
    }
  | {
      /**
       * A credential field: host-rendered password input whose value lives in
       * the ENCRYPTED secret store (`ctx.secrets`), never in the settings
       * object, the KV, or the agent's settings catalog. `id` IS the secret
       * key the plugin reads back (`ctx.secrets.get(id)`); ASCII letters,
       * digits, `_`/`-`. The field shows configured/empty state and a clear
       * affordance — it never echoes the stored value. Writes go through the
       * form's `secrets` adapter: declared settings get it from the host; a
       * plugin-authored form view may supply its own bound to `ctx.secrets`.
       * A secret persists as soon as its input blurs, regardless of the
       * form's `submitMode` — credentials never sit in form state waiting
       * for a submit.
       */
      kind: "secret";
      id: string;
      label: PluginText;
      placeholder?: PluginText;
      helperText?: PluginText;
    }
  | {
      kind: "toggle";
      id: string;
      label: PluginText;
      description?: PluginText;
      value?: boolean;
    }
  | {
      kind: "checkbox";
      id: string;
      label: PluginText;
      description?: PluginText;
      value?: boolean;
    }
  | {
      kind: "choice";
      id: string;
      label: PluginText;
      value?: string;
      options: { value: string; label: PluginText; icon?: string }[];
    }
  );

export type PluginFormValues = Record<string, string | boolean | number>;

export type PluginFormView = {
  kind: "form";
  title?: string;
  fields: PluginFormField[];
  /**
   * `explicit` (default) renders a submit button. `change` writes through after
   * each edit and omits that button, for forms that represent settings.
   */
  submitMode?: "explicit" | "change";
  submitLabel?: string;
  onSubmit: (values: PluginFormValues) => PluginViewResult | Promise<PluginViewResult>;
  /**
   * Option source for this form's `dynamicOptions` select fields. Called with
   * the field's id and the form's CURRENT values (so a list may depend on a
   * sibling field, e.g. an endpoint URL) when the field becomes visible and
   * again when sibling values change. Declared settings forms get this wired
   * by the host from `ctx.settings.provideOptions`.
   */
  resolveOptions?: (
    fieldId: string,
    values: PluginFormValues,
  ) => PluginSelectOption[] | Promise<PluginSelectOption[]>;
  /**
   * Storage adapter for this form's `secret` fields, keyed by field id.
   * Declared settings forms get one from the host, bound to the plugin's
   * encrypted secret namespace; a plugin-authored form may wire its own from
   * `ctx.secrets`. Secret fields render disabled without an adapter.
   */
  secrets?: {
    has(id: string): boolean | Promise<boolean>;
    set(id: string, value: string): void | Promise<void>;
    remove(id: string): void | Promise<void>;
  };
};

/**
 * The compositional view: an ordered sequence of blocks. This is the growth
 * path of the vocabulary — richer surfaces come from new block kinds, not
 * from plugins drawing their own UI. The single-kind views above remain as
 * shorthands for one-block pages.
 */
export type PluginBlocksView = {
  kind: "blocks";
  title?: string;
  blocks: PluginBlock[];
};

/**
 * A compact host-rendered control for a detail surface. Plugins declare the
 * options and behavior; the app owns the actual menu, focus behavior, and
 * visual treatment.
 */
export type PluginSelectControl = {
  kind: "select";
  id: string;
  label: string;
  value: string;
  icon?: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => PluginViewResult | Promise<PluginViewResult>;
};

export type PluginDetailControl = PluginSelectControl;

/** Host detail: primary content, contextual controls, actions, and metadata. */
export type PluginDetailView = {
  kind: "detail";
  title?: string;
  content: PluginBlock[];
  metadata?: PluginMetadataItem[];
  controls?: PluginDetailControl[];
  actions?: PluginAction[];
};

export type PluginMetadataItem =
  | { kind: "label"; label: string; value: string; icon?: string }
  | { kind: "tags"; label: string; values: string[] }
  | { kind: "divider" };

export type PluginLayoutGap = "tight" | "normal" | "relaxed";

export type PluginBlock =
  | { kind: "markdown"; markdown: string }
  /** Host typography; plugins choose semantic emphasis, never classes. */
  | {
      kind: "text";
      text: string;
      variant?: "body" | "caption" | "eyebrow" | "heading";
      tone?: "default" | "muted" | "subtle";
    }
  /** A section header: quiet eyebrow caption over an optional line of text. */
  | { kind: "heading"; text: string; caption?: string }
  /** A dictionary entry, rendered with the app's own dictionary UX. */
  | { kind: "dictionary"; entry: PluginDictionaryEntry }
  /** Label/value rows (provenance, metadata) in a quiet definition list. */
  | {
      kind: "keyValue";
      rows: { label: string; value: string }[];
      layout?: "stacked" | "inline";
      columns?: 1 | 2 | 3;
    }
  /** A quoted passage with an optional attribution line. */
  | { kind: "quote"; text: string; caption?: string }
  /** A row of host buttons; each runs like any other contribution outcome. */
  | { kind: "actions"; actions: PluginAction[]; align?: "start" | "end" }
  | { kind: "metric"; label: string; value: string; description?: string }
  | { kind: "progress"; value: number; max?: number; label?: string; showValue?: boolean }
  | { kind: "tags"; label?: string; values: string[] }
  | {
      kind: "alert";
      title?: string;
      message: string;
      variant?: "default" | "destructive" | "success";
    }
  | { kind: "divider" }
  /** A titled vertical group with design-system-owned hierarchy and spacing. */
  | {
      kind: "section";
      title?: string;
      description?: string;
      blocks: PluginBlock[];
      gap?: PluginLayoutGap;
    }
  /** A vertical group for composing blocks without introducing raw layout. */
  | { kind: "group"; blocks: PluginBlock[]; gap?: PluginLayoutGap }
  /**
   * Responsive, host-owned columns. Plugins may choose relative weight,
   * minimum-width preset, spacing, and vertical alignment; wrapping and exact
   * CSS remain owned by the design system. Nesting is allowed to a bounded
   * depth and is validated at runtime.
   */
  | {
      kind: "columns";
      cells: PluginColumnCell[];
      gap?: PluginLayoutGap;
      align?: "start" | "center" | "baseline" | "stretch";
    }
  /**
   * Backward-compatible single-block columns. Prefer `columns`, whose cells
   * may contain a composed block sequence.
   */
  | { kind: "row"; cells: PluginRowCell[]; align?: "start" | "center" | "baseline" }
  | PluginListView
  | PluginFormView;

export type PluginColumnCell = {
  weight?: number;
  minWidth?: "compact" | "standard" | "wide";
  blocks: PluginBlock[];
};

/** One column of a `row` block. */
export type PluginRowCell = {
  /** Relative width among the row's cells (default 1); clamped to >= 0. */
  weight?: number;
  block: PluginRowCellBlock;
};

/** Legacy row cells stay single-block; runtime validation bounds recursion. */
export type PluginRowCellBlock = PluginBlock;

export type PluginView =
  | PluginMarkdownView
  | PluginListView
  | PluginFormView
  | PluginBlocksView
  | PluginDetailView;

/**
 * What an action / list-select / form-submit may produce:
 * - `undefined` / `null` — nothing happens (surface stays as is);
 * - `{ toast }` — a transient notice;
 * - `{ view }` — open (or push onto) the surface with this view;
 * - `{ view, navigation: "replace" | "reset" }` — replace the current view
 *   or return the surface to a new root view;
 * - `{ close: true }` — dismiss the surface (composable with `toast`);
 * - `{ fieldErrors }` (from a form submit) — stay on the form and show the
 *   errors under their fields.
 */
export type PluginViewResult =
  | void
  | undefined
  | null
  | {
      toast?: string;
      view?: PluginView;
      navigation?: "push" | "replace" | "reset";
      close?: boolean;
      fieldErrors?: Record<string, string>;
    };

// ─── UI contributions ────────────────────────────────────────────────────────

/** Where a selection action was triggered from. */
export type SelectionActionSource = "selection" | "annotation" | "navigator";

export type SelectionActionInput = {
  text: string;
  /** Surrounding passage when the reader can recover it. */
  context?: string;
  /** CFI range of the selection/annotation, when the engine can anchor it. */
  cfiRange: string | null;
  chapterHref: string | null;
  book: { id: string; title: string; author?: string };
  source: SelectionActionSource;
};

/**
 * An entry in the reader's selection/annotation action menus. Runs silently
 * (`toast` feedback) or opens a Dialog (`view` result) — the only two outcomes
 * allowed inside the reader.
 */
export type PluginSelectionAction = {
  id: string;
  title: PluginText;
  icon?: string;
  /** Optional host semantic used by the matching keyboard command. */
  role?: "lookup";
  /** Opens the host Dialog immediately in a loading state before `run` resolves. */
  presentation?: "dialog";
  run: (input: SelectionActionInput) => PluginViewResult | Promise<PluginViewResult>;
};

export type PluginHeaderSurface = "shelf" | "reader";

export type HeaderActionInput = {
  /** Present on the reader surface: the open book. */
  book?: { id: string; title: string; author?: string };
};

/**
 * An icon button on a header bar. On the reader surface the view always opens
 * as an anchored Popup; on the shelf it opens as a Popup or a full Page,
 * per `presentation`.
 */
export type PluginHeaderAction = {
  id: string;
  title: PluginText;
  icon?: string;
  surface: PluginHeaderSurface;
  /** Shelf only — the reader never allows full-page interruptions. */
  presentation?: "popup" | "page";
  view: (input: HeaderActionInput) => PluginView | Promise<PluginView>;
};

// ─── Localized copy ──────────────────────────────────────────────────────────

/**
 * Plugin-owned copy with an English/default fallback. Locale keys are BCP-47
 * tags; the host resolves the active locale and always renders the result.
 */
export type PluginLocalizedText = {
  default: string;
  translations?: Record<string, string>;
};

/**
 * User-visible copy a contribution carries: a plain string, or a localized
 * bundle resolved against the app locale (exact tag, then base language,
 * then `default`). Contribution titles and tool labels accept this shape.
 */
export type PluginText = string | PluginLocalizedText;

/**
 * A key chord for a command's default binding. `mod` is the platform command
 * key (⌘ on macOS, Ctrl elsewhere); `key` is a `KeyboardEvent.key`, single
 * characters lowercased.
 */
export type PluginShortcut = {
  key: string;
  mod?: boolean;
  alt?: boolean;
  shift?: boolean;
};

/** A command-palette entry. */
export type PluginCommand = {
  id: string;
  title: PluginText;
  icon?: string;
  /** Extra text folded into palette matching. */
  keywords?: string;
  /**
   * Optional default key binding. Every registered command is bindable in
   * Settings → Shortcuts whether or not it declares one; the user can rebind
   * it there, and their override wins over this default.
   */
  defaultShortcut?: PluginShortcut;
  run: () => PluginViewResult | Promise<PluginViewResult>;
};

/**
 * A tool exposed to the reading agent. `parameters` is plain JSON Schema for
 * the arguments object; omit it for a no-argument tool. The registered tool is
 * namespaced `plugin_<pluginId>_<name>` before it reaches the model.
 */
export type PluginToolDefinition = {
  /** snake_case identifier, unique within the plugin. */
  name: string;
  /** Short human label shown in the chat's tool activity row. */
  label?: PluginText;
  description: string;
  /**
   * Agent surfaces where this tool is useful. Omit for both surfaces so older
   * plugins keep their existing behavior; focused tools should opt into the
   * narrowest useful set to avoid crowding the model's tool context.
   */
  contexts?: Array<"book" | "global">;
  parameters?: Record<string, unknown>;
  /**
   * Resolve with any JSON value — it is serialized as the tool result the
   * model reads. Resolve with `{ gist, wordCards }` (PluginToolWordCards) to
   * additionally render word cards in the chat turn: the reader sees the full
   * entries as cards at the tool's position, the model sees only `gist`.
   */
  execute: (params: Record<string, unknown>) => unknown | Promise<unknown>;
};

/** One word card a tool result can carry (full entry, host-rendered). */
export type PluginToolWordCard = {
  /** The headword, in its original language. */
  term: string;
  /** Human-readable name of the language the entry explains in. */
  language: string;
  entry: PluginDictionaryEntry;
};

/**
 * Card-carrying tool result: `gist` is what the model receives (keep it to a
 * one-line summary — the card IS the content); `wordCards` render as word
 * cards in the chat.
 */
export type PluginToolWordCards = {
  gist: unknown;
  wordCards: PluginToolWordCard[];
};

// ─── Events ──────────────────────────────────────────────────────────────────

// Source: packages/core/src/events.ts#DomainEvent — each variant's name + payload only.
type DomainEventPayloadMap = {
  "book.imported": {
        bookId: Id;
        title: string;
        author?: string;
        format: BookFormat;
        /** Original import file name (reader rebuilds the File from it). */
        fileName: string;
        mimeType?: string;
        /** Original file size in bytes. */
        fileSize: number;
        /** Blob key of the original source file (no format conversion). */
        sourceBlobKey: string;
        /** Content hash for reliable duplicate-import detection. */
        sourceSha256?: string;
        /** Every credit the file declared, in package order. */
        creators?: BookCreator[];
        metadata?: BookBibliographicMetadata;
      };
  "book.metadataEdited": {
        bookId: Id;
        title?: string;
        author?: string;
        creators?: BookCreator[];
        metadata?: BookBibliographicMetadata;
      };
  "book.coverExtracted": { bookId: Id; status: CoverStatus; coverBlobKey?: string };
  "book.opened": { bookId: Id };
  "book.starred": { bookId: Id; starred: boolean };
  "book.finished": { bookId: Id; finished: boolean };
  "book.removed": { bookId: Id };
  "collection.created": { collectionId: Id; name: string; parentId?: Id | null };
  "collection.renamed": { collectionId: Id; name: string };
  "collection.reparented": { collectionId: Id; parentId: Id | null };
  "collection.removed": { collectionId: Id };
  "book.addedToCollection": { bookId: Id; collectionId: Id };
  "book.removedFromCollection": { bookId: Id; collectionId: Id };
  "tag.created": { tagId: Id; name: string; color?: TagColor; shortcutKey?: number };
  "tag.renamed": { tagId: Id; name: string };
  "tag.recolored": { tagId: Id; color?: TagColor | null; shortcutKey?: number | null };
  "tag.removed": { tagId: Id };
  "tag.subtree_renamed": {
        rootTagId: Id;
        mapping: Array<{ tagId: Id; previousName: string; nextName: string }>;
      };
  "tag.subtree_removed": { rootTagId: Id; tagIds: Id[] };
  "tagging.added": {
        tagId: Id;
        targetType: TagTargetType;
        targetId: Id;
        /** Defaults to `personal` — the only layer a user action produces. */
        layer?: TaggingLayer;
        status?: TaggingStatus;
      };
  "tagging.removed": { tagId: Id; targetType: TagTargetType; targetId: Id; layer?: TaggingLayer };
  "book.progressed": {
        bookId: Id;
        /** Format-neutral position (EPUB CFI or PDF locator). */
        locator: string;
        chapterHref?: string;
        currentLocation?: number;
        totalLocations?: number;
        progressPercent?: number;
        status?: ReadingStatus;
      };
  "book.timeRecorded": {
        bookId: Id;
        ms: number;
        atEpochMs: number;
        localDay: string;
        localHour: number;
      };
  "highlight.created": {
        highlightId: Id;
        bookId: Id;
        sourceAnchorId?: Id;
        /** Range anchor; may be absent for unanchorable formats (some PDFs). */
        anchor?: string;
        chapterHref?: string;
        text: string;
        color?: HighlightColor;
        style?: HighlightStyle;
      };
  "highlight.recolored": { highlightId: Id; color: HighlightColor; style?: HighlightStyle };
  "highlight.removed": { highlightId: Id };
  "note.created": {
        noteId: Id;
        bookId: Id;
        sourceAnchorId?: Id;
        highlightId?: Id;
        anchor?: string;
        chapterHref?: string;
        quotedText?: string;
        body: string;
      };
  "note.updated": { noteId: Id; body: string };
  "note.removed": { noteId: Id };
  "sourceAnchor.created": {
        sourceAnchorId: Id;
        bookId: Id;
        locator: Locator;
        excerptHash: string;
        dedupeKey: string;
      };
  "ask.recorded": { askId: Id; bookId: Id; anchor?: string; chapterHref?: string; text: string };
  "ask.removed": { askId: Id };
  "aiConversation.started": { conversationId: Id; bookId?: Id; title?: string };
  "aiMessage.appended": {
        messageId: Id;
        conversationId: Id;
        role: "user" | "assistant";
        seq: number;
        content: string;
        model?: string;
        attachments?: Array<{
          attachmentId: Id;
          kind?: "selection";
          text: string;
          anchor?: string;
          chapterHref?: string;
        }>;
      };
  "aiMessage.removed": { messageId: Id; conversationId: Id };
  "aiConversation.cleared": { conversationId: Id };
  "profile.updated": { displayName?: string; traits?: Record<string, unknown> };
  "entity.resolved": { entityId: Id; kind: string; canonicalName: string; aliases?: string[] };
  "entity.merged": { keepId: Id; mergedId: Id };
  "memory.promoted": {
        memoryId: Id;
        kind: string;
        /** "global" added for the agent's cross-book scope — additive change. */
        scope?: "user" | "global" | "book" | "entity" | "conversation";
        bookId?: Id;
        entityId?: Id;
        subject?: string;
        content: string;
        importance?: number;
        confidence?: number;
        evidence?: Array<{
          sourceKind: string;
          sourceId: Id;
          quote?: string;
          weight?: number;
        }>;
      };
  "memory.revised": {
        memoryId: Id;
        content?: string;
        importance?: number;
        confidence?: number;
        /** Scope promotion (e.g. book → user) — additive field. */
        scope?: "user" | "global" | "book" | "entity" | "conversation";
        /** Set alongside scope "book". */
        bookId?: Id;
        /** Absolute evidence count after a reinforcement — additive field. */
        evidenceCount?: number;
      };
  "memory.superseded": { memoryId: Id; bySupersedingId?: Id };
  "memory.feedback": { memoryId: Id; signal: MemoryFeedbackSignal; note?: string };
  "memory.forgotten": { memoryId: Id; reason: "decay" | "user" };
  "knowledge.sourceCaptured": {
        knowledgeId: Id;
        bookId: Id;
        kind: KnowledgeKind;
        title?: string;
        contentMarkdown: string;
        evidence: KnowledgeEvidence[];
      };
  "knowledge.suggestionCreated": {
        knowledgeId: Id;
        bookId?: Id;
        kind: KnowledgeKind;
        title?: string;
        contentMarkdown: string;
        evidence: KnowledgeEvidence[];
        model: KnowledgeModelMeta;
      };
  "knowledge.suggestionEdited": { knowledgeId: Id; version: number; contentMarkdown: string; title?: string };
  "knowledge.suggestionConfirmed": {
        suggestionId: Id;
        personalKnowledgeId: Id;
        kind: KnowledgeKind;
        title?: string;
        contentMarkdown: string;
        evidence: KnowledgeEvidence[];
      };
  "knowledge.suggestionRejected": { knowledgeId: Id };
  "knowledge.suggestionExpired": { knowledgeId: Id; reason: "ttl" | "superseded" | "user" };
  "knowledge.personalCreated": {
        knowledgeId: Id;
        bookId?: Id;
        kind: KnowledgeKind;
        title?: string;
        contentMarkdown: string;
        evidence: KnowledgeEvidence[];
      };
  "knowledge.personalUpdated": {
        knowledgeId: Id;
        version: number;
        title?: string;
        contentMarkdown: string;
        evidence: KnowledgeEvidence[];
      };
  "knowledge.personalArchived": { knowledgeId: Id };
  "knowledge.personalRestored": { knowledgeId: Id };
  "knowledge.evidenceReanchored": {
        knowledgeId: Id;
        evidenceId: Id;
        locator: Locator;
        excerpt: string;
        excerptHash: string;
      };
};

export type DomainEventType = keyof DomainEventPayloadMap;

// Source: packages/plugin-types/src/index.ts#PluginDomainEvent; envelope omitted.
export type PluginDomainEvent<K extends DomainEventType = DomainEventType> = {
  [T in DomainEventType]: {
    type: T;
    payload: DomainEventPayloadMap[T];
    createdAt: string;
    origin: EventOrigin;
  };
}[K];

/** Subscribe helper: one domain's event names, canonical, fully typed. */
export type DomainSubscribe<E extends DomainEventType> = <K extends E>(
  event: K,
  handler: (event: PluginDomainEvent<K>) => void,
  options?: {
    /**
     * Skip events produced by this plugin's own writes (origin
     * `plugin:<id>`). Default false — by default you hear your own echoes.
     */
    ignoreSelf?: boolean;
  },
) => PluginDisposable;

/** Everything library management emits — books, collections, reading facts. */
export type ShelfDomainEventType =
  | "book.imported"
  | "book.metadataEdited"
  | "book.coverExtracted"
  | "book.opened"
  | "book.starred"
  | "book.finished"
  | "book.removed"
  | "collection.created"
  | "collection.renamed"
  | "collection.removed"
  | "book.addedToCollection"
  | "book.removedFromCollection"
  | "book.progressed"
  | "book.timeRecorded";

export type AnnotationDomainEventType =
  | "highlight.created"
  | "highlight.recolored"
  | "highlight.removed"
  | "note.created"
  | "note.updated"
  | "note.removed"
  | "ask.recorded"
  | "ask.removed";

export type ConversationDomainEventType =
  | "aiConversation.started"
  | "aiMessage.appended"
  | "aiMessage.removed"
  | "aiConversation.cleared";

/**
 * Session facts — runtime state of the open reader, NOT domain events (they
 * describe what is on screen, never enter the event log, and need no
 * permission). `book.opened` the domain event exists separately under
 * `books.on` because opening also mutates domain state (last-opened recency).
 */
export type PluginSessionEventMap = {
  "book-opened": { book: { id: string; title: string; author?: string } };
  "book-closed": { bookId: string };
  "chapter-changed": { bookId: string; chapterHref: string | null };
  /** Fires on page turns; fraction is 0..1. */
  "reading-progress": { bookId: string; fraction: number };
};

export type PluginSessionEventName = keyof PluginSessionEventMap;

// ─── Read models (projections as plugins see them) ───────────────────────────

// Source: packages/core/src/read-models.ts#BookSummary
/** A shelf book as the books domain lists it. */
interface BookSummary {
  id: Id;
  title: string;
  author?: string;
  format: BookFormat;
  starred: boolean;
  /** Single-membership collection, or null when ungrouped. */
  collectionId: string | null;
  addedAt: IsoDate;
  updatedAt: IsoDate;
  lastOpenedAt?: IsoDate;
  /** Original import file name/size; absent on virtual books. */
  fileName?: string;
  fileSize?: number;
}

// Source: packages/core/src/read-models.ts#CollectionSummary
interface CollectionSummary {
  id: Id;
  name: string;
  createdAt: IsoDate;
}

// Source: packages/core/src/read-models.ts#HighlightItem
interface HighlightItem {
  kind: "highlight";
  id: Id;
  bookId: Id;
  text: string;
  /** Range anchor (EPUB CFI / PDF locator); absent when unanchorable. */
  anchor?: string;
  chapterHref?: string;
  color: HighlightColor;
  style: HighlightStyle;
  createdAt: IsoDate;
  updatedAt: IsoDate;
}

// Source: packages/core/src/read-models.ts#NoteItem
interface NoteItem {
  kind: "note";
  id: Id;
  bookId: Id;
  /** The passage the note anchors to, when it quotes one. */
  quotedText?: string;
  body: string;
  anchor?: string;
  chapterHref?: string;
  createdAt: IsoDate;
  updatedAt: IsoDate;
}

// Source: packages/core/src/read-models.ts#AskItem
/** A passive trace of a question asked in the book thread (agent-written). */
interface AskItem {
  kind: "ask";
  id: Id;
  bookId: Id;
  text: string;
  anchor?: string;
  chapterHref?: string;
  createdAt: IsoDate;
}

// Source: packages/core/src/read-models.ts#AnnotationItem
type AnnotationItem = HighlightItem | NoteItem | AskItem;

// Source: packages/core/src/read-models.ts#ReadingState
/** Current reading position and status of one book. */
interface ReadingState {
  bookId: Id;
  /** 0..100. */
  progressPercent: number;
  status: ReadingStatus;
  /** Format-neutral position (EPUB CFI or PDF locator), when recorded. */
  locator?: string;
  chapterHref?: string;
  currentLocation?: number;
  totalLocations?: number;
}

// Source: packages/core/src/read-models.ts#BookStats
/** One book through the shelf's stats face: position, status, and time. */
interface BookStats extends ReadingState {
  totalMs: number;
  firstReadAt?: IsoDate;
  lastReadAt?: IsoDate;
  /** Active ms per local day, keyed YYYY-MM-DD. */
  daily: Record<string, number>;
}

// Source: packages/core/src/read-models.ts#StatsOverview
/** Whole-shelf aggregate over every book's recorded reading. */
interface StatsOverview {
  totalMs: number;
  /** Active ms per local day across all books, keyed YYYY-MM-DD. */
  daily: Record<string, number>;
  firstReadAt?: IsoDate;
  lastReadAt?: IsoDate;
  /** Books currently in progress (status "reading"). */
  booksReading: number;
  booksFinished: number;
}

// Source: packages/core/src/read-models.ts#ChatMessageSummary
/** One turn of an AI thread as the conversations domain lists it. */
interface ChatMessageSummary {
  id: Id;
  role: "user" | "assistant";
  content: string;
  createdAt: IsoDate;
}

// Source: packages/core/src/read-models.ts#ThreadSummary
interface ThreadSummary {
  id: Id;
  title?: string;
  updatedAt?: IsoDate;
}

// Source: packages/core/src/read-models.ts#ChapterRef
/** One chapter of a book's extracted text (content-layer read). */
interface ChapterRef {
  index: number;
  title?: string;
  /** Plain-text length, for budgeting reads. */
  chars: number;
}

// Public aliases: packages/plugin-types/src/index.ts, unchanged.
export type PluginBook = BookSummary;

export type PluginCollection = CollectionSummary;

export type PluginHighlight = HighlightItem;

export type PluginNote = NoteItem;

/** A passive trace of a question asked in the book thread (agent-written). */
export type PluginAsk = AskItem;

export type PluginAnnotation = AnnotationItem;

/** One book through the shelf's stats face: position, status, and time. */
export type PluginBookStats = BookStats;

/** Whole-shelf aggregate over every book's recorded reading. */
export type PluginStatsOverview = StatsOverview;

/**
 * A structured dictionary entry — the shape the `dictionary` view kind and
 * word-card tool results render with the app's own dictionary UX. Producing
 * entries is plugin business (e.g. via `llm.ask` with a schema); this is the
 * presentation contract.
 */
export type PluginDictionaryEntry = DictionaryEntrySnapshot;

export type PluginChatMessage = ChatMessageSummary;

export type PluginThreadSummary = ThreadSummary;

export type PluginChapterRef = ChapterRef;

export type PluginBookContent = {
  title?: string;
  author?: string;
  language?: string;
  sections: { id?: string; title?: string; html: string }[];
};

// ─── Domain APIs ─────────────────────────────────────────────────────────────

/**
 * Shelf — the whole of library management under one permission domain.
 * `shelf:read` grants the read surface; `shelf:write` additionally grants
 * the `write` faces (and implies read). Chapter text/TOC are content-layer
 * reads over the imported file (extraction runs on demand). Stats are
 * read-only for every actor: their domain events are recorded facts of
 * reader activity, not user-intent commands.
 */
export type PluginShelfApi = {
  books: {
    list(): Promise<PluginBook[]>;
    get(bookId: string): Promise<PluginBook | null>;
    getToc(bookId: string): Promise<PluginChapterRef[]>;
    /** Plain text of one chapter by its toc index; null when unavailable. */
    getChapterText(bookId: string, chapterIndex: number): Promise<string | null>;
    /** Present with `shelf:write`. Commands mirror the book domain-event verbs. */
    write?: {
      /** Import a real file; the result is a first-class book. */
      import(input: { fileName: string; data: ArrayBuffer | Uint8Array }): Promise<PluginBook>;
      editMetadata(bookId: string, patch: { title?: string; author?: string }): Promise<void>;
      setStarred(bookId: string, starred: boolean): Promise<void>;
      /** The reader's "I finished this" verdict; sticky against further reading. */
      setFinished(bookId: string, finished: boolean): Promise<void>;
      /**
       * Remove a book from the shelf — irreversible for the source file. The
       * removal is logged with this plugin's origin.
       */
      remove(bookId: string): Promise<void>;
      /**
       * Content-provider path — no file at all. Register a provider, then add
       * virtual books bound to it: shelf entries whose content the plugin
       * serves at open time (sections of HTML). The reader paginates,
       * annotates, and tracks progress on them like any book. Virtual books
       * are device-local (their content depends on this plugin being
       * installed), so they stay outside the synced event log.
       */
      registerContentProvider(provider: {
        id: string;
        load(key: string): Promise<PluginBookContent>;
      }): PluginDisposable;
      addVirtualBook(input: {
        providerId: string;
        /** Stable identity within the provider (e.g. the feed URL). */
        key: string;
        title: string;
        author?: string;
      }): Promise<PluginBook>;
      removeVirtualBook(input: { providerId: string; key: string }): Promise<void>;
    };
  };
  /** The shelf's user-defined groups (single-membership today). */
  collections: {
    list(): Promise<PluginCollection[]>;
    /** Ids of the books currently in a collection. */
    booksIn(collectionId: string): Promise<string[]>;
    /** Present with `shelf:write`. */
    write?: {
      create(name: string): Promise<PluginCollection>;
      rename(collectionId: string, name: string): Promise<void>;
      /** Delete the collection; its books stay, ungrouped. */
      remove(collectionId: string): Promise<void>;
      /** Assign books to a collection, or `null` to ungroup them. */
      assignBooks(bookIds: string[], collectionId: string | null): Promise<void>;
    };
  };
  /** Positions, statuses, and active reading time — per book and aggregate. */
  stats: {
    forBook(bookId: string): Promise<PluginBookStats | null>;
    list(): Promise<PluginBookStats[]>;
    /** Whole-shelf aggregate: total time, per-day time, status counts. */
    overview(): Promise<PluginStatsOverview>;
  };
  on: DomainSubscribe<ShelfDomainEventType>;
};

/**
 * Annotations — highlights, notes, and asks. Asks are read-only: they are the
 * agent runtime's passive traces, not a plugin-writable kind.
 */
export type PluginAnnotationsApi = {
  list(filter?: {
    bookId?: string;
    kind?: "highlight" | "note" | "ask";
    query?: string;
  }): Promise<PluginAnnotation[]>;
  on: DomainSubscribe<AnnotationDomainEventType>;
  /** Present with `annotations:write`. */
  write?: {
    createHighlight(input: {
      bookId: string;
      text: string;
      anchor?: string | null;
      chapterHref?: string | null;
      color?: HighlightColor;
      style?: HighlightStyle;
    }): Promise<PluginHighlight>;
    recolorHighlight(highlightId: string, color: HighlightColor): Promise<void>;
    removeHighlight(highlightId: string): Promise<void>;
    createNote(input: {
      bookId: string;
      body: string;
      quotedText?: string;
      anchor?: string | null;
      chapterHref?: string | null;
    }): Promise<PluginNote>;
    updateNote(noteId: string, body: string): Promise<void>;
    removeNote(noteId: string): Promise<void>;
  };
};

/**
 * Conversations — read-only view over the user's AI threads (one persistent
 * thread per book, plus user-created global threads). Writes stay with the
 * chat runtime; its dual-write is what feeds `on`.
 */
export type PluginConversationsApi = {
  /** The book's persistent thread, oldest first; empty when none. */
  getBookThread(bookId: string): Promise<PluginChatMessage[]>;
  /** User-created global (Context page) threads. */
  listThreads(): Promise<PluginThreadSummary[]>;
  getThread(threadId: string): Promise<PluginChatMessage[]>;
  on: DomainSubscribe<ConversationDomainEventType>;
};

// ─── Context handed to activate() ────────────────────────────────────────────

export type PluginStorage = {
  get<T = unknown>(key: string): T | null;
  set(key: string, value: unknown): void;
  remove(key: string): void;
  /**
   * A named document collection — structured plugin-private data one tier
   * above the KV (queryable, per-document, optionally book-anchored). Backed
   * by the app's local store; lifecycle belongs to the plugin (uninstall
   * clears it). `bookId`/`anchor` are provenance INDEXES, not ownership —
   * documents survive the referenced book's deletion.
   */
  collection(name: string): PluginDocumentCollection;
};

export type PluginExportFile = {
  /** Suggested basename shown by the host save dialog. */
  filename: string;
  /**
   * UTF-8 text (CSV, JSON, Markdown, …) or raw bytes for binary formats
   * (.apkg, images, EPUB, …).
   */
  content: string | Uint8Array | ArrayBuffer;
  mimeType?: string;
};

export type PluginDocument<T = unknown> = {
  id: string;
  data: T;
  bookId?: string;
  anchor?: string;
  /** ISO timestamp of the last write. */
  updatedAt: string;
};

export type PluginDocumentCollection = {
  put(id: string, data: unknown, options?: { bookId?: string; anchor?: string }): Promise<void>;
  get<T = unknown>(id: string): Promise<PluginDocument<T> | null>;
  delete(id: string): Promise<void>;
  /** Newest-first by default. */
  list<T = unknown>(filter?: {
    bookId?: string;
    limit?: number;
    oldestFirst?: boolean;
  }): Promise<PluginDocument<T>[]>;
};

/**
 * Everything a plugin can reach. Capability groups guarded by a permission
 * are absent unless the manifest declares it — API-level gating against
 * accidental overreach (the trust boundary is installation, see
 * docs/plugin-system.md §2). Within a data domain, `write` implies read.
 */
export type PluginContext = {
  readonly manifest: Readonly<PluginManifest>;
  readonly appVersion: string;
  /**
   * The app UI's current locale (BCP-47, e.g. "zh-Hans"). Tracks the user's
   * language setting live — read it at use time, don't copy it at activate().
   */
  readonly locale: string;
  /** Namespaced key-value storage, persisted with the app's local data. */
  storage: PluginStorage;
  /**
   * Encrypted credential storage, namespaced per plugin — for API tokens and
   * similar. Values live in the app's encrypted secret store: outside SQLite,
   * outside backups, invisible to other plugins. Like the KV, they survive
   * uninstall so a reinstall finds its credentials again. Async by design —
   * read at use time, not at activate().
   */
  secrets: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
    remove(key: string): Promise<void>;
  };
  ui: {
    registerSelectionAction(action: PluginSelectionAction): PluginDisposable;
    registerHeaderAction(action: PluginHeaderAction): PluginDisposable;
    registerCommand(command: PluginCommand): PluginDisposable;
    showToast(message: string): void;
    /** Open the host save flow for a plugin-generated text file. False means cancelled. */
    exportFile(file: PluginExportFile): Promise<boolean>;
  };
  /**
   * Bind the work for a schedule declared in `manifest.schedules`. The host
   * owns all timing (see the manifest field's contract); overlapping runs of
   * one schedule are skipped, and a failed run simply waits for the next
   * cadence. Binding an undeclared id throws.
   */
  schedule: {
    on(scheduleId: string, run: () => void | Promise<void>): PluginDisposable;
  };
  /**
   * Bindings for `manifest.settings`. Like `schedule.on`, the manifest
   * declares the shape and activate() supplies the behavior the declaration
   * cannot carry.
   */
  settings: {
    /**
     * Provide the options of a declared select field marked
     * `dynamicOptions: true` (binding any other field throws). Called with
     * the settings form's current values; return the selectable options, or
     * an empty list when they cannot be known (no credentials yet,
     * unreachable endpoint) — the host then falls back to free text input
     * for the field. Failures count as empty; never let a listing error
     * take the setting hostage.
     */
    provideOptions(
      fieldId: string,
      provider: (
        values: PluginFormValues,
      ) => PluginSelectOption[] | Promise<PluginSelectOption[]>,
    ): PluginDisposable;
  };
  /**
   * Read-aloud voice providers. Registration is permission-free — a provider
   * only answers the host's synthesize calls with audio bytes and never
   * touches the speaker; whatever it needs to produce them (network,
   * secrets) is already gated by its own permissions.
   */
  audio: {
    registerVoiceProvider(provider: PluginVoiceProvider): PluginDisposable;
  };
  /**
   * OCR engines for scanned PDF pages. Registration is permission-free — an
   * engine only answers the host's recognize calls with text lines.
   */
  ocr: {
    registerProvider(provider: PluginOcrProvider): PluginDisposable;
  };
  /**
   * Read-only access to files inside the plugin's own folder (models, wasm,
   * data). No permission needed. `path` is relative to the plugin root;
   * absolute paths, `..` segments and backslashes are rejected.
   */
  assets: {
    read(path: string): Promise<Uint8Array>;
  };
  /**
   * Ambient reader control (user-visible, no data exposure): open a book,
   * jump to a CFI or chapter href. `goTo` without `bookId` targets the open
   * book; with one, it opens that book first.
   */
  reader: {
    openBook(bookId: string): void;
    goTo(target: { bookId?: string; cfi?: string; href?: string }): void;
  };
  /** Session facts of the open reader (ambient, permission-free). */
  session: {
    on<K extends PluginSessionEventName>(
      event: K,
      handler: (payload: PluginSessionEventMap[K]) => void,
    ): PluginDisposable;
  };
  /** `shelf:read` or `shelf:write` — books, collections, and reading stats. */
  shelf?: PluginShelfApi;
  /** `annotations:read` or `annotations:write`. */
  annotations?: PluginAnnotationsApi;
  /** `conversations:read`. */
  conversations?: PluginConversationsApi;
  /** `agent:tools` — extend the reading agent. */
  agent?: {
    registerTool(tool: PluginToolDefinition): PluginDisposable;
  };
  /**
   * `service:network` — fetch through the host's HTTP client (no CORS;
   * https + localhost scope). The request crosses a realm boundary, so it
   * must flatten to plain data: `string`/`URL`/`Request` inputs and
   * `Headers` are handled for you; bodies must be strings or binary
   * (`ArrayBuffer`/typed array) — `FormData`, `Blob`, and streams are not
   * supported and fail loudly. An `AbortSignal` is honored locally: your
   * await rejects on abort/timeout with fetch semantics, while the
   * underlying host request runs to completion unobserved.
   */
  network?: {
    fetch(input: string | URL | Request, init?: RequestInit): Promise<Response>;
  };
  /**
   * `service:llm` — a one-shot model call on the user's configured account
   * (fast tier by default) — no thread, no memory, no tools. Rejects when AI
   * is not configured.
   *
   * With `schema` (JSON Schema: type/properties/required/items/enum) the host
   * runs structured mode: it instructs the model to answer with JSON only,
   * parses and validates the reply, retries once with the violation list, and
   * resolves with the parsed object — the plugin never sees raw model text.
   *
   * With `onText` the reply streams: the callback receives text deltas as
   * they arrive and the promise still resolves with the full text. Streaming
   * and `schema` are mutually exclusive.
   */
  llm?: {
    ask(input: {
      prompt: string;
      system?: string;
      /** Model tier on the user's account; defaults to "fast". */
      model?: "fast" | "smart";
      /** Streams text deltas as they arrive; the promise resolves the full text. */
      onText?: (delta: string) => void;
    }): Promise<string>;
    ask(input: {
      prompt: string;
      system?: string;
      model?: "fast" | "smart";
      schema: Record<string, unknown>;
    }): Promise<unknown>;
  };
  /**
   * `service:tts` — the host's hosted (Plus) voices. Rejects with a
   * `PluginSpeechError` carrying a `PluginSpeechErrorCode`.
   */
  speech?: {
    synthesizeHosted(input: {
      text: string;
      voiceId: string;
      language: string;
    }): Promise<Uint8Array>;
    listHostedVoices(): Promise<
      { id: string; label: string; language: "zh" | "en" }[]
    >;
  };
  /** `service:clipboard`. */
  clipboard?: {
    writeText(text: string): Promise<void>;
  };
};

/** The default export of a plugin's entry module. */
export type PluginModule = {
  activate(ctx: PluginContext): void | Promise<void>;
  deactivate?(): void | Promise<void>;
};
