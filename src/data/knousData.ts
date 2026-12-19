import {PaymentReceipt, SafetyReport, UserProfile} from '../types/knous';

export const IMAGES = {
  heroSkyline: '/src/assets/images/hero_austin_skyline_1797417967483.jpg',
  cafeTalk: '/src/assets/images/moment_cafe_talk_1797417968022.jpg',
  parkWalk: '/src/assets/images/moment_park_walk_1797417967587.jpg',
  creativeTable: '/src/assets/images/moment_creative_table_1797417967716.jpg',
  bookClub: '/src/assets/images/moment_book_club_1797417967869.jpg',
  groupLakeside: '/src/assets/images/group_lakeside_trail_1797417969276.jpg',
};

export const KNOUS_CONTACT = {
  email: 'knous074@gmail.com',
  phoneRaw: '9826348566',
  phoneDisplay: '+91 9826348566',
  telHref: 'tel:+919826348566',
  whatsappNumber: '919826348566',
  whatsappUrl:
    'https://wa.me/919826348566?text=Hi%20KnoUs%20Team%2C%20I%20would%20like%20to%20connect%20with%20you.',
};

export const LAUNCH_CITIES = [
  'Austin, Texas',
  'New York, NY',
  'San Francisco, CA',
  'Chicago, IL',
  'Seattle, WA',
  'London, UK',
  'Bengaluru, India',
  'Mumbai, India',
  'Delhi NCR, India',
];

export const MEETUP_SLOTS = [
  {
    id: 'Sat 10:30 AM · Morning Coffee & Walk',
    en: 'Saturday 10:30 AM · Morning Coffee & Walk',
    hi: 'शनिवार सुबह १०:३० · कॉफ़ी और वॉक',
  },
  {
    id: 'Wed 7:00 PM · Midweek Public Table',
    en: 'Wednesday 7:00 PM · Midweek Public Table',
    hi: 'बुधवार शाम ७:०० · मिडवीक पब्लिक टेबल',
  },
  {
    id: 'Sun 3:00 PM · Afternoon Games & Books',
    en: 'Sunday 3:00 PM · Afternoon Games & Books',
    hi: 'रविवार दोपहर ३:०० · गेम्स और किताबें',
  },
  {
    id: 'Any Weekend Slot',
    en: 'Flexible · Any Weekend Slot',
    hi: 'सप्ताहांत में कोई भी समय',
  },
];

export const MOMENTS_CARDS = [
  {
    id: 'talk',
    index: '01 / Talk',
    title: 'Make time for a conversation',
    caption: 'Meet over morning coffee at a sunlit neighborhood cafe.',
    image: IMAGES.cafeTalk,
    interestTag: 'Conversation',
  },
  {
    id: 'walk',
    index: '02 / Walk',
    title: 'Take a walk together',
    caption: 'Join a small Saturday trail walk around the waterfront.',
    image: IMAGES.parkWalk,
    interestTag: 'Walking',
  },
  {
    id: 'create',
    index: '03 / Create',
    title: 'Share an afternoon of making',
    caption: 'Gather around a public studio table for board games or crafts.',
    image: IMAGES.creativeTable,
    interestTag: 'Arts & Crafts',
  },
  {
    id: 'explore',
    index: '04 / Explore',
    title: 'Find books and quiet company',
    caption: 'Browse independent bookstores and public reading lounges.',
    image: IMAGES.bookClub,
    interestTag: 'Reading',
  },
];

export const INTEREST_OPTIONS = [
  {id: 'Music', en: 'Music', hi: 'संगीत'},
  {id: 'Films', en: 'Films', hi: 'चलचित्र'},
  {id: 'Sports', en: 'Sports', hi: 'खेलकूद'},
  {id: 'Travel', en: 'Travel', hi: 'यात्रा'},
  {id: 'Food & Cooking', en: 'Food & Cooking', hi: 'खाना बनाना'},
  {id: 'Arts & Crafts', en: 'Arts & Crafts', hi: 'कला'},
  {id: 'Technology', en: 'Technology', hi: 'तकनीक'},
  {id: 'Business', en: 'Business', hi: 'व्यवसाय'},
  {id: 'Reading', en: 'Reading', hi: 'किताबें'},
  {id: 'Nature', en: 'Nature', hi: 'प्रकृति'},
  {id: 'Walking', en: 'Walking', hi: 'घूमना'},
  {id: 'Board Games', en: 'Board Games', hi: 'खेल खेलना'},
  {id: 'Conversation', en: 'Conversation', hi: 'बातचीत'},
  {id: 'Study & Learning', en: 'Study & Learning', hi: 'पढ़ाई'},
];

