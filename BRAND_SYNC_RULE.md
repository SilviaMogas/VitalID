# Brand Kit Synchronisation Rule

Canonical website/brand source for Vital ID.

## Mandatory rule

Brand identity is a cross-repository contract. A change is **not complete** when it is updated in only one place.

Any change to a brand's:
- logo, wordmark, favicon or approved mark
- colours or colour roles
- typography
- brand name, tagline, positioning or product naming
- voice, vocabulary, writing rules or claims
- imagery/art direction
- approved CTA or core messaging

must update, in the same work item:

1. **The brand's canonical website/source repository**.
2. **Silvia Dashboard**: `SilviaMogas/SilviaDashboard/config/brand-kit.json` and any verified local logo asset used by the Brand Kit UI.
3. **Signal Studio**: `SilviaMogas/signal-studio/brand-packs/canonical-overrides.json` plus the brand-pack definition/source mapping when needed.
4. Any other active surface that embeds the changed identity rather than reading it from those sources.

## Precedence

- The approved brand source in the brand's own repository is the factual source for brand identity.
- Silvia Dashboard is the portfolio-wide mirror and operator view.
- Signal Studio is the execution copy used for generation, adaptation and publishing.
- A stale downstream copy must never override a newer approved brand source.

## Drift check before completion

Before claiming a branding change is finished:
- compare name, tagline/positioning, colours, typography and logo reference across the brand repo, Dashboard and Signal Studio;
- confirm no known active surface still uses the retired value;
- preserve provenance/source references;
- never invent or substitute a logo when the official asset is missing;
- if one required repository cannot be updated, record the item as **brand-sync pending** and do not claim the change is fully implemented.

## Automation contract

Future automation may perform this synchronisation, but it must preserve the precedence above and report conflicts rather than silently choosing between contradictory sources.
