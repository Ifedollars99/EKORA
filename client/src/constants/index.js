export const NIGERIAN_STATES = {
  Abia: ['Umuahia', 'Aba', 'Ohafia', 'Arochukwu', 'Bende'],
  Adamawa: ['Yola', 'Mubi', 'Numan', 'Jimeta', 'Ganye'],
  'Akwa Ibom': ['Uyo', 'Ikot Ekpene', 'Eket', 'Oron', 'Abak'],
  Anambra: ['Awka', 'Onitsha', 'Nnewi', 'Ekwulobia', 'Aguata'],
  Bauchi: ['Bauchi', 'Azare', 'Misau', 'Jamaare', 'Tafawa Balewa'],
  Bayelsa: ['Yenagoa', 'Ogbia', 'Sagbama', 'Nembe', 'Brass'],
  Benue: ['Makurdi', 'Gboko', 'Otukpo', 'Katsina-Ala', 'Vandeikya'],
  Borno: ['Maiduguri', 'Biu', 'Damaturu', 'Dikwa', 'Gwoza'],
  'Cross River': ['Calabar', 'Ugep', 'Ogoja', 'Ikom', 'Obudu'],
  Delta: ['Asaba', 'Warri', 'Effurun', 'Sapele', 'Ughelli'],
  Ebonyi: ['Abakaliki', 'Afikpo', 'Onueke', 'Ishieke', 'Ezzamgbo'],
  Edo: ['Benin City', 'Auchi', 'Ekpoma', 'Uromi', 'Igarra'],
  Ekiti: ['Ado-Ekiti', 'Ikere-Ekiti', 'Ijesha-Isu', 'Omuo-Ekiti', 'Ikole-Ekiti'],
  Enugu: ['Enugu', 'Nsukka', 'Awgu', 'Oji River', 'Udi'],
  'FCT - Abuja': ['Abuja', 'Gwagwalada', 'Kuje', 'Bwari', 'Lugbe'],
  Gombe: ['Gombe', 'Kaltungo', 'Billiri', 'Dukku', 'Bajoga'],
  Imo: ['Owerri', 'Orlu', 'Mbaise', 'Okigwe', 'Oguta'],
  Jigawa: ['Dutse', 'Hadejia', 'Gumel', 'Birnin Kudu', 'Kazaure'],
  Kaduna: ['Kaduna', 'Zaria', 'Kafanchan', 'Kagoro', 'Saminaka'],
  Kano: ['Kano', 'Sabon Gari', 'Wudil', 'Gwarzo', 'Rano'],
  Katsina: ['Katsina', 'Daura', 'Funtua', 'Malumfashi', 'Kankia'],
  Kebbi: ['Birnin Kebbi', 'Argungu', 'Yauri', 'Zuru', 'Jega'],
  Kogi: ['Lokoja', 'Okene', 'Idah', 'Kabba', 'Ankpa'],
  Kwara: ['Ilorin', 'Offa', 'Omu-Aran', 'Jebba', 'Pategi'],
  Lagos: ['Lekki', 'Ikeja', 'Victoria Island', 'Yaba', 'Surulere', 'Ajah', 'Ikoyi', 'Festac', 'Ikorodu'],
  Nasarawa: ['Lafia', 'Keffi', 'Akwanga', 'Karu', 'Nasarawa'],
  Niger: ['Minna', 'Suleja', 'Bida', 'Kontagora', 'Lapai'],
  Ogun: ['Abeokuta', 'Sagamu', 'Ijebu-Ode', 'Ota', 'Ilaro'],
  Ondo: ['Akure', 'Ondo City', 'Owo', 'Ikare', 'Okitipupa'],
  Osun: ['Osogbo', 'Ile-Ife', 'Ilesa', 'Ede', 'Ikire'],
  Oyo: ['Ibadan', 'Oyo', 'Ogbomoso', 'Iseyin', 'Saki'],
  Plateau: ['Jos', 'Bukuru', 'Barkin Ladi', 'Pankshin', 'Shendam'],
  Rivers: ['Port Harcourt', 'Bonny', 'Eleme', 'Okrika', 'Degema'],
  Sokoto: ['Sokoto', 'Tambuwal', 'Illela', 'Gwadabawa', 'Bodinga'],
  Taraba: ['Jalingo', 'Wukari', 'Bali', 'Serti', 'Takum'],
  Yobe: ['Damaturu', 'Potiskum', 'Gashua', 'Nguru', 'Geidam'],
  Zamfara: ['Gusau', 'Kaura Namoda', 'Talata Mafara', 'Anka', 'Zurmi'],
};

