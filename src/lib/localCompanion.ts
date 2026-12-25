import type {CompanionMode, CompanionPersona, CompanionReplyLength} from '../types';

const CRISIS_PATTERNS = [
  'خودکشی',
  'بکشم خودمو',
  'خودمو بکشم',
  'میخوام بمیرم',
  'می‌خوام بمیرم',
  'دیگه نمیخوام زنده',
  'دیگه نمی‌خوام زنده',
  'به زندگی پایان',
  'آسیب به خود',
  'رگ بزنم',
];

export function hasLocalCrisisSignal(text: string): boolean {
  const normalized = text.replace(/\u200c/g, ' ').toLowerCase();
  return CRISIS_PATTERNS.some((p) => normalized.includes(p.replace(/\u200c/g, ' ')));
}

export interface LocalReplyOptions {
  replyLength?: CompanionReplyLength;
  userNickname?: string;
}

export function buildLocalCompanionReply(
  message: string,
  persona: CompanionPersona,
  mode: CompanionMode,
  memorySummary?: string,
  options?: LocalReplyOptions,
): {reply: string; safetyAlert: boolean; suggestedBreathId: string | null} {
  const nick = options?.userNickname?.trim();
  const dear = nick ? `${nick} جان` : 'دوست خوبم';
  const length = options?.replyLength || 'balanced';

  if (hasLocalCrisisSignal(message)) {
    return {
      safetyAlert: true,
      suggestedBreathId: 'calm-46',
      reply:
        `${dear}، دلم می‌خواهد همین لحظه بدانی که درد تو واقعی است و لازم نیست یک تنه بارش را بکشی. همین الان با یک انسان مهربان و متخصص یا یکی از نزدیکانت تماس بگیر؛ کنار تو هستند:\n• اورژانس اجتماعی: ۱۲۳\n• خط مشاوره رایگان بهزیستی: ۱۴۸۰\n• اورژانس پزشکی: ۱۱۵`,
    };
  }

  const lower = message.replace(/\u200c/g, ' ').toLowerCase();
  const isAnxious = /استرس|اضطراب|نگران|ترس|تپش|دلشوره|پانیک/.test(lower);
  const isSleep = /خواب|بی خواب|نصف شب|خسته|بیدار/.test(lower);
  const isMoney = /پول|بدهی|گرانی|اجاره|مالی|درآمد|بیکار|قسط/.test(lower);
  const isAnger = /عصبانی|خشم|کلافه|حرص|دعوا|بحث|لجم/.test(lower);
  const isSad = /غمگین|گریه|دلم گرفت|تنها|دلتنگ|ناامید|سوگ|از دست/.test(lower);
  const isWork = /کار|رئیس|فرسود|پروژه|کنکور|امتحان|درس/.test(lower);

  const opener =
    persona === 'wise-elder'
      ? `${dear}، نفسی تازه کن و آسوده بنشین؛ `
      : persona === 'calm-counselor'
        ? `ممنونم ${dear} که این‌قدر صادقانه احساست را در میان گذاشتی. `
        : `${dear}، خیالت راحت باشد که اینجا شنیده می‌شوی؛ `;

  const deepTail =
    length === 'deep'
      ? '\n\nاگر دوست داشتی بیشتر بنویسی، بگو همین الان کدام جمله‌ام بیشتر به دلت نشست یا چه چیزی دلت می‌خواهد همین امروز سبک‌تر شود.'
      : '';

  if (mode === 'just-listen') {
    return {
      safetyAlert: false,
      suggestedBreathId: null,
      reply:
        length === 'short'
          ? `${opener}می‌شنومت و حق داری این‌طور حس کنی. هر چقدر دوست داری بگو، کنارتم.`
          : `${opener}حرفت را با تمام دل می‌شنوم و حق داری الان چنین حالی داشته باشی. قرار نیست عجله کنی یا دنبال راه‌حل بگردی؛ همین‌جا کنارت می‌مانم تا هر چقدر خواستی دلت را سبک کنی.${deepTail}`,
    };
  }

  if (mode === 'night-3am' || isSleep) {
    return {
      safetyAlert: false,
      suggestedBreathId: 'sleep-478',
      reply:
        length === 'short'
          ? `${dear}، الان شب است. شانه‌هایت را رها کن، سه بازدم بلند بکش و بقیه را بسپار به صبح.`
          : `${dear}، شب‌ها همه‌چیز کمی سنگین‌تر از واقعیت دیده می‌شود. تو تا همین‌جا هم خوب از پسش برآمدی. شانه‌هایت را آرام پایین بینداز، سه بازدم بلندتر از دم بکش و اجازه بده حل کردن بقیه‌ی کارها تا فردا استراحت کند.${deepTail}`,
    };
  }

  if (mode === 'anger-vent' || isAnger) {
    return {
      safetyAlert: false,
      suggestedBreathId: 'calm-46',
      reply:
        length === 'short'
          ? `${opener}عصبانی بودنت قابل درک است. یک جرعه آب بنوش و چند ثانیه فاصله بگیر؛ کنارتم.`
          : `${opener}خشم تو نشانه‌ی این است که یک چیز برایت مهم بوده یا به تو فشار آمده. حق داری تخلیه شوی؛ بدون آنکه خودت را سرزنش کنی. اگر برایت ممکن است، یک لیوان آب خنک بنوش، کمی از فضا فاصله بگیر و هر وقت آرام‌تر شدی دوباره ادامه بده.${deepTail}`,
    };
  }

  if (mode === 'after-fight') {
    return {
      safetyAlert: false,
      suggestedBreathId: 'calm-46',
      reply:
        length === 'short'
          ? `${opener}بعد از بحث بدن خسته می‌شود. آرام نگه داشتن خودت و انتخاب زمان بهتر، دست توست.`
          : `${opener}بعد از یک گفت‌وگوی پرتنش، بدن هنوز در حالت دفاع است و طبیعی است که دلت سنگین باشد. بیا با مهربانی دو چیز را جدا کنیم: واکنش دیگران در دست تو نیست، اما مراقبت از آرامشِ خودت و انتخاب زمان مناسب برای ادامه‌ی حرف دست توست.${deepTail}`,
    };
  }

  if (mode === 'hard-decision') {
    return {
      safetyAlert: false,
      suggestedBreathId: null,
      reply:
        length === 'short'
          ? `${opener}از این دو سؤال شروع کن: کدام گزینه آرامش بیشتری به تو می‌دهد و کوچک‌ترین قدم آزمایشی‌اش چیست؟`
          : `${opener}قرار نیست یک‌شبه بهترین تصمیم دنیا را بگیری. فقط با این سه پرسش آرام، کمی روشن‌تر ببین:\n۱) اگر شش ماه بعد به امروز نگاه کنی، کدام انتخاب دلِ آرام‌تری برایت می‌سازد؟\n۲) کوچک‌ترین قدم کم‌خطر قبل از تصمیم قطعی چیست؟\n۳) از اشتباه کردن می‌ترسی یا از نگاه دیگران؟${deepTail}`,
    };
  }

  const cleanMem = memorySummary?.replace(/^حال‌های اخیر کاربر:\s*/, '').trim();
  const memNote =
    cleanMem && length !== 'short'
      ? ` یادم هست این روزها بیشتر حالِ «${cleanMem}» را داشتی؛ کاملاً حق داری اگر کمی خسته باشی.`
      : '';

  if (isMoney) {
    return {
      safetyAlert: false,
      suggestedBreathId: 'calm-46',
      reply:
        length === 'short'
          ? `${opener}فشار مالی سنگین است؛ الان فقط به یک قدم کوچک همین هفته فکر کن.`
          : `${opener}نگرانی از گرانی و آینده‌ی مالی توان آدم را می‌گیرد و اصلاً چیز کوچکی نیست.${memNote} الان قرار نیست کل سال را یکجا حل کنی؛ فقط روی «ضروری‌ترین‌های همین هفته» و یک کار کوچک امروز تکیه کن. هر وقت خواستی می‌توانیم با هم جمله‌ای محترمانه برای گفت‌وگو با خانواده بسازیم.${deepTail}`,
    };
  }

  if (isAnxious) {
    return {
      safetyAlert: false,
      suggestedBreathId: 'calm-46',
      reply:
        length === 'short'
          ? `${opener}جای تو امن است. ۴ ثانیه آرام دم و ۶ ثانیه بازدم طولانی بکش.`
          : `${opener}وقتی دلشوره می‌آید، ذهن همه‌چیز را تندتر و نزدیک‌تر نشان می‌دهد.${memNote} همین لحظه تو در امانی؛ بیا اول بدن را آرام کنیم: چهار ثانیه از بینی دم بگیر و شش ثانیه خیلی نرم و آهسته بازدم بده. همین سه بار تکرارش فشار اضطراب را آرام‌تر می‌کند.${deepTail}`,
    };
  }

  if (isSad) {
    return {
      safetyAlert: false,
      suggestedBreathId: null,
      reply:
        length === 'short'
          ? `${opener}دلتنگی بخش انسانی ماست؛ امروز با خودت خیلی مهربان باش.`
          : `${opener}روزهای سنگین و دلتنگی نشانه‌ی ضعف تو نیستند؛ نشانه‌ی این‌اند که قلب زنده‌ای داری.${memNote} قرار نیست همیشه قوی و پرانرژی باشی. امروز فقط یک کار لطیف برای خودت کنار بگذار — یک چای تازه، چند دقیقه هوای تازه یا تکیه دادن در سکوت.${deepTail}`,
    };
  }

  if (isWork) {
    return {
      safetyAlert: false,
      suggestedBreathId: null,
      reply:
        length === 'short'
          ? `${opener}فقط یکی از کارها را بردار و ۱۵ دقیقه آرام پیش ببر؛ بقیه‌اش می‌ماند.`
          : `${opener}به نظر می‌رسد بار کار یا درس امروز سنگین‌تر از توان همیشگی‌ات بوده.${memNote} لازم نیست همه‌چیز را یکجا تمام کنی؛ یکی از کارها را انتخاب کن، فقط پانزده دقیقه با آرامش روی آن بمان و بعد پنج دقیقه به چشم‌ها و ذهنت استراحت بده.${deepTail}`,
    };
  }

  return {
    safetyAlert: false,
    suggestedBreathId: null,
    reply:
      length === 'short'
        ? `${opener}کنارت هستم. الان بیشتر به شنیده شدن نیاز داری یا یک راه ساده؟`
        : `${opener}حرفت را با جان و دل خواندم و خوشحالم که اینجا به خودت اجازه می‌دهی راحت باشی.${memNote} اگر بخواهی با یک کلمه بگویی، الان بیشتر به «آرامش و سکوت»، «شنیده شدن» یا «یک قدم ساده» نیاز داری؟${deepTail}`,
  };
}