export const VIBE_QUESTIONS = [
  {
    id: 'energy',
    promptEn: 'What social pace feels most comfortable?',
    promptHi: 'आपको किस तरह की बातचीत की ऊर्जा ज़्यादा पसंद है?',
    options: [
      {id: 'Calm & Deep', en: 'Calm & Deep Conversation', hi: 'शांत और गहरी बातचीत'},
      {id: 'Lively & Spontaneous', en: 'Lively & Spontaneous', hi: 'ऊर्जावान और सहज'},
    ],
  },
  {
    id: 'style',
    promptEn: 'In a 5-person group, how do you naturally participate?',
    promptHi: '५ लोगों के समूह में आप कैसे जुड़ते हैं?',
    options: [
      {id: 'Thoughtful Listener', en: 'Thoughtful Listener', hi: 'ध्यान से सुनने वाले'},
      {id: 'Balanced Contributor', en: 'Balanced Talker & Listener', hi: 'संतुलित भागीदार'},
      {id: 'Storyteller', en: 'Warm Conversation Starter', hi: 'बातचीत शुरू करने वाले'},
    ],
  },
  {
    id: 'timing',
    promptEn: 'Ideal weekend meetup rhythm?',
    promptHi: 'सप्ताहांत में मिलने का पसंदीदा समय?',
    options: [
      {id: 'Morning Coffee & Walks', en: 'Morning Coffee & Walks', hi: 'सुबह की कॉफ़ी और वॉक'},
      {id: 'Afternoon Games & Culture', en: 'Afternoon Games & Books', hi: 'दोपहर के खेल और किताबें'},
    ],
  },
  {
    id: 'tone',
    promptEn: 'What tone helps you feel relaxed around new people?',
    promptHi: 'नए लोगों के साथ किस माहौल में आप सहज महसूस करते हैं?',
    options: [
      {id: 'Warm & Thoughtful', en: 'Warm & Thoughtful', hi: 'सौम्य और विचारशील'},
      {id: 'Playful & Witty', en: 'Playful & Lighthearted', hi: 'हल्का-फुल्का और मज़ेदार'},
    ],
  },
];

export const ICEBREAKER_CARDS = [
  {
    category: 'Light & Fun',
    prompt: 'What is a small weekend ritual in your city that you never get tired of?',
  },
  {
    category: 'Shared Hobbies',
    prompt: 'If our group planned a completely free Saturday afternoon together, what should we try?',
  },
  {
    category: 'Stories',
    prompt: 'What is a book, film, or album you recommended to a friend this year?',
  },
  {
    category: 'Deeper Connection',
    prompt: 'Outside of work, what is one skill or curiosity you want to explore more in 2027?',
  },
  {
    category: 'Local Spots',
    prompt: 'Which quiet park, bakery, or public library corner in town feels like a hidden gem?',
  },
  {
    category: 'Warm-Up',
    prompt: 'Are you more of a morning coffee walker or an afternoon board-game strategist?',
  },
];

