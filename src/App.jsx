import { useEffect, useState } from 'react';
import {
  AppBar, Box, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Typography,
  ListSubheader, useMediaQuery, Chip, Tooltip, Button, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Collapse,
} from '@mui/material';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useTheme } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import CardGiftcardOutlinedIcon from '@mui/icons-material/CardGiftcardOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import RuleOutlinedIcon from '@mui/icons-material/RuleOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import HubOutlinedIcon from '@mui/icons-material/HubOutlined';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import LogoutIcon from '@mui/icons-material/Logout';
import LoginPage from './pages/Login.jsx';
import { YesEmNotice } from './components/YesEm.jsx';
import { layout, henaket } from './theme/tokens.js';
import { useStore, roleLabels, can } from './engine/store.js';
import Dashboard from './pages/Dashboard.jsx';
import { DeclarationsList, DeclarationDetail } from './pages/Declarations.jsx';
import { PartiesList, PartyDetail, PartyPersonDetail } from './pages/Parties.jsx';
import { GiftsList, GiftDetail } from './pages/Gifts.jsx';
import { IntegrityList, IntegrityDetail } from './pages/Integrity.jsx';
import RulesPage from './pages/Rules.jsx';
import VariablesPage from './pages/Variables.jsx';
import ExternalPage from './pages/External.jsx';
import ExternalFilesPage from './pages/ExternalFiles.jsx';
import UsersPage from './pages/Users.jsx';
import { OpenQuestionsButton } from './components/OpenQuestions.jsx';
import Logo from './components/Logo.jsx';

const NAV = [
  { group: 'Վերլուծություն' },
  { path: '/', label: 'Վահանակ', icon: DashboardOutlinedIcon, perm: 'dashboard' },
  { path: '/declarations', label: 'Հայտարարագրեր', icon: DescriptionOutlinedIcon, perm: 'view_docs' },
  { path: '/parties', label: 'Կուսակցություններ', icon: GroupsOutlinedIcon, perm: 'view_docs' },
  { path: '/gifts', label: 'Նվերների ձևաթղթեր', icon: CardGiftcardOutlinedIcon, perm: 'view_docs' },
  { path: '/integrity', label: 'Բարեվարքություն', icon: FactCheckOutlinedIcon, perm: 'view_docs' },
  { group: 'Կարգավորումներ' },
  { path: '/rules', label: 'Կանոններ', icon: RuleOutlinedIcon, perm: 'view_rules' },
  { path: '/variables', label: 'Փոփոխականներ', icon: TuneOutlinedIcon, perm: 'view_rules' },
  { path: '/external', label: 'Արտաքին համակարգեր', icon: HubOutlinedIcon, perm: 'view_rules' },
  { path: '/files', label: 'Արտաքին ֆայլեր', icon: FolderOpenOutlinedIcon, perm: 'view_docs', children: [{ path: '/files/penalties', label: 'Տույժեր' }] },
  { path: '/users', label: 'Օգտատերեր', icon: ManageAccountsOutlinedIcon, perm: 'users' },
];

/**
 * Henaket Left Menu. կետերը բաժանված են բարակ գծերով, ընտրվածը՝ մոխրագույն ֆոն, թավ տեքստ և ձախում կապույտ շերտ,
 * ենթակետերը՝ մոխրագույն ֆոնի վրա
 */
const leftMenuSx = (t) => ({
  '& .MuiListItemButton-root': {
    py: 1, px: 2, borderBottom: `1px solid ${t.palette.divider}`, color: 'text.primary',
    '&:hover': { bgcolor: henaket.backgroundAlt },
    '&.Mui-selected, &.nav-active': { bgcolor: henaket.backgroundAlt, boxShadow: `inset 4px 0 0 ${t.palette.primary.main}`, '& .MuiListItemText-primary': { fontWeight: 600 } },
    '&.Mui-selected:hover': { bgcolor: henaket.backgroundAlt },
    '&.nav-sub': { bgcolor: henaket.backgroundAlt, boxShadow: `inset 4px 0 0 ${t.palette.primary.main}` },
  },
  '& .MuiListItemText-root': { my: 0 },
  '& .MuiListItemText-primary': { fontSize: '1rem', lineHeight: 1.5 },
  '& .MuiListSubheader-root + div .MuiListItemButton-root, & .MuiListSubheader-root + .MuiListItemButton-root': { borderTop: `1px solid ${henaket.text[400]}` },
});

/** Մայր կետի ենթակետերից որևէ մեկի էջն է բաց */
const navChildActive = (parent, path) => parent.children.some((c) => path === c.path || path.startsWith(`${c.path}/`)) || path === parent.path || path.startsWith(`${parent.path}/`);