export function buildLocalTellMe(feeling: string, energy: string, situation: string) {
  if (hasLocalCrisisSignal(situation)) {
    return {
      safetyAlert: true,
      reflection:
        'شنیدن این درد واقعاً سنگین است. تو ارزشمند هستی و لازم نیست این لحظه را تنها بگذرانی. همین حالا با اورژانس اجتماعی (۱۲۳)، خط ۱۴۸۰ یا اورژانس ۱۱۵ تماس بگیر.',
      gentleQuestion: 'آیا الان کسی هست که بتوانی صدایش را بشنوی یا پیام کوتاهی برایش بفرستی؟',
      microAction: 'فقط گوشی را در دست بگیر و با ۱۲۳ یا یکی از عزیزانت تماس بگیر.',
    };
  }
  const lowEnergy = /کم|خسته|تمام|صفر/.test(energy);
  return {
    safetyAlert: false,
    reflection: `اینکه با حس «${feeling}» و انرژی «${energy}» از پسِ این موقعیت برمی‌آیی یعنی فشار واقعی روی شانه‌هایت بوده. حق داری مکث کنی و با خودت مثل یک دوست مهربان رفتار کنی.`,
    gentleQuestion: 'اگر قرار باشد فقط به امروز فکر کنی، کدام تکه‌ی کوچک از این ماجرا دست خودت است؟',
    microAction: lowEnergy
      ? 'دو دقیقه از صفحه فاصله بگیر، جرعه‌ای آب بنوش و سه بازدم بلند و نرم بکش.'
      : 'یک خط کوتاه از کوچک‌ترین قدم ممکن بنویس و باقی نگرانی‌ها را برای بعد نگه دار.',
  };
}

