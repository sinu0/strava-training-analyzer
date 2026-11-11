import PwaCapabilityBanner from './PwaCapabilityBanner';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Warning that offline workout recording needs HTTPS (a secure context with a service worker).
 * Renders nothing when the PWA is offline-ready. Used by `features/today/TodayPage.tsx` and
 * `features/workout/ScheduledWorkoutPage.tsx`. No props — it reads `pwaCapability()`.
 *
 * Storybook runs on localhost (a secure context), so `Default` renders nothing; `InsecureContext`
 * shows the warning. Do: keep the text in i18n
 * (`common.pwaHttpsRequired`). Don't: block the page — it is advisory only.
 */
const meta = {
  title: 'Components/PwaCapabilityBanner',
  component: PwaCapabilityBanner,
} satisfies Meta<typeof PwaCapabilityBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Plain-HTTP LAN access: the warning. Simulated by hiding the secure context for this story. */
export const InsecureContext: Story = {
  beforeEach: () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    return () => {
      delete (window as { isSecureContext?: boolean }).isSecureContext;
    };
  },
};
