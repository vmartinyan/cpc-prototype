/**
 * Մուտք ԵՍ ԵՄ-ով կամ, մինչև դրա ամբողջական ինտեգրացիան, օգտանունով և գաղտնաբառով (պահուստային, NFR-05…NFR-09)։
 * Նախատիպում ԵՍ ԵՄ-ն մոդելավորված է. «Մուտք ԵՍ ԵՄ-ով» կոճակը բացում է ցուցադրական պատուհան, որտեղ ընտրվում են
 * նույնականացվող անձը, եղանակը և պատասխանը. պատասխանը ստուգվում է մոդուլի կանոններով (engine/auth.js)։
 * Պատուհանը փակելը համապատասխանում է ԵՍ ԵՄ-ի էջում ընդհատված նույնականացմանը. այն չի գրանցվում մատյանում
 */
import { useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import LoginIcon from '@mui/icons-material/Login';
import { useStore, roleLabels } from '../engine/store.js';
import Logo from '../components/Logo.jsx';
import { YesEmBrand } from '../components/YesEm.jsx';
import { DEMO_PASSWORD, YESEM_ISSUER, YESEM_METHODS, signInPassword, signInYesEm } from '../engine/auth.js';
import { bprRecords } from '../data/external/bpr.js';

const DEMO_METHODS = { ...YESEM_METHODS, ID_CARD_NFC: 'այլ եղանակ, չթույլատրված' };
const DEMO_ANSWERS = { ok: 'Նույնականացված է', noSsn: 'Պատասխանում ՀԾՀ չկա', unavailable: 'ԵՍ ԵՄ-ն հասանելի չէ', failed: 'Սխալ պատասխան' };
const cap = (s) => (s ? s.charAt(0) + s.slice(1).toLocaleLowerCase('hy') : '');
const personOf = (r) => { const p = r.AVVPerson.AVVDocuments.Document[0].Document_object.Person; return { ssn: r.AVVPerson.PNum, name: `${cap(p.First_Name)} ${cap(p.Last_Name)}` }; };

/** @param onSignedIn (viaYesEm) => void՝ հաջող մուտքից հետո. բացված էջի հասցեն չի փոխվում */
export default function LoginPage({ onSignedIn }) {
  const { state, update } = useStore();
  const [yesEm, setYesEm] = useState(false);
  const [error, setError] = useState(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  // ցուցադրական ինքնություններ. օգտատերերը առաջինը, հետո՝ ԲՊՌ-ի մյուս անձինք (չգրանցված)
  const people = bprRecords.map(personOf).sort((a, b) => (state.users.some((u) => u.ssn === b.ssn) - state.users.some((u) => u.ssn === a.ssn)));
  const [form, setForm] = useState({ ssn: state.users.find((u) => u.active)?.ssn || people[0].ssn, method: 'ID_CARD_CHIP', answer: 'ok' });

  const finish = ({ user, error: refusal, log }) => {
    const at = new Date().toISOString();
    update((s) => ({
      ...(log ? { authLog: [{ at, ...log }, ...(s.authLog || [])].slice(0, 200) } : {}),
      ...(user ? { session: { userId: user.id, ssn: user.ssn, method: log.method, at }, roles: user.roles, users: s.users.map((u) => (u.id === user.id ? { ...u, lastLogin: at } : u)) } : {}),
    }));
    setError(refusal);
    if (user) onSignedIn(log.method !== 'password');
  };
  const submitYesEm = () => {
    setYesEm(false);
    // ID token-ը ստուգված է սերվերում (ստորագրություն, iss, aud, azp, exp, nonce, typ)
    finish(signInYesEm(state.users, form.answer === 'ok' || form.answer === 'noSsn'
      ? { idToken: { identification_type: form.method, ...(form.answer === 'ok' ? { ssn: form.ssn } : {}) } }
      : { error: form.answer }));
  };
  const submitPassword = (e) => {
    e.preventDefault();
    setPassword('');
    finish(signInPassword(state.users, username, password));
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      {/* Henaket Header */}
      <Box sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', minHeight: 72, px: { xs: 2, md: 4 }, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Logo />
        <Box sx={{ width: '1px', alignSelf: 'stretch', my: 2, bgcolor: 'common.white' }} />
        <Typography sx={{ fontWeight: 700 }}>Կոռուպցիայի կանխարգելման հանձնաժողով</Typography>
      </Box>
      <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2, bgcolor: 'grey.100' }}>
        <Paper component="form" onSubmit={submitPassword} sx={{ p: { xs: 3, sm: 4 }, maxWidth: 520, width: '100%' }}>
          <Typography variant="h5" component="h1">Ռիսկերի վերլուծության մոդուլ</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>Մուտք կարող են գործել միայն ադմինիստրատորի գրանցած օգտատերերը։</Typography>
          {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
          <YesEmBrand />
          <Button fullWidth size="large" variant="contained" startIcon={<LoginIcon />} sx={{ mt: 2 }} onClick={() => setYesEm(true)}>Մուտք ԵՍ ԵՄ-ով</Button>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>Բջջային հավելվածով, բջջային նույնականացման քարտով կամ նույնականացման քարտով</Typography>
          <Divider sx={{ my: 3 }}>կամ</Divider>
          <Stack spacing={2}>
            <TextField label="Օգտանուն" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
            <TextField label="Գաղտնաբառ" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
            <Button type="submit" fullWidth size="large" variant="outlined" startIcon={<LoginIcon />}>Մուտք</Button>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
            Նախատիպ. ԵՍ ԵՄ-ն մոդելավորված է։ Ցուցադրական օգտանուններ՝ {state.users.filter((u) => u.active).map((u) => u.username).join(', ')}. գաղտնաբառը՝ {DEMO_PASSWORD} (եթե փոխված չէ)
          </Typography>
        </Paper>
      </Box>

      <Dialog open={yesEm} onClose={() => setYesEm(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          ԵՍ ԵՄ · ազգային նույնականացման հարթակ
          <Typography variant="body2" color="text.secondary">Ցուցադրական մոդելավորում ({YESEM_ISSUER})</Typography>
        </DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Իրական համակարգում մոդուլը օգտատիրոջն ուղղորդում է ԵՍ ԵՄ-ի էջ, որտեղ նա նույնականացվում է։ Վերադարձից հետո մոդուլի սերվերը կոդը փոխանակում է ID token-ի հետ և ստուգում այն։ Այստեղ ընտրեք, թե ով և ինչ եղանակով է նույնականացվում և ինչ պատասխան է ստացվում։
          </Alert>
          <Stack spacing={1.5}>
            <TextField select size="small" label="Նույնականացվող անձ" value={form.ssn} onChange={(e) => setForm({ ...form, ssn: e.target.value })}>
              {people.map((p) => {
                const u = state.users.find((x) => x.ssn === p.ssn);
                return <MenuItem key={p.ssn} value={p.ssn}>{p.name} · ՀԾՀ {p.ssn} · {u ? `${roleLabels(u.roles)}${u.active ? '' : ' (ապաակտիվ)'}` : 'օգտատեր չէ'}</MenuItem>;
              })}
            </TextField>
            <TextField select size="small" label="Նույնականացման եղանակ" value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              {Object.entries(DEMO_METHODS).map(([k, l]) => <MenuItem key={k} value={k}>{l.charAt(0).toLocaleUpperCase('hy') + l.slice(1)} ({k})</MenuItem>)}
            </TextField>
            <TextField select size="small" label="ԵՍ ԵՄ-ի պատասխան" value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })}>
              {Object.entries(DEMO_ANSWERS).map(([k, l]) => <MenuItem key={k} value={k}>{l}</MenuItem>)}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setYesEm(false)}>Չեղարկել</Button>
          <Button variant="contained" onClick={submitYesEm}>Շարունակել</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
