import { defineMessages } from '@/i18n';

export const moreMessages = defineMessages({
  pl: {
    title: 'Więcej',
    subtitle: 'Pełna pogoda, profil sportowy, zdrowie oraz kontrola danych w jednym miejscu.',
    groups: { athlete: 'Ty i warunki', app: 'Aplikacja' },
    items: {
      weather: { label: 'Pogoda', description: 'Prognoza, lokalizacje i ustawienia' },
      profile: { label: 'Profil', description: 'FTP, tętno i ustawienia sportowe' },
      health: { label: 'Zdrowie', description: 'Ręczny check-in i dostępność danych' },
      weight: { label: 'Masa ciała', description: 'Historia oraz cel masy' },
      data: { label: 'Dane', description: 'Synchronizacja, przeliczenia i diagnostyka' },
      settings: { label: 'Ustawienia', description: 'Integracje i konfiguracja aplikacji' },
    },
    shortcutsError: 'Nie udało się wczytać ustawień skrótów mobilnych.',
    shortcutsLoading: 'Wczytywanie skrótów mobilnych…',
  },
  en: {
    title: 'More',
    subtitle: 'Full weather, athlete profile, health and data control in one place.',
    groups: { athlete: 'You and conditions', app: 'App' },
    items: {
      weather: { label: 'Weather', description: 'Forecast, locations and settings' },
      profile: { label: 'Profile', description: 'FTP, heart rate and sport settings' },
      health: { label: 'Health', description: 'Manual check-in and data availability' },
      weight: { label: 'Body weight', description: 'History and weight goal' },
      data: { label: 'Data', description: 'Sync, recalculations and diagnostics' },
      settings: { label: 'Settings', description: 'Integrations and app configuration' },
    },
    shortcutsError: 'Could not load mobile shortcut settings.',
    shortcutsLoading: 'Loading mobile shortcuts…',
  },
});
