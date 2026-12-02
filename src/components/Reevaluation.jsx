/**
 * Պահված գնահատումների վերագնահատում (NFR-10, DEC-14, GIF-05)՝ կուսակցությունների և բարեվարքության էջերի համար.
 *   • ReevaluateButton՝ ֆիլտրված ցանկի վերագնահատում հաստատումով
 *   • StaleBanner՝ «պահանջվում է վերագնահատում» ամփոփ նախազգուշացում
 *   • StaleChip՝ նշան տողում
 *   • EvaluationNote՝ փաստաթղթի էջում գնահատման ամսաթիվը և վերագնահատման կոճակը
 */
import { useState } from 'react';
import { Alert, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useStore, can } from '../engine/store.js';
import { InfoNote } from './common.jsx';

export const canReevaluate = (roles) => can(roles, 'correct') || can(roles, 'edit_rules');

/**
 * @param keys       պահված գնահատումների բանալիներ (reevaluate-ի համար)
 * @param staleCount այն միավորների քանակը, որոնց արդյունքը կփոխվի
 * @param noun       ինչ է վերագնահատվում (օր.՝ «հարցաթերթիկ»)
 */
export function ReevaluateButton({ direction, keys, staleCount, noun, onDone }) {
  const { state, reevaluate } = useStore();
  const [open, setOpen] = useState(false);
  if (!canReevaluate(state.roles)) return null;
  return (
    <>
      <Button startIcon={<RefreshIcon />} variant="outlined" disabled={!keys.length} onClick={() => setOpen(true)}>Վերագնահատում</Button>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Վերագնահատում</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Կվերագնահատվի {keys.length} {noun}{staleCount ? `, որից ${staleCount}-ի արդյունքը կփոխվի` : ''}։ Կկիրառվեն ընթացիկ կանոնները, փոփոխականները և արտաքին տվյալները, պահված արդյունքները կփոխարինվեն։
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Չեղարկել</Button>
          <Button variant="contained" onClick={() => { reevaluate(keys, direction); setOpen(false); onDone?.(`Վերագնահատվել է ${keys.length} ${noun}${staleCount ? `. արդյունքը փոխվել է ${staleCount}-ի համար` : '. արդյունքները չեն փոխվել'}։`); }}>Վերագնահատել</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export function StaleBanner({ count, noun }) {
  if (!count) return null;
  return <InfoNote severity="warning">{count} {noun} պահված արդյունքը տարբերվում է ընթացիկ գնահատումից (կանոնները, փոփոխականները կամ արտաքին տվյալները փոխվել են գնահատումից հետո)։ Արդյունքը թարմացնելու համար սեղմեք «Վերագնահատում»։</InfoNote>;
}

export const StaleChip = ({ stale }) => (stale ? <Chip size="small" color="warning" variant="outlined" label="պահանջվում է վերագնահատում" sx={{ mt: 0.5 }} /> : null);

/** Փաստաթղթի էջում. գնահատման ամսաթիվը, իսկ արդյունքը հին լինելու դեպքում՝ նախազգուշացում և վերագնահատում */
export function EvaluationNote({ evaluation, stale, direction, keys }) {
  const { state, reevaluate } = useStore();
  if (!evaluation) return null;
  const when = `Գնահատվել է ${new Date(evaluation.at).toLocaleString('hy-AM')}${evaluation.by ? ` · ${evaluation.by}` : ''}`;
  return stale
    ? <Alert severity="warning" sx={{ mb: 2 }} action={canReevaluate(state.roles) && <Button color="inherit" size="small" startIcon={<RefreshIcon />} onClick={() => reevaluate(keys, direction)}>Վերագնահատել</Button>}>{when}։ Պահված արդյունքը տարբերվում է ընթացիկ գնահատումից (կանոնները, փոփոխականները կամ արտաքին տվյալները փոխվել են)։</Alert>
    : <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>{when}</Typography>;
}
