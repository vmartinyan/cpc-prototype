import { useState } from 'react';
import { Alert, Chip, Grid, Stack, Typography, TextField, MenuItem } from '@mui/material';
import { useStore, partyKey } from '../engine/store.js';
import { ReevaluateButton, ChangeNotice, EvaluationNote } from '../components/Reevaluation.jsx';
import { detailRows } from '../data/epd/repository.js';
import { lk } from '../data/epd/classifiers.js';
import { CURRENCY_CODE } from '../data/epd/exchangeRates.js';
import { PageHeader, Section, RuleResults, RiskChip, RiskCell, ListFooter, FiredChips, SimpleTable, KV, fmtAmd, fmtDate, fmtNum, navigate, InfoNote, ManualNotes, EMPTY_FILTERS, FilterBar } from '../components/common.jsx';
import { ConclusionBox, ManualFlagBox } from '../components/casework.jsx';
import ListWarnings from '../components/ListWarnings.jsx';
import { conclusionFilters, conclusionLabel } from '../engine/conclusions.js';
import { applyFilters, firedIds } from './filters.js';
import { useListFilters, latestYear, paginate } from './listFilters.js';

const personPath = (p) => `/parties/person/${encodeURIComponent(p.id)}`;
/** Կուսակցության հաշվետվության և նրա վճարողների պահված գնահատումների բանալիները */
const partyKeys = (list) => [...new Set(list.flatMap((x) => [partyKey('r', x.reportUnit.id), ...x.persons.map((y) => partyKey('p', y.id))]))];

/** Կուսակցության եզրակացության հետ պահվում է հաշվետվության արդյունքը */
const reportEvaluation = (p) => ({ results: p.reportUnit.results, manual: p.reportUnit.manual });

export function PartiesList() {
  const { results, state } = useStore();
  const { parties, persons } = results.parties;
  // view՝ ցանկի տեսքը, reportYear՝ կուսակցությունների տեսքի տարին, year՝ ֆիզիկական անձանց տեսքինը. մնացած ֆիլտրերը
  // ցուցադրված տեսքինն են և տեսքը փոխելիս մաքրվում են
  const [filters, setFilters, setPage] = useListFilters('/parties', () => ({ ...EMPTY_FILTERS, year: latestYear(persons), view: 'parties', reportYear: latestYear(parties) }));
  const { view } = filters;
  const [notice, setNotice] = useState(null);
  const years = (list) => [...new Set(list.map((p) => p.year))].sort((a, b) => b - a);
  const rules = results.rules.filter((r) => r.direction === 'parties');
  const list = applyFilters(parties, { ...filters, year: filters.reportYear, rule: [] }, {
    text: (p) => `${p.name} ${p.code}`,
    year: (p) => p.year,
    risky: (p) => p.risky,
    flagged: (p) => p.risky,
    ...conclusionFilters(state, 'parties', reportEvaluation),
  }).sort((a, b) => b.year - a.year || a.name.localeCompare(b.name, 'hy'));
  const personRows = applyFilters(persons, filters, {
    text: (p) => `${p.names.join(' ')} ${p.identifier || ''}`,
    year: (p) => p.year,
    risky: (p) => p.risky,
    flagged: (p) => p.risky,
    hasRule: (p, id) => firedIds(p.results).includes(id),
    ...conclusionFilters(state, 'parties'),
  }).sort((a, b) => b.risky - a.risky || b.firedCount - a.firedCount || b.total - a.total);
  const paged = paginate(view === 'parties' ? list : personRows, filters.page);
  return (
    <>
      <PageHeader title="Կուսակցությունների հաշվետվություններ" subtitle="Վերլուծվում են կուսակցությունների տարեկան հաշվետվությունները և ֆիզիկական անձ վճարողները (անձի մեկ տարվա վճարումները բոլոր կուսակցություններին)։ Կուսակցությունը ռիսկային է, եթե նրա հաշվետվության վրա աշխատել է կանոն, կա ձեռքով նշում կամ նրա վճարողներից առնվազն մեկը ռիսկային է։" />
      <ChangeNotice direction="parties" />
      <ListWarnings direction="parties" />
      <FilterBar filters={filters} setFilters={setFilters}
        lead={(
          <TextField size="small" select label="Տեսք" value={view} onChange={(e) => setFilters({ ...filters, view: e.target.value, q: '', risk: '', rule: [] })} sx={{ minWidth: 220 }}>
            <MenuItem value="parties">Կուսակցություններ</MenuItem>
            <MenuItem value="payers">Ֆիզիկական անձինք</MenuItem>
          </TextField>
        )}
        searchLabel={view === 'payers' ? 'Որոնում (անուն, փաստաթղթի համար)' : 'Որոնում (կուսակցություն, հաշվետվության ծածկագիր)'} searchWidth={280}
        yearKey={view === 'payers' ? 'year' : 'reportYear'} years={years(view === 'payers' ? persons : parties)}
        rules={view === 'payers' ? rules.filter((r) => (r.level || 'person') === 'person') : undefined}
        extra={view === 'parties'
          ? <ReevaluateButton kind="parties" keys={partyKeys(list)} count={list.length} onDone={setNotice} />
          : <ReevaluateButton kind="payers" keys={personRows.map((x) => partyKey('p', x.id))} onDone={setNotice} />}
      />
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}
      {view === 'parties' ? (
        <Section>
          <SimpleTable onRowClick={(p) => navigate(`/parties/${p.id}`)} rows={paged.items} columns={[
            { key: 'name', label: 'Կուսակցություն', render: (p) => <><Typography variant="body2" sx={{ fontWeight: 600 }}>{p.name}</Typography><Typography variant="caption" color="text.secondary">{p.code}</Typography></> },
            { key: 'year', label: 'Տարի', render: (x) => <>{x.year}</> },
            { key: 'rep', label: 'Հաշվետվություն', render: (p) => `${lk('c_reporttype', p.reportUnit.report.reporttype)}, ${lk('c_wfstate', p.reportUnit.report.wfstateid)}` },
            { key: 'pp', label: 'Ռիսկային ֆիզ. անձինք', align: 'center', render: (p) => `${p.riskyPersons.length} / ${p.persons.length}` },
            { key: 'rf', label: 'Հաշվետվության կանոններ', render: (p) => (p.reportUnit.firedCount || p.reportUnit.manual.length ? <FiredChips rules={firedIds(p.reportUnit.results)} manual={p.reportUnit.manual.length > 0} /> : '—') },
            { key: 'risk', label: 'Ռիսկային', render: (p) => <RiskCell risky={p.risky} evaluation={p.reportUnit.evaluation} /> },
            { key: 'c', label: 'Եզրակացություն', render: (p) => <Typography variant="caption">{conclusionLabel(state, 'parties', p.id)}</Typography> },
          ]} />
          <ListFooter total={paged.total} page={paged.page} onPage={setPage} />
        </Section>
      ) : (
        <Section><PersonsTable rows={paged.items} /><ListFooter total={paged.total} page={paged.page} onPage={setPage} /></Section>
      )}
    </>
  );
}

