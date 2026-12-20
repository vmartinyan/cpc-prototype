import { useState } from 'react';
import {
  Alert, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Switch,
  TextField, Tooltip, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import KeyOutlinedIcon from '@mui/icons-material/KeyOutlined';
import { useStore, ROLES, actorName, newId, roleLabels, roleOrder } from '../engine/store.js';
import { MIN_PASSWORD, MISMATCH, bprPerson, emailOk, newUserError, normalizeUsername, shortPassword, userFields } from '../engine/auth.js';
import { InfoNote, PageHeader, Section, SimpleTable, fmtDate, fmtDateTime } from '../components/common.jsx';

/** Դերերի ընտրություն (մեկ կամ մի քանի). առնվազն մեկ դեր պարտադիր է */
function RolesSelect({ value, onChange, disabled, label, sx }) {
  return (
    <TextField select size="small" label={label} value={value} disabled={disabled} error={!value.length} helperText={!value.length ? 'Ընտրեք առնվազն մեկ դեր' : undefined} sx={sx}
      onChange={(e) => onChange(roleOrder(e.target.value))}
      slotProps={{ select: { multiple: true, renderValue: (v) => <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap' }}>{v.map((r) => <Chip key={r} size="small" label={ROLES[r]} />)}</Stack> } }}>
      {Object.entries(ROLES).map(([k, l]) => <MenuItem key={k} value={k}><Checkbox size="small" checked={value.includes(k)} sx={{ p: 0, mr: 1 }} />{l}</MenuItem>)}
    </TextField>
  );
}

const EMPTY = { ssn: '', lastName: '', firstName: '', patronymic: '', birthDate: '', unit: '', email: '', username: '', password: '', roles: ['analyst'] };

/**
 * Օգտատերեր և իրավունքներ. ադմինիստրատորը ավելացնում է օգտատիրոջը ՀԾՀ-ով, փոխում է նրա անունը, էլ. փոստը և դերերը,
 * ակտիվացնում/ապաակտիվացնում է հաշիվը և սահմանում նոր գաղտնաբառ
 */
export default function UsersPage() {
  const { state, update } = useStore();
  const users = state.users || [];
  const me = state.session?.userId;
  const [add, setAdd] = useState(null); // նոր օգտատիրոջ տվյալները (EMPTY)
  const [edit, setEdit] = useState(null); // { user, value }
  const [password, setPassword] = useState(null); // { user, value, repeat }
  const [error, setError] = useState(null);

  const setUser = (id, patch) => update((s) => ({ users: s.users.map((u) => (u.id === id ? { ...u, ...patch } : u)) }));
  const setActive = (u, active) => setUser(u.id, { active });
  const saveEdit = ({ user, value }) => { setUser(user.id, userFields(value)); setEdit(null); };
  const savePassword = (p) => { setUser(p.user.id, { password: p.value }); setPassword(null); };
  const save = (n) => {
    const refusal = newUserError(users, n);
    if (refusal) return setError(refusal);
    update((s) => ({ users: [...s.users, { id: newId('U'), ssn: n.ssn, username: normalizeUsername(n.username), birthDate: n.birthDate, unit: n.unit.trim(), password: n.password, ...userFields(n), active: true, addedAt: new Date().toISOString(), addedBy: actorName(s) }] }));
    setAdd(null);
  };
  // ԲՊՌ-ից (մոդելավորված) լրացվում են անունը, ազգանունը, հայրանունը և ծննդյան ամսաթիվը
  const lookup = () => {
    const p = bprPerson(add.ssn);
    setError(p.ok ? null : p.reason);
    if (p.ok) setAdd({ ...add, firstName: p.firstName, lastName: p.lastName, patronymic: p.patronymic, birthDate: p.birthDate });
  };
  const addReady = add && /^\d{10}$/.test(add.ssn) && add.firstName.trim() && add.lastName.trim() && add.username.trim() && add.password.length >= MIN_PASSWORD && emailOk(add.email) && add.roles.length > 0;
  const editReady = edit && edit.value.firstName.trim() && edit.value.lastName.trim() && emailOk(edit.value.email) && edit.value.roles.length > 0;
  const passwordReady = password && password.value.length >= MIN_PASSWORD && password.value === password.repeat;

  return (
    <>
      <PageHeader title="Օգտատերեր և իրավունքներ" subtitle="Ադմինիստրատորը ավելացնում է օգտատերերին ՀԾՀ-ով և տրամադրում մեկ կամ մի քանի դեր" />
      <InfoNote>
        Օգտատիրոջը կարող է տրամադրվել մի քանի դեր (օրինակ՝ «Վերլուծաբան» և «Կանոնների պատասխանատու», որպեսզի ուղղության մասնագետը ապահովի ամբողջ ցիկլը՝ փոփոխականների և կանոնների սահմանումից մինչև ուսումնասիրություն). նրա իրավունքները՝ բոլոր դերերի իրավունքների միավորումը։ Անունը, էլ. փոստը և դերերը փոխվում են «Խմբագրել» պատուհանում (ՀԾՀ-ն չի փոխվում)։ Դերերի փոփոխությունը և ապաակտիվացումը կիրառվում են անմիջապես, այդ թվում մուտք գործած օգտատիրոջ համար։ Ապաակտիվ օգտատերը մուտք գործել չի կարող։
      </InfoNote>
      {error && !add && !edit && !password && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <Section title="Օգտատերեր" actions={<Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => { setError(null); setAdd(EMPTY); }}>Ավելացնել օգտատեր</Button>}>
        <SimpleTable rows={users} empty="Օգտատերեր չկան" columns={[
          { key: 'name', label: 'Օգտատեր', render: (u) => (
            <>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>{u.firstName} {u.lastName}{u.id === me && <Chip size="small" label="դուք" sx={{ ml: 1, height: 18 }} />}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>ՀԾՀ {u.ssn}{u.birthDate ? ` · ծնվ. ${fmtDate(u.birthDate)}` : ''}</Typography>
              <Typography variant="caption" color="text.secondary">Օգտանուն՝ {u.username}{u.email ? ` · ${u.email}` : ''}</Typography>
            </>
          ) },
          { key: 'unit', label: 'Ստորաբաժանում', render: (u) => u.unit || '—' },
          { key: 'roles', label: 'Դերեր', render: (u) => <Typography variant="body2">{roleLabels(u.roles)}</Typography> },
          { key: 'active', label: 'Ակտիվ', render: (u) => (
            <Tooltip title={u.id === me ? 'Սեփական հաշիվը ապաակտիվացնել հնարավոր չէ' : u.active ? 'Ապաակտիվացնել (մուտքը կարգելվի)' : 'Ակտիվացնել'}>
              <span><Switch checked={u.active} disabled={u.id === me} onChange={(e) => setActive(u, e.target.checked)} slotProps={{ input: { 'aria-label': `Ակտիվ՝ ${u.username}` } }} /></span>
            </Tooltip>
          ) },
          { key: 'last', label: 'Վերջին մուտք', render: (u) => <Typography variant="caption">{fmtDateTime(u.lastLogin)}</Typography> },
          { key: 'added', label: 'Ավելացրել է', render: (u) => <Typography variant="caption" color="text.secondary">{u.addedBy || '—'} · {fmtDateTime(u.addedAt)}</Typography> },
          { key: 'actions', label: '', render: (u) => (
            <Stack direction="row" spacing={0.5}>
              <Button size="small" startIcon={<EditOutlinedIcon />} onClick={() => {
                setError(null);
                setEdit({ user: u, value: { firstName: u.firstName, lastName: u.lastName, patronymic: u.patronymic ?? '', email: u.email ?? '', roles: u.roles } });
              }}>Խմբագրել</Button>
              <Tooltip title="Սահմանել նոր գաղտնաբառ">
                <Button size="small" startIcon={<KeyOutlinedIcon />} onClick={() => { setError(null); setPassword({ user: u, value: '', repeat: '' }); }}>Գաղտնաբառ</Button>
              </Tooltip>
            </Stack>
          ) },
        ]} />
      </Section>

      {add && (
        <Dialog open onClose={() => setAdd(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Նոր օգտատեր</DialogTitle>
          <DialogContent>
            <Stack spacing={1.5} sx={{ mt: 1 }}>
              {error && <Alert severity="error">{error}</Alert>}
              <Stack direction="row" spacing={1}>
                <TextField size="small" label="ՀԾՀ" value={add.ssn} required onChange={(e) => setAdd({ ...add, ssn: e.target.value.replace(/\D/g, '').slice(0, 10) })} helperText="10 նիշ. օրինակ՝ 0000100519 (ԲՊՌ-ի ցուցադրական տվյալներում)" sx={{ flex: 1 }} />
                <Button variant="outlined" disabled={add.ssn.length !== 10} onClick={lookup} sx={{ alignSelf: 'flex-start', height: 40 }}>Ստանալ ԲՊՌ-ից</Button>
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField size="small" label="Ազգանուն" value={add.lastName} required onChange={(e) => setAdd({ ...add, lastName: e.target.value })} sx={{ flex: 1 }} />
                <TextField size="small" label="Անուն" value={add.firstName} required onChange={(e) => setAdd({ ...add, firstName: e.target.value })} sx={{ flex: 1 }} />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField size="small" label="Հայրանուն" value={add.patronymic} onChange={(e) => setAdd({ ...add, patronymic: e.target.value })} sx={{ flex: 1 }} />
                <TextField size="small" type="date" label="Ծննդյան ամսաթիվ" value={add.birthDate} onChange={(e) => setAdd({ ...add, birthDate: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField size="small" label="Ստորաբաժանում" value={add.unit} onChange={(e) => setAdd({ ...add, unit: e.target.value })} sx={{ flex: 1 }} />
                <TextField size="small" type="email" label="Էլ. փոստ" value={add.email} error={!emailOk(add.email)} helperText={emailOk(add.email) ? undefined : 'Էլ. փոստի հասցեն սխալ է'} onChange={(e) => setAdd({ ...add, email: e.target.value })} sx={{ flex: 1 }} />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField size="small" label="Օգտանուն" value={add.username} required autoComplete="off" onChange={(e) => setAdd({ ...add, username: e.target.value.replace(/\s/g, '') })} sx={{ flex: 1 }} />
                <TextField size="small" type="password" label="Սկզբնական գաղտնաբառ" value={add.password} required autoComplete="new-password" error={!!shortPassword(add.password)} helperText={shortPassword(add.password) ?? `Առնվազն ${MIN_PASSWORD} նիշ`} onChange={(e) => setAdd({ ...add, password: e.target.value })} sx={{ flex: 1 }} />
              </Stack>
              <RolesSelect label="Դերեր" value={add.roles} onChange={(roles) => setAdd({ ...add, roles })} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setAdd(null)}>Չեղարկել</Button>
            <Button variant="contained" disabled={!addReady} onClick={() => save(add)}>Ավելացնել</Button>
          </DialogActions>
        </Dialog>
      )}

      {edit && (
        <Dialog open onClose={() => setEdit(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Խմբագրել՝ {edit.user.firstName} {edit.user.lastName}</DialogTitle>
          <DialogContent>
            <Stack spacing={1.5} sx={{ mt: 1 }}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField size="small" label="ՀԾՀ" value={edit.user.ssn} disabled helperText="ՀԾՀ-ն չի փոխվում" />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField size="small" label="Ազգանուն" value={edit.value.lastName} required onChange={(e) => setEdit({ ...edit, value: { ...edit.value, lastName: e.target.value } })} sx={{ flex: 1 }} />
                <TextField size="small" label="Անուն" value={edit.value.firstName} required onChange={(e) => setEdit({ ...edit, value: { ...edit.value, firstName: e.target.value } })} sx={{ flex: 1 }} />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField size="small" label="Հայրանուն" value={edit.value.patronymic} onChange={(e) => setEdit({ ...edit, value: { ...edit.value, patronymic: e.target.value } })} sx={{ flex: 1 }} />
                <TextField size="small" type="email" label="Էլ. փոստ" value={edit.value.email} error={!emailOk(edit.value.email)} helperText={emailOk(edit.value.email) ? undefined : 'Էլ. փոստի հասցեն սխալ է'}
                  onChange={(e) => setEdit({ ...edit, value: { ...edit.value, email: e.target.value } })} sx={{ flex: 1 }} />
              </Stack>
              <Tooltip title={edit.user.id === me ? 'Սեփական դերերը փոխել հնարավոր չէ' : ''}>
                <span>
                  <RolesSelect label="Դերեր" value={edit.value.roles} disabled={edit.user.id === me} onChange={(roles) => setEdit({ ...edit, value: { ...edit.value, roles } })} sx={{ width: '100%' }} />
                </span>
              </Tooltip>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEdit(null)}>Չեղարկել</Button>
            <Button variant="contained" disabled={!editReady} onClick={() => saveEdit(edit)}>Պահպանել</Button>
          </DialogActions>
        </Dialog>
      )}

      {password && (
        <Dialog open onClose={() => setPassword(null)} maxWidth="xs" fullWidth>
          <DialogTitle>Նոր գաղտնաբառ</DialogTitle>
          <DialogContent>
            <Stack spacing={1.5} sx={{ mt: 1 }}>
              <Typography>{password.user.firstName} {password.user.lastName}-ի գաղտնաբառը կփոխվի, նրա բոլոր բաց նիստերը կավարտվեն։</Typography>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField size="small" type="password" label="Նոր գաղտնաբառ" required autoComplete="new-password" error={!!shortPassword(password.value)}
                helperText={shortPassword(password.value) ?? `Առնվազն ${MIN_PASSWORD} նիշ. հաղորդեք օգտատիրոջը, որը կարող է այն փոխել`}
                value={password.value} onChange={(e) => setPassword({ ...password, value: e.target.value })} />
              <TextField size="small" type="password" label="Կրկնել գաղտնաբառը" required autoComplete="new-password"
                error={password.repeat.length > 0 && password.repeat !== password.value} helperText={password.repeat.length > 0 && password.repeat !== password.value ? MISMATCH : undefined}
                value={password.repeat} onChange={(e) => setPassword({ ...password, repeat: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPassword(null)}>Չեղարկել</Button>
            <Button variant="contained" disabled={!passwordReady} onClick={() => savePassword(password)}>Փոխել</Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
