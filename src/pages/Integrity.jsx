import { useState } from 'react';
import { Alert, Box, Button, Chip, Grid, Link, Stack, Typography } from '@mui/material';
import TravelExploreIcon from '@mui/icons-material/TravelExplore';
import { useStore, can, actorName } from '../engine/store.js';
import { adapters } from '../adapters/index.js';
import { ReevaluateButton, ChangeNotice, EvaluationNote } from '../components/Reevaluation.jsx';
import { searchQueries, searchMaterials, personMentions } from '../engine/candidateSearch.js';
import { ServiceUnavailableError } from '../adapters/transport.js';
import { current, isYes, amd, detailRows } from '../data/epd/repository.js';
import { lk, INTEGRATION_STATUS, INTEGRITY_STUDY_STATE } from '../data/epd/classifiers.js';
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
            {u.rows('de_integrityinterestspartymembership').length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>Կուսակցական անդամակցություն</Typography>
                <SimpleTable dense rows={u.rows('de_integrityinterestspartymembership')} columns={[
                  { key: 'partyname', label: 'Կուսակցություն', render: (r) => r.partyname || '—' }, { key: 'memberfullname', label: 'Անդամ', render: (r) => r.memberfullname || '—' },
                  { key: 'statusinparty', label: 'Կարգավիճակ կուսակցությունում', render: (r) => r.statusinparty || '—' },
                  { key: 's', label: 'Սկիզբ', render: (r) => fmtDate(r.startdate) }, { key: 'e', label: 'Ավարտ', render: (r) => fmtDate(r.enddate) },
                ]} />
              </Box>
            )}
          </Section>
          <Section title="Պատասխանատվություն">
            <KV items={[
              ['Կարգապահական', yn(L.havedisciplinaryliabilities)], ['Քրեական', yn(L.havecriminalliabilities)], ['Դատվածություն', yn(L.haveconviction)], ['Հանված դատվածություն', yn(L.isconvictionrevoked)],
              ['Քրեական հետապնդման դադարեցում', yn(L.haveunfulfilledterminatedprosecutions)], ['Վարչական', `${yn(L.haveadministrativeliabilities)} (${u.rows('de_integrityliabilityadministrative').length} տող)`], ['Քաղաքացիական գործեր', `${yn(L.havecivilcaseparticipation)} (${u.rows('de_integrityliabilitycivilcaseparticipation').length} տող)`],
            ]} />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Կցված ֆայլերը տեքստային որոնման չեն ենթարկվում։</Typography>
          </Section>
          <Section title="Կանխիկ դրամական միջոցներ">
            <SimpleTable dense rows={detailRows(u.integrity, 'de_integrityfinancialmeanscash', { includeRejected: true })} columns={[
              { key: 'p', label: 'Անձ', render: (r) => `${u.profileName(r.profile)}${r.familymembertype ? ` (${lk('c_familymembertype', r.familymembertype)})` : ''}` },
              { key: 'a', label: 'Գումար', align: 'right', render: (r) => (r.amount_currencyid === 2 ? fmtAmd(r.amount_amount) : `${r.amount_amount} × ${r.amount_ratetodefault} = ${fmtAmd(amd(r, 'amount'))}`) },
              { key: 'status', label: 'Կարգավիճակ', render: (r) => (r.status === INTEGRATION_STATUS.rejected ? <Chip size="small" color="error" label={lk('c_integrationstatus', r.status)} /> : lk('c_integrationstatus', r.status) || '—') },
            ]} />
          </Section>
          <WebSearchSection u={u} />
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <ManualFlagBox direction="integrity" unitId={u.id} subject="հարցաթերթիկը" />
          <ConclusionBox direction="integrity" unitId={u.id} unit={u} />
        </Grid>
      </Grid>
    </>
  );
}

