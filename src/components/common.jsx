import { useState } from 'react';
import {
  Box, Chip, Typography, Paper, Table, TableBody, TableCell, TableHead, TableRow, Accordion, AccordionSummary, AccordionDetails,
  TablePagination, Stack, Tooltip, Alert, Button, TextField, MenuItem, Dialog, DialogTitle, DialogContent, DialogActions, Link, Checkbox, IconButton,
} from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import FlagIcon from '@mui/icons-material/Flag';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import { STATUS_LABEL } from '../rules/common.js';
import { SERVICES } from '../adapters/transport.js';
import { listLink, PAGE_SIZE } from '../pages/listFilters.js';
import { splitLabel, withAggregates } from './explanation.js';

import { fmtAmd, fmtNumber, fmtDate, fmtDateTime, fmtDay, fmtWithUnit, fmtList, EMPTY } from '../format.js';

export { fmtAmd, fmtDate, fmtDateTime };
export const fmtNum = fmtNumber;

export function navigate(path) {
  window.location.hash = path;
}

export function PageHeader({ title, subtitle, actions, back }) {
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 3, alignItems: { md: 'flex-end' }, justifyContent: 'space-between' }}>
      <Box>
        {back && (
          <Link component="button" onClick={() => navigate(listLink(back.to))} underline="hover" sx={{ mb: 0.5, display: 'block' }}>
            ← {back.label}
          </Link>
        )}
        <Typography variant="h5" component="h1">{title}</Typography>
        {subtitle && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography>}
      </Box>
      {actions && <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>{actions}</Stack>}
    </Stack>
  );
}

const STATUS_ICON = { fired: FlagIcon, not_fired: CheckCircleOutlineIcon, not_evaluated: HelpOutlineIcon, not_applicable: RemoveCircleOutlineIcon, error: ErrorOutlineIcon };
const STATUS_COLOR = { fired: 'error', not_fired: 'success', not_evaluated: 'warning', error: 'error' };

/** Կանոնի համարը՝ արդյունքի գույնով և պատկերակով */
export function RuleIdChip({ ruleId, status }) {
  const Icon = STATUS_ICON[status];
  return (
    <Tooltip title={STATUS_LABEL[status] || status}>
      <Chip size="small" variant="outlined" color={STATUS_COLOR[status] || 'default'} icon={Icon ? <Icon /> : undefined} label={ruleId} sx={{ minWidth: 96, justifyContent: 'flex-start' }} />
    </Tooltip>
  );
}

export function RiskChip({ risky, label }) {
  return risky ? <Chip size="small" color="error" icon={<WarningAmberIcon />} label={label || 'Ռիսկային'} /> : <Chip size="small" variant="outlined" label={label || 'Ռիսկային չէ'} />;
}

/** Ցանկերի «Ռիսկային» սյունակ. Այո / Ոչ, տակը՝ գնահատման ամսաթիվը */
export function RiskCell({ risky, evaluation }) {
  return (
    <>
      <RiskChip risky={risky} label={risky ? 'Այո' : 'Ոչ'} />
      {evaluation && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>գնահատվել է {fmtDay(evaluation.at)}</Typography>}
    </>
  );
}

export function ScoreChip({ score, threshold }) {
  if (score === null || score === undefined) return <Chip size="small" variant="outlined" label="—" />;
  const risky = threshold !== null && threshold !== undefined && score >= threshold;
  return <Chip size="small" color={risky ? 'error' : score > 0 ? 'warning' : 'default'} variant={risky ? 'filled' : 'outlined'} label={`${score}${threshold != null ? ` / ${threshold}` : ''}`} />;
}

/** Բացատրության արժեք. գումար, թիվ (միավորով), Այո/Ոչ, տեքստ. ցուցակը՝ ամեն տարր առանձին տողում, դատարկը՝ «—» */
export function ValueCell({ item }) {
  if (item.kind === 'amd') return fmtAmd(item.value);
  if (item.kind === 'bool') return item.value ? 'Այո' : 'Ոչ';
  if (Array.isArray(item.value)) return item.value.length ? <Box component="span" sx={{ whiteSpace: 'pre-line' }}>{fmtList(item.value, 2)}</Box> : EMPTY;
  if (item.kind === 'num' && typeof item.value === 'number') return fmtWithUnit(item.value, item.unit, 2);
  return item.value === null || item.value === undefined || item.value === '' ? EMPTY : String(item.value);
}

