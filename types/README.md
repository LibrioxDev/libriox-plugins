# Public plugin types

`plugin-api.d.ts` mirrors the host's API **1.2.0** contract. It is standalone
and contains only types; use `import type` from its relative path. There is no
JavaScript module or runtime API constant to import. Providers written for API
1.0/1.1 remain supported; hosted speech requires `service:tts` and API 1.2.0.

## Authoritative sources

All paths below are relative to the LibrioX product repository:

| Declaration section | Source and transformation |
| --- | --- |
| Core vocabulary | `packages/core/src/entities.ts`: only types referenced by the contract, read models, or event payloads, with their transitive type dependencies. Names and fields are unchanged. |
| Event payload map | `packages/core/src/events.ts`, `DomainEvent`: each `DomainEventEnvelope<Name, Payload>` becomes a `Name: Payload` entry. `DomainEventType` is the map's keys. |
| Plugin events | `packages/plugin-types/src/index.ts`, `PluginDomainEvent` and `DomainSubscribe`: canonical discriminated union, using the map's payload instead of `Extract<DomainEvent, …>["payload"]`. Only type, payload, createdAt, and origin are exposed. |
| Read models | `packages/core/src/read-models.ts`: `BookSummary`, `CollectionSummary`, `HighlightItem`, `NoteItem`, `AskItem`, `AnnotationItem`, `ReadingState`, `BookStats`, `StatsOverview`, `ChatMessageSummary`, `ThreadSummary`, `ChapterRef`. `ReadingState` is required by `BookStats` inheritance. |
| Public read-model aliases | `packages/plugin-types/src/index.ts`: `PluginBook` through `PluginBookContent`, unchanged. |
| Remaining API | `packages/plugin-types/src/index.ts`: copied by `scripts/sync-plugin-dts.ts` with its curated public-boundary transformations. |

Core helper declarations stay module-private unless the contract explicitly
re-exports them. The event-name vocabulary contains the full canonical catalog,
as the host's public `DomainEventType` already does; subscriptions remain
restricted by each domain's existing event union.

## Updating the mirror

From the product repository, run:

```sh
bun scripts/sync-plugin-dts.ts /path/to/libriox-plugins
```

The generator preserves three mirror-owned sections: the `MIRROR` header and
core vocabulary up to `Permissions`, `Events` up to `Everything library
management emits`, and `Read models` up to `Domain APIs`. When the authoritative
core changes, update these sections from those sources and review the mapping;
the generator alone does not refresh them. Never use empty placeholder sections.

The generator replaces runtime permission constants with a type union, includes
`service:tts`, omits reserved reader modes, and writes the API version in the
manifest documentation. The public speech service never accepts a host session
token. Event persistence envelopes and clocks are not included.

From this repository, verify:

```sh
bun install --frozen-lockfile
bun run typecheck
bun run test
node scripts/validate.mjs
```

The exact TypeScript development dependency is locked in `bun.lock`. Typecheck
includes API 1.0/1.1 provider and API 1.2 hosted-speech examples. Compiler contract
tests exercise rejected permissions, credentials, malformed requests, and event
payloads. Registry entries and plugin publication are independent of this mirror.
