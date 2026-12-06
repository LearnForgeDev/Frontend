import CalendarMonthRoundedIcon from '@mui/icons-material/CalendarMonthRounded';
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded';
import Groups2RoundedIcon from '@mui/icons-material/Groups2Rounded';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import CreditCardRoundedIcon from '@mui/icons-material/CreditCardRounded';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import { PROFILE_PAGE_TEXT } from '@/Services/Profile/ProfilePage.const';
import type { AppNavigationItem } from './AppShell.type';

export const APP_SIDEBAR_WIDTH_PX = 272;
export const APP_COLLAPSED_SIDEBAR_WIDTH_PX = 80;
export const APP_DESKTOP_NAVIGATION_ID = 'school-navigation';
export const SIDEBAR_COLLAPSE_LABEL = 'Свернуть меню';
export const SIDEBAR_EXPAND_LABEL = 'Развернуть меню';
export const APP_MOBILE_NAV_HEIGHT_PX = 72;

export const APP_STANDALONE_PAGE_TITLES = {
  '/app/profile': PROFILE_PAGE_TEXT.title,
  '/app/schools': 'Мои школы',
  '/app/calls': 'Звонки',
};

export const APP_NAVIGATION_ITEMS: AppNavigationItem[] = [
  {
    id: 'today',
    label: 'Сегодня',
    path: 'today',
    icon: HomeRoundedIcon,
    mobilePriority: true,
  },
  {
    id: 'lessons',
    label: 'Статьи',
    path: 'lessons',
    icon: MenuBookRoundedIcon,
    mobilePriority: true,
  },
  {
    id: 'courses',
    label: 'Курсы',
    path: 'courses',
    icon: SchoolRoundedIcon,
  },
  {
    id: 'homework',
    label: 'Домашние задания',
    path: 'homework',
    icon: AssignmentOutlinedIcon,
  },
  {
    id: 'schedule',
    label: 'Расписание',
    path: 'schedule',
    icon: CalendarMonthRoundedIcon,
    mobilePriority: true,
  },
  {
    id: 'chats',
    label: 'Чаты',
    path: 'chats',
    icon: ChatBubbleOutlineRoundedIcon,
    mobilePriority: true,
  },
  {
    id: 'files',
    label: 'Файлы',
    path: 'files',
    icon: FolderOpenRoundedIcon,
  },
  {
    id: 'students',
    label: 'Ученики',
    path: 'students',
    icon: Groups2RoundedIcon,
    requiredCapability: 'canTeach',
  },
  {
    id: 'payments',
    label: 'Оплата сервисов',
    path: 'payments',
    icon: CreditCardRoundedIcon,
  },
  {
    id: 'subscription',
    label: 'Настройки школы',
    path: 'subscription',
    icon: SettingsOutlinedIcon,
    requiredCapability: 'canManageSchool',
  },
];

export const MORE_NAVIGATION_LABEL = 'Ещё';