export const STATE_NAMES = Object.keys(NIGERIAN_STATES);
export const CITY_OPTIONS = Object.values(NIGERIAN_STATES).flat();

export const INTERESTS = [
  'Afrobeats',
  'Cooking',
  'Travel',
  'Faith',
  'Movies',
  'Reading',
  'Fitness',
  'Football',
  'Photography',
  'Art & Design',
  'Fashion',
  'Entrepreneurship',
  'Volunteering',
  'Nature',
  'Gaming',
  'Dancing',
  'Food & Dining',
  'Technology',
  'Family',
  'Music',
  'Writing',
  'Sports',
];

export const EDUCATION_LEVELS = [
  { value: 'secondary', label: 'Secondary school' },
  { value: 'diploma', label: 'Diploma / NCE' },
  { value: 'bachelors', label: "Bachelor's degree" },
  { value: 'masters', label: "Master's degree" },
  { value: 'doctorate', label: 'Doctorate' },
  { value: 'other', label: 'Other' },
];

export const RELIGIONS = [
  { value: 'christianity', label: 'Christianity' },
  { value: 'islam', label: 'Islam' },
  { value: 'traditional', label: 'Traditional beliefs' },
  { value: 'other', label: 'Other' },
  { value: 'prefer-not-say', label: 'Prefer not to say' },
];

export const MARITAL_STATUSES = [
  { value: 'single', label: 'Single' },
  { value: 'divorced', label: 'Divorced' },
  { value: 'widowed', label: 'Widowed' },
  { value: 'separated', label: 'Separated' },
];

export const INTENTIONS = [
  {
    value: 'marriage',
    label: 'Marriage',
    short: 'Ready for marriage',
    description: 'You are dating with a clear view towards marriage.',
    icon: 'Gem',
  },
  {
    value: 'long-term',
    label: 'Long-term relationship',
    short: 'Long-term relationship',
    description: 'You want commitment and are building towards something lasting.',
    icon: 'HeartHandshake',
  },
  {
    value: 'serious-dating',
    label: 'Serious dating',
    short: 'Serious dating',
    description: 'You are intentional about dating and taking time to know someone.',
    icon: 'Coffee',
  },
  {
    value: 'friendship',
    label: 'Meaningful friendship',
    short: 'Meaningful friendship',
    description: 'You are open to a genuine connection that may grow naturally.',
    icon: 'Users',
  },
  {
    value: 'hookup',
    label: 'Hookup',
    short: 'Hookup',
    description: 'You are open to something casual, with honesty and clear expectations.',
    icon: 'Flame',
  },
];

export const GENDERS = [
  { value: 'man', label: 'Man' },
  { value: 'woman', label: 'Woman' },
];

export const PREFERENCE_GENDERS = [
  { value: 'men', label: 'Men' },
  { value: 'women', label: 'Women' },
  { value: 'everyone', label: 'Everyone' },
];

export const LIFESTYLE = {
  smoking: ['never', 'socially', 'regularly', 'prefer-not-say'],
  drinking: ['never', 'socially', 'regularly', 'prefer-not-say'],
  exercise: ['rarely', 'sometimes', 'regularly', 'daily'],
  children: ['no-children', 'want-children', 'open-to-children', 'have-children', 'prefer-not-say'],
  diet: ['any', 'vegetarian', 'vegan', 'halal', 'pescatarian'],
};

export const LIFESTYLE_LABELS = {
  smoking: {
    never: 'Never smokes',
    socially: 'Smokes socially',
    regularly: 'Smokes regularly',
    'prefer-not-say': 'Smoking: private',
  },
  drinking: {
    never: 'Never drinks',
    socially: 'Drinks socially',
    regularly: 'Drinks regularly',
    'prefer-not-say': 'Drinking: private',
  },
  exercise: {
    rarely: 'Exercises rarely',
    sometimes: 'Exercises sometimes',
    regularly: 'Exercises regularly',
    daily: 'Exercises daily',
  },
  children: {
    'no-children': 'No children',
    'want-children': 'Wants children',
    'open-to-children': 'Open to children',
    'have-children': 'Has children',
    'prefer-not-say': 'Children: private',
  },
  diet: {
    any: 'No particular diet',
    vegetarian: 'Vegetarian',
    vegan: 'Vegan',
    halal: 'Halal',
    pescatarian: 'Pescatarian',
  },
};

