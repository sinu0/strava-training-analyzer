
import AddIcon from '@mui/icons-material/Add';
import BuildIcon from '@mui/icons-material/BuildOutlined';
import DeleteIcon from '@mui/icons-material/DeleteOutlined';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBikeOutlined';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';

import ConfirmDelete from '@/components/common/ConfirmDelete';
import { adminMessages } from '@/features/settings/admin/messages';
import { useCreateEquipment, useDeleteEquipment, useEquipment, type Equipment } from '@/hooks/useEquipment';
import { getLocale, localized } from '@/i18n';
import { SettingsSection, SettingsStack, Metric, ProgressTrack, StatusList, StatusPill, StatusRow } from '@/ui';

const TYPE_LABELS = localized({
  pl: {
    BIKE: 'Rower', CHAIN: 'Łańcuch', CASSETTE: 'Kaseta',
    TIRE: 'Opona', BRAKE_PAD: 'Klocki', CHAINRING: 'Tarcza',
    PEDAL: 'Pedały', BOTTOM_BRACKET: 'Suport', OTHER: 'Inne',
  },
  en: {
    BIKE: 'Bike', CHAIN: 'Chain', CASSETTE: 'Cassette',
    TIRE: 'Tyre', BRAKE_PAD: 'Brake pads', CHAINRING: 'Chainring',
    PEDAL: 'Pedals', BOTTOM_BRACKET: 'Bottom bracket', OTHER: 'Other',
  },
}) as Record<string, string>;

const EQUIP_TYPES = Object.keys(TYPE_LABELS);

export default function EquipmentList() {
  const t = adminMessages.useT();
  const { data: equipment, isLoading } = useEquipment();
  const createMutation = useCreateEquipment();
  const deleteMutation = useDeleteEquipment();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', type: 'BIKE', brand: '', model: '', replacementIntervalKm: '' });

  const handleCreate = () => {
    createMutation.mutate({
      name: form.name,
      type: form.type,
      brand: form.brand || undefined,
      model: form.model || undefined,
      replacementIntervalKm: form.replacementIntervalKm ? Number(form.replacementIntervalKm) : undefined,
    });
    setDialogOpen(false);
    setForm({ name: '', type: 'BIKE', brand: '', model: '', replacementIntervalKm: '' });
  };

  if (isLoading) return null;

  const toReplace = equipment?.filter((item) => item.usagePercent > 80).length ?? 0;

  return (
    <SettingsStack>
      {equipment && equipment.length > 0 ? (
        <Stack direction="row" useFlexGap divider={<Divider orientation="vertical" flexItem />} sx={{ flexWrap: 'wrap', gap: { xs: 2.5, md: 4 } }}>
          <Metric variant="hero" size="lg" label={t('equipment.count')} value={equipment.length} />
          <Metric variant="hero" size="lg" label={t('equipment.toReplace')} value={toReplace} />
        </Stack>
      ) : null}

      <SettingsSection
        title={t('equipment.title')}
        action={<Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setDialogOpen(true)}>{t('equipment.add')}</Button>}
      >
        {equipment && equipment.length > 0 ? (
          <StatusList ariaLabel={t('equipment.title')}>
            {equipment.map((item) => (
              <EquipmentRow key={item.id} item={item} onDelete={() => deleteMutation.mutate(item.id)} />
            ))}
          </StatusList>
        ) : (
          <Typography variant="body2" color="text.secondary">{t('equipment.empty')}</Typography>
        )}
      </SettingsSection>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('equipment.dialogTitle')}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label={t('equipment.fields.name')} size="small" fullWidth value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextField select label={t('equipment.fields.type')} size="small" fullWidth value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {EQUIP_TYPES.map((type) => <MenuItem key={type} value={type}>{TYPE_LABELS[type]}</MenuItem>)}
            </TextField>
            <TextField label={t('equipment.fields.brand')} size="small" fullWidth value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            <TextField label={t('equipment.fields.model')} size="small" fullWidth value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
            <TextField label={t('equipment.fields.limit')} size="small" type="number" fullWidth value={form.replacementIntervalKm} onChange={(e) => setForm({ ...form, replacementIntervalKm: e.target.value })} placeholder={t('equipment.fields.limitPlaceholder')} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('equipment.cancel')}</Button>
          <Button onClick={handleCreate} variant="contained" disabled={!form.name}>{t('equipment.add')}</Button>
        </DialogActions>
      </Dialog>
    </SettingsStack>
  );
}

function EquipmentRow({ item, onDelete }: { item: Equipment; onDelete: () => void }) {
  const t = adminMessages.useT();
  const pct = item.usagePercent;
  const needsReplace = pct > 80;
  const details = [
    TYPE_LABELS[item.type] ?? item.type,
    [item.brand, item.model].filter(Boolean).join(' '),
    `${Math.round(item.totalKm).toLocaleString(getLocale())} km`,
    item.replacementIntervalKm ? t('equipment.limitLabel', { km: item.replacementIntervalKm.toLocaleString(getLocale()) }) : '',
  ].filter(Boolean).join(' · ');

  return (
    <StatusRow icon={item.type === 'BIKE' ? <DirectionsBikeIcon /> : <BuildIcon />} label={item.name} description={details}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        {needsReplace ? (
          <StatusPill label={t('equipment.needsReplace', { percent: pct.toFixed(0) })} tone="warning" variant="outline" size="sm" />
        ) : null}
        {item.replacementIntervalKm ? (
          <Box sx={{ width: 96, display: { xs: 'none', sm: 'block' } }}>
            <ProgressTrack value={Math.min(pct, 100)} size="xs" tone={needsReplace ? 'warning' : 'primary'}
              ariaLabel={t('equipment.usageAria', { name: item.name, percent: pct.toFixed(0) })} />
          </Box>
        ) : null}
        <ConfirmDelete name={item.name} onConfirm={onDelete}>
          {(ask) => (
            <IconButton size="small" onClick={ask} aria-label={t('equipment.deleteItem', { name: item.name })}>
              <DeleteIcon fontSize="small" />
            </IconButton>
          )}
        </ConfirmDelete>
      </Stack>
    </StatusRow>
  );
}
