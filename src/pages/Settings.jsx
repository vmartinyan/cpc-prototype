import { useState } from 'react';
import { Alert, Box, Button, Chip, Stack, TextField, Typography } from '@mui/material';
import { useStore, PERMISSIONS, ROLES, can, roleOrder } from '../engine/store.js';
import { MIN_PASSWORD, MISMATCH, passwordChangeError, shortPassword } from '../engine/auth.js';
import { PageHeader, Section } from '../components/common.jsx';

function Field({ label, children }) {
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography component="div">{children}</Typography>
    </Box>
  );
}

/** Սեփական գաղտնաբառի փոփոխություն. պահանջվում է ընթացիկ գաղտնաբառը, մյուս նիստերը փակվում են */
function PasswordForm({ user }) {
  const { update } = useStore();
  const [form, setForm] = useState({ current: '', next: '', repeat: '' });
  // հաջորդ փորձի արդյունքը փոխարինում է նախորդին
  const [result, setResult] = useState(null); // { ok, text }
  const short = shortPassword(form.next);
  const mismatch = form.repeat.length > 0 && form.next !== form.repeat;
  const ready = form.current && form.next.length >= MIN_PASSWORD && form.next === form.repeat;

  const save = () => {
    const error = passwordChangeError(user, form.current, form.next);
    if (error) return setResult({ ok: false, text: error });
    update((s) => ({ users: s.users.map((u) => (u.id === user.id ? { ...u, password: form.next } : u)) }));
    setResult({ ok: true, text: 'Գաղտնաբառը փոխվեց․ մյուս սարքերում բաց նիստերը փակվեցին։' });
    setForm({ current: '', next: '', repeat: '' });
  };

  return (
    <Stack spacing={1.5} sx={{ maxWidth: 420 }}>
      <Typography variant="body2" color="text.secondary">Մյուս սարքերում բաց նիստերը կփակվեն, այս նիստը կմնա։</Typography>
      {result && <Alert severity={result.ok ? 'success' : 'error'}>{result.text}</Alert>}
      <TextField size="small" type="password" label="Ընթացիկ գաղտնաբառ" required autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
      <TextField size="small" type="password" label="Նոր գաղտնաբառ" required autoComplete="new-password" error={!!short} helperText={short ?? `Առնվազն ${MIN_PASSWORD} նիշ`} value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} />
      <TextField size="small" type="password" label="Կրկնել գաղտնաբառը" required autoComplete="new-password" error={mismatch} helperText={mismatch ? MISMATCH : undefined} value={form.repeat} onChange={(e) => setForm({ ...form, repeat: e.target.value })} />
      <Box><Button variant="contained" disabled={!ready} onClick={save}>Փոխել</Button></Box>
    </Stack>
  );
}

/** Կարգավորումներ. օգտատիրոջ տվյալները, դերերը և իրավունքները, գաղտնաբառի փոփոխությունը */
export default function SettingsPage() {
  const { state } = useStore();
  const p = state.users.find((u) => u.id === state.session?.userId);
  return (
    <>
      <PageHeader title="Կարգավորումներ" subtitle="Ձեր տվյալները, դերերը և իրավունքները, գաղտնաբառի փոփոխություն" />
      {p && (
        <Section title="Պրոֆիլ">
          <Stack spacing={1.5}>
            <Field label="Ազգանուն, անուն, հայրանուն">{[p.lastName, p.firstName, p.patronymic].filter(Boolean).join(' ')}</Field>
            <Field label="ՀԾՀ">{p.ssn}</Field>
            <Field label="Օգտանուն">{p.username}</Field>
            <Field label="Էլ. փոստ">{p.email || '—'}</Field>
            <Field label="Դերեր">
              <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', mt: 0.5 }}>
                {roleOrder(p.roles).map((r) => <Chip key={r} size="small" label={ROLES[r]} />)}
              </Stack>
            </Field>
            <Field label="Իրավունքներ">
              <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                {Object.keys(PERMISSIONS).filter((x) => can(p.roles, x)).map((x) => <li key={x}>{PERMISSIONS[x]}</li>)}
              </Box>
            </Field>
          </Stack>
        </Section>
      )}
      <Section title="Փոխել գաղտնաբառը">
        {p && <PasswordForm user={p} />}
      </Section>
    </>
  );
}
