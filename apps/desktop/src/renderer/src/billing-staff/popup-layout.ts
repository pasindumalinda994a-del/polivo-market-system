/**
 * Root of a popup view inside the fixed-height popup body. Exactly one child should take the
 * remaining height (`TableContainer fill`, `ScrollPanel`, or a `POPUP_COLUMNS` row); every other
 * child keeps its natural height so the popup body itself never scrolls.
 */
export const POPUP_VIEW = "flex min-h-0 flex-1 flex-col gap-3";

/** Two-column row that fills the remaining height; each column scrolls on its own. */
export const POPUP_COLUMNS = "grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-3";

/** One column of `POPUP_COLUMNS`. */
export const POPUP_COLUMN = "flex min-h-0 flex-col gap-3";
