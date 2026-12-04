export type ReadingMode = 'mushaf' | 'madinah' | 'tafseer' | 'meanings' | 'translation' | 'bilingual';

export const JUZ_MAP = [{j:1,s:1,a:1},{j:2,s:2,a:142},{j:3,s:2,a:253},{j:4,s:3,a:93},{j:5,s:4,a:24},{j:6,s:4,a:148},{j:7,s:5,a:82},{j:8,s:6,a:111},{j:9,s:7,a:88},{j:10,s:8,a:41},{j:11,s:9,a:93},{j:12,s:11,a:6},{j:13,s:12,a:53},{j:14,s:15,a:1},{j:15,s:17,a:1},{j:16,s:18,a:75},{j:17,s:21,a:1},{j:18,s:23,a:1},{j:19,s:25,a:21},{j:20,s:27,a:56},{j:21,s:29,a:46},{j:22,s:33,a:31},{j:23,s:36,a:28},{j:24,s:39,a:32},{j:25,s:41,a:47},{j:26,s:46,a:1},{j:27,s:51,a:31},{j:28,s:58,a:1},{j:29,s:67,a:1},{j:30,s:78,a:1}];

export const HIZB_QUARTERS = [1,1,20,31,43,51,61,71,75,83,88,94,99,102,105,107,113,117,122,125,129,133,137,140,144,147,151,154,159,162,164,165,167,171,174,176,178,181,183,187,190,193,196,198,199,201,202,204,206,207,208,209,210,211,213,214,215,217,218,219,220,221,221,222,223,224,225,226,227,227,228,229,229,230,231,231,232,233,233,234,234,235,235,236,236,236,237,237,237,238,238,238,238,239,239,239,239,239,239,239,240,240,240,240,240,240,240,240,240,240,240,240,240,240];

export const SAJDAH_LOCATIONS = [{s:7, a:206}, {s:13, a:15}, {s:16, a:50}, {s:17, a:109}, {s:19, a:58}, {s:22, a:18}, {s:22, a:77}, {s:25, a:60}, {s:27, a:26}, {s:32, a:15}, {s:38, a:24}, {s:41, a:38}, {s:53, a:62}, {s:84, a:21}, {s:96, a:19}];
export const THEMES = {
    black: { id: "black", name: "افتراضي", bg: "#ffffff", text: "#000000", font: "var(--font-amiri)", barBg: "#FCECA2", barText: "#000000", barBorder: "#C9852B", btnBg: "#E6C153", btnText: "#000000", btnBorder: "1.5px solid #C6982B", accent: "#C97E28", accentText: "#ffffff", modalBg: "#FDF6D7", modalText: "#000000", headerBg: "#FCECA2", headerText: "#000000", cardBg: "#FCECA2", cardText: "#000000", cardBorder: "1.5px solid #C9852B", sajdah: "#A86424", highlightText: "#C97E28", verseBracket: "#C9A53B", verseNumber: "#B93838" },
    night_sky: { id: "night_sky", name: "أزرق", bg: "#ffffff", text: "#000000", font: "var(--font-amiri)", barBg: "#FFFFFF", barText: "#1E7AA8", barBorder: "#C9EBFC", btnBg: "#207AA8", btnText: "#FFFFFF", accent: "#2084B8", accentText: "#ffffff", modalBg: "#E6F4FD", modalText: "#000000", headerBg: "#FFFFFF", headerText: "#1E7AA8", cardBg: "#C9EBFC", cardText: "#000000", cardBorder: "1.5px solid #68C6F2", sajdah: "#207AA8", highlightText: "#2084B8", verseBracket: "#319F5E" },
    green: { id: "green", name: "أخضر", bg: "#ffffff", text: "#000000", font: "var(--font-amiri)", barBg: "#FFFFFF", barText: "#1E8264", barBorder: "#C1F2DC", btnBg: "#1E8264", btnText: "#FFFFFF", accent: "#22916F", accentText: "#ffffff", modalBg: "#DFF7EC", modalText: "#000000", headerBg: "#FFFFFF", headerText: "#1E8264", cardBg: "#C1F2DC", cardText: "#000000", cardBorder: "1.5px solid #5CCBA1", sajdah: "#1E8264", highlightText: "#22916F", verseBracket: "#C9852B" },
    maroon: { id: "maroon", name: "نبيتي", bg: "#ffffff", text: "#000000", font: "var(--font-amiri)", barBg: "#FFFFFF", barText: "#963250", barBorder: "#FBDDE1", btnBg: "#963250", btnText: "#FFFFFF", accent: "#963250", accentText: "#ffffff", modalBg: "#FDECEF", modalText: "#000000", headerBg: "#FFFFFF", headerText: "#963250", cardBg: "#FBDDE1", cardText: "#000000", cardBorder: "1.5px solid #EC9AA7", sajdah: "#963250", highlightText: "#963250", verseBracket: "#319F5E" },
    gold: { id: "gold", name: "ذهبي", bg: "#ffffff", text: "#000000", font: "var(--font-amiri)", barBg: "#FBEBA5", barText: "#A86424", barBorder: "#C4962E", btnBg: "#E6C153", btnText: "#000000", btnBorder: "1.5px solid #C4962E", accent: "#C4962E", accentText: "#ffffff", modalBg: "#FDF6D7", modalText: "#000000", headerBg: "#FBEBA5", headerText: "#A86424", cardBg: "#FBEBA5", cardText: "#000000", cardBorder: "1.5px solid #C4962E", sajdah: "#A86424", highlightText: "#C97E28", verseBracket: "#C9A53B", verseNumber: "#B93838" },
    deep_black: { id: "deep_black", name: "اسود غامق", bg: "#000000", text: "#ffffff", font: "var(--font-amiri)", barBg: "#000000", barText: "#ffffff", barBorder: "#333333", btnBg: "#141414", btnText: "#ffffff", btnBorder: "1.5px solid #333333", accent: "#27272a", accentText: "#ffffff", modalBg: "#0A0A0A", modalText: "#ffffff", headerBg: "#000000", headerText: "#ffffff", cardBg: "#141414", cardText: "#ffffff", cardBorder: "1.5px solid #333333", sajdah: "#fbbf24", highlightText: "#f59e0b", verseBracket: "#fbbf24", verseNumber: "#38bdf8" }
};

export const LIGHT_THEME_IDS = ['black', 'night_sky', 'green', 'maroon', 'gold'];

export const DARK_THEME_IDS = ['deep_black'];

const LEGACY_THEME_BG_COLORS = new Set(['#fef9c3', '#e0f2fe', '#d1fae5', '#ffe4e6']);

export const isLegacyThemeBgColor = (color?: string | null): boolean =>
    typeof color === 'string' && LEGACY_THEME_BG_COLORS.has(color.trim().toLowerCase());

export const isDarkQuranTheme = (theme?: any): boolean => {
    if (!theme) return false;
    const themeId = typeof theme === 'string' ? theme : theme.id;
    if (themeId && (DARK_THEME_IDS.includes(themeId) || themeId === 'night' || themeId === 'deep_black')) return true;
    const bg = typeof theme?.bg === 'string' ? theme.bg.toLowerCase() : '';
    const text = typeof theme?.text === 'string' ? theme.text.toLowerCase() : '';
    if (text === '#ffffff' && bg && bg !== '#ffffff') return true;
    return false;
};

export const THEME_NAMES_EN: Record<string, string> = {
    black: "Default",
    night_sky: "Blue",
    green: "Green",
    maroon: "Maroon",
    gold: "Gold",
    deep_black: "Deep Black"
};

