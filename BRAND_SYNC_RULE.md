# Brand Kit Synchronisation Rule

Canonical website/brand source for Vital ID.

## Mandatory rule

Brand identity is a cross-repository contract. A change is **not complete** when it is updated in only one place.

Any change to a brand's logo/wordmark/favicon, colours, typography, brand name, tagline, positioning, product naming, voice, vocabulary, writing rules, claims, imagery/art direction, CTA or core messaging must update in the same work item:

1. The brand's canonical website/source repository.
2. Silvia Dashboard: `SilviaMogas/SilviaDashboard/config/brand-kit.json` and verified local logo assets.
3. Signal Studio: `SilviaMogas/signal-studio/brand-packs/canonical-overrides.json` plus brand-pack definitions/source mappings when needed.
4. Any other active surface that embeds the changed identity rather than reading it from those sources.

## Precedence

The approved brand source in the brand repository is the factual source. Silvia Dashboard is the portfolio mirror/operator view. Signal Studio is the execution copy. A stale downstream copy must never override a newer approved brand source.

## Drift check before completion

Compare name, tagline/positioning, colours, typography and logo reference across brand repo, Dashboard and Signal Studio. Confirm no active surface still uses a retired value. Preserve provenance. Never invent a logo. If a required repo cannot be updated, mark **brand-sync pending** and do not claim full implementation.

## Automation contract

Automation may synchronise these fields only if it preserves this precedence and reports conflicts rather than silently choosing between contradictory sources.
