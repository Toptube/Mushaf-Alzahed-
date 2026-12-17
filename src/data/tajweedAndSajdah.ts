export interface SajdahVerseInfo {
  verseKey: string;
  surahId: number;
  verseNumber: number;
  surahName: string;
  pageNumber: number;
  typeAr: 'سجدة متفق عليها' | 'سجدة على الراجح';
  excerpt: string;
}

export const SAJDAH_VERSES: SajdahVerseInfo[] = [
  {
    verseKey: '7:206',
    surahId: 7,
    verseNumber: 206,
    surahName: 'الأعراف',
    pageNumber: 176,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'وَيُسَبِّحُونَهُ وَلَهُ يَسْجُدُونَ ۩',
  },
  {
    verseKey: '13:15',
    surahId: 13,
    verseNumber: 15,
    surahName: 'الرعد',
    pageNumber: 251,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'وَلِلَّهِ يَسْجُدُ مَن فِي السَّمَاوَاتِ وَالْأَرْضِ',
  },
  {
    verseKey: '16:50',
    surahId: 16,
    verseNumber: 50,
    surahName: 'النحل',
    pageNumber: 272,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'يَخَافُونَ رَبَّهُم مِّن فَوْقِهِمْ وَيَفْعَلُونَ مَا يُؤْمَرُونَ ۩',
  },
  {
    verseKey: '17:109',
    surahId: 17,
    verseNumber: 109,
    surahName: 'الإسراء',
    pageNumber: 293,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'وَيَخِرُّونَ لِلْأَذْقَانِ يَبْكُونَ وَيَزِيدُهُمْ خُشُوعًا ۩',
  },
  {
    verseKey: '19:58',
    surahId: 19,
    verseNumber: 58,
    surahName: 'مريم',
    pageNumber: 309,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'خَرُّوا سُجَّدًا وَبُكِيًّا ۩',
  },
  {
    verseKey: '22:18',
    surahId: 22,
    verseNumber: 18,
    surahName: 'الحج',
    pageNumber: 334,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'أَلَمْ تَرَ أَنَّ اللَّهَ يَسْجُدُ لَهُ مَن فِي السَّمَاوَاتِ',
  },
  {
    verseKey: '22:77',
    surahId: 22,
    verseNumber: 77,
    surahName: 'الحج',
    pageNumber: 341,
    typeAr: 'سجدة على الراجح',
    excerpt: 'يَا أَيُّهَا الَّذِينَ آمَنُوا ارْكَعُوا وَاسْجُدُوا',
  },
  {
    verseKey: '25:60',
    surahId: 25,
    verseNumber: 60,
    surahName: 'الفرقان',
    pageNumber: 365,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'وَإِذَا قِيلَ لَهُمُ اسْجُدُوا لِلرَّحْمَـٰنِ',
  },
  {
    verseKey: '27:26',
    surahId: 27,
    verseNumber: 26,
    surahName: 'النمل',
    pageNumber: 379,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'اللَّهُ لَا إِلَـٰهَ إِلَّا هُوَ رَبُّ الْعَرْشِ الْعَظِيمِ ۩',
  },
  {
    verseKey: '32:15',
    surahId: 32,
    verseNumber: 15,
    surahName: 'السجدة',
    pageNumber: 416,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'إِذَا ذُكِّرُوا بِهَا خَرُّوا سُجَّدًا',
  },
  {
    verseKey: '38:24',
    surahId: 38,
    verseNumber: 24,
    surahName: 'ص',
    pageNumber: 454,
    typeAr: 'سجدة على الراجح',
    excerpt: 'فَاسْتَغْفَرَ رَبَّهُ وَخَرَّ رَاكِعًا وَأَنَابَ ۩',
  },
  {
    verseKey: '41:38',
    surahId: 41,
    verseNumber: 38,
    surahName: 'فصلت',
    pageNumber: 480,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'يُسَبِّحُونَ لَهُ بِاللَّيْلِ وَالنَّهَارِ وَهُمْ لَا يَسْأَمُونَ ۩',
  },
  {
    verseKey: '53:62',
    surahId: 53,
    verseNumber: 62,
    surahName: 'النجم',
    pageNumber: 528,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'فَاسْجُدُوا لِلَّهِ وَاعْبُدُوا ۩',
  },
  {
    verseKey: '84:21',
    surahId: 84,
    verseNumber: 21,
    surahName: 'الانشقاق',
    pageNumber: 589,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'وَإِذَا قُرِئَ عَلَيْهِمُ الْقُرْآنُ لَا يَسْجُدُونَ ۩',
  },
  {
    verseKey: '96:19',
    surahId: 96,
    verseNumber: 19,
    surahName: 'العلق',
    pageNumber: 597,
    typeAr: 'سجدة متفق عليها',
    excerpt: 'كَلَّا لَا تُطِعْهُ وَاسْجُدْ وَاقْتَرِبْ ۩',
  },
];

