import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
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
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';

/**
 * Ձախ մենյուի կառուցվածքը։ Կետը և նրա էջերը տեսանելի են perm իրավունքով (առանց դրա՝ բոլոր օգտատերերին), description-ը
 * բաժնի նպատակն ու գործառույթներն են՝ գլխավոր էջի համար, group-ը՝ խմբի վերնագիրը (դատարկ՝ առանց վերնագրի)
 */
export const NAVIGATION = [
  {
    group: '',
    items: [{ path: '/', label: 'Գլխավոր', icon: HomeOutlinedIcon }],
  },
  {
    group: 'Վերլուծություն',
    items: [
      {
        path: '/dashboard', label: 'Վահանակ', icon: DashboardOutlinedIcon, perm: 'dashboard',
        description: 'Ռիսկային փաստաթղթերի ամփոփ պատկերը բոլոր ուղղություններով՝ քանակներ, բաշխում ըստ ռիսկի մակարդակների և ժամանակահատվածների։',
      },
      {
        path: '/declarations', label: 'Հայտարարագրեր', icon: DescriptionOutlinedIcon, perm: 'view_docs',
        description: 'Հրապարակված տարեկան հայտարարագրերը՝ կանոններով գնահատված։ Ռիսկային հայտարարագրերի ցանկ, աշխատած կանոններն ու դրանց բացատրությունները, եզրակացություններ, ձեռքով նշումներ և ճշգրտումներ, ինչպես նաև չներկայացված հայտարարագրերը։',
      },
      {
        path: '/parties', label: 'Կուսակցություններ', icon: GroupsOutlinedIcon, perm: 'view_docs',
        description: 'Կուսակցությունների տարեկան հաշվետվությունները և ֆիզիկական անձ վճարողները։ Կուսակցությունը ռիսկային է, եթե աշխատել է կանոն, կա ձեռքով նշում կամ ռիսկային է նրա վճարողներից որևէ մեկը։',
      },
      {
        path: '/gifts', label: 'Նվերների ձևաթղթեր', icon: CardGiftcardOutlinedIcon, perm: 'view_docs',
        description: 'Նվերների ձևաթղթերը՝ խմբավորված ըստ ստացողի։ Յուրաքանչյուր ձևաթղթի գնահատումը և աշխատած կանոնները. անձը ռիսկային է, եթե ռիսկային է նրա ձևաթղթերից որևէ մեկը։',
      },
      {
        path: '/integrity', label: 'Բարեվարքություն', icon: FactCheckOutlinedIcon, perm: 'view_docs',
        description: 'Ուսումնասիրության փուլում գտնվող բարեվարքության հարցաթերթիկները՝ կանոններով գնահատված։ Հարցաթերթիկը ռիսկային է, եթե աշխատել է կանոն կամ կա ձեռքով նշում։',
      },
    ],
  },
  {
    group: 'Կարգավորումներ',
    items: [
      {
        path: '/rules', label: 'Կանոններ', icon: RuleOutlinedIcon, perm: 'view_rules',
        description: 'Ռիսկի կանոնները ըստ ուղղությունների՝ պայմանները, քաշերը և կարգավիճակը։ Կանոնները ստեղծվում և փոխվում են կառուցիչով։',
      },
      {
        path: '/variables', label: 'Փոփոխականներ', icon: TuneOutlinedIcon, perm: 'view_rules',
        description: 'Կանոններում օգտագործվող փոփոխականները. համակարգային փոփոխականներ (շեմեր, գործակիցներ, բառերի ցանկեր)՝ գործողության սկզբի ամսաթվով, և փաստաթղթերի փոփոխականներ։',
      },
      {
        path: '/external', label: 'Արտաքին համակարգեր', icon: HubOutlinedIcon, perm: 'view_rules',
        description: 'Պետական շտեմարանների հետ կապերը, որոնց տվյալները օգտագործվում են կանոններում։ Նախատիպում դրանք մոդելավորված են։',
      },
      {
        path: '/files', label: 'Արտաքին ֆայլեր', icon: FolderOpenOutlinedIcon, perm: 'view_docs', children: [{ path: '/files/penalties', label: 'Տույժեր' }],
        description: 'Ֆայլերից ներմուծվող տվյալները, որոնք օգտագործվում են կանոններում. վարչական տույժեր։',
      },
    ],
  },
  {
    group: 'Ադմինիստրատիվ',
    items: [
      {
        path: '/users', label: 'Օգտատերեր', icon: ManageAccountsOutlinedIcon, perm: 'users',
        description: 'Օգտատերերի ավելացում ՀԾՀ-ով, դերերի տրամադրում, հաշիվների ակտիվացում և ապաակտիվացում։',
      },
      {
        path: '/logs', label: 'Գրանցամատյաններ', icon: HistoryOutlinedIcon, perm: 'users',
        description: 'Մուտքի մատյան՝ մուտքի բոլոր փորձերը։',
      },
    ],
  },
];

/** Կետը հասանելի է օգտատիրոջը (իրավունք չպահանջող կետը՝ բոլորին) */
export const navAllowed = (item, can) => !item.perm || can(item.perm);

const under = (path, base) => path === base || path.startsWith(`${base}/`);

/** Մայր կետի ենթակետերից որևէ մեկի էջն է բաց */
export const navChildActive = (parent, path) =>
  (parent.children ?? []).some((c) => under(path, c.path)) || under(path, parent.path);

/** Ենթակետի ընտրվածություն. ամենաերկար համընկնող հասցեն */
export function navChildSelected(parent, child, path) {
  const children = parent.children ?? [];
  const matches = children.filter((c) => under(path, c.path));
  if (!matches.length && path === parent.path) return child === children[0];
  const best = [...matches].sort((a, b) => b.path.length - a.path.length)[0];
  return best?.path === child.path;
}

/** Կետի ընտրվածություն (առանց ենթակետերի) */
export const navSelected = (item, path) => (item.path === '/' ? path === '/' : under(path, item.path));
