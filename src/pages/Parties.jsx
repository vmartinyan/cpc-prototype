import { useState } from 'react';
import { Alert, Chip, Grid, Stack, Typography, TextField, MenuItem } from '@mui/material';
import { useStore, partyKey } from '../engine/store.js';
import { ReevaluateButton, ChangeNotice, EvaluationNote } from '../components/Reevaluation.jsx';
import { detailRows } from '../data/epd/repository.js';
import { lk } from '../data/epd/classifiers.js';
import { PageHeader, Section, RuleResults, RiskChip, RiskCell, ListPagination, SimpleTable, KV, fmtAmd, fmtDate, fmtNum, navigate, InfoNote, EMPTY_FILTERS, FilterBar } from '../components/common.jsx';
import { ConclusionBox, ManualFlagBox, conclusionLabel } from '../components/casework.jsx';
import { applyFilters, firedIds } from './filters.js';
import { useListFilters, latestYear, paginate } from './listFilters.js';

const personPath = (p) => `/parties/person/${encodeURIComponent(p.id)}`;
/** Կուսակցության հաշվետվության և նրա վճարողների պահված գնահատումների բանալիները */
const partyKeys = (list) => [...new Set(list.flatMap((x) => [partyKey('r', x.reportUnit.id), ...x.persons.map((y) => partyKey('p', y.id))]))];

export function PartiesList() {
  const { results, state } = useStore();
  const { parties, persons } = results.parties;
  // view՝ ցանկի տեսքը, reportYear՝ կուսակցությունների տեսքի տարին, risk՝ ցուցադրված տեսքինը (տեսքը փոխելիս մաքրվում է),
  // մնացածը՝ ֆիզիկական անձանց տեսքի ֆիլտրերը
  const [filters, setFilters, setPage] = useListFilters('/parties', () => ({ ...EMPTY_FILTERS, year: latestYear(persons), view: 'parties', reportYear: latestYear(parties) }));
  const { view, reportYear: year, risk } = filters;
  const [notice, setNotice] = useState(null);
  const years = [...new Set(parties.map((p) => p.year))].sort();
  const rules = results.rules.filter((r) => r.direction === 'parties');
  const list = parties.filter((p) => (!year || String(p.year) === String(year)) && (!risk || p.risky === (risk === 'risky'))).sort((a, b) => b.year - a.year || a.name.localeCompare(b.name, 'hy'));
  const personRows = applyFilters(persons, filters, {
    text: (p) => `${p.names.join(' ')} ${p.identifier || ''}`,
    year: (p) => p.year,
    risky: (p) => p.risky,
    flagged: (p) => p.risky,
    hasRule: (p, id) => firedIds(p.results).includes(id),
  }).sort((a, b) => b.risky - a.risky || b.firedCount - a.firedCount || b.total - a.total);
  const paged = paginate(view === 'parties' ? list : personRows, filters.page);
  return (
    <>
      <PageHeader title="Կուսակցությունների հաշվետվություններ" subtitle="Բաժին 5-ը նախնական է։ Վերլուծվում են ֆիզիկական անձինք (կանոններ 1, 6) և հաշվետվությունը. ռիսկային է կուսակցությունը, որի ցանկում կա ռիսկային ֆիզիկական անձ կամ որի հաշվետվության վրա աշխատել է կանոն" />
      <InfoNote>Հաշվետվության մակարդակում իրականացված են կանոններ 5, 7 և 8-ը։ Հաշվետվության մակարդակի կանոն կարելի է ավելացնել կառուցիչով։ Ֆիզիկական անձանց բոլոր կանոնները (1, 2, 3, 4, 6) իրականացված են, կանոն 3-ը՝ մասնակի (առանց գույքի)։ </InfoNote>
      <Stack direction="row" spacing={1.5} sx={{ mb: 2 }}>
        <TextField size="small" select label="Տեսք" value={view} onChange={(e) => setFilters({ ...filters, view: e.target.value, risk: '' })} sx={{ minWidth: 220 }}>
          <MenuItem value="parties">Կուսակցություններ</MenuItem>
          <MenuItem value="persons">Ֆիզիկական անձինք</MenuItem>
        </TextField>
        {view === 'parties' && (
          <>
          <TextField size="small" select label="Տարի" value={year} onChange={(e) => setFilters({ ...filters, reportYear: e.target.value })} sx={{ minWidth: 120 }} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
            <MenuItem value="">Բոլորը</MenuItem>{years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Ռիսկ" value={risk} onChange={(e) => setFilters({ ...filters, risk: e.target.value })} sx={{ minWidth: 160 }} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
            <MenuItem value="">Բոլորը</MenuItem>
            <MenuItem value="risky">Ռիսկային</MenuItem>
            <MenuItem value="clean">Ռիսկային չէ</MenuItem>
          </TextField>
          </>
        )}
        <Stack direction="row" sx={{ ml: 'auto !important' }}>
          {view === 'parties'
            ? <ReevaluateButton direction="parties" keys={partyKeys(list)} count={list.length} noun="կուսակցության հաշվետվություն (վճարողներով)" onDone={setNotice} />
            : <ReevaluateButton direction="parties" keys={personRows.map((x) => partyKey('p', x.id))} noun="վճարող" onDone={setNotice} />}
        </Stack>
      </Stack>
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}
      <ChangeNotice />
      {view === 'parties' ? (
        <Section>
          <SimpleTable onRowClick={(p) => navigate(`/parties/${p.id}`)} rows={paged.items} columns={[
            { key: 'name', label: 'Կուսակցություն', render: (p) => <Typography sx={{ fontWeight: 600 }}>{p.name}</Typography> },
            { key: 'year', label: 'Տարի', render: (x) => <>{x.year}</> },
            { key: 'rep', label: 'Հաշվետվություն', render: (p) => `${lk('c_reporttype', p.reportUnit.report.reporttype)}, ${lk('c_wfstate', p.reportUnit.report.wfstateid)}` },
            { key: 'pp', label: 'Ռիսկային ֆիզ. անձինք', align: 'center', render: (p) => `${p.riskyPersons.length} / ${p.persons.length}` },
            { key: 'rf', label: 'Հաշվետվության կանոններ', align: 'center', render: (p) => p.reportUnit.firedCount + p.reportUnit.manual.length || '—' },
            { key: 'risk', label: 'Ռիսկային', render: (p) => <RiskCell risky={p.risky} evaluation={p.reportUnit.evaluation} /> },
            { key: 'c', label: 'Եզրակացություն', render: (p) => <Typography variant="caption">{conclusionLabel(state, 'parties', p.id)}</Typography> },
          ]} />
          <ListPagination paged={paged} onChange={setPage} />
        </Section>
      ) : (
        <>
          <FilterBar filters={filters} setFilters={setFilters} years={[...new Set(persons.map((p) => p.year))].sort()} rules={rules.filter((r) => (r.level || 'person') === 'person')} />
          <Section><PersonsTable rows={paged.items} /><ListPagination paged={paged} onChange={setPage} /></Section>
        </>
      )}
    </>
  );
}