export const FONT_NAMES_EN: Record<string, string> = {
    "الملك فهد": "King Fahd",
    "الأميري": "Amiri Quran",
    "الجلزار": "Gulzar",
    "كتاب المصحف": "Kitab Mushaf",
    "شهرزاد": "Scheherazade",
    "نسخ أميري": "Amiri Naskh",
    "نسخ المدينة": "Noto Naskh",
    "نسخ تراثي": "Lateef Classic",
    "خط مغربي": "Harmattan",
    "نستعليق هندي": "IndoPak",
    // Legacy aliases for safe fallback display
    "نسخ": "Amiri Naskh",
    "نسخ حديث": "Noto Naskh Arabic",
    "تراثي": "Lateef (Classic Naskh)",
    "حفص": "Amiri Quran",
    "مجود": "Scheherazade New"
};

export interface ReaderItem {
    id: string;
    name: string;
    isEnglish?: boolean;
    language?: 'en' | 'ar';
    subTitle?: string;
    subTitleEn?: string;
}

export const BILINGUAL_READER_ID = 'MultiLanguage/Basfar_Walk_192kbps';
export const TRANSLATION_READER_ID = 'English/Sahih_Intnl_Ibrahim_Walk_192kbps';
export const DEFAULT_ARABIC_READER_ID = 'Abu_Bakr_Ash-Shaatree_128kbps';

export const BILINGUAL_READER: ReaderItem = {
    id: BILINGUAL_READER_ID,
    name: 'عبدالله بصفر وابراهيم والك En',
    isEnglish: true,
    language: 'en',
    subTitle: 'تلاوة عربية متبوعة بالترجمة الإنجليزية',
    subTitleEn: 'Arabic Recitation + English Translation'
};

export const TRANSLATION_READER: ReaderItem = {
    id: TRANSLATION_READER_ID,
    name: 'ابراهيم والك En',
    isEnglish: true,
    language: 'en',
    subTitle: 'ترجمة صوتية كاملة بالإنجليزية',
    subTitleEn: 'Complete English Audio Translation'
};

export const isEnglishReader = (r: ReaderItem | string): boolean => {
    const id = typeof r === 'string' ? r : r.id;
    return (
        id === BILINGUAL_READER_ID || 
        id === TRANSLATION_READER_ID || 
        id.startsWith('English/') || 
        id.startsWith('MultiLanguage/') || 
        id.toLowerCase().includes('walk')
    );
};

