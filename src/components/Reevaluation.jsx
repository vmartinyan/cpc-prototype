/**
 * Պահված գնահատումների վերագնահատում (NFR-10, DEC-14, GIF-05, PAR-06, INT-08).
 *   • ReevaluateButton՝ ֆիլտրված ցանկի վերագնահատում հաստատումով
 *   • ChangeNotice՝ ուղղության կանոնների և փոփոխականների փոփոխությունների ծանուցում
 *   • EvaluationNote՝ փաստաթղթի էջում գնահատման ամսաթիվը և վերագնահատման կոճակը
 */
import { useState } from 'react';
import { Alert, AlertTitle, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useStore, can } from '../engine/store.js';
import { closeConfigChanges } from '../engine/configChanges.js';
import { fmtDateTime, fmtNumber } from '../format.js';

export const canReevaluate = (roles) => can(roles, 'reevaluate');

/** Ինչ է վերագնահատվում. noun՝ քանակի հետ (օր.՝ «5 ձևաթուղթ»), what՝ հաստատման հարցում */
const LIST_KINDS = {
  declarations: { direction: 'declarations', noun: 'հայտարարագիր', what: 'հայտարարագրերը' },
  gifts: { direction: 'gifts', noun: 'ձևաթուղթ', what: 'ձևաթղթերը' },
  integrity: { direction: 'integrity', noun: 'հարցաթերթիկ', what: 'հարցաթերթիկները' },
  parties: { direction: 'parties', noun: 'կուսակցության հաշվետվություն (վճարողներով)', what: 'կուսակցությունների հաշվետվությունները և դրանց վճարողներին' },
  payers: { direction: 'parties', noun: 'վճարող', what: 'վճարողներին' },
};

/**
 * Ֆիլտրված ցանկի վերագնահատում (բոլոր էջերը)՝ հաստատումով
 * @param keys  պահված գնահատումների բանալիներ (reevaluate-ի համար)
 * @param count ցանկի տողերի քանակը. կուսակցության դեպքում բանալիներն ավելի շատ են (նաև վճարողները)
 */
export function ReevaluateButton({ kind, keys, count = keys.length, onDone }) {
  const { state, reevaluate } = useStore();
  const [open, setOpen] = useState(false);
  const { direction, noun, what } = LIST_KINDS[kind];
  if (!canReevaluate(state.roles)) return null;
  return (
    <>
      <Button startIcon={<RefreshIcon />} variant="outlined" disabled={!keys.length} onClick={() => setOpen(true)}>Վերագնահատում</Button>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Վերագնահատում</DialogTitle>
        <DialogContent>
          <Typography>Համոզվա՞ծ եք, որ ցանկանում եք վերագնահատել աղյուսակում եղած {what}։</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Աղյուսակում՝ {fmtNumber(count)} {noun} (բոլոր էջերը)։ Կկիրառվեն ընթացիկ կանոնները, փոփոխականները և մոդուլի տվյալները։
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Ոչ</Button>
          <Button variant="contained" onClick={() => { reevaluate(keys, direction); setOpen(false); onDone(`Վերագնահատվել է ${fmtNumber(count)} ${noun}։`); }}>Այո</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

/**
 * Ուղղության կանոնների և փոփոխականների փոփոխություններ, որոնք կարող են ազդել արդեն գնահատված փաստաթղթերի վրա. ծանուցումը
 * փակվում է, երբ մասնագետը նշում է որպես կատարված
 */
export function ChangeNotice({ direction }) {
  const { state, update } = useStore();
  const list = (state.configChanges || []).filter((c) => c.direction === direction);
  if (!list.length) return null;
  const rules = [...new Set(list.flatMap((c) => c.rules))];
  return (
    <Alert severity="warning" sx={{ mb: 2 }} action={canReevaluate(state.roles) && <Button color="inherit" size="small" onClick={() => update(closeConfigChanges(direction))}>Նշել որպես կատարված</Button>}>
      <AlertTitle>Կանոնները կամ փոփոխականները փոխվել են</AlertTitle>
      <Typography variant="body2">
        Պահված արդյունքները ստացվել են մինչև այս փոփոխությունները և կթարմացվեն հաջորդ ամբողջական վերագնահատումից հետո։
        {rules.length > 0 && ` Կարող են փոխվել՝ ${rules.join(', ')}։`}
      </Typography>
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
        {list.slice(0, 5).map((c) => <li key={c.id}><Typography variant="body2">{fmtDateTime(c.at)} · {c.summary}{c.by ? ` (${c.by})` : ''}</Typography></li>)}
        {list.length > 5 && <li><Typography variant="body2">… ևս {fmtNumber(list.length - 5)}</Typography></li>}
      </Box>
    </Alert>
  );
}

/** Գնահատման տողը. ամսաթիվ, ով և կանոնների տարբերակը (նախորդ տարբերակում պահված գնահատումը տարբերակի համար չունի) */
export const evaluationText = (e) => `Գնահատվել է ${fmtDateTime(e.at)}${e.by ? ` · ${e.by}` : ''}${e.rulesVersion ? ` · կանոնների տարբերակ ${e.rulesVersion}` : ''}`;

/** Փաստաթղթի էջում. գնահատման ամսաթիվը և վերագնահատման կոճակը. done՝ վերագնահատումից հետո կոճակի ձախ կողմում ցուցադրվող տեքստը */
export function EvaluationNote({ evaluation, direction, keys, label = 'Վերագնահատել', done }) {
  const { state, reevaluate } = useStore();
  const [notice, setNotice] = useState(null);
  if (!evaluation) return null;
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
      <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>{evaluationText(evaluation)}</Typography>
      {notice && <Typography variant="caption" color="success.main">{notice}</Typography>}
      {keys && canReevaluate(state.roles) && <Button size="small" color="inherit" startIcon={<RefreshIcon />} sx={{ flexShrink: 0 }} onClick={() => { reevaluate(keys, direction); setNotice(done || null); }}>{label}</Button>}
    </Stack>
  );
}
