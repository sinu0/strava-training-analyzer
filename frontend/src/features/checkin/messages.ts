import { defineMessages } from '@/i18n';

export const checkInMessages = defineMessages({
  pl: {
    title: 'Poranny check-in',
    subtitle: 'Jak się dziś czujesz? 20 sekund, cztery pytania.',
    doneTitle: 'Check-in zapisany',
    edit: 'Zmień',
    save: 'Zapisz check-in',
    saving: 'Zapisywanie…',
    error: 'Nie udało się zapisać check-inu.',
    questions: {
      sleepQuality: { label: 'Sen', low: 'Bardzo zły', high: 'Świetny' },
      legFreshness: { label: 'Nogi', low: 'Ciężkie', high: 'Świeże' },
      motivation: { label: 'Motywacja', low: 'Brak', high: 'Wysoka' },
      soreness: { label: 'Bolesność mięśni', low: 'Brak', high: 'Silna' },
    },
    summary: 'Sen {sleepQuality}/5 · Nogi {legFreshness}/5 · Motywacja {motivation}/5 · Bolesność {soreness}/5',
  },
  en: {
    title: 'Morning check-in',
    subtitle: 'How do you feel today? 20 seconds, four questions.',
    doneTitle: 'Check-in saved',
    edit: 'Change',
    save: 'Save check-in',
    saving: 'Saving…',
    error: 'Could not save the check-in.',
    questions: {
      sleepQuality: { label: 'Sleep', low: 'Very poor', high: 'Great' },
      legFreshness: { label: 'Legs', low: 'Heavy', high: 'Fresh' },
      motivation: { label: 'Motivation', low: 'None', high: 'High' },
      soreness: { label: 'Muscle soreness', low: 'None', high: 'Severe' },
    },
    summary: 'Sleep {sleepQuality}/5 · Legs {legFreshness}/5 · Motivation {motivation}/5 · Soreness {soreness}/5',
  },
});