export const ARABIC_READERS: ReaderItem[] = [
    { id: 'Ibrahim_Akhdar_32kbps', name: 'إبراهيم الأخضر' },
    { id: 'Abu_Bakr_Ash-Shaatree_128kbps', name: 'أبو بكر الشاطري' },
    { id: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net', name: 'أحمد بن علي العجمي' },
    { id: 'Ahmed_Neana_128kbps', name: 'أحمد نعينع' },
    { id: 'Akram_AlAlaqimy_128kbps', name: 'أكرم العلاقمي' },
    { id: 'Ayman_Sowaid_64kbps', name: 'أيمن سويد' },
    { id: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps', name: 'خالد القحطاني' },
    { id: 'khalefa_al_tunaiji_64kbps', name: 'خليفة الطنيجي' },
    { id: 'Ghamadi_40kbps', name: 'سعد الغامدي' },
    { id: 'Saood%20bin%20Ibraaheem%20Ash-Shuraym_128kbps', name: 'سعود الشريم' },
    { id: 'Sahl_Yassin_128kbps', name: 'سهل ياسين' },
    { id: 'Parhizgar_48kbps', name: 'شهريار بارهيزجار' },
    { id: 'Salah_Al_Budair_128kbps', name: 'صلاح البدير' },
    { id: 'Salaah_AbdulRahman_Bukhatir_128kbps', name: 'صلاح بو خاطر' },
    { id: 'Abdul_Basit_Mujawwad_128kbps', name: 'عبدالباسط عبدالصمد مجود' },
    { id: 'Abdul_Basit_Murattal_192kbps', name: 'عبدالباسط عبدالصمد مرتل' },
    { id: 'Abdurrahmaan_As-Sudais_192kbps', name: 'عبدالرحمن السديس' },
    { id: 'Abdullah_Basfar_192kbps', name: 'عبدالله بصفر' },
    { id: 'Abdullah_Matroud_128kbps', name: 'عبدالله مطرود' },
    { id: 'aziz_alili_128kbps', name: 'عزيز عليلي' },
    { id: 'Hudhaify_128kbps', name: 'علي الحذيفي' },
    { id: 'Ali_Jaber_64kbps', name: 'علي جابر' },
    { id: 'Ali_Hajjaj_AlSuesy_128kbps', name: 'علي حجاج السويسي' },
    { id: 'Fares_Abbad_64kbps', name: 'فارس عباد' },
    { id: 'Karim_Mansoori_40kbps', name: 'كريم منصوري' },
    { id: 'MaherAlMuaiqly128kbps', name: 'ماهر المعيقلي' },
    { id: 'Muhsin_Al_Qasim_192kbps', name: 'محسن القاسم' },
    { id: 'Muhammad_Ayyoub_128kbps', name: 'محمد أيوب' },
    { id: 'Muhammad_Jibreel_128kbps', name: 'محمد جبريل' },
    { id: 'Minshawy_Mujawwad_192kbps', name: 'محمد صديق المنشاوي مجود' },
    { id: 'Minshawy_Murattal_128kbps', name: 'محمد صديق المنشاوي مرتل' },
    { id: 'Minshawy_Teacher_128kbps', name: 'محمد صديق المنشاوي معلم' },
    { id: 'Muhammad_AbdulKareem_128kbps', name: 'محمد عبدالكريم' },
    { id: 'Mohammad_al_Tablaway_128kbps', name: 'محمود الطبلاوي' },
    { id: 'Husary_128kbps', name: 'محمود خليل الحصري' },
    { id: 'Husary_128kbps_Mujawwad', name: 'محمود خليل الحصري مجود' },
    { id: 'Husary_Muallim_128kbps', name: 'محمود خليل الحصري معلم' },
    { id: 'mahmoud_ali_al_banna_32kbps', name: 'محمود علي البنا' },
    { id: 'Alafasy_128kbps', name: 'مشاري العفاسي' },
    { id: 'Mustafa_Ismail_48kbps', name: 'مصطفى إسماعيل' },
    { id: 'Nasser_Alqatami_128kbps', name: 'ناصر القطامي' },
    { id: 'Nabil_Rifa3i_48kbps', name: 'نبيل الرفاعي' },
    { id: 'Hani_Rifai_192kbps', name: 'هاني الرفاعي' },
    { id: 'Yasser_Ad-Dussary_128kbps', name: 'ياسر الدوسري' },
    { id: 'Yaser_Salamah_128kbps', name: 'ياسر سلامة' }
];

export const READERS: ReaderItem[] = [
    ...ARABIC_READERS,
    BILINGUAL_READER,
    TRANSLATION_READER
];

export const MEMORIZATION_READERS: ReaderItem[] = ARABIC_READERS;

export const getReadersForMode = (
    mode: ReadingMode = 'mushaf', 
    baseReaders: ReaderItem[] = READERS
): ReaderItem[] => {
    if (mode === 'bilingual') {
        return [BILINGUAL_READER];
    }
    if (mode === 'translation') {
        return [TRANSLATION_READER];
    }
    // If a custom list of readers is passed (e.g. 250 reciters from ListenQuran), use it
    if (baseReaders && baseReaders !== READERS) {
        return baseReaders;
    }
    // For 'mushaf', 'tafseer', 'meanings': ONLY Arabic reciters!
    return ARABIC_READERS;
};

export const getDefaultReaderForMode = (mode: ReadingMode = 'mushaf'): string => {
    if (mode === 'bilingual') return BILINGUAL_READER_ID;
    if (mode === 'translation') return TRANSLATION_READER_ID;
    return DEFAULT_ARABIC_READER_ID;
};

export const getValidReaderForMode = (
    mode: ReadingMode = 'mushaf', 
    currentReaderId?: string
): string => {
    if (mode === 'bilingual') return BILINGUAL_READER_ID;
    if (mode === 'translation') return TRANSLATION_READER_ID;
    // For mushaf, tafseer, meanings:
    if (!currentReaderId || isEnglishReader(currentReaderId)) {
        return DEFAULT_ARABIC_READER_ID;
    }
    const exists = ARABIC_READERS.some(r => r.id === currentReaderId);
    return exists ? currentReaderId : DEFAULT_ARABIC_READER_ID;
};
export const TAFSEERS = [
    { id: 'ar.jalalayn', name: 'تفسير الجلالين', englishName: 'Tafseer Al-Jalalayn' },
    { id: 'ar.muyassar', name: 'التفسير الميسر', englishName: 'Al-Tafseer Al-Muyassar' },
    { id: 'ar.baghawi', name: 'تفسير البغوي', englishName: 'Tafseer Al-Baghawi' },
    { id: 'ar.qurtubi', name: 'تفسير القرطبي', englishName: 'Tafseer Al-Qurtubi' },
    { id: 'ar.waseet', name: 'التفسير الوسيط', englishName: 'Al-Tafseer Al-Waseet' }
];

export const TAFSEER_NAMES_EN: Record<string, string> = {
    'ar.jalalayn': 'Tafseer Al-Jalalayn',
    'ar.muyassar': 'Al-Tafseer Al-Muyassar',
    'ar.baghawi': 'Tafseer Al-Baghawi',
    'ar.qurtubi': 'Tafseer Al-Qurtubi',
    'ar.waseet': 'Al-Tafseer Al-Waseet'
};

export const getTafseerDisplayName = (tafseerId: string, lang: 'ar' | 'en' = 'ar'): string => {
    if (lang === 'en') {
        return TAFSEER_NAMES_EN[tafseerId] || TAFSEERS.find(t => t.id === tafseerId)?.englishName || 'Tafseer';
    }
    return TAFSEERS.find(t => t.id === tafseerId)?.name || 'التفسير';
};

export interface FontItem {
    id: string;
    name: string;
    nameEn?: string;
    category?: 'serif' | 'sans-serif' | 'display';
    previewEn?: string;
}

export const FONTS: FontItem[] = [
    { id: "var(--font-hafs-uthmani)", name: "الملك فهد", nameEn: "King Fahd" },
    { id: "var(--font-amiri-quran)", name: "الأميري", nameEn: "Amiri Quran" },
    { id: "var(--font-gulzar)", name: "الجلزار", nameEn: "Gulzar" },
    { id: "var(--font-kitab)", name: "كتاب المصحف", nameEn: "Kitab Mushaf" },
    { id: "var(--font-scheherazade)", name: "شهرزاد", nameEn: "Scheherazade" },
    { id: "var(--font-amiri)", name: "نسخ أميري", nameEn: "Amiri Naskh" },
    { id: "var(--font-noto)", name: "نسخ المدينة", nameEn: "Noto Naskh" },
    { id: "var(--font-lateef)", name: "نسخ تراثي", nameEn: "Lateef Classic" },
    { id: "var(--font-harmattan)", name: "خط مغربي", nameEn: "Harmattan" },
    { id: "var(--font-indopak)", name: "نستعليق هندي", nameEn: "IndoPak" }
];

const LEGACY_FONT_ALIASES: Record<string, string> = {
    "'KFGQPC Uthman Taha Naskh'": "var(--font-hafs-uthmani)",
    "'Me Quran'": "var(--font-me-quran)",
    "var(--font-qalam)": "var(--font-noto)",
    "var(--font-hafs)": "var(--font-hafs-uthmani)",
    "var(--font-warsh)": "var(--font-harmattan)",
    "var(--font-naskh)": "var(--font-noto)"
};

export const normalizeQuranFontId = (fontId?: string | null, readingMode?: ReadingMode | string): string => {
    if (readingMode === 'translation') {
        if (fontId && ENGLISH_FONTS.some(f => f.id === fontId)) return fontId;
        return ENGLISH_FONTS[0].id;
    }
    if (!fontId) return "var(--font-amiri)";
    const mapped = LEGACY_FONT_ALIASES[fontId] || fontId;
    if (FONTS.some(f => f.id === mapped)) return mapped;
    return "var(--font-amiri)";
};

export const ENGLISH_FONTS: FontItem[] = [
    { id: "'EB Garamond', Garamond, serif", name: "إي بي جاراموند", nameEn: "EB Garamond (Sacred)", category: "serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Cinzel', Georgia, serif", name: "سينزل الملكي", nameEn: "Cinzel (Royal)", category: "serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Merriweather', Georgia, serif", name: "ميريويذر", nameEn: "Merriweather (Book)", category: "serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Playfair Display', serif", name: "بليفير ديسبلاي", nameEn: "Playfair (Display)", category: "display", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Cormorant Garamond', serif", name: "كورمورانت", nameEn: "Cormorant (Literary)", category: "serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Lora', Georgia, serif", name: "لورا", nameEn: "Lora (Calligraphic)", category: "serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Spectral', Georgia, serif", name: "سبيكترال", nameEn: "Spectral (Editorial)", category: "serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Alegreya', serif", name: "اليجريا", nameEn: "Alegreya (Classic)", category: "serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Philosopher', sans-serif", name: "فيلوسوفر", nameEn: "Philosopher (Grace)", category: "sans-serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Montserrat', sans-serif", name: "مونتسيرات", nameEn: "Montserrat (Modern)", category: "sans-serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Inter', sans-serif", name: "إنتر الحديث", nameEn: "Inter (Clean Sans)", category: "sans-serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Poppins', sans-serif", name: "بوبنز", nameEn: "Poppins (Geometric)", category: "sans-serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Outfit', sans-serif", name: "أوتفيت", nameEn: "Outfit (Contemporary)", category: "sans-serif", previewEn: "In the name of Allah, the Entirely Merciful" },
    { id: "'Cinzel Decorative', serif", name: "سينزل المزين", nameEn: "Cinzel Decorative (Artistic)", category: "display", previewEn: "In the name of Allah, the Entirely Merciful" }
];

export const getFontsForMode = (mode: ReadingMode | string = 'mushaf'): FontItem[] => {
    if (mode === 'translation') {
        return ENGLISH_FONTS;
    }
    return FONTS;
};

export const getDefaultFontForMode = (mode: ReadingMode | string = 'mushaf'): string => {
    if (mode === 'translation') {
        return "'EB Garamond', Garamond, serif";
    }
    return "var(--font-amiri)";
};

export const BILINGUAL_ENGLISH_FONT_MAP: Record<string, string> = {
    "var(--font-hafs-uthmani)": "'Cinzel', Georgia, serif",
    "var(--font-amiri-quran)": "'EB Garamond', Garamond, serif",
    "var(--font-me-quran)": "'Playfair Display', serif",
    "var(--font-kitab)": "'Merriweather', serif",
    "var(--font-scheherazade)": "'Lora', Georgia, serif",
    "var(--font-amiri)": "'EB Garamond', Garamond, serif",
    "var(--font-noto)": "'Inter', -apple-system, sans-serif",
    "var(--font-lateef)": "'Alegreya', serif",
    "var(--font-harmattan)": "'Spectral', serif",
    "var(--font-indopak)": "'Cormorant Garamond', serif"
};

export const getBilingualEnglishFont = (arabicFontId: string): string => {
    const normalized = normalizeQuranFontId(arabicFontId);
    return BILINGUAL_ENGLISH_FONT_MAP[normalized] || "'EB Garamond', Garamond, serif";
};

export const SURAH_INFO: Record<number, { ayahs: number, type: string }> = {
    1: { ayahs: 7, type: "مكية" },
    2: { ayahs: 286, type: "مدنية" },
    3: { ayahs: 200, type: "مدنية" },
    4: { ayahs: 176, type: "مدنية" },
    5: { ayahs: 120, type: "مدنية" },
    6: { ayahs: 165, type: "مكية" },
    7: { ayahs: 206, type: "مكية" },
    8: { ayahs: 75, type: "مدنية" },
    9: { ayahs: 129, type: "مدنية" },
    10: { ayahs: 109, type: "مكية" },
    11: { ayahs: 123, type: "مكية" },
    12: { ayahs: 111, type: "مكية" },
    13: { ayahs: 43, type: "مدنية" },
    14: { ayahs: 52, type: "مكية" },
    15: { ayahs: 99, type: "مكية" },
    16: { ayahs: 128, type: "مكية" },
    17: { ayahs: 111, type: "مكية" },
    18: { ayahs: 110, type: "مكية" },
    19: { ayahs: 98, type: "مكية" },
    20: { ayahs: 135, type: "مكية" },
    21: { ayahs: 112, type: "مكية" },
    22: { ayahs: 78, type: "مدنية" },
    23: { ayahs: 118, type: "مكية" },
    24: { ayahs: 64, type: "مدنية" },
    25: { ayahs: 77, type: "مكية" },
    26: { ayahs: 227, type: "مكية" },
    27: { ayahs: 93, type: "مكية" },
    28: { ayahs: 88, type: "مكية" },
    29: { ayahs: 69, type: "مكية" },
    30: { ayahs: 60, type: "مكية" },
    31: { ayahs: 34, type: "مكية" },
    32: { ayahs: 30, type: "مكية" },
    33: { ayahs: 73, type: "مدنية" },
    34: { ayahs: 54, type: "مكية" },
    35: { ayahs: 45, type: "مكية" },
    36: { ayahs: 83, type: "مكية" },
    37: { ayahs: 182, type: "مكية" },
    38: { ayahs: 88, type: "مكية" },
    39: { ayahs: 75, type: "مكية" },
    40: { ayahs: 85, type: "مكية" },
    41: { ayahs: 54, type: "مكية" },
    42: { ayahs: 53, type: "مكية" },
    43: { ayahs: 89, type: "مكية" },
    44: { ayahs: 59, type: "مكية" },
    45: { ayahs: 37, type: "مكية" },
    46: { ayahs: 35, type: "مكية" },
    47: { ayahs: 38, type: "مدنية" },
    48: { ayahs: 29, type: "مدنية" },
    49: { ayahs: 18, type: "مدنية" },
    50: { ayahs: 45, type: "مكية" },
    51: { ayahs: 60, type: "مكية" },
    52: { ayahs: 49, type: "مكية" },
    53: { ayahs: 62, type: "مكية" },
    54: { ayahs: 55, type: "مكية" },
    55: { ayahs: 78, type: "مدنية" },
    56: { ayahs: 96, type: "مكية" },
    57: { ayahs: 29, type: "مدنية" },
    58: { ayahs: 22, type: "مدنية" },
    59: { ayahs: 24, type: "مدنية" },
    60: { ayahs: 13, type: "مدنية" },
    61: { ayahs: 14, type: "مدنية" },
    62: { ayahs: 11, type: "مدنية" },
    63: { ayahs: 11, type: "مدنية" },
    64: { ayahs: 18, type: "مدنية" },
    65: { ayahs: 12, type: "مدنية" },
    66: { ayahs: 12, type: "مدنية" },
    67: { ayahs: 30, type: "مكية" },
    68: { ayahs: 52, type: "مكية" },
    69: { ayahs: 52, type: "مكية" },
    70: { ayahs: 44, type: "مكية" },
    71: { ayahs: 28, type: "مكية" },
    72: { ayahs: 28, type: "مكية" },
    73: { ayahs: 20, type: "مكية" },
    74: { ayahs: 56, type: "مكية" },
    75: { ayahs: 40, type: "مكية" },
    76: { ayahs: 31, type: "مدنية" },
    77: { ayahs: 50, type: "مكية" },
    78: { ayahs: 40, type: "مكية" },
    79: { ayahs: 46, type: "مكية" },
    80: { ayahs: 42, type: "مكية" },
    81: { ayahs: 29, type: "مكية" },
    82: { ayahs: 19, type: "مكية" },
    83: { ayahs: 36, type: "مكية" },
    84: { ayahs: 25, type: "مكية" },
    85: { ayahs: 22, type: "مكية" },
    86: { ayahs: 17, type: "مكية" },
    87: { ayahs: 19, type: "مكية" },
    88: { ayahs: 26, type: "مكية" },
    89: { ayahs: 30, type: "مكية" },
    90: { ayahs: 20, type: "مكية" },
    91: { ayahs: 15, type: "مكية" },
    92: { ayahs: 21, type: "مكية" },
    93: { ayahs: 11, type: "مكية" },
    94: { ayahs: 8, type: "مكية" },
    95: { ayahs: 8, type: "مكية" },
    96: { ayahs: 19, type: "مكية" },
    97: { ayahs: 5, type: "مكية" },
    98: { ayahs: 8, type: "مدنية" },
    99: { ayahs: 8, type: "مدنية" },
    100: { ayahs: 11, type: "مكية" },
    101: { ayahs: 11, type: "مكية" },
    102: { ayahs: 8, type: "مكية" },
    103: { ayahs: 3, type: "مكية" },
    104: { ayahs: 9, type: "مكية" },
    105: { ayahs: 5, type: "مكية" },
    106: { ayahs: 4, type: "مكية" },
    107: { ayahs: 7, type: "مكية" },
    108: { ayahs: 3, type: "مكية" },
    109: { ayahs: 6, type: "مكية" },
    110: { ayahs: 3, type: "مدنية" },
    111: { ayahs: 5, type: "مكية" },
    112: { ayahs: 4, type: "مكية" },
    113: { ayahs: 5, type: "مكية" },
    114: { ayahs: 6, type: "مكية" }
};

export const SURAH_NAMES_AR = [
    "الفاتحة", "البقرة", "آل عمران", "النساء", "المائدة", "الأنعام", "الأعراف", "الأنفال", "التوبة", "يونس",
    "هود", "يوسف", "الرعد", "إبراهيم", "الحجر", "النحل", "الإسراء", "الكهف", "مريم", "طه",
    "الأنبياء", "الحج", "المؤمنون", "النور", "الفرقان", "الشعراء", "النمل", "القصص", "العنكبوت", "الروم",
    "لقمان", "السجدة", "الأحزاب", "سبأ", "فاطر", "يس", "الصافات", "ص", "الزمر", "غافر",
    "فصلت", "الشورى", "الزخرف", "الدخان", "الجاثية", "الأحقاف", "محمد", "الفتح", "الحجرات", "ق",
    "الذاريات", "الطور", "النجم", "القمر", "الرحمن", "الواقعة", "الحديد", "المجادلة", "الحشر", "الممتحنة",
    "الصف", "الجمعة", "المنافقون", "التغابن", "الطلاق", "التحريم", "الملك", "القلم", "الحاقة", "المعارج",
    "نوح", "الجن", "المزمل", "المدثر", "القيامة", "الإنسان", "المرسلات", "النبأ", "النازعات", "عبس",
    "التكوير", "الانفطار", "المطففين", "الانشقاق", "البروج", "الطارق", "الأعلى", "الغاشية", "الفجر", "البلد",
    "الشمس", "الليل", "الضحى", "الشرح", "التين", "العلق", "القدر", "البينة", "الزلزلة", "العاديات",
    "القارعة", "التكاثر", "العصر", "الهمزة", "الفيل", "قريش", "الماعون", "الكوثر", "الكافرون", "النصر",
    "المسد", "الإخلاص", "الفلق", "الناس"
];

export const SURAH_NAMES_EN = [
    "Al-Fatiha", "Al-Baqarah", "Aal-E-Imran", "An-Nisa", "Al-Ma'idah", "Al-An'am", "Al-A'raf", "Al-Anfal", "At-Tawbah", "Yunus",
    "Hud", "Yusuf", "Ar-Ra'd", "Ibrahim", "Al-Hijr", "An-Nahl", "Al-Isra", "Al-Kahf", "Maryam", "Ta-Ha",
    "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur", "Al-Furqan", "Ash-Shu'ara", "An-Naml", "Al-Qasas", "Al-Ankabut", "Ar-Rum",
    "Luqman", "As-Sajdah", "Al-Ahzab", "Saba", "Fatir", "Ya-Sin", "As-Saffat", "Sad", "Az-Zumar", "Ghafir",
    "Fussilat", "Ash-Shura", "Az-Zukhruf", "Ad-Dukhan", "Al-Jathiyah", "Al-Ahqaf", "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf",
    "Adh-Dhariyat", "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah", "Al-Hadid", "Al-Mujadila", "Al-Hashr", "Al-Mumtahanah",
    "As-Saff", "Al-Jumu'ah", "Al-Munafiqun", "At-Taghabun", "At-Talaq", "At-Tahrim", "Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij",
    "Nuh", "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir", "Al-Qiyamah", "Al-Insan", "Al-Mursalat", "An-Naba", "An-Nazi'at", "Abasa",
    "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj", "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad",
    "Ash-Shams", "Al-Layl", "Ad-Duha", "Ash-Sharh", "At-Tin", "Al-Alaq", "Al-Qadr", "Al-Bayyinah", "Az-Zalzalah", "Al-Adiyat",
    "Al-Qari'ah", "At-Takathur", "Al-Asr", "Al-Humazah", "Al-Fil", "Quraysh", "Al-Ma'un", "Al-Kawthar", "Al-Kafirun", "An-Nasr",
    "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas"
];

export const toArabic = (n: number | string) => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);

export const getAyahCountText = (count: number) => {
    const arabicCount = toArabic(count);
    const lastTwo = count % 100;
    if (count === 0) return `٠ آية`;
    // Arabic grammar: 3-10 uses plural "Ayat", others use singular "Ayah"
    if (lastTwo >= 3 && lastTwo <= 10) return `${arabicCount} آيات`;
    return `${arabicCount} آية`;
};

export const WORD_HIGHLIGHT_COLOR_OPTIONS = [
    { id: 'auto', nameAr: 'تلقائي متباين', nameEn: 'Auto High-Contrast', color: '#059669' },
    { id: '#059669', nameAr: 'زمردي نضر', nameEn: 'Emerald Green', color: '#059669' },
    { id: '#0284c7', nameAr: 'أزرق سماوي', nameEn: 'Sky Blue', color: '#0284c7' },
    { id: '#d97706', nameAr: 'عنبري متقد', nameEn: 'Vivid Amber', color: '#d97706' },
    { id: '#dc2626', nameAr: 'ياقوتي أحمر', nameEn: 'Ruby Red', color: '#dc2626' },
    { id: '#7c3aed', nameAr: 'بنفسجي ملكي', nameEn: 'Royal Purple', color: '#7c3aed' },
    { id: '#db2777', nameAr: 'وردي قرمزي', nameEn: 'Rose Pink', color: '#db2777' },
    { id: '#65a30d', nameAr: 'ليموني مشرق', nameEn: 'Vivid Lime', color: '#65a30d' }
];

const parseHexRgb = (color?: string): [number, number, number] | null => {
    if (!color || typeof color !== 'string') return null;
    const hex = color.trim().replace(/^#/, '');
    if (hex.length === 3) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        return [r, g, b].some(Number.isNaN) ? null : [r, g, b];
    }
    if (hex.length === 6) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        return [r, g, b].some(Number.isNaN) ? null : [r, g, b];
    }
    return null;
};

const getRgbDistance = (colorA?: string, colorB?: string): number => {
    const rgbA = parseHexRgb(colorA);
    const rgbB = parseHexRgb(colorB);
    if (!rgbA || !rgbB) return Infinity;
    return Math.hypot(rgbA[0] - rgbB[0], rgbA[1] - rgbB[1], rgbA[2] - rgbB[2]);
};

export const areHighlightColorsConflicting = (colorA?: string, colorB?: string): boolean => {
    if (!colorA || !colorB) return false;
    const normA = colorA.trim().toLowerCase();
    const normB = colorB.trim().toLowerCase();
    if (normA === normB) return true;
    return getRgbDistance(normA, normB) < 80;
};

export const resolveNonConflictingWordHighlightColor = (
    ayahHighlightColor?: string,
    currentWordColor?: string
): string => {
    if (!currentWordColor || currentWordColor === 'auto') {
        return currentWordColor || 'auto';
    }
    if (!ayahHighlightColor || !areHighlightColorsConflicting(ayahHighlightColor, currentWordColor)) {
        return currentWordColor;
    }
    const candidates = WORD_HIGHLIGHT_COLOR_OPTIONS.filter(
        (opt) => opt.id !== 'auto' && opt.id.toLowerCase() !== currentWordColor.trim().toLowerCase()
    );
    let bestOption = candidates.find((opt) => !areHighlightColorsConflicting(ayahHighlightColor, opt.color)) || candidates[0];
    let bestDist = -1;
    for (const opt of candidates) {
        if (areHighlightColorsConflicting(ayahHighlightColor, opt.color)) continue;
        const dist = getRgbDistance(ayahHighlightColor, opt.color);
        if (dist > bestDist) {
            bestDist = dist;
            bestOption = opt;
        }
    }
    return bestOption?.id || '#0284c7';
};

export const getEffectiveWordHighlightColor = (
    ayahColor?: string,
    userWordColor?: string,
    themeId?: string
): { bg: string; text: string; shadow: string } => {
    // If user picked a specific custom color:
    if (userWordColor && userWordColor !== 'auto' && userWordColor.startsWith('#')) {
        const resolvedColor = areHighlightColorsConflicting(ayahColor, userWordColor)
            ? resolveNonConflictingWordHighlightColor(ayahColor, userWordColor)
            : userWordColor;
        return {
            bg: resolvedColor,
            text: resolvedColor,
            shadow: 'transparent'
        };
    }

    // Auto mode: Vivid Red (#dc2626) text color, or Royal Blue if ayah text is red-toned
    const ayah = (ayahColor || '').toLowerCase();
    if (
        ayah.includes('dc2626') ||
        ayah.includes('ef4444') ||
        ayah.includes('b91c1c') ||
        ayah.includes('red') ||
        areHighlightColorsConflicting(ayahColor, '#dc2626')
    ) {
        return {
            bg: '#2563eb', // Royal Blue if ayah text is already red
            text: '#2563eb',
            shadow: 'transparent'
        };
    }

    return {
        bg: '#dc2626', // Vivid Red text
        text: '#dc2626',
        shadow: 'transparent'
    };
};

export const DEFAULT_SETTINGS = {
    fontSize: 1.45,
    fontFamily: "var(--font-amiri)",
    isBold: false,
    textColor: "",
    bgColor: "",
    highlightTextColor: "#10b981",
    reader: 'Abu_Bakr_Ash-Shaatree_128kbps',
    theme: 'black',
    scrollMinutes: 20,
    tafseer: 'ar.jalalayn',
    lockHighlightColor: false,
    ayahRepeatCount: 1,
    showPageBorder: false,
    showMushafFrame: true,
    surahHeaderDesign: 1,
    madinahFrameDesign: 1,
    madinahReadingDirection: 'horizontal',
    wordHighlightEnabled: false,
    wordHighlightColor: 'auto'
};

export const getCurrentLayoutContext = (_navParams?: any): 'modern' => {
    return 'modern';
};

export const isNightModeForLayout = (_layout: 'modern' = 'modern'): boolean => {
    try {
        const saved = localStorage.getItem('night_mode_active_modern');
        if (saved !== null) return saved === 'true';
        return localStorage.getItem('night_mode_active') === 'true';
    } catch {
        return false;
    }
};

export const getLinkedQuranThemeForHomeVariant = (variant?: string | null): string => {
    let v = variant;
    if (!v && typeof localStorage !== 'undefined') {
        try {
            v = localStorage.getItem('modern_home_theme_variant');
        } catch {}
    }
    if (v === 'burgundy') return 'maroon';
    if (v === 'emerald') return 'green';
    if (v === 'sky') return 'night_sky';
    return 'gold';
};

export const applyQuranThemeForHomeVariant = (variant: 'gold' | 'sky' | 'emerald' | 'burgundy' | string) => {
    const quranThemeId = getLinkedQuranThemeForHomeVariant(variant);
    const theme = (THEMES as any)[quranThemeId] || THEMES['gold'];
    const modes = ['mushaf', 'madinah', 'tafseer', 'meanings', 'bilingual', 'translation'] as const;
    const orients = ['_v', '_h'] as const;
    const colors = getToolbarColorsForTheme(theme);
    const colorsJson = JSON.stringify(colors);

    try {
        localStorage.setItem('quran_synced_home_theme_variant', variant);
        
        // Root fallbacks
        localStorage.setItem('current_theme_id', quranThemeId);
        localStorage.setItem('current_theme_id_v', quranThemeId);
        localStorage.setItem('current_theme_id_h', quranThemeId);

        for (const m of modes) {
            let modeHasAnyUserChosenTheme = false;
            try {
                modeHasAnyUserChosenTheme = orients.some(
                    orient => Boolean(localStorage.getItem(`quran_user_chosen_theme_modern_${m}${orient}`))
                );
            } catch {}

            if (!modeHasAnyUserChosenTheme) {
                localStorage.setItem(`current_theme_id_${m}`, quranThemeId);
                localStorage.setItem(`current_theme_id_modern_${m}`, quranThemeId);
            }

            for (const orient of orients) {
                const scopedKey = `current_theme_id_modern_${m}${orient}`;
                const mSuffixKey = `current_theme_id_${m}${orient}`;
                const altKey = `quran_layout_modern_${m}_theme${orient}`;
                const userChosenKey = `quran_user_chosen_theme_modern_${m}${orient}`;

                const hasUserChosenTheme = Boolean(localStorage.getItem(userChosenKey));

                if (!hasUserChosenTheme) {
                    localStorage.setItem(scopedKey, quranThemeId);
                    localStorage.setItem(mSuffixKey, quranThemeId);
                    localStorage.setItem(altKey, quranThemeId);
                }

                // Scoped suffix used by QuranReader
                const scopedSuffix = m === 'mushaf' ? orient : `_${m}${orient}`;

                // Toolbar colors (strictly scoped to mode+orient)
                if (!hasUserChosenTheme) {
                    localStorage.setItem(`quran_layout_modern_${m}_toolbar_colors${orient}`, colorsJson);
                    localStorage.setItem(`toolbar_colors_v2${scopedSuffix}`, colorsJson);
                }

                // Scoped settings
                const orientKey = orient === '_h' ? 'h' : 'v';
                const scopedSettingsKey = `quran_settings_modern_${m}_${orientKey}`;
                const generalSettingsKey = `quran_settings${scopedSuffix}`;
                
                const existingScoped = localStorage.getItem(scopedSettingsKey)
                    || localStorage.getItem(generalSettingsKey)
                    || (m === 'madinah' && orientKey === 'v' ? localStorage.getItem('quran_settings_madinah') : null);
                const baseScoped = existingScoped ? JSON.parse(existingScoped) : {};
                const hasExplicitCustomColors =
                    localStorage.getItem(`quran_settings_${m}_colors_custom_${orientKey}`) === 'true' ||
                    (m === 'madinah' && orientKey === 'v' && localStorage.getItem('quran_settings_madinah_colors_custom') === 'true');
                const preserveCustomColors =
                    hasUserChosenTheme ||
                    hasExplicitCustomColors;
                const defaultModeBg = !isDarkQuranTheme(theme) ? '#ffffff' : (theme.bg || '#000000');

                const updatedScoped = preserveCustomColors
                    ? {
                        ...DEFAULT_SETTINGS,
                        ...(m === 'madinah' ? { fontSize: 1.6 } : {}),
                        ...baseScoped,
                        bgColor: (!isDarkQuranTheme(theme) && (!hasExplicitCustomColors || isLegacyThemeBgColor(baseScoped.bgColor)))
                            ? '#ffffff'
                            : (baseScoped.bgColor || defaultModeBg),
                        textColor: baseScoped.textColor || theme.text,
                        fontFamily: baseScoped.fontFamily || theme.font,
                        highlightTextColor: baseScoped.highlightTextColor || (theme.highlightText || theme.accent),
                        theme: baseScoped.theme || theme.id
                    }
                    : {
                        ...DEFAULT_SETTINGS,
                        ...(m === 'madinah' ? { fontSize: 1.6 } : {}),
                        ...baseScoped,
                        bgColor: defaultModeBg,
                        textColor: theme.text,
                        fontFamily: baseScoped.fontFamily || theme.font,
                        ...(baseScoped.lockHighlightColor ? {} : { highlightTextColor: theme.highlightText || theme.accent }),
                        theme: theme.id
                    };
                localStorage.setItem(scopedSettingsKey, JSON.stringify(updatedScoped));
                localStorage.setItem(generalSettingsKey, JSON.stringify(updatedScoped));
                if (m === 'madinah' && orientKey === 'v') {
                    localStorage.setItem('quran_settings_madinah', JSON.stringify(updatedScoped));
                }
            }
        }
        
        localStorage.setItem('quran_theme_changed', 'true');
    } catch (e) {
        console.error('Failed to apply linked Quran theme', e);
    }
};

export const getQuranThemeForLayout = (
    layout: 'modern' = 'modern', 
    modeSuffix: string = '', 
    readingMode: string = 'mushaf'
): string => {
    const isNight = isNightModeForLayout(layout);
    const mKey = readingMode || 'mushaf';
    const orient = modeSuffix.endsWith('_h') ? '_h' : '_v';

    if (isNight) {
        const scopedNightKey = `current_theme_id_${layout}_${mKey}_night`;
        try {
            const savedNight = localStorage.getItem(scopedNightKey + modeSuffix) || 
                               localStorage.getItem(scopedNightKey + orient) || 
                               localStorage.getItem(`current_theme_id_${mKey}_night${modeSuffix}`) ||
                               localStorage.getItem(`current_theme_id_${mKey}_night${orient}`) ||
                               (orient === '_v' ? (localStorage.getItem(scopedNightKey) || localStorage.getItem(`current_theme_id_${mKey}_night`)) : null);
            if (savedNight && (THEMES as any)[savedNight]) {
                return savedNight;
            }
        } catch {}
        return 'deep_black';
    }

    try {
        const synced = localStorage.getItem('quran_synced_home_theme_variant');
        const currentHomeVariant = localStorage.getItem('modern_home_theme_variant') || 'gold';
        if (synced !== currentHomeVariant) {
            applyQuranThemeForHomeVariant(currentHomeVariant);
            return getLinkedQuranThemeForHomeVariant(currentHomeVariant);
        }
    } catch {}

    const defaultTheme = getLinkedQuranThemeForHomeVariant();

    const scopedModeKey = `current_theme_id_${layout}_${mKey}`;
    const altKey = `quran_layout_${layout}_${mKey}_theme${modeSuffix}`;

    try {
        const saved = localStorage.getItem(scopedModeKey + modeSuffix) || 
                      localStorage.getItem(scopedModeKey + orient) || 
                      localStorage.getItem(altKey) ||
                      localStorage.getItem(`quran_layout_${layout}_${mKey}_theme${orient}`) ||
                      localStorage.getItem(`current_theme_id_${mKey}${modeSuffix}`) ||
                      localStorage.getItem(`current_theme_id_${mKey}${orient}`) ||
                      (orient === '_v' ? (localStorage.getItem(scopedModeKey) || localStorage.getItem(`current_theme_id_${mKey}`)) : null);
        if (saved && (THEMES as any)[saved]) {
            return saved;
        }
    } catch {}

    return defaultTheme;
};

export const saveQuranThemeForLayout = (
    themeId: string, 
    layout: 'modern' = 'modern', 
    modeSuffix: string = '', 
    readingMode: string = 'mushaf'
) => {
    const isNight = isNightModeForLayout(layout);
    const mKey = readingMode || 'mushaf';
    const orient = modeSuffix.endsWith('_h') ? '_h' : '_v';
    const effectiveSuffix = modeSuffix || orient;
    
    const scopedModeKey = `current_theme_id_${layout}_${mKey}`;

    try {
        if (isNight) {
            const scopedNightKey = `current_theme_id_${layout}_${mKey}_night`;
            localStorage.setItem(scopedNightKey + effectiveSuffix, themeId);
            localStorage.setItem(scopedNightKey + orient, themeId);
            localStorage.setItem(`current_theme_id_${mKey}_night${effectiveSuffix}`, themeId);
            localStorage.setItem(`current_theme_id_${mKey}_night${orient}`, themeId);
        } else {
            localStorage.setItem(scopedModeKey + effectiveSuffix, themeId);
            localStorage.setItem(scopedModeKey + orient, themeId);
            localStorage.setItem(`quran_layout_${layout}_${mKey}_theme${effectiveSuffix}`, themeId);
            localStorage.setItem(`quran_layout_${layout}_${mKey}_theme${orient}`, themeId);
            localStorage.setItem(`current_theme_id_${mKey}${effectiveSuffix}`, themeId);
            localStorage.setItem(`current_theme_id_${mKey}${orient}`, themeId);
        }
        localStorage.setItem(`quran_user_chosen_theme_${layout}_${mKey}` + effectiveSuffix, themeId);
        localStorage.setItem(`quran_user_chosen_theme_${layout}_${mKey}` + orient, themeId);
        if (mKey === 'mushaf') {
            localStorage.setItem('current_theme_id' + effectiveSuffix, themeId);
        }
        localStorage.setItem('quran_theme_changed', 'true');
    } catch {}
};

export const getToolbarColorsForTheme = (theme: any) => ({
    'top-toolbar': { bg: theme.barBg, border: theme.barBorder },
    'bottom-toolbar': { bg: theme.barBg, border: theme.barBorder },
    'surah': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder, font: theme.font },
    'juz': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder, font: theme.font },
    'page': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder, font: theme.font },
    'audio': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-settings': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-home': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-bookmark': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-bookmarks-list': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-themes': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-autoscroll': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-menu': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-search': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder },
    'btn-share': { bg: theme.btnBg, text: theme.btnText, border: (theme as any).btnBorder || theme.barBorder }
});

