/**
 * ԴԻԶԱՅՆԻ ՏՈԿԵՆՆԵՐ — միակ տեղը, որտեղ սահմանվում են գույները, տառատեսակները,
 * հեռավորությունները, կլորացումները և բաղադրիչների ոճերը։
 *
 * Արժեքները վերցված են «Henaket» պետական դիզայն համակարգից (Figma, v 1.2.3).
 * ոճերի (styles) անունները նշված են մեկնաբանություններում։ Բաղադրիչներում գույներ/չափեր
 * ուղղակիորեն գրված չեն, նրանք օգտագործում են MUI թեման (theme.js), որը կառուցվում է այս տոկեններից։
 */

/** Henaket-ի palette (Primary Colors, Text Color, System Message Color, Link Colors ...) */
export const henaket = {
  blue: { 100: '#F0F4F9', 200: '#DDE5EE', 300: '#CBD6E3', 400: '#B8C6D8', 500: '#A5B7CD', 600: '#8099B8', 700: '#5A7AA2', 800: '#355C8C', 900: '#2A4A70', 1000: '#203754' },
  green: { 200: '#EEF8F7', 400: '#CCE9E8', 700: '#78C5C1', 800: '#56B7B2', 900: '#45928E', 1000: '#346E6B' },
  grey: { 100: '#C1C0C0', 500: '#868585', 700: '#4B4A4A', 800: '#2D2C2C' },
  text: { 100: '#FFFFFF', 200: '#F5F5F5', 300: '#DCDCDC', 400: '#BFBFBF', 500: '#999999', 600: '#747474', 700: '#454545', 800: '#1A1A1A' },
  success: '#358000', successLight: '#EEFFE2',
  warning: '#FEBB30', warningLight: '#FFEECC',
  error: '#CC0000', errorLight: '#FFE0E0',
  info: '#1B86C3', infoLight: '#E2F2FB',
  link: '#004D99', linkActive: '#000040', linkVisited: '#800080',
  focus: '#BD13B8', // Focus Color/Focus
  backgroundAlt: '#F5F5F5', // Background Colors/Background Alternative
  backdrop: 'rgba(0, 0, 0, 0.75)', // Background Colors/Background Modal
};

export const colors = {
  primary: { main: henaket.blue[800], light: henaket.blue[700], dark: henaket.blue[900], contrastText: '#FFFFFF' },
  secondary: { main: henaket.green[900], light: henaket.green[700], dark: henaket.green[1000], contrastText: '#FFFFFF' },
  error: { main: henaket.error, light: henaket.errorLight, dark: '#990000', contrastText: '#FFFFFF' },
  // Henaket-ի դեղինը (#FEBB30) տեքստի համար բավարար կոնտրաստ չունի. տեքստը՝ dark-ով, ֆոնը՝ main/light-ով
  warning: { main: henaket.warning, light: henaket.warningLight, dark: '#8A5A00', contrastText: henaket.text[800] },
  success: { main: henaket.success, light: henaket.successLight, dark: '#245800', contrastText: '#FFFFFF' },
  info: { main: henaket.info, light: henaket.infoLight, dark: '#135F8A', contrastText: '#FFFFFF' },
  background: { default: '#FFFFFF', paper: '#FFFFFF' },
  text: { primary: henaket.text[800], secondary: henaket.text[700], disabled: henaket.text[500] },
  divider: henaket.text[300],
  appBar: henaket.blue[800],
  sidebar: '#FFFFFF',
};

/** Գծապատկերների գույներ (վահանակ). Henaket Data Visualization Colors */
export const chartColors = {
  series: [henaket.blue[800], '#15B094', '#FF6A38', '#8F2B8F'],
  risky: colors.error.main,
  notRisky: henaket.blue[300],
};

const heading = (fontSize, lineHeight, fontWeight = 600) => ({ fontSize: `${fontSize / 16}rem`, lineHeight: lineHeight / fontSize, fontWeight });

