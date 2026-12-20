import { Alert, Button } from '@mui/material';
import { useStore } from '../engine/store.js';
import { listWarnings, penaltyRulesText } from '../engine/listWarnings.js';
import { navigate } from './common.jsx';

/** Ցանկի նախազգուշացումներ. արժեք չունեցող համակարգային փոփոխականներ և մուտքագրված չլինող տույժեր, որոնցից կախված կանոններ կան */
export default function ListWarnings({ direction }) {
  const { state } = useStore();
  const { unvalued, penaltyRules } = listWarnings(state, direction);
  return (
    <>
      {unvalued.map((v) => (
        <Alert key={v.key} severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => navigate('/variables')}>Փոփոխականներ</Button>}>
          {v.rules.join(', ')} {v.rules.length > 1 ? 'կանոններում' : 'կանոնում'} օգտագործված համակարգային փոփոխականը («{v.label}», var.{v.key}) արժեք չունի.
          առանց արժեքի կանոնը ճիշտ չի աշխատում։ Արժեքը մուտքագրվում է «Փոփոխականներ» էջում։
        </Alert>
      ))}
      {penaltyRules.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => navigate('/files/penalties')}>Տույժեր</Button>}>
          {penaltyRulesText(penaltyRules)} Տույժերը մուտքագրվում կամ ներմուծվում են «Արտաքին ֆայլեր → Տույժեր» էջում։
        </Alert>
      )}
    </>
  );
}
