import { useMemo, useState } from 'react';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton, Link, MenuItem, Stack, Tab, Tabs, TextField, Tooltip, Typography, Alert,
  Table, TableBody, TableCell, TableHead, TableRow,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import RefreshIcon from '@mui/icons-material/Refresh';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { useStore, can, actorName } from '../engine/store.js';
import { detailRows, sectionOf, profileChildren, profileName, byInstance, versionsOf, liveProfileOf } from '../data/epd/repository.js';
import { lk, WF } from '../data/epd/classifiers.js';
import { CURRENCY_CODE } from '../data/epd/exchangeRates.js';
import { correctionList, historyOf, setCorrection } from '../engine/corrections.js';
import { crossYear } from '../engine/crossYear.js';
import { CorrectionDialog, HistorySection, NotAppliedSection } from '../components/Corrections.jsx';
import { declarationsOfPerson, refName, familyComposition, declarationWeightTotal, WEIGHT_TOTAL } from '../engine/evaluator.js';
import { computeExpense, EXPENSE_LABELS, EXPENSE_FORMULA, effectiveFormulas, formulaText, DEFAULT_FORMULAS, manualItems } from '../engine/annualExpense.js';
import { PageHeader, Section, RuleResults, ScoreChip, RiskChip, RiskCell, ListPagination, SimpleTable, FilterBar, EMPTY_FILTERS, KV, fmtAmd, fmtDate, navigate, InfoNote, fmtNum, Abbr, MONTHLY_EXPENSE_HINT, CopyValue } from '../components/common.jsx';
import { ConclusionBox, ManualFlagBox, UndefinedVarsBanner, conclusionLabel } from '../components/casework.jsx';
import { ChangeNotice, evaluationText } from '../components/Reevaluation.jsx';
import { applyFilters, firedIds } from './filters.js';
import { useListFilters, latestYear, paginate } from './listFilters.js';
import { buildXlsx, downloadXlsx } from '../data/xlsxWriter.js';
import { MANUAL_RULES } from '../rules/catalog.js';
import { fmtDateTime, fmtDay } from '../format.js';

const allScopeResults = (u) => (u.scopes || []).flatMap((s) => Object.values(s.results || {}));
const unitFired = (u) => [...new Set((u.scopes || []).flatMap((s) => firedIds(s.results)))];
/** Աշխատած կանոններ՝ ներառյալ DEC-R7 (մասնագետի ձեռքով ռիսկային նշում, COM-20) */
const unitRuleIds = (u) => [...unitFired(u), ...(u.manual?.length ? ['DEC-R7'] : [])];
/** Միավորի կարգավիճակ. EPD-ի c_wfstate կամ «Հայտարարագիր չկա» (տույժերի ֆայլ, DEC-R4) */
const unitStatus = (u) => (u.decl ? lk('c_wfstate', u.decl.wfstateid) : 'Հայտարարագիր չկա (տույժ)');
const unitPosition = (u) => (u.decl ? { title: u.decl.position, org: lk('c_institution', u.decl.institution) } : { title: u.penalties?.[0]?.position || '—', org: 'ըստ տույժերի ֆայլի' });
const unitType = (u) => lk('c_declarationtype', u.decl ? u.decl.declarationtype : u.declarationType);
/** Կապված հայտարարագրեր (DEC-05). ընտանիքի անդամների առանձին հրապարակված հայտարարագրերը (parentdeclaration) */
/** + պաշտոնատար անձ հանդիսացող ընտանիքի անդամների հայտարարագրերը (official). ընտանիքի կազմով հաշվարկում ներառվում են */
const linkedInfo = (u) => {
  if (!u.decl || !(u.linked?.length || u.officials?.length)) return [];
  const fam = profileChildren('de_profilefamilymembers', u.decl.declarant);
  const rel = (l) => lk('c_familymembertype', fam.find((f) => liveProfileOf(byInstance('de_profile', f.profile))?.instanceid === l.originaldeclarant)?.type) || 'ընտանիքի անդամ';
  return [
    ...u.linked.map((l) => ({ decl: l, code: l.code, name: profileName(l.originaldeclarant), relation: rel(l), publishedon: l.publishedon, official: false })),
    ...(u.officials || []).map((o) => ({ decl: o.decl, code: o.decl.code, name: profileName(o.decl.originaldeclarant), relation: lk('c_familymembertype', o.type) || 'ընտանիքի անդամ', publishedon: o.decl.publishedon, official: true })),
  ];
};
const linkedText = (u) => linkedInfo(u).map((x) => `${x.code} (${x.name}, ${x.relation}${x.official ? ', պաշտոնատար անձ' : ''})`).join('; ');

