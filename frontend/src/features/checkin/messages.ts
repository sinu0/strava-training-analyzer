import { defineMessages } from '@/i18n';

export const checkInMessages = defineMessages({
  pl: {
    title: 'Poranny check-in',
    subtitle: 'Jak się dziś czujesz? 20 sekund, cztery pytania.',
    done: 'Uzupełniono',
    scaleLegend: '1 – słabo … 5 – świetnie',
    edit: 'Zmień',
    save: 'Zapisz check-in',
    saving: 'Zapisywanie…',
    error: 'Nie udało się zapisać check-inu.',
    questions: {
      sleepQuality: { label: 'Sen', low: 'Bardzo zły', high: 'Świetny', short: 'Sen' },
      legFreshness: { label: 'Nogi', low: 'Ciężkie', high: 'Świeże', short: 'Nogi' },
      motivation: { label: 'Motywacja', low: 'Brak', high: 'Wysoka', short: 'Motywacja' },
      soreness: { label: 'Bolesność mięśni', low: 'Brak', high: 'Silna', short: 'Bolesność' },
    },
    outOfFive: '{value}/5',
  },
  en: {
    title: 'Morning check-in',
    subtitle: 'How do you feel today? 20 seconds, four questions.',
    done: 'Done',
    scaleLegend: '1 – poor … 5 – great',
    edit: 'Change',
    save: 'Save check-in',
    saving: 'Saving…',
    error: 'Could not save the check-in.',
    questions: {
      sleepQuality: { label: 'Sleep', low: 'Very poor', high: 'Great', short: 'Sleep' },
      legFreshness: { label: 'Legs', low: 'Heavy', high: 'Fresh', short: 'Legs' },
      motivation: { label: 'Motivation', low: 'None', high: 'High', short: 'Motivation' },
      soreness: { label: 'Muscle soreness', low: 'None', high: 'Severe', short: 'Soreness' },
    },
    outOfFive: '{value}/5',
  },
});
