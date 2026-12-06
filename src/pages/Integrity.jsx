import { useState } from 'react';
import { Alert, Button, Chip, Grid, Link, Stack, Typography } from '@mui/material';
import TravelExploreIcon from '@mui/icons-material/TravelExplore';
import { useStore, can, actorName } from '../engine/store.js';
import { adapters } from '../adapters/index.js';
import { ReevaluateButton, ChangeNotice, EvaluationNote } from '../components/Reevaluation.jsx';
import { current, isYes, amd } from '../data/epd/repository.js';
import { lk, INTEGRITY_STUDY_STATE } from '../data/epd/classifiers.js';
import { PageHeader, Section, RuleResults, RiskChip, RiskCell, ListPagination, SimpleTable, FilterBar, EMPTY_FILTERS, KV, fmtAmd, fmtDate, navigate, InfoNote } from '../components/common.jsx';
import { ConclusionBox, ManualFlagBox, UndefinedVarsBanner, conclusionLabel } from '../components/casework.jsx';
import { applyFilters, firedIds } from './filters.js';
import { useListFilters, latestYear, paginate } from './listFilters.js';
import { fmtDateTime } from '../format.js';

const nameOf = (u) => `${u.profile.firstname} ${u.profile.lastname}`;

export function IntegrityList() {
  const { results, state } = useStore();
  const [filters, setFilters, setPage] = useListFilters('/integrity', () => ({ ...EMPTY_FILTERS, year: latestYear(results.integrity) }));
  const [notice, setNotice] = useState(null);
  const units = results.integrity;
  const rules = results.rules.filter((r) => r.direction === 'integrity');
  const skipped = current('de_integrity').filter((q) => q.wfstateid !== INTEGRITY_STUDY_STATE && (!filters.year || String(q.year) === String(filters.year))).length;
  const rows = applyFilters(units, filters, {
    text: (u) => `${u.profile.firstname} ${u.profile.lastname} ${u.profile.ssn} ${u.code}`,
    year: (u) => u.year,
    risky: (u) => u.risky,
    flagged: (u) => u.risky,
    hasRule: (u, id) => firedIds(u.results).includes(id),
  }).sort((a, b) => b.firedCount - a.firedCount || nameOf(a).localeCompare(nameOf(b), 'hy') || a.id - b.id);
  const paged = paginate(rows, filters.page);
  return (
    <>
      <PageHeader title="Բարեվարքության հարցաթերթիկներ" subtitle={`Միայն «${lk('c_wfstate', INTEGRITY_STUDY_STATE)}» (wfstateid ${INTEGRITY_STUDY_STATE}) կարգավիճակ ստացածները. ${skipped} հարցաթերթիկ այլ կարգավիճակով ցանկում չի ներառվում։ Կանոնները քաշ չունեն`} />
      <InfoNote>«Ուսումնասիրության ենթակա» կարգավիճակը նախատիպում համարվում է EPD-ի c_wfstate 60՝ «Ուսումնասիրության փուլ» (Integrity պրոցես)։ Պահանջում է ԿԿՀ-ի հաստատում։</InfoNote>
      <UndefinedVarsBanner units={units} getResults={(u) => Object.values(u.results)} />
      <FilterBar filters={filters} setFilters={setFilters} years={[...new Set(units.map((u) => u.year))]} rules={rules} extra={<Stack direction="row" sx={{ flexShrink: 0 }}><ReevaluateButton direction="integrity" keys={rows.map((u) => u.id)} noun="հարցաթերթիկ" onDone={setNotice} /></Stack>} />
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}
      <ChangeNotice />
      <Section>
        <SimpleTable onRowClick={(u) => navigate(`/integrity/${u.id}`)} rows={paged.items} columns={[
          { key: 'n', label: 'Թեկնածու', render: (u) => <><Typography variant="body2" sx={{ fontWeight: 600 }}>{u.profile.firstname} {u.profile.lastname}</Typography><Typography variant="caption" color="text.secondary">ՀԾՀ {u.profile.ssn}</Typography></> },
          { key: 'p', label: 'Տարի', render: (u) => <>{u.integrity.year}</> },
          { key: 't', label: 'Տեսակ', render: (u) => lk('c_integritytype', u.integrity.integritytype) },
          { key: 'dc', label: 'Հայտարարատու', render: (u) => (u.declarations.length ? `Այո (${u.declarations.length})` : 'Ոչ') },
          { key: 'd', label: 'Ներկայացվել է', render: (u) => fmtDate(u.integrity.submissiondate) },
          { key: 'f', label: 'Աշխատած կանոններ', render: (u) => <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>{firedIds(u.results).map((id) => <Chip key={id} size="small" color="error" variant="outlined" label={id} />)}{u.manual.length > 0 && <Chip size="small" color="secondary" variant="outlined" label="ձեռքով" />}</Stack> },
          { key: 'r', label: 'Ռիսկային', render: (u) => <RiskCell risky={u.risky} evaluation={u.evaluation} /> },
          { key: 'c', label: 'Եզրակացություն', render: (u) => <Typography variant="caption">{conclusionLabel(state, 'integrity', u.id)}</Typography> },
        ]} />
        <ListPagination paged={paged} onChange={setPage} />
      </Section>
    </>
  );
}