export const LIFESTYLE_QUESTIONS = {
  smoking: 'Do you smoke?',
  drinking: 'Do you drink?',
  exercise: 'How often do you exercise?',
  children: 'Children',
  diet: 'Diet',
};

export const REPORT_REASONS = [
  { value: 'fake-profile', label: 'Fake profile or catfishing', description: 'Photos or identity appear to belong to someone else.' },
  { value: 'inappropriate-photos', label: 'Inappropriate photos', description: 'Nudity, violence or images that break our guidelines.' },
  { value: 'harassment', label: 'Harassment or abusive behaviour', description: 'Threats, insults or unwanted contact.' },
  { value: 'spam', label: 'Spam or advertising', description: 'Promotions, links or repeated unwanted messages.' },
  { value: 'scam', label: 'Financial scam or fraud', description: 'Requests for money, bank details or crypto.' },
  { value: 'underage', label: 'Suspected underage user', description: 'Someone who appears to be under 18.' },
  { value: 'other', label: 'Something else', description: 'Another safety concern you want reviewed.' },
];

export const COMMUNITY_CATEGORIES = [
  { value: 'faith', label: 'Faith & spirituality', short: 'Faith', icon: 'Sparkles' },
  { value: 'career', label: 'Career & purpose', short: 'Career', icon: 'Briefcase' },
  { value: 'technology', label: 'Technology', short: 'Technology', icon: 'Cpu' },
  { value: 'entrepreneurship', label: 'Entrepreneurship', short: 'Business', icon: 'Rocket' },
  { value: 'wellness', label: 'Wellness', short: 'Wellness', icon: 'HeartPulse' },
  { value: 'culture', label: 'Culture & community', short: 'Culture', icon: 'Globe2' },
  { value: 'music', label: 'Music', short: 'Music', icon: 'Music2' },
  { value: 'food-dining', label: 'Food & dining', short: 'Food', icon: 'UtensilsCrossed' },
  { value: 'books', label: 'Books & ideas', short: 'Books', icon: 'BookOpen' },
  { value: 'travel', label: 'Travel', short: 'Travel', icon: 'Plane' },
  { value: 'fitness', label: 'Fitness', short: 'Fitness', icon: 'Dumbbell' },
  { value: 'arts-design', label: 'Arts & design', short: 'Arts', icon: 'Palette' },
];

export const COMMUNITY_ROLES = [
  { value: 'owner', label: 'Owner', tone: 'gold' },
  { value: 'admin', label: 'Administrator', tone: 'royal' },
  { value: 'moderator', label: 'Moderator', tone: 'success' },
  { value: 'member', label: 'Member', tone: 'neutral' },
];

export const COMMUNITY_VISIBILITIES = [
  {
    value: 'public',
    label: 'Public',
    description: 'Anyone can find and join. The conversation stays inside the community.',
  },
  {
    value: 'private',
    label: 'Private',
    description: 'Anyone can find it, but the door is opened by invitation or approval.',
  },
];

export const COMMUNITY_STREAK_ACTIVITY_TYPES = [
  {
    value: 'check_in',
    label: 'Daily check-in',
    description: 'Members tap in once a day.',
  },
  {
    value: 'discussion',
    label: 'Discussion activity',
    description: 'A text message in the community chat.',
  },
  {
    value: 'photo_challenge',
    label: 'Group photo challenge',
    description: 'A photo shared in the community chat.',
  },
  {
    value: 'group_challenge',
    label: 'Group challenge',
    description: 'Members mark the daily challenge complete.',
  },
  {
    value: 'appreciation',
    label: 'Appreciation',
    description: 'One thank-you sent to another member each day.',
  },
];

export const COMMUNITY_STREAK_THRESHOLD_TYPES = [
  { value: 'percent', label: 'Percentage of members' },
  { value: 'count', label: 'Minimum member count' },
];

export const COMMUNITY_STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 180, 365];

export const COMMUNITY_STREAK_STATUS_LABELS = {
  active: 'Safe today',
  at_risk: 'Needs participation',
  pending: 'In progress',
  expired: 'Start again',
  paused: 'Paused',
  none: 'Not started',
};

export function communityStreakActivityLabel(value, fallback = 'Activity') {
  return COMMUNITY_STREAK_ACTIVITY_TYPES.find((type) => type.value === value)?.label || fallback;
}

export function communityCategoryLabel(value, fallback = 'Community') {
  return COMMUNITY_CATEGORIES.find((category) => category.value === value)?.label || fallback;
}

