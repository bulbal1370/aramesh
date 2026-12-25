import type {NavTab} from '../types';

export type RelatedIconKey =
  | 'wind'
  | 'rain'
  | 'gamepad'
  | 'moon'
  | 'shield'
  | 'chat'
  | 'compass'
  | 'heart'
  | 'book'
  | 'chart'
  | 'bed'
  | 'file'
  | 'brain'
  | 'test'
  | 'calendar'
  | 'award'
  | 'flower'
  | 'users'
  | 'sparkles'
  | 'mail'
  | 'bell'
  | 'lock'
  | 'database'
  | 'home'
  | 'stethoscope'
  | 'cpu'
  | 'smartphone';

export interface RelatedSectionItem {
  id: string;
  title: string;
  reason: string;
  tab: NavTab;
  sub?: string;
  preset?: string;
  icon: RelatedIconKey;
  tone: 'teal' | 'blue' | 'amber' | 'rose' | 'sage' | 'neutral';
}

export type RelatedSectionKey =
  | 'today:mood'
  | 'today:routines'
  | 'today:path'
  | 'today:tools'
  | 'calm:breath'
  | 'calm:focus'
  | 'calm:sound'
  | 'calm:coping'
  | 'calm:stories'
  | 'companion:chat'
  | 'companion:tellme'
  | 'companion:taarof'
  | 'companion:settings'
  | 'growth:mood'
  | 'growth:sleep'
  | 'growth:report'
  | 'growth:diary'
  | 'growth:gratitude'
  | 'growth:letters'
  | 'growth:worry'
  | 'growth:cbt'
  | 'growth:tests'
  | 'growth:plans'
  | 'growth:skills'
  | 'growth:garden'
  | 'growth:experts'
  | 'growth:guides'
  | 'culture:hafez'
  | 'culture:estekhareh'
  | 'culture:affirmations'
  | 'culture:family'
  | 'culture:konkoor'
  | 'culture:messages'
  | 'manage:admin'
  | 'manage:reminders'
  | 'manage:modules'
  | 'manage:ai'
  | 'manage:eitaa'
  | 'manage:content'
  | 'manage:data';

