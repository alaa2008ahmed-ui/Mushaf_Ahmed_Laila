export type HaramGateDirection = 'south' | 'east' | 'north' | 'west' | 'expansion';

export interface HaramGateInfo {
  id: string;
  number: string;
  nameAr: string;
  nameEn: string;
  direction: HaramGateDirection;
  isMajor?: boolean;
  /** World coordinates right at the doorway threshold */
  position: [number, number, number];
  /** World coordinates just outside the gate facing inward */
  exteriorCamera: [number, number, number];
  /** World coordinates inside the mosque along the entry axis */
  interiorWalkPoint: [number, number, number];
  /** Whether the gate leads primarily toward Mas'a or directly to Mataf */
  leadsTo: 'mataf' | 'masa' | 'expansion';
  descriptionAr: string;
  descriptionEn: string;
}

export interface HaramLandmarkInfo {
  id: string;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  position: [number, number, number];
  cameraOffset: [number, number, number];
  targetOffset: [number, number, number];
  descriptionAr: string;
  descriptionEn: string;
  infoSectionsAr?: Array<{ label: string; text: string }>;
  infoSectionsEn?: Array<{ label: string; text: string }>;
  ritualNoteAr?: string;
  ritualNoteEn?: string;
}

/**
 * Spatial coordinate convention (Kaaba centered at [0, 0, 0]):
 * -Z = North (الشام / باب الفتح / التوسعة الثالثة)
 * +Z = South (اليمن / أجياد / باب الملك عبدالعزيز / الصفا)
 * +X = East (المسعى / باب السلام / باب الكعبة / الحجر الأسود)
 * -X = West (جبل عمر / باب الملك فهد / باب العمرة)
 */
export const HARAM_DIMENSIONS = {
  kaabaWidth: 6.2,    // X dimension (~11.03m scaled)
  kaabaDepth: 7.2,    // Z dimension (~12.86m scaled)
  kaabaHeight: 7.5,   // Y dimension (~13.1m scaled)
  maqamX: 9.35,       // Opposite Bab al-Kaaba on East side (~10.5-11m real scale from Kaaba wall)
  maqamZ: -0.95,      // Aligned with Bab al-Kaaba / Sitara center
  matafInnerRadius: 24,
  matafOuterRadius: 42,
  riwaqInnerRadius: 43,
  riwaqOuterRadius: 62,
  riwaqHeight: 11.5,
  outerPlazaHalfW: 118,
  outerPlazaHalfD: 145,
  masaX: 73.4,        // East side corridor center X (West wall anchored at x=59.4, East wall at x=87.4)
  masaWidth: 26.8,    // Widened corridor width (~2x pedestrian walkway span on both sides)
  safaZ: 70,          // South end of Mas'a (extended corridor)
  marwahZ: -70,       // North end of Mas'a (extended corridor)
  expansionNorthZ: -88,
  expansionDepth: 48,
  expansionWidth: 118,
};

export type SurroundingLandmarkSide = 'south' | 'west' | 'east' | 'north';

