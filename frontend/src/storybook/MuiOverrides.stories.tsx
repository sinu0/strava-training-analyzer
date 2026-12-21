import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import DirectionsBikeIcon from '@mui/icons-material/DirectionsBike';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RefreshIcon from '@mui/icons-material/Refresh';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import {
  Alert, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel,
  IconButton, LinearProgress, MenuItem, Radio, RadioGroup, Skeleton, Slider, Stack, Switch, Tab, Tabs, TextField,
  ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import { useState } from 'react';

import RoundAction from '@/ui/RoundAction';

import type { Meta, StoryObj } from '@storybook/react-vite';

/**
 * Raw MUI components the app uses directly, as themed by the `components` overrides in
 * `createAppTheme()` (`src/theme/theme.ts`). Switch light/dark in the toolbar.
 *
 * - Change how a raw MUI part looks for the whole app in `createAppTheme()`, not with local `sx`.
 * - Screens may use these directly for interaction (Button, Tabs, TextField…); for status labels use
 *   `StatusPill` instead of `Chip`, and for cards use `Panel` instead of `Card`/`Paper`.
 * - Icon-only buttons always get an `aria-label`.
 */
const meta = {
  title: 'Foundations/MUI overrides',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const row = { gap: 1.5, flexWrap: 'wrap', alignItems: 'center' } as const;

/**
 * Sheet "Przyciski": `contained` primary is the one filled orange (subtle gradient) action of a screen,
 * `outlined` primary is the neutral secondary action, icon actions are `RoundAction variant="outline"`.
 */
export const Buttons: Story = {
  render: () => (
    <Stack spacing={2}>
      <Stack direction="row" useFlexGap sx={row}>
        <Button variant="contained" startIcon={<PlayArrowIcon />}>Start on the trainer</Button>
        <Button variant="outlined" startIcon={<CalendarMonthOutlinedIcon />}>Plan differently</Button>
        <RoundAction aria-label="Add to favourites" variant="outline" size="md" icon={<StarBorderIcon />} />
        <RoundAction aria-label="More options" variant="outline" size="md" icon={<MoreHorizIcon />} />
      </Stack>
      {(['small', 'medium', 'large'] as const).map((size) => (
        <Stack key={size} direction="row" useFlexGap sx={row}>
          <Button size={size} variant="contained">Start workout</Button>
          <Button size={size} variant="outlined">Sync Strava</Button>
          <Button size={size}>Cancel</Button>
          <Button size={size} variant="contained" disabled>Disabled</Button>
          <Button size={size} variant="outlined" startIcon={<RefreshIcon />}>Refresh</Button>
        </Stack>
      ))}
      <Stack direction="row" useFlexGap sx={row}>
        <Button variant="contained" color="secondary">Secondary</Button>
        <Button variant="contained" color="success">Save plan</Button>
        <Button variant="outlined" color="error" startIcon={<DeleteOutlinedIcon />}>Delete ride</Button>
      </Stack>
    </Stack>
  ),
};

export const IconButtons: Story = {
  render: () => (
    <Stack direction="row" useFlexGap sx={row}>
      <IconButton aria-label="Settings"><SettingsOutlinedIcon /></IconButton>
      <IconButton aria-label="Refresh" color="primary"><RefreshIcon /></IconButton>
      <IconButton aria-label="Delete" size="small"><DeleteOutlinedIcon /></IconButton>
      <IconButton aria-label="Disabled action" disabled><RefreshIcon /></IconButton>
    </Stack>
  ),
};

export const Chips: Story = {
  render: () => (
    <Stack direction="row" useFlexGap sx={row}>
      <Chip label="Road" />
      <Chip label="Trainer" variant="outlined" />
      <Chip label="Cycling" icon={<DirectionsBikeIcon />} color="primary" />
      <Chip label="Z2 filter" onDelete={() => undefined} />
      <Chip label="Small" size="small" />
    </Stack>
  ),
};

function TabsDemo() {
  const [tab, setTab] = useState(0);
  return (
    <Tabs value={tab} onChange={(_, next: number) => setTab(next)} aria-label="Activity sections">
      <Tab label="Overview" />
      <Tab label="Laps" />
      <Tab label="Power curve" />
      <Tab label="Disabled" disabled />
    </Tabs>
  );
}

export const TabsBar: Story = { name: 'Tabs', render: () => <TabsDemo /> };

function ToggleDemo() {
  const [range, setRange] = useState('6w');
  return (
    <Stack spacing={2}>
      <ToggleButtonGroup exclusive value={range} onChange={(_, next: string | null) => next && setRange(next)} aria-label="Range">
        {['6w', '3m', '1y'].map((value) => <ToggleButton key={value} value={value}>{value}</ToggleButton>)}
      </ToggleButtonGroup>
      <ToggleButtonGroup exclusive size="small" value="erg" aria-label="Trainer mode">
        <ToggleButton value="erg">ERG</ToggleButton>
        <ToggleButton value="sim">SIM</ToggleButton>
        <ToggleButton value="free" disabled>Free</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  );
}

export const ToggleButtons: Story = { render: () => <ToggleDemo /> };

export const FormControls: Story = {
  render: () => (
    <Stack spacing={2.5} sx={{ maxWidth: 420 }}>
      <TextField label="FTP" defaultValue="265" helperText="Watts, from the last ramp test" />
      <TextField label="Weight" placeholder="kg" error helperText="Enter a value between 30 and 200" />
      <TextField select label="Sport" defaultValue="ride">
        <MenuItem value="ride">Ride</MenuItem>
        <MenuItem value="virtual">Virtual ride</MenuItem>
        <MenuItem value="gravel">Gravel</MenuItem>
      </TextField>
      <TextField label="Disabled" defaultValue="Locked" disabled />
      <Slider aria-label="Target intensity" defaultValue={88} min={50} max={120} valueLabelDisplay="auto" />
      <Slider aria-label="Disabled slider" defaultValue={40} disabled />
      <Stack direction="row" useFlexGap sx={row}>
        <FormControlLabel control={<Switch defaultChecked />} label="Auto-sync" />
        <FormControlLabel control={<Switch />} label="ERG mode" />
        <FormControlLabel control={<Switch disabled />} label="Disabled" />
      </Stack>
      <Stack direction="row" useFlexGap sx={row}>
        <FormControlLabel control={<Checkbox defaultChecked />} label="Include indoor" />
        <FormControlLabel control={<Checkbox />} label="Commutes" />
        <FormControlLabel control={<Checkbox disabled />} label="Disabled" />
      </Stack>
      <RadioGroup row defaultValue="power" aria-label="Zones by">
        <FormControlLabel value="power" control={<Radio />} label="Power" />
        <FormControlLabel value="hr" control={<Radio />} label="Heart rate" />
      </RadioGroup>
    </Stack>
  ),
};

export const Alerts: Story = {
  render: () => (
    <Stack spacing={1.5}>
      <Alert severity="success">Synced 12 new activities from Strava.</Alert>
      <Alert severity="info">FTP estimate updated from your last 6 weeks: 265 W.</Alert>
      <Alert severity="warning">TSB −24: consider an easy day.</Alert>
      <Alert severity="error">Strava rate limit reached. Try again in 15 minutes.</Alert>
      <Alert severity="info" variant="outlined">Outlined variant</Alert>
    </Stack>
  ),
};

export const TooltipOpen: Story = {
  name: 'Tooltip',
  render: () => (
    <Stack sx={{ pt: 6, alignItems: 'flex-start' }}>
      <Tooltip describeChild title="Normalized power: 231 W" open placement="top" arrow>
        <Button variant="outlined">NP</Button>
      </Tooltip>
    </Stack>
  ),
};

export const DialogOpen: Story = {
  name: 'Dialog',
  parameters: { docs: { story: { inline: false, iframeHeight: 360 } } },
  render: () => (
    <Dialog open aria-labelledby="demo-dialog-title">
      <DialogTitle id="demo-dialog-title">Delete this ride?</DialogTitle>
      <DialogContent>
        <DialogContentText>“Sweet spot 3×12” (57.5 km, 84 TSS) will be removed together with its metrics.</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button>Cancel</Button>
        <Button variant="contained" color="error">Delete</Button>
      </DialogActions>
    </Dialog>
  ),
};

export const ProgressAndSkeleton: Story = {
  render: () => (
    <Stack spacing={2} sx={{ maxWidth: 420 }}>
      <Typography variant="caption">Import 64%</Typography>
      <LinearProgress variant="determinate" value={64} aria-label="Import progress" />
      <LinearProgress aria-label="Loading" />
      <Skeleton variant="text" width="60%" />
      <Skeleton variant="rounded" height={80} />
      <Skeleton variant="circular" width={44} height={44} />
    </Stack>
  ),
};
