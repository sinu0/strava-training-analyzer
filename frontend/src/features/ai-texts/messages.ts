import { defineMessages } from '@/i18n';

export const aiTextsMessages = defineMessages({
  pl: {
    today: { title: 'Opis dnia', description: 'Stan na rano, przed dzisiejszą jazdą' },
    ride: { title: 'Komentarz do jazdy', description: 'Na tle Twoich typowych jazd z ostatnich 60 dni' },
    author: 'Napisane przez AI na podstawie Twoich danych.',
    writing: 'AI pisze…',
    write: 'Napisz komentarz',
    failed: 'Nie udało się napisać tekstu.',
    retry: 'Spróbuj ponownie',
  },
  en: {
    today: { title: 'Your day explained', description: 'As of this morning, before today\'s ride' },
    ride: { title: 'Ride comment', description: 'Compared with your usual rides of the last 60 days' },
    author: 'Written by AI from your data, in Polish.',
    writing: 'AI is writing…',
    write: 'Write a comment',
    failed: 'The text could not be written.',
    retry: 'Try again',
  },
});
