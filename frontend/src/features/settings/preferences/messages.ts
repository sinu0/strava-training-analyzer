import { defineMessages } from '@/i18n';

export const languageSettingsMessages = defineMessages({
  pl: {
    title: 'Język / Language',
    description: 'Wybierz język interfejsu aplikacji.',
    ariaLabel: 'Język interfejsu',
    pl: {
      label: 'Polski',
      description: 'Interfejs w języku polskim',
    },
    en: {
      label: 'English',
      description: 'Interface in English',
    },
  },
  en: {
    title: 'Język / Language',
    description: 'Choose the app interface language.',
    ariaLabel: 'Interface language',
    pl: {
      label: 'Polski',
      description: 'Interface in Polish',
    },
    en: {
      label: 'English',
      description: 'Interface in English',
    },
  },
});

export const aiLanguageSettingsMessages = defineMessages({
  pl: {
    title: 'Język AI',
    description: 'W jakim języku AI pisze notatki do treningów, predykcje i odpowiedzi na pytania.',
    ariaLabel: 'Język tekstów generowanych przez AI',
    hint: 'Dotyczy nowo generowanych treści — istniejące notatki i predykcje zostają w dotychczasowym języku (odśwież je, aby wygenerować ponownie).',
    loadError: 'Nie udało się wczytać ustawień AI.',
    saveError: 'Nie udało się zapisać języka AI.',
    pl: {
      label: 'Polski',
      description: 'AI odpowiada po polsku',
    },
    en: {
      label: 'English',
      description: 'AI odpowiada po angielsku',
    },
  },
  en: {
    title: 'AI language',
    description: 'The language AI uses for workout notes, predictions and answers to your questions.',
    ariaLabel: 'Language of AI-generated text',
    hint: 'Applies to newly generated content — existing notes and predictions keep their language (refresh them to regenerate).',
    loadError: 'Could not load AI settings.',
    saveError: 'Could not save the AI language.',
    pl: {
      label: 'Polski',
      description: 'AI answers in Polish',
    },
    en: {
      label: 'English',
      description: 'AI answers in English',
    },
  },
});

export const aiCoachingStyleMessages = defineMessages({
  pl: {
    title: 'Styl coachingu AI',
    description: 'Jak AI formułuje zalecenia: ton, poziom ostrożności i nacisk na progres.',
    ariaLabel: 'Styl coachingu AI',
    saveError: 'Nie udało się zapisać stylu coachingu.',
    BALANCED_ADVISOR: { label: 'Zrównoważony', description: 'Dane i samopoczucie po równo, bezpieczny progres' },
    CONSERVATIVE_SCIENTIST: { label: 'Ostrożny naukowiec', description: 'Precyzyjnie, zachowawczo, z naciskiem na regenerację' },
    AGGRESSIVE_COACH: { label: 'Wymagający trener', description: 'Motywuje i dociska, gdy dane na to pozwalają' },
  },
  en: {
    title: 'AI coaching style',
    description: 'How AI phrases its advice: tone, caution and emphasis on progression.',
    ariaLabel: 'AI coaching style',
    saveError: 'Could not save the coaching style.',
    BALANCED_ADVISOR: { label: 'Balanced', description: 'Data and how you feel weighed equally, safe progression' },
    CONSERVATIVE_SCIENTIST: { label: 'Cautious scientist', description: 'Precise, conservative, recovery first' },
    AGGRESSIVE_COACH: { label: 'Demanding coach', description: 'Motivates and pushes when the data allows' },
  },
});

export const aiProviderSettingsMessages = defineMessages({
  pl: {
    title: 'Dostawca AI',
    description: 'Klucz jest przechowywany w postaci zaszyfrowanej i nigdy nie jest tu pokazywany. Zapisanie nie uruchamia żadnych analiz, a sprawdzenie połączenia nie wysyła danych treningowych.',
    provider: 'Dostawca',
    other: 'Inny (API zgodne z OpenAI)',
    baseUrl: 'Adres API',
    baseUrlHelp: 'Na przykład https://api.example.com/v1. Adres http:// działa tylko bez klucza.',
    model: 'Model',
    modelHelp: 'Dokładna nazwa modelu z dokumentacji dostawcy.',
    apiKey: 'Klucz API',
    apiKeyHelp: 'Utworzysz go na stronie dostawcy.',
    apiKeyKept: 'Klucz jest zapisany. Zostaw puste, aby go nie zmieniać.',
    save: 'Zapisz i sprawdź',
    delete: 'Usuń dostawcę',
    deleteTitle: 'Usunąć dostawcę AI?',
    deleteMessage: 'Adres, model i klucz zostaną usunięte z aplikacji. Klucz nadal będzie ważny u dostawcy, dopóki go tam nie unieważnisz.',
    loadError: 'Nie udało się wczytać dostawcy AI.',
    saveError: 'Nie udało się zapisać. Sprawdź adres (z kluczem musi zaczynać się od https://) i nazwę modelu.',
    checkError: 'Zapisano, ale nie udało się sprawdzić połączenia.',
    deleteError: 'Nie udało się usunąć dostawcy.',
    check: {
      OK: 'Zapisano. Połączenie działa.',
      BAD_KEY: 'Zapisano, ale dostawca odrzucił klucz.',
      NOT_FOUND: 'Zapisano, ale pod tym adresem nie ma takiego modelu.',
      REJECTED: 'Zapisano, ale dostawca odrzucił zapytanie.',
      UNREACHABLE: 'Zapisano, ale dostawca nie odpowiada.',
    },
  },
  en: {
    title: 'AI provider',
    description: 'The key is stored encrypted and is never shown here. Saving starts no analysis, and the connection check sends no training data.',
    provider: 'Provider',
    other: 'Other (OpenAI-compatible API)',
    baseUrl: 'API address',
    baseUrlHelp: 'For example https://api.example.com/v1. An http:// address works only without a key.',
    model: 'Model',
    modelHelp: 'The exact model name from the provider\'s documentation.',
    apiKey: 'API key',
    apiKeyHelp: 'Create it on the provider\'s website.',
    apiKeyKept: 'A key is saved. Leave empty to keep it.',
    save: 'Save and check',
    delete: 'Remove provider',
    deleteTitle: 'Remove the AI provider?',
    deleteMessage: 'The address, model and key will be deleted from the app. The key stays valid at the provider until you revoke it there.',
    loadError: 'Could not load the AI provider.',
    saveError: 'Could not save. Check the address (with a key it must start with https://) and the model name.',
    checkError: 'Saved, but the connection could not be checked.',
    deleteError: 'Could not remove the provider.',
    check: {
      OK: 'Saved. The connection works.',
      BAD_KEY: 'Saved, but the provider rejected the key.',
      NOT_FOUND: 'Saved, but there is no such model at this address.',
      REJECTED: 'Saved, but the provider rejected the request.',
      UNREACHABLE: 'Saved, but the provider does not respond.',
    },
  },
});