const sajdahMap = new Map<string, SajdahVerseInfo>();
for (const item of SAJDAH_VERSES) {
  sajdahMap.set(item.verseKey, item);
}

export function getSajdahForVerse(verseKey: string): SajdahVerseInfo | undefined {
  return sajdahMap.get(verseKey);
}

export interface WaqfMarkInfo {
  symbol: string;
  name: string;
  ruling: string;
  example: string;
}

export const WAQF_MARKS: WaqfMarkInfo[] = [
  {
    symbol: 'مـ',
    name: 'علامة الوقف اللازم',
    ruling: 'يلزم الوقف هنا لأن وصل الكلمة بما بعدها قد يغيّر المعنى المقصود.',
    example: '﴿إِنَّمَا يَسْتَجِيبُ الَّذِينَ يَسْمَعُونَ ۘ وَالْمَوْتَىٰ يَبْعَثُهُمُ اللَّهُ﴾',
  },
  {
    symbol: 'قلى',
    name: 'الوقف أولى',
    ruling: 'يجوز الوصل ولكن الوقف على الكلمة هو الأولى والأحسن لتمام المعنى.',
    example: '﴿قُل رَّبِّي أَعْلَمُ بِعِدَّتِهِم مَّا يَعْلَمُهُمْ إِلَّا قَلِيلٌ ۗ﴾',
  },
  {
    symbol: 'صلى',
    name: 'الوصل أولى',
    ruling: 'يجوز الوقف ولكن وصل الكلمة بما بعدها أولى لترابط المعنى.',
    example: '﴿وَإِن يَمْسَسْكَ اللَّهُ بِضُرٍّ فَلَا كَاشِفَ لَهُ إِلَّا هُوَ ۖ﴾',
  },
  {
    symbol: 'ج',
    name: 'الوقف الجائز',
    ruling: 'يجوز الوقف ويجوز الوصل على حدٍّ سواء دون ترجيح.',
    example: '﴿نَّحْنُ نَقُصُّ عَلَيْكَ نَبَأَهُم بِالْحَقِّ ۚ إِنَّهُمْ فِتْيَةٌ﴾',
  },
  {
    symbol: 'لا',
    name: 'علامة عدم الوقف',
    ruling: 'تنهي عن الوقف الاختياري عندها لشدة تعلق الكلام بما بعده.',
    example: '﴿الَّذِينَ تَتَوَفَّاهُمُ الْمَلَائِكَةُ طَيِّبِينَ ۙ يَقُولُونَ سَلَامٌ عَلَيْكُمُ﴾',
  },
  {
    symbol: 'ۛ ۛ',
    name: 'وقف المعانقة (التعانق)',
    ruling: 'نقطتان مثلثتان متعاقبتان؛ إذا وقفت على الموضع الأول فلا تقف على الثاني، والعكس.',
    example: '﴿ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ﴾',
  },
];

export interface TajweedRuleSection {
  id: string;
  title: string;
  colorLight: string;
  colorDark: string;
  items: {
    name: string;
    letters: string;
    description: string;
    example: string;
  }[];
}

