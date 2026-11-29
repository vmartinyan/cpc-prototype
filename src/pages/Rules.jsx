import { useMemo, useRef, useState } from 'react';
import {
  Box, Button, Chip, Stack, Switch, Tab, Tabs, TextField, MenuItem, Typography, Alert, IconButton, Tooltip, Dialog, DialogTitle, DialogContent, Paper, FormControlLabel, ToggleButton, ToggleButtonGroup,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useStore, can } from '../engine/store.js';
import { DIRECTIONS } from '../rules/common.js';
import { MANUAL_RULES, notImplementedRules } from '../rules/catalog.js';
import { METRICS } from '../engine/metrics.js';
import { parse, dependencies } from '../engine/expression.js';
import { declarationWeightTotal, manualMaxWeight, WEIGHT_TOTAL } from '../engine/evaluator.js';
import WeightsDialog, { weightRows, applyWeights } from '../components/WeightsDialog.jsx';
import { SERVICES } from '../adapters/transport.js';
import { PageHeader, Section, SimpleTable, InfoNote, navigate } from '../components/common.jsx';
import ExpressionEditor from '../components/ExpressionEditor.jsx';
import { builderGroups, unknownRefs, VariablePicker, OperatorBar, ConditionBuilder, DerivedVarDialog, derivedUsage } from '../components/BuilderParts.jsx';
import { treeFromExpression, treeToExpression, emptyTree } from '../engine/conditionTree.js';

/**
 * «Կանոններ» էջ. ներդիրներ՝ ըստ ուղղությունների (COM-02)։ Կանոնի խմբագրման միասնական էջը (կառուցիչով, COM-01) բացվում է «Նոր կանոն» կամ «Խմբագրել»
 * գործողություններով (#/rules/new/<ուղղություն>, #/rules/edit/<ID>), չիրականացված կանոնները՝ պատուհանով։
 * Պատրաստի կանոնների կրկնօրինակումը (COM-06)՝ ցանկում
 */
const DIRS = Object.keys(DIRECTIONS);

/** Կանոնի կիրառման վիճակագրություն բոլոր փաստաթղթերի վրա */
export function ruleStats(results) {
  const stats = {};
  const add = (res) => { for (const r of Object.values(res || {})) { const s = (stats[r.ruleId] ||= { fired: 0, not_fired: 0, not_evaluated: 0, not_applicable: 0 }); s[r.status]++; } };
  for (const u of results.declarations) for (const s of u.scopes || []) add(s.results);
  results.gifts.forEach((u) => add(u.results));
  results.parties.persons.forEach((u) => add(u.results));
  results.parties.reports.forEach((u) => add(u.results));
  results.integrity.forEach((u) => add(u.results));
  return stats;
}