/** Փոփոխականի պիտակ. հայերեն անվանումը՝ թավ, տակը՝ անունը և բանաձևը */
function VariableLabel({ item }) {
  const { title, name, text } = splitLabel(item.label);
  const mono = { fontFamily: 'monospace', wordBreak: 'break-word' };
  return (
    <>
      {title && <Typography variant="body2" sx={{ fontWeight: 700, color: 'text.primary' }}>{title}</Typography>}
      {name && <Typography variant="caption" component="div" sx={mono}>{name}</Typography>}
      {text}
      {item.formula && <Typography variant="caption" component="div" sx={mono}>= {item.formula}</Typography>}
    </>
  );
}

export function ValuesTable({ values, title }) {
  if (!values?.length) return null;
  return (
    <Box sx={{ mt: title ? 3 : 1 }}>
      {title && <Typography variant="subtitle2">{title}</Typography>}
      <Table size="small">
        <TableBody>
          {withAggregates(values).map((it, i) => (
            <TableRow key={i}>
              <TableCell sx={{ color: 'text.secondary', width: '45%', pl: it.depth ? 2 + it.depth * 2.5 : undefined }}><VariableLabel item={it} /></TableCell>
              <TableCell sx={{ fontVariantNumeric: 'tabular-nums' }}>
                <ValueCell item={it} />
                {it.aggregates && (
                  <Box sx={{ mt: 0.5, pt: 0.5, borderTop: 1, borderColor: 'divider', fontWeight: 600 }}>
                    {it.aggregates.map((a) => <div key={a.label}>{a.label}՝ <ValueCell item={a.item} /></div>)}
                  </Box>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/**
 * Կառուցիչով կանոնի պայմանների աղյուսակ (բացատրությունը կազմվում է պայմանից). յուրաքանչյուր պայման՝ հայերեն
 * (փոփոխականների անվանումներով), տակը՝ թվերով (փոփոխականների արժեքներով և բարդ կողմի արդյունքով), և արդյունքը։
 * Տեխնիկական արտահայտությունը (doc.…)՝ հուշման մեջ։ ԵՎ/ԿԱՄ խմբերը՝ նահանջով, կարճ ճանապարհով չստուգվածները՝ «չի ստուգվել»
 */
export function ConditionsTable({ conditions }) {
  if (!conditions?.length) return null;
  const res = (r) => (r === null ? <Typography variant="body2" color="text.disabled">չի ստուգվել</Typography> : <Typography variant="body2" sx={{ fontWeight: 600, color: r ? 'error.main' : 'success.main' }}>{r ? 'այո' : 'ոչ'}</Typography>);
  return (
    <Box sx={{ overflowX: 'auto', mt: 1, bgcolor: 'action.hover', border: 1, borderColor: 'divider', borderRadius: 1 }}>
      <Table size="small" sx={{ '& tbody tr:last-of-type td': { borderBottom: 0 } }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ fontWeight: 700 }}>Պայման</TableCell>
            <TableCell sx={{ fontWeight: 700, width: 130 }}>Բավարարված է</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {conditions.map((c, i) => (
            <TableRow key={i} sx={c.result === null ? { opacity: 0.6 } : undefined}>
              <TableCell sx={{ pl: 1 + Math.max(0, c.depth - 1) * 3 }}>
                <Tooltip title={<Box component="span" sx={{ fontFamily: 'monospace' }}>{c.text}</Box>} placement="top-start">
                  <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
                    {c.joiner && <Box component="span" sx={{ fontWeight: 700, mr: 1 }}>{c.joiner === 'and' ? 'ԵՎ' : 'ԿԱՄ'}</Box>}
                    {c.groupNegated && <Box component="span" sx={{ fontWeight: 700, mr: 1 }}>ՈՉ (խումբ)</Box>}
                    {c.negated && <Box component="span" sx={{ fontWeight: 700, mr: 1 }}>ՈՉ</Box>}
                    {c.textHy || c.text}
                  </Typography>
                </Tooltip>
                {c.numHy && <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums', wordBreak: 'break-word', mt: 0.25 }}>{c.numHy}</Typography>}
              </TableCell>
              <TableCell>{res(c.result === null ? null : c.negated ? !c.result : c.result)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/** Կանոնի արդյունքի բացատրություն. պայմաններ, փոփոխականներ (բարդերը՝ բաղադրիչներով), փոփոխականների մանրամասներ */
export function RuleExplanation({ result: r }) {
  return (
    <>
      <ConditionsTable conditions={r.conditions} />
      {r.comparison ? <><ComparisonTable comparison={r.comparison} /><ValuesTable values={r.notes} /></> : <ValuesTable title="Փոփոխականներ" values={r.values} />}
      {r.details?.map((d, i) => (
        <Box key={i} sx={{ mt: 3 }}>
          <Typography variant="subtitle2">{d.title}</Typography>
          <ComparisonTable comparison={d.comparison} />
          <ValuesTable values={d.values} />
        </Box>
      ))}
    </>
  );
}

export function JsonView({ data, maxHeight = 320 }) {
  const theme = useTheme();
  return (
    <Box component="pre" sx={{ m: 0, p: 1.5, bgcolor: 'background.default', borderRadius: 1, fontFamily: theme.custom.monoFamily, fontSize: 12, maxHeight, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
      {JSON.stringify(data, null, 2)}
    </Box>
  );
}

/** Արտաքին աղբյուրի snapshot-ներ (COM-16) */
export function Snapshots({ snapshots }) {
  const [open, setOpen] = useState(null);
  if (!snapshots?.length) return null;
  return (
    <Box sx={{ mt: 1 }}>
      <Typography variant="caption" color="text.secondary">Արտաքին տվյալներ, որոնց հիման վրա գնահատվել է (snapshot).</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 0.5, flexWrap: 'wrap', gap: 1 }}>
        {snapshots.map((s, i) => (
          <Chip key={i} size="small" label={`${SERVICES[s.service]?.short} · ${s.endpoint}`} onClick={() => setOpen(s)} />
        ))}
      </Stack>
      <Dialog open={!!open} onClose={() => setOpen(null)} maxWidth="md" fullWidth>
        <DialogTitle>{open && `${SERVICES[open.service]?.name} — ${open.endpoint}`}</DialogTitle>
        <DialogContent>
          {open && (
            <>
              <Typography variant="caption" color="text.secondary">{SERVICES[open.service].endpoints[open.endpoint].url} · {fmtDateTime(open.at)}</Typography>
              <Typography variant="subtitle2" sx={{ mt: 1 }}>Հարցում</Typography>
              <JsonView data={open.request} />
              <Typography variant="subtitle2" sx={{ mt: 1 }}>Պատասխան</Typography>
              <JsonView data={open.response} maxHeight={420} />
            </>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setOpen(null)}>Փակել</Button></DialogActions>
      </Dialog>
    </Box>
  );
}

/**
 * Երկու աղբյուրի համեմատման աղյուսակ (օր.՝ DEC-R2. ՔԿԱԳ և հայտարարագիր)։
 * comparison = { columns: [ձախ, աջ], rows: [{ label, left: [{ name, note, excluded? }], right: [...], gap }] }.
 * gap = true տողը (ձախում ավելի շատ է) ընդգծվում է։ excluded = true անձը ցուցադրվում է, բայց չի հաշվվում (օր.՝ մահացած)։
 */
export function ComparisonTable({ comparison }) {
  if (!comparison?.rows?.length) return null;
  const [leftTitle, rightTitle] = comparison.columns;
  const Cell = ({ items, gap }) => (
    <TableCell sx={{ verticalAlign: 'top', width: '37%' }}>
      <Typography variant="body2" sx={{ fontWeight: 700, color: gap ? 'error.main' : 'text.primary' }}>{items.filter((it) => !it.excluded).length}</Typography>
      {items.length === 0
        ? <Typography variant="body2" color="text.secondary">—</Typography>
        : items.map((it, i) => (
          <Typography key={i} variant="body2" sx={{ lineHeight: 1.5, color: it.excluded ? 'text.disabled' : 'text.primary' }}>
            <Box component="span" sx={it.excluded ? { textDecoration: 'line-through' } : undefined}>{it.name}</Box>
            {it.note && <Box component="span" sx={{ color: it.excluded ? 'text.disabled' : 'text.secondary' }}>{` · ${it.note}`}</Box>}
          </Typography>
        ))}
    </TableCell>
  );
  return (
    <Box sx={{ overflowX: 'auto', mt: 1 }}>
      <Table size="small" sx={{ minWidth: 520 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: '26%' }} />
            <TableCell sx={{ fontWeight: 700 }}>{leftTitle}</TableCell>
            <TableCell sx={{ fontWeight: 700 }}>{rightTitle}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {comparison.rows.map((r) => (
            <TableRow key={r.label} sx={r.gap ? { bgcolor: (t) => alpha(t.palette.error.main, 0.06) } : undefined}>
              <TableCell sx={{ verticalAlign: 'top', color: 'text.secondary' }}>{r.label}</TableCell>
              <Cell items={r.left} gap={r.gap} />
              <Cell items={r.right} />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/**
 * Կանոնների արդյունքների ցանկ (COM-19). ցուցադրվում են միայն աշխատած (ռիսկային նշում) և չգնահատված կանոնները, ինչպես նաև գնահատման սխալները.
 * չաշխատած և «կիրառելի չէ» արդյունքները չեն ցուցադրվում։ Բլոկները սկզբում փակ են
 */
export function RuleResults({ results, rules, showWeight }) {
  const order = { fired: 0, not_evaluated: 1, error: 2 };
  const list = Object.values(results || {}).filter((r) => r.status in order).sort((a, b) => order[a.status] - order[b.status] || a.ruleId.localeCompare(b.ruleId, undefined, { numeric: true }));
  const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
  if (!list.length) return <Typography color="text.secondary">Ռիսկային նշումներ չկան։</Typography>;
  return (
    <Box>
      {list.map((r) => {
        const rule = byId[r.ruleId] || { title: r.ruleId };
        return (
          <Accordion key={r.ruleId} disableGutters sx={{ '&:before': { display: 'none' }, mb: 1 }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' }, width: '100%', pr: 1 }}>
                <RuleIdChip ruleId={r.ruleId} status={r.status} />
                <Typography sx={{ fontWeight: 600, flex: 1 }}>{rule.title}</Typography>
                {showWeight && r.status === 'fired' && <Chip size="small" color="error" variant="outlined" label={`քաշ ${r.weight}`} />}
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <Typography variant="body2" sx={{ mb: 1 }}>{r.explanation}</Typography>
              <RuleExplanation result={r} />
              <Snapshots snapshots={r.snapshots} />
            </AccordionDetails>
          </Accordion>
        );
      })}
    </Box>
  );
}

/** Փաստաթղթի գործող ձեռքով նշումները՝ կանոնների արդյունքներից առաջ */
export const ManualNotes = ({ manual }) => (manual || []).map((m) => <InfoNote key={m.id} severity="warning">Ձեռքով նշում՝ {m.note}</InfoNote>);

/** Մեկ կանոնի արդյունքը՝ ցանկացած կարգավիճակով և բացատրությամբ (կանոնի նախադիտում) */
export function RuleOutcome({ result: r }) {
  return (
    <Box>
      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1 }}>
        <RuleIdChip ruleId={r.ruleId} status={r.status} />
        <Typography sx={{ fontWeight: 600 }}>{STATUS_LABEL[r.status]}</Typography>
      </Stack>
      {r.explanation && <Typography variant="body2" sx={{ mb: 1 }}>{r.explanation}</Typography>}
      <RuleExplanation result={r} />
      <Snapshots snapshots={r.snapshots} />
    </Box>
  );
}

/** Գործողության հաստատում. danger՝ կարմիր կոճակ (ջնջում, հեռացում) */
export function ConfirmDialog({ title, text, confirm, danger = true, onConfirm, onClose }) {
  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent><Typography>{text}</Typography></DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Չեղարկել</Button>
        <Button variant="contained" color={danger ? 'error' : 'primary'} onClick={() => { onClose(); onConfirm(); }}>{confirm}</Button>
      </DialogActions>
    </Dialog>
  );
}

export function Section({ title, children, actions, sx }) {
  return (
    <Paper sx={{ p: 2.5, mb: 2, ...sx }}>
      {(title || actions) && (
        <Stack direction="row" sx={{ mb: 1.5, alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
          {title && <Typography variant="h6">{title}</Typography>}
          {actions}
        </Stack>
      )}
      {children}
    </Paper>
  );
}

export function KV({ items }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(160px, 220px) 1fr' }, columnGap: 2, rowGap: 0.75 }}>
      {items.filter(Boolean).map(([k, val], i) => (
        <Box key={i} sx={{ display: 'contents' }}>
          <Typography variant="body2" color="text.secondary">{k}</Typography>
          <Typography variant="body2" component="div">{val ?? '—'}</Typography>
        </Box>
      ))}
    </Box>
  );
}

/** Պարզ աղյուսակ՝ սյուների նկարագրությամբ */
export function SimpleTable({ columns, rows, onRowClick, empty = 'Տվյալներ չկան', dense }) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      {/* աղյուսակը տեղավորվում է էջում. պիտակները կարող են բաժանվել տողերի, բջիջների կողային հեռավորությունը՝ 6px */}
      <Table size={dense ? 'small' : 'medium'} sx={{ '& .MuiTableCell-root': { px: 0.75 }, '& .MuiChip-root': { height: 'auto', minHeight: 24, maxWidth: '100%' }, '& .MuiChip-label': { whiteSpace: 'normal', py: 0.25 } }}>
        <TableHead>
          <TableRow>{columns.map((c) => <TableCell key={c.key} align={c.align}>{c.label}</TableCell>)}</TableRow>
        </TableHead>
        <TableBody>
          {rows.length === 0 && (
            <TableRow><TableCell colSpan={columns.length}><Typography color="text.secondary">{empty}</Typography></TableCell></TableRow>
          )}
          {rows.map((r, i) => (
            <TableRow key={r.id || i} hover={!!onRowClick} onClick={onRowClick ? () => onRowClick(r) : undefined} sx={{ cursor: onRowClick ? 'pointer' : 'default' }}>
              {columns.map((c) => <TableCell key={c.key} align={c.align} sx={c.sx}>{c.render ? c.render(r) : r[c.key]}</TableCell>)}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/** Ցանկի ներքևի տող. տողերի ընդհանուր քանակը և էջերի կոճակները (երևում են, երբ տողերը մեկ էջից ավելի են) */
export function ListFooter({ total, page, pageSize = PAGE_SIZE, onPage }) {
  return (
    <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mt: 1 }}>
      <Typography variant="body2" color="text.secondary">Ընդամենը՝ {fmtNum(total)}</Typography>
      {total > pageSize && (
        <TablePagination component="div" count={total} page={page} rowsPerPage={pageSize} rowsPerPageOptions={[pageSize]} onPageChange={(e, n) => onPage(n)}
          labelDisplayedRows={({ from, to, count }) => `${fmtNum(from)}–${fmtNum(to)} / ${fmtNum(count)}`} />
      )}
    </Stack>
  );
}

/** Աշխատած կանոններ և ձեռքով նշում */
export function FiredChips({ rules, manual }) {
  return (
    <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.5 }}>
      {rules.map((id) => <Chip key={id} size="small" color="error" variant="outlined" label={id} />)}
      {manual && <Chip size="small" color="info" variant="outlined" label="ձեռքով" />}
    </Stack>
  );
}

/** «Ռիսկ» ֆիլտրի ընտրանքներ. հայտարարագրերում նշումը առանձնացվում է ռիսկից (միավորը կարող է շեմից ցածր լինել) */
const RISK_OPTIONS = [['', 'Բոլորը'], ['risky', 'Ռիսկային'], ['open', 'Ռիսկային, առանց եզրակացության'], ['changed', 'Փոխվել է եզրակացությունից հետո']];
export const DECLARATION_RISK_OPTIONS = [...RISK_OPTIONS, ['flagged', 'Առնվազն մեկ նշում'], ['clean', 'Առանց նշման']];
const UNIT_RISK_OPTIONS = [...RISK_OPTIONS, ['clean', 'Ռիսկային չէ']];

/**
 * Զտիչներ (COM-22). անձ, ժամանակահատված, ռիսկի մակարդակ, կանոն
 * @param lead    տողի առաջին տարրը (օր.՝ ցանկի տեսքի ընտրություն)
 * @param yearKey տարվա ֆիլտրի բանալին (կուսակցությունների երկու տեսքն ունեն առանձին տարի)
 * @param rules   կանոնների ցանկ. առանց դրա «Կանոններ» ֆիլտր չկա
 * @param extra   կոճակներ՝ տողի աջ կողմում
 */
export function FilterBar({ filters, setFilters, years, rules, extra, lead, requireYear = false, yearKey = 'year', searchLabel = 'Որոնում (անուն, ՀԾՀ, ID)', searchWidth = 300, riskOptions = UNIT_RISK_OPTIONS }) {
  const all = { select: { displayEmpty: true }, inputLabel: { shrink: true } };
  return (
    // տեղը չբավականացնելու դեպքում տարրերը (այդ թվում՝ կոճակները) անցնում են հաջորդ տող
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} useFlexGap sx={{ mb: 2, alignItems: { md: 'center' }, flexWrap: { md: 'wrap' } }}>
      {lead}
      <SearchField label={searchLabel} value={filters.q} onSearch={(q) => setFilters({ ...filters, q })} sx={{ minWidth: searchWidth }} />
      <TextField size="small" select label="Տարի" value={filters[yearKey]} onChange={(e) => setFilters({ ...filters, [yearKey]: e.target.value })} sx={{ minWidth: 120 }} slotProps={all}>
        {!requireYear && <MenuItem value="">Բոլորը</MenuItem>}
        {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
      </TextField>
      <TextField size="small" select label="Ռիսկ" value={filters.risk} onChange={(e) => setFilters({ ...filters, risk: e.target.value })} sx={{ minWidth: 160 }} slotProps={all}>
        {riskOptions.map(([k, l]) => <MenuItem key={k || 'all'} value={k}>{l}</MenuItem>)}
      </TextField>
      {/* կանոններ՝ մի քանիսը. փաստաթուղթը ցուցադրվում է, եթե աշխատել է ընտրվածներից որևէ մեկը */}
      {rules && (
        <TextField size="small" select label="Կանոններ" value={filters.rule} onChange={(e) => setFilters({ ...filters, rule: typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value })} sx={{ minWidth: 240, maxWidth: 360 }}
          slotProps={{ select: { multiple: true, displayEmpty: true, renderValue: (ids) => (ids.length ? ids.join(', ') : 'Բոլորը') }, inputLabel: { shrink: true } }}>
          {rules.map((r) => (
            <MenuItem key={r.id} value={r.id}><Checkbox size="small" checked={filters.rule.includes(r.id)} sx={{ p: 0, mr: 1 }} />{r.id} — {r.title}</MenuItem>
          ))}
        </TextField>
      )}
      {extra && <Box sx={{ ml: { md: 'auto' } }}>{extra}</Box>}
    </Stack>
  );
}
/** Որոնման դաշտ. տեքստը կիրառվում է Enter-ով կամ դաշտից դուրս գալիս */
function SearchField({ label, value, onSearch, sx }) {
  const [draft, setDraft] = useState(value);
  const [applied, setApplied] = useState(value);
  if (value !== applied) { setApplied(value); setDraft(value); } // ֆիլտրը փոխվել է դրսից (օր.՝ տեսքը փոխելիս)
  const apply = () => { if (draft.trim() !== value) onSearch(draft.trim()); };
  return <TextField size="small" label={label} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={apply} onKeyDown={(e) => { if (e.key === 'Enter') apply(); }} sx={sx} />;
}
export const EMPTY_FILTERS = { q: '', year: '', risk: '', rule: [] };

export function InfoNote({ children, severity = 'info', sx }) {
  return <Alert severity={severity} sx={{ mb: 2, ...sx }}>{children}</Alert>;
}

export function Hint({ title, children }) {
  return (
    <Tooltip title={title}>
      <Box component="span" sx={{ borderBottom: '1px dotted', cursor: 'help' }}>{children}</Box>
    </Tooltip>
  );
}

/** Հապավում՝ բացատրող հուշումով */
export function Abbr({ title, children }) {
  return (
    <Tooltip title={title}>
      <Box component="abbr" sx={{ textDecoration: 'underline dotted', textUnderlineOffset: '3px', cursor: 'help' }}>{children}</Box>
    </Tooltip>
  );
}
/** Բանաձևը չի գրվում. մասնագետը կարող է այն փոխել */
export const MONTHLY_EXPENSE_HINT = 'ՄԱԾ — միջին ամսական ծախս։ Հաշվարկը՝ «Ընթացիկ ծախսի հաշվարկ» ներդիրում';

async function copyText(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  // ոչ անվտանգ (http) էջում սեղմատախտակի API-ն հասանելի չէ
  const el = document.createElement('textarea');
  el.value = text;
  el.style.position = 'fixed';
  el.style.opacity = '0';
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  el.remove();
}

/** Արժեք՝ պիտակով և պատճենելու կոճակով (պատճենվում է միայն արժեքը) */
export function CopyValue({ label, value }) {
  const [copied, setCopied] = useState(false);
  if (!value) return null;
  return (
    <Typography variant="body2" component="span" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
      {label} {value}
      <Tooltip title={copied ? 'Պատճենված է' : 'Պատճենել'} onOpen={() => setCopied(false)}>
        <IconButton size="small" aria-label="Պատճենել" onClick={() => copyText(value).then(() => setCopied(true))} sx={{ ml: 0.5 }}><ContentCopyIcon sx={{ fontSize: 16 }} /></IconButton>
      </Tooltip>
    </Typography>
  );
}