export const PUBLIC_VENUE_CATEGORIES = [
  {id: 'Cafe', en: 'Public Cafe', hi: 'कैफे', examples: 'Neighborhood coffee house, bakery patio'},
  {id: 'Park', en: 'Public Park', hi: 'पार्क', examples: 'Lakeside trailhead, botanical garden'},
  {id: 'Library', en: 'Public Library', hi: 'पुस्तकालय', examples: 'Central reading lounge, community study hall'},
  {id: 'Mall', en: 'Shopping Mall', hi: 'मॉल', examples: 'Atrium courtyard, public food hall'},
  {id: 'Activity', en: 'Public Activity Venue', hi: 'सार्वजनिक गतिविधि स्थल', examples: 'Board game cafe, bowling alley, museum lobby'},
];

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Aarav',
  dob: '1997-06-14',
  gender: 'Male',
  city: 'Austin, Texas',
  language: 'English / Hindi',
  avatarUrl: '',
  galleryPhotos: [],
  bioQuote: '',
  quotePublished: false,
  interests: ['Walking', 'Conversation', 'Reading', 'Films'],
  vibeTags: ['Calm & Deep', 'Balanced Contributor', 'Morning Coffee & Walks', 'Warm & Thoughtful'],
  selectedSlot: 'Sat 10:30 AM · Morning Coffee & Walk',
  customInterest: '',
  agePreference: '±6 years',
  distanceKm: 10,
  groupMode: 'mixed',
  locationGranted: true,
  areaLabel: 'Downtown & Lady Bird Lake (approx. 5 km radius)',
  approxLat: 30.27,
  approxLng: -97.74,
  verified: false,
  verificationPaid: false,
  verificationMethod: 'Passport',
  verificationCountry: 'United States',
  verificationSessionId: '',
  livenessChecked: false,
  reliabilityScore: 100,
  meetupsAttended: 0,
  noShowCount: 0,
  isCityHost: false,
  referredByCode: '',
  membershipPlan: 'free_first',
  nextBillingDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }),
  membershipCancelled: false,
  dodoSubscriptionId: '',
  dodoLastSessionId: '',
  singlePassCredits: 0,
  singlePassRefundable: false,
  monthlyMeetupsUsed: 0,
  monthlyMeetupLimit: 3,
  lastPaymentId: '',
  lastPaymentPlan: '',
  refundedAmountLabel: '',
  showUpStreak: 0,
  vibeCompliments: [],
  blockedMemberIds: [],
  leftGroup: false,
  accountStatus: 'active',
  activeGroupId: '',
};

export const CLUB_TOPICS = [
  'Morning Coffee & Walk',
  'Bookworms Circle',
  'Board Games Strategy',
  'Tech & Builders Tea',
  'Weekend Trail Walkers',
  'Film & Indie Cinema',
];

export const STARTER_CLUB_TEMPLATES = [
  {
    id: 'club_austin_coffee_walk',
    title: 'Lady Bird Lake Morning Coffee & Walk',
    topic: 'Morning Coffee & Walk',
    description:
      'A 4-week recurring Sunday morning circle: grab coffee at a public lakeside patio, then enjoy an easy 45-minute waterfront walk.',
    city: 'Austin, Texas',
    scheduleLabel: 'Sundays · 10:00 AM · 4-Week Circle',
    groupMode: 'mixed' as const,
    weekNumber: 1,
    totalWeeks: 4,
    hostUid: 'seed_maya_austin',
    hostName: 'Maya',
  },
  {
    id: 'club_austin_books_women',
    title: 'East Austin Quiet Bookworms Circle',
    topic: 'Bookworms Circle',
    description:
      'Four relaxed Saturday afternoons exploring independent bookstores and sharing one favorite chapter over tea.',
    city: 'Austin, Texas',
    scheduleLabel: 'Saturdays · 3:30 PM · Women-Only Circle',
    groupMode: 'women_only' as const,
    weekNumber: 1,
    totalWeeks: 4,
    hostUid: 'seed_elena_austin',
    hostName: 'Elena',
  },
  {
    id: 'club_bengaluru_builders_tea',
    title: 'Indiranagar Builders & Curiosity Chai',
    topic: 'Tech & Builders Tea',
    description:
      'Small 4-week peer circle for engineers, designers, and founders to build real friendships outside work over filter coffee and chai.',
    city: 'Bengaluru, India',
    scheduleLabel: 'Saturdays · 11:00 AM · 4-Week Circle',
    groupMode: 'mixed' as const,
    weekNumber: 1,
    totalWeeks: 4,
    hostUid: 'seed_rohan_austin',
    hostName: 'Rohan',
  },
  {
    id: 'club_board_games_strategy',
    title: 'Sunday Public Table Board Gamers',
    topic: 'Board Games Strategy',
    description:
      'Meet the same 6–10 people for four consecutive Sundays at public board-game cafes. Friendly, rule-taught, beginner-safe tables.',
    city: 'Austin, Texas',
    scheduleLabel: 'Sundays · 4:00 PM · 4-Week Circle',
    groupMode: 'mixed' as const,
    weekNumber: 2,
    totalWeeks: 4,
    hostUid: 'seed_devon_austin',
    hostName: 'Devon',
  },
];

