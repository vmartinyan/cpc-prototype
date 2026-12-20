import { useEffect, useState } from 'react';
import {
  AppBar, Box, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Typography,
  ListSubheader, useMediaQuery, Chip, Tooltip, Button, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Collapse, Link,
} from '@mui/material';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useTheme } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import LogoutIcon from '@mui/icons-material/Logout';
import LoginPage from './pages/Login.jsx';
import { YesEmNotice } from './components/YesEm.jsx';
import { layout, henaket } from './theme/tokens.js';
import { useStore, roleLabels, can } from './engine/store.js';
import { NAVIGATION, navAllowed, navChildActive, navChildSelected, navSelected } from './layout/navigation.js';
import HomePage from './pages/Home.jsx';
import NotFoundPage from './pages/NotFound.jsx';
import SettingsPage from './pages/Settings.jsx';
import LogsPage from './pages/Logs.jsx';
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
    case undefined: return { el: <HomePage />, perm: null };
    case 'dashboard': return { el: <Dashboard />, perm: 'dashboard' };
    case 'settings': return { el: <SettingsPage />, perm: null };
    case 'logs': return { el: <LogsPage />, perm: 'users' };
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
      return { el: <NotFoundPage />, perm: null };
    case 'users': return { el: <UsersPage />, perm: 'users' };
    default: return { el: <NotFoundPage />, perm: null };
  }
}

function NavItem({ item, path, open, onToggle, go }) {
  const active = !!item.children && navChildActive(item, path);
  const expanded = !!item.children && (active || open);
  return (
    <Box>
      <ListItemButton
        selected={!item.children && navSelected(item, path)}
        className={active ? 'nav-active' : undefined}
        onClick={() => (item.children ? !active && onToggle() : go(item.path))}
      >
        <ListItemIcon sx={{ minWidth: 36, color: 'text.primary' }}><item.icon fontSize="small" /></ListItemIcon>
        <ListItemText primary={item.label} />
        {item.children && (expanded ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />)}
      </ListItemButton>
      {item.children && (
        <Collapse in={expanded} timeout="auto" unmountOnExit>
          {item.children.map((c) => (
            <ListItemButton key={c.path} selected={navChildSelected(item, c, path)} onClick={() => go(c.path)} className="nav-sub" sx={{ pl: 6.5 }}>
              <ListItemText primary={c.label} />
            </ListItemButton>
          ))}
        </Collapse>
      )}
    </Box>
  );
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

  const go = (p) => { window.location.hash = p; setMobileOpen(false); };
  // դուրս գալուց հետո նոր մուտքը սկսվում է գլխավոր էջից
  const logout = () => { update({ session: null }); window.location.hash = '/'; };
  // միայն օգտատիրոջ իրավունքներով հասանելի կետերը
  const groups = NAVIGATION
    .map((g) => ({ ...g, items: g.items.filter((item) => navAllowed(item, (p) => can(state.roles, p))) }))
    .filter((g) => g.items.length > 0);

  const drawer = (
    <Box>
      <Toolbar sx={{ minHeight: { xs: layout.appBarHeight } }} />
      <List disablePadding sx={leftMenuSx} component="nav" aria-label="Հիմնական մենյու">
        {groups.map((g, gi) => (
          <Box key={g.group || gi} sx={g.group ? undefined : { pt: gi ? 3 : 2, '& > div:first-of-type > .MuiListItemButton-root': { borderTop: `1px solid ${henaket.text[400]}` } }}>
            {g.group && <ListSubheader disableSticky sx={{ bgcolor: 'transparent', lineHeight: '20px', pt: gi ? 3 : 2, pb: 1, px: 2 }}>{g.group}</ListSubheader>}
            {g.items.map((item) => (
              <NavItem key={item.path} item={item} path={path} open={!!openNav[item.path]} go={go}
                onToggle={() => setOpenNav((o) => ({ ...o, [item.path]: !o[item.path] }))} />
            ))}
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
            <Typography sx={{ fontWeight: 600, lineHeight: 1.4 }}>
              <Link component="button" color="inherit" underline="hover" title="Կարգավորումներ" onClick={() => go('/settings')} sx={{ font: 'inherit' }}>{me.name}</Link>
            </Typography>
            <Typography variant="body2" sx={{ lineHeight: 1.4 }}>{roleLabels(me.roles)}</Typography>
          </Box>
          {/* նեղ էկրանին անունը չի երևում. նույն էջը բացվում է պատկերակով */}
          <Tooltip title="Կարգավորումներ">
            <IconButton color="inherit" aria-label="Կարգավորումներ" onClick={() => go('/settings')} sx={{ display: { sm: 'none' } }}><AccountCircleOutlinedIcon /></IconButton>
          </Tooltip>
          <Button variant="outlined" onClick={logout} startIcon={<LogoutIcon fontSize="small" />} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>Ելք</Button>
          <Tooltip title="Ելք"><IconButton color="inherit" aria-label="Ելք" onClick={logout} sx={{ display: { sm: 'none' } }}><LogoutIcon /></IconButton></Tooltip>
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