export function IntegrityDetail({ id }) {
  const { results } = useStore();
  const u = results.integrity.find((x) => String(x.id) === String(id));
  if (!u) return <Typography>Հարցաթերթիկը չի գտնվել</Typography>;
  const L = u.liability || {};
  const yn = (b) => (isYes(b) ? 'Այո' : 'Ոչ');
  return (
    <>
      <PageHeader back={{ to: '/integrity', label: 'Բարեվարքություն' }} title={`${u.profile.firstname} ${u.profile.lastname}`} subtitle={`${u.code} · ${lk('c_integritytype', u.integrity.integritytype)} · ${lk('c_wfstate', u.integrity.wfstateid)} · ${fmtDate(u.integrity.submissiondate)}`} actions={<RiskChip risky={u.risky} />} />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Section title="Ռիսկային նշումներ"><EvaluationNote evaluation={u.evaluation} direction="integrity" keys={[u.id]} /><RuleResults results={u.results} rules={results.rules} /></Section>
          <Section title="Անձ և կապ հայտարարագրերի հետ">
            <KV items={[
              ['ՀԾՀ', `${u.profile.ssn} (կենդանի պրոֆիլ՝ originalprofile. profile-ը կլոնն է, Guide 4.2)`],
              ['Հայտարարագրեր', u.declarations.length ? u.declarations.map((d) => `${d.year} (${d.code})`).join(', ') : 'Թեկնածուն հայտարարատու չէ'],
            ]} />
          </Section>
          <Section title="Աշխատանքային փորձ">
            <SimpleTable dense rows={u.rows('de_integrityworkpositions')} columns={[
              { key: 'institutionname', label: 'Հաստատություն (institutionname)' }, { key: 'position', label: 'Պաշտոն' },
              { key: 's', label: 'Սկիզբ', render: (r) => `${String(r.startmonth).padStart(2, '0')}.${r.startyear}` },
              { key: 'e', label: 'Ավարտ', render: (r) => (r.endyear ? `${String(r.endmonth).padStart(2, '0')}.${r.endyear}` : 'առ այսօր') },
            ]} />
          </Section>
          <Section title="Շահեր">
            <KV items={[['Կապ պաշտոնատար անձանց հետ (haverelationshipwithpositionholders)', yn(u.interests?.haverelationshipwithpositionholders)], ['Կուսակցական անդամակցություն', yn(u.interests?.havepartymembership)]]} />
            <SimpleTable dense rows={u.rows('de_integrityinterestspublicofficerelatives')} columns={[{ key: 'r', label: 'Կապ', render: (r) => lk('c_relationwithnominee', r.relationwithnominee) }, { key: 'relativefullname', label: 'Անուն' }, { key: 'employername', label: 'Գործատու' }, { key: 'position', label: 'Պաշտոն' }, { key: 's', label: 'Սկիզբ', render: (r) => fmtDate(r.startdate) }]} empty="Ազգականներ նշված չեն" />
          </Section>
          <Section title="Պատասխանատվություն">
            <KV items={[
              ['Կարգապահական', yn(L.havedisciplinaryliabilities)], ['Քրեական', yn(L.havecriminalliabilities)], ['Դատվածություն', yn(L.haveconviction)], ['Հանված դատվածություն', yn(L.isconvictionrevoked)],
              ['Քրեական հետապնդման դադարեցում', yn(L.haveunfulfilledterminatedprosecutions)], ['Վարչական', `${yn(L.haveadministrativeliabilities)} (${u.rows('de_integrityliabilityadministrative').length} տող)`], ['Քաղաքացիական գործեր', `${yn(L.havecivilcaseparticipation)} (${u.rows('de_integrityliabilitycivilcaseparticipation').length} տող)`],
            ]} />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Կցված ֆայլերը (օր.՝ prosecutiondecisiondocument) տեքստային որոնման չեն ենթարկվում։</Typography>
          </Section>
          <Section title="Կանխիկ դրամական միջոցներ">
            <SimpleTable dense rows={u.rows('de_integrityfinancialmeanscash')} columns={[
              { key: 'p', label: 'Անձ', render: (r) => `${u.profileName(r.profile)}${r.familymembertype ? ` (${lk('c_familymembertype', r.familymembertype)})` : ''}` },
              { key: 'a', label: 'Գումար', align: 'right', render: (r) => (r.amount_currencyid === 2 ? fmtAmd(r.amount_amount) : `${r.amount_amount} × ${r.amount_ratetodefault} = ${fmtAmd(amd(r, 'amount'))}`) },
              { key: 'status', label: 'Կարգավիճակ (status)', render: (r) => lk('c_integrationstatus', r.status) || '—' },
            ]} />
          </Section>
          <WebSearchSection u={u} />
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <ManualFlagBox direction="integrity" unitId={u.id} refDate={u.integrity.submittedon} />
          <ConclusionBox direction="integrity" unitId={u.id} />
        </Grid>
      </Grid>
    </>
  );
}