export const STARTER_PARTNER_PERKS = [
  {
    id: 'perk_austin_mozarts',
    name: 'Mozart’s Coffee Roasters',
    category: 'Cafe',
    city: 'Austin, Texas',
    areaHint: 'Lake Austin Blvd · Lakeside Public Patio',
    perkTitle: '10% Off Morning Group Table Coffee',
    perkDetails: 'Show your verified KnoUs Member Pass at the counter for weekday morning & Sunday group meetups. KnoUs never books tables.',
    passCodePrefix: 'KNOUS-ATX-MOZ',
    mapUrl: 'https://www.openstreetmap.org/?mlat=30.295&mlon=-97.784#map=16/30.295/-97.784',
  },
  {
    id: 'perk_austin_emerald',
    name: 'Emerald Tavern Games & Cafe',
    category: 'Activity',
    city: 'Austin, Texas',
    areaHint: 'Burnet Rd · Public Board Game Hall',
    perkTitle: 'Complimentary Library Game Access for 4–6 Group',
    perkDetails: 'Verified KnoUs groups get complimentary board game library pass on Sunday afternoons (subject to walk-in seating).',
    passCodePrefix: 'KNOUS-ATX-GEM',
    mapUrl: 'https://www.openstreetmap.org/?mlat=30.371&mlon=-97.728#map=16/30.371/-97.728',
  },
  {
    id: 'perk_bengaluru_thirdwave',
    name: 'Third Wave Coffee · Indiranagar 100ft',
    category: 'Cafe',
    city: 'Bengaluru, India',
    areaHint: '100 Feet Road, Indiranagar · Public Cafe Seating',
    perkTitle: 'Free Size Upgrade on First Beverage',
    perkDetails: 'Present your in-person KnoUs Member Pass code with your matched circle on Saturday mornings. No reservations managed by KnoUs.',
    passCodePrefix: 'KNOUS-BLR-3RD',
    mapUrl: 'https://www.openstreetmap.org/?mlat=12.971&mlon=77.641#map=16/12.971/77.641',
  },
  {
    id: 'perk_nyc_bryant_kiosk',
    name: 'Bryant Park Reading Room & Cafe',
    category: 'Park',
    city: 'New York, NY',
    areaHint: 'Midtown Manhattan · Public Lawn & Reading Carts',
    perkTitle: 'Verified Community Picnic & Book Swap Spot',
    perkDetails: 'Open public seating with free outdoor reading access. Propose this spot directly in your 48h group vote.',
    passCodePrefix: 'KNOUS-NYC-BRY',
    mapUrl: 'https://www.openstreetmap.org/?mlat=40.7536&mlon=-73.9832#map=17/40.7536/-73.9832',
  },
];

export const INITIAL_RECEIPTS: PaymentReceipt[] = [
  {
    id: 'rcpt-100',
    date: new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    label: 'First Verified Group Meetup',
    amount: '$0.00',
    status: 'Complimentary',
    note: 'Included free for newly verified KnoUs members',
  },
];

export const INITIAL_ADMIN_REPORTS: SafetyReport[] = [];

export const HELP_TOPICS = [
  {
    title: 'Why is there a $2.99 Identity & Safety Verification Fee?',
    body: 'This one-time, non-refundable fee covers third-party identity verification and supports safety screening for the KnoUs verified community. Unlike wallet systems, there is no stored credit balance or withdrawal complexity.',
  },
  {
    title: 'How does the 48-hour group room work?',
    body: 'Once 5–6 members are matched, a dedicated chat room opens for 48 hours so everyone can break the ice with Icebreaker Cards, discover real nearby public venues, vote democratically, and export the invite to their calendar. KnoUs does not book tables or reserve venues.',
  },
  {
    title: 'What makes KnoUs different from dating apps?',
    body: 'KnoUs is strictly platonic and community-focused. Groups are 5–6 people centered on shared hobbies and vibe compatibility, public venues are mandatory for first meetups, and no individual receives public popularity scores.',
  },
  {
    title: 'How do I delete my account and personal data?',
    body: 'Open Profile -> Privacy Center -> Delete My Account. You can download a full copy of your data first, followed by a clear two-step permanent deletion confirmation.',
  },
];
