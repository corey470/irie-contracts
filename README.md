# Irie Contracts

**The packet contracts that let 15+ standalone apps work as one pipeline — without sharing a database, a framework, or a deploy.**

The Irie ecosystem is built from small, standalone tools: a capture engine, a content remixer, a render studio, a browser-local video editor, a campaign calendar, research scouts. None of them import each other's code. They cooperate by handing each other **versioned JSON packets** — files with a declared `schemaVersion`, dropped where the next tool can pick them up.

This repo is the public registry of those contracts.

```mermaid
flowchart LR
    CAP[Capture tool] -->|capture.bundle| REMIX[Remixer]
    REMIX -->|remix.package| VS[Render gate]
    VS -->|cut.bundle| CUT[Browser editor]
    PLAN[Content planner] -->|videostudio.job| VS
    STUDIO[Media studio] -->|media.package| DIST[Campaign calendar]
    BRIEF[Any tool] -->|carousel.brief| CAROUSEL[Carousel generator]
    DIST -->|campaign.item| QUEUE[Platform queues]
    SCOUT[Research scout] -->|scout.packet| BUILDER[Site builder]
```

## Why files instead of APIs?

- **Standalone survives.** Any tool can be rewritten, replaced, or retired without breaking the others — the packet is the interface, not the code.
- **Approval gates are physical.** A render job is a *file you can read* before money gets spent. A campaign item carries its approval state with it. Nothing hides in a request body.
- **Agents and humans read the same thing.** Every packet is inspectable JSON. A human can audit it in a text editor; an agent can validate it in one call.

## The contracts

| Contract | `schemaVersion` | Producer → Consumer | What it carries |
|---|---|---|---|
| [Capture Bundle](schemas/capture-bundle.schema.json) | `irie.capture.bundle.v1` | capture tool → remixer, knowledge pipeline | video + transcript + knowledge folder manifest |
| [Remix Package](schemas/remix-package.schema.json) | `irie.remix.package.v1` | remixer → render tools | rewritten script + reference clip + brand cards |
| [Video Studio Job](schemas/video-studio-job.schema.json) | `irie.videostudio.job.v1` | any planner → the one render gate | render request **with a human spend-approval gate** |
| [Cut Bundle](schemas/cut-bundle.schema.json) | `irie.cut.bundle.v1` | studios → browser-local editor | self-contained promo: audio, art, clips, timed captions as data URLs |
| [Media Package](schemas/media-package.schema.json) | `irie.media.package.v1` | production studio → downstream surfaces | project export with validation results and an explicit export gate |
| [Carousel Brief](schemas/carousel-brief.schema.json) | `irie.carousel.brief.v1` | any tool → carousel generator | one idea + voice + design constraints in, 5–9 slide deck out |
| [Campaign Item](schemas/campaign-item.schema.json) | `irie.campaign.item.v1` | campaign calendar → platform queues | one scheduled post with its approval state |
| [Scout Packet](schemas/scout-packet.schema.json) | `irie.scout.packet.v1` | research scout → site builder | niche decision + evidence gate + scores (envelope) |

Every schema is [JSON Schema 2020-12](https://json-schema.org/). Every contract has a worked example in [`examples/`](examples/).

## Design rules

These conventions repeat across every contract — they're the house style:

1. **Version in the payload.** Every packet declares `schemaVersion: "irie.<domain>.<name>.v<N>"`. Consumers reject versions they don't know.
2. **Gates are explicit fields, not vibes.** Spend approval (`approval.spendRisk`), export readiness (`exportGate`), evidence sufficiency (`evidenceGate.passed`), posting mode (`mode: approval | autopilot`) — the go/no-go always travels *inside* the packet.
3. **Blocked always says why.** Any blocked/failed status is paired with a `blockers[]` or `failures[]` array of human-readable reasons.
4. **Evidence before scores.** Research packets attach evidence records with source URLs; score claims point back to evidence ids. A packet without evidence can't pass its gate.
5. **Relative paths inside packages, self-contained data URLs when crossing trust boundaries.** A package folder references its own files relatively; a bundle headed into someone's browser carries everything inline.

## Validate a packet

```bash
node validate.js                      # check every example against its schema
node validate.js my-packet.json       # check your own packet (schema picked by schemaVersion)
```

Zero dependencies. For full-strength validation, feed the `schemas/` files to any JSON Schema 2020-12 validator (ajv, etc.).

## Versioning policy

- Additive, optional fields → same version.
- Renamed, removed, or newly-required fields → new `v<N+1>` schema file; the old one stays.
- Producers migrating from pre-contract field names (`iriePromo: 1`, tool-specific `jobVersion` strings) declare the canonical `schemaVersion` alongside during transition.

## Contributing

This registry is intentionally **read-only for direct pushes** — a contract only changes when a producer and its consumers agree. Spotted an inconsistency or want to discuss a format? Open an issue.

## License

[MIT](LICENSE) — use these patterns anywhere.
