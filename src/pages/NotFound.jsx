import { Box, Button } from '@mui/material';
import { PageHeader, navigate } from '../components/common.jsx';

export default function NotFoundPage() {
  return (
    <>
      <PageHeader title="Էջը չի գտնվել" subtitle="Այս հասցեին էջ չի համապատասխանում։ Շարունակեք նավիգացիայի միջոցով։" />
      <Box>
        <Button variant="contained" onClick={() => navigate('/')}>Վերադառնալ գլխավոր էջ</Button>
      </Box>
    </>
  );
}