export function DeclarationsList() {
  const { results, state, reevaluate } = useStore();
  const [confirmReeval, setConfirmReeval] = useState(false);
  const [notice, setNotice] = useState(null);
  const canReevaluate = can(state.roles, 'correct') || can(state.roles, 'edit_rules');
  // Տարին պարտադիր է. լռելյայն՝ ամենամեծ տարին, որի համար EPD-ում հայտարարագրեր կան
  const [filters, setFilters, setPage] = useListFilters('/declarations', () => ({ ...EMPTY_FILTERS, year: latestYear(results.declarations.filter((u) => u.decl)) }));
  const units = results.declarations;
  const rules = results.rules.filter((r) => r.direction === 'declarations');
  const years = [...new Set(units.map((u) => u.year))].sort((a, b) => b - a);
  const rows = applyFilters(units, filters, {
    text: (u) => `${u.profile.firstname} ${u.profile.lastname} ${u.profile.ssn} ${u.code} ${linkedText(u)}`,
    year: (u) => u.year,
    risky: (u) => u.risky,
    flagged: (u) => unitFired(u).length > 0 || u.manual.length > 0,
    hasRule: (u, id) => unitRuleIds(u).includes(id),
  }).sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const paged = paginate(rows, filters.page);
  const threshold = units.find((u) => u.threshold != null)?.threshold;
  const weightTotal = declarationWeightTotal(state, results.rules);

  return (
    <>
      <PageHeader
        title="Տարեկան հայտարարագրեր"
        subtitle={`Տարեկան հայտարարագրեր EPD-ից՝ բոլոր կարգավիճակներով (ընթացիկ տարբերակ). բովանդակային կանոններով գնահատվում են հրապարակված տարեկան հայտարարագրերը, մնացածը՝ միայն տույժերի կանոններով (DEC-R3, DEC-R4). համախառն միավորի շեմ՝ ${threshold ?? '—'}`}
      />
      <UndefinedVarsBanner units={units} getResults={allScopeResults} />
      {weightTotal !== WEIGHT_TOTAL && (
        <InfoNote severity="warning">
          Միացված կանոնների քաշերի գումարը՝ DEC-R7-ի առավելագույն քաշով, {weightTotal} է, պետք է լինի {WEIGHT_TOTAL}։ Համախառն միավորը ճիշտ չի արտացոլում ռիսկը, քանի դեռ քաշերը վերաբաշխված չեն (<Link component="button" onClick={() => navigate('/rules/declarations')} sx={{ verticalAlign: 'baseline' }}>«Կանոններ → Քաշերի բաշխում»</Link>)։
        </InfoNote>
      )}
      {!state.penalties && (
        <InfoNote severity="info">
          Տույժերի տվյալները մուտքագրված չեն, ուստի տույժերի քանակը 0 է, և DEC-R3 և DEC-R4 կանոնները չեն աշխատում։ Դրանք մուտքագրվում կամ ներմուծվում են <Link component="button" onClick={() => navigate('/files/penalties')} sx={{ verticalAlign: 'baseline' }}>«Արտաքին ֆայլեր → Տույժեր»</Link> էջում։
        </InfoNote>
      )}
      <FilterBar filters={filters} setFilters={setFilters} years={years} rules={[...rules, ...MANUAL_RULES]} requireYear extra={(
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          {canReevaluate && <Button startIcon={<RefreshIcon />} variant="outlined" disabled={!rows.length} onClick={() => setConfirmReeval(true)}>Վերագնահատում</Button>}
          {can(state.roles, 'export') && <Button startIcon={<FileDownloadOutlinedIcon />} variant="outlined" disabled={!rows.length} onClick={() => exportList(rows, state, filters)}>Արտահանել ցանկը</Button>}
        </Stack>
      )} />
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}
      <ChangeNotice />
      <Section>
        <SimpleTable
          onRowClick={(u) => navigate(`/declarations/${u.id}`)}
          rows={paged.items}
          columns={[
            { key: 'p', label: 'Հայտարարատու', render: (u) => <><Typography variant="body2" sx={{ fontWeight: 600 }}>{u.profile.firstname} {u.profile.lastname}</Typography><Typography variant="caption" color="text.secondary">ՀԾՀ {u.profile.ssn}</Typography>{linkedInfo(u).map((x) => <Tooltip key={x.code} title={x.official ? `${x.name} (${x.relation}). պաշտոնատար անձ է, նրա հայտարարագիրը գնահատվում է առանձին և ներառվում է ընտանիքի կազմով հաշվարկում` : `Կապված հայտարարագիր՝ ${x.name} (${x.relation})`}><Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>+ {x.code} · {x.relation}{x.official ? ' · պաշտոնատար անձ' : ''}</Typography></Tooltip>)}</> },
            { key: 'pos', label: 'Պաշտոն', render: (u) => { const pos = unitPosition(u); return <><Typography variant="body2">{pos.title}</Typography><Typography variant="caption" color="text.secondary">{pos.org}</Typography></>; } },
            { key: 'year', label: 'Տարի', render: (u) => <><Typography variant="body2">{u.year}</Typography>{unitType(u) !== 'Տարեկան' && <Typography variant="caption" color="text.secondary">{unitType(u)}</Typography>}</> },
            { key: 'st', label: 'Կարգավիճակ', render: (u) => (
              <>
                <Chip size="small" variant="outlined" color={u.statusOnly ? 'warning' : 'default'} label={unitStatus(u)} />
                {u.decl?.publishedon && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{fmtDate(u.decl.publishedon.slice(0, 10))}</Typography>}
              </>
            ) },
            { key: 'score', label: 'Համախառն միավոր', align: 'center', render: (u) => <ScoreChip score={u.score} threshold={u.threshold} /> },
            { key: 'rules', label: 'Աշխատած կանոններ', render: (u) => (<Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', gap: 0.5 }}>{unitRuleIds(u).map((id) => <Chip key={id} size="small" color="error" variant="outlined" label={id} />)}{Object.keys(u.corrections || {}).length > 0 && <Chip size="small" color="info" variant="outlined" label="ճշգրտված" />}</Stack>) },
            { key: 'risk', label: 'Ռիսկային', render: (u) => <RiskCell risky={u.risky} evaluation={u.evaluation} /> },
            { key: 'c', label: 'Եզրակացություն', render: (u) => <Typography variant="caption">{conclusionLabel(state, 'declarations', u.id)}</Typography> },
          ]}
        />
        <ListPagination paged={paged} onChange={setPage} />
      </Section>
      <Dialog open={confirmReeval} onClose={() => setConfirmReeval(false)}>
        <DialogTitle>Վերագնահատում</DialogTitle>
        <DialogContent>
          <Typography>Համոզվա՞ծ եք, որ ցանկանում եք վերագնահատել աղյուսակում եղած հայտարարագրերը։</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Աղյուսակում՝ {rows.length} հայտարարագիր (բոլոր էջերը)։ Կկիրառվեն ընթացիկ կանոնները, փոփոխականները և արտաքին տվյալները։
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmReeval(false)}>Ոչ</Button>
          <Button variant="contained" onClick={() => {
            reevaluate(rows.map((u) => u.id));
            setConfirmReeval(false);
            setNotice(`Վերագնահատվել է ${rows.length} հայտարարագիր։`);
          }}>Այո</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

/** Ցանկի արտահանում (.xlsx). արտահանվում են աղյուսակում ցուցադրվող տողերը՝ ըստ ֆիլտրերի և դասավորության */
function exportList(rows, state, filters) {
  const columns = [
    { header: 'Հայտարարագիր', width: 16 }, { header: 'Կապված հայտարարագրեր', width: 30, style: 'wrap' }, { header: 'Հայտարարատու', width: 24 }, { header: 'ՀԾՀ', width: 13, style: 'text' },
    { header: 'Պաշտոն', width: 30, style: 'wrap' }, { header: 'Հաստատություն', width: 30, style: 'wrap' }, { header: 'Տարի', width: 7 },
    { header: 'Կարգավիճակ', width: 22 }, { header: 'Ներկայացվել (հրապարակվել) է', width: 14 },
    { header: 'Համախառն միավոր', width: 11 }, { header: 'Շեմ', width: 7 },
    { header: 'Աշխատած կանոններ', width: 24 }, { header: 'Ռիսկային', width: 12 }, { header: 'Եզրակացություն', width: 22 },
  ];
  const data = rows.map((u) => {
    const pos = unitPosition(u);
    return [
      u.code, linkedText(u), `${u.profile.firstname} ${u.profile.lastname}`, u.profile.ssn || '', pos.title, pos.org, u.year,
      unitStatus(u), u.decl?.publishedon ? fmtDate(u.decl.publishedon.slice(0, 10)) : '',
      u.score ?? '', u.threshold ?? '',
      unitRuleIds(u).join(', '), u.risky ? 'Այո' : 'Ոչ', conclusionLabel(state, 'declarations', u.id),
    ];
  });
  const filterText = [`տարի ${filters.year}`, filters.q && `որոնում «${filters.q}»`, filters.risk && { risky: 'ռիսկային', flagged: 'առնվազն մեկ նշում', clean: 'առանց նշման' }[filters.risk], filters.rule.length && `կանոններ ${filters.rule.join(', ')}`].filter(Boolean).join(', ');
  downloadXlsx(`tarekan-haytararagrer-${filters.year}-${new Date().toISOString().slice(0, 10)}.xlsx`, buildXlsx([
    { name: 'Հայտարարագրեր', freezeHeader: true, columns, rows: data },
    { name: 'Ֆիլտրեր', columns: [{ header: 'Պարամետր', width: 22 }, { header: 'Արժեք', width: 60, style: 'wrap' }], rows: [['Ֆիլտրեր', filterText], ['Տողեր', rows.length], ['Արտահանվել է', fmtDateTime(new Date().toISOString())]] },
  ]));
}

/** Էջի վերնագիր. անունը, կողքին՝ ՀԾՀ-ն պատճենելու կոճակով, հայտարարագրի տեսակը և տարին */
const DeclarationTitle = ({ u }) => <>{u.profile.firstname} {u.profile.lastname} <CopyValue label="ՀԾՀ" value={u.profile.ssn} /> — {unitType(u)} հայտարարագիր {u.year}</>;

const DETAIL_TABS = ['risk', 'expense', 'multiyear', 'data'];
export function DeclarationDetail({ id, tab: tabName }) {
  const { results } = useStore();
  const [tab, setTab] = useState(Math.max(0, DETAIL_TABS.indexOf(tabName)));
  const u = results.declarations.find((x) => String(x.id) === String(id));
  if (!u) return <Typography>Հայտարարագիրը չի գտնվել</Typography>;
  const rules = [...results.rules, ...MANUAL_RULES];
  const d = u.decl;
  if (u.statusOnly) return <StatusUnitDetail u={u} rules={rules} />;
  return (
    <>
      <PageHeader
        back={{ to: '/declarations', label: 'Տարեկան հայտարարագրեր' }}
        title={<DeclarationTitle u={u} />}
        subtitle={`${d.position}, ${lk('c_institution', d.institution)} · ${d.code} (instanceid ${d.instanceid}) · ${lk('c_wfstate', d.wfstateid)}${d.publishedon ? ` · ներկայացվել (հրապարակվել) է ${fmtDate(d.publishedon.slice(0, 10))}` : ''}`}
        actions={<RiskChip risky={u.risky} label={u.risky ? 'Ռիսկային' : 'Ռիսկային չէ'} />}
      />
      {linkedInfo(u).length > 0 && (
        <Stack sx={{ mt: -1.5, mb: 2, alignItems: 'flex-start', gap: 0.75 }}>
          <Typography variant="body2" color="text.secondary">Կապված հայտարարագրեր՝</Typography>
          {linkedInfo(u).map((x) => {
            const label = `${x.code} · ${x.name} (${x.relation}${x.official ? ', պաշտոնատար անձ' : ''})${x.publishedon ? ` · հրապարակվել է ${fmtDate(x.publishedon.slice(0, 10))}` : ''}`;
            return x.official
              ? <Tooltip key={x.code} title="Պաշտոնատար անձ է. նրա հայտարարագիրը գնահատվում է առանձին (բացել), իսկ նրա տվյալները ներառվում են ընտանիքի կազմով հաշվարկում"><Chip size="small" variant="outlined" color="primary" clickable onClick={() => navigate(`/declarations/${x.decl.instanceid}`)} label={label} /></Tooltip>
              : <Chip key={x.code} size="small" variant="outlined" label={label} />;
          })}
        </Stack>
      )}
      <Tabs value={tab} onChange={(e, v) => setTab(v)} variant="scrollable" sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
            <Tab label="Ռիսկային նշումներ" />
            <Tab label="Ընթացիկ ծախսի հաշվարկ" />
            <Tab label="Ամփոփում՝ ըստ տարիների" />
            <Tab label={`Հայտարարագրի ճշգրտումներ${correctionCount(u) ? ` (${correctionCount(u)})` : ''}`} />
          </Tabs>
          {tab === 0 && <RiskTab u={u} rules={rules} />}
          {tab === 1 && <ExpenseTab u={u} />}
          {tab === 2 && <MultiYearTab u={u} />}
          {tab === 3 && <DataTab u={u} />}
    </>
  );
}

/** Չհրապարակված կամ EPD-ում բացակայող հայտարարագիր. գնահատվում է միայն տույժերի կանոններով (DEC-R3, DEC-R4) */
function StatusUnitDetail({ u, rules }) {
  const d = u.decl;
  return (
    <>
      <PageHeader
        back={{ to: '/declarations', label: 'Տարեկան հայտարարագրեր' }}
        title={<DeclarationTitle u={u} />}
        subtitle={d
          ? `${d.position || ''}${d.institution ? `, ${lk('c_institution', d.institution)}` : ''} · ${d.code} (instanceid ${d.instanceid}) · ${unitStatus(u)}`
          : unitStatus(u)}
        actions={<RiskChip risky={u.risky} label={u.risky ? 'Ռիսկային' : 'Ռիսկային չէ'} />}
      />
      <InfoNote severity="warning">
        {d
          ? `Հայտարարագիրը ներկայացված (հրապարակված) չէ. կարգավիճակ՝ «${unitStatus(u)}»։ Բովանդակային կանոններով այն չի գնահատվում, կիրառվում են միայն տույժերի կանոնները (DEC-R3, DEC-R4)՝ անձի այս և նախորդ տարիների տույժերով։`
          : 'EPD-ում այս անձի այս տարվա տարեկան հայտարարագիր չկա ոչ մի կարգավիճակով. տողը ստեղծվել է տույժերի հիման վրա. կիրառվում են միայն տույժերի կանոնները (DEC-R3, DEC-R4)։'}
      </InfoNote>
      <RiskTab u={u} rules={rules} />
    </>
  );
}

function EvaluationNote({ u }) {
  const { state, reevaluate } = useStore();
  const allowed = can(state.roles, 'correct') || can(state.roles, 'edit_rules');
  if (!u.evaluation) return null;
  // «Հայտարարագիր չկա (տույժ)» տողը առանձին չի վերագնահատվում (միայն գիշերային և խմբային վերագնահատմամբ)
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
      <Typography variant="caption" color="text.secondary">{evaluationText(u.evaluation)}</Typography>
      {allowed && !u.statusOnly && <Button size="small" startIcon={<RefreshIcon />} onClick={() => reevaluate([u.id])}>Վերագնահատել</Button>}
    </Stack>
  );
}

function RiskTab({ u, rules }) {
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, lg: u.statusOnly ? 12 : 8 }}>
        <EvaluationNote u={u} />
        <ScoreSummary u={u} rules={rules} />
        {u.scopes.map((s) => (
          <Section key={s.key} title={s.label}>
            <RuleResults results={s.results} rules={rules} showWeight />
          </Section>
        ))}
        {u.original && <BeforeAfter u={u} />}
      </Grid>
      {/* «Հայտարարագիր չկա (տույժ)» տողը եզրակացություն և ձեռքով ռիսկային նշում չունի */}
      {!u.statusOnly && (
        <Grid size={{ xs: 12, lg: 4 }}>
          <ManualFlagBox direction="declarations" unitId={u.id} />
          <ConclusionBox direction="declarations" unitId={u.id} unit={u} />
        </Grid>
      )}
    </Grid>
  );
}

