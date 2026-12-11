import { useState } from 'react';
import {
  formatParameterNumber,
  parseParameterNumber,
  snapToStep,
} from './parameterFormatting';

interface NumericValueInputProps {
  value: number;
  step: number;
  min: number;
  max: number;
  label: string;
  className?: string;
  /** Disables editing; mirrors the companion slider's disabled state. */
  disabled?: boolean;
  /** Formats the unfocused display; defaults to formatParameterNumber. */
  format?: (value: number) => string;
  /** Parses a typed draft; defaults to parseParameterNumber. */
  parse?: (text: string) => number | null;
  onCommit: (value: number) => void;
}

/**
 * Editable companion to a numeric slider. Shows the formatted value as
 * text while unfocused and lets the user type an exact number; the draft
 * is clamped and snapped to the parameter step on commit, and invalid or
 * unchanged drafts revert to the stored value.
 */
export function NumericValueInput({
  value,
  step,
  min,
  max,
  label,
  className,
  disabled = false,
  format,
  parse,
  onCommit,
}: NumericValueInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const formatValue = format ?? ((current: number) => formatParameterNumber(current, step));
  const parseValue = parse ?? parseParameterNumber;
  const commit = () => {
    if (draft === null) {
      return;
    }
    const parsed = parseValue(draft);
    setDraft(null);
    if (parsed === null) {
      return;
    }
    const next = snapToStep(parsed, min, max, step);
    if (next !== value) {
      onCommit(next);
    }
  };

  return (
    <input
      className={className ?? 'node-parameter-value'}
      type="text"
      inputMode="decimal"
      disabled={disabled}
      value={draft ?? formatValue(value)}
      aria-label={`${label} value`}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter') {
          event.preventDefault();
          commit();
          event.currentTarget.blur();
        } else if (event.key === 'Escape') {
          setDraft(null);
          event.currentTarget.blur();
        }
      }}
      onFocus={() => setDraft(formatValue(value))}
      onBlur={commit}
      onChange={(event) => setDraft(event.target.value)}
    />
  );
}