function PersonsTable({ rows, party, empty }) {
  const { state } = useStore();
  return (
    <SimpleTable onRowClick={(p) => navigate(personPath(p))} rows={rows} empty={empty} columns={[
      { key: 'n', label: 'Անձ', render: (p) => <><Typography variant="body2" sx={{ fontWeight: 600 }}>{p.names.join(' / ')}</Typography><Typography variant="caption" color="text.secondary">{p.identifier ? `Փաստաթղթի համար՝ ${p.identifier}` : 'Նույնականացնող տվյալ չկա (միավորված է անունով)'}</Typography></> },
      { key: 'y', label: 'Տարի', render: (p) => <>{p.year}</> },
      ...(party ? [{ key: 'tp', label: 'Այս կուսակցությանը', align: 'right', render: (p) => fmtAmd(p.payments.filter((x) => x.reportId === party.id).reduce((s, x) => s + x.amount, 0)) }] : []),
      { key: 't', label: 'Ընդհանուր (բոլոր կուսակցություններ)', align: 'right', render: (p) => fmtAmd(p.total) },
      { key: 'f', label: 'Աշխատած կանոններ', render: (p) => (
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.5 }}>
          <FiredChips rules={firedIds(p.results)} manual={p.manual.length > 0} />
          {Object.values(p.results).some((r) => r.status === 'not_evaluated') && <Chip size="small" color="warning" variant="outlined" label="չի գնահատվել" />}
        </Stack>
      ) },
      { key: 'r', label: 'Ռիսկային', render: (p) => <RiskCell risky={p.risky} evaluation={p.evaluation} /> },
      { key: 'c', label: 'Եզրակացություն', render: (p) => <Typography variant="caption">{conclusionLabel(state, 'parties', p.id)}</Typography> },
    ]} />
  );
}

/** Հաշվետվության աղյուսակ. columns՝ [անվանում, արժեք] */
function ReportTable({ title, rows, columns }) {
  return (
    <>
      <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>{title}</Typography>
      <SimpleTable dense rows={rows} columns={columns.map(([label, value]) => ({ key: label, label, render: (r) => value(r) ?? '—' }))} />
    </>
  );
}

