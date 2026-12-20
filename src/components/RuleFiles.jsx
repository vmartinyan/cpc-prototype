/**
 * Կանոնների գրադարանը (ուղղության բոլոր պահպանված տարբերակների կանոնները) և կանոնների ֆայլի ներմուծման պատուհանը
 */
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import { WEIGHT_TOTAL } from '../engine/evaluator.js';
import { fmtNum } from './common.jsx';

/** @param rules libraryRules()-ի արդյունքը */
export function LibraryDialog({ rules, onCopy, onClose }) {
  return (
    <Dialog open onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Կանոնների գրադարան</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Այս ուղղության բոլոր պահպանված տարբերակների կանոնները, նաև հեռացվածները։ Պատճենը բացվում է խմբագրիչում և պահպանվում է որպես նոր կանոն։
        </Typography>
        {!rules.length && <Typography color="text.secondary">Գրադարանում կանոններ դեռ չկան։</Typography>}
        {rules.length > 0 && (
          <Table size="small">
            <TableHead>
              <TableRow><TableCell>Կանոն</TableCell><TableCell>Վիճակ</TableCell><TableCell align="right">Գործողություններ</TableCell></TableRow>
            </TableHead>
            <TableBody>
              {rules.map((r, i) => (
                <TableRow key={`${r.id}-${i}`}>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.id}</Typography>
                    <Typography variant="body2">{r.title}</Typography>
                    <Typography variant="caption" component="code" sx={{ display: 'block', mt: 0.5, fontFamily: 'monospace', wordBreak: 'break-word' }}>{r.expression}</Typography>
                  </TableCell>
                  <TableCell><Chip size="small" variant="outlined" color={r.inForce ? 'success' : 'default'} label={r.inForce ? 'գործող' : 'հեռացված'} /></TableCell>
                  <TableCell align="right"><Button size="small" onClick={() => onCopy(r)} aria-label={`Պատճենել՝ ${r.id}`}>Պատճենել</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Փակել</Button></DialogActions>
    </Dialog>
  );
}

/** Ինչ կանի ներմուծումը. ավելացվող, փոխարինվող և անփոփոխ կանոնները կամ ներմուծումն արգելող սխալները (previewImport) */
export function ImportDialog({ fileName, preview, declarations, onImport, onWeights, onClose }) {
  const nothing = !preview.error && !preview.added.length && !preview.replaced.length;
  const unbalanced = !preview.error && !nothing && declarations && Math.abs(preview.weightTotal - WEIGHT_TOTAL) > 1e-9;
  const weight = (w) => (declarations ? ` · քաշ ${fmtNum(w ?? 0)}` : '');
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Կանոնների ներմուծում</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Ֆայլ՝ {fileName}</Typography>
        {preview.error && (
          <Alert severity="error" sx={{ mb: 1.5 }}>
            {preview.error}
            {preview.problems.length > 0 && <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>{preview.problems.map((p) => <li key={p}>{p}</li>)}</Box>}
          </Alert>
        )}
        {nothing && <Alert severity="info" sx={{ mb: 1.5 }}>Ֆայլը փոփոխություն չի բերում. նրա բոլոր կանոններն արդեն պահպանված են նույն տեսքով։</Alert>}
        {!preview.error && (
          <Stack spacing={1.5}>
            {preview.added.length > 0 && (
              <Box>
                <Typography variant="subtitle2">Կավելացվեն՝ {preview.added.length}</Typography>
                {preview.added.map((r) => <Typography key={r.id} variant="body2">{r.id} · {r.title}{weight(r.weight)}</Typography>)}
              </Box>
            )}
            {preview.replaced.length > 0 && (
              <Box>
                <Typography variant="subtitle2">Կփոխարինվեն՝ {preview.replaced.length}</Typography>
                {preview.replaced.map((r) => (
                  <Box key={r.id}>
                    <Typography variant="body2">{r.id} · {r.title}{weight(r.weight)}</Typography>
                    <Typography variant="caption" color="text.secondary">Փոխվում է՝ {r.fields.join(', ')}</Typography>
                  </Box>
                ))}
              </Box>
            )}
            {preview.unchanged.length > 0 && (
              <Box>
                <Typography variant="subtitle2">Առանց փոփոխության՝ {preview.unchanged.length}</Typography>
                <Typography variant="body2" color="text.secondary">{preview.unchanged.join(', ')}</Typography>
              </Box>
            )}
            <Typography variant="body2" color="text.secondary">Ֆայլում չնշված կանոնները մնում են անփոփոխ։</Typography>
            {unbalanced && (
              <Alert severity="info">
                Այս կանոններով քաշերի գումարը {fmtNum(preview.weightTotal)} է, ոչ թե {WEIGHT_TOTAL}. հաջորդ քայլը քաշերի բաշխումն է, և ամեն ինչ պահպանվում է այնտեղ՝ միասին։
              </Alert>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Չեղարկել</Button>
        {!preview.error && (
          <Button variant="contained" disabled={nothing} onClick={unbalanced ? onWeights : onImport}>{unbalanced ? 'Շարունակել՝ քաշերի բաշխում' : 'Ներմուծել'}</Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
