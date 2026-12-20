import { Route, Routes } from 'react-router-dom';

import AppLayout from '@/components/layout/AppLayout';
import NotFoundPage from '@/pages/NotFoundPage';

import type { Meta, StoryObj } from '@storybook/react-vite';

/** The 404 in the real shell (no mockup): a hero panel with the illustration, display title and the way back. */
const meta = {
  title: 'Reference/Screens/NotFound',
  parameters: { layout: 'fullscreen', route: '/does-not-exist' },
  globals: { viewport: { value: 'mockup' } },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const Screen = () => <Routes><Route element={<AppLayout />}><Route path="*" element={<NotFoundPage />} /></Route></Routes>;

export const Default: Story = { render: () => <Screen /> };
export const Phone: Story = { render: () => <Screen />, globals: { viewport: { value: 'mobile1' } } };
