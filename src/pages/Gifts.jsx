import { Fragment, useState } from 'react';
import { Alert, Box, Collapse, Grid, IconButton, Link, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import { useStore } from '../engine/store.js';
import { lk } from '../data/epd/classifiers.js';
import { CURRENCY_CODE } from '../data/epd/exchangeRates.js';
import { PageHeader, Section, RuleResults, RiskChip, RiskCell, ListFooter, FiredChips, SimpleTable, FilterBar, EMPTY_FILTERS, KV, fmtAmd, fmtDate, navigate, InfoNote, ManualNotes } from '../components/common.jsx';
import { ConclusionBox, ManualFlagBox } from '../components/casework.jsx';
import ListWarnings from '../components/ListWarnings.jsx';
import { conclusionFilters, conclusionLabel } from '../engine/conclusions.js';
import { ChangeNotice, EvaluationNote, ReevaluateButton } from '../components/Reevaluation.jsx';
import { applyFilters, firedIds } from './filters.js';
import { useListFilters, latestYear, paginate } from './listFilters.js';
import { fmtNumber } from '../format.js';

/** Լրացված մասերը մեկ տողով */
const join = (separator, ...parts) => parts.filter(Boolean).join(separator);
const giverOf = (g) => g.giverlegalentityname || g.givername;

/**
 * Նվերների ձևաթղթեր՝ խմբավորված ըստ ստացողի (originalprofile, GIF-01). գլխավոր տողը՝ անձը, բացվող ենթաաղյուսակում՝ նրա
 * ձևաթղթերը և դրանց վրա աշխատած կանոնները։ Զտիչները կիրառվում են ձևաթղթերի վրա, անձը ռիսկային է, եթե ռիսկային է
 * նրա ցուցադրված ձևաթղթերից առնվազն մեկը (GIF-03)
 */
export function GiftsList() {
  const { results, state } = useStore();
  const [filters, setFilters, setPage] = useListFilters('/gifts', () => ({ ...EMPTY_FILTERS, year: latestYear(results.gifts) }));
  const [open, setOpen] = useState(() => new Set());
  const [notice, setNotice] = useState(null);
  const units = results.gifts;
  const rules = results.rules.filter((r) => r.direction === 'gifts');
  const years = [...new Set(units.map((u) => u.year))].sort((a, b) => b - a);
  const gifts = applyFilters(units, filters, {
    text: (u) => `${u.recipient.firstname} ${u.recipient.lastname} ${u.recipient.ssn} ${giverOf(u.gift)} ${u.gift.description} ${u.code}`,
    year: (u) => u.year,
    risky: (u) => u.risky,
    flagged: (u) => u.risky,
    hasRule: (u, id) => firedIds(u.results).includes(id),
    ...conclusionFilters(state, 'gifts'),
  });
  const byPerson = new Map();
  for (const u of gifts) {
    const k = u.gift.originalprofile;
    if (!byPerson.has(k)) byPerson.set(k, { id: k, recipient: u.recipient, positiontype: u.positiontype, gifts: [] });
    byPerson.get(k).gifts.push(u);
  }
  const nameOf = (p) => `${p.recipient.lastname} ${p.recipient.firstname}`;
  const people = [...byPerson.values()].map((p) => {
    const list = [...p.gifts].sort((a, b) => b.gift.receiptdate.localeCompare(a.gift.receiptdate));
    const fired = [...new Set(list.flatMap((u) => firedIds(u.results)))].sort();
    return { ...p, gifts: list, fired, riskyCount: list.filter((u) => u.risky).length, total: list.reduce((t, u) => t + (u.gift.amount_amd || 0), 0) };
  }).sort((a, b) => b.riskyCount - a.riskyCount || b.fired.length - a.fired.length || nameOf(a).localeCompare(nameOf(b), 'hy'));
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const paged = paginate(people, filters.page);
  const allOpen = people.length > 0 && paged.items.every((p) => open.has(p.id));
  // վերնագրի քանակները՝ ցուցադրված տարվա համար
  const ofYear = units.filter((u) => !filters.year || String(u.year) === String(filters.year));
  const personCount = new Set(ofYear.map((u) => u.gift.originalprofile)).size;
  const riskyPersons = new Set(ofYear.filter((u) => u.risky).map((u) => u.gift.originalprofile)).size;
  const cols = 6;
  const arrow = (isOpen) => (isOpen ? <KeyboardArrowDownIcon fontSize="small" /> : <KeyboardArrowRightIcon fontSize="small" />);
  return (
    <>
      <PageHeader title="Նվերների ձևաթղթեր" subtitle={`Յուրաքանչյուր նվեր՝ առանձին ձևաթուղթ. ձևաթղթերը խմբավորված են ըստ ստացողի։ Ձևաթուղթը ռիսկային է, եթե աշխատել է առնվազն մեկ կանոն կամ կա ձեռքով նշում, անձը՝ եթե ռիսկային է նրա ձևաթղթերից առնվազն մեկը։ Ռիսկային անձինք՝ ${fmtNumber(riskyPersons)} / ${fmtNumber(personCount)}, ձևաթղթեր՝ ${fmtNumber(ofYear.filter((u) => u.risky).length)} / ${fmtNumber(ofYear.length)}։`} />
      <ChangeNotice direction="gifts" />
      <ListWarnings direction="gifts" />
      <FilterBar filters={filters} setFilters={setFilters} years={years} rules={rules} searchLabel="Որոնում (ստացող, ՀԾՀ, նվիրատու, նվեր, ID)" extra={<ReevaluateButton kind="gifts" keys={gifts.map((u) => u.id)} onDone={setNotice} />} />
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}
      <Section>
        <Box sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <IconButton size="small" aria-label={allOpen ? 'Փակել բոլորը' : 'Բացել բոլորը'} title={allOpen ? 'Փակել բոլորը' : 'Բացել բոլորը'} onClick={() => setOpen(allOpen ? new Set() : new Set(paged.items.map((p) => p.id)))}>
                    {arrow(allOpen)}
                  </IconButton>
                </TableCell>
                <TableCell>Ստացող</TableCell>
                <TableCell align="right">Ընդհանուր արժեք</TableCell>
                <TableCell>Տարիներ</TableCell>
                <TableCell>Ռիսկային</TableCell>
                <TableCell align="right">Ռիսկային ձևաթղթեր</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {people.length === 0 && <TableRow><TableCell colSpan={cols}><Typography color="text.secondary">Տվյալներ չկան</Typography></TableCell></TableRow>}
              {paged.items.map((p) => {
                const isOpen = open.has(p.id);
                const yrs = [...new Set(p.gifts.map((u) => u.year))].sort();
                return (
                  <Fragment key={p.id}>
                    <TableRow hover onClick={() => toggle(p.id)} sx={{ cursor: 'pointer', '& > td': isOpen ? { borderBottom: 'none' } : {} }}>
                      <TableCell padding="checkbox">
                        <IconButton size="small" aria-label={isOpen ? 'Փակել' : 'Բացել'} aria-expanded={isOpen} onClick={(e) => { e.stopPropagation(); toggle(p.id); }}>
                          {arrow(isOpen)}
                        </IconButton>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{p.recipient.firstname} {p.recipient.lastname}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{[p.recipient.ssn && `ՀԾՀ ${p.recipient.ssn}`, lk('c_positiontype', p.positiontype)].filter(Boolean).join(' · ')}</Typography>
                      </TableCell>
                      <TableCell align="right">{fmtAmd(p.total)}</TableCell>
                      <TableCell>{yrs.join(', ')}</TableCell>
                      <TableCell><RiskChip risky={p.riskyCount > 0} label={p.riskyCount > 0 ? 'Այո' : 'Ոչ'} /></TableCell>
                      <TableCell align="right">{p.riskyCount} / {p.gifts.length}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell colSpan={cols} sx={{ py: 0, ...(isOpen ? {} : { borderBottom: 'none' }) }}>
                        <Collapse in={isOpen} timeout="auto" unmountOnExit>
                          <Box sx={{ pl: { md: 6 }, pb: 2 }}>
                            <Table size="small">
                              <TableHead>
                                <TableRow>
                                  <TableCell>Ձևաթուղթ</TableCell>
                                  <TableCell>Նվեր</TableCell>
                                  <TableCell>Նվիրատու</TableCell>
                                  <TableCell align="right">Արժեք</TableCell>
                                  <TableCell>Ստացման օր</TableCell>
                                  <TableCell>Աշխատած կանոններ</TableCell>
                                  <TableCell>Ռիսկային</TableCell>
                                  <TableCell>Եզրակացություն</TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {p.gifts.map((u) => (
                                  <TableRow key={u.id} hover onClick={() => navigate(`/gifts/${u.id}`)} sx={{ cursor: 'pointer' }}>
                                    <TableCell>
                                      <Typography variant="body2" color="text.secondary">{u.code}</Typography>
                                    </TableCell>
                                    <TableCell>
                                      <Typography variant="body2">{u.gift.description}</Typography>
                                      <Typography variant="caption" color="text.secondary">{lk('c_giftsubclassification', u.gift.giftsubclassification) || lk('c_giftclassification', u.gift.classification)}</Typography>
                                    </TableCell>
                                    <TableCell>{giverOf(u.gift)}</TableCell>
                                    <TableCell align="right">{fmtAmd(u.gift.amount_amd)}</TableCell>
                                    <TableCell>{fmtDate(u.gift.receiptdate)}</TableCell>
                                    <TableCell><FiredChips rules={firedIds(u.results)} manual={u.manual.length > 0} /></TableCell>
                                    <TableCell><RiskCell risky={u.risky} evaluation={u.evaluation} /></TableCell>
                                    <TableCell><Typography variant="caption">{conclusionLabel(state, 'gifts', u.id)}</Typography></TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </Box>
                        </Collapse>
                      </TableCell>
                    </TableRow>
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        </Box>
        <ListFooter total={paged.total} page={paged.page} onPage={setPage} />
      </Section>
    </>
  );
}

export function GiftDetail({ id }) {
  const { results } = useStore();
  const u = results.gifts.find((x) => String(x.id) === String(id));
  if (!u) return <Typography>Ձևաթուղթը չի գտնվել</Typography>;
  const g = u.gift;
  const ev = u.priceEvaluation;
  const sources = u.evaluationSources;
  const sameRecipient = results.gifts.filter((x) => x.gift.originalprofile === g.originalprofile).sort((a, b) => a.gift.receiptdate.localeCompare(b.gift.receiptdate));
  return (
    <>
      <PageHeader back={{ to: '/gifts', label: 'Նվերների ձևաթղթեր' }} title={`${g.description}`} subtitle={join(' · ', u.code, `${u.recipient.firstname} ${u.recipient.lastname}`, fmtDate(g.receiptdate), lk('c_wfstate', g.wfstateid))} actions={<RiskChip risky={u.risky} />} />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Section title="Ռիսկային նշումներ"><EvaluationNote evaluation={u.evaluation} direction="gifts" keys={[u.id]} /><ManualNotes manual={u.manual} /><RuleResults results={u.results} rules={results.rules} /></Section>
          <Section title="Ձևաթղթի տվյալներ">
            <KV items={[
              ['Ստացող', join(', ', `${u.recipient.firstname} ${u.recipient.lastname}`, u.recipient.ssn && `ՀԾՀ ${u.recipient.ssn}`, g.positionatwork, lk('c_institution', g.institution))],
              ['Պաշտոնի տեսակ', lk('c_positiontype', u.positiontype)],
              ['Նվիրատու', join(', ', join(' ', giverOf(g), lk('c_persontype', g.givertype) && `(${lk('c_persontype', g.givertype)})`), g.giverposition, g.giverworkplace)],
              ['Գործունեության ոլորտ', g.giverlegalentityactivityfield],
              ['Դասակարգում', lk('c_giftclassification', g.classification)],
              ['Ենթադասակարգում', lk('c_giftsubclassification', g.giftsubclassification)],
              ['Տեսակ', lk('c_gifttype', g.type)],
              ['Արժեք', g.amount_currencyid === 2 ? fmtAmd(g.amount_amd) : `${fmtNumber(g.amount_amount)} ${CURRENCY_CODE[g.amount_currencyid]} × ${fmtNumber(g.amount_ratetodefault)} = ${fmtAmd(g.amount_amd)}`],
              ['Ստացման օր', fmtDate(g.receiptdate)],
              ['Ստացման հանգամանք', g.receiptcircumstance],
              ['Կարգավիճակ', `${lk('c_wfstate', g.wfstateid)}${g.publishgift === 1 ? ' (հրապարակվում է)' : ''}`],
            ].map(([label, value]) => [label, value || '—'])} />
          </Section>
          <Section title="EPD-ում AI-ով գնահատված արժեք">
            <InfoNote>Կանոնները կարող են նվերի արժեքը համեմատել այս գնահատականի նվազագույն և առավելագույն արժեքների հետ։ Եթե գնահատական չկա, համեմատության պայմանը չի աշխատում։</InfoNote>
            {!ev && <Typography color="text.secondary">EPD-ում այս նվերի AI գնահատական չկա։</Typography>}
            {ev?.unabletodeterminevalue && <Typography>AI գործիքը չի կարողացել որոշել արժեքը։</Typography>}
            {ev && !ev.unabletodeterminevalue && (
              <>
                <KV items={[
                  ['Ճանաչված առարկա', ev.identifieditem || '—'],
                  ['Գնահատված արժեք', fmtAmd(ev.estimatedvalue_amd)],
                  ['Նվազագույն / առավելագույն', `${fmtAmd(ev.estimatedvaluemin_amd)} / ${fmtAmd(ev.estimatedvaluemax_amd)}`],
                  ['Վստահության մակարդակ', lk('c_aiconfidencelevel', ev.estimationconfidence) || '—'],
                  ['Գնահատման օր', fmtDate(ev.requestedon?.slice(0, 10))],
                  ['Հիմնավորում', ev.reasoning_arm || '—'],
                ]} />
                {sources.length > 0 && (
                  <>
                    <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>Գնի աղբյուրներ</Typography>
                    <SimpleTable dense rows={sources.map((s) => ({ ...s, id: s.entityid }))} columns={[
                      { key: 'n', label: 'Աղբյուր', render: (s) => (s.url ? <Link href={s.url} target="_blank" rel="noopener noreferrer">{s.name ?? s.sourcetype ?? s.url}</Link> : s.name ?? s.sourcetype ?? '—') },
                      { key: 't', label: 'Տեսակ', render: (s) => `${s.sourcetype ?? '—'}${s.isofficial ? ' (պաշտոնական)' : ''}` },
                      { key: 'p', label: 'Գին', align: 'right', render: (s) => (s.currency && s.currency !== 'AMD' && s.price != null ? `${fmtNumber(s.price)} ${s.currency}` : '') },
                      { key: 'a', label: 'ՀՀ դրամով', align: 'right', render: (s) => fmtAmd(s.priceinamd) },
                    ]} />
                  </>
                )}
              </>
            )}
          </Section>
          <Section title={`Ստացողի բոլոր նվերները (${sameRecipient.length})`}>
            <SimpleTable dense onRowClick={(x) => navigate(`/gifts/${x.id}`)} rows={sameRecipient} columns={[
              { key: 'dt', label: 'Ամսաթիվ', render: (x) => fmtDate(x.gift.receiptdate) },
              { key: 'd', label: 'Նվեր', render: (x) => <Typography variant="body2" sx={{ fontWeight: x.id === u.id ? 600 : undefined }}>{x.gift.description}</Typography> },
              { key: 'a', label: 'Արժեք', align: 'right', render: (x) => fmtAmd(x.gift.amount_amd) },
              { key: 'f', label: 'Կանոններ', render: (x) => <FiredChips rules={firedIds(x.results)} manual={x.manual.length > 0} /> },
            ]} />
          </Section>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <ManualFlagBox direction="gifts" unitId={u.id} subject="ձևաթուղթը" />
          <ConclusionBox direction="gifts" unitId={u.id} unit={u} />
        </Grid>
      </Grid>
    </>
  );
}
