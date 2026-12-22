import { TextField, type TextFieldProps } from '@mui/material';
import { useEffect, useState } from 'react';

import { useI18n } from '@/i18n';

type NumberFieldProps = Omit<TextFieldProps, 'type' | 'value' | 'onChange'> & {
  value: number | null;
  /** The typed number, or null while the field is empty or out of range. */
  onChange: (value: number | null) => void;
  min: number;
  max: number;
  step?: number | 'any';
};

/** Keeps what is being typed: a cleared field stays empty instead of jumping to a default, and a number out of range is explained. */
export default function NumberField({ value, onChange, min, max, step, slotProps, helperText, ...props }: NumberFieldProps) {
  const { t } = useI18n();
  const [text, setText] = useState(value == null ? '' : String(value));
  const [touched, setTouched] = useState(false);
  const inRange = (typed: string) => typed !== '' && Number(typed) >= min && Number(typed) <= max;

  // empty before anyone typed is data still loading, not a mistake
  const problem = !inRange(text) && (touched || text !== '');

  useEffect(() => {
    if (value != null) setText((typed) => (typed !== '' && Number(typed) === value ? typed : String(value)));
  }, [value]);

  return (
    <TextField
      {...props}
      type="number"
      value={text}
      error={problem}
      helperText={problem ? t('common.numberRange', { min, max }) : helperText}
      onChange={(event) => {
        setTouched(true);
        setText(event.target.value);
        onChange(inRange(event.target.value) ? Number(event.target.value) : null);
      }}
      slotProps={{ ...slotProps, htmlInput: { ...slotProps?.htmlInput, min, max, step } }}
    />
  );
}
