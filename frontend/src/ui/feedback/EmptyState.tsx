import InboxIcon from '@mui/icons-material/Inbox';
import { Box, Typography, Button } from '@mui/material';

import IconBubble from '../IconBubble';

import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  illustration?: string;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}

/**
 * Shows a centered empty state with an optional illustration or icon and call to action.
 * When `illustration` path is provided it takes precedence over the icon.
 */
export default function EmptyState({
  icon,
  illustration,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        py: 6,
        px: 3,
        gap: 1.5,
        textAlign: 'center',
      }}
    >
      {illustration ? (
        <Box
          component="img"
          src={illustration}
          alt=""
          sx={{ width: 140, height: 140, objectFit: 'contain', opacity: 0.85, mb: 1 }}
        />
      ) : (
        <IconBubble size="lg" sx={{ mb: 1, color: 'text.secondary' }}>
          {icon ?? <InboxIcon />}
        </IconBubble>
      )}
      <Typography variant="subtitle1" component="p" sx={{ color: 'text.primary' }}>
        {title}
      </Typography>
      {!!description && (
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
            maxWidth: 320
          }}>
          {description}
        </Typography>
      )}
      {!!action && (
        <Button variant="outlined" size="small" onClick={action.onClick} sx={{ mt: 1 }}>
          {action.label}
        </Button>
      )}
    </Box>
  );
}