export function PartyDetail({ id }) {
  const { results } = useStore();
  const p = results.parties.parties.find((x) => String(x.id) === String(id));
  if (!p) return <Typography>Հաշվետվությունը չի գտնվել</Typography>;
  const ru = p.reportUnit;
  const rep = ru.report;
  const t = (name) => detailRows(rep, name);
  const cf = ru.cashflow;
  return (
    <>
      <PageHeader back={{ to: '/parties', label: 'Կուսակցություններ' }} title={`${p.name} — ${rep.year} տարեկան հաշվետվություն`} subtitle={`${rep.code} · ${lk('c_reportkind', rep.reportkind)} · ${lk('c_wfstate', rep.wfstateid)} · ներկայացվել է ${fmtDate(rep.submittedon?.slice(0, 10))}`} actions={<RiskChip risky={p.risky} />} />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Section title={`Ռիսկային ֆիզիկական անձինք (${p.riskyPersons.length})`}>
            <PersonsTable rows={p.riskyPersons} party={ru} empty="Ռիսկային վճարողներ չկան" />
          </Section>
          <Section title="Հաշվետվության մակարդակի կանոններ">
            <EvaluationNote evaluation={ru.evaluation} direction="parties" keys={partyKeys([p])} label="Վերագնահատել վճարողներով"
              done={p.persons.length ? `Վերագնահատվել է ${fmtNum(p.persons.length + 1)} փաստաթուղթ (հաշվետվությունը և նրա ${fmtNum(p.persons.length)} վճարողները)։` : 'Վերագնահատվել է հաշվետվությունը (վճարողներ չկան)։'} />
            <ManualNotes manual={ru.manual} />
            {Object.keys(ru.results).length ? <RuleResults results={ru.results} rules={results.rules} /> : <Typography color="text.secondary">Հաշվետվության մակարդակի միացված կանոններ չկան։ Կարելի է ստեղծել կառուցիչով։</Typography>}
          </Section>
          <Section title={`Բոլոր վճարողները (${p.persons.length})`}><PersonsTable rows={p.persons} party={ru} /></Section>
          <Section title="Մուտքեր և ելքեր">
            <KV items={[
              ['Մնացորդ տարվա սկզբին', fmtAmd(cf?.amountatbeginningofyear)],
              ['Ընդամենը դրամական մուտքեր', fmtAmd(ru.totals?.monetaryincomestotal)],
              ['Ընդամենը ոչ դրամական մուտքեր', fmtAmd(ru.totals?.nonmonetaryincomestotal)],
              ...t('de_reportcashflowincomes').map((x) => [`Դրամական մուտք՝ ${lk('c_partyincomesgroup', x.type) || '—'}`, fmtAmd(x.amount)]),
              ['Ընդամենը դրամական ելքեր', fmtAmd(cf?.monetaryexpenditurestotal)],
              ...t('de_reportcashflowexpenditures').map((x) => [`Ելք՝ ${lk('c_partyexpenditurestype', x.type) || '—'}`, `${fmtAmd(x.amount)}${x.nonmonetaryamount ? ` (ոչ դրամական՝ ${fmtAmd(x.nonmonetaryamount)})` : ''}`]),
              ['Փոխարժեքային տարբերություններ', fmtAmd(cf?.amountcorrection)],
              // նույն մնացորդը, որը ստուգում է կանոնը. մուտքերի ընդամենը, ոչ թե ըստ տեսակի տողերի գումարը
              ['Մնացորդ տարվա վերջին (հաշվարկային)', fmtAmd((cf?.amountatbeginningofyear || 0) + (ru.totals?.monetaryincomestotal || 0) + (cf?.amountcorrection || 0) - (cf?.monetaryexpenditurestotal || 0))],
            ]} />
          </Section>
          <Section title="Հաշվետվության աղյուսակներ">
            <ReportTable title="1.2 Չթույլատրված աղբյուրներից" rows={t('de_reportincomesprohibitedmonetarydonations')} columns={[
              ['Նվիրատու', (r) => r.fullname], ['Գումար', (r) => fmtAmd(r.amount_amd)], ['Ամսաթիվ', (r) => fmtDate(r.date)], ['Վերադարձված', (r) => fmtAmd(r.returnamount_amd)], ['Վերադարձի ամսաթիվ', (r) => fmtDate(r.returndate)],
            ]} />
            <ReportTable title="1.3 Ժամկետում չվերադարձված կամ պետական բյուջե չփոխանցված" rows={t('de_reportincomesnoncompliantandnottransferredmonetarydonations')} columns={[
              ['Նվիրատու', (r) => r.fullname], ['Գումար', (r) => fmtAmd(r.amount_amd)], ['Ամսաթիվ', (r) => fmtDate(r.date)], ['Այլ տվյալներ', (r) => r.otherdata],
            ]} />
            <ReportTable title="2.4 Անշարժ գույքի օգտագործում" rows={t('de_reportincomescheapordonatedrealestate')} columns={[
              ['Կադաստրային ծածկագիր', (r) => r.cadastralnumber], ['Հասցե', (r) => r.fulllocation], ['Տրամադրող', (r) => r.renterfullname], ['Կադաստրային արժեք', (r) => fmtAmd(r.cadastralvalue)],
              ['Վճարված', (r) => fmtAmd(r.amount)], ['Ոչ դրամական մուտք', (r) => fmtAmd(r.nonmonetaryincome)], ['Օրեր', (r) => r.rentorusagedurationindays],
            ]} />
            <ReportTable title="2.3 Անհատույց աշխատանքներ և ծառայություններ" rows={t('de_reportincomesfreeofchargeworksservices')} columns={[
              ['Անձ', (r) => r.fullname], ['Աշխատանք', (r) => r.natureofworkservice], ['Գումար', (r) => fmtAmd(r.amount)],
            ]} />
          </Section>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <ManualFlagBox direction="parties" unitId={ru.id} subject="հաշվետվությունը" />
          <ConclusionBox direction="parties" unitId={p.id} unit={reportEvaluation(p)} />
        </Grid>
      </Grid>
    </>
  );
}