/** Ենթակետի ընտրվածություն. ամենաերկար համընկնող հասցեն (օր.՝ /declarations/123 → «Տարեկան») */
function navChildSelected(parent, child, path) {
  const matches = parent.children.filter((c) => path === c.path || path.startsWith(`${c.path}/`));
  if (!matches.length && path === parent.path) return child === parent.children[0];
  const best = matches.sort((a, b) => b.path.length - a.path.length)[0];
  return best?.path === child.path;
}

/** Էջի հասցեն առանց պարամետրերի (ցանկերի ֆիլտրեր) և անցման համարը. ցանկը յուրաքանչյուր անցման ժամանակ կարդում է ֆիլտրերը հասցեից */
function useHashPath() {
  const get = () => (window.location.hash.replace(/^#/, '').split('?')[0] || '/');
  const [loc, setLoc] = useState(() => ({ path: get(), visit: 0 }));
  useEffect(() => {
    const on = () => { setLoc((l) => ({ path: get(), visit: l.visit + 1 })); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return loc;
}

function route(path, visit) {
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  switch (seg[0]) {
    case undefined: return { el: <Dashboard />, perm: 'dashboard' };
    case 'declarations':
      return { el: seg[1] ? <DeclarationDetail key={seg[1]} id={seg[1]} tab={seg[2]} /> : <DeclarationsList key={visit} />, perm: 'view_docs' };
    case 'parties':
      if (seg[1] === 'person') return { el: <PartyPersonDetail id={seg.slice(2).join('/')} />, perm: 'view_docs' };
      return { el: seg[1] ? <PartyDetail id={seg[1]} /> : <PartiesList key={visit} />, perm: 'view_docs' };
    case 'gifts': return { el: seg[1] ? <GiftDetail id={seg[1]} /> : <GiftsList key={visit} />, perm: 'view_docs' };
    case 'integrity': return { el: seg[1] ? <IntegrityDetail id={seg[1]} /> : <IntegrityList key={visit} />, perm: 'view_docs' };
    case 'rules': return { el: <RulesPage tab={seg[1]} editId={seg[2]} />, perm: 'view_rules' };
    case 'variables': return { el: <VariablesPage tab={seg[1]} />, perm: 'view_rules' };
    case 'external': return { el: <ExternalPage />, perm: 'view_rules' };
    case 'files':
      if (!seg[1] || seg[1] === 'penalties') return { el: <ExternalFilesPage />, perm: 'view_docs' };
      return { el: <Typography>Էջը չի գտնվել</Typography>, perm: null };
    case 'users': return { el: <UsersPage />, perm: 'users' };
    default: return { el: <Typography>Էջը չի գտնվել</Typography>, perm: null };
  }
}

export default function App() {
  const theme = useTheme();
  const desktop = useMediaQuery(theme.breakpoints.up('lg'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const { state, update, reset } = useStore();
  const { path, visit } = useHashPath();
  const { el, perm } = route(path, visit);
  const allowed = !perm || can(state.roles, perm);
  const outages = Object.entries(state.outages).filter(([, v]) => v).length;
  // ենթամենյուներ. բացվում են մայր կետը սեղմելիս, իսկ ենթակետի էջը բաց լինելու դեպքում մնում են բաց
  const [openNav, setOpenNav] = useState({});
  useEffect(() => { setOpenNav({}); }, [path]);
  const [yesEmNotice, setYesEmNotice] = useState(false);
  // մուտք ԵՍ ԵՄ-ով կամ գաղտնաբառով (NFR-05…NFR-09). մուտք գործած չլինելու կամ հաշիվը ապաակտիվացված լինելու դեպքում՝ մուտքի էջ
  const me = state.session && (state.users || []).find((u) => u.id === state.session.userId);
  if (!me || !me.active) return <LoginPage onSignedIn={(viaYesEm) => setYesEmNotice(viaYesEm)} />;

  const drawer = (
    <Box>
      <Toolbar sx={{ minHeight: { xs: layout.appBarHeight } }} />
      <List disablePadding sx={leftMenuSx}>
        {NAV.map((n, i) => n.group ? (
          <ListSubheader key={i} disableSticky sx={{ bgcolor: 'transparent', lineHeight: '20px', pt: i ? 3 : 2, pb: 1, px: 2 }}>{n.group}</ListSubheader>
        ) : can(state.roles, n.perm) && (
          <Box key={n.path}>
            {(() => {
              const active = n.children && navChildActive(n, path);
              const open = !!n.children && (active || !!openNav[n.path]);
              return (
                <>
                  <ListItemButton
                    selected={!n.children && (n.path === '/' ? path === '/' : path.startsWith(n.path))}
                    onClick={() => {
                      if (n.children) { if (!active) setOpenNav((o) => ({ ...o, [n.path]: !o[n.path] })); return; }
                      window.location.hash = n.path; setMobileOpen(false);
                    }}
                    className={active ? 'nav-active' : undefined}
                  >
                    <ListItemIcon sx={{ minWidth: 36, color: 'text.primary' }}><n.icon fontSize="small" /></ListItemIcon>
                    <ListItemText primary={n.label} />
                    {n.children && (open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />)}
                  </ListItemButton>
                  {n.children && (
                    <Collapse in={open} timeout="auto" unmountOnExit>
                      {n.children.map((c) => (
                        <ListItemButton key={c.path} selected={navChildSelected(n, c, path)} onClick={() => { window.location.hash = c.path; setMobileOpen(false); }} className="nav-sub" sx={{ pl: 6.5 }}>
                          <ListItemText primary={c.label} />
                        </ListItemButton>
                      ))}
                    </Collapse>
                  )}
                </>
              );
            })()}
          </Box>
        ))}
      </List>
      <Typography variant="caption" color="text.secondary" sx={{ px: 2, mt: 3, display: 'block' }}>
        Ցուցադրական նախատիպ. տվյալները mock են (EPD և պետական շտեմարաններ), իրական ինտեգրում չկա։
      </Typography>
      <Box sx={{ mt: 1.5 }}><OpenQuestionsButton /></Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <YesEmNotice open={yesEmNotice} onClose={() => setYesEmNotice(false)} />
      {/* Henaket Header. կապույտ գոտի՝ մարմնի անվանումով (ձախում) և օգտատիրոջ տվյալներով ու «Ելք» կոճակով (աջում) */}
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ gap: 2, minHeight: { xs: layout.appBarHeight }, px: { xs: 2, md: 4 } }}>
          {!desktop && <IconButton color="inherit" edge="start" onClick={() => setMobileOpen(true)} aria-label="Մենյու"><MenuIcon /></IconButton>}
          <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 2 }}>
            <Logo />
            <Box sx={{ width: '1px', alignSelf: 'stretch', my: 1.5, bgcolor: 'common.white' }} />
            <Box sx={{ minWidth: 0, lineHeight: 1.5 }}>
              <Typography noWrap sx={{ fontWeight: 700, fontSize: { xs: '0.875rem', sm: '1rem' }, lineHeight: 1.5 }}>Ռիսկերի վերլուծության մոդուլ</Typography>
              <Typography noWrap sx={{ fontSize: '0.875rem', lineHeight: 1.5, display: { xs: 'none', sm: 'block' } }}>Կոռուպցիայի կանխարգելման հանձնաժողով · նախատիպ</Typography>
            </Box>
          </Box>
          {outages > 0 && <Chip size="small" color="warning" label={`${outages} աղբյուր անհասանելի`} onClick={() => (window.location.hash = '/external')} />}
          <Box sx={{ textAlign: 'right', display: { xs: 'none', sm: 'block' } }}>
            <Typography sx={{ fontWeight: 600, lineHeight: 1.4 }}>{me.name}</Typography>
            <Typography variant="body2" sx={{ lineHeight: 1.4 }}>{roleLabels(me.roles)}</Typography>
          </Box>
          <Button variant="outlined" onClick={() => update({ session: null })} startIcon={<LogoutIcon fontSize="small" />} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Ելք</Button>
          <Tooltip title="Ելք"><IconButton color="inherit" onClick={() => update({ session: null })} sx={{ display: { sm: 'none' } }}><LogoutIcon /></IconButton></Tooltip>
          <Tooltip title="Վերականգնել նախնական վիճակը"><IconButton color="inherit" onClick={() => setConfirmReset(true)}><RestartAltIcon /></IconButton></Tooltip>
        </Toolbar>
      </AppBar>
      <Drawer variant={desktop ? 'permanent' : 'temporary'} open={desktop || mobileOpen} onClose={() => setMobileOpen(false)}
        sx={{ width: layout.drawerWidth, flexShrink: 0, '& .MuiDrawer-paper': { width: layout.drawerWidth, boxSizing: 'border-box' } }}>
        {drawer}
      </Drawer>
      <Box component="main" sx={{ flex: 1, minWidth: 0, p: { xs: 2, md: layout.pagePadding } }}>
        <Toolbar sx={{ minHeight: { xs: layout.appBarHeight } }} />
        <Box sx={{ maxWidth: layout.contentMaxWidth, mx: 'auto' }}>
          {allowed ? el : <Typography color="text.secondary">Ձեր դերերը («{roleLabels(state.roles)}») այս էջի հասանելիություն չեն տալիս։</Typography>}
        </Box>
      </Box>
      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)}>
        <DialogTitle>Վերականգնել նախնական վիճակը</DialogTitle>
        <DialogContent>
          <DialogContentText>Կջնջվեն մոդուլում պահված բոլոր փոփոխությունները՝ փոփոխականների արժեքները, կանոնների կարգավորումները և կառուցիչի կանոնները, ճշգրտումները, ձեռքով նշումները և եզրակացությունները։ EPD-ի mock տվյալները չեն փոխվում։</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmReset(false)}>Չեղարկել</Button>
          <Button color="error" onClick={() => { reset(); setConfirmReset(false); }}>Վերականգնել</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
