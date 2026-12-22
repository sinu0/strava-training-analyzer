import type { AiText } from '@/features/ai-texts/useAiText';

export const aiTodayText: AiText = {
  available: true,
  summary: 'Jesteś zmęczony po twardym tygodniu: Świeżość (TSB) wynosi -18, więc dziś lepszy będzie spokojny trening.',
  points: [
    'W ostatnich 7 dniach było więcej obciążenia niż zwykle, to główny powód zmęczenia.',
    'Ostatni przejazd miał 140 TSS i był dwa dni temu.',
    'Dziś wybierz spokojną jazdę w strefie 2 albo odpoczynek.',
  ],
  createdAt: '2026-09-04T05:00:00Z',
};

export const aiRideText: AiText = {
  available: true,
  summary: 'Spokojna, długa jazda wytrzymałościowa: 150 min i TSS 95, czyli więcej niż zwykle.',
  points: [
    'Intensywność umiarkowana (IF 0,72), moc równa (VI 1,04).',
    'Rozjazd tętna i mocy 3,1 % jest dobry: wytrzymałość tlenowa trzyma się na tym dystansie.',
    'Wniosek: kolejny dzień lżejszy, żeby oddać zmęczenie z dłuższej jazdy.',
  ],
  createdAt: '2026-09-04T18:00:00Z',
};