export function buildLocalTaarof(relation: string, scenario: string) {
  const lower = scenario.replace(/\u200c/g, ' ');
  const isMoney = /پول|تخفیف|قرض|حق‌الزحمه|قیمت|خرج/.test(lower);
  const isWork = /کار|اضاف|وظیفه|زحمت|سفارش|پروژه/.test(lower);
  if (isMoney) {
    return {
      culturalInsight: `در ارتباط با «${relation}»، تعارف مالی معمولاً باعث می‌شود آدم از ترس دلخوری کوتاه بیاید؛ ولی شفافیت محترمانه دوستی و احترام را بهتر حفظ می‌کند.`,
      softReply: 'خیلی ممنون از لطفت؛ شرایطم این روزها طوریه که فعلاً برام امکان تخفیف یا هزینه اضافه نیست.',
      balancedReply: 'از اعتماد و پیشنهادت ممنونم. با احترام، هزینه‌ی واقعی این کار همینی هست که گفتم و پایین‌ترش برام ممکن نیست.',
      firmReply: 'با احترام فراوان، روی همین مبلغ و شرایط ثابت می‌مانم؛ اگر الان براتون مناسب نیست می‌تونیم بذاریم برای بعد.',
    };
  }
  if (isWork) {
    return {
      culturalInsight: `در رابطه با «${relation}»، پذیرفتن کار دیگران فقط برای رد نکردن تعارف، به‌سرعت باعث خستگی و رنجش پنهان می‌شود.`,
      softReply: 'خیلی دوست دارم کمکت کنم، ولی الان سرم شلوغه؛ اگر وقت شد حتماً خبرت می‌کنم.',
      balancedReply: 'ممنونم که به من فکر کردی، ولی برنامه امروز و این هفته‌ام پره و نمی‌تونم این مورد را قبول کنم.',
      firmReply: 'متأسفانه الان امکان پذیرفتن این کار را ندارم؛ امیدوارم زودتر راه‌حل دیگه‌ای پیدا بشه.',
    };
  }
  return {
    culturalInsight: `تعارف با «${relation}» معمولاً برای نشان دادن محبت و احترام است، نه اجبار واقعی. گفتن «نه» با لحن گرم و کوتاه، رابطه‌ات را خراب نمی‌کند.`,
    softReply: 'قربانت برم، خیلی لطف داری ولی امروز واقعاً خسته‌ام؛ ان‌شاءالله یه وقت دیگه با خیال راحت.',
    balancedReply: 'ممنون از دعوت و محبتت، الان برام ممکن نیست ولی خیلی خوشحالم کردی.',
    firmReply: 'خیلی سپاسگزارم، تصمیمم اینه که الان نرم / قبول نکنم؛ براتون آرزوی وقت خوبی دارم.',
  };
}

