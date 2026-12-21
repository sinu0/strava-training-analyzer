import MonitorWeightIcon from '@mui/icons-material/MonitorWeightOutlined';
import { Box, Button, CircularProgress, Divider, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';

import PolishDateField from '@/components/common/PolishDateField';
import { useProfile, useUpdateProfile } from '@/features/profile/useProfile';
import {
  buildProfileUpdate,
  PROFILE_LIMITS,
  profileFormFrom,
  validateProfileForm,
  type NumericProfileField,
  type ProfileForm,
} from '@/features/settings/athleteProfileForm';
import { settingsMessages } from '@/features/settings/messages';
import { getLocale } from '@/i18n';
import { SettingsSection, SettingsStack, EmptyValue, Metric, SkeletonCard, StatusList, StatusRow } from '@/ui';

const NUMERIC_FIELDS: { field: NumericProfileField; label: 'ftp' | 'lthr' | 'maxHr' | 'restingHr'; unit: string }[] = [
  { field: 'ftpWatts', label: 'ftp', unit: 'W' },
  { field: 'lthrBpm', label: 'lthr', unit: 'bpm' },
  { field: 'maxHrBpm', label: 'maxHr', unit: 'bpm' },
  { field: 'restingHrBpm', label: 'restingHr', unit: 'bpm' },
];

/** Saved thresholds as a hero row, then one form (personal + thresholds) with a single primary save. */
export default function AthleteTab() {
  const t = settingsMessages.useT();
  const profileQuery = useProfile();
  const updateProfile = useUpdateProfile();
  const profile = profileQuery.data;
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [status, setStatus] = useState<'saved' | 'noChanges' | null>(null);

  // Reset the form only when the saved profile actually changes (not on every refetch).
  const profileVersion = profile ? `${profile.id}:${profile.updatedAt}` : null;
  useEffect(() => {
    if (profile) setForm(profileFormFrom(profile));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileVersion]);

  if (profileQuery.isLoading || (profile && !form)) return <SkeletonCard height={360} />;
  if (!profile || !form) return <Typography variant="body2" color="text.secondary">{t('athlete.loadError')}</Typography>;

  const errors = validateProfileForm(form);
  const hasErrors = Object.keys(errors).length > 0;
  const change = (patch: Partial<ProfileForm>) => {
    setStatus(null);
    setForm((current) => (current ? { ...current, ...patch } : current));
  };

  const save = () => {
    const update = buildProfileUpdate(profile, form);
    if (Object.keys(update).length === 0) {
      setStatus('noChanges');
      return;
    }
    updateProfile.mutate(update, { onSuccess: () => setStatus('saved') });
  };

  const savedValue = (field: NumericProfileField) => profile[field] ?? null;

  return (
    <SettingsStack>
      <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', gap: { xs: 2.5, md: 4 } }}>
        {NUMERIC_FIELDS.map(({ field, label, unit }) => {
          const value = savedValue(field);
          return (
            <Metric key={field} variant="hero" size="lg" label={t(`athlete.short.${label}`)}
              value={value != null ? value : <EmptyValue label={t('athlete.noValue')} />} unit={value != null ? unit : undefined} />
          );
        })}
      </Stack>

      <SettingsSection title={t('athlete.thresholdsTitle')} description={t('athlete.description')}>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          {NUMERIC_FIELDS.map(({ field, label }) => {
            const { min, max } = PROFILE_LIMITS[field];
            const error = errors[field];
            return (
              <Grid key={field} size={{ xs: 12, sm: 6 }}>
                <TextField
                  label={t(`athlete.fields.${label}`)}
                  type="number"
                  fullWidth
                  size="small"
                  value={form[field]}
                  error={Boolean(error)}
                  helperText={error ? t('athlete.outOfRange', error) : t(`athlete.fields.${label}Helper`, { min, max })}
                  onChange={(event) => change({ [field]: event.target.value } as Partial<ProfileForm>)}
                  slotProps={{ htmlInput: { min, max, inputMode: 'numeric' } }}
                />
              </Grid>
            );
          })}
        </Grid>
      </SettingsSection>

      <SettingsSection title={t('athlete.personalTitle')}>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, sm: 7 }}>
            <TextField
              label={t('athlete.fields.name')}
              fullWidth
              size="small"
              value={form.name}
              onChange={(event) => change({ name: event.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 5 }}>
            <PolishDateField
              label={t('athlete.fields.dateOfBirth')}
              fullWidth
              size="small"
              value={form.dateOfBirth}
              onChange={(dateOfBirth) => change({ dateOfBirth })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label={t('athlete.fields.height')}
              type="number"
              fullWidth
              size="small"
              value={form.heightCm}
              error={Boolean(errors.heightCm)}
              helperText={errors.heightCm ? t('athlete.outOfRange', errors.heightCm) : t('athlete.fields.heightHelper')}
              onChange={(event) => change({ heightCm: event.target.value })}
              slotProps={{ htmlInput: { min: PROFILE_LIMITS.heightCm.min, max: PROFILE_LIMITS.heightCm.max, inputMode: 'numeric' } }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              select
              label={t('athlete.fields.sex')}
              fullWidth
              size="small"
              value={form.sex}
              onChange={(event) => change({ sex: event.target.value })}
            >
              <MenuItem value="MALE">{t('athlete.sex.male')}</MenuItem>
              <MenuItem value="FEMALE">{t('athlete.sex.female')}</MenuItem>
            </TextField>
          </Grid>
        </Grid>
        <Box sx={{ mt: 2 }}>
          <StatusList ariaLabel={t('athlete.weightTitle')}>
            <StatusRow
              icon={<MonitorWeightIcon />}
              label={t('athlete.weightTitle')}
              description={t('athlete.weightHint')}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle1" sx={{ display: { xs: 'none', sm: 'block' } }}>
                  {profile.weightKg != null
                    ? `${Number(profile.weightKg).toLocaleString(getLocale(), { maximumFractionDigits: 1 })} kg`
                    : <EmptyValue label={t('athlete.weightMissing')} showLabel />}
                </Typography>
                <Button component={RouterLink} to="/weight" size="small">{t('athlete.openWeight')}</Button>
              </Stack>
            </StatusRow>
          </StatusList>
        </Box>
      </SettingsSection>

      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5, alignItems: 'center', justifyContent: 'flex-end' }}>
        {status === 'saved' && <Typography variant="body2" color="text.secondary">{t('athlete.saved')}</Typography>}
        {status === 'noChanges' && <Typography variant="body2" color="text.secondary">{t('athlete.noChanges')}</Typography>}
        {!!updateProfile.isError && <Typography role="alert" variant="body2" color="error.main">{t('athlete.saveError')}</Typography>}
        <Button
          variant="contained"
          startIcon={updateProfile.isPending ? <CircularProgress size={16} color="inherit" /> : null}
          disabled={hasErrors || updateProfile.isPending}
          onClick={save}
        >
          {updateProfile.isPending ? t('athlete.saving') : t('athlete.save')}
        </Button>
      </Stack>
    </SettingsStack>
  );
}
