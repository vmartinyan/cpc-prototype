/** Կանոնի նախադիտում պահված փաստաթղթի վրա՝ առանց պահպանելու (կանոնի խմբագրման էջ) */
import { useState } from 'react';
import { Autocomplete, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useStore } from '../engine/store.js';
import { findDocuments, previewRule } from '../engine/rulePreview.js';
import { RuleOutcome, Section } from './common.jsx';

/** Տեքստերը՝ ըստ ուղղության (կուսակցություններում՝ ըստ մակարդակի) */
const TEXT = {
  declarations: { on: 'հայտարարագրի', label: 'Հայտարարագիր (անուն, ՀԾՀ, ID)', hint: 'Գրեք անունը, ՀԾՀ-ն կամ ID-ն' },
  gifts: { on: 'ձևաթղթի', label: 'Նվերի ձևաթուղթ (ստացող, նվեր, ID)', hint: 'Գրեք ստացողը, նվերը կամ ID-ն' },
  integrity: { on: 'հարցաթերթիկի', label: 'Հարցաթերթիկ (թեկնածու, ՀԾՀ, ID)', hint: 'Գրեք անունը, ՀԾՀ-ն կամ ID-ն' },
  person: { on: 'վճարողի', label: 'Վճարող (անուն, ՀԾՀ)', hint: 'Գրեք անունը կամ ՀԾՀ-ն' },
  report: { on: 'հաշվետվության', label: 'Կուսակցության հաշվետվություն (անվանում, ID)', hint: 'Գրեք կուսակցության անվանումը կամ ID-ն' },
};

/** @param ready պայմանը լրացված է և սխալ չունի */
export default function RulePreviewSection({ direction, level, id, title, expression, ready }) {
  const { state, results } = useStore();
  const [q, setQ] = useState('');
  const [doc, setDoc] = useState(null);
  const [scopes, setScopes] = useState([]);
  const text = TEXT[direction === 'parties' ? level : direction];
  return (
    <Section title="Նախադիտում">
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        Կանոնը գնահատվում է ընտրված {text.on} վրա ընթացիկ կանոններով և փոփոխականներով, առանց պահպանելու. ցուցադրվում են արդյունքը և բացատրությունը։
      </Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 2, alignItems: { md: 'center' } }}>
        <Autocomplete
          size="small"
          options={findDocuments(results, direction, level, q)}
          value={doc}
          onChange={(e, v) => { setDoc(v); setScopes([]); }}
          inputValue={q}
          onInputChange={(e, v) => setQ(v)}
          filterOptions={(x) => x}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          getOptionLabel={(d) => d.label}
          getOptionKey={(d) => d.id}
          noOptionsText={q.trim().length < 2 ? text.hint : 'Չի գտնվել'}
          sx={{ flex: 1, minWidth: 280 }}
          renderInput={(params) => <TextField {...params} label={text.label} />}
        />
        <Button variant="outlined" disabled={!doc || !ready} onClick={() => setScopes(previewRule(state, { direction, level, id, title, expression, unitId: doc.id }))}>Նախադիտել</Button>
      </Stack>
      {scopes.map((s) => (
        <Box key={s.key} sx={{ mb: 2 }}>
          <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{s.label}</Typography>
          <RuleOutcome result={s.result} />
        </Box>
      ))}
    </Section>
  );
}