export function buildLocalCbtReframe(context: string, thought: string) {
  const lower = thought.replace(/\u200c/g, ' ');
  if (/هیچ‌وقت|هیچ وقت|هیچ چیز|هیچ‌چیز|همیشه|اصلاً|همه/.test(lower)) {
    return {
      pattern: 'تعمیم یا فکر همه‌یا‌هیچ',
      evidenceCheck: 'آیا حتی یک مثال کوچک در گذشته وجود دارد که اوضاع کمی بهتر از این بوده باشد؟',
      balancedThought: 'شاید الان اوضاع خیلی سخت و کند پیش برود، اما «الان سخت بودن» با «هیچ‌وقت درست نشدن» یکی نیست.',
      controlStep: `برای موقعیت «${context || 'امروز'}»، فقط یک قدم ۱۵ دقیقه‌ای که دست خودت است انتخاب کن.`,
    };
  }
  if (/فاجعه|خراب|بیچاره|بدبخت|نابود/.test(lower)) {
    return {
      pattern: 'بزرگ‌نمایی خطر (فاجعه‌سازی)',
      evidenceCheck: 'بدترین سناریوی واقعی و قابل تحمل چیه و احتمال اینکه بهترین یا میانه‌ترین اتفاق بیفتد چقدره؟',
      balancedThought: 'این وضعیت آزاردهنده است، اما حتماً قابل مدیریت است و من قبلاً هم از لحظات سخت عبور کرده‌ام.',
      controlStep: 'سه نفس عمیق بکش و نگرانی را به دو ستون «دست من است» و «نیست» تقسیم کن.',
    };
  }
  if (/از دست من|متنفر|فکر میکنه|فکر می‌کنه|قضاوت|مسخره/.test(lower)) {
    return {
      pattern: 'ذهن‌خوانی بدون مدرک',
      evidenceCheck: 'آیا واقعاً مدرک قطعی داری یا فقط از روی سکوت و نگرانی حدس می‌زنی؟',
      balancedThought: 'رفتار یا سکوت دیگران بیشتر به خستگی و حال خودشان برمی‌گردد؛ نمی‌توانم ذهنشان را بخوانم.',
      controlStep: 'اگر برایت مهم است، یک پیام ساده و محترمانه برای شفاف شدن موضوع بفرست.',
    };
  }
  return {
    pattern: 'فشار و پیش‌بینی منفی',
    evidenceCheck: 'اگر بهترین دوستت دقیقاً همین فکر را به تو می‌گفت، با مهربانی به او چه جوابی می‌دادی؟',
    balancedThought: 'لازم نیست الان همه‌چیز کامل باشد؛ قدم‌به‌قدم و با اطلاعات واقعی امروز جلو می‌روم.',
    controlStep: `یک کار کوچک ۲ دقیقه‌ای برای «${context || 'الان'}» انجام بده تا حس کنترل برگردد.`,
  };
}

