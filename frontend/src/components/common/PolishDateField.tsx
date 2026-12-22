import { TextField, type TextFieldProps } from '@mui/material';
import { useEffect, useState } from 'react';

import { useI18n } from '@/i18n';

type PolishDateFieldProps = Omit<TextFieldProps, 'type' | 'value' | 'onChange'> & {
  value: string;
  onChange: (isoDate: string) => void;
  /** ISO start of the range this field ends: an earlier date is marked, not blocked. */
  notBefore?: string;
};

function formatIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : '';
}

/** 1.2.2026, 01/02/2026 or 01022026: a phone's numeric keyboard may have no separator. */
function parsePolishDate(value: string) {
  const text = value.trim();
  const match = /^(\d{1,2})[.\-/ ](\d{1,2})[.\-/ ](\d{4})$/.exec(text) ?? /^(\d{2})(\d{2})(\d{4})$/.exec(text);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

export default function PolishDateField({ value, onChange, notBefore, slotProps, ...props }: PolishDateFieldProps) {
  const { t, locale } = useI18n();
  const [displayValue, setDisplayValue] = useState(() => formatIsoDate(value));
  const [rejected, setRejected] = useState<string | null>(null);
  const problem = rejected != null ? t('common.dateRejected', { value: rejected })
    : value && notBefore && value < notBefore ? t('common.dateBeforeStart') : null;
  const htmlInputSlotProps = slotProps?.htmlInput;

  useEffect(() => {
    setDisplayValue(formatIsoDate(value));
  }, [value]);

  const commit = () => {
    setRejected(null);
    if (!displayValue.trim()) {
      onChange('');
      return;
    }
    const parsed = parsePolishDate(displayValue);
    if (parsed) {
      onChange(parsed);
      setDisplayValue(formatIsoDate(parsed));
    } else {
      // back to the value that is in force, so the field never shows a date that will not be saved
      setRejected(displayValue.trim());
      setDisplayValue(formatIsoDate(value));
    }
  };

  return (
    <TextField
      {...props}
      error={problem != null || props.error}
      helperText={problem ?? props.helperText}
      type="text"
      value={displayValue}
      placeholder={t('common.datePlaceholder')}
      onChange={(event) => {
        setRejected(null);
        setDisplayValue(event.target.value);
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        // currentTarget is the TextField's frame, the input is the target
        if (event.key === 'Enter') (event.target as HTMLElement).blur();
      }}
      slotProps={{
        ...slotProps,
        htmlInput: (ownerState) => ({
          ...(typeof htmlInputSlotProps === 'function'
            ? htmlInputSlotProps(ownerState)
            : htmlInputSlotProps),
          lang: locale,
          inputMode: 'numeric',
          maxLength: 10,
        }),
      }}
    />
  );
}