export default function RulesPage({ tab, editId }) {
  const { results } = useStore();
  const [notImpl, setNotImpl] = useState(false);
  // կանոնի խմբագրում (#/rules/edit/<ID>; հին հասցե՝ #/rules/builder/<ID>) և նոր կանոն (#/rules/new/<ուղղություն>)
  if (tab === 'edit' || tab === 'builder' || tab === 'new') {
    const isNew = tab === 'new' || !editId;
    const rule = isNew ? null : results.rules.find((r) => r.id === editId);
    const dir = isNew ? (DIRS.includes(editId) ? editId : 'declarations') : rule?.direction || 'declarations';
    return (
      <>
        <PageHeader title={isNew ? 'Նոր կանոն' : `Կանոնի խմբագրում՝ ${editId}`} subtitle={isNew ? `${DIRECTIONS[dir]}. պայմանը կազմվում է կառուցիչով (COM-01)` : rule ? `${DIRECTIONS[dir]} · ${rule.title}` : ''} back={{ to: `/rules/${dir}`, label: 'Կանոններ' }} />
        <RuleEditor key={`${tab}-${editId || ''}`} ruleId={isNew ? undefined : editId} newDirection={dir} />
      </>
    );
  }
  const dir = DIRS.includes(tab) ? tab : 'declarations';
  const notImplHere = notImplementedRules.filter((r) => r.direction === dir);
  return (
    <>
      <PageHeader title="Կանոններ" subtitle="Ռիսկի չափորոշիչների իրականացումը (կանոններ). յուրաքանչյուր կանոն պատկանում է մեկ ուղղության (COM-02)" />
      <Stack direction={{ xs: 'column', md: 'row' }} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider', justifyContent: 'space-between', alignItems: { md: 'flex-end' } }}>
        <Tabs value={dir} onChange={(e, v) => navigate(`/rules/${v}`)} variant="scrollable">
          {DIRS.map((d) => <Tab key={d} value={d} label={DIRECTIONS[d]} />)}
        </Tabs>
        <Button size="small" color="warning" startIcon={<InfoOutlinedIcon />} disabled={!notImplHere.length} onClick={() => setNotImpl(true)} sx={{ mb: 0.5, alignSelf: { xs: 'flex-start', md: 'auto' } }}>
          Չիրականացված կանոններ ({notImplHere.length})
        </Button>
      </Stack>
      <RuleList key={dir} dir={dir} />
      <Dialog open={notImpl} onClose={() => setNotImpl(false)} maxWidth="lg" fullWidth>
        <DialogTitle sx={{ pr: 6 }}>
          Չիրականացված կանոններ՝ {DIRECTIONS[dir]}
          <IconButton aria-label="Փակել" onClick={() => setNotImpl(false)} sx={{ position: 'absolute', right: 8, top: 8 }}><CloseIcon /></IconButton>
        </DialogTitle>
        <DialogContent><NotImplementedList direction={dir} /></DialogContent>
      </Dialog>
    </>
  );
}

