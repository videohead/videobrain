export function formatParameterNumber(value: number, step: number): string {
  if (Math.abs(step) >= 1) {
    return value.toFixed(0);
  }
  if (Math.abs(step) >= 0.1) {
    return value.toFixed(1);
  }
  return value.toFixed(2);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function snapToStep(
  value: number,
  min: number,
  max: number,
  step: number,
): number {
  const snapped = min + Math.round((value - min) / step) * step;
  return Number(clamp(snapped, min, max).toFixed(10));
}

/**
 * Parses free text typed into a numeric parameter readout. Accepts an
 * optional leading sign, digits, and a single decimal separator. Returns
 * null for anything else so callers can revert the draft instead of
 * committing NaN.
 */
export function parseParameterNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}