/**
 * Համախառն միավոր (DEC-04, Գ2). բոլոր հաշվարկներում աշխատած եզակի ցուցանիշներ՝ յուրաքանչյուրը մեկ անգամ, և DEC-R7.
 * ներքևում՝ ըստ հաշվարկների մանրամասները
 */
function ScoreSummary({ u, rules }) {
  const title = (id) => rules.find((r) => r.id === id)?.title || '';
  return (
    <Section title="Համախառն միավոր" actions={<ScoreChip score={u.score} threshold={u.threshold} />}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        միավորը կազմվում է բոլոր հաշվարկներում ({u.scopes.map((s) => s.label).join('; ')}) աշխատած ցուցանիշների քաշերից. յուրաքանչյուր ցուցանիշ հաշվվում է մեկ անգամ, անկախ նրանից, թե քանի հաշվարկում է աշխատել։ Ռիսկային է, եթե միավորը ≥ {u.threshold ?? '—'}։
      </Typography>
      {!u.indicators?.length ? <Typography color="text.secondary">Ռիսկային ցուցանիշներ չկան։</Typography> : (
        <SimpleTable dense rows={u.indicators.map((x) => ({ ...x, id: x.ruleId }))} columns={[
          { key: 'id', label: 'Ցուցանիշ', render: (x) => <><Typography variant="body2" sx={{ fontWeight: 600 }}>{x.ruleId}</Typography><Typography variant="caption" color="text.secondary">{title(x.ruleId)}</Typography></> },
          { key: 'w', label: 'Քաշ', align: 'center', render: (x) => x.weight },
          { key: 'where', label: 'Որտեղ է աշխատել', render: (x) => <Typography variant="caption">{x.manual ? `Մասնագետի նշում. ${x.note || ''}` : x.scopes.join('; ')}</Typography> },
        ]} />
      )}
    </Section>
  );
}

