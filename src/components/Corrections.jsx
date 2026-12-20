/** Հայտարարագրի գումարների ճշգրտումներ (DEC-10). երկխոսություն, չկիրառվող ճշգրտումներ, պատմություն */
import { useState } from 'react';
import { Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField, Tooltip, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import UndoIcon from '@mui/icons-material/Undo';
import { MAX_COMMENT } from '../engine/corrections.js';
import { Section, SimpleTable, fmtNum } from './common.jsx';
import { fmtDateTime } from '../format.js';

/** @param edit { code, field, rowId, original, currency, value, correction } (correction՝ գործող ճշգրտումը, եթե կա) */
export function CorrectionDialog({ edit, onClose, onSave }) {
  const { correction, currency } = edit;
  const [value, setValue] = useState(String(edit.value));
  const [comment, setComment] = useState(correction?.comment || '');
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ pr: 6 }}>
        Ճշգրտում
        <IconButton aria-label="Փակել" onClick={onClose} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>{edit.code} · {edit.field} · entityid {edit.rowId}<br />EPD-ի սկզբնական արժեք՝ <b>{fmtNum(edit.original)} {currency}</b></Typography>
        {correction && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Գործող ճշգրտում՝ {fmtNum(correction.value)} {currency} ({correction.by || '—'}, {fmtDateTime(correction.at)})
          </Typography>
        )}
        <TextField autoFocus type="number" label={`Ճշգրտված արժեք (${currency})`} value={value} onChange={(e) => setValue(e.target.value)} fullWidth />
        <TextField label="Մեկնաբանություն" multiline minRows={2} value={comment} onChange={(e) => setComment(e.target.value)} fullWidth sx={{ mt: 2 }} slotProps={{ htmlInput: { maxLength: MAX_COMMENT } }} />
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Պահպանելուց հետո հայտարարագիրը վերագնահատեք «Վերագնահատել» կոճակով։</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1, '& > :not(style) ~ :not(style)': { ml: 0 } }}>
        <Button variant="outlined" startIcon={<UndoIcon />} onClick={() => onSave(null, comment)} disabled={!correction} sx={{ flex: 1, whiteSpace: 'nowrap' }}>Վերադարձնել սկզբնականը</Button>
        <Button variant="outlined" startIcon={<SaveOutlinedIcon />} onClick={() => onSave(Number(value), comment)} disabled={value.trim() === '' || Number.isNaN(Number(value))} sx={{ flex: 1, whiteSpace: 'nowrap' }}>Պահպանել</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Ճշգրտումներ, որոնց տողերը հայտարարագրի ընթացիկ տարբերակում չկան. չեն կիրառվում, կարող են միայն հեռացվել */
export function NotAppliedSection({ corrections, allowed, onRemove }) {
  return (
    <Section title="Չկիրառվող ճշգրտումներ">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Հայտարարագիրը փոխվել է EPD-ում, և այս ճշգրտումների տողերը ընթացիկ տարբերակում չկան։ Դրանք հաշվարկում չեն մասնակցում և կարող են հեռացվել։
      </Typography>
      <SimpleTable dense rows={corrections.map((c) => ({ ...c, id: `${c.rowId}|${c.field}` }))} columns={[
        { key: 'where', label: 'Տող', render: (c) => `${c.code} · ${c.table} · entityid ${c.rowId} · ${c.field.replace(/_amount$/, '')}` },
        { key: 'orig', label: 'Սկզբնական', align: 'right', render: (c) => fmtNum(c.original) },
        { key: 'value', label: 'Ճշգրտված արժեք', align: 'right', render: (c) => fmtNum(c.value) },
        { key: 'by', label: 'Ճշգրտել է', render: (c) => <Typography variant="caption" color="text.secondary">{c.by || '—'} · {fmtDateTime(c.at)}</Typography> },
        ...(allowed ? [{ key: 'act', label: '', render: (c) => <Tooltip title="Հեռացնել"><IconButton size="small" aria-label="Հեռացնել" onClick={() => onRemove(c)}><DeleteOutlineIcon fontSize="small" /></IconButton></Tooltip> }] : []),
      ]} />
    </Section>
  );
}

/**
 * Ով, երբ և ինչ գումար է ճշգրտել՝ ներառյալ հեռացված ճշգրտումները (ցուցադրվում է կոճակով)
 * @param rows [{ at, by, code, section, column, owner, currency, original, previous, value, comment }]
 */
export function HistorySection({ rows, linked }) {
  const [open, setOpen] = useState(false);
  const amount = (v, h) => (v === null || v === undefined ? '—' : `${fmtNum(v)}${h.currency ? ` ${h.currency}` : ''}`);
  return (
    <Section
      title={`Ճշգրտումների պատմություն (${fmtNum(rows.length)})`}
      actions={rows.length > 0 && <Button size="small" onClick={() => setOpen(!open)}>{open ? 'Թաքցնել' : 'Ցույց տալ պատմությունը'}</Button>}
    >
      {!rows.length && <Typography variant="body2" color="text.secondary">Գումարներ դեռ չեն ճշգրտվել։</Typography>}
      {open && rows.length > 0 && (
        <SimpleTable dense rows={rows} columns={[
          { key: 'at', label: 'Ժամ', render: (h) => <Typography variant="body2" sx={{ whiteSpace: 'nowrap' }}>{fmtDateTime(h.at)}</Typography> },
          { key: 'by', label: 'Օգտատեր', render: (h) => h.by || '—' },
          ...(linked ? [{ key: 'decl', label: 'Հայտարարագիր', render: (h) => h.code || '—' }] : []),
          { key: 'where', label: 'Տող', render: (h) => <>{h.section} · {h.column}{h.owner && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{h.owner}</Typography>}</> },
          { key: 'orig', label: 'Սկզբնական', align: 'right', render: (h) => amount(h.original, h) },
          { key: 'prev', label: 'Նախկին ճշգրտում', align: 'right', render: (h) => amount(h.previous, h) },
          { key: 'value', label: 'Նոր արժեք', align: 'right', render: (h) => (h.value === null ? <Chip size="small" label="Հեռացված" /> : amount(h.value, h)) },
          { key: 'comment', label: 'Մեկնաբանություն', render: (h) => <Typography variant="body2" sx={{ maxWidth: 320 }}>{h.comment || '—'}</Typography> },
        ]} />
      )}
    </Section>
  );
}