/**
 * Համացանցում թեկնածուի մասին նյութեր (INT-07, չափորոշիչ 12). որոնումը կատարվում է միայն մասնագետի պահանջով արտաքին AI
 * ծառայությամբ (Q-35, ա). փոխանցվում են անունը, ազգանունը, հայրանունը, պաշտոնը և աշխատավայրը. արդյունքները պահվում են
 * (ով, երբ, ինչ տվյալներով, COM-16) և ռիսկի վրա չեն ազդում
 */
function WebSearchSection({ u }) {
  const { state, update } = useStore();
  const history = state.webSearches?.[u.id] || [];
  const last = history[history.length - 1];
  const allowed = can(state.roles, 'correct');
  const work = u.rows('de_integrityworkpositions').find((w) => !w.endyear) || u.rows('de_integrityworkpositions')[0];
  const run = () => {
    const at = new Date().toISOString();
    const by = actorName(state);
    const input = { firstName: u.profile.firstname, lastName: u.profile.lastname, patronymic: u.profile.middlename, position: work?.position || u.profile.positionatwork, workplace: work?.institutionname };
    let entry;
    try {
      const r = adapters.aiWebSearch(input, { direction: 'integrity', unit: u.code });
      entry = { at, by, request: r.request, results: r.value };
    } catch (e) {
      entry = { at, by, request: { ai_web_search_request: input }, results: [], error: e.message };
    }
    update((st) => ({ webSearches: { ...(st.webSearches || {}), [u.id]: [...((st.webSearches || {})[u.id] || []), entry] } }));
  };
  return (
    <Section title="Համացանցում գտնված նյութեր" actions={allowed && <Button size="small" variant="outlined" startIcon={<TravelExploreIcon />} onClick={run}>{history.length ? 'Որոնել կրկին' : 'Որոնել համացանցում'}</Button>}>
      <InfoNote>Ռիսկի կանոն չէ (չափորոշիչ 12)։ Որոնումը կատարվում է միայն մասնագետի պահանջով արտաքին AI ծառայությամբ. փոխանցվում են անունը, ազգանունը, հայրանունը, պաշտոնը և աշխատավայրը։ Նախատիպում ծառայությունը mock է, հղումները՝ հորինված։</InfoNote>
      {!last && <Typography color="text.secondary">Որոնում դեռ չի կատարվել։</Typography>}
      {last?.error && <Alert severity="warning" sx={{ mb: 1 }}>{fmtDateTime(last.at)}. {last.error}</Alert>}
      {last && !last.error && (
        <>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>Վերջին որոնում՝ {fmtDateTime(last.at)} · {last.by} · գտնվել է {last.results.length} նյութ</Typography>
          {last.results.length ? (
            <SimpleTable dense rows={last.results.map((r, i) => ({ ...r, id: i }))} columns={[
              { key: 't', label: 'Նյութ', render: (r) => <><Link href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</Link><Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{r.snippet}</Typography></> },
              { key: 's', label: 'Աղբյուր', render: (r) => r.source },
              { key: 'd', label: 'Ամսաթիվ', render: (r) => fmtDate(r.published) },
            ]} />
          ) : <Typography color="text.secondary">Նյութեր չեն գտնվել։</Typography>}
        </>
      )}
      {history.length > 1 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Նախորդ որոնումներ՝ {history.slice(0, -1).map((h) => `${fmtDateTime(h.at)} (${h.by}, ${h.error ? 'ծառայությունն անհասանելի էր' : `${h.results.length} նյութ`})`).join('; ')}
        </Typography>
      )}
    </Section>
  );
}
