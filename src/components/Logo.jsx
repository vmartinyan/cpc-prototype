import { Box } from '@mui/material';

/**
 * Մոդուլի լոգոն (Henaket Header-ի «Logo» տեղը). վահան (կոռուպցիայի կանխարգելում) և խոշորացույց (ռիսկերի վերլուծություն)։
 * Գծված է ընթացիկ գույնով (currentColor), header-ում՝ սպիտակ
 */
export default function Logo({ size = 44, title = 'ԿԿՀ ռիսկերի վերլուծության մոդուլ' }) {
  return (
    <Box component="svg" viewBox="0 0 48 48" role="img" aria-label={title} sx={{ width: size, height: size, flexShrink: 0, display: 'block' }}>
      <title>{title}</title>
      {/* վահան */}
      <path d="M24 3.5 40.5 9.5V22c0 10.4-7 18.6-16.5 22.5C14.5 40.6 7.5 32.4 7.5 22V9.5Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      {/* խոշորացույց՝ ներսում աճող սյուներով (վերլուծություն) */}
      <circle cx="22" cy="21.5" r="8" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M27.8 27.3 33.5 33" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M18.5 25v-2.5M22 25v-5M25.5 25v-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </Box>
  );
}