function RuleList({ dir }) {
  const { state, update, results } = useStore();
  const editable = can(state.role, 'edit_rules');
  const stats = useMemo(() => ruleStats(results), [results]);
  const rules = results.rules.filter((r) => r.direction === dir);
  const maxManual = manualMaxWeight(state);
  const isDecl = dir === 'declarations';
  const total = isDecl ? declarationWeightTotal(state, results.rules) : null;
  // քաշերի բաշխման պատուհան. { rows, intro, change: (s) => patch } (change՝ պահպանվող գործողությունը, քաշերի հետ միասին)
  const [wd, setWd] = useState(null);

  const cfgPatch = (s, id, patch) => ({ customRules: s.customRules.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  /**
   * Հայտարարագրերում գումարը փոխող գործողություն. եթե գումարը մնում է 100 (օր.՝ 0 քաշով կանոն), պահպանվում է անմիջապես,
   * հակառակ դեպքում բացվում է քաշերի բաշխման պատուհանը
   */
  const act = ({ change, delta = 0, always = false, intro, rowsOpt }) => {
    if (!isDecl || (!always && delta === 0 && total === WEIGHT_TOTAL)) { update(change); return; }
    setWd({ rows: weightRows(results.rules, rowsOpt), intro, change });
  };
  const toggle = (r, enabled) => act({
    change: (s) => cfgPatch(s, r.id, { enabled }), delta: Number(r.weight) || 0,
    intro: enabled ? `${r.id}-ի միացում. նրա քաշը (${r.weight ?? 0}) ավելանում է գումարին։` : `${r.id}-ի անջատում. նրա քաշը (${r.weight ?? 0}) դուրս է գալիս գումարից։`,
    rowsOpt: enabled ? { include: [r.id] } : { exclude: [r.id] },
  });
  const remove = (r) => act({
    change: (s) => ({ customRules: s.customRules.filter((c) => c.id !== r.id) }), delta: r.enabled ? Number(r.weight) || 0 : 0,
    intro: `${r.id}-ի ջնջում. նրա քաշը (${r.weight ?? 0}) դուրս է գալիս գումարից։`, rowsOpt: { exclude: [r.id] },
  });
  const saveWeights = (weights, manual) => {
    const change = wd.change;
    update((s) => {
      const p = change ? change(s) : {};
      return { ...p, ...applyWeights({ ...s, ...p }, weights, manual) };
    });
    setWd(null);
  };

  return (
    <>
      {isDecl && total !== WEIGHT_TOTAL && (
        <Alert severity="warning" sx={{ mb: 2 }} action={editable && <Button color="inherit" size="small" onClick={() => setWd({ rows: weightRows(results.rules) })}>Վերաբաշխել</Button>}>
          Միացված կանոնների քաշերի գումարը՝ DEC-R7-ի առավելագույն քաշով, {total} է, պետք է լինի {WEIGHT_TOTAL}։
        </Alert>
      )}
      {(editable || isDecl) && (
        <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          {editable && <Button startIcon={<AddIcon />} variant="contained" onClick={() => navigate(`/rules/new/${dir}`)}>Նոր կանոն</Button>}
          {isDecl && editable && <Button variant="outlined" onClick={() => setWd({ rows: weightRows(results.rules) })}>Քաշերի բաշխում</Button>}
          {isDecl && <Chip variant="outlined" color={total === WEIGHT_TOTAL ? 'success' : 'warning'} label={`Քաշերի գումար՝ ${total} / ${WEIGHT_TOTAL}`} />}
        </Stack>
      )}
      {wd && <WeightsDialog state={state} rows={wd.rows} intro={wd.intro} onClose={() => setWd(null)} onSave={saveWeights} />}
      {!rules.length && <Typography color="text.secondary" sx={{ mb: 2 }}>Այս ուղղության համար իրականացված կանոններ չկան։</Typography>}
      {!editable && <InfoNote>Կանոնները փոփոխում է կանոնների պատասխանատուն (NFR-02)։ Նախատիպում մուտք գործեք կանոնների պատասխանատուի դերով օգտատիրոջով (Ելք → Մուտք ԵՍ ԵՄ-ով)։</InfoNote>}
      {rules.map((r) => {
        const st = stats[r.id] || {};
        return (
          <Paper key={r.id} sx={{ p: 2, mb: 1.5, opacity: r.enabled ? 1 : 0.6 }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ justifyContent: 'space-between' }}>
              <Box sx={{ flex: 1 }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
                  <Typography sx={{ fontWeight: 700 }}>{r.id}</Typography>
                  <Typography sx={{ fontWeight: 600 }}>{r.title}</Typography>
                  {r.level && r.direction === 'parties' && <Chip size="small" variant="outlined" label={METRICS.parties.levels[r.level]} />}
                </Stack>
                {r.description && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{r.description}</Typography>}
                <Typography variant="body2" sx={{ mt: 0.5, fontFamily: 'monospace' }}>{r.expression}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  Արդյունքներ՝ աշխատել է {st.fired || 0}, չի աշխատել {st.not_fired || 0}, չի գնահատվել {st.not_evaluated || 0}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
                {r.direction === 'declarations' && <Tooltip title={r.enabled ? 'Քաշը փոխվում է «Քաշերի բաշխում» պատուհանում' : 'Անջատված է. քաշը գումարում չի մտնում'}><Chip variant="outlined" color={r.weight ? 'default' : 'warning'} label={`Քաշ ${r.weight ?? 0}`} sx={{ mt: 0.5, fontWeight: 600 }} /></Tooltip>}
                {editable && <Tooltip title="Խմբագրել"><IconButton onClick={() => navigate(`/rules/edit/${r.id}`)}><EditOutlinedIcon /></IconButton></Tooltip>}
                {editable && <Tooltip title="Ջնջել"><IconButton onClick={() => remove(r)}><DeleteOutlineIcon /></IconButton></Tooltip>}
                <Tooltip title={r.enabled ? 'Միացված' : 'Անջատված'}><Switch checked={r.enabled} disabled={!editable} onChange={(e) => toggle(r, e.target.checked)} /></Tooltip>
              </Stack>
            </Stack>
          </Paper>
        );
      })}
      {dir === 'declarations' && MANUAL_RULES.map((r) => (
        <Paper key={r.id} sx={{ p: 2, mb: 1.5 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ justifyContent: 'space-between' }}>
            <Box sx={{ flex: 1 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography sx={{ fontWeight: 700 }}>{r.id}</Typography><Typography sx={{ fontWeight: 600 }}>{r.title}</Typography><Chip size="small" color="secondary" variant="outlined" label="ձեռքով" />
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{r.criterion}. Քաշը (0-ից մինչև առավելագույնը) նշում է մասնագետը. այն մեկ անգամ գումարվում է համախառն միավորին։</Typography>
              <Typography variant="caption" color="text.secondary">Աղբյուր՝ {r.srsRef}</Typography>
            </Box>
            <Tooltip title="Առավելագույն քաշ. փոխվում է «Քաշերի բաշխում» պատուհանում"><Chip variant="outlined" label={`Քաշ ≤ ${maxManual}`} sx={{ mt: 0.5, fontWeight: 600, alignSelf: 'flex-start' }} /></Tooltip>
          </Stack>
        </Paper>
      ))}
    </>
  );
}

// ───────────────────────── Կանոնի խմբագրում (միասնական էջ)

/**
 * Կանոնի խմբագրում՝ միասնական էջ բոլոր կանոնների համար (#/rules/edit/<ID>, նորը՝ #/rules/new/<ուղղություն>).
 *   1. Ընդհանուր տվյալներ՝ ID, ուղղություն, քաշ, միացված, անվանում, նկարագրություն
 *   2. Պայման՝ կառուցիչով (տողերով կամ տեքստով). բոլոր կանոնները կառուցիչով են (COM-01)
 *   3. Պահպանում
 */
function RuleEditor({ ruleId: editId, newDirection = 'declarations' }) {
  const { state, update, results } = useStore();
  const eff = editId ? results.rules.find((r) => r.id === editId) : null;
  const custom = editId ? state.customRules.find((c) => c.id === editId) : null;
  const kind = !editId ? 'new' : custom ? 'expression' : null;

  const [form, setForm] = useState(() => {
    if (kind === 'expression') return { ...custom, description: custom.description || '', enabled: custom.enabled ?? true };
    return { id: '', direction: newDirection, level: 'person', title: '', description: '', expression: '', weight: 0, enabled: true };
  });
  const [tree, setTree] = useState(() => treeFromExpression(form.expression));
  const [mode, setMode] = useState(() => (treeFromExpression(form.expression) ? 'tree' : 'text'));
  const [incomplete, setIncomplete] = useState(false);
  const [modeMsg, setModeMsg] = useState(null);
  const [derivedEdit, setDerivedEdit] = useState(null); // { initial } | null
  const [wd, setWd] = useState(null); // քաշերի բաշխում (հայտարարագրեր). { rows, intro }
  const editable = can(state.role, 'edit_rules');
  const M = METRICS[form.direction];
  const level = form.direction === 'parties' ? form.level : null;
  const isDecl = form.direction === 'declarations';

  const ruleId = form.id || editId || `${{ declarations: 'DEC', parties: 'PAR', gifts: 'GIF', integrity: 'INT' }[form.direction]}-C${String(state.customRules.length + 1).padStart(2, '0')}`;
  const groups = builderGroups({ direction: form.direction, level, state, rules: results.rules, excludeRuleId: ruleId });
  let parseError = null;
  let deps = null;
  if (form.expression.trim()) {
    try { deps = dependencies(parse(form.expression)); } catch (e) { parseError = e.message; }
  }
  const unknown = deps ? unknownRefs(deps, groups) : [];
  const treeIncomplete = mode === 'tree' && incomplete;
  const conditionOk = form.expression.trim() && !parseError && !unknown.length && !treeIncomplete;
  const valid = form.title.trim() && conditionOk && (editId || !results.rules.some((r) => r.id === ruleId));
  const weight = isDecl ? Math.max(0, Math.min(100, Number(form.weight) || 0)) : undefined;

  const editorRef = useRef(null);
  const insert = (tok) => editorRef.current?.insert(tok);
  const setExpression = (expression) => { setForm((f) => ({ ...f, expression })); setTree(treeFromExpression(expression) || emptyTree()); setIncomplete(false); };
  const onTree = (t) => { setTree(t); const r = treeToExpression(t); setIncomplete(r.incomplete); setForm((f) => ({ ...f, expression: r.expression })); };
  const switchMode = (m) => {
    if (!m || m === mode) return;
    if (m === 'tree') {
      const t = treeFromExpression(form.expression);
      if (!t) { setModeMsg(parseError ? 'Արտահայտությունը սխալ է. ուղղեք այն տեքստային ռեժիմում, հետո անցեք կառուցիչին։' : 'Այս պայմանը տողերով կառուցիչով ամբողջությամբ չի ներկայացվում (օր.՝ համեմատման արդյունքը համեմատվում է թվի հետ). խմբագրեք այն տեքստային ռեժիմում։'); return; }
      setTree(t); setIncomplete(false);
    }
    setModeMsg(null);
    setMode(m);
  };
  // պահպանվող փոփոխությունները
  const exprEntry = () => ({ ...form, id: ruleId, kind: 'expression', level: level || undefined, weight });
  const patchState = (s) => {
    return { customRules: kind === 'expression' ? s.customRules.map((c) => (c.id === editId ? exprEntry() : c)) : [...s.customRules, exprEntry()] };
  };
  /**
   * Հայտարարագրերում նոր կանոնը և միացման/անջատման փոփոխությունը պահպանվում են քաշերի բաշխման պատուհանով
   * (միացված կանոնների քաշերի և DEC-R7-ի գումարը = 100)
   */
  const enabledBefore = kind === 'new' ? false : !!eff?.enabled;
  const save = () => {
    if (isDecl && (kind === 'new' ? form.enabled : !!form.enabled !== enabledBefore)) {
      const rowsOpt = !form.enabled ? { exclude: [ruleId] } : kind === 'new' ? { extra: [{ id: ruleId, title: form.title.trim(), weight: 0, isNew: true }] } : { include: [ruleId] };
      setWd({ rows: weightRows(results.rules, rowsOpt), intro: kind === 'new' ? `Նոր կանոն՝ ${ruleId}. նշեք դրա քաշը և վերաբաշխեք մյուսները։` : form.enabled ? `${ruleId}-ի միացում. նրա քաշը ավելանում է գումարին։` : `${ruleId}-ի անջատում. նրա քաշը դուրս է գալիս գումարից։` });
      return;
    }
    update(patchState);
    navigate(`/rules/${form.direction}`);
  };
  const saveWithWeights = (weights, manual) => {
    update((s) => { const p = patchState(s); return { ...p, ...applyWeights({ ...s, ...p }, weights, manual) }; });
    navigate(`/rules/${form.direction}`);
  };
  const saveDerived = (d) => {
    update((s) => {
      const list = s.derivedVars || [];
      const i = list.findIndex((x) => x.key === d.key && x.direction === d.direction);
      return { derivedVars: i >= 0 ? list.map((x, j) => (j === i ? d : x)) : [...list, d] };
    });
    setDerivedEdit(null);
  };
  const deleteDerived = (d) => {
    const used = derivedUsage(state, d);
    if (used.length) { setModeMsg(`doc.${d.key}-ը չի կարող ջնջվել. օգտագործվում է՝ ${used.join(', ')}`); return; }
    update((s) => ({ derivedVars: (s.derivedVars || []).filter((x) => !(x.key === d.key && x.direction === d.direction)) }));
  };
  const known = new Map(groups.flatMap((g) => g.items.map((it) => [it.tok, it])));
  const describe = (tok) => known.get(tok) || null;

  if (editId && !kind) return <Alert severity="error">Կանոնը {editId} չի գտնվել</Alert>;

  return (
    <Box sx={{ maxWidth: 1100 }}>
      {!editable && <Alert severity="info" sx={{ mb: 2 }}>Կանոնները փոփոխում է կանոնների պատասխանատուն (NFR-02)։</Alert>}

      <Section title="Ընդհանուր տվյալներ">
        <Stack spacing={2}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
            <TextField size="small" label="ID" value={ruleId} disabled={!!editId} onChange={(e) => setForm({ ...form, id: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '') })} sx={{ width: 150 }} />
            <TextField size="small" select label="Ուղղություն (COM-02)" value={form.direction} disabled={!!editId} onChange={(e) => { setForm({ ...form, direction: e.target.value, expression: '' }); setTree(emptyTree()); }} sx={{ minWidth: 200 }}>
              {Object.entries(DIRECTIONS).map(([k, l]) => <MenuItem key={k} value={k}>{l}</MenuItem>)}
            </TextField>
            {form.direction === 'parties' && (
              <TextField size="small" select label="Մակարդակ" value={form.level} disabled={!!editId} onChange={(e) => setForm({ ...form, level: e.target.value })} sx={{ minWidth: 220 }}>
                {Object.entries(METRICS.parties.levels).map(([k, l]) => <MenuItem key={k} value={k}>{l}</MenuItem>)}
              </TextField>
            )}
            {isDecl && <Tooltip title={kind === 'new' ? 'Նոր կանոնի քաշը նշվում է պահպանելիս («Քաշերի բաշխում»)' : 'Քաշը փոխվում է «Կանոններ → Քաշերի բաշխում» պատուհանում (գումարը՝ 100)'}><Chip variant="outlined" label={`Քաշ ${kind === 'new' ? '—' : form.weight}`} sx={{ fontWeight: 600 }} /></Tooltip>}
            <FormControlLabel control={<Switch checked={!!form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />} label={form.enabled ? 'Միացված' : 'Անջատված'} />
          </Stack>
          <TextField size="small" label="Անվանում" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <TextField size="small" label="Չափորոշիչ (նկարագրություն)" multiline minRows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Stack>
      </Section>

      <Section title="Պայման">
        <Stack spacing={2}>
          <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <ToggleButtonGroup size="small" exclusive value={mode} onChange={(e, v) => switchMode(v)}>
              <ToggleButton value="tree" sx={{ px: 1.5, py: 0.25 }}>Տողերով</ToggleButton>
              <ToggleButton value="text" sx={{ px: 1.5, py: 0.25 }}>Տեքստով</ToggleButton>
            </ToggleButtonGroup>
            <Box sx={{ flex: 1 }} />
            {editable && <Button size="small" startIcon={<AddIcon />} onClick={() => setDerivedEdit({ initial: null })}>Նոր բարդ փոփոխական</Button>}
          </Stack>
          {modeMsg && <Alert severity="warning" onClose={() => setModeMsg(null)}>{modeMsg}</Alert>}
          {mode === 'tree' && tree && (
            <>
              <ConditionBuilder tree={tree} onChange={onTree} groups={groups} />
              <Typography variant="caption" color="text.secondary">
                Ձախ կողմում ընտրեք փոփոխականը (որոնմամբ), աջում՝ փոփոխական, թիվ կամ բանաձև (օր.՝ 3 * doc.noncash_end)։ Բարդ հաշվարկի համար ստեղծեք «Նոր բարդ փոփոխական» և օգտագործեք այն պայմանում։
                {treeIncomplete && <b> Լրացրեք բոլոր տողերը կամ հեռացրեք դատարկները։</b>}
              </Typography>
            </>
          )}
          {mode === 'text' && (
            <>
              <OperatorBar onPick={insert} />
              <ExpressionEditor ref={editorRef} label="Պայման (արտահայտություն)" value={form.expression} describe={describe} onChange={(expression) => { setForm((f) => ({ ...f, expression })); }}
                error={!!parseError || unknown.length > 0}
                helperText={parseError || (unknown.length ? `Անծանոթ՝ ${unknown.join(', ')}` : 'Ընտրեք փոփոխականը ներքևի ընտրիչից, գործողությունը՝ վերևի կոճակներից, կամ գրեք։ Բաղադրիչը ջնջվում է ամբողջությամբ, իսկ վրան սավառնելիս ցույց է տալիս անվանումը։')} />
              <VariablePicker groups={groups} onPick={insert} onCreateDerived={editable ? () => setDerivedEdit({ initial: null }) : null}
                onEditDerived={editable ? (d) => setDerivedEdit({ initial: d }) : null} onDeleteDerived={editable ? deleteDerived : null} />
            </>
          )}
          {mode === 'tree' && unknown.length > 0 && <Alert severity="error">Անծանոթ բաղադրիչներ՝ {unknown.join(', ')}</Alert>}
          {deps && !parseError && (
            <Typography variant="caption" color="text.secondary">
              Օգտագործվում են՝ փաստաթղթի փոփոխականներ {deps.doc.size}, արտաքին տվյալներ {deps.ext.size}{deps.ext.size ? ` (${[...new Set([...deps.ext].map((k) => { const svc = M.ext.find((m) => m.key === k)?.service; return svc === 'penalties' ? 'Տույժեր (արտաքին ֆայլ)' : SERVICES[svc]?.short; }))].join(', ')}. հարցումը կկատարվի միայն այս կանոնի համար, COM-14)` : ''}, համակարգային փոփոխականներ {deps.var.size}, այլ կանոններ {deps.rule.size}
            </Typography>
          )}
        </Stack>
      </Section>

      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Button variant="contained" onClick={save} disabled={!valid || !editable}>Պահպանել</Button>
        <Button onClick={() => navigate(`/rules/${form.direction}`)}>Չեղարկել</Button>
        <Box sx={{ flex: 1 }} />
      </Stack>

      {derivedEdit && (
        <DerivedVarDialog open initial={derivedEdit.initial} direction={form.direction} level={level} state={state}
          usedBy={derivedEdit.initial ? derivedUsage(state, derivedEdit.initial) : []} onClose={() => setDerivedEdit(null)} onSave={saveDerived} />
      )}
      {wd && <WeightsDialog state={state} rows={wd.rows} intro={wd.intro} onClose={() => setWd(null)} onSave={saveWithWeights} />}
    </Box>
  );
}

export function NotImplementedList({ direction } = {}) {
  const rows = direction ? notImplementedRules.filter((r) => r.direction === direction) : notImplementedRules;
  return (
    <>
      <InfoNote severity="warning">Այս կանոնները չեն իրականացված, քանի որ անհրաժեշտ տվյալը բացակայում է կամ բանաձևը ճշտված չէ։ Բացակայող տվյալը կամ բանաձևը չի հորինվել։</InfoNote>
      <Section>
        <SimpleTable rows={rows} columns={[
          { key: 'id', label: 'ID' },
          { key: 't', label: 'Կանոն', render: (r) => <><Typography variant="body2" sx={{ fontWeight: 600 }}>{r.title}</Typography><Typography variant="caption" color="text.secondary">{r.srsRef}</Typography></> },
          ...(direction ? [] : [{ key: 'd', label: 'Ուղղություն', render: (r) => DIRECTIONS[r.direction] }]),
          { key: 'rt', label: 'Պատճառի տեսակ', render: (r) => <Chip size="small" variant="outlined" label={{ data: 'Բացակայող տվյալ', formula: 'Բանաձևը ճշտված չէ', scope: 'Կանոն չէ / AI' }[r.reasonType]} /> },
          { key: 'r', label: 'Պատճառ', render: (r) => <Typography variant="body2">{r.reason}</Typography> },
          { key: 'q', label: 'Բաց հարց', render: (r) => r.questions.join(', ') || '—' },
        ]} />
      </Section>
    </>
  );
}