function PersonsTable({ rows, party }) {
  return (
    <SimpleTable onRowClick={(p) => navigate(personPath(p))} rows={rows} columns={[
      { key: 'n', label: 'Անձ', render: (p) => <><Typography variant="body2" sx={{ fontWeight: 600 }}>{p.names.join(' / ')}</Typography><Typography variant="caption" color="text.secondary">{p.identifier ? `identitydocumentnumber՝ ${p.identifier}` : 'Նույնականացնող տվյալ չկա (միավորված է անունով)'}</Typography></> },
      { key: 'y', label: 'Տարի', render: (p) => <>{p.year}</> },
      ...(party ? [{ key: 'tp', label: 'Այս կուսակցությանը', align: 'right', render: (p) => fmtAmd(p.payments.filter((x) => x.reportId === party.id).reduce((s, x) => s + x.amount, 0)) }] : []),
      { key: 't', label: 'Ընդհանուր (բոլոր կուսակցություններ)', align: 'right', render: (p) => fmtAmd(p.total) },
      { key: 'f', label: 'Աշխատած կանոններ', render: (p) => <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>{firedIds(p.results).map((id) => <Chip key={id} size="small" color="error" variant="outlined" label={id} />)}{Object.values(p.results).filter((r) => r.status === 'not_evaluated').map((r) => <Chip key={r.ruleId} size="small" color="warning" variant="outlined" label={`${r.ruleId}?`} />)}{p.manual.length > 0 && <Chip size="small" color="secondary" variant="outlined" label="ձեռքով" />}</Stack> },
      { key: 'r', label: 'Ռիսկային', render: (p) => <RiskCell risky={p.risky} evaluation={p.evaluation} /> },
    ]} />
  );
}

