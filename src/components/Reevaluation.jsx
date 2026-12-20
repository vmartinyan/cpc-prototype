/**
 * Պահված գնահատումների վերագնահատում (NFR-10, DEC-14, GIF-05, PAR-06, INT-08)՝ կուսակցությունների և բարեվարքության էջերի համար.
 *   • ReevaluateButton՝ ֆիլտրված ցանկի վերագնահատում հաստատումով
 *   • ChangeNotice՝ ընդհանուր ծանուցում կանոնների, փոփոխականների, տույժերի կամ արտաքին տվյալների փոփոխությունից հետո
 *   • EvaluationNote՝ փաստաթղթի էջում գնահատման ամսաթիվը և վերագնահատման կոճակը
 */
import { useState } from 'react';
import { Alert, AlertTitle, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import { useStore, can } from '../engine/store.js';
import { fmtDateTime } from '../format.js';

export const canReevaluate = (roles) => can(roles, 'reevaluate');

/**
 * @param keys  պահված գնահատումների բանալիներ (reevaluate-ի համար)
 * @param count ցանկի տողերի քանակը (բոլոր էջերը). կուսակցության դեպքում բանալիներն ավելի շատ են (նաև վճարողները)
 * @param noun  ինչ է վերագնահատվում (օր.՝ «հարցաթերթիկ»)
 */
export function ReevaluateButton({ direction, keys, count = keys.length, noun, onDone }) {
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
            Կվերագնահատվի ամբողջ ցանկը (բոլոր էջերը)՝ {count} {noun}։ Կկիրառվեն ընթացիկ կանոնները, փոփոխականները և արտաքին տվյալները, պահված արդյունքները կփոխարինվեն։
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Չեղարկել</Button>
          <Button variant="contained" onClick={() => { reevaluate(keys, direction); setOpen(false); onDone?.(`Վերագնահատվել է ${count} ${noun}։`); }}>Վերագնահատել</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

/**
 * Ընդհանուր ծանուցում. կանոնները, փոփոխականները, տույժերը կամ արտաքին տվյալները փոխվել են, իսկ պահված արդյունքները՝ ոչ։
 * Փաստաթղթերը առանձին չեն նշվում. մասնագետը որոշում է, թե որ փաստաթղթերը վերագնահատել
 */
export function ChangeNotice() {
  const { state, update } = useStore();
  if (!state.changeNotice) return null;
  return (
    <Alert severity="warning" sx={{ mb: 2 }} action={canReevaluate(state.roles) && <Button color="inherit" size="small" onClick={() => update({ changeNotice: null })}>Նշել որպես կատարված</Button>}>
      <AlertTitle>Կանոնները կամ փոփոխականները փոխվել են</AlertTitle>
      Կանոնները, փոփոխականները, տույժերը կամ արտաքին տվյալները փոխվել են ({fmtDateTime(state.changeNotice.at)})։ Փոփոխությունը կարող է ազդել արդեն գնահատված փաստաթղթերի վրա. պահված արդյունքները չեն փոխվել։ Արդյունքները թարմացնելու համար կատարեք վերագնահատում (ցանկի կամ առանձին փաստաթղթի համար)։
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
      <Typography variant="caption" color="text.secondary">{evaluationText(evaluation)}</Typography>
      {notice && <Typography variant="caption" color="success.main">{notice}</Typography>}
      {canReevaluate(state.roles) && <Button size="small" startIcon={<RefreshIcon />} sx={{ flexShrink: 0 }} onClick={() => { reevaluate(keys, direction); setNotice(done || null); }}>{label}</Button>}
    </Stack>
  );
}