export const TAJWEED_RULES_GUIDE: TajweedRuleSection[] = [
  {
    id: 'noon-tanween',
    title: 'أحكام النون الساكنة والتنوين',
    colorLight: '#15803D',
    colorDark: '#4ADE80',
    items: [
      {
        name: 'الإظهار الحلقي',
        letters: 'ء هـ ع ح غ خ',
        description: 'نطق النون الساكنة أو التنوين بوضوح دون غنة زائدة عند حروف الحلق الستة.',
        example: '﴿مِنْ خَوْفٍ﴾ · ﴿عَلِيمٌ حَكِيمٌ﴾',
      },
      {
        name: 'الإدغام (بغنة وبغير غنة)',
        letters: 'ي ر م ل و ن (يرملون)',
        description: 'إدخال النون في الحرف التالي بغنة حركتين في (ينمو)، وبلا غنة في (ل، ر).',
        example: '﴿مَن يَعْمَلْ﴾ · ﴿مِن رَّبِّهِمْ﴾',
      },
      {
        name: 'الإقلاب',
        letters: 'ب',
        description: 'قلب النون الساكنة أو التنوين ميماً مخفاة عند الباء مع غنة حركتين.',
        example: '﴿مِن بَعْدِ﴾ · ﴿سَمِيعٌ بَصِيرٌ﴾',
      },
      {
        name: 'الإخفاء الحقيقي',
        letters: '١٥ حرفاً (باقي الهجاء)',
        description: 'نطق النون بحالة وسط بين الإظهار والإدغام مع غنة حركتين.',
        example: '﴿مِن شَرِّ﴾ · ﴿أَنتُمْ﴾',
      },
    ],
  },
  {
    id: 'meem-qalqalah',
    title: 'أحكام الميم الساكنة والقلقلة',
    colorLight: '#0369A1',
    colorDark: '#38BDF8',
    items: [
      {
        name: 'الإخفاء الشفوي وإدغام المتماثلين',
        letters: 'ب (إخفاء) · م (إدغام)',
        description: 'تُخفى الميم الساكنة عند الباء بغنة، وتُدغم في مثلها بغنة حركتين.',
        example: '﴿تَرْمِيهِم بِحِجَارَةٍ﴾ · ﴿لَهُم مَّغْفِرَةٌ﴾',
      },
      {
        name: 'القلقلة (صغرى وكبرى)',
        letters: 'ق ط ب ج د (قطب جد)',
        description: 'اضطراب الصوت عند النطق بالحرف الساكن؛ صغرى وسط الكلمة، وكبرى عند الوقف.',
        example: '﴿يَخْلُقُ﴾ · ﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾',
      },
    ],
  },
  {
    id: 'mudood',
    title: 'أحكام المدود ومقاديرها',
    colorLight: '#B91C1C',
    colorDark: '#F87171',
    items: [
      {
        name: 'المد الطبيعي',
        letters: 'ا و ي (حركتان)',
        description: 'إطالة الصوت بمقدار حركتين ولا يتوقف على همز أو سكون.',
        example: '﴿قَالَ﴾ · ﴿يَقُولُ﴾ · ﴿قِيلَ﴾',
      },
      {
        name: 'المد الواجب المتصل',
        letters: '٤ أو ٥ حركات',
        description: 'أن يأتي حرف المد وبعده همزة في نفس الكلمة.',
        example: '﴿السَّمَاءِ﴾ · ﴿جَاءَ﴾ · ﴿سِيءَ﴾',
      },
      {
        name: 'المد الجائز المنفصل',
        letters: '٢ أو ٤ أو ٥ حركات',
        description: 'أن يأتي حرف المد في آخر الكلمة والهمزة في أول الكلمة التالية.',
        example: '﴿يَا أَيُّهَا﴾ · ﴿إِنَّا أَعْطَيْنَاكَ﴾',
      },
      {
        name: 'المد اللازم (الكلمي والحرفي)',
        letters: '٦ حركات لزوماً',
        description: 'أن يأتي بعد حرف المد سكون أصلي لازم وصلاً ووقفاً.',
        example: '﴿الضَّالِّينَ﴾ · ﴿الم﴾ · ﴿ق﴾',
      },
    ],
  },
];
