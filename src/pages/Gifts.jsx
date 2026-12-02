import { Fragment, useState } from 'react';
import { Alert, Box, Button, Chip, Collapse, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Grid, IconButton, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import { useStore, can } from '../engine/store.js';
import { lk } from '../data/epd/classifiers.js';
import { CURRENCY_CODE } from '../data/epd/exchangeRates.js';
import { PageHeader, Section, RuleResults, RiskChip, SimpleTable, FilterBar, EMPTY_FILTERS, KV, fmtAmd, fmtDate, navigate, InfoNote } from '../components/common.jsx';
import { ConclusionBox, ManualFlagBox, UndefinedVarsBanner, conclusionLabel } from '../components/casework.jsx';
import { applyFilters, firedIds } from './filters.js';

const giverOf = (g) => g.giverlegalentityname || g.givername;

const firedChips = (ids, manual) => (
  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
    {ids.map((id) => <Chip key={id} size="small" color="error" variant="outlined" label={id} />)}
    {manual && <Chip size="small" color="secondary" variant="outlined" label="ձեռքով" />}
  </Stack>
);

/**
 * Նվերների ձևաթղթեր՝ խմբավորված ըստ ստացողի (originalprofile, GIF-01). գլխավոր տողը՝ անձը, բացվող ենթաաղյուսակում՝ նրա
 * ձևաթղթերը և դրանց վրա աշխատած կանոնները։ Զտիչները կիրառվում են ձևաթղթերի վրա, անձը ռիսկային է, եթե ռիսկային է
 * նրա ցուցադրված ձևաթղթերից առնվազն մեկը (GIF-03)
 */
export function GiftsList() {
  const { results, state, reevaluate } = useStore();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [open, setOpen] = useState(() => new Set());
  const [confirmReeval, setConfirmReeval] = useState(false);
  const [notice, setNotice] = useState(null);
  const canReevaluate = can(state.roles, 'correct') || can(state.roles, 'edit_rules');
  const units = results.gifts;
  const rules = results.rules.filter((r) => r.direction === 'gifts');
  const years = [...new Set(units.map((u) => u.year))].sort();
  const gifts = applyFilters(units, filters, {
    text: (u) => `${u.recipient.firstname} ${u.recipient.lastname} ${u.recipient.ssn} ${giverOf(u.gift)} ${u.gift.description} ${u.code}`,
    year: (u) => u.year,
    risky: (u) => u.risky,
    flagged: (u) => u.risky,
    hasRule: (u, id) => firedIds(u.results).includes(id),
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
    return { ...p, gifts: list, fired, riskyCount: list.filter((u) => u.risky).length, stale: list.some((u) => u.stale), total: list.reduce((t, u) => t + (u.gift.amount_amd || 0), 0) };
  }).sort((a, b) => b.riskyCount - a.riskyCount || b.fired.length - a.fired.length || nameOf(a).localeCompare(nameOf(b), 'hy'));
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOpen = people.length > 0 && people.every((p) => open.has(p.id));
  const personCount = new Set(units.map((u) => u.gift.originalprofile)).size;
  const riskyPersons = new Set(units.filter((u) => u.risky).map((u) => u.gift.originalprofile)).size;
  const cols = 6;
  const arrow = (isOpen) => (isOpen ? <KeyboardArrowDownIcon fontSize="small" /> : <KeyboardArrowRightIcon fontSize="small" />);
  return (
    <>
      <PageHeader title="Նվերների ձևաթղթեր" subtitle={`Յուրաքանչյուր նվեր՝ առանձին ձևաթուղթ. ձևաթղթերը խմբավորված են ըստ ստացողի (GIF-01)։ Ձևաթուղթը ռիսկային է, եթե աշխատել է առնվազն մեկ կանոն, անձը՝ եթե ռիսկային է նրա ձևաթղթերից առնվազն մեկը (GIF-03)։ Ռիսկային անձինք՝ ${riskyPersons} / ${personCount}, ձևաթղթեր՝ ${units.filter((u) => u.risky).length} / ${units.length}`} />
      <UndefinedVarsBanner units={units} getResults={(u) => Object.values(u.results)} />
      <FilterBar filters={filters} setFilters={setFilters} years={years} rules={rules} extra={canReevaluate && (
        <Stack direction="row" spacing={1} sx={{ ml: { md: 'auto !important' }, flexShrink: 0 }}>
          <Button startIcon={<RefreshIcon />} variant="outlined" disabled={!gifts.length} onClick={() => setConfirmReeval(true)}>Վերագնահատում</Button>
        </Stack>
      )} />
      {notice && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}
      {gifts.some((u) => u.stale) && (
        <InfoNote severity="warning">
          {gifts.filter((u) => u.stale).length} ձևաթղթի պահված արդյունքը տարբերվում է ընթացիկ գնահատումից (կանոնները, փոփոխականները կամ արտաքին տվյալները փոխվել են գնահատումից հետո)։ Արդյունքը թարմացնելու համար սեղմեք «Վերագնահատում»։
        </InfoNote>
      )}
      <Section>
        <Box sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <IconButton size="small" aria-label={allOpen ? 'Փակել բոլորը' : 'Բացել բոլորը'} title={allOpen ? 'Փակել բոլորը' : 'Բացել բոլորը'} onClick={() => setOpen(allOpen ? new Set() : new Set(people.map((p) => p.id)))}>
                    {arrow(allOpen)}
                  </IconButton>
                </TableCell>
                <TableCell>Ստացող</TableCell>
                <TableCell align="right">Ընդհանուր արժեք</TableCell>
                <TableCell>Տարիներ</TableCell>
                <TableCell>Ռիսկ</TableCell>
                <TableCell align="right">Ռիսկային ձևաթղթեր</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {people.length === 0 && <TableRow><TableCell colSpan={cols}><Typography color="text.secondary">Տվյալներ չկան</Typography></TableCell></TableRow>}
              {people.map((p) => {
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
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{lk('c_positiontype', p.positiontype)}</Typography>
                        {p.stale && <Chip size="small" color="warning" variant="outlined" label="պահանջվում է վերագնահատում" sx={{ mt: 0.5 }} />}
                      </TableCell>
                      <TableCell align="right">{fmtAmd(p.total)}</TableCell>
                      <TableCell>{yrs.join(', ')}</TableCell>
                      <TableCell><RiskChip risky={p.riskyCount > 0} /></TableCell>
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
                                  <TableCell>Ռիսկ</TableCell>
                                  <TableCell>Եզրակացություն</TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {p.gifts.map((u) => (
                                  <TableRow key={u.id} hover onClick={() => navigate(`/gifts/${u.id}`)} sx={{ cursor: 'pointer' }}>
                                    <TableCell>
                                      <Typography variant="body2" color="text.secondary">{u.code}</Typography>
                                      {u.stale && <Chip size="small" color="warning" variant="outlined" label="պահանջվում է վերագնահատում" sx={{ mt: 0.5 }} />}
                                    </TableCell>
                                    <TableCell>
                                      <Typography variant="body2">{u.gift.description}</Typography>
                                      <Typography variant="caption" color="text.secondary">{lk('c_giftsubclassification', u.gift.giftsubclassification) || lk('c_giftclassification', u.gift.classification)}</Typography>
                                    </TableCell>
                                    <TableCell>{giverOf(u.gift)}</TableCell>
                                    <TableCell align="right">{fmtAmd(u.gift.amount_amd)}</TableCell>
                                    <TableCell>{fmtDate(u.gift.receiptdate)}</TableCell>
                                    <TableCell>{firedChips(firedIds(u.results), u.manual.length > 0)}</TableCell>
                                    <TableCell><RiskChip risky={u.risky} /></TableCell>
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
      </Section>
      <Dialog open={confirmReeval} onClose={() => setConfirmReeval(false)}>
        <DialogTitle>Վերագնահատում</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Աղյուսակում (ֆիլտրերով)՝ {gifts.length} ձևաթուղթ{gifts.some((u) => u.stale) ? `, որից ${gifts.filter((u) => u.stale).length}-ի արդյունքը կփոխվի` : ''}։ Կկիրառվեն ընթացիկ կանոնները, փոփոխականները և արտաքին տվյալները, պահված արդյունքները կփոխարինվեն։
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmReeval(false)}>Չեղարկել</Button>
          <Button variant="contained" onClick={() => {
            const changed = gifts.filter((u) => u.stale).length;
            reevaluate(gifts.map((u) => u.id), 'gifts');
            setConfirmReeval(false);
            setNotice(`Վերագնահատվել է ${gifts.length} ձևաթուղթ${changed ? `. արդյունքը փոխվել է ${changed}-ի համար` : '. արդյունքները չեն փոխվել'}։`);
          }}>Վերագնահատել</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

/** Ձևաթղթի պահված գնահատման ամսաթիվը և վերագնահատումը (NFR-10) */
function GiftEvaluationNote({ u }) {
  const { state, reevaluate } = useStore();
  const allowed = can(state.roles, 'correct') || can(state.roles, 'edit_rules');
  if (!u.evaluation) return null;
  const when = `Գնահատվել է ${new Date(u.evaluation.at).toLocaleString('hy-AM')}${u.evaluation.by ? ` · ${u.evaluation.by}` : ''}`;
  return u.stale
    ? <Alert severity="warning" sx={{ mb: 2 }} action={allowed && <Button color="inherit" size="small" startIcon={<RefreshIcon />} onClick={() => reevaluate([u.id], 'gifts')}>Վերագնահատել</Button>}>{when}։ Պահված արդյունքը տարբերվում է ընթացիկ գնահատումից (կանոնները, փոփոխականները կամ արտաքին տվյալները փոխվել են)։</Alert>
    : <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>{when}</Typography>;
}

export function GiftDetail({ id }) {
  const { results } = useStore();
  const u = results.gifts.find((x) => String(x.id) === String(id));
  if (!u) return <Typography>Ձևաթուղթը չի գտնվել</Typography>;
  const g = u.gift;
  const ev = u.evaluation;
  const sources = u.evaluationSources;
  const sameRecipient = results.gifts.filter((x) => x.gift.originalprofile === g.originalprofile).sort((a, b) => a.gift.receiptdate.localeCompare(b.gift.receiptdate));
  return (
    <>
      <PageHeader back={{ to: '/gifts', label: 'Նվերների ձևաթղթեր' }} title={`${g.description}`} subtitle={`${u.code} · ${u.recipient.firstname} ${u.recipient.lastname} · ${fmtDate(g.receiptdate)}`} actions={<RiskChip risky={u.risky} />} />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Section title="Ռիսկային նշումներ (GIF-02)"><GiftEvaluationNote u={u} /><RuleResults results={u.results} rules={results.rules} /></Section>
          <Section title="Ձևաթղթի տվյալներ">
            <KV items={[
              ['Ստացող (originalprofile)', `${u.recipient.firstname} ${u.recipient.lastname} (ՀԾՀ ${u.recipient.ssn}), ${g.positionatwork}, ${lk('c_institution', g.institution)}`],
              ['Պաշտոնի տեսակ (profile.positiontype)', lk('c_positiontype', u.positiontype)],
              ['Նվիրատու', `${giverOf(g)} (${lk('c_persontype', g.givertype)})${g.giverposition ? `, ${g.giverposition}` : ''}${g.giverworkplace ? `, ${g.giverworkplace}` : ''}`],
              ['Գործունեության ոլորտ', g.giverlegalentityactivityfield || '—'],
              ['Դասակարգում', lk('c_giftclassification', g.classification)],
              ['Ենթադասակարգում / տեսակ', `${lk('c_giftsubclassification', g.giftsubclassification) || '—'} / ${lk('c_gifttype', g.type)}`],
              ['Արժեք', g.amount_currencyid === 2 ? fmtAmd(g.amount_amd) : `${g.amount_amount.toLocaleString('hy-AM')} ${CURRENCY_CODE[g.amount_currencyid]} × ${g.amount_ratetodefault} = ${fmtAmd(g.amount_amd)}`],
              ['Ստացման հանգամանք', g.receiptcircumstance],
              ['Կարգավիճակ', `${lk('c_wfstate', g.wfstateid)}${g.publishgift === 1 ? ' (հրապարակվում է)' : ''}`],
            ]} />
          </Section>
          <Section title="EPD-ում AI-ով գնահատված արժեք (GIF-04)">
            <InfoNote>«Արտաքին արժեքի համեմատում» կանոնը (GIF-R5) նվերի արժեքը համեմատում է այս գնահատականի նվազագույն և առավելագույն արժեքների հետ։ Եթե գնահատական չկա, կանոնը չի աշխատում։</InfoNote>
            {ev ? (ev.unabletodeterminevalue ? <Typography>AI գործիքը չի կարողացել որոշել արժեքը (unabletodeterminevalue)։</Typography> : (
              <KV items={[
                ['Ճանաչված առարկա', ev.identifieditem], ['Գնահատված արժեք (estimatedvalue_amd)', fmtAmd(ev.estimatedvalue_amd)], ['Նվազագույն / առավելագույն', `${fmtAmd(ev.estimatedvaluemin_amd)} / ${fmtAmd(ev.estimatedvaluemax_amd)}`],
                ['Վստահության մակարդակ', lk('c_aiconfidencelevel', ev.estimationconfidence)],
                ['Աղբյուրներ', sources.map((x) => `${x.sourcetype}${x.isofficial ? ' (պաշտոնական)' : ''}՝ ${fmtAmd(x.priceinamd)}`).join('; ') || '—'],
              ]} />
            )) : <Typography color="text.secondary">EPD-ում այս նվերի AI գնահատական չկա։</Typography>}
          </Section>
          <Section title={`Ստացողի բոլոր նվերները (${sameRecipient.length})`}>
            <SimpleTable dense onRowClick={(x) => navigate(`/gifts/${x.id}`)} rows={sameRecipient} columns={[
              { key: 'dt', label: 'Ամսաթիվ', render: (x) => fmtDate(x.gift.receiptdate) },
              { key: 'd', label: 'Նվեր', render: (x) => x.gift.description },
              { key: 'a', label: 'Արժեք', align: 'right', render: (x) => fmtAmd(x.gift.amount_amd) },
              { key: 'f', label: 'Կանոններ', render: (x) => firedIds(x.results).join(', ') || '—' },
            ]} />
          </Section>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <ManualFlagBox direction="gifts" unitId={u.id} refDate={g.receiptdate} />
          <ConclusionBox direction="gifts" unitId={u.id} />
        </Grid>
      </Grid>
    </>
  );
}
