# Phase 43J — Return stock lot contracts

## Schema (`025`)

`return_lots` stores received / available weights with:

- `cost_basis_status = 'undetermined'`
- `resold_weight_hundredths = 0`
- `disposed_weight_hundredths = 0`

## Behaviour

- Tables exist for future approved commits
- 43J commit path does **not** insert lots while Decision **06** is unresolved
- Resale (U29) and disposal (U30) remain Phase **43K**
- Profit/Loss must stay “Not Yet Determined” — never fabricate Rs.0 profit
