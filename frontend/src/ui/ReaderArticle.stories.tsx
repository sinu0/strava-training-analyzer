import ReaderArticle from './ReaderArticle';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** Reader mode text in the trainer's media mode: a web page reduced to large plain text, sized from the saddle. */
const meta = {
  title: 'UI/ReaderArticle',
  component: ReaderArticle,
  args: {
    title: 'Dlaczego jazda w strefie 2 buduje formę',
    siteName: 'example.org',
    blocks: [
      { kind: 'PARAGRAPH', text: 'Spokojna jazda w drugiej strefie tętna rozwija bazę tlenową, na której opiera się każdy mocniejszy trening — bez zmęczenia, które psuje następny dzień.' },
      { kind: 'HEADING', text: 'Jak długo jeździć' },
      { kind: 'PARAGRAPH', text: 'Na początek wystarczy 45–60 minut. Z czasem wydłużaj jazdy, a nie podnoś mocy.' },
      { kind: 'LIST_ITEM', text: 'Kadencja 85–95 obr./min' },
      { kind: 'LIST_ITEM', text: 'Oddech pozwala mówić pełnymi zdaniami' },
      { kind: 'QUOTE', text: 'Jeździj spokojnie wtedy, gdy ma być spokojnie.' },
    ],
  },
} satisfies Meta<typeof ReaderArticle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const LargeText: Story = { args: { scale: 1.9 } };
