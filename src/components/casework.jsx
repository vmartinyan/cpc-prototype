import { useState } from 'react';
import { Box, Button, TextField, MenuItem, Stack, Typography, Chip, Alert } from '@mui/material';
import { useStore, can, newId, ROLES, actorName } from '../engine/store.js';
import { manualMaxWeight } from '../engine/evaluator.js';
import { resultChanged, resultSummary } from '../engine/conclusions.js';
import { Section, navigate } from './common.jsx';
import { fmtDateTime } from '../format.js';

/**
 * Մասնագետի աշխատանքի կարգավիճակ (տեղեկատվական. միավորի և ռիսկայնության վրա չի ազդում)։
 * Դատարկ՝ մասնագետը դեռ ոչինչ չի արել։ Նախորդ տարբերակի արժեքները (եզրակացության տեսակներ) համարվում են «Ավարտված»։
 */
const CONCLUSION_STATUS = {
  '': '—',
  in_review: 'Ուսումնասիրվում է',
  done: 'Ավարտված',
};
const LEGACY_DONE = ['no_violation', 'violation', 'referred'];
const normStatus = (st) => (LEGACY_DONE.includes(st) ? 'done' : CONCLUSION_STATUS[st] !== undefined ? st : '');

/**
 * Մասնագետի եզրակացություն (բաժին 2. «գրանցում է իր եզրակացությունը»). unit՝ փաստաթուղթը պահված գնահատմամբ. գրառման հետ
 * պահվում է դրա արդյունքը, և փոփոխության դեպքում ցուցադրվում է զգուշացում
 */
export function ConclusionBox({ direction, unitId, unit }) {
  const { state, update } = useStore();
  const key = `${direction}:${unitId}`;
  const existing = state.conclusions[key];
  const [status, setStatus] = useState(normStatus(existing?.status));
  const [text, setText] = useState(existing?.text || '');
  const allowed = can(state.roles, 'conclude');
  return (
    <Section title="Մասնագետի եզրակացություն">
      {existing && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
          Վերջին գրառում՝ {fmtDateTime(existing.at)} ({ROLES[existing.by] || existing.by})
        </Typography>
      )}
      {resultChanged(existing, unit) && <Alert severity="warning" sx={{ mb: 1.5 }}>Այս գրառումից հետո գնահատման արդյունքը փոխվել է։</Alert>}
      <Stack spacing={1.5}>
        <TextField select size="small" label="Կարգավիճակ" value={status} slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true, renderValue: (v) => (v ? CONCLUSION_STATUS[v] : '—') } }} onChange={(e) => setStatus(e.target.value)} disabled={!allowed} sx={{ maxWidth: 360 }}>
          {Object.entries(CONCLUSION_STATUS).map(([k, l]) => <MenuItem key={k || 'none'} value={k}>{k ? l : <Typography component="span" color="text.secondary">— (դեռ ոչինչ չի արվել)</Typography>}</MenuItem>)}
        </TextField>
        <TextField label="Եզրակացություն" multiline minRows={3} value={text} onChange={(e) => setText(e.target.value)} disabled={!allowed} />
        <Box>
          <Button variant="contained" disabled={!allowed} onClick={() => update((s) => {
            const next = { ...s.conclusions };
            // դատարկ կարգավիճակ և տեքստ՝ գրառումը հեռացվում է (մասնագետը դեռ ոչինչ չի արել)
            if (!status && !text.trim()) delete next[key]; else next[key] = { status, text, by: actorName(s), at: new Date().toISOString(), result: resultSummary(unit) };
            return { conclusions: next };
          })}>
            Պահպանել
          </Button>
          {!allowed && <Typography variant="caption" color="text.secondary" sx={{ ml: 2 }}>Եզրակացություն գրանցում է վերլուծաբանը</Typography>}
        </Box>
      </Stack>
    </Section>
  );
}
export const conclusionLabel = (state, direction, unitId) => { const st = normStatus(state.conclusions[`${direction}:${unitId}`]?.status); return st ? CONCLUSION_STATUS[st] : ''; };

/**
 * Ձեռքով ռիսկային նշում (COM-20; հայտարարագրերում՝ DEC-R7)։ Հայտարարագրի դեպքում՝ մեկ գործող նշում, քաշով (մինչև DEC-R7-ի
 * առավելագույն քաշը՝ «Կանոններ → Քաշերի բաշխում»). քաշը մեկ անգամ գումարվում է համախառն միավորին (DEC-04, Գ2)։ Հետ կանչված
 * նշումը մնում է ցանկում և գնահատման մեջ չի մասնակցում
 * @param subject փաստաթուղթը՝ առանց քաշի նշման տեքստում («հաշվետվությունը», «վճարողը», «հարցաթերթիկը», «ձևաթուղթը»)
 */
