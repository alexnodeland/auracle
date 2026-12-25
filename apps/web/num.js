// Small arithmetic that more than one file wants. A helper (ADR-030), and one
// that reads no page, so a rule or a store may use it too. Unit-tested
// (tests/num.test.mjs), with what each does at its edges.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Absolute scale, not min–max across the visible bank: the old normalisation
// made the worst patch always read 0% and the best always 100%, so the widget
// could never say "it likes none of these". The logistic of the posterior mean
// is a fixed, monotone map.
export const sq = (u) => 1 / (1 + Math.exp(-u));
