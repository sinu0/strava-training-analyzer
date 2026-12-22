import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import CloseIcon from '@mui/icons-material/Close';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Chip,
  Box,
  IconButton,
} from '@mui/material';
import { useState } from 'react';

import ConfirmDelete from '@/components/common/ConfirmDelete';
import WorkoutPowerChart from '@/features/workout/chart/WorkoutPowerChart';
import type { WorkoutTemplate } from '@/types/training';
import { formatNumber } from '@/utils/formatters';
import { CATEGORY_LABELS } from '@/utils/workoutCategory';

import AddToCalendarDialog from './AddToCalendarDialog';
import { trainingMessages } from './messages';



interface WorkoutDetailDialogProps {
  template: WorkoutTemplate | null;
  open: boolean;
  onClose: () => void;
  onDelete?: (id: string) => void;
}

export default function WorkoutDetailDialog({ template, open, onClose, onDelete }: WorkoutDetailDialogProps) {
  const t = trainingMessages.useT();
  const [calendarOpen, setCalendarOpen] = useState(false);
  if (!template) return null;

  return (
    <>
      <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            {template.name}
            <Chip label={CATEGORY_LABELS[template.category]} size="small" color="primary" variant="outlined" />
          </Box>
          <IconButton onClick={onClose} size="small" aria-label={t('workoutDetailDialog.closeButton')}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers>
          <WorkoutPowerChart steps={template.steps} />

          <Box sx={{ display: 'flex', gap: 3, mt: 2 }}>
            <StatBlock label={t('workoutDetailDialog.durationStat')} value={`${template.targetDurationMin} min`} />
            <StatBlock label="TSS" value={String(template.targetTss)} />
            <StatBlock label="RPE" value={formatNumber(template.relativeEffort)} />
            <StatBlock label="IF" value={formatNumber(template.intensityFactor, 2)} />
          </Box>

          {!!template.description && (
            <Typography color="text.secondary"
              variant="body2"
              sx={{ mt: 2 }}>
              {template.description}
            </Typography>
          )}
        </DialogContent>

        <DialogActions>
          {!!onDelete && (
            <ConfirmDelete name={template.name} onConfirm={() => onDelete(template.id)}>
              {(ask) => <Button color="error" onClick={ask}>{t('workoutDetailDialog.deleteButton')}</Button>}
            </ConfirmDelete>
          )}
          <Box sx={{ flex: 1 }} />
          <Button
            variant="outlined"
            startIcon={<CalendarMonthIcon />}
            onClick={() => setCalendarOpen(true)}
          >
            {t('workoutDetailDialog.addToCalendarButton')}
          </Button>
          <Button onClick={onClose}>{t('workoutDetailDialog.closeButton')}</Button>
        </DialogActions>
      </Dialog>

      <AddToCalendarDialog
        template={template}
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
      />
    </>
  );
}

function StatBlock({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography color="text.secondary" variant="caption">{label}</Typography>
      <Typography variant="h6">{value}</Typography>
    </Box>
  );
}