export const RELATED_SECTIONS: Record<RelatedSectionKey, RelatedSectionItem[]> = {
  // --- TODAY ---
  'today:mood': [
    {
      id: 'tm-breath',
      title: 'تنفس باکس (مربعی)',
      reason: 'برای آرام کردن ضربان قلب در ۲ دقیقه',
      tab: 'calm',
      sub: 'breath',
      preset: 'box-4444',
      icon: 'wind',
      tone: 'teal',
    },
    {
      id: 'tm-chart',
      title: 'نمودار حال و خواب',
      reason: 'تغییرات روزهایت را یکجا ببین',
      tab: 'growth',
      sub: 'mood',
      icon: 'chart',
      tone: 'blue',
    },
    {
      id: 'tm-chat',
      title: 'گفتگو با همراه',
      reason: 'اگر دلت می‌خواهد کمی حرف بزنی',
      tab: 'companion',
      sub: 'chat',
      icon: 'chat',
      tone: 'sage',
    },
  ],
  'today:routines': [
    {
      id: 'tr-gratitude',
      title: 'شکرگزاری روزانه',
      reason: 'ثبت یک لحظه‌ی آرام از امروز',
      tab: 'growth',
      sub: 'gratitude',
      icon: 'heart',
      tone: 'amber',
    },
    {
      id: 'tr-reminders',
      title: 'تنظیم یادآورها',
      reason: 'ساعت یادآور صبح، تنفس و شکرگزاری',
      tab: 'manage',
      sub: 'reminders',
      icon: 'bell',
      tone: 'amber',
    },
    {
      id: 'tr-sleep',
      title: 'نمودار کیفیت خواب',
      reason: 'بررسی اثر روتین شبانه روی استراحت',
      tab: 'growth',
      sub: 'sleep',
      icon: 'bed',
      tone: 'blue',
    },
  ],
  'today:path': [
    {
      id: 'tp-plans',
      title: 'برنامه ۷ روزه',
      reason: 'قدم‌های کوتاه و منظم برای این هفته',
      tab: 'growth',
      sub: 'plans',
      icon: 'calendar',
      tone: 'teal',
    },
    {
      id: 'tp-skills',
      title: 'باشگاه مهارت',
      reason: 'تمرین‌های کاربردی متناسب با مسیرت',
      tab: 'growth',
      sub: 'skills',
      icon: 'award',
      tone: 'sage',
    },
    {
      id: 'tp-family',
      title: 'خانواده و سالمندان',
      reason: 'آلبوم خاطرات صوتی و حال نزدیکان',
      tab: 'culture',
      sub: 'special',
      icon: 'users',
      tone: 'rose',
    },
  ],
  'today:tools': [
    {
      id: 'tt-worry',
      title: 'صندوقچه نگرانی',
      reason: 'مرتب کردن نگرانی‌های قابل کنترل',
      tab: 'growth',
      sub: 'worry',
      icon: 'compass',
      tone: 'blue',
    },
    {
      id: 'tt-sound',
      title: 'صدای طبیعت',
      reason: 'پخش مستقل باران یا جنگل در پس‌زمینه',
      tab: 'calm',
      sub: 'sound',
      icon: 'rain',
      tone: 'teal',
    },
    {
      id: 'tt-stories',
      title: 'داستان‌های شب',
      reason: 'خواندن یا شنیدن متن آرام پیش از خواب',
      tab: 'calm',
      sub: 'stories',
      icon: 'moon',
      tone: 'blue',
    },
  ],

  // --- CALM ---
  'calm:breath': [
    {
      id: 'cb-sound',
      title: 'صدای طبیعت',
      reason: 'پس‌زمینه‌ی آرام باران، جنگل یا دریا',
      tab: 'calm',
      sub: 'sound',
      icon: 'rain',
      tone: 'teal',
    },
    {
      id: 'cb-coping',
      title: 'روش‌های آرام شدن بدن',
      reason: 'تمرین‌های حسی برای لحظه‌های پراسترس',
      tab: 'calm',
      sub: 'coping',
      icon: 'shield',
      tone: 'sage',
    },
    {
      id: 'cb-mood',
      title: 'ثبت حال در نمودار',
      reason: 'ببین بعد از تنفس چقدر آرام‌تر شدی',
      tab: 'growth',
      sub: 'mood',
      icon: 'chart',
      tone: 'blue',
    },
    {
      id: 'cb-chat',
      title: 'گفتگو با همراه',
      reason: 'اگر هنوز ذهنت شلوغ است حرف بزن',
      tab: 'companion',
      sub: 'chat',
      icon: 'chat',
      tone: 'amber',
    },
  ],
  'calm:focus': [
    {
      id: 'cf-breath',
      title: 'تنفس باکس (مربعی)',
      reason: 'تنظیم دوباره تمرکز با ریتم ۴ ضلعی',
      tab: 'calm',
      sub: 'breath',
      preset: 'box-4444',
      icon: 'wind',
      tone: 'teal',
    },
    {
      id: 'cf-sound',
      title: 'صدای طبیعت',
      reason: 'میکس ملایم برای حس‌و‌حال آرام',
      tab: 'calm',
      sub: 'sound',
      icon: 'rain',
      tone: 'blue',
    },
    {
      id: 'cf-garden',
      title: 'باغچه آرامش',
      reason: 'رشد امتیازها و مراقبت از گیاهان',
      tab: 'growth',
      sub: 'garden',
      icon: 'flower',
      tone: 'sage',
    },
  ],
  'calm:sound': [
    {
      id: 'cs-stories',
      title: 'داستان‌های شب',
      reason: 'قصه‌های ملایم همراه با صدای پس‌زمینه',
      tab: 'calm',
      sub: 'stories',
      icon: 'moon',
      tone: 'blue',
    },
    {
      id: 'cs-breath',
      title: 'تنفس ۴-۷-۸ خواب',
      reason: 'آماده کردن بدن پیش از خواب شب',
      tab: 'calm',
      sub: 'breath',
      preset: 'sleep-478',
      icon: 'wind',
      tone: 'teal',
    },
    {
      id: 'cs-sleep',
      title: 'نمودار کیفیت خواب',
      reason: 'ثبت ساعت خواب و کیفیت استراحت',
      tab: 'growth',
      sub: 'sleep',
      icon: 'bed',
      tone: 'blue',
    },
  ],
  'calm:coping': [
    {
      id: 'cc-breath',
      title: 'تنفس باکس (مربعی)',
      reason: 'همراهی ریتمیک با راهنمای صوتی',
      tab: 'calm',
      sub: 'breath',
      preset: 'box-4444',
      icon: 'wind',
      tone: 'teal',
    },
    {
      id: 'cc-tellme',
      title: 'الان چیکار کنم؟',
      reason: 'دریافت یک قدم ساده برای همین لحظه',
      tab: 'companion',
      sub: 'tellme',
      icon: 'compass',
      tone: 'blue',
    },
    {
      id: 'cc-cbt',
      title: 'فکرسنج (CBT)',
      reason: 'بررسی آرام فکرهای اضطراب‌آور',
      tab: 'growth',
      sub: 'cbt',
      icon: 'brain',
      tone: 'sage',
    },
  ],
  'calm:stories': [
    {
      id: 'cst-sound',
      title: 'صدای طبیعت',
      reason: 'افزودن صدای مستقل باران یا دریا',
      tab: 'calm',
      sub: 'sound',
      icon: 'rain',
      tone: 'teal',
    },
    {
      id: 'cst-sleep',
      title: 'ثبت خواب و نمودار',
      reason: 'پیگیری کیفیت استراحت در هفته‌ها',
      tab: 'growth',
      sub: 'sleep',
      icon: 'bed',
      tone: 'blue',
    },
    {
      id: 'cst-gratitude',
      title: 'شکرگزاری شبانه',
      reason: 'بستن روز با یاد یک لحظه‌ی خوب',
      tab: 'growth',
      sub: 'gratitude',
      icon: 'heart',
      tone: 'amber',
    },
  ],

  // --- COMPANION ---
  'companion:chat': [
    {
      id: 'cch-breath',
      title: 'تنفس باکس (مربعی)',
      reason: 'مکث کوتاه برای سبک شدن تنش',
      tab: 'calm',
      sub: 'breath',
      preset: 'box-4444',
      icon: 'wind',
      tone: 'teal',
    },
    {
      id: 'cch-diary',
      title: 'دفترچه یادداشت',
      reason: 'نوشتن آرام فکرها فقط روی دستگاه خودت',
      tab: 'growth',
      sub: 'journal',
      icon: 'book',
      tone: 'amber',
    },
    {
      id: 'cch-cbt',
      title: 'فکرسنج (CBT)',
      reason: 'تبدیل فکر سنگین به نگاه متعادل‌تر',
      tab: 'growth',
      sub: 'cbt',
      icon: 'brain',
      tone: 'blue',
    },
    {
      id: 'cch-experts',
      title: 'مشاوره با متخصص',
      reason: 'اگر موضوع عمیق‌تر از گفتگو با همراه است',
      tab: 'growth',
      sub: 'experts',
      icon: 'stethoscope',
      tone: 'rose',
    },
  ],
  'companion:tellme': [
    {
      id: 'ctm-worry',
      title: 'صندوقچه نگرانی',
      reason: 'جدا کردن کارهای قابل انجام از باقی',
      tab: 'growth',
      sub: 'worry',
      icon: 'compass',
      tone: 'blue',
    },
    {
      id: 'ctm-coping',
      title: 'روش‌های آرام شدن',
      reason: 'ابزار سریع برای بازگشت به تعادل',
      tab: 'calm',
      sub: 'coping',
      icon: 'shield',
      tone: 'teal',
    },
    {
      id: 'ctm-plans',
      title: 'برنامه ۷ روزه',
      reason: 'یک مسیر کوتاه برای ادامه دادن',
      tab: 'growth',
      sub: 'plans',
      icon: 'calendar',
      tone: 'sage',
    },
  ],
  'companion:taarof': [
    {
      id: 'ctt-guides',
      title: 'راهنمای روابط سالم',
      reason: 'الگوهای ارتباطی و مرزبندی محترمانه',
      tab: 'growth',
      sub: 'guides',
      icon: 'users',
      tone: 'rose',
    },
    {
      id: 'ctt-tests',
      title: 'آزمون‌های روان‌شناسی',
      reason: 'شناخت سبک دلبستگی و مرزبندی شخصی',
      tab: 'growth',
      sub: 'tests',
      icon: 'test',
      tone: 'blue',
    },
    {
      id: 'ctt-chat',
      title: 'گفتگو با همراه',
      reason: 'تمرین جمله‌ها در یک فضای امن',
      tab: 'companion',
      sub: 'chat',
      icon: 'chat',
      tone: 'teal',
    },
  ],
  'companion:settings': [
    {
      id: 'ccs-ai',
      title: 'تنظیمات هوش مصنوعی',
      reason: 'مدیریت حالت آفلاین و حافظه همراه',
      tab: 'manage',
      sub: 'ai',
      icon: 'cpu',
      tone: 'blue',
    },
    {
      id: 'ccs-chat',
      title: 'بازگشت به گفتگو',
      reason: 'ادامه دادن صحبت با ظاهر جدید',
      tab: 'companion',
      sub: 'chat',
      icon: 'chat',
      tone: 'teal',
    },
    {
      id: 'ccs-modules',
      title: 'حریم خصوصی و قفل',
      reason: 'تنظیم رمز چهاررقمی و ظاهر کلی',
      tab: 'manage',
      sub: 'modules',
      icon: 'lock',
      tone: 'neutral',
    },
  ],

  // --- GROWTH ---
  'growth:mood': [
    {
      id: 'gm-sleep',
      title: 'نمودار کیفیت خواب',
      reason: 'مقایسه حال روزها با ساعت خواب',
      tab: 'growth',
      sub: 'sleep',
      icon: 'bed',
      tone: 'blue',
    },
    {
      id: 'gm-report',
      title: 'گزارش ماهانه PDF',
      reason: 'خروجی شکیل و مقایسه‌ای برای مشاور',
      tab: 'growth',
      sub: 'report',
      icon: 'file',
      tone: 'teal',
    },
    {
      id: 'gm-tests',
      title: 'آزمون‌های روان‌شناسی',
      reason: 'سنجش تخصصی اضطراب، خلق و خواب',
      tab: 'growth',
      sub: 'tests',
      icon: 'test',
      tone: 'amber',
    },
  ],
  'growth:sleep': [
    {
      id: 'gs-stories',
      title: 'داستان‌های شب',
      reason: 'همراه آرام برای شروع خواب شب',
      tab: 'calm',
      sub: 'stories',
      icon: 'moon',
      tone: 'blue',
    },
    {
      id: 'gs-sound',
      title: 'صدای طبیعت',
      reason: 'صدای باران یا موج دریا در پس‌زمینه',
      tab: 'calm',
      sub: 'sound',
      icon: 'rain',
      tone: 'teal',
    },
    {
      id: 'gs-report',
      title: 'گزارش ماهانه PDF',
      reason: 'نمودار مقایسه‌ای خواب بین ماه‌ها',
      tab: 'growth',
      sub: 'report',
      icon: 'file',
      tone: 'sage',
    },
  ],
  'growth:report': [
    {
      id: 'gr-experts',
      title: 'مشاوره با متخصص',
      reason: 'ارائه گزارش PDF در جلسه مشاوره',
      tab: 'growth',
      sub: 'experts',
      icon: 'stethoscope',
      tone: 'rose',
    },
    {
      id: 'gr-tests',
      title: 'آزمون‌های روان‌شناسی',
      reason: 'به‌روزرسانی نتیجه آزمون‌های تخصصی',
      tab: 'growth',
      sub: 'tests',
      icon: 'test',
      tone: 'blue',
    },
    {
      id: 'gr-sleep',
      title: 'نمودار کیفیت خواب',
      reason: 'مشاهده جزئیات هفتگی و ماهانه خواب',
      tab: 'growth',
      sub: 'sleep',
      icon: 'bed',
      tone: 'teal',
    },
  ],
  'growth:diary': [
    {
      id: 'gd-gratitude',
      title: 'شکرگزاری روزانه',
      reason: 'تعادل ذهن با ثبت اتفاق‌های کوچک خوب',
      tab: 'growth',
      sub: 'gratitude',
      icon: 'heart',
      tone: 'amber',
    },
    {
      id: 'gd-cbt',
      title: 'فکرسنج (CBT)',
      reason: 'بررسی دقیق‌تر یک فکر پرتنش',
      tab: 'growth',
      sub: 'cbt',
      icon: 'brain',
      tone: 'blue',
    },
    {
      id: 'gd-letters',
      title: 'نامه به آینده',
      reason: 'پیامی مهربان برای خودت در ماه‌های بعد',
      tab: 'growth',
      sub: 'letters',
      icon: 'mail',
      tone: 'rose',
    },
  ],
  'growth:gratitude': [
    {
      id: 'gg-reminders',
      title: 'مدیریت یادآورها',
      reason: 'تنظیم سایر یادآورهای روزانه برنامه',
      tab: 'manage',
      sub: 'reminders',
      icon: 'bell',
      tone: 'amber',
    },
    {
      id: 'gg-garden',
      title: 'باغچه آرامش',
      reason: 'تماشای رشد آرام قدم‌های روزانه‌ات',
      tab: 'growth',
      sub: 'garden',
      icon: 'flower',
      tone: 'sage',
    },
    {
      id: 'gg-affirmations',
      title: 'جملات مثبت و نکات',
      reason: 'مرور چند جمله دلگرم‌کننده',
      tab: 'culture',
      sub: 'affirmations',
      icon: 'sparkles',
      tone: 'rose',
    },
  ],
  'growth:letters': [
    {
      id: 'gl-diary',
      title: 'دفترچه یادداشت',
      reason: 'نوشتن حس‌و‌حال امروز در کنار نامه‌ها',
      tab: 'growth',
      sub: 'journal',
      icon: 'book',
      tone: 'amber',
    },
    {
      id: 'gl-garden',
      title: 'باغچه آرامش',
      reason: 'دیدن روند مراقبت از خودت',
      tab: 'growth',
      sub: 'garden',
      icon: 'flower',
      tone: 'sage',
    },
    {
      id: 'gl-hafez',
      title: 'فال حافظ',
      reason: 'یک بیت آرام برای مکث و تأمل',
      tab: 'culture',
      sub: 'hafez',
      icon: 'sparkles',
      tone: 'rose',
    },
  ],
  'growth:worry': [
    {
      id: 'gw-cbt',
      title: 'فکرسنج (CBT)',
      reason: 'بازبینی منطقی و مهربانانه‌ی نگرانی‌ها',
      tab: 'growth',
      sub: 'cbt',
      icon: 'brain',
      tone: 'blue',
    },
    {
      id: 'gw-breath',
      title: 'تنفس باکس (مربعی)',
      reason: 'کم کردن تنش بدنی قبل از تصمیم‌گیری',
      tab: 'calm',
      sub: 'breath',
      preset: 'box-4444',
      icon: 'wind',
      tone: 'teal',
    },
    {
      id: 'gw-chat',
      title: 'گفتگو با همراه',
      reason: 'حرف زدن درباره‌ی دغدغه‌ای که ذهنت را گرفته',
      tab: 'companion',
      sub: 'chat',
      icon: 'chat',
      tone: 'sage',
    },
  ],
  'growth:cbt': [
    {
      id: 'gc-worry',
      title: 'صندوقچه نگرانی',
      reason: 'جدا کردن موارد قابل کنترل از باقی',
      tab: 'growth',
      sub: 'worry',
      icon: 'compass',
      tone: 'amber',
    },
    {
      id: 'gc-tests',
      title: 'آزمون‌های روان‌شناسی',
      reason: 'بررسی علمی الگوی استرس و افکار',
      tab: 'growth',
      sub: 'tests',
      icon: 'test',
      tone: 'blue',
    },
    {
      id: 'gc-experts',
      title: 'مشاوره با متخصص',
      reason: 'همراهی تخصصی برای الگوهای ماندگار',
      tab: 'growth',
      sub: 'experts',
      icon: 'stethoscope',
      tone: 'rose',
    },
  ],
  'growth:tests': [
    {
      id: 'gt-report',
      title: 'گزارش ماهانه PDF',
      reason: 'ثبت نتیجه آزمون‌ها در گزارش جامع',
      tab: 'growth',
      sub: 'report',
      icon: 'file',
      tone: 'teal',
    },
    {
      id: 'gt-experts',
      title: 'مشاوران و روابط',
      reason: 'گفتگو با متخصص بر اساس نتیجه آزمون',
      tab: 'growth',
      sub: 'experts',
      icon: 'stethoscope',
      tone: 'rose',
    },
    {
      id: 'gt-plans',
      title: 'برنامه ۷ روزه',
      reason: 'تبدیل نتیجه آزمون به قدم‌های عملی',
      tab: 'growth',
      sub: 'plans',
      icon: 'calendar',
      tone: 'sage',
    },
  ],
  'growth:plans': [
    {
      id: 'gpl-skills',
      title: 'باشگاه مهارت',
      reason: 'یادگیری تکنیک‌های مکمل روزمره',
      tab: 'growth',
      sub: 'skills',
      icon: 'award',
      tone: 'amber',
    },
    {
      id: 'gpl-reminders',
      title: 'یادآورهای روزانه',
      reason: 'تنظیم ساعت برای پیگیری آسان‌تر',
      tab: 'manage',
      sub: 'reminders',
      icon: 'bell',
      tone: 'teal',
    },
    {
      id: 'gpl-mood',
      title: 'نمودار حال و خواب',
      reason: 'مشاهده اثر برنامه روی روند حال تو',
      tab: 'growth',
      sub: 'mood',
      icon: 'chart',
      tone: 'blue',
    },
  ],
  'growth:skills': [
    {
      id: 'gsk-plans',
      title: 'برنامه ۷ روزه',
      reason: 'چیدن تمرین‌ها در یک برنامه یک‌هفته‌ای',
      tab: 'growth',
      sub: 'plans',
      icon: 'calendar',
      tone: 'teal',
    },
    {
      id: 'gsk-coping',
      title: 'روش‌های آرام شدن بدن',
      reason: 'کارت‌های سریع برای لحظه‌های پراسترس',
      tab: 'calm',
      sub: 'coping',
      icon: 'shield',
      tone: 'sage',
    },
    {
      id: 'gsk-experts',
      title: 'راهنمای روابط و مشاوران',
      reason: 'پرسش‌های رایج و مشاوره تخصصی',
      tab: 'growth',
      sub: 'guides',
      icon: 'users',
      tone: 'rose',
    },
  ],
  'growth:garden': [
    {
      id: 'gga-focus',
      title: 'بازی‌های آرامش ایرانی',
      reason: 'گنجشک، حوض ماهی، گیاه و صبحانه آرام',
      tab: 'calm',
      sub: 'focus',
      icon: 'gamepad',
      tone: 'teal',
    },
    {
      id: 'gga-gratitude',
      title: 'شکرگزاری روزانه',
      reason: 'امتیاز بیشتر با ثبت لحظه‌های خوب',
      tab: 'growth',
      sub: 'gratitude',
      icon: 'heart',
      tone: 'amber',
    },
    {
      id: 'gga-letters',
      title: 'نامه به آینده',
      reason: 'نوشتن یادگاری آرام برای روزهای پیش رو',
      tab: 'growth',
      sub: 'letters',
      icon: 'mail',
      tone: 'rose',
    },
  ],
  'growth:experts': [
    {
      id: 'gex-report',
      title: 'گزارش ماهانه PDF',
      reason: 'آماده‌سازی خلاصه حال و خواب برای جلسه',
      tab: 'growth',
      sub: 'report',
      icon: 'file',
      tone: 'teal',
    },
    {
      id: 'gex-tests',
      title: 'آزمون‌های روان‌شناسی',
      reason: 'شناخت دقیق‌تر پیش از رزرو مشاوره',
      tab: 'growth',
      sub: 'tests',
      icon: 'test',
      tone: 'blue',
    },
    {
      id: 'gex-guides',
      title: 'راهنمای روابط و پرسش‌ها',
      reason: 'پاسخ‌های آماده برای دغدغه‌های رایج',
      tab: 'growth',
      sub: 'guides',
      icon: 'users',
      tone: 'amber',
    },
  ],
  'growth:guides': [
    {
      id: 'ggu-taarof',
      title: 'تعارف‌سنج و مرزها',
      reason: 'پاسخ‌های محترمانه برای نه گفتن سالم',
      tab: 'companion',
      sub: 'taarof',
      icon: 'heart',
      tone: 'amber',
    },
    {
      id: 'ggu-experts',
      title: 'رزومه و رزرو مشاوران',
      reason: 'دریافت راهنمایی تخصصی فردی یا زوجی',
      tab: 'growth',
      sub: 'experts',
      icon: 'stethoscope',
      tone: 'rose',
    },
    {
      id: 'ggu-tests',
      title: 'آزمون‌های روابط',
      reason: 'شناخت سبک دلبستگی و مرزبندی',
      tab: 'growth',
      sub: 'tests',
      icon: 'test',
      tone: 'blue',
    },
  ],

  // --- CULTURE ---
  'culture:hafez': [
    {
      id: 'ch-est',
      title: 'استخاره با قرآن',
      reason: 'در بخش مجزای استخاره و تفسیر آیه',
      tab: 'culture',
      sub: 'estekhareh',
      icon: 'book',
      tone: 'teal',
    },
    {
      id: 'ch-aff',
      title: 'جملات مثبت و نکات',
      reason: 'ذخیره یک جمله‌ی آرام برای امروز',
      tab: 'culture',
      sub: 'affirmations',
      icon: 'sparkles',
      tone: 'rose',
    },
    {
      id: 'ch-diary',
      title: 'دفترچه یادداشت',
      reason: 'نوشتن برداشتی که از این شعر داشتی',
      tab: 'growth',
      sub: 'journal',
      icon: 'book',
      tone: 'amber',
    },
  ],
  'culture:estekhareh': [
    {
      id: 'ce-hafez',
      title: 'فال حافظ',
      reason: 'تأمل شاعرانه با یک بیت آرامش‌بخش',
      tab: 'culture',
      sub: 'hafez',
      icon: 'sparkles',
      tone: 'rose',
    },
    {
      id: 'ce-worry',
      title: 'صندوقچه نگرانی',
      reason: 'مرتب کردن فکرها پیش از تصمیم مهم',
      tab: 'growth',
      sub: 'worry',
      icon: 'compass',
      tone: 'blue',
    },
    {
      id: 'ce-chat',
      title: 'گفتگو با همراه',
      reason: 'بررسی آرام یک تصمیم سنگین',
      tab: 'companion',
      sub: 'chat',
      icon: 'chat',
      tone: 'teal',
    },
  ],
  'culture:affirmations': [
    {
      id: 'ca-gratitude',
      title: 'شکرگزاری روزانه',
      reason: 'پیوند دادن جمله‌ی خوب با تجربه‌ی امروز',
      tab: 'growth',
      sub: 'gratitude',
      icon: 'heart',
      tone: 'amber',
    },
    {
      id: 'ca-reminders',
      title: 'یادآور شکرگزاری',
      reason: 'تنظیم یک ساعت مشخص در روز',
      tab: 'manage',
      sub: 'reminders',
      icon: 'bell',
      tone: 'teal',
    },
    {
      id: 'ca-messages',
      title: 'پیام‌های آرامش',
      reason: 'مرور یادداشت‌های کوتاه برنامه',
      tab: 'culture',
      sub: 'messages',
      icon: 'mail',
      tone: 'rose',
    },
  ],
  'culture:family': [
    {
      id: 'cfa-manage',
      title: 'فهرست اعضای خانواده',
      reason: 'افزودن یا ویرایش نام‌ها در مدیریت',
      tab: 'manage',
      sub: 'content',
      icon: 'users',
      tone: 'teal',
    },
    {
      id: 'cfa-breath',
      title: 'تنفس آرام',
      reason: 'تمرین کوتاه برای مراقبان و سالمندان',
      tab: 'calm',
      sub: 'breath',
      preset: 'calm-46',
      icon: 'wind',
      tone: 'sage',
    },
    {
      id: 'cfa-guides',
      title: 'راهنمای روابط سالم',
      reason: 'نکات آرام برای ارتباط با نزدیکان',
      tab: 'growth',
      sub: 'guides',
      icon: 'heart',
      tone: 'rose',
    },
  ],
  'culture:konkoor': [
    {
      id: 'cko-breath',
      title: 'تنفس باکس (مربعی)',
      reason: 'افزایش تمرکز پیش از مطالعه و امتحان',
      tab: 'calm',
      sub: 'breath',
      preset: 'box-4444',
      icon: 'wind',
      tone: 'teal',
    },
    {
      id: 'cko-plans',
      title: 'برنامه ۷ روزه',
      reason: 'کاهش فرسودگی با قدم‌های کوتاه',
      tab: 'growth',
      sub: 'plans',
      icon: 'calendar',
      tone: 'amber',
    },
    {
      id: 'cko-tests',
      title: 'تست اضطراب و فرسودگی',
      reason: 'سنجش علمی سطح فشار روانی',
      tab: 'growth',
      sub: 'tests',
      icon: 'test',
      tone: 'blue',
    },
  ],
  'culture:messages': [
    {
      id: 'cm-today',
      title: 'حالِ من',
      reason: 'بازگشت به چک‌لیست و حال امروز',
      tab: 'today',
      icon: 'home',
      tone: 'teal',
    },
    {
      id: 'cm-focus',
      title: 'بازی‌های آرامش',
      reason: 'یک استراحت کوتاه و شیرین',
      tab: 'calm',
      sub: 'focus',
      icon: 'gamepad',
      tone: 'amber',
    },
    {
      id: 'cm-affirmations',
      title: 'جملات مثبت',
      reason: 'نکته‌های کوتاه برای حال بهتر',
      tab: 'culture',
      sub: 'affirmations',
      icon: 'sparkles',
      tone: 'rose',
    },
  ],

  // --- MANAGE ---
  'manage:admin': [
    {
      id: 'ma-report',
      title: 'گزارش ماهانه PDF',
      reason: 'خروجی شکیل شاخص‌های سلامت روان',
      tab: 'growth',
      sub: 'report',
      icon: 'file',
      tone: 'teal',
    },
    {
      id: 'ma-experts',
      title: 'مشاوران و رزروها',
      reason: 'مشاهده صفحه‌ی رزرو از دید کاربر',
      tab: 'growth',
      sub: 'experts',
      icon: 'stethoscope',
      tone: 'amber',
    },
    {
      id: 'ma-data',
      title: 'داده‌ها و پشتیبان',
      reason: 'دانلود یا بازیابی اطلاعات محلی',
      tab: 'manage',
      sub: 'data',
      icon: 'database',
      tone: 'blue',
    },
  ],
  'manage:reminders': [
    {
      id: 'mr-gratitude',
      title: 'شکرگزاری روزانه',
      reason: 'ثبت شکرگزاری امروز همین الان',
      tab: 'growth',
      sub: 'gratitude',
      icon: 'heart',
      tone: 'amber',
    },
    {
      id: 'mr-breath',
      title: 'تنفس باکس (مربعی)',
      reason: 'اجرای یک دور کوتاه تنفس ریتمیک',
      tab: 'calm',
      sub: 'breath',
      preset: 'box-4444',
      icon: 'wind',
      tone: 'teal',
    },
    {
      id: 'mr-today',
      title: 'حالِ من',
      reason: 'دیدن وضعیت یادآور دارو و روتین‌ها',
      tab: 'today',
      icon: 'home',
      tone: 'sage',
    },
  ],
  'manage:modules': [
    {
      id: 'mm-today',
      title: 'حالِ من',
      reason: 'مشاهده ظاهر و بخش‌های فعال‌شده',
      tab: 'today',
      icon: 'home',
      tone: 'teal',
    },
    {
      id: 'mm-reminders',
      title: 'یادآورهای روزانه',
      reason: 'تنظیم مستقل همه اعلان‌ها و ساعت‌ها',
      tab: 'manage',
      sub: 'reminders',
      icon: 'bell',
      tone: 'amber',
    },
    {
      id: 'mm-data',
      title: 'پشتیبان‌گیری و قفل',
      reason: 'حفظ امنیت یادداشت‌های شخصی',
      tab: 'manage',
      sub: 'data',
      icon: 'database',
      tone: 'blue',
    },
  ],
  'manage:ai': [
    {
      id: 'mai-chat',
      title: 'گفتگو با همراه',
      reason: 'آزمایش لحن و تنظیمات انتخاب‌شده',
      tab: 'companion',
      sub: 'chat',
      icon: 'chat',
      tone: 'teal',
    },
    {
      id: 'mai-csettings',
      title: 'ظاهر صفحه همراه',
      reason: 'فونت، اندازه متن و فضای رنگی چت',
      tab: 'companion',
      sub: 'settings',
      icon: 'sparkles',
      tone: 'blue',
    },
    {
      id: 'mai-reminders',
      title: 'یادآورهای روزانه',
      reason: 'تنظیمات مستقل یادآورها (جدا از هوش مصنوعی)',
      tab: 'manage',
      sub: 'reminders',
      icon: 'bell',
      tone: 'amber',
    },
  ],
  'manage:eitaa': [
    {
      id: 'me-modules',
      title: 'ظاهر و امنیت',
      reason: 'قفل برنامه، اندازه متن و بخش‌های فعال',
      tab: 'manage',
      sub: 'modules',
      icon: 'lock',
      tone: 'teal',
    },
    {
      id: 'me-content',
      title: 'محتوای شخصی',
      reason: 'مدیریت خانواده، کارت‌ها و رزروها',
      tab: 'manage',
      sub: 'content',
      icon: 'users',
      tone: 'rose',
    },
    {
      id: 'me-today',
      title: 'حالِ من',
      reason: 'بررسی دسترسی سریع در ایتا',
      tab: 'today',
      icon: 'home',
      tone: 'blue',
    },
  ],
  'manage:content': [
    {
      id: 'mc-family',
      title: 'خانواده و سالمندان',
      reason: 'مشاهده حال نزدیکان و آلبوم صوتی',
      tab: 'culture',
      sub: 'special',
      icon: 'users',
      tone: 'rose',
    },
    {
      id: 'mc-coping',
      title: 'روش‌های آرام شدن',
      reason: 'مشاهده کارت‌های شخصی ساخته‌شده',
      tab: 'calm',
      sub: 'coping',
      icon: 'shield',
      tone: 'teal',
    },
    {
      id: 'mc-experts',
      title: 'مشاوران و رزروها',
      reason: 'مدیریت وقت‌های مشاوره رزروشده',
      tab: 'growth',
      sub: 'experts',
      icon: 'stethoscope',
      tone: 'amber',
    },
  ],
  'manage:data': [
    {
      id: 'md-report',
      title: 'گزارش ماهانه PDF',
      reason: 'دریافت خروجی خوانا از تاریخچه خودت',
      tab: 'growth',
      sub: 'report',
      icon: 'file',
      tone: 'teal',
    },
    {
      id: 'md-modules',
      title: 'ظاهر و امنیت',
      reason: 'تنظیم رمز چهاررقمی و حالت آفلاین',
      tab: 'manage',
      sub: 'modules',
      icon: 'lock',
      tone: 'blue',
    },
    {
      id: 'md-today',
      title: 'حالِ من',
      reason: 'بازگشت به خانه آرامش',
      tab: 'today',
      icon: 'home',
      tone: 'sage',
    },
  ],
};