export function communityRoleLabel(value, fallback = 'Member') {
  return COMMUNITY_ROLES.find((role) => role.value === value)?.label || fallback;
}

export const MEMBERSHIP_PLANS = {
  free: {
    key: 'free',
    name: 'EKORA Free',
    priceNgn: 0,
    interval: null,
    tagline: 'A meaningful start',
    description: 'Everything you need to meet someone intentionally, with safety built in.',
    features: [
      'Curated daily matches',
      'Unlimited likes and passes',
      'Send up to 5 messages per day',
      'Basic discovery filters',
      'Safety, blocking and reporting',
    ],
    messagesPerDay: 5,
    boostsPerMonth: 0,
  },
  gold: {
    key: 'gold',
    name: 'EKORA Gold',
    priceNgn: 7500,
    interval: 'month',
    tagline: 'For the intentional dater',
    description: 'More ways to be seen and to start the conversations that matter.',
    features: [
      'Everything in Free',
      'Advanced discovery filters',
      'Unlimited messaging with matches',
      '1 profile boost each month',
      'Gold badge on your profile',
      'Priority in compatible discovery',
    ],
    messagesPerDay: null,
    boostsPerMonth: 1,
  },
  premium: {
    key: 'premium',
    name: 'EKORA Premium',
    priceNgn: 15000,
    interval: 'month',
    tagline: 'The complete EKORA experience',
    description: 'The fullest expression of EKORA, for members who want every advantage.',
    features: [
      'Everything in Gold',
      'Unlimited messaging with matches',
      '2 profile boosts each month',
      'See everyone who liked you first',
      'Premium badge and priority visibility',
      'Early access to new matchmaking tools',
    ],
    messagesPerDay: null,
    boostsPerMonth: 2,
  },
};

export const PLAN_ORDER = ['free', 'gold', 'premium'];

export const REPORT_STATUSES = [
  { value: 'pending', label: 'Pending review', tone: 'warning' },
  { value: 'reviewing', label: 'Under review', tone: 'royal' },
  { value: 'resolved', label: 'Resolved', tone: 'success' },
  { value: 'dismissed', label: 'Dismissed', tone: 'neutral' },
];

export const ACCOUNT_STATUSES = [
  { value: 'active', label: 'Active', tone: 'success' },
  { value: 'suspended', label: 'Suspended', tone: 'warning' },
  { value: 'banned', label: 'Banned', tone: 'danger' },
  { value: 'deleted', label: 'Deleted', tone: 'neutral' },
];

export const NOTIFICATION_META = {
  like: { label: 'Like', icon: 'Heart', tone: 'rose' },
  match: { label: 'Match', icon: 'Sparkles', tone: 'royal' },
  message: { label: 'Message', icon: 'MessageCircle', tone: 'royal' },
  verification: { label: 'Verification', icon: 'BadgeCheck', tone: 'success' },
  moderation: { label: 'Account notice', icon: 'ShieldAlert', tone: 'warning' },
  community: { label: 'Community', icon: 'UsersRound', tone: 'gold' },
  streak: { label: 'Streak', icon: 'Flame', tone: 'gold' },
  system: { label: 'EKORA', icon: 'Bell', tone: 'neutral' },
};

export function labelFor(options, value, fallback = '—') {
  return options.find((option) => option.value === value)?.label || fallback;
}

export const educationLabel = (value) => labelFor(EDUCATION_LEVELS, value);
export const religionLabel = (value) => labelFor(RELIGIONS, value);
export const maritalLabel = (value) => labelFor(MARITAL_STATUSES, value);
export const intentionLabel = (value) => labelFor(INTENTIONS, value);
export const intentionLabels = (values = []) => {
  const list = (Array.isArray(values) ? values : [values]).filter(Boolean);
  return list.length ? list.map((value) => intentionLabel(value)).join(', ') : '—';
};
export const genderLabel = (value) => labelFor(GENDERS, value);
export const preferenceGenderLabel = (value) => labelFor(PREFERENCE_GENDERS, value);

export const DISCOVERY_FILTER_KEYS = [
  'ageMin',
  'ageMax',
  'state',
  'city',
  'gender',
  'religion',
  'education',
  'intention',
  'interests',
];

export const EMPTY_DISCOVERY_FILTERS = {
  ageMin: '',
  ageMax: '',
  state: '',
  city: '',
  gender: '',
  religion: '',
  education: '',
  intention: '',
  interests: [],
};

export const ADMIN_PAGE_SIZE = 20;
export const MEMBER_PAGE_SIZE = 9;