export const syncQuranThemeToStorage = (theme: any, modeSuffix: string = '', readingMode: string = 'mushaf') => {
    try {
        const mKey = readingMode || 'mushaf';
        localStorage.setItem(`current_theme_id_${mKey}` + modeSuffix, theme.id);
        if (mKey === 'mushaf') {
            localStorage.setItem('current_theme_id' + modeSuffix, theme.id);
        }
        const colors = getToolbarColorsForTheme(theme);
        localStorage.setItem('toolbar_colors_v2' + modeSuffix, JSON.stringify(colors));
        if (isNightModeForLayout('modern') || isDarkQuranTheme(theme)) {
            return;
        }
        const orient = modeSuffix.endsWith('_h') ? 'h' : 'v';
        const isMadinahMode = mKey === 'madinah';
        const hasCustomModeColors =
            localStorage.getItem(`quran_settings_${mKey}_colors_custom_${orient}`) === 'true' ||
            (isMadinahMode && orient === 'v' && localStorage.getItem('quran_settings_madinah_colors_custom') === 'true');
        const defaultModeBg = !isDarkQuranTheme(theme) ? '#ffffff' : (theme.bg || '#000000');

        const saved = JSON.parse(localStorage.getItem('quran_settings' + modeSuffix) || '{}');
        const updated = {
            ...DEFAULT_SETTINGS,
            ...(isMadinahMode ? { fontSize: 1.6 } : {}),
            ...saved,
            bgColor: (!hasCustomModeColors || !saved.bgColor || isLegacyThemeBgColor(saved.bgColor)) ? defaultModeBg : saved.bgColor,
            textColor: saved.textColor || theme.text,
            fontFamily: saved.fontFamily || theme.font,
            highlightTextColor: saved.highlightTextColor || (saved.lockHighlightColor ? saved.highlightTextColor : (theme.highlightText || theme.accent)),
            theme: saved.theme || theme.id
        };
        localStorage.setItem('quran_settings' + modeSuffix, JSON.stringify(updated));

        (['ar_only', 'en_only', 'bilingual'] as const).forEach(layout => {
            const scopedKey = `quran_settings_${layout}_${mKey}_${orient}`;
            const existingScoped = localStorage.getItem(scopedKey);
            if (existingScoped) {
                try {
                    const parsedScoped = JSON.parse(existingScoped);
                    if (!parsedScoped.theme || parsedScoped.theme === theme.id || localStorage.getItem(`quran_layout_${layout}_${mKey}_theme${modeSuffix}`) === theme.id) {
                        localStorage.setItem(scopedKey, JSON.stringify({
                            ...parsedScoped,
                            bgColor: (!hasCustomModeColors || !parsedScoped.bgColor || isLegacyThemeBgColor(parsedScoped.bgColor)) ? defaultModeBg : parsedScoped.bgColor,
                            textColor: parsedScoped.textColor || theme.text,
                            highlightTextColor: parsedScoped.highlightTextColor || (parsedScoped.lockHighlightColor ? parsedScoped.highlightTextColor : (theme.highlightText || theme.accent)),
                            theme: parsedScoped.theme || theme.id
                        }));
                    }
                } catch {}
            }
            const layoutSettingsKey = `quran_layout_${layout}_${mKey}_settings${modeSuffix}`;
            if (localStorage.getItem(`quran_layout_${layout}_${mKey}_theme${modeSuffix}`) === theme.id) {
                localStorage.setItem(`quran_layout_${layout}_${mKey}_toolbar_colors${modeSuffix}`, JSON.stringify(colors));
                const existingLayoutSettings = localStorage.getItem(layoutSettingsKey);
                if (existingLayoutSettings) {
                    try {
                        const parsedLayout = JSON.parse(existingLayoutSettings);
                        localStorage.setItem(layoutSettingsKey, JSON.stringify({
                            ...parsedLayout,
                            bgColor: (!hasCustomModeColors || !parsedLayout.bgColor || isLegacyThemeBgColor(parsedLayout.bgColor)) ? defaultModeBg : parsedLayout.bgColor,
                            textColor: parsedLayout.textColor || theme.text,
                            highlightTextColor: parsedLayout.highlightTextColor || (parsedLayout.lockHighlightColor ? parsedLayout.highlightTextColor : (theme.highlightText || theme.accent)),
                            theme: parsedLayout.theme || theme.id
                        }));
                    } catch {}
                }
            }
        });
    } catch {}
};