export function ManualFlagBox({ direction, unitId, subject }) {
  const { state, update } = useStore();
  const flags = state.manualFlags.filter((f) => f.direction === direction && f.unitId === unitId);
  const active = flags.filter((f) => !f.revokedAt);
  const maxW = manualMaxWeight(state);
  const isDecl = direction === 'declarations';
  const [note, setNote] = useState('');
  const [weight, setWeight] = useState(maxW);
  const allowed = can(state.roles, 'manual_flag');
  const revoke = (id) => update((s) => ({ manualFlags: s.manualFlags.map((x) => (x.id === id && !x.revokedAt ? { ...x, revokedAt: new Date().toISOString(), revokedBy: actorName(s) } : x)) }));
  return (
    <Section title="Ձեռքով ռիսկային նշում">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {isDecl
          ? `Նշման քաշը (մինչև ${maxW}) գումարվում է հայտարարագրի համախառն միավորին։ Մեկ գործող նշում հայտարարագրի համար։ Նշումը դնելուց կամ հետ կանչելուց հետո հայտարարագիրը վերագնահատվում է։`
          : `Առանց քաշի. ${subject} դառնում է ռիսկային։ Նշումը դնելուց կամ հետ կանչելուց հետո ${subject} վերագնահատվում է։`}
      </Typography>
      {flags.map((f) => {
        const revoked = !!f.revokedAt;
        return (
          <Alert
            key={f.id}
            severity={revoked ? 'info' : 'warning'}
            icon={revoked ? false : undefined}
            sx={{ mb: 1, ...(revoked && { bgcolor: 'action.hover', color: 'text.secondary' }) }}
            action={revoked ? <Chip size="small" label="Հետ կանչված" /> : allowed && <Button size="small" color="inherit" onClick={() => revoke(f.id)}>Հետ կանչել</Button>}
          >
            {isDecl && <Chip size="small" label={`քաշ ${Math.min(Number(f.weight) || 0, maxW)}`} sx={{ mr: 1 }} />}
            {f.note} <Typography component="span" variant="caption" color="text.secondary">({f.by || '—'}, {fmtDateTime(f.at)})</Typography>
            {revoked && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Հետ է կանչել՝ {f.revokedBy || '—'}, {fmtDateTime(f.revokedAt)}</Typography>}
          </Alert>
        );
      })}
      {isDecl && active.length > 1 && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>Նախկինում դրված մի քանի նշում. հաշվարկում կիրառվում է ամենամեծ քաշը (մեկ անգամ)։</Typography>}
      {allowed && (!isDecl || !active.length) && (
        <Stack spacing={1.5}>
          <TextField size="small" label="Հիմնավորում" multiline minRows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          {isDecl && <TextField size="small" type="number" label={`Քաշ (0–${maxW})`} value={weight} onChange={(e) => setWeight(Math.max(0, Math.min(maxW, Number(e.target.value))))} slotProps={{ htmlInput: { min: 0, max: maxW } }} sx={{ width: 140 }} />}
          <Button variant="outlined" color="warning" sx={{ alignSelf: 'flex-start' }} disabled={!note.trim()} onClick={() => {
            update((s) => ({ manualFlags: [...s.manualFlags, { id: newId('MF'), direction, unitId, weight: isDecl ? Math.min(weight, maxW) : null, note: note.trim(), by: actorName(s), at: new Date().toISOString() }] }));
            setNote('');
          }}>Ավելացնել նշում</Button>
        </Stack>
      )}
      {!allowed && <Typography variant="caption" color="text.secondary">Ձեռքով նշում դնում է վերլուծաբանը</Typography>}
    </Section>
  );
}

/**
 * Նշում այն կանոնների մասին, որոնց պայմանում օգտագործված համակարգային փոփոխականը արժեք չունի. այն դատարկ արժեք է
 * (թվաբանության մեջ 0, համեմատությունը՝ կեղծ), և կանոնը գնահատվում է այդպես
 */
export function UndefinedVarsBanner({ units, getResults }) {
  const counts = {};
  const emptyVar = (r) => (r.values || []).some((x) => x.label?.startsWith('var.') && (x.value === null || x.value === undefined));
  for (const u of units) for (const r of getResults(u)) if (emptyVar(r)) counts[r.ruleId] = (counts[r.ruleId] || 0) + 1;
  const ids = Object.keys(counts);
  if (!ids.length) return null;
  return (
    <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => navigate('/variables')}>Փոփոխականներ</Button>}>
      {ids.join(', ')} կանոն(ներ)ում օգտագործված համակարգային փոփոխականը արժեք չունի. այն դատարկ արժեք է (թվաբանության մեջ 0, մեծ/փոքր համեմատությունը՝ կեղծ)։ Արժեքը մուտքագրում է կանոնների պատասխանատուն։
    </Alert>
  );
}