export function PartyPersonDetail({ id }) {
  const { results } = useStore();
  const p = results.parties.persons.find((x) => x.id === id);
  if (!p) return <Typography>Անձը չի գտնվել</Typography>;
  return (
    <>
      <PageHeader back={{ to: '/parties?view=payers', label: 'Ֆիզիկական անձինք' }} title={p.names.join(' / ')} subtitle={`Ֆիզիկական անձ · ${p.year} · ${p.identifier ? `փաստաթղթի համար՝ ${p.identifier}` : 'նույնականացնող տվյալ չկա'}`} actions={<RiskChip risky={p.risky} />} />
      {p.declarantProfile && <InfoNote>Անձը EPD-ում հայտարարատու է։ {p.declaration ? `Կանոնները կարող են վճարումները համեմատել ${p.declaration.code} հայտարարագրի տվյալների հետ։` : `${p.year} թ. տարեկան հայտարարագիր չկա. հայտարարագրի տվյալներով պայմանները կիրառելի չեն։`}</InfoNote>}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Section title="Ռիսկային նշումներ"><EvaluationNote evaluation={p.evaluation} direction="parties" keys={[partyKey('p', p.id)]} /><ManualNotes manual={p.manual} /><RuleResults results={p.results} rules={results.rules} /></Section>
          <Section title={`Վճարումներ (${p.payments.length}) — ${fmtAmd(p.total)}`}>
            <SimpleTable dense onRowClick={(x) => navigate(`/parties/${x.reportId}`)} rows={p.payments.map((x, i) => ({ ...x, id: i }))} columns={[
              { key: 'partyName', label: 'Կուսակցություն' },
              { key: 'label', label: 'Տեսակ' },
              { key: 'a', label: 'Չափ', align: 'right', render: (x) => fmtAmd(x.amount) + (x.row.amount_currencyid && x.row.amount_currencyid !== 2 ? ` (${fmtNum(x.row.amount_amount)} ${CURRENCY_CODE[x.row.amount_currencyid]} × ${fmtNum(x.row.amount_ratetodefault)})` : '') },
              { key: 'd', label: 'Ամսաթիվ', render: (x) => fmtDate(x.date) },
              { key: 'r', label: 'Վերադարձված', align: 'right', render: (x) => (x.row.returnamount_amd ? <>{fmtAmd(x.row.returnamount_amd)}{x.row.returndate && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{fmtDate(x.row.returndate)}</Typography>}</> : '—') },
              { key: 'n', label: 'Լրացված անուն', render: (x) => x.row.fullname },
              { key: 'o', label: 'Առարկա', render: (x) => x.row.donationobject || '—' },
            ]} />
          </Section>
          <Section title="Տարվա վճարումները">
            <KV items={[
              ['Ընդամենը', fmtAmd(p.total)],
              ['Դրամական նվիրատվություններ', fmtAmd(p.sumBy.monetary || 0)],
              ['Ոչ դրամական նվիրատվություններ', fmtAmd(p.sumBy.nonmonetary || 0)],
              ['Անդամավճարներ', fmtAmd(p.sumBy.membership || 0)],
              ['Մուտքի վճարներ', fmtAmd(p.sumBy.entry || 0)],
              ['Կուսակցությունների քանակ', fmtNum(new Set(p.payments.map((x) => x.partyId)).size)],
            ]} />
          </Section>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <ManualFlagBox direction="parties" unitId={p.id} subject="վճարողը" />
          <ConclusionBox direction="parties" unitId={p.id} unit={p} />
        </Grid>
      </Grid>
    </>
  );
}