const getRelativeLuminance = (rgb: [number, number, number]): number => {
    const toLinear = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLinear(rgb[0]) + 0.7152 * toLinear(rgb[1]) + 0.0722 * toLinear(rgb[2]);
};

const getContrastRatio = (a: [number, number, number], b: [number, number, number]): number => {
    const lA = getRelativeLuminance(a);
    const lB = getRelativeLuminance(b);
    return (Math.max(lA, lB) + 0.05) / (Math.min(lA, lB) + 0.05);
};

const getAdaptiveRgbDistance = (a: [number, number, number], b: [number, number, number]): number =>
    Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const pickContrastCandidate = (
    preferred: string,
    candidates: string[],
    bgRgb: [number, number, number],
    bgLum: number,
    preferLightInk: boolean,
    minContrast: number,
    minDistance: number,
    avoidHex?: string
): string => {
    const avoidRgb = avoidHex ? parseHexRgb(avoidHex) : null;
    const prefRgb = parseHexRgb(preferred);
    if (prefRgb) {
        const prefLum = getRelativeLuminance(prefRgb);
        const matchesPolarity = preferLightInk ? prefLum > bgLum : prefLum < bgLum;
        const prefContrast = getContrastRatio(prefRgb, bgRgb);
        const prefDist = getAdaptiveRgbDistance(prefRgb, bgRgb);
        const farFromAvoid = !avoidRgb || getAdaptiveRgbDistance(prefRgb, avoidRgb) >= 45;
        if (matchesPolarity && prefContrast >= minContrast && prefDist >= minDistance && farFromAvoid) {
            return preferred;
        }
    }

    let bestHex = candidates[0] || preferred;
    let bestScore = -1;

    for (const cand of candidates) {
        const candRgb = parseHexRgb(cand);
        if (!candRgb) continue;
        const contrast = getContrastRatio(candRgb, bgRgb);
        const dist = getAdaptiveRgbDistance(candRgb, bgRgb);
        const avoidDist = avoidRgb ? getAdaptiveRgbDistance(candRgb, avoidRgb) : 999;

        if (contrast >= minContrast && dist >= minDistance && avoidDist >= 45) {
            return cand;
        }

        const avoidPenalty = avoidDist < 45 ? -200 : 0;
        const score = contrast * 100 + dist * 0.25 + avoidPenalty;
        if (score > bestScore) {
            bestScore = score;
            bestHex = cand;
        }
    }

    return bestHex;
};

