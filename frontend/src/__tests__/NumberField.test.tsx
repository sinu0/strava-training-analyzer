import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import NumberField from '@/components/common/NumberField';

function Form() {
  const [value, setValue] = useState<number | null>(40);
  return <><NumberField label="Dystans" value={value} onChange={setValue} min={20} max={220} /><output>{String(value)}</output>
    <button type="button" onClick={() => setValue(100)}>sto</button></>;
}

describe('NumberField', () => {
  it('stays empty while a new number is typed and reports only numbers in range', () => {
    render(<Form />);
    const input = screen.getByLabelText('Dystans') as HTMLInputElement;
    const type = (value: string) => fireEvent.change(input, { target: { value } });
    const state = () => [input.value, screen.getByRole('status').textContent, screen.queryByText('Wpisz liczbę od 20 do 220.') != null];

    type('');
    expect(state()).toEqual(['', 'null', true]);
    type('8');
    expect(state()).toEqual(['8', 'null', true]);
    type('80');
    expect(state()).toEqual(['80', '80', false]);
    type('5000');
    expect(state()).toEqual(['5000', 'null', true]);

    fireEvent.click(screen.getByText('sto'));
    expect(state()).toEqual(['100', '100', false]);
  });
});