/**
 * Համացանցում թեկնածուի մասին նյութեր (INT-07, չափորոշիչ 12). որոնումը կատարվում է միայն մասնագետի պահանջով արտաքին
 * ծառայությամբ. փոխանցվում են անունը, ազգանունը, պաշտոնը և աշխատավայրը, պահվում են միայն թեկնածուին նշող նյութերը (ով, երբ,
 * ինչ հարցումներով, COM-16). ռիսկի վրա չեն ազդում
 */
function WebSearchSection({ u }) {
  const { state, update } = useStore();
  const [failure, setFailure] = useState(null);
  const history = state.webSearches?.[u.id] || [];
  const last = history[history.length - 1];
  const earlier = history.slice(0, -1).reverse();
  const allowed = can(state.roles, 'correct');
  const run = () => {
    const queries = searchQueries({ profile: u.profile, positions: u.rows('de_integrityworkpositions') }, history.some((h) => !h.error));
    setFailure(queries ? null : 'Թեկնածուի անունը կամ ազգանունը նշված չէ');
    if (!queries) return;
    const entry = { at: new Date().toISOString(), by: actorName(state), queries: queries.map((q) => q.text), results: [] };
    try {
      const pages = queries.flatMap((q) => adapters.aiWebSearch(q, { direction: 'integrity', unit: u.code }).value);
      entry.results = searchMaterials(pages, personMentions(u.profile.firstname, u.profile.lastname));
    } catch (e) {
      entry.error = e instanceof ServiceUnavailableError ? 'Որոնման ծառայությունն անհասանելի է. փորձեք ավելի ուշ' : e.message;
    }
    update((st) => ({ webSearches: { ...(st.webSearches || {}), [u.id]: [...((st.webSearches || {})[u.id] || []), entry] } }));
  };
  return (
    <Section
      title={<Stack direction="row" spacing={1} component="span" sx={{ alignItems: 'center' }}><span>Համացանցում գտնված նյութեր</span><Chip component="span" size="small" variant="outlined" label="Միայն տեղեկատվական" /></Stack>}
      actions={allowed && <Button size="small" variant="outlined" startIcon={<TravelExploreIcon />} onClick={run}>{last ? 'Որոնել կրկին' : 'Որոնել համացանցում'}</Button>}
    >
      <InfoNote>
        Ռիսկի կանոն չէ։ Որոնումը կատարվում է միայն մասնագետի պահանջով՝ արտաքին ծառայությամբ, որին փոխանցվում են թեկնածուի անունը, ազգանունը, պաշտոնը և աշխատավայրը։ Նյութերը կարող են վերաբերել համանուն անձի։ Նախատիպում ծառայությունը մոդելավորված է, հղումները՝ հորինված։
      </InfoNote>
      {failure && <Alert severity="error" sx={{ mb: 1 }}>{failure}</Alert>}
      {!last && <Typography color="text.secondary">Որոնում դեռ չի կատարվել։</Typography>}
      {last?.error && <Alert severity="warning" sx={{ mb: 1 }}>{fmtDateTime(last.at)}. {last.error}</Alert>}
      {last && !last.error && (
        <>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>Վերջին որոնում՝ {fmtDateTime(last.at)} · {last.by} · գտնվել է {last.results.length} նյութ</Typography>
          {last.results.length ? (
            <SimpleTable dense rows={last.results.map((r, i) => ({ ...r, id: i }))} columns={[
              { key: 't', label: 'Նյութ', render: (r) => <><Link href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</Link><Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>{r.snippet}</Typography></> },
              { key: 's', label: 'Աղբյուր', render: (r) => r.source },
              { key: 'd', label: 'Ամսաթիվ', render: (r) => fmtDate(r.published) },
            ]} />
          ) : <Typography color="text.secondary">Նյութեր չեն գտնվել։</Typography>}
        </>
      )}
      {earlier.length > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          {`Նախորդ որոնումներ՝ ${earlier.map((h) => `${fmtDateTime(h.at)} (${h.by}, ${h.error ? 'չի հաջողվել' : `${h.results.length} նյութ`})`).join('; ')}`}
        </Typography>
      )}
    </Section>
  );
}