function BeforeAfter({ u }) {
  return (
    <Section title="Ճշգրտումից առաջ և հետո" actions={<Typography variant="body2">Համախառն միավոր՝ <b>{u.original.score} → {u.score}</b></Typography>}>
      <SimpleTable dense rows={u.scopes.map((s, i) => ({ id: s.key, s, o: u.original.scopes[i] }))} columns={[
        { key: 'l', label: 'Հաշվարկ', render: (r) => r.s.label },
        { key: 'm0', label: <><Abbr title={MONTHLY_EXPENSE_HINT}>ՄԱԾ</Abbr> առաջ</>, align: 'right', render: (r) => fmtAmd(r.o.exp.monthly) },
        { key: 'm1', label: <><Abbr title={MONTHLY_EXPENSE_HINT}>ՄԱԾ</Abbr> հետո</>, align: 'right', render: (r) => fmtAmd(r.s.exp.monthly) },
        { key: 'f0', label: 'Կանոններ առաջ', render: (r) => firedIds(r.o.results).join(', ') || '—' },
        { key: 'f1', label: 'Կանոններ հետո', render: (r) => firedIds(r.s.results).join(', ') || '—' },
      ]} />
    </Section>
  );
}

/** Միավորի ճշգրտված գումարների և ավելացված տողերի քանակը */
const correctionCount = (u) => correctionList(u.corrections, [u.decl, ...u.linked]).length + manualItems(u.corrections).length;

/** Մեծության ընթացիկ բանաձևը՝ բառերով, տողի անվան տակ */
const Formula = ({ text }) => (text ? <Typography variant="caption" component="div" color="text.secondary" sx={{ fontWeight: 400 }}>= {text}</Typography> : null);

