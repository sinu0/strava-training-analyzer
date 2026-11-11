# UI redesign — direction mockups (ChatGPT)

Input: `current-dashboard.webp` (Storybook `showcase--dashboard`). Three variants: `variant-{1,2,3}.webp`.
Shown in Storybook under `Design/Redesign proposals`.

Prompt (Polish, deliberately direction-only, one line):

> Jesteś starszym product designerem w studiu, które projektuje aplikacje dla marek sportowych premium. Załączam zrzut głównego pulpitu mojej aplikacji do analizy treningu kolarskiego (dane ze Stravy, forma, obciążenie, regeneracja, trening na dziś na trenażerze). Chcę, żeby wyglądała jak dopracowany produkt komercyjny, którego nikt nie weźmie za wygenerowany przez AI ani za szablon dashboardu: własny charakter, pewna typografia, wyraźna hierarchia, oddech i detale, po których widać rękę projektanta. Zostaw ciemny motyw i polski interfejs, ale nie trzymaj się obecnego układu, jeśli inny lepiej służy kolarzowi, który rano chce wiedzieć, jak się czuje i co dziś jeździć. Unikaj klisz AI-dashboardów: identycznych zaokrąglonych kart, poświat i gradientów, ikonki przy każdej liczbie, stockowego zdjęcia w nagłówku. Pokaż jeden pełny ekran desktop 16:10 z realistycznymi danymi.

Variant 2 (same chat): „Zrób drugą, wyraźnie inną interpretację tego samego kierunku: inny układ i inny charakter, nie wariację kolorystyczną.”

Variant 3 (same chat): „I trzecią, znów wyraźnie inną od dwóch poprzednich: odważniejszą, bardziej redakcyjną, jak aplikacja, którą marka kolarska pokazałaby na swojej stronie.”

## Round 2 — real Today page

Input: `today-real-desktop.webp` (the running app at `/`, dark, real data including the gaps). Output: `today-variant-{1,2,3}.webp`.
Same follow-ups for variants 2 and 3. First message:

> Jesteś starszym product designerem w studiu, które projektuje aplikacje dla marek sportowych premium. Załączam prawdziwy zrzut ekranu „Dzisiaj” z mojej aplikacji do analizy treningu kolarskiego, z prawdziwymi danymi, łącznie z brakami. Chcę, żeby ten ekran wyglądał jak dopracowany produkt komercyjny, którego nikt nie weźmie za wygenerowany przez AI ani za szablon dashboardu: własny charakter, pewna typografia, wyraźna hierarchia, oddech i detale, po których widać rękę projektanta. Zachowaj to, co ekran naprawdę robi (poranny check-in, stan treningowy, rekomendacja dnia, ostatni trening, regeneracja, obciążenie, następny trening, pogoda), ale sam zdecyduj, co jest najważniejsze i jak to ułożyć dla kolarza, który rano chce wiedzieć, jak się czuje i co dziś jeździć. Braki danych to normalny stan tej aplikacji, więc mają wyglądać godnie, a nie jak błąd. Zostaw ciemny motyw i polski interfejs. Unikaj klisz AI-dashboardów: identycznych zaokrąglonych kart, poświat i gradientów, ikonki przy każdej liczbie, stockowego zdjęcia w nagłówku. Pokaż jeden pełny ekran desktop 16:10.

Mix (`today-mix-1-2.webp`, same chat): „Wszystkie trzy wyszły dość podobne. Połącz pierwszą i drugą w jedną wersję: z pierwszej spokój, kompaktowość i czytelność, z drugiej wąski pasek ikon, wskaźnik gotowości i check-in obok rekomendacji. Tym razem odważ się bardziej odejść od siatki jednakowych kafelków, żeby ekran miał jedną wyraźną oś i rytm, a nie mozaikę pudełek. Ten sam ekran, te same dane, desktop 16:10.”

## Round 3 — chosen direction (Mix 1 + 2) on the other screens

Same chat; real screenshots attached where noted (`real-*.webp`). Output files:
`plan-calendar.webp`, `plan-library.webp`, `workout-player.webp` (simulated trainer), `plan-scenario.webp`, `today-mobile.webp`,
`today-full.webp`, `activity-detail.webp`, `analysis-compare.webp`, `today-light.webp`, `components-sheet.webp`.
Each prompt named the screen, what it does for the rider and the constraint (no tile mosaic, icon rail, 16:10) — no layout.