export const typography = {
  // Noto Sans Armenian — Henaket-ի հիմնական տառատեսակը (ներառված է նախատիպի մեջ, աշխատում է առանց ինտերնետի)
  fontFamily: '"Noto Sans Armenian", "Segoe UI", Roboto, Arial, sans-serif',
  fontSize: 14,
  h1: heading(40, 64, 700), // Heading 1
  h2: heading(30, 40), // Heading 2
  h3: heading(24, 32), // Heading 3
  h4: heading(30, 40), // էջի մեծ վերնագիր
  h5: heading(24, 32), // էջի վերնագիր (PageHeader)
  h6: heading(20, 32), // բաժնի վերնագիր (Section)
  subtitle1: heading(16, 24), // Heading 5 / Semibold Body Text
  subtitle2: heading(14, 24), // Small Semibold Body Text
  body1: { fontSize: '1rem', lineHeight: 1.5 }, // Body Text 16/24
  body2: { fontSize: '0.875rem', lineHeight: 1.6 }, // Small Body Text 14/24
  caption: { fontSize: '0.8125rem', lineHeight: 1.4 },
  overline: { fontSize: '0.8125rem', lineHeight: 1.25, letterSpacing: '1px' }, // Subheading 13/16
  button: { textTransform: 'none', fontWeight: 400, fontSize: '0.875rem', lineHeight: 1.715 }, // Button Text 14/24
  monoFamily: '"Cascadia Mono", Consolas, "Courier New", monospace',
};

export const spacingUnit = 8; // MUI spacing(1) = 8px (Henaket-ի հեռավորությունները 8-ի բազմապատիկներ են)

/** Henaket Corners. 4px՝ ինտերակտիվ տարրեր (կոճակ, դաշտ), 0՝ ոչ ինտերակտիվ (քարտ, աղյուսակ, պատուհան) */
export const shape = { borderRadius: 4 };

/** Henaket Shadows */
export const shadows = {
  card: '0 2px 4px rgba(0, 0, 0, 0.05)',
  cardHover: '0 2px 8px rgba(0, 0, 0, 0.15)',
  overflowMenu: '0 4px 8px rgba(0, 0, 0, 0.3)',
  modal: '0 8px 16px rgba(0, 0, 0, 0.3)',
};

export const layout = {
  drawerWidth: 264,
  appBarHeight: 72,
  contentMaxWidth: 1440,
  pagePadding: 3, // spacing միավորներով
};

const focusRing = { outline: `3px solid ${henaket.focus}`, outlineOffset: 2 };

/** Henaket Status Badges՝ Positive, Neutral, Warning, Negative. ֆոնի և պատկերակի գույները */
const STATUS_BADGE = {
  success: { bg: henaket.successLight, icon: henaket.success },
  info: { bg: henaket.infoLight, icon: henaket.info },
  warning: { bg: henaket.warningLight, icon: '#8A5A00' },
  error: { bg: henaket.errorLight, icon: henaket.error },
};

/** Կարգավիճակի նշան. բաց ֆոն, մուգ թավ տեքստ, ուղիղ անկյուններ, առանց եզրագծի և կետի */
const statusBadge = (color) => ({
  backgroundColor: STATUS_BADGE[color].bg, color: henaket.text[800], border: 0, borderRadius: 0, fontWeight: 700, fontSize: typography.body2.fontSize,
  '& .MuiChip-label': { paddingLeft: 4, paddingRight: 4 },
  '& .MuiChip-icon': { color: STATUS_BADGE[color].icon, marginLeft: 4, marginRight: 0 },
});