function ExpenseTab({ u }) {
  const { state } = useStore();
  const f = effectiveFormulas(state);
  const changed = Object.keys(DEFAULT_FORMULAS).filter((k) => f[k] !== DEFAULT_FORMULAS[k]);
  const text = (k) => EXPENSE_FORMULA[k] && formulaText(f[EXPENSE_FORMULA[k]], (n) => refName('declarations', n, null, state));
  const keys = ['Ds', 'E', 'G', 'Dv', 'Ps', 'Pv', 'declaredExpenses', ...(changed.length ? [] : ['C']), 'annual', 'monthly'];
  return (
    <>
      <InfoNote severity={changed.length ? 'warning' : 'info'}>
        {changed.length
          ? <>Բանաձևը փոխված է մասնագետի կողմից՝ ԸՏԾ = {text('annual')}; ՄԱԾ = {text('monthly')}։ </>
          : 'Բանաձևը. Ծ = Դս + Ե − Գ − Դվ;  ԸՏԾ = Ծ + (Փս − Փվ) − Հծ;  ՄԱԾ = ԸՏԾ / 12։ '}
        Ներառվում են միայն հաստատված տողերը, արտարժույթը փոխարկվում է տողի հետ պահված փոխարժեքով։
      </InfoNote>
      <Section>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead><TableRow><TableCell>Բաղադրիչ</TableCell>{u.scopes.map((s) => <TableCell key={s.key} align="right">{s.label}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {keys.map((k) => (
                <TableRow key={k} sx={['C', 'annual', 'monthly'].includes(k) ? { '& td': { fontWeight: 600 } } : undefined}>
                  <TableCell>{EXPENSE_LABELS[k]}<Formula text={text(k)} /></TableCell>
                  {u.scopes.map((s) => <TableCell key={s.key} align="right" sx={{ fontVariantNumeric: 'tabular-nums', color: s.exp[k] < 0 ? 'error.main' : undefined }}>{fmtAmd(s.exp[k])}</TableCell>)}
                </TableRow>
              ))}
              <TableRow><TableCell>Անձանց թիվ</TableCell>{u.scopes.map((s) => <TableCell key={s.key} align="right">{s.persons}</TableCell>)}</TableRow>
              {u.scopes.some((s) => s.exp.manualAlienations || s.exp.manualAcquisitions) && <>
                <TableRow><TableCell sx={{ color: 'info.main' }}>այդ թվում Ե-ում՝ մասնագետի ավելացրած օտարումներ</TableCell>{u.scopes.map((s) => <TableCell key={s.key} align="right" sx={{ color: 'info.main' }}>{fmtAmd(s.exp.manualAlienations)}</TableCell>)}</TableRow>
                <TableRow><TableCell sx={{ color: 'info.main' }}>այդ թվում Գ-ում՝ մասնագետի ավելացրած ձեռքբերումներ</TableCell>{u.scopes.map((s) => <TableCell key={s.key} align="right" sx={{ color: 'info.main' }}>{fmtAmd(s.exp.manualAcquisitions)}</TableCell>)}</TableRow>
              </>}
              <TableRow><TableCell sx={{ color: 'text.secondary' }}>Տեղեկատվական. օտարված գույքի գումար (եկամուտների մեջ պետք է լինի հայտարարագրված)<Formula text={text('alienations')} /></TableCell>{u.scopes.map((s) => <TableCell key={s.key} align="right" sx={{ color: 'text.secondary' }}>{fmtAmd(s.exp.alienations)}</TableCell>)}</TableRow>
            </TableBody>
          </Table>
        </Box>
      </Section>
    </>
  );
}

/** Տարեվերջի մնացորդների համեմատում հաջորդ տարվա սկզբի հետ (DEC-09). տեղեկատվական, ռիսկի վրա չի ազդում */
function CrossYear({ rows }) {
  const { pairs, mismatches } = crossYear(rows);
  if (!pairs) return null;
  const year = (r) => (rows.filter((x) => x.year === r.year).length > 1 ? `${r.year} (${r.code})` : r.year);
  return (
    <Box sx={{ mt: 2 }}>
      <Typography variant="subtitle2" component="h3">Հարակից տարիների համեմատում{mismatches.length ? ` · ${mismatches.length} անհամապատասխանություն` : ''}</Typography>
      {!mismatches.length ? <Typography variant="body2" color="text.secondary">Անհամապատասխանություններ չկան։</Typography> : (
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {mismatches.map((m) => (
            <Typography component="li" variant="body2" key={`${m.label}-${m.from.id}-${m.to.id}`}>
              {m.label}․ {year(m.from)} տարեվերջ {fmtAmd(m.end)}, {year(m.to)} տարեսկիզբ {fmtAmd(m.start)}{' '}
              <Box component="span" sx={{ color: 'error.main' }}>(տարբերություն {fmtAmd(Math.round(m.start) - Math.round(m.end))})</Box>
            </Typography>
          ))}
        </Box>
      )}
    </Box>
  );
}

function MultiYearTab({ u }) {
  const { state } = useStore();
  const pid = u.decl.originaldeclarant;
  const roots = declarationsOfPerson(pid).filter((d) => d.declaranttype !== 2).sort((a, b) => a.year - b.year);
  const calc = (family) => roots.map((d) => {
    const fc = family ? familyComposition(d) : null;
    const e = computeExpense(fc ? fc.decls : [d], fc ? fc.filter : (r) => r.familymembertype === null, state.corrections, effectiveFormulas(state));
    return { id: d.instanceid, code: d.code, year: d.year, e };
  });
  const hasFamily = profileChildren('de_profilefamilymembers', u.decl.declarant).length > 0;
  const Tbl = ({ rows }) => (
    <SimpleTable dense rows={rows} columns={[
      { key: 'year', label: 'Տարի' },
      { key: 'ds', label: 'Դս (տարեսկիզբ)', align: 'right', render: (r) => fmtAmd(r.e.Ds) },
      { key: 'dv', label: 'Դվ (տարեվերջ)', align: 'right', render: (r) => fmtAmd(r.e.Dv) },
      { key: 'ps', label: 'Փս', align: 'right', render: (r) => fmtAmd(r.e.Ps) },
      { key: 'pv', label: 'Փվ', align: 'right', render: (r) => fmtAmd(r.e.Pv) },
      { key: 'e', label: 'Եկամուտ', align: 'right', render: (r) => fmtAmd(r.e.E) },
      { key: 'a', label: 'ԸՏԾ (ծախս)', align: 'right', render: (r) => <Box component="span" sx={{ color: r.e.annual < 0 ? 'error.main' : undefined }}>{fmtAmd(r.e.annual)}</Box> },
      { key: 'm', label: <Abbr title={MONTHLY_EXPENSE_HINT}>ՄԱԾ</Abbr>, align: 'right', render: (r) => fmtAmd(r.e.monthly) },
      // տարվա խնայողություն = Ե − ԸՏԾ (նույնը, ինչ նախորդ տարիների խնայողության հաշվարկում)
      { key: 's', label: <Tooltip title="Տարվա եկամուտներ − ընթացիկ տարեկան ծախս (Ե − ԸՏԾ)"><span>Խնայողություն</span></Tooltip>, align: 'right', render: (r) => fmtAmd(r.e.E - r.e.annual) },
    ]} />
  );
  const ind = calc(false);
  const fam = hasFamily ? calc(true) : null;
  const avg = (rows) => fmtAmd(rows.reduce((s, r) => s + r.e.annual, 0) / (rows.length || 1));
  return (
    <>
      <Section title={`${profileName(pid)} — առանձին`} actions={<Chip size="small" label={`Միջին տարեկան ծախս՝ ${avg(ind)}`} />}><Tbl rows={ind} /><CrossYear rows={ind} /></Section>
      {fam && <Section title="Ընտանիքի ընդհանուր կազմ" actions={<Chip size="small" label={`Միջին տարեկան ծախս՝ ${avg(fam)}`} />}><Tbl rows={fam} /><CrossYear rows={fam} /></Section>}
    </>
  );
}

// ───────── տվյալներ և ճշգրտումներ (DEC-07, DEC-10). սյուները՝ EPD-ի իրական անուններով
const money = (f, label, editable = true) => ({ f, label, money: true, editable });
const L = (f, label, table) => ({ f, label, lookup: table });
const SECTIONS = [
  { table: 'de_financialmeanscash', title: 'Կանխիկ դրամ', cols: [L('tabtype', 'Ցանկ', 'c_cashdetailstype'), money('amountatbeginningofyear', 'Տարեսկզբին'), money('amountatendofyear', 'Տարեվերջին'), L('sourceoforiginatendofyear', 'Ծագման աղբյուր', 'c_sourceoforigin')] },
  { table: 'de_financialmeansbankaccountbalances', title: 'Բանկային հաշիվների մնացորդներ', cols: [{ f: 'bankname', label: 'Բանկ' }, money('amountatbeginningofyear', 'Տարեսկզբին'), money('amountatendofyear', 'Տարեվերջին')] },
  { table: 'de_financialmeanselectronicaccountsandcryptocurrencies', title: 'Էլեկտրոնային հաշիվներ և կրիպտոարժույթ', cols: [money('amountatbeginningofyear', 'Տարեսկզբին'), money('amountatendofyear', 'Տարեվերջին')] },
  { table: 'de_loansanddepositsloandetails', title: 'Փոխառություններ (հանձնված և վերադարձված)', cols: [{ f: 'debtorname', label: 'Պարտապան' }, money('amountatbeginningofyear', 'Տարեսկզբին'), money('amountatendofyear', 'Տարեվերջին')] },
  { table: 'de_loansanddepositsdepositdetails', title: 'Բանկային ավանդներ', cols: [{ f: 'bankname', label: 'Բանկ' }, money('amountatbeginningofyear', 'Տարեսկզբին'), money('amountatendofyear', 'Տարեվերջին')] },
  { table: 'de_revenuesincomes', title: 'Եկամուտներ', cols: [L('incometype', 'Եկամտի տեսակ', 'c_incometype'), { f: 'incomepayerfullname', label: 'Վճարող' }, money('amount', 'Գումար')] },
  { table: 'de_revenuesremainingprincipals', title: 'Ստացված վարկերի և փոխառությունների մայր գումարի մնացորդ (բանաձևում չի մասնակցում)', cols: [L('type', 'Տեսակ', 'c_revenuesremainingprincipalstype'), { f: 'lenderfullname', label: 'Վարկատու' }, money('creditprincipalbalance', 'Վարկի մնացորդ', false), money('loanbalance', 'Փոխառության մնացորդ', false), L('hasmortgage', 'Հիփոթեք', 'c_yesno'), { f: 'mortgageaddress', label: 'Հիփոթեքի առարկա' }] },
  { table: 'de_realestatedetails', title: 'Անշարժ գույք', cols: [L('tabtype', 'Ցանկ', 'c_realestatedetailstype'), L('realestatetype', 'Տեսակ', 'c_realestatetype'), { f: 'area', label: 'Մակերես' }, { f: 'code', label: 'Ծածկագիր' }, { f: 'dealdate', label: 'Գործարքի օր', date: true }, money('dealamount', 'Գործարքի գումար')] },
  { table: 'de_vehicledetails', title: 'Տրանսպորտային միջոցներ', cols: [L('tabtype', 'Ցանկ', 'c_vehicledetailstype'), { f: 'vehiclemakestring', label: 'Մակնիշ' }, { f: 'vehiclemodelstring', label: 'Մոդել' }, { f: 'releaseyear', label: 'Թող. տարի' }, { f: 'dealdate', label: 'Գործարքի օր', date: true }, money('dealamount', 'Գործարքի գումար')] },
  { table: 'de_expensesdetails', title: 'Ծախսեր (Հծ)', cols: [L('expensetype', 'Տեսակ', 'c_expensetype'), { f: 'expensesummary', label: 'Նկարագրություն' }, money('amount', 'Գումար', false)] },
  { table: 'de_contractsupon5mlndetails', title: 'Հինգ միլիոն դրամը գերազանցող պայմանագրեր', cols: [{ f: 'counterpartname', label: 'Պայմանագրի կողմ' }, { f: 'contractsubject', label: 'Առարկա' }, { f: 'contracttype', label: 'Տեսակ' }, { f: 'cost', label: 'Արժեք (cost)', num: true }, { f: 'contractsigndate', label: 'Կնքման օր', date: true }] },
];

function DataTab({ u }) {
  const { state, update, reevaluate } = useStore();
  const canReevaluate = can(state.roles, 'correct') || can(state.roles, 'edit_rules');
  const [edit, setEdit] = useState(null);
  const decls = [u.decl, ...u.linked];
  const allowed = can(state.roles, 'correct');
  const fam = profileChildren('de_profilefamilymembers', u.decl.declarant);
  const owner = (r) => `${profileName(r.profile)}${r.familymembertype ? ` (${lk('c_familymembertype', r.familymembertype)})` : ''}`;
  const versions = versionsOf('de_declaration', u.decl.instanceid);
  const corrections = correctionList(u.corrections, decls);
  const byKey = new Map(corrections.map((c) => [`${c.rowId}|${c.field}`, c]));
  const history = historyOf(state, u.id);
  // փոփոխություն վերջին գնահատումից հետո (նաև՝ միայն մեկնաբանության կամ չկիրառվող ճշգրտման հեռացման դեպքում)
  const correctionsChanged = u.correctionsChanged || history.some((h) => u.evaluation && h.at > u.evaluation.at);

  const cell = (r, c) => {
    const corr = state.corrections[r.entityid];
    if (c.money) {
      const key = `${c.f}_amount`;
      const orig = r[key];
      if (orig === null || orig === undefined) return '—';
      const isCorr = corr && key in corr;
      const val = isCorr ? corr[key] : orig;
      const rate = r[`${c.f}_ratetodefault`];
      const cur = CURRENCY_CODE[r[`${c.f}_currencyid`]] || '';
      return (
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
          <Box sx={{ textAlign: 'right' }}>
            {isCorr && <Typography variant="caption" sx={{ textDecoration: 'line-through', color: 'text.secondary', display: 'block' }}>{fmtNum(orig)} {cur}</Typography>}
            <Typography variant="body2" sx={{ color: isCorr ? 'info.main' : undefined, fontWeight: isCorr ? 600 : undefined }}>{fmtNum(val)} {cur}</Typography>
            {cur !== 'AMD' && <Typography variant="caption" color="text.secondary">× {rate} ({fmtDate(r[`${c.f}_timestamp`]?.slice(0, 10))}) = {fmtAmd(val * rate)}</Typography>}
            {isCorr && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', whiteSpace: 'nowrap' }}>{byKey.get(`${r.entityid}|${key}`)?.by || '—'} · {fmtDateTime(byKey.get(`${r.entityid}|${key}`)?.at)}</Typography>}
          </Box>
          {allowed && c.editable && r.status !== 2 && <Tooltip title="Ճշգրտել"><IconButton size="small" aria-label="Ճշգրտել" onClick={() => setEdit({ declaration: r._decl.instanceid, code: r._decl.code, table: r._table, rowId: r.entityid, field: key, original: orig, value: val, currency: cur, correction: byKey.get(`${r.entityid}|${key}`) })}><EditOutlinedIcon fontSize="inherit" /></IconButton></Tooltip>}
        </Stack>
      );
    }
    const raw = r[c.f];
    if (c.date) return fmtDate(raw);
    if (c.num) return fmtNum(raw);
    if (c.lookup) {
      const label = lk(c.lookup, raw);
      if (!label) return '—';
      return label.length > 40 ? <Tooltip title={label}><span>{label.slice(0, 38)}…</span></Tooltip> : label;
    }
    return raw ?? '—';
  };

  const save = (c, value, comment) => {
    update((s) => setCorrection(s, { unitId: u.id, declaration: c.declaration, code: c.code, table: c.table, rowId: c.rowId, field: c.field, original: c.original, value, comment, by: actorName(s), at: new Date().toISOString() }));
    setEdit(null);
  };
  /** Պատմության տողը՝ բաժնի և սյունակի անվանումներով, անձով և արժույթով (եթե տողը կա ընթացիկ տարբերակում) */
  const historyRow = (h) => {
    const sec = SECTIONS.find((s) => s.table === h.table);
    const decl = decls.find((d) => d.code === h.code);
    const prefix = h.field.replace(/_amount$/, '');
    const r = decl && detailRows(decl, h.table, { includeRejected: true }).find((x) => x.entityid === h.rowId);
    return { ...h, section: sec?.title || h.table, column: sec?.cols.find((c) => c.f === prefix)?.label || prefix, owner: r && owner(r), currency: r && CURRENCY_CODE[r[`${prefix}_currencyid`]] };
  };

  return (
    <>
      <InfoNote>
        Տվյալները կարդացվում են EPD-ից՝ հայտարարագրի ընթացիկ տարբերակով, բաժիններով և մանրամասն տողերով։ Տեխնիկական վրիպման դեպքում մասնագետը կարող է ճշգրտել գումարը. ճշգրտված արժեքը պահվում է մոդուլում, EPD-ի սկզբնական արժեքը պահպանվում է։ Ճշգրտումներից հետո սեղմեք «Վերագնահատել»՝ հայտարարագրի արդյունքը թարմացնելու համար։ Մերժված տողերը վերլուծության մեջ չեն ներառվում։
      </InfoNote>
      {canReevaluate && (
        <Alert
          severity={correctionsChanged ? 'warning' : 'success'}
          sx={{ mb: 2 }}
          action={<Button color="inherit" size="small" startIcon={<RefreshIcon />} onClick={() => reevaluate([u.id])}>Վերագնահատել</Button>}
        >
          {correctionsChanged
            ? 'Ճշգրտումները փոխվել են վերջին գնահատումից հետո։ Սեղմեք «Վերագնահատել»՝ հայտարարագիրը ճշգրտումներով վերագնահատելու համար։'
            : `Հայտարարագրի արդյունքը ներառում է բոլոր ճշգրտումները${u.evaluation ? ` (գնահատվել է ${fmtDateTime(u.evaluation.at)})` : ''}։`}
        </Alert>
      )}
      <Section title="Ընդհանուր տվյալներ">
        <KV items={[
          ['Հայտարարատու', `${u.profile.fullname} (ՀԾՀ ${u.profile.ssn})`],
          ['Պաշտոն', `${u.decl.position}, ${lk('c_institution', u.decl.institution)} (պաշտոնի տեսակ՝ ${lk('c_positiontype', u.decl.positiontype) || '—'})`],
          ['Պաշտոնը ստանձնել է', fmtDate(u.decl.positionassumptiondate)],
          ['Ընտանիքի անդամներ (de_profilefamilymembers)', fam.map((f) => {
            const live = liveProfileOf(byInstance('de_profile', f.profile));
            const own = u.linked.find((l) => l.originaldeclarant === live?.instanceid);
            const off = (u.officials || []).find((o) => o.memberProfile === f.profile);
            return `${profileName(f.profile)} (${lk('c_familymembertype', f.type)}${own ? `, առանձին հայտարարագիր ${own.code}` : off ? `, պաշտոնատար անձ, իր հայտարարագիրը՝ ${off.decl.code}` : ', տողերը պաշտոնյայի հայտարարագրում'})`;
          }).join('; ') || '—'],
          ['Մերձավոր ազգականներ (de_profilerelatives)', profileChildren('de_profilerelatives', u.decl.declarant).map((r) => `${r.firstname} ${r.lastname} (${lk('c_relativetype', r.relativetype)})`).join('; ') || '—'],
          ['Կուսակցական անդամակցություն', detailRows(u.decl, 'de_membershipinpartiesdetails').map((r) => `${r.partyname} (${r.statusinparty})`).join('; ') || (sectionOf('de_membershipinparties', u.decl) ? 'Չկա' : '—')],
          ['Տարբերակներ', versions.map((v) => `entityid ${v.entityid}${v === u.decl ? ' (ընթացիկ)' : ' — ոչ ընթացիկ, չի վերլուծվում'}`).join('; ')],
        ]} />
      </Section>
      <ManualItemsSection u={u} kind="acquisition" />
      <ManualItemsSection u={u} kind="alienation" />
      {corrections.some((c) => !c.applied) && <NotAppliedSection corrections={corrections.filter((c) => !c.applied)} allowed={allowed} onRemove={(c) => save(c, null, null)} />}
      {SECTIONS.map((sec) => {
        const rows = decls.flatMap((d) => detailRows(d, sec.table, { includeRejected: true }).map((r) => ({ ...r, _decl: d, _table: sec.table })));
        if (!rows.length) return null;
        return (
          <Section key={sec.table} title={sec.title} actions={<Typography variant="caption" color="text.secondary">{sec.table}</Typography>}>
            <SimpleTable dense rows={rows.map((r) => ({ ...r, id: r.entityid }))} columns={[
              ...(u.linked.length ? [{ key: 'decl', label: 'Հայտարարագիր', render: (r) => <Typography variant="body2" sx={{ whiteSpace: 'nowrap', fontWeight: r._decl === u.decl ? undefined : 600 }}>{r._decl.code}</Typography> }] : []),
              { key: 'owner', label: 'Անձ (profile)', render: owner },
              ...sec.cols.map((c) => ({ key: c.f, label: c.label, align: c.money || c.num ? 'right' : undefined, render: (r) => cell(r, c) })),
              { key: 'df', label: 'Լրացում', render: (r) => <Typography variant="caption">{lk('c_datafillingoption', r.datafillingoption) || '—'}</Typography> },
              { key: 'st', label: 'Կարգավիճակ', render: (r) => (r.status ? <Chip size="small" variant="outlined" color={r.status === 2 ? 'error' : 'default'} label={lk('c_integrationstatus', r.status)} /> : '—') },
            ]} />
          </Section>
        );
      })}
      <HistorySection rows={history.map(historyRow)} linked={u.linked.length > 0} />
      {edit && <CorrectionDialog key={`${edit.rowId}|${edit.field}`} edit={edit} onClose={() => setEdit(null)} onSave={(value, comment) => save(edit, value, comment)} />}
    </>
  );
}

const ITEM_KIND = {
  acquisition: { title: 'Ձեռքբերում', note: 'Մասնագետի ավելացրած ձեռքբերումներ. գումարը մտնում է ձեռք բերված գույքի (Գ) մեջ և հաշվարկում կիրառվում է հակառակ նշանով (նվազեցնում է ընթացիկ ծախսը)։' },
  alienation: { title: 'Օտարում', note: 'Մասնագետի ավելացրած օտարումներ. գումարը համարժեք է եկամտի և մտնում է տարվա եկամուտների (Ե) մեջ (մեծացնում է ընթացիկ ծախսը)։' },
};

/**
 * Անձինք, որոնց կարող է վերագրվել ավելացված տողը (որոշում է, թե որ հաշվարկում է այն մտնում). հայտարարատու, առանձին
 * հայտարարագրող ընտանիքի անդամներ (իրենց հայտարարագրում) և չհայտարարագրող անդամներ (հայտարարատուի հայտարարագրում՝
 * անդամի տեսակով). պաշտոնատար անձ հանդիսացող անդամների տողերը ավելացվում են նրանց սեփական հայտարարագրում
 */
function itemOwners(u) {
  const fam = profileChildren('de_profilefamilymembers', u.decl.declarant);
  const liveOf = (p) => liveProfileOf(byInstance('de_profile', p))?.instanceid;
  const officialProfiles = new Set((u.officials || []).map((o) => o.memberProfile));
  return [
    { value: `${u.decl.instanceid}|${u.decl.declarant}|`, decl: u.decl.instanceid, profile: u.decl.declarant, familymembertype: null, label: `${profileName(u.decl.declarant)} (հայտարարատու)` },
    ...u.linked.map((l) => ({ value: `${l.instanceid}|${l.declarant}|`, decl: l.instanceid, profile: l.declarant, familymembertype: null, label: `${profileName(l.declarant)} (${l.code})` })),
    ...fam.filter((f) => !u.linked.some((l) => l.originaldeclarant === liveOf(f.profile)) && !officialProfiles.has(f.profile))
      .map((f) => ({ value: `${u.decl.instanceid}|${f.profile}|${f.type}`, decl: u.decl.instanceid, profile: f.profile, familymembertype: f.type, label: `${profileName(f.profile)} (${lk('c_familymembertype', f.type) || 'ընտանիքի անդամ'})` })),
  ];
}

/** «Ձեռքբերում» և «Օտարում» (DEC-10). մասնագետի ավելացրած տողեր՝ անվանում, գումար (ՀՀ դրամ), նկարագրություն, անձ */
function ManualItemsSection({ u, kind }) {
  const { state, update } = useStore();
  const allowed = can(state.roles, 'correct');
  const [edit, setEdit] = useState(null); // { key | null, form }
  const owners = itemOwners(u);
  const ownerKey = (it) => `${it._declaration}|${it.profile}|${it.familymembertype ?? ''}`;
  const ids = new Set([u.decl.instanceid, ...u.linked.map((l) => l.instanceid)]);
  const items = manualItems(state.corrections).filter((it) => it.kind === kind && ids.has(it._declaration));
  const total = items.reduce((a, it) => a + (Number(it.amount) || 0), 0);
  const save = () => {
    const o = owners.find((x) => x.value === edit.form.owner) || owners[0];
    const key = edit.key || `item:${kind}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    update((s) => ({ corrections: { ...s.corrections, [key]: { _declaration: o.decl, _item: true, kind, name: edit.form.name.trim(), amount: Number(edit.form.amount), description: edit.form.description.trim(), profile: o.profile, familymembertype: o.familymembertype, _by: actorName(s), _at: new Date().toISOString() } } }));
    setEdit(null);
  };
  const remove = (key) => update((s) => { const { [key]: _, ...rest } = s.corrections; return { corrections: rest }; });
  const amountOk = edit && /^\d+(\.\d+)?$/.test(String(edit.form.amount).trim()) && Number(edit.form.amount) > 0;
  return (
    <Section title={ITEM_KIND[kind].title} actions={allowed && <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setEdit({ key: null, form: { owner: owners[0].value, name: '', amount: '', description: '' } })}>Ավելացնել</Button>}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{ITEM_KIND[kind].note} Տողը մտնում է նշված անձի առանձին հաշվարկի և ընտանիքի ընդհանուր կազմի մեջ. փոփոխությունից հետո սեղմեք «Վերագնահատել»։</Typography>
      {!items.length ? <Typography variant="body2" color="text.secondary">Չկան։</Typography> : (
        <SimpleTable dense rows={items.map((it) => ({ ...it, id: it.key }))} columns={[
          { key: 'owner', label: 'Անձ', render: (it) => owners.find((o) => o.value === ownerKey(it))?.label || profileName(it.profile) },
          { key: 'name', label: 'Անվանում', render: (it) => it.name },
          { key: 'amount', label: 'Գումար', align: 'right', render: (it) => fmtAmd(it.amount) },
          { key: 'desc', label: 'Նկարագրություն', render: (it) => <Typography variant="body2" sx={{ maxWidth: 360 }}>{it.description || '—'}</Typography> },
          { key: 'by', label: 'Ավելացրել է', render: (it) => <Typography variant="caption" color="text.secondary">{it._by || '—'}{it._at ? ` · ${fmtDay(it._at)}` : ''}</Typography> },
          ...(allowed ? [{ key: 'act', label: '', render: (it) => (
            <Stack direction="row">
              <Tooltip title="Խմբագրել"><IconButton size="small" onClick={() => setEdit({ key: it.key, form: { owner: ownerKey(it), name: it.name, amount: String(it.amount), description: it.description || '' } })}><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip>
              <Tooltip title="Հեռացնել"><IconButton size="small" onClick={() => remove(it.key)}><DeleteOutlineIcon fontSize="small" /></IconButton></Tooltip>
            </Stack>
          ) }] : []),
        ]} />
      )}
      {items.length > 0 && <Typography variant="body2" sx={{ mt: 1, textAlign: 'right' }}>Ընդամենը՝ <b>{fmtAmd(total)}</b></Typography>}
      {edit && (
        <Dialog open onClose={() => setEdit(null)} maxWidth="sm" fullWidth>
          <DialogTitle>{edit.key ? 'Խմբագրել' : 'Նոր'}՝ {ITEM_KIND[kind].title.toLowerCase()}</DialogTitle>
          <DialogContent>
            <Stack spacing={1.5} sx={{ mt: 1 }}>
              <TextField size="small" select label="Անձ" value={edit.form.owner} onChange={(e) => setEdit({ ...edit, form: { ...edit.form, owner: e.target.value } })}>
                {owners.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
              </TextField>
              <TextField size="small" label="Անվանում" required value={edit.form.name} onChange={(e) => setEdit({ ...edit, form: { ...edit.form, name: e.target.value } })} />
              <TextField size="small" label="Գումար (ՀՀ դրամ)" required value={edit.form.amount} error={edit.form.amount !== '' && !amountOk} helperText={edit.form.amount !== '' && !amountOk ? 'Դրական թիվ (օր.՝ 1500000 կամ 1500000.50)' : ''}
                onChange={(e) => setEdit({ ...edit, form: { ...edit.form, amount: e.target.value.replace(',', '.') } })} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
              <TextField size="small" label="Նկարագրություն" multiline minRows={2} value={edit.form.description} onChange={(e) => setEdit({ ...edit, form: { ...edit.form, description: e.target.value } })} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEdit(null)}>Չեղարկել</Button>
            <Button variant="contained" disabled={!edit.form.name.trim() || !amountOk} onClick={save}>Պահպանել</Button>
          </DialogActions>
        </Dialog>
      )}
    </Section>
  );
}
