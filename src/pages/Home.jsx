import { Box, Card, CardActionArea, Chip, Stack, Typography } from '@mui/material';
import { useStore, ROLES, can, roleOrder } from '../engine/store.js';
import { NAVIGATION, navAllowed } from '../layout/navigation.js';
import { navigate } from '../components/common.jsx';

/** Ենթակետեր ունեցող բաժինը բացվում է առաջին ենթակետով */
const target = (item) => item.children?.[0]?.path ?? item.path;

/**
 * Գլխավոր էջը՝ մուտքից հետո. ողջույն, օգտատիրոջ դերերը և նրան հասանելի բաժինները՝ նպատակով և գործառույթներով։
 * Հասանելի է բոլոր օգտատերերին՝ անկախ դերերից։
 */
export default function HomePage() {
  const { state } = useStore();
  const me = state.users.find((u) => u.id === state.session?.userId);
  const groups = NAVIGATION
    .map((g) => ({ ...g, items: g.items.filter((i) => i.description && navAllowed(i, (p) => can(state.roles, p))) }))
    .filter((g) => g.items.length > 0);

  return (
    <Box>
      <Typography variant="h5" component="h1">Բարի գալուստ, {me?.name}</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography color="text.secondary">{state.roles.length > 1 ? 'Ձեր դերերը՝' : 'Ձեր դերը՝'}</Typography>
        {roleOrder(state.roles).map((r) => <Chip key={r} label={ROLES[r]} />)}
      </Stack>
      <Typography sx={{ mt: 3, maxWidth: 900 }}>
        Ռիսկերի վերլուծության մոդուլը գնահատում է հանձնաժողովի էլեկտրոնային համակարգից ստացվող հայտարարագրերը,
        կուսակցությունների հաշվետվությունները, նվերների ձևաթղթերը և բարեվարքության հարցաթերթիկները՝ հանձնաժողովի
        սահմանած կանոններով, և պահում է գնահատման արդյունքները։
      </Typography>
      {groups.length === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 3 }}>Ձեր դերերը համակարգի բաժինների հասանելիություն չեն տալիս. դիմեք ադմինիստրատորին։</Typography>
      ) : (
        <Typography color="text.secondary" sx={{ mt: 1 }}>Ստորև ձեզ հասանելի բաժիններն են։</Typography>
      )}
      {groups.map((g) => (
        <Box key={g.group} component="section" sx={{ mt: 4 }}>
          <Typography variant="h6" component="h2" sx={{ mb: 2 }}>{g.group}</Typography>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' } }}>
            {g.items.map((item) => (
              <Card key={item.path} variant="outlined">
                <CardActionArea onClick={() => navigate(target(item))} sx={{ p: 2.5, height: '100%', display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start', gap: 2 }}>
                  <item.icon color="primary" />
                  <Box>
                    <Typography component="h3" sx={{ fontWeight: 600 }}>{item.label}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{item.description}</Typography>
                  </Box>
                </CardActionArea>
              </Card>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
