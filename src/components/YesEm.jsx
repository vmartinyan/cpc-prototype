/** ԵՍ ԵՄ-ի տարրերը մուտքի համար՝ «Henaket» Figma ֆայլի «Flows» էջի «Redirection» հատվածով (NFR-05, NFR-11) */
import { Box, Divider, IconButton, Paper, Snackbar, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloseIcon from '@mui/icons-material/Close';

/** ԵՍ ԵՄ-ի լոգոն և անվանումը (Henaket, «Flows») */
export function YesEmBrand() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <Box component="svg" viewBox="0 0 89 17" role="img" aria-label="ԵՍ ԵՄ" sx={{ width: 89, height: 17, flexShrink: 0, fill: '#004FA3' }}>
        <path d="M38.9188 12.0133C37.1718 12.6736 34.5348 13.1171 32.1938 13.138H31.9998C26.8966 13.138 25.0837 12.4201 25.0837 8.37286L25.0717 4.32337V4.29421H22.1089L22.1216 8.37585C22.1216 11.2879 22.9637 13.2824 24.6964 14.4781C26.1692 15.4967 28.2571 15.9686 31.4656 16.0157V16.0202H31.9968L31.999 16.0179C32.8673 16.0179 35.92 15.9499 38.9173 15.0584V15.7741H41.8801V4.29346H38.9173V12.0133H38.9188Z" />
        <path d="M46.9794 0H44.0166V8.37418L44.0271 8.89018H44.0338C44.132 11.5936 45.0137 13.4482 46.7337 14.5669C48.2028 15.5234 50.2509 15.9684 53.3688 16.0125V16.0185H53.9052C54.7735 16.0185 57.8262 15.9504 60.8235 15.059V15.7747H63.7864V8.26724H60.8235V12.0154C59.0765 12.6757 56.4396 13.1192 54.0985 13.1401H53.9045C48.8013 13.1401 46.9899 12.4199 46.9899 8.37493L46.9794 7.17242H64.2845V4.29328H46.9794V0.000747703V0Z" />
        <path d="M2.96284 0H0V8.37418L0.010488 8.89018H0.0202268C0.116116 11.5936 1.0001 13.4482 2.72237 14.5669C4.19143 15.5234 6.23957 15.9684 9.35748 16.0125V16.0185H9.88862C10.7554 16.0185 13.8081 15.9504 16.8069 15.059V15.7747H19.7697V8.26724H16.8069V12.0154C15.0599 12.6757 12.423 13.1192 10.0812 13.1401H9.88862C4.78549 13.1401 2.97258 12.4199 2.97258 8.37493L2.96284 7.17242H20.2679V4.29328H2.96284V0.000747703V0Z" />
        <path d="M82.947 0V12.0169C81.2 12.6772 78.563 13.1177 76.222 13.1416H76.0317C70.9286 13.1416 69.1156 12.4214 69.1156 8.37418L69.1037 4.32469V4.29553H66.1431L66.1536 8.37718C66.1536 11.2892 66.9956 13.2837 68.7268 14.4795C70.2004 15.4958 72.2912 15.9699 75.4975 16.0133V16.0192H76.0287C76.8932 16.0192 79.9437 15.9482 82.9462 15.0598V15.7732H85.9151V2.88288H89V0.000747703H82.9462L82.947 0Z" />
      </Box>
      <Divider orientation="vertical" flexItem />
      <Typography sx={{ fontSize: 13, lineHeight: '20px', fontWeight: 500 }}>ՀՀ կառավարության պաշտոնական հարթակ</Typography>
    </Box>
  );
}

/** Ծանուցում ԵՍ ԵՄ-ով հաջող մուտքից հետո (Henaket Notification), ցուցադրվում է մեկ անգամ */
export function YesEmNotice({ open, onClose }) {
  return (
    <Snackbar open={open} autoHideDuration={8000} onClose={(_, reason) => { if (reason !== 'clickaway') onClose(); }} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}>
      <Paper role="status" elevation={4} sx={{ display: 'flex', width: 880, maxWidth: '100%', borderRadius: 0, bgcolor: 'success.light', color: 'text.primary' }}>
        <Box sx={{ width: 64, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'success.main', color: 'common.white' }}>
          <CheckCircleOutlineIcon sx={{ fontSize: 32 }} />
        </Box>
        <Box sx={{ flex: 1, p: 2, alignSelf: 'center' }}>
          <Typography sx={{ fontWeight: 600 }}>Նույնականացումը հաջողված է</Typography>
        </Box>
        <Box sx={{ p: 1 }}>
          <IconButton aria-label="Փակել" onClick={onClose} sx={{ color: 'text.primary' }}><CloseIcon /></IconButton>
        </Box>
      </Paper>
    </Snackbar>
  );
}