export interface MakkahSurroundingLandmarkSpec {
  id: string;
  side: SurroundingLandmarkSide;
  nameAr: string;
  nameEn: string;
  centerX: number;
  centerZ: number;
  peakY: number;
  labelY: number;
  aabb: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/**
 * Exact geographical coordinates & dimensions for the 8 iconic Makkah landmarks
 * surrounding Masjid al-Haram (2 per side, separated from the marble plaza by
 * perimeter avenues outside X=[-117..129], Z=[-188..134]).
 */
export const MAKKAH_SURROUNDING_LANDMARKS: MakkahSurroundingLandmarkSpec[] = [
  // South Side (facing King Abdulaziz Gate & South Plaza, +Z)
  {
    id: 'clock-tower',
    side: 'south',
    nameAr: 'برج الساعة الملكي',
    nameEn: 'Makkah Royal Clock Tower',
    centerX: -10,
    centerZ: 186,
    peakY: 260,
    labelY: 274,
    aabb: { minX: -94, maxX: 74, minZ: 159, maxZ: 213 },
  },
  {
    id: 'zamzam-tower',
    side: 'south',
    nameAr: 'برج زمزم',
    nameEn: 'Zamzam Tower (Abraj Al-Bait)',
    centerX: -120,
    centerZ: 184,
    peakY: 148,
    labelY: 162,
    aabb: { minX: -142, maxX: -98, minZ: 161, maxZ: 207 },
  },
  // West Side (facing King Fahd Gate & Bab Al-Umrah, -X)
  {
    id: 'dar-al-tawhid',
    side: 'west',
    nameAr: 'فندق دار التوحيد',
    nameEn: 'Dar Al Tawhid Intercontinental',
    centerX: -160,
    centerZ: 44,
    peakY: 66,
    labelY: 79,
    aabb: { minX: -179, maxX: -141, minZ: 9, maxZ: 79 },
  },
  {
    id: 'jabal-omar',
    side: 'west',
    nameAr: 'أبراج جبل عمر',
    nameEn: 'Jabal Omar Towers',
    centerX: -172,
    centerZ: -54,
    peakY: 122,
    labelY: 136,
    aabb: { minX: -200, maxX: -144, minZ: -101, maxZ: -7 },
  },
  // East Side (facing Al-Mas'a, Bab Al-Safa & Bab Al-Marwah, +X)
  {
    id: 'al-safwah',
    side: 'east',
    nameAr: 'أبراج الصفوة',
    nameEn: 'Al-Safwah Towers',
    centerX: 174,
    centerZ: 54,
    peakY: 114,
    labelY: 128,
    aabb: { minX: 152, maxX: 196, minZ: 18, maxZ: 90 },
  },
  {
    id: 'makkah-hotel',
    side: 'east',
    nameAr: 'أبراج وفندق مكة',
    nameEn: 'Makkah Hotel & Towers',
    centerX: 176,
    centerZ: -42,
    peakY: 98,
    labelY: 112,
    aabb: { minX: 153, maxX: 199, minZ: -81, maxZ: -3 },
  },
  // North Side (far edge of the Northern Plaza behind King Abdullah Expansion, -Z)
  {
    id: 'shamiyah-towers',
    side: 'north',
    nameAr: 'أبراج الشامية',
    nameEn: 'Al-Shamiyah Towers',
    centerX: -62,
    centerZ: -248,
    peakY: 66,
    labelY: 79,
    aabb: { minX: -100, maxX: -24, minZ: -269, maxZ: -227 },
  },
  {
    id: 'north-plaza-hotels',
    side: 'north',
    nameAr: 'فنادق الساحة الشمالية',
    nameEn: 'North Plaza Hotels',
    centerX: 62,
    centerZ: -248,
    peakY: 60,
    labelY: 73,
    aabb: { minX: 24, maxX: 100, minZ: -269, maxZ: -227 },
  },
];

export const HARAM_LANDMARKS: HaramLandmarkInfo[] = [
  {
    id: 'exterior-overview',
    nameAr: 'المسجد الحرام من الخارج',
    nameEn: 'Masjid al-Haram Exterior',
    subtitleAr: 'نظرة شاملة على الحرم والأبراج والمآذن والأبواب',
    subtitleEn: 'Full aerial view of the Sanctuary, landmarks, minarets & gates',
    position: [0, 6, 0],
    cameraOffset: [-168, 122, 186],
    targetOffset: [0, 10, 6],
    descriptionAr:
      'منظر خارجي شامل للمسجد الحرام يظهر فيه صحن المطاف، الأروقة التاريخية، المسعى شرقاً، التوسعة السعودية الثالثة شمالاً، محاطاً بأشهر 8 معالم وأبراج في مكة المكرمة لمعرفة الاتجاهات والأبواب.',
    descriptionEn:
      'Complete exterior view of Masjid al-Haram showing the Mataf, arched Riwaq colonnades, Al-Mas\'a to the east, the 3rd Saudi Expansion to the north, framed by Makkah\'s 8 iconic surrounding landmarks.',
  },
  {
    id: 'kaaba',
    nameAr: 'الكعبة المشرفة',
    nameEn: 'The Holy Kaaba',
    subtitleAr: 'قبلة المسلمين في قلب صحن المطاف',
    subtitleEn: 'Qiblah of Muslims at the heart of the Mataf',
    position: [0, 4.5, 0],
    cameraOffset: [21, 14, 22],
    targetOffset: [0, 3.8, 0],
    descriptionAr:
      'بيت الله الحرام وقبلة المسلمين، يبلغ ارتفاعها نحو 13.1 متراً وتكسوها الكسوة السوداء المطرزة بالحزام الذهبي، وبابها في الجهة الشرقية.',
    descriptionEn:
      'The Sacred House of Allah and Qiblah of Muslims, standing ~13.1m high, draped in the black Kiswah with the golden Hizam belt, with its door on the eastern wall.',
    ritualNoteAr: 'الطواف سبعة أشواط عكس عقارب الساعة بحيث تكون الكعبة عن يسار الطائف.',
    ritualNoteEn: 'Tawaf is performed in 7 counter-clockwise circuits with the Kaaba on your left.',
  },
  {
    id: 'black-stone',
    nameAr: 'الحجر الأسود',
    nameEn: 'The Black Stone (Al-Hajar Al-Aswad)',
    subtitleAr: 'الركن الجنوبي الشرقي — نقطة بداية ونهاية الطواف',
    subtitleEn: 'Southeastern corner — Start & end point of Tawaf',
    position: [3.25, 1.8, 3.7],
    cameraOffset: [13, 6.5, 14],
    targetOffset: [3.1, 2.2, 3.6],
    descriptionAr:
      'يقع في الركن الجنوبي الشرقي للكعبة المشرفة، ومنه يبدأ كل شوط من أشواط الطواف السبعة وإليه ينتهي، محاذياً للخط الإرشادي في صحن المطاف.',
    descriptionEn:
      'Set into the southeastern corner of the Kaaba. Every Tawaf circuit begins and ends aligned with the Black Stone and the green guidance line.',
    ritualNoteAr: 'استلمه وقبّله إن تيسّر دون إيذاء، وإلا فأشر إليه بيدك اليمنى قائلاً: «الله أكبر».',
    ritualNoteEn: 'Kiss or touch it if easy without crowding; otherwise point to it saying "Allahu Akbar".',
  },
  {
    id: 'multazam-door',
    nameAr: 'باب الكعبة والملتزم',
    nameEn: 'Kaaba Door & Al-Multazam',
    subtitleAr: 'الجهة الشرقية بين الحجر الأسود والباب',
    subtitleEn: 'Eastern facade between Black Stone and the Door',
    position: [3.3, 2.8, 1.3],
    cameraOffset: [15, 7, 4],
    targetOffset: [3.1, 3.2, 0.8],
    descriptionAr:
      'الملتزم هو المسافة التي بين الحجر الأسود وباب الكعبة الشريف في الجدار الشرقي، وهو من مواطن إجابة الدعاء.',
    descriptionEn:
      'Al-Multazam is the eastern wall area between the Black Stone and the Kaaba Door, a blessed place for earnest supplication.',
  },
  {
    id: 'hijr-ismail',
    nameAr: 'حِجر إسماعيل (الحطيم)',
    nameEn: 'Hijr Ismail (Al-Hatim)',
    subtitleAr: 'الجدار المقوّس شمال غرب الكعبة',
    subtitleEn: 'Semicircular wall on the northwestern side',
    position: [0, 1.5, -7.2],
    cameraOffset: [-12, 8, -17],
    targetOffset: [0, 1.5, -6.5],
    descriptionAr:
      'الحائط النصف دائري الواقع في الجهة الشمالية الغربية للكعبة المشرفة، وجزء منه من أصل بناء البيت، لذا يجب الطواف من خارجه لا من داخله.',
    descriptionEn:
      'The semicircular marble enclosure on the northwest side of the Kaaba. Part of it lies within the original Kaaba foundation, so Tawaf must go around its exterior.',
    ritualNoteAr: 'لا يصح الشوط إذا دخل الطائف داخل الحجر أثناء الطواف.',
    ritualNoteEn: 'A circuit is invalid if walked inside Hijr Ismail during Tawaf.',
  },
  {
    id: 'yemeni-corner',
    nameAr: 'الركن اليماني',
    nameEn: 'The Yemeni Corner (Al-Rukn Al-Yamani)',
    subtitleAr: 'الركن الجنوبي الغربي للكعبة المشرفة',
    subtitleEn: 'Southwestern corner of the Kaaba',
    position: [-3.25, 1.8, 3.7],
    cameraOffset: [-14, 6.5, 14],
    targetOffset: [-3.1, 2.2, 3.6],
    descriptionAr:
      'الركن الجنوبي الغربي للكعبة، ويُسن استلامه باليد اليمنى في كل شوط إن تيسر دون تقبيل أو إشارة، وبينَه وبين الحجر الأسود يُقال الدعاء المأثور.',
    descriptionEn:
      'The southwestern corner of the Kaaba. It is Sunnah to touch it with the right hand if accessible without kissing or pointing, reciting the Prophetic dua between it and the Black Stone.',
    ritualNoteAr: '﴿ رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ ﴾',
    ritualNoteEn: '"Our Lord, give us in this world good and in the Hereafter good and protect us from the punishment of the Fire."',
  },
  {
    id: 'maqam-ibrahim',
    nameAr: 'مقام إبراهيم عليه السلام',
    nameEn: 'Maqam Ibrahim',
    subtitleAr: 'المقصورة الذهبية شرق الكعبة المشرفة',
    subtitleEn: 'Golden shrine east of the Kaaba',
    position: [9.35, 1.75, -0.95],
    cameraOffset: [14.8, 3.8, 3.6],
    targetOffset: [9.35, 1.45, -0.95],
    descriptionAr:
      'الحجر الذي قام عليه نبي الله إبراهيم عليه السلام عند بناء الكعبة، ويقع في الجهة الشرقية في صحن المطاف داخل مقصورة زجاجية مذهّبة.',
    descriptionEn:
      'The stone upon which Prophet Ibrahim (AS) stood while building the Kaaba, housed in a golden-trimmed glass enclosure east of the Kaaba.',
    ritualNoteAr: 'بعد إتمام 7 أشواط طواف، يُصلّى خلفه ركعتا الطواف: ﴿ وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى ﴾.',
    ritualNoteEn: 'Pray two rak\'ahs behind Maqam Ibrahim after completing 7 circuits of Tawaf.',
  },
  {
    id: 'zamzam',
    nameAr: 'موقع بئر زمزم',
    nameEn: 'Zamzam Well Area',
    subtitleAr: 'موقع بئر زمزم بالنسبة للكعبة المشرفة ومقام إبراهيم:',
    subtitleEn: 'Location relative to the Kaaba & Maqam Ibrahim:',
    position: [15.5, 0.8, 7.5],
    cameraOffset: [26, 9, 17],
    targetOffset: [15.5, 0.5, 7.5],
    descriptionAr: 'موقع بئر زمزم بالنسبة للكعبة المشرفة ومقام إبراهيم:',
    descriptionEn: 'Location of the Zamzam Well relative to the Kaaba & Maqam Ibrahim:',
    infoSectionsAr: [
      {
        label: 'البُعد عن الكعبة المشرفة:',
        text: 'شرق الكعبة بنحو 21 متراً، مقابل ما بين باب الكعبة والحجر الأسود.',
      },
      {
        label: 'البُعد عن مقام إبراهيم:',
        text: 'خلف المقام (شرقاً وجنوب شرق) بنحو 10–11 متراً؛ إذ يتوسط المقام بين الكعبة والبئر.',
      },
      {
        label: 'حالته الظاهرة حالياً:',
        text: 'مغطى بالكامل تحت رخام صحن المطاف دون بناء بارز لتوسعة الطواف، وتُضخ مياهه آلياً لمشارب ونوافير الحرم.',
      },
    ],
    infoSectionsEn: [
      {
        label: 'From the Kaaba:',
        text: '~21m east of the Kaaba, facing between the Kaaba Door and the Black Stone.',
      },
      {
        label: 'From Maqam Ibrahim:',
        text: '~10–11m behind it (east-southeast); Maqam Ibrahim sits midway between the Kaaba and the well.',
      },
      {
        label: 'Current Appearance:',
        text: 'Fully covered beneath the white marble Mataf floor to expand Tawaf space, with water pumped to Haram dispensers & fountains.',
      },
    ],
    ritualNoteAr: 'يُسن الشرب من ماء زمزم والتضلع منه بعد ركعتي الطواف مع الدعاء.',
    ritualNoteEn: 'It is Sunnah to drink Zamzam water to one\'s fill after the two Tawaf rak\'ahs.',
  },
  {
    id: 'mataf-interior',
    nameAr: 'صحن المطاف والأروقة من الداخل',
    nameEn: 'Mataf & Interior Colonnades',
    subtitleAr: 'منظور داخلي من داخل صحن الطواف',
    subtitleEn: 'Interior view from inside the Mataf courtyard',
    position: [0, 2.4, 30],
    cameraOffset: [-21, 5.4, 26],
    targetOffset: [0, 4.0, 0],
    descriptionAr:
      'صحن المطاف المفروش برخام ثاسوس الأبيض البارد، تحيط به الأروقة العباسية والعثمانية بأعمدتها وأقواسها وقبابها ومشربياتها المتصلة بأدوار التوسعة.',
    descriptionEn:
      'The open Mataf paved with cooling white Thassos marble, encircled by multi-level arched Riwaq colonnades, Mashrabiya facades, and Ottoman domes.',
  },
  {
    id: 'safa-marwah',
    nameAr: 'داخل المسعى (الصفا والمروة)',
    nameEn: 'Inside Al-Mas\'a (Safa & Marwah)',
    subtitleAr: 'الدخول إلى ممر السعي والميلين الأخضرين',
    subtitleEn: 'Interior corridor view with Green Lights & dual tracks',
    position: [73.4, 3.2, 0],
    cameraOffset: [73.4, 4.2, 52],
    targetOffset: [73.4, 3.2, -52],
    descriptionAr:
      'منظور داخلي واضح من قلب ممر المسعى يمتد بين جبل الصفا جنوباً وجبل المروة شمالاً، ويظهر فيه مسارا الذهاب والإياب والميلان الأخضران والثريات والأروقة العلوية.',
    descriptionEn:
      'Clear interior view from inside the Al-Mas\'a gallery between Mount Safa and Mount Marwah, showing the dual tracks, central lane, green-lit Harwalah arches, and upper balconies.',
    ritualNoteAr: 'يبدأ السعي من الصفا وينتهي بالمروة (من الصفا إلى المروة شوط، ومن المروة إلى الصفا شوط).',
    ritualNoteEn: 'Sa\'i starts at Safa and ends at Marwah (Safa to Marwah = 1 lap, Marwah to Safa = 1 lap).',
  },
  {
    id: 'safa-mount',
    nameAr: 'جبل الصفا (من الداخل)',
    nameEn: 'Mount Safa (Interior)',
    subtitleAr: 'منصة جبل الصفا وقبته وبداية السعي',
    subtitleEn: 'Inside Mount Safa gallery & rock outcrop',
    position: [73.4, 4.2, 70],
    cameraOffset: [73.4, 5.2, 52],
    targetOffset: [73.4, 3.6, 70],
    descriptionAr:
      'داخل مقصورة جبل الصفا في الطرف الجنوبي للمسعى؛ تظهر المنصة المرتفعة وصخور جبل الصفا المحاطة بالسياج الرخامي والقباب والمشكاة العلوية ومنها يبدأ السعي نحو المروة.',
    descriptionEn:
      'Inside the Mount Safa gallery at the southern end of Al-Mas\'a, showing the elevated platform, natural granite outcrop, marble viewing balustrade, and towering ribbed dome.',
    ritualNoteAr: 'يُرقى على الصفا وتُستقبل الكعبة ويُدعى الله قبل الانطلاق نحو المروة.',
    ritualNoteEn: 'Stand at Safa facing the Kaaba in supplication before heading north toward Marwah.',
  },
  {
    id: 'marwah-mount',
    nameAr: 'جبل المروة (من الداخل)',
    nameEn: 'Mount Marwah (Interior)',
    subtitleAr: 'منصة جبل المروة ونهاية السعي',
    subtitleEn: 'Inside Mount Marwah gallery & rock outcrop',
    position: [73.4, 4.2, -70],
    cameraOffset: [73.4, 5.2, -52],
    targetOffset: [73.4, 3.6, -70],
    descriptionAr:
      'داخل مقصورة جبل المروة في الطرف الشمالي للمسعى؛ تظهر المنصة المرتفعة وصخور المروة والمنحدر الرخامي وقبة المروة المضيئة حيث ينتهي الشوط السابع.',
    descriptionEn:
      'Inside the Mount Marwah gallery at the northern end of Al-Mas\'a, featuring the elevated Marwah rock outcrop, marble ramp, and grand dome where the 7th lap concludes.',
    ritualNoteAr: 'عند إتمام الشوط السابع على المروة يتحلل المعتمر بالحلق أو التقصير.',
    ritualNoteEn: 'Upon completing the 7th lap at Marwah, the pilgrim concludes Sa\'i with Tahallul.',
  },
  {
    id: 'king-abdullah-expansion',
    nameAr: 'التوسعة السعودية الثالثة (الشمالية)',
    nameEn: '3rd Saudi Expansion (North)',
    subtitleAr: 'ساحة وقباب التوسعة الكبرى وباب الملك عبدالله',
    subtitleEn: 'Grand Northern Expansion courtyard, domes & Gate 100',
    position: [0, 5, -104],
    cameraOffset: [52, 48, -168],
    targetOffset: [0, 5, -96],
    descriptionAr:
      'أكبر توسعة في تاريخ المسجد الحرام في الجهة الشمالية، وتتميز بقبابها المتحركة والثابتة ومآذنها الشاهقة وباب الملك عبدالله (رقم 100) في قلب الواجهة الشمالية.',
    descriptionEn:
      'The largest expansion in Masjid al-Haram\'s history on the northern side, featuring monumental domes, soaring minarets, and King Abdullah Gate (100).',
  },
  {
    id: 'clock-tower',
    nameAr: 'برج الساعة الملكي',
    nameEn: 'Makkah Royal Clock Tower',
    subtitleAr: 'الجانب الجنوبي — وقف الملك عبد العزيز أمام باب الملك عبد العزيز (1)',
    subtitleEn: 'South Side — Abraj Al-Bait facing King Abdulaziz Gate (1)',
    position: [-10, 260, 186],
    cameraOffset: [-126, 152, -48],
    targetOffset: [-10, 122, 186],
    descriptionAr:
      'برج الساعة الملكي (وقف الملك عبد العزيز) في الجانب الجنوبي مقابل ساحة وباب الملك عبد العزيز (رقم 1)؛ يتميز ببدنه الرخامي البيج المتدرج وواجهات الساعة المضيئة باللونين الأبيض والأخضر المزخرف بالذهبي والقمة الخضراء التي يعلوها الهلال الذهبي.',
    descriptionEn:
      'The Makkah Royal Clock Tower (King Abdulaziz Endowment) directly south of King Abdulaziz Gate (1), featuring its stepped light-beige marble shaft, illuminated white-and-emerald clock dials with gold accents, and soaring emerald spire crowned by the golden crescent.',
  },
  {
    id: 'zamzam-tower',
    nameAr: 'برج زمزم',
    nameEn: 'Zamzam Tower',
    subtitleAr: 'الجانب الجنوبي — أبراج البيت بجوار برج الساعة الملكي',
    subtitleEn: 'South Side — Abraj Al-Bait west flank beside the Clock Tower',
    position: [-120, 148, 184],
    cameraOffset: [-176, 104, 34],
    targetOffset: [-120, 72, 184],
    descriptionAr:
      'برج زمزم ضمن مجمع أبراج البيت في الجانب الجنوبي غرب برج الساعة الملكي مباشرة؛ يمتاز برخامه البيج الحجري ونوافذه الزجاجية المتناسقة وقممه الهرمية المتدرجة المطلة على الساحة الجنوبية.',
    descriptionEn:
      'Zamzam Tower of the Abraj Al-Bait complex on the southern plaza beside the Royal Clock Tower, characterized by warm stone-beige marble, aligned glass window bays, and stepped pyramidal crown roofs.',
  },
  {
    id: 'dar-al-tawhid',
    nameAr: 'فندق دار التوحيد',
    nameEn: 'Dar Al Tawhid Intercontinental',
    subtitleAr: 'الجانب الغربي — أمام ساحة وباب الملك فهد (79)',
    subtitleEn: 'West Side — Directly facing King Fahd Gate (79) Plaza',
    position: [-160, 66, 44],
    cameraOffset: [-52, 50, 78],
    targetOffset: [-160, 32, 44],
    descriptionAr:
      'فندق دار التوحيد إنتركونتيننتال في الصف الأول من الجانب الغربي مقابل ساحة وباب الملك فهد (79)؛ يتميز بواجهته الكلاسيكية الأفقية العريضة من الرخام البيج الفاتح والأقواس المعمارية المتكررة وأسقفه المائلة الخضراء المائلة للرمادي.',
    descriptionEn:
      'Dar Al Tawhid Intercontinental Hotel along the western front facing King Fahd Gate (79), celebrated for its wide classical horizontal light-beige marble facade, repeating arched colonnades, and sloped sage-gray roofs.',
  },
  {
    id: 'jabal-omar',
    nameAr: 'أبراج جبل عمر',
    nameEn: 'Jabal Omar Towers',
    subtitleAr: 'الجانب الغربي — أمام توسعة الملك فهد وباب العمرة (62)',
    subtitleEn: 'West Side — Facing King Fahd Expansion & Bab Al-Umrah (62)',
    position: [-172, 122, -54],
    cameraOffset: [-26, 92, -8],
    targetOffset: [-172, 58, -54],
    descriptionAr:
      'مجمع أبراج جبل عمر في الجانب الغربي مقابل توسعة الملك فهد وباب العمرة (62)؛ يجمع بين التصميم الحديث المتدرج باللون الحجري الرملي الفاتح والرمادي الدافئ مع الواجهات الزجاجية العاكسة الداكنة.',
    descriptionEn:
      'Jabal Omar Towers along the western side facing King Fahd Expansion and Bab Al-Umrah (62), blending light sandy limestone and warm gray architectural fins with sleek dark reflective glass curtain walls.',
  },
  {
    id: 'al-safwah',
    nameAr: 'أبراج الصفوة',
    nameEn: 'Al-Safwah Towers',
    subtitleAr: 'الجانب الشرقي — أمام ساحة الصفا وباب الصفا (13)',
    subtitleEn: 'East Side — Facing Safa Plaza & Bab Al-Safa (13)',
    position: [174, 114, 54],
    cameraOffset: [28, 86, 102],
    targetOffset: [174, 54, 54],
    descriptionAr:
      'أبراج الصفوة في الجانب الشرقي أمام ساحة الصفا وباب الصفا الرئيسي (13)؛ تتميز بواجهاتها الحجرية البيج الدافئة المصممة على الطراز الإسلامي بالأقواس والنوافذ الزجاجية المتناسقة.',
    descriptionEn:
      'Al-Safwah Towers on the eastern side facing Safa Plaza and Bab Al-Safa Main Gate (13), featuring warm beige Islamic stone facades, arched podium arcades, and coordinated glass bays.',
  },
  {
    id: 'makkah-hotel',
    nameAr: 'أبراج وفندق مكة',
    nameEn: 'Makkah Hotel & Towers',
    subtitleAr: 'الجانب الشرقي — أمام ساحة المسعى وباب علي (22)',
    subtitleEn: 'East Side — Facing Al-Mas\'a Plaza & Bab Ali (22)',
    position: [176, 98, -42],
    cameraOffset: [34, 76, -8],
    targetOffset: [176, 48, -42],
    descriptionAr:
      'أبراج وفندق مكة في الجانب الشرقي مقابل ساحة المسعى وباب علي (22) وباب المروة؛ يتألف المجمع من كتل معمارية متدرجة مكسوّة بالجرانيت والرخام البيج والرمادي الفاتح.',
    descriptionEn:
      'Makkah Hotel & Towers facing the eastern Al-Mas\'a Plaza near Bab Ali (22) and Bab Al-Marwah, distinguished by its stepped architectural volumes clad in light-beige marble and soft gray granite.',
  },
  {
    id: 'shamiyah-towers',
    nameAr: 'أبراج الشامية',
    nameEn: 'Al-Shamiyah Towers',
    subtitleAr: 'الجانب الشمالي — أطراف الساحة الشمالية الغربية خلف التوسعة الثالثة',
    subtitleEn: 'North Side — Far northwestern plaza behind the 3rd Expansion',
    position: [-62, 66, -248],
    cameraOffset: [-14, 62, -108],
    targetOffset: [-62, 34, -248],
    descriptionAr:
      'أبراج الشامية على أطراف الساحة الشمالية البعيدة خلف توسعة الملك عبد الله وباب الملك عبد الله (100)؛ مصممة بألوان العمارة المكية من الحجر الرملي والرخام الفاتح وبارتفاع متوسط يحافظ على بروز مآذن الحرم.',
    descriptionEn:
      'Al-Shamiyah Towers along the far northern plaza behind King Abdullah Expansion and Gate 100, styled in light Makkan sandstone and marble at a balanced height that preserves sightlines to the Haram minarets.',
  },
  {
    id: 'north-plaza-hotels',
    nameAr: 'فنادق الساحة الشمالية',
    nameEn: 'North Plaza Hotels',
    subtitleAr: 'الجانب الشمالي — أطراف الساحة الشمالية الشرقية قرب باب المروة',
    subtitleEn: 'North Side — Far northeastern plaza overlooking the Northern Expansion',
    position: [62, 60, -248],
    cameraOffset: [14, 58, -108],
    targetOffset: [62, 30, -248],
    descriptionAr:
      'فنادق الساحة الشمالية على الامتداد الشمالي الشرقي البعيد خلف توسعة الملك عبد الله؛ بألوان الحجر والرخام الهادئة ومسافة فاصلة واسعة تحفظ اتساع الساحة الشمالية.',
    descriptionEn:
      'North Plaza Hotels bordering the distant northeastern edge of the grand northern plaza behind King Abdullah Expansion, designed in serene pale stone and marble preserving the open plaza expanse.',
  },
];

export interface TourExteriorLandmarkOrigin {
  landmarkId: string;
  nearestGateId: string;
  nameAr: string;
  nameEn: string;
  directionAr: string;
  directionEn: string;
  plazaStart: [number, number, number];
  gateOverviewCamStart: [number, number, number];
  gateOverviewCamEnd: [number, number, number];
  gateOverviewTarget: [number, number, number];
  step1Start: [number, number, number];
  step1End: [number, number, number];
  step2Waypoints: Array<[number, number, number]>;
}

export const TOUR_EXTERIOR_ORIGINS: TourExteriorLandmarkOrigin[] = [
  {
    landmarkId: 'clock-tower',
    nearestGateId: 'gate-1',
    nameAr: 'برج الساعة الملكي',
    nameEn: 'Makkah Royal Clock Tower',
    directionAr: 'الجانب الجنوبي',
    directionEn: 'South Side',
    plazaStart: [-10, 0.28, 124],
    gateOverviewCamStart: [-34, 48, 146],
    gateOverviewCamEnd: [-20, 18, 114],
    gateOverviewTarget: [-10, 10, 84],
    step1Start: [-10, 0.25, 92],
    step1End: [-10, 0.25, 92],
    step2Waypoints: [
      [-10, 0.22, 92],
      [-10, 0.22, 82],
      [-10, 0.22, 66],
      [-8.5, 0.22, 48],
      [-5.5, 0.22, 34],
      [2.0, 0.22, 22.5],
      [7.4, 0.22, 13.8],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'zamzam-tower',
    nearestGateId: 'gate-88',
    nameAr: 'برج زمزم',
    nameEn: 'Zamzam Tower',
    directionAr: 'الجانب الجنوبي',
    directionEn: 'South Side',
    plazaStart: [-66, 0.28, 124],
    gateOverviewCamStart: [-88, 44, 118],
    gateOverviewCamEnd: [-74, 18, 94],
    gateOverviewTarget: [-60, 9, 68],
    step1Start: [-60, 0.25, 76],
    step1End: [-60, 0.25, 76],
    step2Waypoints: [
      [-60, 0.22, 76],
      [-60, 0.22, 66],
      [-48.0, 0.22, 52.0],
      [-32.0, 0.22, 36.0],
      [-14.0, 0.22, 23.0],
      [3.0, 0.22, 13.8],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'dar-al-tawhid',
    nearestGateId: 'gate-79',
    nameAr: 'فندق دار التوحيد',
    nameEn: 'Dar Al Tawhid Intercontinental',
    directionAr: 'الجانب الغربي',
    directionEn: 'West Side',
    plazaStart: [-108, 0.28, 44],
    gateOverviewCamStart: [-132, 46, 54],
    gateOverviewCamEnd: [-112, 18, 32],
    gateOverviewTarget: [-86, 10, 24],
    step1Start: [-92, 0.25, 24],
    step1End: [-92, 0.25, 24],
    step2Waypoints: [
      [-92, 0.22, 24],
      [-84, 0.22, 24],
      [-68, 0.22, 23.0],
      [-50.5, 0.22, 14.1],
      [-41.5, 0.22, 11.6],
      [-26, 0.22, 13.0],
      [-12, 0.22, 14.5],
      [4.8, 0.22, 12.6],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'jabal-omar',
    nearestGateId: 'gate-62',
    nameAr: 'أبراج جبل عمر',
    nameEn: 'Jabal Omar Towers',
    directionAr: 'الجانب الغربي',
    directionEn: 'West Side',
    plazaStart: [-108, 0.28, -42],
    gateOverviewCamStart: [-112, 42, -64],
    gateOverviewCamEnd: [-92, 18, -44],
    gateOverviewTarget: [-54, 9, -34],
    step1Start: [-58, 0.25, -35],
    step1End: [-58, 0.25, -35],
    step2Waypoints: [
      [-58, 0.22, -35],
      [-54, 0.22, -34],
      [-32.2, 0.22, -20.2],
      [-16.0, 0.22, -4.0],
      [-7.5, 0.22, 10.0],
      [2.5, 0.22, 12.8],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'al-safwah',
    nearestGateId: 'gate-15',
    nameAr: 'أبراج الصفوة',
    nameEn: 'Al-Safwah Towers',
    directionAr: 'الجانب الشرقي',
    directionEn: 'East Side',
    plazaStart: [118, 0.28, 54],
    gateOverviewCamStart: [118, 21, 44],
    gateOverviewCamEnd: [108, 17, 36],
    gateOverviewTarget: [88.7, 9, 28],
    step1Start: [92, 0.25, 28],
    step1End: [92, 0.25, 28],
    step2Waypoints: [
      [92, 0.22, 28],
      [82.0, 0.22, 27],
      [81.0, 0.22, 44.0],
      [79.0, 0.22, 58.2],
      [71.0, 0.22, 59.6],
      [64.5, 0.22, 60.6],
      [59.4, 0.22, 60.6],
      [55.0, 0.22, 53.0],
      [45.0, 0.22, 40.0],
      [32.0, 0.22, 25.0],
      [18.0, 0.22, 14.0],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'makkah-hotel',
    nearestGateId: 'gate-22',
    nameAr: 'أبراج وفندق مكة',
    nameEn: 'Makkah Hotel & Towers',
    directionAr: 'الجانب الشرقي',
    directionEn: 'East Side',
    plazaStart: [118, 0.28, -42],
    gateOverviewCamStart: [118, 21, -46],
    gateOverviewCamEnd: [108, 17, -36],
    gateOverviewTarget: [88.7, 9, -28],
    step1Start: [92, 0.25, -28],
    step1End: [92, 0.25, -28],
    step2Waypoints: [
      [92, 0.22, -28],
      [82.0, 0.22, -27],
      [81.0, 0.22, -44.0],
      [79.0, 0.22, -58.5],
      [71.0, 0.22, -59.6],
      [64.5, 0.22, -60.6],
      [60.25, 0.22, -60.6],
      [55.2, 0.22, -60.2],
      [44.0, 0.22, -44.0],
      [28.0, 0.22, -24.0],
      [17.0, 0.22, -8.5],
      [14.6, 0.22, 3.2],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'shamiyah-towers',
    nearestGateId: 'gate-100',
    nameAr: 'أبراج الشامية',
    nameEn: 'Al-Shamiyah Towers',
    directionAr: 'الجانب الشمالي',
    directionEn: 'North Side',
    plazaStart: [-62, 0.28, -176],
    gateOverviewCamStart: [-34, 52, -205],
    gateOverviewCamEnd: [-18, 22, -176],
    gateOverviewTarget: [0, 12, -155],
    step1Start: [0, 0.25, -158],
    step1End: [0, 0.25, -158],
    step2Waypoints: [
      [0, 0.22, -158],
      [0, 0.22, -142],
      [0, 0.22, -118],
      [0, 0.22, -88],
      [0, 0.22, -62],
      [0, 0.22, -32],
      [11.8, 0.22, -14],
      [14.2, 0.22, -3.5],
      [13.2, 0.22, 4.8],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'north-plaza-hotels',
    nearestGateId: 'gate-25',
    nameAr: 'فنادق الساحة الشمالية',
    nameEn: 'North Plaza Hotels',
    directionAr: 'الجانب الشمالي',
    directionEn: 'North Side',
    plazaStart: [62, 0.28, -176],
    gateOverviewCamStart: [96, 42, -138],
    gateOverviewCamEnd: [81, 17, -112],
    gateOverviewTarget: [73.4, 9, -81.5],
    step1Start: [73.4, 0.25, -86],
    step1End: [73.4, 0.25, -86],
    step2Waypoints: [
      [73.4, 0.22, -86],
      [73.4, 0.22, -81.5],
      [65.5, 0.22, -75.5],
      [65.0, 0.22, -61.8],
      [60.25, 0.22, -60.6],
      [55.2, 0.22, -60.2],
      [45.0, 0.22, -45.0],
      [31.0, 0.22, -27.0],
      [17.5, 0.22, -10.5],
      [14.6, 0.22, 3.2],
      [9.62, 0.22, 9.62],
    ],
  },
];

// Outer courtyard ring around the entire Masjid al-Haram footprint (clears all buildings & minarets)
const RING_X_MIN = -98;
const RING_X_MAX = 97;
const RING_Z_MIN = -168;
const RING_Z_MAX = 100;
const RING_W = RING_X_MAX - RING_X_MIN; // 189 (South/North)
const RING_D = RING_Z_MAX - RING_Z_MIN; // 224 (East/West)
const RING_PERIM = 2 * (RING_W + RING_D); // 788

// Perimeter corners ordered counter-clockwise: SW -> SE -> NE -> NW
const RING_CORNERS: Array<{ s: number; pt: [number, number, number] }> = [
  { s: 0, pt: [RING_X_MIN, 0.28, RING_Z_MAX] },
  { s: RING_W, pt: [RING_X_MAX, 0.28, RING_Z_MAX] },
  { s: RING_W + RING_D, pt: [RING_X_MAX, 0.28, RING_Z_MIN] },
  { s: 2 * RING_W + RING_D, pt: [RING_X_MIN, 0.28, RING_Z_MIN] },
];

type RingSide = 'south' | 'east' | 'north' | 'west';

const snapPointToRing = (
  x: number,
  z: number,
  preferredSide?: RingSide
): { pt: [number, number, number]; s: number } => {
  const cx = Math.max(RING_X_MIN, Math.min(RING_X_MAX, x));
  const cz = Math.max(RING_Z_MIN, Math.min(RING_Z_MAX, z));

  let side: RingSide | undefined = preferredSide;
  if (!side) {
    const dSouth = Math.abs(z - RING_Z_MAX);
    const dNorth = Math.abs(z - RING_Z_MIN);
    const dEast = Math.abs(x - RING_X_MAX);
    const dWest = Math.abs(x - RING_X_MIN);
    const minD = Math.min(dSouth, dNorth, dEast, dWest);
    if (minD === dSouth) side = 'south';
    else if (minD === dEast) side = 'east';
    else if (minD === dNorth) side = 'north';
    else side = 'west';
  }

  if (side === 'south') {
    return { pt: [cx, 0.28, RING_Z_MAX], s: cx - RING_X_MIN };
  }
  if (side === 'east') {
    return { pt: [RING_X_MAX, 0.28, cz], s: RING_W + (RING_Z_MAX - cz) };
  }
  if (side === 'north') {
    return { pt: [cx, 0.28, RING_Z_MIN], s: RING_W + RING_D + (RING_X_MAX - cx) };
  }
  return { pt: [RING_X_MIN, 0.28, cz], s: 2 * RING_W + RING_D + (cz - RING_Z_MIN) };
};

export const buildExteriorLandmarkToGateWaypoints = (
  landmarkId: string,
  gate: HaramGateInfo
): Array<[number, number, number]> => {
  const origin =
    TOUR_EXTERIOR_ORIGINS.find((o) => o.landmarkId === landmarkId) || TOUR_EXTERIOR_ORIGINS[0];
  const startPt: [number, number, number] = [...origin.plazaStart];

  let startSide: RingSide = 'south';
  if (landmarkId === 'jabal-omar' || landmarkId === 'dar-al-tawhid') startSide = 'west';
  else if (landmarkId === 'shamiyah-towers' || landmarkId === 'north-plaza-hotels') {
    startSide = 'north';
  } else if (landmarkId === 'al-safwah' || landmarkId === 'makkah-hotel') {
    startSide = 'east';
  }

  const startRing = snapPointToRing(startPt[0], startPt[2], startSide);

  const [gx, , gz] = gate.position;
  const [ex, , ez] = gate.exteriorCamera;
  const dx = ex - gx;
  const dz = ez - gz;
  const dLen = Math.hypot(dx, dz) || 1;
  const ux = dx / dLen;
  const uz = dz / dLen;

  const gateTarget: [number, number, number] = [gx + ux * 3.4, 0.28, gz + uz * 3.4];

  let endRing: { pt: [number, number, number]; s: number };
  const tailPoints: Array<[number, number, number]> = [];

  if (gate.direction === 'north') {
    // Northern Riwaq gates lie south of the 3rd Saudi Expansion: enter via Gate 100 central aisle
    endRing = snapPointToRing(0, RING_Z_MIN, 'north');
    tailPoints.push(
      [0, 0.28, -142],
      [0, 0.28, -118],
      [0, 0.28, -72],
      [gx, 0.28, gz - 7.5],
      gateTarget
    );
  } else if (gate.id === 'gate-27') {
    // Bab Al-Qubbah (NE corner): clear 3rd Expansion SE wall before curving to doorway
    endRing = snapPointToRing(92, -68, 'east');
    tailPoints.push([65, 0.28, -68], [63, 0.28, -56], gateTarget);
  } else {
    const approachPt: [number, number, number] = [gx + ux * 11, 0.28, gz + uz * 11];
    let gateSide: RingSide = 'south';
    if (gate.direction === 'south' || gate.id === 'gate-13') gateSide = 'south';
    else if (gate.direction === 'east') gateSide = 'east';
    else if (gate.direction === 'expansion') {
      gateSide =
        gate.id === 'gate-119' ? 'east' : gate.id === 'gate-160' ? 'west' : 'north';
    } else if (gate.direction === 'west') {
      gateSide = gz > 42 && Math.abs(uz) >= Math.abs(ux) * 0.7 ? 'south' : 'west';
    }
    endRing = snapPointToRing(approachPt[0], approachPt[2], gateSide);
    tailPoints.push(approachPt, gateTarget);
  }

  // Walk the shorter arc along the outer courtyard rectangle from startRing.s to endRing.s
  const ccwDist = (endRing.s - startRing.s + RING_PERIM) % RING_PERIM;
  const cwDist = (startRing.s - endRing.s + RING_PERIM) % RING_PERIM;
  const cornerPts: Array<[number, number, number]> = [];

  if (ccwDist <= cwDist) {
    const crossed = RING_CORNERS.map((c) => ({
      dist: (c.s - startRing.s + RING_PERIM) % RING_PERIM,
      pt: c.pt,
    }))
      .filter((item) => item.dist > 3 && item.dist < ccwDist - 3)
      .sort((a, b) => a.dist - b.dist);
    crossed.forEach((c) => cornerPts.push(c.pt));
  } else {
    const crossed = RING_CORNERS.map((c) => ({
      dist: (startRing.s - c.s + RING_PERIM) % RING_PERIM,
      pt: c.pt,
    }))
      .filter((item) => item.dist > 3 && item.dist < cwDist - 3)
      .sort((a, b) => a.dist - b.dist);
    crossed.forEach((c) => cornerPts.push(c.pt));
  }

  const raw: Array<[number, number, number]> = [
    startPt,
    startRing.pt,
    ...cornerPts,
    endRing.pt,
    ...tailPoints,
  ];

  // Deduplicate nearby consecutive points so spline stays taut and never loops
  const deduped: Array<[number, number, number]> = [];
  for (let i = 0; i < raw.length; i++) {
    const pt = raw[i];
    if (deduped.length === 0) {
      deduped.push(pt);
      continue;
    }
    const prev = deduped[deduped.length - 1];
    const d = Math.hypot(pt[0] - prev[0], pt[2] - prev[2]);
    if (d >= 2.8 || i === raw.length - 1) {
      deduped.push(pt);
    }
  }
  return deduped;
};

export const HARAM_GATES: HaramGateInfo[] = [
  // ================= SOUTH SIDE (+Z): King Abdulaziz Gate -> Ajyad -> Safa =================
  {
    id: 'gate-1',
    number: '1',
    nameAr: 'باب الملك عبدالعزيز',
    nameEn: 'King Abdulaziz Gate',
    direction: 'south',
    isMajor: true,
    position: [-10, 0, 84],
    exteriorCamera: [-16, 15, 114],
    interiorWalkPoint: [-10, 2.4, 34],
    leadsTo: 'mataf',
    descriptionAr: 'البوابة الرئيسية الكبرى في الجهة الجنوبية للمسجد الحرام بمآذنها التوأمية، مقابلة لوقف الملك عبدالعزيز، وتؤدي مباشرة إلى صحن المطاف.',
    descriptionEn: 'The grand southern main entrance flanked by twin minarets facing the Clock Tower plaza, leading directly into the Mataf.',
  },
  {
    id: 'gate-5',
    number: '5',
    nameAr: 'باب أجياد',
    nameEn: 'Bab Ajyad',
    direction: 'south',
    isMajor: true,
    position: [26, 0, 84],
    exteriorCamera: [31, 14, 110],
    interiorWalkPoint: [22, 2.4, 31],
    leadsTo: 'mataf',
    descriptionAr: 'من الأبواب التاريخية المعروفة جهة أجياد جنوب شرق الحرم، قريب من الحجر الأسود والمسعى.',
    descriptionEn: 'Historic Ajyad entrance on the southeast side, convenient for reaching the Black Stone corner and Mas\'a.',
  },
  {
    id: 'gate-8',
    number: '8',
    nameAr: 'باب إسماعيل',
    nameEn: 'Bab Ismail',
    direction: 'south',
    isMajor: true,
    position: [48.5, 0, 74],
    exteriorCamera: [48.5, 13, 99],
    interiorWalkPoint: [40, 2.4, 30],
    leadsTo: 'mataf',
    descriptionAr: 'من الأبواب الشهيرة في الجهة الجنوبية الشرقية قرب الصفا، ويصل سريعاً إلى الحجر الأسود والصفا.',
    descriptionEn: 'Well-known southeastern gate near Al-Safa, offering quick access to the Black Stone and Safa.',
  },
  {
    id: 'gate-13',
    number: '13',
    nameAr: 'باب الصفا الرئيسي',
    nameEn: 'Bab Al-Safa Main Gate',
    direction: 'east',
    isMajor: true,
    position: [73.4, 0, 98.8],
    exteriorCamera: [75.4, 14, 124],
    interiorWalkPoint: [73.4, 2.4, 67],
    leadsTo: 'masa',
    descriptionAr: 'البوابة الكبرى عند قبة الصفا في الطرف الجنوبي للمسعى، يدخل منها القاصدون لبداية السعي.',
    descriptionEn: 'Grand portal beneath the Safa dome at the southern end of Al-Mas\'a.',
  },

  // ================= EAST SIDE (+X): Along Al-Mas'a -> Bab Al-Salam -> Marwah =================
  {
    id: 'gate-15',
    number: '15',
    nameAr: 'باب بني شيبة',
    nameEn: 'Bab Bani Shaibah',
    direction: 'east',
    position: [88.7, 0, 28],
    exteriorCamera: [112, 12, 30],
    interiorWalkPoint: [79.5, 2.4, 26],
    leadsTo: 'masa',
    descriptionAr: 'باب شرقي يحمل اسم سدنة الكعبة (بني شيبة)، يفتح على النصف الجنوبي للمسعى.',
    descriptionEn: 'Eastern gate named after the custodians of the Kaaba, opening onto the southern Mas\'a.',
  },
  {
    id: 'gate-19',
    number: '19',
    nameAr: 'باب السلام',
    nameEn: 'Bab Al-Salam',
    direction: 'east',
    isMajor: true,
    position: [88.7, 0, 0],
    exteriorCamera: [115, 14, 0],
    interiorWalkPoint: [65.5, 2.4, 0],
    leadsTo: 'masa',
    descriptionAr: 'من أعرق أبواب المسجد الحرام في الجهة الشرقية؛ يفتح على قلب ممر المسعى بين الصفا والمروة.',
    descriptionEn: 'One of the most historic eastern gates of Masjid al-Haram, opening into the heart of Al-Mas\'a gallery.',
  },
  {
    id: 'gate-22',
    number: '22',
    nameAr: 'باب علي رضي الله عنه',
    nameEn: 'Bab Ali',
    direction: 'east',
    position: [88.7, 0, -28],
    exteriorCamera: [112, 12, -28],
    interiorWalkPoint: [78.5, 2.4, -26],
    leadsTo: 'masa',
    descriptionAr: 'باب في الواجهة الشرقية يربط الساحة الشرقية بالنصف الشمالي من المسعى.',
    descriptionEn: 'Eastern gate connecting the east courtyard to the northern half of Al-Mas\'a.',
  },
  {
    id: 'gate-25',
    number: '25',
    nameAr: 'باب المروة الرئيسي',
    nameEn: 'Bab Al-Marwah Main Gate',
    direction: 'east',
    isMajor: true,
    position: [73.4, 0, -81.5],
    exteriorCamera: [75.4, 13, -108],
    interiorWalkPoint: [73.4, 2.4, -67],
    leadsTo: 'masa',
    descriptionAr: 'البوابة الكبرى عند جبل المروة في الطرف الشمالي للمسعى، يخرج منها المعتمرون بعد التحلل أو يتجهون منها للساحة الشرقية.',
    descriptionEn: 'Grand portal at Mount Marwah at the northern end of Al-Mas\'a where pilgrims conclude Sa\'i.',
  },

  // ================= NORTH SIDE (-Z): Historic Al-Fath & Northern Riwaq =================
  {
    id: 'gate-40',
    number: '40',
    nameAr: 'باب المدّعى',
    nameEn: 'Bab Al-Mudda\'a',
    direction: 'north',
    position: [42, 0, -60],
    exteriorCamera: [44, 12, -82],
    interiorWalkPoint: [34, 2.4, -32],
    leadsTo: 'mataf',
    descriptionAr: 'باب تاريخي في الجهة الشمالية الشرقية يصل بين ساحات الشمال والأروقة الداخلية.',
    descriptionEn: 'Historic northeastern gate connecting northern plazas to the inner colonnades.',
  },
  {
    id: 'gate-45',
    number: '45',
    nameAr: 'باب الفتح',
    nameEn: 'Bab Al-Fath',
    direction: 'north',
    isMajor: true,
    position: [0, 0, -63],
    exteriorCamera: [0, 14, -92],
    interiorWalkPoint: [0, 2.4, -34],
    leadsTo: 'mataf',
    descriptionAr: 'البوابة الشمالية الرئيسية التاريخية بمآذنها التوأمية، ومنها دخل النبي ﷺ مكة يوم الفتح؛ وتصل مباشرة إلى حِجر إسماعيل والمطاف.',
    descriptionEn: 'The grand historic northern gate with twin minarets, connecting straight toward Hijr Ismail and the northern Mataf.',
  },
  {
    id: 'gate-53',
    number: '53',
    nameAr: 'باب القدس',
    nameEn: 'Bab Al-Quds',
    direction: 'north',
    position: [-39, 0, -60],
    exteriorCamera: [-42, 12, -82],
    interiorWalkPoint: [-30, 2.4, -30],
    leadsTo: 'mataf',
    descriptionAr: 'باب في الركن الشمالي الغربي يسهل الانتقال نحو التوسعة الثالثة وباب العمرة.',
    descriptionEn: 'Northwestern corner gate facilitating movement toward the 3rd Expansion and Bab Al-Umrah.',
  },

  // ================= 3RD SAUDI EXPANSION (-Z far north): King Abdullah Gate & Wings =================
  {
    id: 'gate-100',
    number: '100',
    nameAr: 'باب الملك عبدالله بن عبدالعزيز',
    nameEn: 'King Abdullah Gate',
    direction: 'expansion',
    isMajor: true,
    position: [0, 0, -155],
    exteriorCamera: [0, 22, -184],
    interiorWalkPoint: [0, 2.4, -124],
    leadsTo: 'expansion',
    descriptionAr: 'البوابة المركزية العملاقة للتوسعة السعودية الثالثة في أقصى الشمال، تحيط بها المآذن الشاهقة والقباب الكبرى وتؤدي إلى صحن التوسعة ثم إلى الكعبة.',
    descriptionEn: 'The monumental central portal of the 3rd Saudi Expansion at the far north, leading through the grand prayer halls straight toward the Mataf.',
  },
  {
    id: 'gate-104',
    number: '104',
    nameAr: 'باب التوسعة 104 (الشمال الشرقي)',
    nameEn: 'Expansion Gate 104',
    direction: 'expansion',
    position: [30, 0, -150],
    exteriorCamera: [36, 15, -176],
    interiorWalkPoint: [26, 2.4, -122],
    leadsTo: 'expansion',
    descriptionAr: 'من بوابات التوسعة الثالثة في الجناح الشمالي الشرقي.',
    descriptionEn: 'Northeastern wing entrance of the 3rd Saudi Expansion.',
  },
  {
    id: 'gate-119',
    number: '119',
    nameAr: 'باب التوسعة 119',
    nameEn: 'Expansion Gate 119',
    direction: 'expansion',
    position: [56, 0, -86],
    exteriorCamera: [86, 15, -86],
    interiorWalkPoint: [38, 2.4, -80],
    leadsTo: 'expansion',
    descriptionAr: 'مدخل شرقي جانبي إلى أدوار التوسعة السعودية الثالثة والسلالم الكهربائية.',
    descriptionEn: 'Side eastern entry to the 3rd Expansion floors and escalators.',
  },
  {
    id: 'gate-142',
    number: '142',
    nameAr: 'باب التوسعة 142 (الشمال الغربي)',
    nameEn: 'Expansion Gate 142',
    direction: 'expansion',
    position: [-30, 0, -150],
    exteriorCamera: [-36, 15, -176],
    interiorWalkPoint: [-26, 2.4, -122],
    leadsTo: 'expansion',
    descriptionAr: 'بوابة كبرى في الجناح الشمالي الغربي للتوسعة السعودية الثالثة.',
    descriptionEn: 'Major northwestern wing portal of the 3rd Saudi Expansion.',
  },
  {
    id: 'gate-160',
    number: '160',
    nameAr: 'باب التوسعة 160',
    nameEn: 'Expansion Gate 160',
    direction: 'expansion',
    position: [-76, 0, -86],
    exteriorCamera: [-104, 15, -86],
    interiorWalkPoint: [-44, 2.4, -80],
    leadsTo: 'expansion',
    descriptionAr: 'مدخل غربي جانبي إلى صحن التوسعة الثالثة ومناطق السلالم والمصاعد.',
    descriptionEn: 'Side western entry to the 3rd Expansion prayer halls and escalators.',
  },

  // ================= WEST SIDE (-X): Al-Umrah Gate -> King Fahd Gate -> Farewell Gate =================
  {
    id: 'gate-62',
    number: '62',
    nameAr: 'باب العمرة',
    nameEn: 'Bab Al-Umrah',
    direction: 'west',
    isMajor: true,
    position: [-54, 0, -34],
    exteriorCamera: [-86, 14, -44],
    interiorWalkPoint: [-30, 2.4, -18],
    leadsTo: 'mataf',
    descriptionAr: 'من أعرق أبواب الجهة الشمالية الغربية ومميز بمآذنه التوأمية؛ يفضّل المعتمرون الدخول منه إلى الركن الشامي والمطاف.',
    descriptionEn: 'Historic northwestern portal with twin minarets, traditionally favored by Umrah pilgrims entering toward the Levantine corner and Mataf.',
  },
  {
    id: 'gate-70',
    number: '70',
    nameAr: 'باب أحد',
    nameEn: 'Bab Uhud',
    direction: 'west',
    position: [-63.5, 0, -6],
    exteriorCamera: [-90, 12, -6],
    interiorWalkPoint: [-34, 2.4, -4],
    leadsTo: 'mataf',
    descriptionAr: 'باب في الواجهة الغربية بين باب العمرة وباب الملك فهد.',
    descriptionEn: 'Western facade gate situated between Bab Al-Umrah and King Fahd Gate.',
  },
  {
    id: 'gate-79',
    number: '79',
    nameAr: 'باب الملك فهد',
    nameEn: 'King Fahd Gate',
    direction: 'west',
    isMajor: true,
    position: [-86, 0, 24],
    exteriorCamera: [-114, 16, 30],
    interiorWalkPoint: [-32, 2.4, 14],
    leadsTo: 'mataf',
    descriptionAr: 'أكبر بوابات الواجهة الغربية بمآذنه الشاهقة وقبابه المهيبة، يربط توسعة الملك فهد وساحات جبل عمر مباشرة بصحن المطاف.',
    descriptionEn: 'The grandest western portal with towering minarets, linking the King Fahd Expansion and Jabal Omar plaza straight to the Mataf.',
  },
  {
    id: 'gate-88',
    number: '88',
    nameAr: 'باب إبراهيم',
    nameEn: 'Bab Ibrahim',
    direction: 'west',
    isMajor: true,
    position: [-60, 0, 68],
    exteriorCamera: [-76, 14, 92],
    interiorWalkPoint: [-24, 2.4, 28],
    leadsTo: 'mataf',
    descriptionAr: 'باب تاريخي في الركن الجنوبي الغربي يقابل الركن اليماني للكعبة المشرفة.',
    descriptionEn: 'Historic southwestern gate facing toward the Yemeni Corner of the Kaaba.',
  },
];

export type TourRitualMode =
  | 'arrival'
  | 'gate-entry'
  | 'black-stone'
  | 'tawaf-7'
  | 'maqam-prayer'
  | 'zamzam'
  | 'safa-dua'
  | 'sai-7'
  | 'marwah-tahallul';

export type RitualOverlayMode = 'none' | 'tawaf' | 'sai' | 'both';

export interface TourStop3D {
  id: string;
  stepNumber: number;
  phaseAr: string;
  phaseEn: string;
  titleAr: string;
  titleEn: string;
  landmarkId?: string;
  gateId?: string;
  ritualMode: TourRitualMode;
  overlay: RitualOverlayMode;
  durationSec: number;
  tipAr: string;
  tipEn: string;
  detailAr: string;
  detailEn: string;
  duaAr?: string;
  duaEn?: string;
}

export const UMRAH_3D_TOUR_STOPS: TourStop3D[] = [
  {
    id: 'tour-ihram',
    stepNumber: 1,
    phaseAr: '١. الإحرام أمام باب الحرم',
    phaseEn: '1. Ihram at the Haram Gate',
    titleAr: '1. الإحرام والنية أمام باب المسجد الحرام',
    titleEn: '1. Ihram & Intention at the Haram Gate',
    landmarkId: 'exterior-overview',
    ritualMode: 'arrival',
    overlay: 'none',
    durationSec: 5,
    tipAr: 'البدء مباشرة من أمام باب الحرم المقابل للمعلم المختار مع النية والتلبية للدخول.',
    tipEn: 'Begin directly in front of the selected landmark gate with Ihram intention and Talbiyah.',
    detailAr:
      'ينوي المعتمر العمرة من الميقات قائلاً: «لَبَّيْكَ اللَّهُمَّ عُمْرَةً»، ويقف أمام باب الحرم المقابل للمعلم المختار مُلبياً ومستعداً للدخول وبدء المناسك.',
    detailEn:
      'Make intention for Umrah at the Miqat ("Labbayka Allahumma Umrah") and begin reciting Talbiyah directly in front of the selected Haram gate before entering.',
    duaAr: '«لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الحَمْدَ وَالنِّعْمَةَ لَكَ وَالمُلْكَ، لا شَرِيكَ لَكَ»',
    duaEn: '"Here I am O Allah, here I am..."',
  },
  {
    id: 'tour-enter-gate',
    stepNumber: 2,
    phaseAr: '٢. دخول المسجد الحرام',
    phaseEn: '2. Entering the Haram',
    titleAr: '2. الدخول من باب الملك فهد (79) نحو المطاف',
    titleEn: '2. Entering via King Fahd Gate (79)',
    gateId: 'gate-79',
    ritualMode: 'gate-entry',
    overlay: 'none',
    durationSec: 6,
    tipAr: 'شاهد المعتمر يدخل بالقدم اليمنى عابراً الأروقة المقوّسة متجهاً إلى صحن المطاف.',
    tipEn: 'Watch the pilgrim enter with the right foot through the arched colonnades toward the Mataf.',
    detailAr:
      'يُستحب تقديم القدم اليمنى عند دخول المسجد الحرام وقطع التلبية عند رؤية الكعبة المشرفة، والاتجاه بهدوء وسكينة نحو صحن الطواف.',
    detailEn:
      'Step in with the right foot reciting the Mosque entry dua and pause the Talbiyah upon seeing the Holy Kaaba.',
    duaAr: '«بِسْمِ اللَّهِ وَالصَّلاةُ وَالسَّلامُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ»',
    duaEn: '"In the name of Allah... O Allah, open for me the gates of Your mercy."',
  },
  {
    id: 'tour-black-stone',
    stepNumber: 3,
    phaseAr: '٣. استلام الحجر الأسود',
    phaseEn: '3. Black Stone Start',
    titleAr: '3. محاذاة الحجر الأسود وبداية الطواف (الاضطباع)',
    titleEn: '3. Aligning with the Black Stone & Idtiba',
    landmarkId: 'black-stone',
    ritualMode: 'black-stone',
    overlay: 'tawaf',
    durationSec: 7,
    tipAr: 'يضطبع الرجل (يكشف الكتف الأيمن) ويستقبل الحجر الأسود لبدء الشوط الأول.',
    tipEn: 'Men uncover the right shoulder (Idtiba) and face the Black Stone to start.',
    detailAr:
      'يقف المعتمر محاذياً للحجر الأسود، يستلمه إن تيسر دون زحام، وإلا يشير إليه بيده اليمنى قائلاً هذا الذكر.',
    detailEn:
      'Stand aligned with the Black Stone corner, touch/kiss if clear or raise your hands toward it reciting this supplication.',
    duaAr:
      'بِسْمِ اللهِ، وَاللهُ أَكْبَرُ، اللَّهُمَّ إِيمَانًا بِكَ، وَتَصْدِيقًا بِكِتَابِكَ، وَوَفَاءً بِعَهْدِكَ، وَاتِّبَاعًا لِسُنَّةِ نَبِيِّكَ مُحَمَّدٍ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ.',
    duaEn:
      '"In the name of Allah, and Allah is the Greatest. O Allah, out of faith in You, belief in Your Book, fulfillment of Your covenant, and following the Sunnah of Your Prophet Muhammad ﷺ."',
  },
  {
    id: 'tour-tawaf-7',
    stepNumber: 4,
    phaseAr: '٤. الطواف ٧ أشواط',
    phaseEn: '4. 7 Tawaf Circuits',
    titleAr: '4. أشواط الطواف السبعة حول الكعبة (خارج الحِجر)',
    titleEn: '4. Performing the 7 Tawaf Circuits around the Kaaba',
    landmarkId: 'kaaba',
    ritualMode: 'tawaf-7',
    overlay: 'tawaf',
    durationSec: 197,
    tipAr: 'مسار الـ 7 أشواط مرسوم بالكامل حول الكعبة وخارج حِجر إسماعيل؛ رَمَلٌ في الأشواط ٣ الأولى.',
    tipEn: 'All 7 counter-clockwise circuits are drawn around the Kaaba outside Hijr Ismail (Ramal in laps 1-3).',
    detailAr:
      'يطوف 7 أشواط كاملة عكس عقارب الساعة والكعبة عن يساره، مع الرمل (إسراع المشي) للرجال في الأشواط الثلاثة الأولى، والمرور خارج حِجر إسماعيل، واستلام الركن اليماني.',
    detailEn:
      'Complete 7 counter-clockwise circuits keeping the Kaaba on your left and walking outside Hijr Ismail. Men walk briskly (Ramal) in the first 3 circuits.',
    duaAr: 'بين الركن اليماني والحجر الأسود: ﴿ رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ ﴾',
    duaEn: '"Our Lord, give us good in this world and good in the Hereafter and protect us from the Fire."',
  },
  {
    id: 'tour-maqam',
    stepNumber: 5,
    phaseAr: '٥. ركعتا الطواف',
    phaseEn: '5. Prayer at Maqam Ibrahim',
    titleAr: '5. صلاة ركعتين خلف مقام إبراهيم عليه السلام',
    titleEn: '5. Two Rak\'ahs behind Maqam Ibrahim',
    landmarkId: 'maqam-ibrahim',
    ritualMode: 'maqam-prayer',
    overlay: 'none',
    durationSec: 34,
    tipAr: 'بعد إتمام الشوط السابع يغطي الرجل كتفه الأيمن ويتقدم إلى ما بعد خطوط الطواف خلف مقام إبراهيم بعيداً عن الطائفين ليصلي ركعتين باتجاه الكعبة.',
    tipEn: 'After the 7th circuit, cover the right shoulder and pray two rak\'ahs behind Maqam Ibrahim beyond the Tawaf lines, away from circumambulators.',
    detailAr:
      'يُصلي المعتمر ركعتين خفيفتين خلف مقام إبراهيم بعد خطوط الطواف وبعيداً عن مسار الطائفين (أو في أي موضع من الحرم)، يقرأ في الأولى بالكافرون وفي الثانية بالإخلاص.',
    detailEn:
      'Pray two brief rak\'ahs behind Maqam Ibrahim beyond the Tawaf circuits and away from circumambulators, reciting Surah Al-Kafirun and Al-Ikhlas.',
    duaAr: '﴿ وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى ﴾',
    duaEn: '"And take the standing place of Ibrahim as a place of prayer."',
  },
  {
    id: 'tour-zamzam',
    stepNumber: 6,
    phaseAr: '٦. الشرب من زمزم',
    phaseEn: '6. Drinking Zamzam',
    titleAr: '6. الشرب من ماء زمزم المبارك والدعاء',
    titleEn: '6. Drinking Zamzam Water & Supplication',
    landmarkId: 'zamzam',
    ritualMode: 'zamzam',
    overlay: 'none',
    durationSec: 13,
    tipAr: 'يتجه إلى إحدى حنفيات أو كولمنات ماء زمزم القريبة فيتضلع منه ويدعو، ثم يسلك المسار نحو جبل الصفا في المسعى.',
    tipEn: 'Move to a nearby Zamzam drinking station/cooler to drink and supplicate, then follow the path east toward Mount Safa.',
    detailAr:
      'ماء زمزم لما شُرب له؛ يتوجه المعتمر إلى مشارب وحافظات زمزم القريبة فيتضلع من مائها مع الدعاء بالعلم النافع والرزق الواسع والشفاء، ثم يتجه عبر الممر الموضّح إلى جبل الصفا لبدء السعي.',
    detailEn:
      'Head to the nearby Zamzam drinking stations/coolers to drink abundantly while making dua, then follow the illuminated route east into Al-Mas\'a toward Mount Safa to begin Sa\'i.',
    duaAr: '«اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً وَاسِعاً، وَشِفَاءً مِنْ كُلِّ دَاءٍ»',
    duaEn: '"O Allah, I ask You for beneficial knowledge, abundant provision, and healing from every ailment."',
  },
  {
    id: 'tour-safa-start',
    stepNumber: 7,
    phaseAr: '٧. الوقوف على الصفا',
    phaseEn: '7. Ascending Mount Safa',
    titleAr: '7. الدخول إلى جبل الصفا واستقبال الكعبة لبدء السعي',
    titleEn: '7. Entering Mount Safa & Facing the Kaaba',
    landmarkId: 'safa-mount',
    ritualMode: 'safa-dua',
    overlay: 'sai',
    durationSec: 8,
    tipAr: 'داخل منصة جبل الصفا؛ يستقبل الكعبة ويرفع يديه ويكبّر ويهلّل ويدعو ثلاث مرات قبل الانطلاق.',
    tipEn: 'Inside Mount Safa gallery: face the Kaaba, raise hands, praise Allah & supplicate 3 times.',
    detailAr:
      'عند الدنو من الصفا أول مرة يقرأ: ﴿إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ...﴾ ثم يرقى عليه مستقبلاً الكعبة فيقول هذا الذكر ثلاث مرات ويدعو بينها.',
    detailEn:
      'Upon approaching Safa for the first time recite Ayah 2:158, then face the Qiblah, declare Allah\'s greatness and recite this dhikr three times with dua.',
    duaAr:
      'اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ.',
    duaEn:
      '"Allahu Akbar (3x). There is no god worthy of worship except Allah alone, with no partner; to Him belongs dominion and praise, and He is over all things Omnipotent..." (3 times)',
  },
  {
    id: 'tour-sai-7',
    stepNumber: 8,
    phaseAr: '٨. السعي ٧ أشواط',
    phaseEn: '8. 7 Laps of Sa\'i',
    titleAr: '8. الأشواط السبعة بين الصفا والمروة والميلين الأخضرين',
    titleEn: '8. Performing 7 Sa\'i Laps inside Al-Mas\'a',
    landmarkId: 'safa-marwah',
    ritualMode: 'sai-7',
    overlay: 'sai',
    durationSec: 252,
    tipAr: 'منظور علوي شامل للمسعى ومساراته السبعة: يهرول بين الميلين الأخضرين في النصف الأول (جهة الصفا) ويتوقف عند الصفا والمروة في كل شوط للذكر ثلاث مرات.',
    tipEn: 'Full overhead view of the 7 Sa\'i lanes: brisk pace between the green markers in the Safa half, stopping at Safa & Marwah on every lap for the 3x dhikr.',
    detailAr:
      'من الصفا إلى المروة شوط، ومن المروة إلى الصفا شوط، فيُتم 7 أشواط. يهرول الرجل بين الميلين الأخضرين الواقعين في النصف الأول من المسعى جهة الصفا ويدعو أثناء السعي، ويتوقف عند بلوغ الصفا والمروة في كل شوط للذكر ثلاث مرات.',
    detailEn:
      'Safa to Marwah is 1 lap and Marwah to Safa is 1 lap (total 7). Men jog briskly between the green lights located in the first half toward Safa and stop upon reaching Safa and Marwah on each lap to recite the dhikr three times.',
    duaAr: 'أدعية وأذكار مستحبة',
    duaEn: 'Recommended Supplications & Remembrance',
  },
  {
    id: 'tour-marwah-tahallul',
    stepNumber: 9,
    phaseAr: '٩. المروة والتحلل',
    phaseEn: '9. Marwah & Tahallul',
    titleAr: '9. بلوغ جبل المروة وإتمام السعي والتحلل (الحلق أو التقصير)',
    titleEn: '9. Completing Sa\'i at Marwah & Tahallul',
    landmarkId: 'marwah-mount',
    ritualMode: 'marwah-tahallul',
    overlay: 'none',
    durationSec: 32,
    tipAr: 'بعد إتمام الشوط السابع والدعاء على المروة، يتحلل الرجل في محل الحلاقة (والحلق أفضل له)، أما المرأة فتتحلل بتقصير قدر أنملة من شعرها في موضعٍ ساتر بعيداً عن محال الحلاقة.',
    tipEn: 'After completing the 7th lap and dua at Marwah, men head to a barber shop (shaving is preferable), while women perform Tahallul privately by trimming a fingertip length of their hair away from men’s barber shops.',
    detailAr:
      'يقف على المروة مستقبلاً القبلة يقول الذكر ثلاث مرات ويدعو، ثم يتحلل: فالرجل يتجه إلى محل الحلاقة في الساحة الخارجية (والحلق بالموسى أفضل أو التقصير من جميع الرأس)، أما المرأة فتبقى في موضعٍ ساتر هادئ بعيداً عن محال الحلاقة وتقصّر قدر أنملة (١–٢ سم) من أطراف شعرها.',
    detailEn:
      'Face the Kaaba at Marwah reciting the dhikr three times, then complete Tahallul: men visit the exterior plaza barber shop (full shaving is best or even trimming across the head), while women remain in a private modest area away from barber shops and trim a fingertip length (~1–2 cm) from the hair ends.',
    duaAr:
      'اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ.',
    duaEn:
      '"Allahu Akbar (3x). There is no god worthy of worship except Allah alone... He fulfilled His promise, gave victory to His servant, and defeated the confederates alone." (3 times)',
  },
];

export interface KaabaInteriorHotspot {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  position: [number, number, number];
}

export const KAABA_INTERIOR_HOTSPOTS: KaabaInteriorHotspot[] = [
  {
    id: 'interior-columns',
    titleAr: 'الأعمدة الخشبية الثلاثة',
    titleEn: 'The Three Teak Columns',
    subtitleAr: 'حاملة سقف الكعبة المشرفة',
    subtitleEn: 'Central structural columns of the Kaaba',
    descriptionAr:
      'ثلاثة أعمدة أسطوانية من خشب الساج البورمي تتوسط الكعبة على صف مستقيم، تزينها قواعد خشبية محفورة ومخددات سفلية وأطواق وتيجان مذهّبة، ويعود أصل وضعها إلى الصحابي عبد الله بن الزبير رضي الله عنهما وجُدِّدت في عهد الملك فهد.',
    descriptionEn:
      'Three monumental Burmese teakwood columns standing in a straight line down the center of the Kaaba on carved pedestals with fluted bases and gilded collars, originally placed by Abdullah ibn al-Zubayr (RA).',
    position: [0, 3.25, 0],
  },
  {
    id: 'interior-qandils',
    titleAr: 'القناديل والبواخر المعلقة',
    titleEn: 'Hanging Qandils & Historic Vessels',
    subtitleAr: 'هدايا الملوك والسلاطين عبر العصور',
    subtitleEn: 'Antique gold, silver & copper vessels',
    descriptionAr:
      'مجموعة من البواخر والأواني والقناديل الأثرية المصنوعة من النحاس والفضة والذهب المزخرفة بآيات قرآنية، معلقة على حامل معدني يمتد بين الأعمدة الثلاثة عبر العصور.',
    descriptionEn:
      'Antique copper, silver, and gold censers, ewers, and lanterns engraved with Quranic verses, suspended along the horizontal bar spanning the three teak columns.',
    position: [0, 6.25, -1.65],
  },
  {
    id: 'interior-chest',
    titleAr: 'صندوق الطيب والبخور',
    titleEn: 'Incense & Perfume Chest',
    subtitleAr: 'خزانة العطور النادرة والأواني',
    subtitleEn: 'Octagonal marble-topped fragrance chest',
    descriptionAr:
      'صندوق رخامي أبيض مثمّن الزوايا يعلوه رخام أخضر ومبخرة نحاسية وقوارير الطيب والبخور والعود والمسك التي تُطيَّب وتُبخَّر بها الكعبة المشرفة من الداخل.',
    descriptionEn:
      'The signature white chamfered chest with a dark-green marble top holding rare oud, musk, incense bowls, and perfume flasks used to fragrance the interior of the Sacred House.',
    position: [0.55, 1.38, 1.62],
  },
  {
    id: 'interior-prophet-prayer',
    titleAr: 'موضع صلاة النبي ﷺ',
    titleEn: 'Prophet’s ﷺ Prayer Spot',
    subtitleAr: 'البلاطة الرخامية الخضراء مقابل الباب',
    subtitleEn: 'Rounded green marble slab opposite the Door',
    descriptionAr:
      'بلاطة رخامية مميزة ذات طرف مقوّس ولون أخضر فاتح على أرضية الكعبة المقابلة للباب، تُشير إلى الموضع الذي صلى فيه النبي محمد ﷺ داخل البيت الحرام يوم فتح مكة.',
    descriptionEn:
      'A distinctive rounded pale-green marble floor slab opposite the Kaaba door along the western wall, marking the spot where Prophet Muhammad ﷺ prayed on the Conquest of Makkah.',
    position: [-4.85, 0.45, -0.55],
  },
  {
    id: 'interior-bab-tawbah',
    titleAr: 'باب التوبة والأحجار المنقوشة',
    titleEn: 'Bab al-Tawbah & Commemorative Stones',
    subtitleAr: 'الركن الشامي — مدخل سطح الكعبة',
    subtitleEn: 'Shami corner — Stairwell door & tablets',
    descriptionAr:
      'باب التوبة المذهّب بمزلاجه الأفقي وشمسيتيه في الركن الشامي يؤدي إلى سطح الكعبة المشرفة، وتجاوره على الجدران عشرة أحجار ولوحات رخامية منقوشة بأسماء الخلفاء والملوك الذين عمّروا الكعبة.',
    descriptionEn:
      'The gilded Bab al-Tawbah with its twin sunburst medallions and horizontal latch leading to the Kaaba roof, flanked across the walls by 10 carved tablets naming rulers who restored the Kaaba.',
    position: [-2.72, 1.85, -6.1],
  },
  {
    id: 'interior-kiswah',
    titleAr: 'الكسوة الداخلية',
    titleEn: 'Interior Emerald Silk Kiswah',
    subtitleAr: 'الستارة الخضراء والسقف',
    subtitleEn: 'Emerald chevron silk & calligraphy',
    descriptionAr:
      'كسوة من الحرير الأخضر المنقوش تغطي النصف العلوي من الجدران الأربعة والسقف، مطرزة بعبارات التوحيد والتسبيح: «لا إله إلا الله محمد رسول الله» و«يا حنّان يا منّان».',
    descriptionEn:
      'Woven emerald-green chevron silk drapery covering the upper walls and ceiling, embroidered with delicate bands and medallions bearing the Shahadah and praises of Allah.',
    position: [-5.15, 6.4, 1.9],
  },
];