export interface AdaptiveVerseColors {
    verseBracket: string;
    verseNumber: string;
    footerBracket: string;
    footerNumber: string;
    markerColor: string;
    bismillahColor: string;
}

export const resolveAdaptiveVerseColors = (bgColor: string | undefined, currentTheme: any): AdaptiveVerseColors => {
    const themeId = currentTheme?.id || 'black';
    const isDarkTheme = isDarkQuranTheme(currentTheme);
    const defaultThemeBg = isDarkTheme ? (currentTheme?.bg || '#000000') : '#ffffff';
    const effectiveBg = (bgColor && bgColor !== 'transparent') ? bgColor : defaultThemeBg;

    const defaultVerseBracket = currentTheme?.verseBracket || (
        themeId === 'deep_black'
            ? '#fbbf24'
            : (themeId === 'gold' ? '#d4af37' : '#059669')
    );
    const defaultVerseNumber = currentTheme?.verseNumber || (
        themeId === 'deep_black'
            ? '#38bdf8'
            : '#b91c1c'
    );

    let defaultFooterBracket = currentTheme?.verseBracket || currentTheme?.sajdah || '#9333ea';
    let defaultFooterNumber = currentTheme?.verseNumber || currentTheme?.accent || currentTheme?.sajdah || '#9333ea';
    switch (themeId) {
        case 'black':
            defaultFooterNumber = '#000000';
            defaultFooterBracket = '#d97706';
            break;
        case 'night_sky':
            defaultFooterNumber = '#9333ea';
            defaultFooterBracket = '#9333ea';
            break;
        case 'green':
            defaultFooterNumber = '#dc2626';
            defaultFooterBracket = '#dc2626';
            break;
        case 'red':
            defaultFooterNumber = '#2563eb';
            defaultFooterBracket = '#2563eb';
            break;
        case 'gold':
            defaultFooterNumber = currentTheme?.verseNumber || '#b91c1c';
            defaultFooterBracket = currentTheme?.verseBracket || '#d4af37';
            break;
        case 'deep_black':
            defaultFooterNumber = currentTheme?.verseNumber || '#38bdf8';
            defaultFooterBracket = currentTheme?.verseBracket || '#fbbf24';
            break;
    }

    const defaultMarkerColor = themeId === 'deep_black' ? '#fbbf24' : (currentTheme?.sajdah || '#d97706');
    const defaultBismillahColor = isDarkTheme ? '#ffffff' : (currentTheme?.accent || '#6d28d9');

    const bgRgb = parseHexRgb(effectiveBg);
    if (!bgRgb || effectiveBg.trim().toLowerCase() === defaultThemeBg.trim().toLowerCase()) {
        return {
            verseBracket: defaultVerseBracket,
            verseNumber: defaultVerseNumber,
            footerBracket: defaultFooterBracket,
            footerNumber: defaultFooterNumber,
            markerColor: defaultMarkerColor,
            bismillahColor: defaultBismillahColor,
        };
    }

    const bgLum = getRelativeLuminance(bgRgb);

    // Keep exact light-theme aesthetic on white / near-white backgrounds
    if (!isDarkTheme && bgLum >= 0.85) {
        return {
            verseBracket: defaultVerseBracket,
            verseNumber: defaultVerseNumber,
            footerBracket: defaultFooterBracket,
            footerNumber: defaultFooterNumber,
            markerColor: defaultMarkerColor,
            bismillahColor: defaultBismillahColor,
        };
    }

    const preferLightInk = bgLum < 0.30;

    if (preferLightInk) {
        const isVeryDark = bgLum < 0.04;
        const bracketCandidates = isVeryDark
            ? ['#fbbf24', '#fde047', '#34d399', '#ffffff']
            : ['#fde047', '#fef08a', '#ffffff', '#67e8f9', '#6ee7b7'];
        const numberCandidates = isVeryDark
            ? ['#38bdf8', '#ffffff', '#fde047', '#f8fafc']
            : ['#ffffff', '#f8fafc', '#fde047', '#67e8f9'];

        const verseBracket = pickContrastCandidate(defaultVerseBracket, bracketCandidates, bgRgb, bgLum, true, 3.8, 120);
        const verseNumber = pickContrastCandidate(defaultVerseNumber, numberCandidates, bgRgb, bgLum, true, 4.5, 130, verseBracket);
        const footerBracket = pickContrastCandidate(defaultFooterBracket, bracketCandidates, bgRgb, bgLum, true, 3.8, 120);
        const footerNumber = pickContrastCandidate(defaultFooterNumber, numberCandidates, bgRgb, bgLum, true, 4.5, 130, footerBracket);
        const markerColor = pickContrastCandidate(defaultMarkerColor, bracketCandidates, bgRgb, bgLum, true, 3.8, 120);
        const bismillahColor = pickContrastCandidate('#ffffff', ['#ffffff', '#fde047', '#67e8f9'], bgRgb, bgLum, true, 4.5, 130);

        return { verseBracket, verseNumber, footerBracket, footerNumber, markerColor, bismillahColor };
    }

    const isLightSurface = bgLum >= 0.65;
    const darkBracketCandidates = isLightSurface
        ? ['#059669', '#b45309', '#1d4ed8', '#78350f', '#0f172a']
        : ['#0f172a', '#7f1d1d', '#064e3b', '#1e1b4b', '#78350f', '#000000'];
    const darkNumberCandidates = isLightSurface
        ? ['#b91c1c', '#0f172a', '#1e3a8a', '#065f46', '#000000']
        : ['#000000', '#0f172a', '#7f1d1d', '#1e1b4b', '#064e3b'];

    const verseBracket = pickContrastCandidate(defaultVerseBracket, darkBracketCandidates, bgRgb, bgLum, false, 4.2, 135);
    const verseNumber = pickContrastCandidate(defaultVerseNumber, darkNumberCandidates, bgRgb, bgLum, false, 4.8, 145, verseBracket);
    const footerBracket = pickContrastCandidate(defaultFooterBracket, darkBracketCandidates, bgRgb, bgLum, false, 4.2, 135);
    const footerNumber = pickContrastCandidate(defaultFooterNumber, darkNumberCandidates, bgRgb, bgLum, false, 4.8, 145, footerBracket);
    const markerColor = pickContrastCandidate(defaultMarkerColor, darkBracketCandidates, bgRgb, bgLum, false, 4.2, 135);
    const bismillahColor = pickContrastCandidate(defaultBismillahColor, ['#4c1d95', '#0f172a', '#78350f', '#000000'], bgRgb, bgLum, false, 4.5, 135);

    return { verseBracket, verseNumber, footerBracket, footerNumber, markerColor, bismillahColor };
};
