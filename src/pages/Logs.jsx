import { useState } from 'react';
import { Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useStore } from '../engine/store.js';
import { SIGN_IN_REASONS, filterSignIns, methodLabel } from '../engine/auth.js';
import { ListFooter, PageHeader, Section, SimpleTable, fmtDateTime } from '../components/common.jsx';

const PAGE_SIZE = 50;
const NONE = { search: '', from: '', to: '', success: '', method: '', reason: '' };
const selectProps = { select: { displayEmpty: true }, inputLabel: { shrink: true } };

/** Գրանցամատյաններ. մուտքի բոլոր փորձերը՝ ֆիլտրերով */
export default function LogsPage() {
  return (
    <>
      <PageHeader title="Գրանցամատյաններ" subtitle="Մուտքի փորձերը" />
      <SignInLog />
    </>
  );
}

function SignInLog() {
  const { state } = useStore();
  const [page, setPage] = useState(0);
  const [f, setF] = useState(NONE);
  const set = (patch) => { setF({ ...f, ...patch }); setPage(0); };
  const rows = filterSignIns(state.authLog || [], f);

  return (
    <Section title="Մուտքի մատյան">
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ mb: 1.5, flexWrap: 'wrap' }}>
        <TextField size="small" label="Օգտանուն կամ ՀԾՀ" value={f.search} onChange={(e) => set({ search: e.target.value })} sx={{ minWidth: 240 }} />
        <TextField size="small" type="date" label="Սկսած" value={f.from} onChange={(e) => set({ from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField size="small" type="date" label="Մինչև (ներառյալ)" value={f.to} onChange={(e) => set({ to: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField size="small" select label="Արդյունք" value={f.success} onChange={(e) => set({ success: e.target.value })} sx={{ minWidth: 130 }} slotProps={selectProps}>
          <MenuItem value="">Բոլորը</MenuItem>
          <MenuItem value="true">Մուտք</MenuItem>
          <MenuItem value="false">Մերժված</MenuItem>
        </TextField>
        <TextField size="small" select label="Եղանակ" value={f.method} onChange={(e) => set({ method: e.target.value })} sx={{ minWidth: 140 }} slotProps={selectProps}>
          <MenuItem value="">Բոլորը</MenuItem>
          <MenuItem value="password">Գաղտնաբառ</MenuItem>
          <MenuItem value="yesem">ԵՍ ԵՄ</MenuItem>
        </TextField>
        <TextField size="small" select label="Մերժման պատճառ" value={f.reason} onChange={(e) => set({ reason: e.target.value })} sx={{ minWidth: 220, maxWidth: 360 }} slotProps={selectProps}>
          <MenuItem value="">Բոլորը</MenuItem>
          {SIGN_IN_REASONS.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
        </TextField>
      </Stack>
      <SimpleTable dense rows={rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((x, i) => ({ ...x, id: `${x.at}-${i}` }))} empty="Մուտքի փորձեր չկան։" columns={[
        { key: 'at', label: 'Ժամանակ', render: (x) => <Typography variant="caption">{fmtDateTime(x.at)}</Typography> },
        { key: 'who', label: 'Օգտանուն', render: (x) => <><Typography variant="body2">{x.username ?? '—'}</Typography>{x.ssn && <Typography variant="caption" color="text.secondary">ՀԾՀ {x.ssn}</Typography>}</> },
        { key: 'method', label: 'Եղանակ', render: (x) => <Typography variant="caption">{methodLabel(x.method)}</Typography> },
        { key: 'res', label: 'Արդյունք', render: (x) => (x.ok ? <Chip size="small" color="success" variant="outlined" label="Մուտք" /> : <Chip size="small" color="error" variant="outlined" label="Մերժված" />) },
        { key: 'reason', label: 'Պատճառ', render: (x) => <Typography variant="caption">{x.reason ?? '—'}</Typography> },
      ]} />
      <ListFooter total={rows.length} page={page} pageSize={PAGE_SIZE} onPage={setPage} />
    </Section>
  );
}
