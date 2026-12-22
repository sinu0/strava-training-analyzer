import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import PolishDateField from '@/components/common/PolishDateField';

describe('PolishDateField', () => {
  it('shows and emits dates in an explicit Polish format', () => {
    const onChange = vi.fn();
    render(<PolishDateField label="Od" value="2026-08-21" onChange={onChange} />);

    const input = screen.getByLabelText('Od');
    expect(input.getAttribute('placeholder')).toBe('DD.MM.RRRR');
    expect((input as HTMLInputElement).value).toBe('21.08.2026');

    fireEvent.change(input, { target: { value: '22.08.2026' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith('2026-08-22');
  });

  it.each(['1.2.2026', '01/02/2026', '01022026', '1 2 2026'])('understands %s', (typed) => {
    const onChange = vi.fn();
    render(<PolishDateField label="Od" value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Od'), { target: { value: typed } });
    fireEvent.blur(screen.getByLabelText('Od'));
    expect(onChange).toHaveBeenCalledWith('2026-02-01');
  });

  it('accepts the date on Enter', () => {
    const onChange = vi.fn();
    render(<PolishDateField label="Od" value="" onChange={onChange} />);
    const input = screen.getByLabelText('Od');
    input.focus();
    fireEvent.change(input, { target: { value: '1.2.2026' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('2026-02-01');
  });

  it('marks an end before the start of its range', () => {
    const { rerender } = render(<PolishDateField label="Do" value="2026-06-01" notBefore="2026-08-01" onChange={vi.fn()} />);
    expect(screen.getByText('Wcześniej niż data początkowa.')).toBeDefined();
    rerender(<PolishDateField label="Do" value="2026-08-01" notBefore="2026-08-01" onChange={vi.fn()} />);
    expect(screen.queryByText('Wcześniej niż data początkowa.')).toBeNull();
  });

  it('says why a date was rejected and goes back to the last good one', () => {
    const onChange = vi.fn();
    render(<PolishDateField label="Od" value="2026-08-21" onChange={onChange} />);
    const input = screen.getByLabelText('Od') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '31.02.2026' } });
    fireEvent.blur(input);

    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe('21.08.2026');
    expect(screen.getByText(/31\.02\.2026.*nie jest poprawna data/)).toBeDefined();

    fireEvent.change(input, { target: { value: '2' } });
    expect(screen.queryByText(/nie jest poprawna data/)).toBeNull();
  });
});