export function analyzeWorryLocally(text: string): {
  bucket: 'control' | 'later';
  suggestedStep: string;
  reason: string;
} {
  const normalized = text.replace(/\u200c/g, ' ').toLowerCase();

  const outOfControl =
    /آینده|تورم|گرانی|دلار|اقتصاد|سیاست|جنگ|زلزله|حرف مردم|قضاوت|گذشته|اگر نشود|اگه نشود|شانس|قسمت|هوا|ترافیک/.test(
      normalized,
    );
  const controllableAction =
    /ایمیل|پیام|زنگ|تماس|پروژه|درس|امتحان|کنکور|برنامه|خواب|ورزش|پزشک|دکتر|قسط|حساب|خرید|اتاق|صحبت|گفتگو|گفت‌وگو|نه گفتن|مرز|کار/.test(
      normalized,
    );

  if (controllableAction && !/تورم|دلار|گرانی|سیاست|جنگ|گذشته/.test(normalized)) {
    return {
      bucket: 'control',
      suggestedStep:
        'فقط کوچک‌ترین اقدام ۱۰ دقیقه‌ای این موضوع را مشخص کن و در تقویم امروزت بگذار.',
      reason: 'این موضوع دست‌کم یک قدم واقعی و قابل‌اجرا دارد که امروز در اختیار خودت است.',
    };
  }

  if (outOfControl) {
    return {
      bucket: 'later',
      suggestedStep: 'این فکر را به صندوقچه بسپار و فقط در «زمان نگرانی» روزانه‌ات مرور کن.',
      reason: 'بخش اصلی این نگرانی خارج از کنترل فوری توست؛ نگه داشتنش در ذهنت الان فقط انرژی می‌گیرد.',
    };
  }

  return {
    bucket: 'control',
    suggestedStep: 'یک کاغذ بردار و فقط یک کار کوچک را که همین امروز از پسش برمی‌آیی بنویس.',
    reason: 'بیاییم ببینیم چه سهم کوچکی از این دغدغه در کنترل توست تا احساس آرامش و تسلط برگردد.',
  };
}

