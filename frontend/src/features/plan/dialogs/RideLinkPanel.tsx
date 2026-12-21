import { Alert, Box, Button, List, ListItemButton, ListItemText } from '@mui/material';
import { isAxiosError } from 'axios';
import { useState } from 'react';

import { useLinkRide, useRideCandidates } from '@/hooks/useTrainingPlan';
import { getLocale } from '@/i18n';
import { EmptyValue } from '@/ui';

import { trainingMessages } from './messages';

// 404: no finished run of this plan (marked done by hand), so nothing to link
function candidatesMessage(error: unknown) {
  if (!error) return 'calendarDayDialog.linkRideNone';
  return isAxiosError(error) && error.response?.status === 404 ? 'calendarDayDialog.linkRideNoRun' : 'calendarDayDialog.linkRideLoadFailed';
}

/** Lets the rider pick the ride for a finished run that automatic matching left unlinked or AMBIGUOUS. */
export default function RideLinkPanel({ planId, onLinked }: { planId: string; onLinked: () => void }) {
  const t = trainingMessages.useT();
  const [open, setOpen] = useState(false);
  const candidates = useRideCandidates(planId, open);
  const link = useLinkRide();
  const rides = candidates.data ?? [];

  return (
    <Box sx={{ mt: 2 }}>
      {!open && <Button size="small" variant="outlined" onClick={() => setOpen(true)}>{t('calendarDayDialog.linkRide')}</Button>}
      {!!open && !!candidates.isLoading && <EmptyValue label={t('calendarDayDialog.linkRideLoading')} showLabel />}
      {!!open && !candidates.isLoading && rides.length === 0 && (
        <EmptyValue label={t(candidatesMessage(candidates.error))} showLabel />
      )}
      {!!link.isError && <Alert severity="error" sx={{ mb: 1 }}>{t('calendarDayDialog.linkRideFailed')}</Alert>}
      {rides.length > 0 && (
        <List dense disablePadding>
          {rides.map((ride) => (
            <ListItemButton key={ride.id} disabled={link.isPending}
              onClick={() => link.mutate({ planId, activityId: ride.id }, { onSuccess: onLinked })}>
              <ListItemText primary={ride.name ?? ride.sportType}
                secondary={`${new Date(ride.startedAt).toLocaleString(getLocale(), { dateStyle: 'medium', timeStyle: 'short' })}${ride.elapsedTimeSec != null ? ` · ${Math.round(ride.elapsedTimeSec / 60)} min` : ''}`} />
            </ListItemButton>
          ))}
        </List>
      )}
    </Box>
  );
}
