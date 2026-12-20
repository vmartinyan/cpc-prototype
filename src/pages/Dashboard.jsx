import { useMemo, useState } from 'react';
import { Box, Grid, Paper, Stack, Typography, ToggleButton, ToggleButtonGroup, Tooltip, Alert } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useStore } from '../engine/store.js';
import { chartColors } from '../theme/tokens.js';
import { DIRECTIONS } from '../rules/common.js';
import { dashboardView } from '../engine/dashboard.js';
import { PageHeader, Section, SimpleTable, fmtNum, navigate } from '../components/common.jsx';

function StatTile({ label, value, sub, onClick }) {
  return (
    <Paper sx={{ p: 2, height: '100%', cursor: onClick ? 'pointer' : 'default' }} onClick={onClick}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography sx={{ fontSize: '2rem', fontWeight: 600, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
    </Paper>
  );
}

/** Մեկ շարքով հորիզոնական սյունակային գծապատկեր՝ ուղղակի պիտակներով («արժեք / ընդամենը»), hover-ով և աղյուսակային տեսքով */
function BarChart({ title, data, unitLabel = 'Քանակ' }) {
  const theme = useTheme();
  const [view, setView] = useState('chart');
  const max = Math.max(1, ...data.map((d) => d.value));
  const withTotal = data[0]?.total !== undefined;
  return (
    <Section title={title} actions={
      <ToggleButtonGroup size="small" exclusive value={view} onChange={(e, v) => v && setView(v)}>
        <ToggleButton value="chart">Գծապատկեր</ToggleButton><ToggleButton value="table">Աղյուսակ</ToggleButton>
      </ToggleButtonGroup>
    }>
      {view === 'table' ? (
        <SimpleTable dense rows={data.map((d, i) => ({ ...d, id: i }))} columns={[{ key: 'label', label: 'Կատեգորիա' }, { key: 'value', label: unitLabel, align: 'right', render: (d) => fmtNum(d.value) }, ...(withTotal ? [{ key: 'total', label: 'Ընդամենը', align: 'right', render: (d) => fmtNum(d.total) }] : [])]} />
      ) : data.length === 0 ? (
        <Typography variant="body2" color="text.secondary">Տվյալներ չկան</Typography>
      ) : (
        <Stack spacing={1.25} role="img" aria-label={title}>
          {data.map((d) => (
            <Tooltip key={d.label} title={`${d.label}: ${fmtNum(d.value)}${d.total !== undefined ? ` / ${fmtNum(d.total)}` : ''}`} placement="top" followCursor>
              <Box sx={{ display: 'grid', gridTemplateColumns: withTotal ? { xs: '110px 1fr 96px', sm: '200px 1fr 120px' } : { xs: '110px 1fr 44px', sm: '200px 1fr 56px' }, alignItems: 'center', gap: 1, py: 0.25, cursor: d.onClick ? 'pointer' : 'default' }} onClick={d.onClick}>
                <Typography variant="body2" noWrap color="text.secondary">{d.label}</Typography>
                <Box sx={{ position: 'relative', height: 18 }}>
                  <Box sx={{ position: 'absolute', inset: 0, borderBottom: `1px solid ${theme.palette.divider}` }} />
                  <Box sx={{ position: 'absolute', left: 0, top: 3, bottom: 3, width: `${(d.value / max) * 100}%`, minWidth: d.value ? 3 : 0, bgcolor: chartColors.series[0], borderRadius: '0 4px 4px 0' }} />
                </Box>
                <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{fmtNum(d.value)}{d.total !== undefined && ` / ${fmtNum(d.total)}`}</Typography>
              </Box>
            </Tooltip>
          ))}
        </Stack>
      )}
    </Section>
  );
}

export default function Dashboard() {
  const { results, state } = useStore();
  const data = useMemo(() => dashboardView(results, state), [results, state]);
  const ratio = ({ risky, total }) => `${fmtNum(risky)} / ${fmtNum(total)}`;
  const go = (d) => () => navigate(`/${d}`);
  const d = data.directions;
  const s = data.scores;
  const half = s && fmtNum(s.threshold / 2);
  const threshold = s && fmtNum(s.threshold);
  const buckets = s && [
    { label: '0 միավոր', value: s.zero },
    { label: `> 0 և < ${half}`, value: s.belowHalf },
    { label: `≥ ${half} և < ${threshold}`, value: s.belowThreshold },
    { label: `≥ ${threshold} (ռիսկային)`, value: s.atThreshold },
  ];
  return (
    <>
      <PageHeader title="Վահանակ" subtitle="Ռիսկային փաստաթղթերի քանակ, բաշխում ըստ մակարդակների և ժամանակահատվածների" />
      {data.notEvaluated > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Որոշ կանոններ չեն գնահատվել ({fmtNum(data.notEvaluated)} արդյունք), քանի որ արտաքին աղբյուրն անհասանելի է կամ ոչ լիարժեք տվյալ է տրամադրել։ Պատճառը նշված է կանոնի արդյունքում։
        </Alert>
      )}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 6, md: 3 }}><StatTile label="Հայտարարագրեր՝ ռիսկային" value={ratio(d.declarations)} sub={`Առնվազն մեկ նշումով՝ ${fmtNum(data.flagged)}${s ? `. շեմ՝ ${threshold}` : ''}`} onClick={go('declarations')} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatTile label="Կուսակցություններ՝ ռիսկային" value={ratio(d.parties)} sub={`Ռիսկային ֆիզ. անձինք՝ ${ratio(data.payers)}`} onClick={go('parties')} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatTile label="Նվերների ձևաթղթեր՝ ռիսկային" value={ratio(d.gifts)} onClick={go('gifts')} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><StatTile label="Հարցաթերթիկներ՝ ռիսկային" value={ratio(d.integrity)} onClick={go('integrity')} /></Grid>
      </Grid>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}><BarChart title="Ռիսկային փաստաթղթեր՝ ըստ ուղղության" data={Object.entries(d).map(([k, x]) => ({ label: DIRECTIONS[k], value: x.risky, total: x.total, onClick: go(k) }))} /></Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          {s ? <BarChart title="Հայտարարագրեր՝ ըստ համախառն միավորի" data={buckets} /> : (
            <Section title="Հայտարարագրեր՝ ըստ համախառն միավորի">
              <Typography variant="body2" color="text.secondary">Հայտարարագրի վերլուծության շեմը սահմանված չէ։</Typography>
            </Section>
          )}
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}><BarChart title="Ռիսկային փաստաթղթեր՝ ըստ տարվա" data={data.years.map((y) => ({ label: String(y.year), value: y.risky, total: y.total }))} /></Grid>
        <Grid size={{ xs: 12, md: 6 }}><BarChart title="Ամենահաճախ աշխատած կանոններ" data={data.topRules.map((r) => ({ label: `${r.id} ${r.title}`, value: r.fired }))} unitLabel="Փաստաթղթեր" /></Grid>
      </Grid>
      {s && (
        <Typography variant="caption" color="text.secondary">
          Հայտարարագրերի բաշխումը ցույց է տրված համախառն միավորի միջակայքերով. ռիսկային է համարվում շեմին ({threshold}) հասնող կամ այն գերազանցող միավորը։
        </Typography>
      )}
    </>
  );
}
