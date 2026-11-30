/**
 * Արտաքին AI ծառայություն՝ համացանցային որոնմամբ (INT-07, Q-35 տարբերակ ա) — mock։
 * Իրական համակարգում ադապտերը AI ծառայությանը փոխանցում է միայն թեկնածուի անունը, ազգանունը, հայրանունը, պաշտոնը և
 * աշխատավայրը (ՀԾՀ և ընտանիքի տվյալներ՝ ոչ), իսկ ծառայությունը վերադարձնում է համացանցում գտնված նյութերի հղումները։
 * Հարցումը կատարվում է միայն մասնագետի պահանջով։ Mock-ում պատասխանները պատրաստի են ցուցադրական անձանց համար,
 * հղումները՝ հորինված (example.am տիրույթ), իրական կայքեր չեն։
 *
 * Հարցում՝ ai_web_search_request { first_name, last_name, patronymic, position, workplace }
 * Պատասխան՝ ai_web_search_response { results: [{ title, url, source, published, snippet }] }
 */

const RESULTS = {
  'Սուրեն Վարդանյան': [
    { title: 'Քաղաքաշինության կոմիտեի վարչության պետը մասնակցել է քննարկմանը', url: 'https://news.example.am/2025/11/urban-meeting', source: 'news.example.am', published: '2025-11-12', snippet: 'Վարչության պետ Սուրեն Վարդանյանը ներկայացրել է շինարարական թույլտվությունների նոր կարգը…' },
    { title: 'Համատեղությամբ դասավանդող պաշտոնյաների ցանկ', url: 'https://edu.example.am/lecturers-2024', source: 'edu.example.am', published: '2024-10-03', snippet: '…Ս. Վարդանյան, Երևանի պետական համալսարան, դասախոս (համատեղությամբ)…' },
  ],
  'Գևորգ Աբրահամյան': [
    { title: 'Դատարանը քննել է քաղաքացիական գործը', url: 'https://court.example.am/cases/2023-civil-118', source: 'court.example.am', published: '2023-06-21', snippet: 'Հայցվոր Գ. Աբրահամյանի պահանջն ալիմենտի վճարման վերաբերյալ…' },
  ],
  'Էդգար Սիմոնյան': [
    { title: 'Քրեական վարույթը կարճվել է', url: 'https://news.example.am/2022/03/case-closed', source: 'news.example.am', published: '2022-03-09', snippet: '…Է. Սիմոնյանի նկատմամբ քրեական հետապնդումը դադարեցվել է ոչ արդարացնող հիմքով…' },
    { title: 'Ավտոմեքենաների գրանցումներ. տարեկան ակնարկ', url: 'https://auto.example.am/review-2024', source: 'auto.example.am', published: '2024-12-30', snippet: '…Toyota Land Cruiser, գրանցված Վահե Սիմոնյանի անունով…' },
  ],
};

/** web_search մեթոդի mock կատարում. անուն-ազգանունով որոնում ցուցադրական պատասխաններում */
export function webSearch(req) {
  const q = req?.ai_web_search_request || {};
  const key = `${q.first_name || ''} ${q.last_name || ''}`.trim();
  return { ai_web_search_response: { results: RESULTS[key] || [] } };
}