export function PartyDetail({ id }) {
  const { results } = useStore();
  const p = results.parties.parties.find((x) => String(x.id) === String(id));
  if (!p) return <Typography>Կուսակցությունը չի գտնվել</Typography>;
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
            <PersonsTable rows={p.riskyPersons} party={ru} />
          </Section>
          <Section title="Հաշվետվության մակարդակի կանոններ">
            <EvaluationNote evaluation={ru.evaluation} direction="parties" keys={partyKeys([p])} label="Վերագնահատել վճարողներով"
              done={p.persons.length ? `Վերագնահատվել է ${fmtNum(p.persons.length + 1)} փաստաթուղթ (հաշվետվությունը և նրա ${fmtNum(p.persons.length)} վճարողները)։` : 'Վերագնահատվել է հաշվետվությունը (վճարողներ չկան)։'} />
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
          <Section title="Հաշվետվության աղյուսակներ (կանոններ 5 և 7)">
            <Typography variant="subtitle2">1.2 Չթույլատրված աղբյուրներից (կանոն 5)</Typography>
            <SimpleTable dense rows={t('de_reportincomesprohibitedmonetarydonations')} columns={[{ key: 'fullname', label: 'Նվիրատու' }, { key: 'a', label: 'Գումար', render: (r) => fmtAmd(r.amount_amd) }, { key: 'd', label: 'Ամսաթիվ', render: (r) => fmtDate(r.date) }, { key: 'ra', label: 'returnamount_amd', render: (r) => fmtAmd(r.returnamount_amd) }, { key: 'rd', label: 'returndate', render: (r) => fmtDate(r.returndate) }]} />
            <Typography variant="subtitle2" sx={{ mt: 2 }}>1.3 Չվերադարձված կամ պետական բյուջե չփոխանցված (կանոն 5). de_reportincomesnoncompliantandnottransferredmonetarydonations</Typography>
            <SimpleTable dense rows={t('de_reportincomesnoncompliantandnottransferredmonetarydonations')} columns={[{ key: 'fullname', label: 'Նվիրատու' }, { key: 'a', label: 'Գումար', render: (r) => fmtAmd(r.amount_amd) }, { key: 'd', label: 'Ամսաթիվ', render: (r) => fmtDate(r.date) }, { key: 'o', label: 'Այլ տվյալներ', render: (r) => r.otherdata }]} />
            <Typography variant="subtitle2" sx={{ mt: 2 }}>2.4 Անշարժ գույքի օգտագործում (կանոն 7)</Typography>
            <SimpleTable dense rows={t('de_reportincomescheapordonatedrealestate')} columns={[{ key: 'cadastralnumber', label: 'Կադաստրային ծածկագիր' }, { key: 'fulllocation', label: 'Հասցե' }, { key: 'renterfullname', label: 'renterfullname' }, { key: 'cv', label: 'cadastralvalue', render: (r) => fmtAmd(r.cadastralvalue) }, { key: 'a', label: 'Վճարված', render: (r) => fmtAmd(r.amount) }, { key: 'n', label: 'nonmonetaryincome', render: (r) => fmtAmd(r.nonmonetaryincome) }, { key: 'days', label: 'Օրեր', render: (r) => r.rentorusagedurationindays }]} />
            <Typography variant="subtitle2" sx={{ mt: 2 }}>2.3 Անհատույց աշխատանքներ (նույնականացնող տվյալ չկա)</Typography>
            <SimpleTable dense rows={t('de_reportincomesfreeofchargeworksservices')} columns={[{ key: 'fullname', label: 'Անձ' }, { key: 'natureofworkservice', label: 'Աշխատանք' }, { key: 'a', label: 'Գումար', render: (r) => fmtAmd(r.amount) }]} />
          </Section>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <ManualFlagBox direction="parties" unitId={ru.id} subject="հաշվետվությունը" />
          <ConclusionBox direction="parties" unitId={p.id} unit={{ results: ru.results, manual: ru.manual }} />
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
      <PageHeader back={{ to: '/parties?view=persons', label: 'Կուսակցություններ' }} title={p.names.join(' / ')} subtitle={`Ֆիզիկական անձ · ${p.year} · ${p.identifier ? `identitydocumentnumber՝ ${p.identifier}` : 'նույնականացնող տվյալ չկա'}`} actions={<RiskChip risky={p.risky} />} />
      {p.declarantProfile && <InfoNote>Անձը EPD-ում հայտարարատու է ({p.declarantProfile.firstname} {p.declarantProfile.lastname})։ {p.declaration ? `Կանոն 2-ը համեմատում է վճարումները ${p.declaration.code} հայտարարագրի ընթացիկ տարեկան ծախսի հետ։` : `${p.year} թ. տարեկան հայտարարագիր չկա, կանոն 2-ը չի կիրառվում։`}</InfoNote>}
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Section title="Ռիսկային նշումներ"><EvaluationNote evaluation={p.evaluation} direction="parties" keys={[partyKey('p', p.id)]} /><RuleResults results={p.results} rules={results.rules} /></Section>
          <Section title={`Վճարումներ (${p.payments.length}) — ${fmtAmd(p.total)}`}>
            <SimpleTable dense rows={p.payments.map((x, i) => ({ ...x, id: i }))} columns={[
              { key: 'partyName', label: 'Կուսակցություն' },
              { key: 'label', label: 'Տեսակ' },
              { key: 'a', label: 'Չափ', align: 'right', render: (x) => fmtAmd(x.amount) + (x.row.amount_currencyid && x.row.amount_currencyid !== 2 ? ` (${x.row.amount_amount} × ${x.row.amount_ratetodefault})` : '') },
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
