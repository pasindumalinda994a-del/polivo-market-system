# Phase 43E keyboard entry contracts

Scoped to the Billing Staff Buyer Bill popup. Cashier `billing-shortcuts.ts` is unchanged.

| Key | Behaviour |
| --- | --- |
| F10 (dashboard) | Open Buyer Bill; focus buyer |
| F10 (active Buyer Bill) | Validate → durable save → close → refresh dashboard |
| Enter | Advance field order; on rent, accept line (with blank-rent confirm) |
| Held / repeated Enter | Ignored by `EnterSubmitGuard` while pending |
| + / = in vegetable | Recall previous successful vegetable (and package) from this draft session |
| + / = in price | Recall previous successful unit price into Price / kg; advance to quantity |
| Esc | Close suggestion/inline via Phase 43B layers; unsaved primary stays guarded |
| Tab / Shift+Tab | Native next/previous control |

## Field order

Buyer → Farmer → Vegetable → Package → Gross → Price → Quantity → Rent → Add line.

## Blank rent

When configured rent is positive and the rent field is blank, the first Enter prompts confirmation; the second Enter accepts the configured default for preview. Blank does not mean zero in that case.

## Recall scope

Previous vegetable and price come from the last successfully accepted line in the current popup session (including after reload of an existing draft’s last line). Changing buyer does not invent cross-buyer price history. Price is not auto-filled on vegetable select; empty `+` on vegetable or price shows a non-error info line.
