import BalanceIcon from '@mui/icons-material/BalanceOutlined';
import BiotechIcon from '@mui/icons-material/BiotechOutlined';
import BoltIcon from '@mui/icons-material/BoltOutlined';
import { useArgs } from 'storybook/preview-api';
import { fn } from 'storybook/test';

import ChoiceCardGroup from './ChoiceCardGroup';

import type { Meta, StoryObj } from '@storybook/react-vite';

const OPTIONS = [
  { value: 'BALANCED_ADVISOR', label: 'Zrównoważony doradca', description: 'Ostrożnie, ale z jasną rekomendacją.', icon: <BalanceIcon /> },
  { value: 'CONSERVATIVE_SCIENTIST', label: 'Ostrożny naukowiec', description: 'Najpierw dane i niepewność.', icon: <BiotechIcon /> },
  { value: 'AGGRESSIVE_COACH', label: 'Wymagający trener', description: 'Krótko i ambitnie.', icon: <BoltIcon /> },
];

/**
 * Exclusive picker drawn as divided status rows (a vertical `ToggleButtonGroup`): icon, label, short
 * description and a check on the right. The chosen row gets an orange check — never a filled block.
 *
 * Used by `features/settings/preferences/LanguageSettings`, `ThemeModeSettings`, `AiLanguageSettings` and `AiCoachingStyleSettings`.
 *
 * Key props: `value` (`null` = nothing selected yet), `options`, `ariaLabel`, `disabled`, `onChange`.
 *
 * Do: reuse it for any 2–3 option setting with explanations. Don't: use it for more than ~4 options
 * (use a select) or for on/off (use a switch).
 */
const meta = {
  title: 'UI/ChoiceCardGroup',
  component: ChoiceCardGroup<string>,
  args: { value: 'BALANCED_ADVISOR', options: OPTIONS, ariaLabel: 'Styl coachingu', disabled: false, onChange: fn() },
  render: function Render(args) {
    const [, updateArgs] = useArgs();
    return <ChoiceCardGroup {...args} onChange={(value) => { args.onChange(value); updateArgs({ value }); }} />;
  },
} satisfies Meta<typeof ChoiceCardGroup<string>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const TwoOptions: Story = { args: { options: OPTIONS.slice(0, 2) } };

/** Saved value unknown or not loaded yet: nothing is selected. */
export const NoSelection: Story = { args: { value: null } };

export const Disabled: Story = { args: { disabled: true } };
