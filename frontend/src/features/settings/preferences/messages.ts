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

export const aiProviderSettingsMessages = defineMessages({
  pl: {
    title: 'Dostawca AI',
    description: 'Klucz jest przechowywany w postaci zaszyfrowanej i nigdy nie jest tu pokazywany. Zapisanie i sprawdzenie połączenia nie wysyła danych treningowych.',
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
    description: 'The key is stored encrypted and is never shown here. Saving and checking the connection sends no training data.',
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

export const aiTextsSettingsMessages = defineMessages({
  pl: {
    title: 'Teksty AI',
    description: 'Po włączeniu aplikacja wysyła dostawcy powyżej liczby z danego dnia lub jazdy: obciążenie, moc, tętno, formę i zaplanowany trening z jego opisem. Nie wysyła nazwiska, nazwy jazdy ani trasy. Za każdy nowy tekst płacisz dostawcy.',
    switch: 'Opis dnia i komentarze do jazd',
    noProvider: 'Najpierw zapisz dostawcę powyżej.',
    error: 'Nie udało się zapisać.',
  },
  en: {
    title: 'AI texts',
    description: 'When this is on, the app sends the provider above the numbers of a day or a ride: load, power, heart rate, form and the planned workout with its description. It does not send your name, the ride\'s name or the route. You pay the provider for every new text.',
    switch: 'Day explanation and ride comments',
    noProvider: 'Save a provider above first.',
    error: 'Could not save.',
  },
});
