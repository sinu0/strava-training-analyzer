import ModelTrainingOutlinedIcon from '@mui/icons-material/ModelTrainingOutlined';
import { Alert, Box, Button, LinearProgress, Typography } from '@mui/material';

import { getLocale } from '@/i18n';
import { EmptyValue, StatusList, StatusPill, StatusRow, Widget, type Tone } from '@/ui';

import { formatMae } from './formFormat';
import { formMessages } from './messages';
import { useFormModel, useTrainFormModel } from './useForm';

import type { FormModelStatus, FormTargetMetrics } from './types';

type Translator = ReturnType<typeof formMessages.useT>;

function statusPill(model: FormModelStatus, training: boolean, t: Translator): { label: string; tone: Tone } {
  if (!model.enabled) return { label: t('model.statusDisabled'), tone: 'neutral' };
  if (training) return { label: t('model.statusRunning'), tone: 'primary' };
  if (model.status === 'FAILED') return { label: t('model.statusFailed'), tone: 'error' };
  if (model.status === 'COMPLETED') return { label: t('model.statusCompleted'), tone: 'success' };
  return { label: t('model.statusNever'), tone: 'neutral' };
}

function algorithmName(name: string | undefined, t: Translator) {
  if (name === 'baseline' || name === 'lightgbm' || name === 'mlp') return t(`model.algorithms.${name}`);
  return name ?? '—';
}

function TargetRow({ target, t }: { target: FormTargetMetrics; t: Translator }) {
  const label = target.target === 'power' ? t('model.targetPower') : t('model.targetSpeed');
  const scored = (target.scoredRows ?? 0) > 0;
  return (
    <StatusRow label={label}
      description={scored
        ? `${t('model.champion', { name: algorithmName(target.champion, t) })} · ${t('model.errorCompare', { model: formatMae(target.championMae), baseline: formatMae(target.baselineMae) })}`
        : undefined}>
      <StatusPill
        size="sm"
        variant="outline"
        tone={scored && target.trusted ? 'success' : 'neutral'}
        label={!scored ? t('model.noScored') : target.trusted ? t('model.trusted') : t('model.notTrusted')}
      />
    </StatusRow>
  );
}

export interface FormModelCardProps {
  model: FormModelStatus;
  training: boolean;
  onTrain?: () => void;
  trainPending?: boolean;
  trainError?: boolean;
}

/** Model card: state, validation against the baseline and the train action. */
export function FormModelCard({ model, training, onTrain, trainPending = false, trainError = false }: FormModelCardProps) {
  const t = formMessages.useT();
  const pill = statusPill(model, training, t);
  const trained = model.status === 'COMPLETED' || Boolean(model.trainedAt);
  return (
    <Widget
      title={t('model.title')}
      subtitle={t('model.description')}
      icon={<ModelTrainingOutlinedIcon />}
      action={<StatusPill label={pill.label} tone={pill.tone} size="sm" variant="outline" dot={training} />}
    >
      {training ? (
        <Box sx={{ mb: 2 }}>
          <LinearProgress />
          {model.activeJob?.stage ? (
            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.75 }}>
              {t('model.stage', { stage: model.activeJob.stage })}
            </Typography>
          ) : null}
        </Box>
      ) : null}
      {trained || (model.targets ?? []).length > 0 ? (
        <StatusList ariaLabel={t('model.title')}>
          {trained ? (
            <StatusRow label={t('model.version')}
              description={model.trainedAt ? `${t('model.trainedAt')} ${new Date(model.trainedAt).toLocaleDateString(getLocale())}` : undefined}>
              <Typography variant="body2" component="span">{model.modelVersion ?? <EmptyValue label={t('model.noVersion')} />}</Typography>
            </StatusRow>
          ) : null}
          {trained ? (
            <StatusRow label={t('model.rows')}>
              <Typography variant="body2" component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                {model.rowCount ?? <EmptyValue label={t('model.noVersion')} />}
              </Typography>
            </StatusRow>
          ) : null}
          {(model.targets ?? []).map(target => <TargetRow key={target.target} target={target} t={t} />)}
        </StatusList>
      ) : null}
      {model.status === 'FAILED' && model.errorMessage ? (
        <Alert severity="error" sx={{ mt: 1.5 }}>{model.errorMessage}</Alert>
      ) : null}
      {trainError ? <Alert severity="error" sx={{ mt: 1.5 }}>{t('model.trainError')}</Alert> : null}
      {onTrain && model.enabled ? (
        <Button
          variant={trained ? 'outlined' : 'contained'}
          startIcon={<ModelTrainingOutlinedIcon />}
          disabled={training || trainPending}
          onClick={onTrain}
          sx={{ mt: 2 }}
        >
          {trained ? t('model.retrain') : t('model.train')}
        </Button>
      ) : null}
    </Widget>
  );
}

/** Model card wired to the API (used on the Data page and in Analysis → Form). */
export default function FormModelSection() {
  const model = useFormModel();
  const train = useTrainFormModel();
  if (!model.data) return null;
  return (
    <FormModelCard
      model={model.data}
      training={model.training}
      onTrain={() => train.mutate()}
      trainPending={train.isPending}
      trainError={train.isError}
    />
  );
}
