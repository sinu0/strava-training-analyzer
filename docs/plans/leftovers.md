# Leftovers

Open items collected on 2026-12-22 from four finished plans (`close-out`, `ui-redesign-v2`, `audit-fixes`, `architecture-cleanup`; read them with `git show 4ae8723b:docs/plans/<name>.md`). Their rules live in `DECISIONS.md` and `DESIGN_SYSTEM.md`.

## Done in the clean-up of 2026-12-22

- [x] History date filter uses the athlete's day (Europe/Warsaw), not UTC
- [x] Update a re-imported segment effort whose Strava id changed instead of failing on the unique key
- [x] Split the expected-RPE slope by source (IF with a meter, heart-rate share without)
- [x] Backend texts in the app language (`Accept-Language`)
- [x] Remove `STRAVA_WEBHOOK_TOKEN` (decided 2026-12-21: no webhook)
- [x] Remove merged branches, `do_usuniecia/` and `artifacts/`

## Agent

- [x] Ramp test without an FTP: the trainer ramps from 92 W, 12 W more a minute
- [x] Replace the README collage with shots of the current screens, then delete `Showcase.stories.tsx`
- [x] Show the tables on the ride page (matched rides, segments) without sideways scrolling on phones, as History does (`hideOnPhone`, `PhoneOnly`)
- [x] Check on real routes that harder/easier/longer still differ when a climb target is set: they do; the generator now tries several past routes per style, which brought the length close to the target
- [x] Move `components/common` parts used by one feature into that feature
- [x] Record visual baselines (`npm run test:visual -- --update-snapshots`); git-ignored, on this machine since 2026-12-22 (435 stories)

## On hold (each its own branch, ask first)

- [ ] React 19.3, MUI 9.6, TanStack Query: +11 kB of initial JS, the budget has ~2 kB left
- [ ] Spring Boot 4, Storybook 11 (also clears 7 dev-only npm advisories), ESLint 10, TypeScript 7
- [ ] Move the workout area to a feature package (skipped as risky)

## User

- [ ] Test the trainer on the Suito: checklist in `docs/WORKOUT_EXECUTION_PWA.md`
- [ ] Import a real `.zwo` file from another app
- [ ] Confirm or reject the two meter-failure periods in Settings → Sensors on the home server (locally: 2025-04-23…06-01 confirmed, 2023-08-27…09-16 rejected)
- [ ] Reclaim ~4.7 GB: `VACUUM FULL activities` after a backup (locks the table for seconds)
- [ ] Create the Gitea repo `strava-training-analyzer` with `REGISTRY_TOKEN` and `DEPLOY_KEY`; set the Strava callback domain to strava.mariuszpacek.pl
- [ ] Decide on the unmerged GitHub branch `claude/project-thread-iq6np2` (next-ride forecast on Today)
- [ ] Set a new date for the weight goal (the old one passed on 2026-10-01)
- [ ] Decide on optional features: outdoor-only gallery filter, filters for the ride map, weather advice that respects darkness
