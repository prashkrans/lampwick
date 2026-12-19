/** Negative marking takes a fraction of the question's marks for each wrong answer. */
export const score = (correct: number, wrong: number, marks: number, negative: number) =>
  Math.round((correct * marks - wrong * marks * negative) * 100) / 100;

/** Billable time is rounded up to the chosen step. */
export const billable = (ms: number, stepMin: number) => (stepMin ? Math.ceil(ms / (stepMin * 60_000)) * stepMin * 60_000 : ms);

export const REVISION_GAPS = [1, 3, 7, 14, 30, 60]; // days