/** Բաղադրիչների ոճերի ճշգրտումներ (MUI components overrides)՝ ըստ Henaket-ի բաղադրիչների */
export const componentOverrides = {
  MuiCssBaseline: {
    styleOverrides: {
      body: { color: henaket.text[800] },
      // Henaket-ի ֆոկուսի շրջանակ (Focus Color)
      // ֆոկուսի շրջանակ՝ ստեղնաշարով ընտրված տարրերի համար. մուտքագրման դաշտերը (նաև կառուցիչի պայմանի խմբագրիչը)՝ Material UI-ի ստանդարտ ֆոկուսով (կապույտ եզրագիծ)
      '*:focus-visible:not([tabindex="-1"]):not(.MuiInputBase-input):not([contenteditable="true"])': focusRing,
    },
  },

  // Քարտեր/բաժիններ. ուղիղ անկյուններ, բարակ եզրագիծ, Cards ստվեր
  MuiPaper: {
    defaultProps: { elevation: 0 },
    styleOverrides: {
      root: { border: `1px solid ${henaket.text[300]}`, borderRadius: 0, boxShadow: shadows.card },
    },
  },
  MuiAppBar: { styleOverrides: { root: { backgroundColor: colors.appBar, border: 'none', boxShadow: 'none', borderRadius: 0 } } },
  MuiDrawer: { styleOverrides: { paper: { backgroundColor: colors.sidebar, borderRadius: 0, boxShadow: 'none', borderTop: 'none', borderBottom: 'none', borderLeft: 'none', borderRight: `1px solid ${henaket.text[400]}` } } },
  MuiMenu: { styleOverrides: { paper: { boxShadow: shadows.overflowMenu, border: `1px solid ${henaket.text[400]}`, borderRadius: 0 } } },
  MuiPopover: { styleOverrides: { paper: { boxShadow: shadows.overflowMenu, borderRadius: 0 } } },
  // Ընտրիչ. կոճակների հուշումները՝ հայերեն
  MuiAutocomplete: {
    defaultProps: { clearText: 'Մաքրել', openText: 'Բացել', closeText: 'Փակել', noOptionsText: 'Ընտրանքներ չկան', loadingText: 'Բեռնվում է…' },
    styleOverrides: { paper: { boxShadow: shadows.overflowMenu, borderRadius: 0 } },
  },

  // Կոճակներ (Buttons). Primary՝ կապույտ + 2px եզրագիծ, Secondary՝ բաց կապույտ, text՝ հղման տեսքով
  MuiButtonBase: { defaultProps: { disableRipple: true } },
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: {
        borderRadius: 4, minHeight: 40, padding: '6px 16px', borderWidth: 2, borderStyle: 'solid', borderColor: 'transparent',
        '&:focus-visible': focusRing,
        '&.Mui-disabled': { opacity: 0.5 },
      },
      sizeSmall: { minHeight: 32, padding: '2px 12px' },
      sizeLarge: { minHeight: 48, padding: '10px 16px', fontSize: '1rem', fontWeight: 700 },
      contained: ({ ownerState, theme }) => {
        const c = ownerState.color && ownerState.color !== 'inherit' ? ownerState.color : 'primary';
        const border = { primary: henaket.blue[600], error: '#8A0000', success: '#0F420F', warning: '#B27A00', info: henaket.blue[600], secondary: henaket.green[1000] }[c];
        return { borderColor: border || theme.palette[c]?.dark, '&:hover': { backgroundColor: theme.palette[c]?.dark } };
      },
      outlined: ({ ownerState }) => {
        const c = ownerState.color && ownerState.color !== 'inherit' ? ownerState.color : 'primary';
        if (c === 'primary') {
          return {
            borderWidth: 2, backgroundColor: henaket.blue[200], borderColor: henaket.blue[700], color: henaket.text[800],
            '&:hover': { backgroundColor: henaket.blue[300], borderColor: henaket.blue[800] },
          };
        }
        return { borderWidth: 2, '&:hover': { borderWidth: 2 } };
      },
      text: ({ ownerState }) => (ownerState.color === 'primary' || !ownerState.color
        ? { color: henaket.link, textDecoration: 'underline', textUnderlineOffset: 3, paddingLeft: 8, paddingRight: 8, '&:hover': { backgroundColor: 'transparent', color: henaket.linkActive, textDecorationThickness: 2 } }
        : { textDecoration: 'underline', textUnderlineOffset: 3, '&:hover': { backgroundColor: 'transparent', textDecorationThickness: 2 } }),
    },
  },
  MuiIconButton: { styleOverrides: { root: { borderRadius: 4, '&:focus-visible': focusRing } } },
  MuiToggleButton: {
    styleOverrides: {
      root: {
        textTransform: 'none', color: henaket.text[800], borderColor: henaket.text[400], borderRadius: 4, padding: '4px 12px',
        '&.Mui-selected': { backgroundColor: henaket.blue[800], color: '#FFFFFF', '&:hover': { backgroundColor: henaket.blue[900] } },
      },
    },
  },
  MuiLink: { defaultProps: { underline: 'always' }, styleOverrides: { root: { color: henaket.link, textUnderlineOffset: 3, '&:hover': { color: henaket.linkActive, textDecorationThickness: 2 } } } },

  // Մուտքագրման դաշտեր (Input Fields). սպիտակ ֆոն, 1px մուգ եզրագիծ, 4px կլորացում, սխալի դեպքում՝ 2px կարմիր. ֆոկուսը՝ Material UI-ի ստանդարտ
  MuiOutlinedInput: {
    styleOverrides: {
      root: {
        borderRadius: 4, backgroundColor: '#FFFFFF',
        '& .MuiOutlinedInput-notchedOutline': { borderColor: henaket.grey[800] },
        '&:hover:not(.Mui-focused):not(.Mui-error):not(.Mui-disabled) .MuiOutlinedInput-notchedOutline': { borderColor: henaket.text[800] },
        '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: henaket.error, borderWidth: 2 },
        '&.Mui-disabled': { backgroundColor: henaket.backgroundAlt },
      },
    },
  },
  MuiInputLabel: { styleOverrides: { root: { color: henaket.text[700] } } },
  MuiFormLabel: { styleOverrides: { root: { color: henaket.text[800], fontWeight: 600 } } },
  MuiFormHelperText: { styleOverrides: { root: { color: henaket.grey[700], marginLeft: 0, '&.Mui-error': { color: henaket.error, fontWeight: 600 } } } },
  MuiCheckbox: { styleOverrides: { root: { color: henaket.text[800], '&.Mui-checked': { color: henaket.blue[800] } } } },
  MuiRadio: { styleOverrides: { root: { color: henaket.text[800], '&.Mui-checked': { color: henaket.blue[800] } } } },
  MuiSwitch: {
    styleOverrides: {
      switchBase: { '&.Mui-checked': { color: '#FFFFFF', '& + .MuiSwitch-track': { backgroundColor: henaket.blue[800], opacity: 1 } } },
      track: { backgroundColor: henaket.text[600], opacity: 1 },
    },
  },

  // Tags. 4px կլորացում, կապույտ ֆոն կամ բարակ եզրագիծ. Status Badges (գունավոր տարբերակները)՝ statusBadge
  MuiChip: {
    styleOverrides: {
      root: { borderRadius: 4, fontWeight: 600 },
      filled: ({ ownerState }) => {
        const c = ownerState.color || 'default';
        if (c in STATUS_BADGE) return statusBadge(c);
        const map = {
          default: { bg: henaket.blue[300], fg: henaket.text[800], hover: henaket.blue[400] },
          primary: { bg: henaket.blue[800], fg: '#FFFFFF', hover: henaket.blue[900] },
        }[c];
        if (!map) return {};
        return {
          backgroundColor: map.bg, color: map.fg,
          '& .MuiChip-icon': { color: map.fg },
          '& .MuiChip-deleteIcon': { color: map.fg, opacity: 0.7 },
          '&.MuiChip-clickable:hover': { backgroundColor: map.hover },
        };
      },
      // Henaket-ում գունավոր եզրագծով նշան չկա. գունավորը միշտ Status Badge է
      outlined: ({ ownerState }) => {
        const c = ownerState.color || 'default';
        if (c in STATUS_BADGE) return statusBadge(c);
        return c === 'default' ? { borderColor: henaket.blue[400] } : {};
      },
    },
  },
  MuiBadge: { styleOverrides: { badge: { borderRadius: 4, fontWeight: 700 } } },

  // Աղյուսակներ (Tables). մոխրագույն վերնագիր, բարակ տողային գծեր
  MuiTableCell: {
    styleOverrides: {
      root: { borderColor: henaket.text[300], color: henaket.text[800] },
      head: { fontWeight: 600, backgroundColor: henaket.backgroundAlt, color: henaket.text[800], borderBottom: `1px solid ${henaket.text[400]}` },
      sizeMedium: { padding: '12px 16px' },
      sizeSmall: { padding: '6px 12px' },
    },
  },
  MuiTableRow: { styleOverrides: { root: { '&.MuiTableRow-hover:hover': { backgroundColor: henaket.blue[100] } } } },
  MuiTablePagination: {
    defaultProps: {
      getItemAriaLabel: (type) => ({ first: 'Առաջին էջ', last: 'Վերջին էջ', next: 'Հաջորդ էջ', previous: 'Նախորդ էջ' })[type],
    },
    styleOverrides: { root: { borderTop: `1px solid ${henaket.text[300]}` } },
  },

  // Ծանուցումներ (Alerts). ձախ կողմում 4px գույնի շերտ, բաց ֆոն, մուգ տեքստ, ուղիղ անկյուններ
  MuiAlert: {
    styleOverrides: {
      root: ({ ownerState }) => {
        const c = { error: henaket.error, warning: henaket.warning, success: henaket.success, info: henaket.info }[ownerState.severity || 'success'];
        return { borderRadius: 0, borderLeft: `4px solid ${c}`, color: henaket.text[800], '& .MuiAlert-icon': { color: ownerState.severity === 'warning' ? '#8A5A00' : c } };
      },
      standardError: { backgroundColor: henaket.errorLight },
      standardWarning: { backgroundColor: henaket.warningLight },
      standardSuccess: { backgroundColor: henaket.successLight },
      standardInfo: { backgroundColor: henaket.infoLight },
      message: { fontSize: '0.875rem' },
    },
  },

  // Մոդալ պատուհան (Modal Window). ուղիղ անկյուններ, Modal ստվեր, մուգ ֆոն
  MuiDialog: { styleOverrides: { paper: { borderRadius: 0, border: 'none', boxShadow: shadows.modal } } },
  MuiBackdrop: { styleOverrides: { root: { '&:not(.MuiBackdrop-invisible)': { backgroundColor: henaket.backdrop } } } },
  MuiDialogTitle: { styleOverrides: { root: { fontSize: '1.5rem', lineHeight: 1.333, fontWeight: 600, padding: '24px 24px 12px' } } },
  MuiDialogContent: { styleOverrides: { root: { padding: '8px 24px' } } },
  MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px 24px', gap: 8, '& > :not(style) ~ :not(style)': { marginLeft: 0 } } } },

  // Ակորդեոն (Accordions). ուղիղ անկյուններ, բարակ եզրագիծ
  MuiAccordion: { defaultProps: { disableGutters: true }, styleOverrides: { root: { borderRadius: 0, '&:first-of-type, &:last-of-type': { borderRadius: 0 }, '&:before': { display: 'none' } } } },
  MuiAccordionSummary: { styleOverrides: { root: { '&:hover': { backgroundColor: henaket.blue[100] } } } },

  // Ներդիրներ (Tabs). ընտրվածը՝ թավ տեքստ + կապույտ ընդգծում (ինչպես Header-ի մենյուում)
  MuiTabs: { styleOverrides: { root: { borderBottom: `1px solid ${henaket.text[600]}`, minHeight: 44 }, indicator: { height: 4, backgroundColor: henaket.blue[800] } } },
  MuiTab: {
    styleOverrides: {
      root: {
        textTransform: 'none', fontSize: '1rem', fontWeight: 400, color: henaket.text[800], minHeight: 44, padding: '8px 16px',
        '&.Mui-selected': { color: henaket.text[800], fontWeight: 600 },
        '&:hover': { backgroundColor: henaket.backgroundAlt },
      },
    },
  },

  MuiTooltip: { styleOverrides: { tooltip: { fontSize: '0.8125rem', backgroundColor: henaket.text[800], borderRadius: 4, padding: '6px 10px' }, arrow: { color: henaket.text[800] } } },
  MuiLinearProgress: { styleOverrides: { root: { backgroundColor: henaket.blue[200] } } },
  MuiDivider: { styleOverrides: { root: { borderColor: henaket.text[300] } } },
  MuiListSubheader: { styleOverrides: { root: { fontSize: '0.875rem', color: henaket.text[700], fontWeight: 600 } } },
};
