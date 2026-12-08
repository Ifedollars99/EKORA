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
export const EDUCATION_VALUES = EDUCATION_LEVELS.map((item) => item.value);

export const RELIGIONS = [
  { value: 'christianity', label: 'Christianity' },
  { value: 'islam', label: 'Islam' },
  { value: 'traditional', label: 'Traditional beliefs' },
  { value: 'other', label: 'Other' },
  { value: 'prefer-not-say', label: 'Prefer not to say' },
];
export const RELIGION_VALUES = RELIGIONS.map((item) => item.value);

export const MARITAL_STATUSES = [
  { value: 'single', label: 'Single' },
  { value: 'divorced', label: 'Divorced' },
  { value: 'widowed', label: 'Widowed' },
  { value: 'separated', label: 'Separated' },
];
export const MARITAL_VALUES = MARITAL_STATUSES.map((item) => item.value);

export const INTENTIONS = [
  { value: 'marriage', label: 'Marriage', short: 'Ready for marriage' },
  { value: 'long-term', label: 'Long-term relationship', short: 'Long-term relationship' },
  { value: 'serious-dating', label: 'Serious dating', short: 'Serious dating' },
  { value: 'friendship', label: 'Meaningful friendship', short: 'Meaningful friendship' },
  { value: 'hookup', label: 'Hookup', short: 'Hookup' },
];
export const INTENTION_VALUES = INTENTIONS.map((item) => item.value);

export const GENDERS = [
  { value: 'man', label: 'Man' },
  { value: 'woman', label: 'Woman' },
];
export const GENDER_VALUES = GENDERS.map((item) => item.value);

export const PREFERENCE_GENDERS = [
  { value: 'men', label: 'Men' },
  { value: 'women', label: 'Women' },
  { value: 'everyone', label: 'Everyone' },
];
export const PREFERENCE_GENDER_VALUES = PREFERENCE_GENDERS.map((item) => item.value);

export const LIFESTYLE = {
  smoking: ['never', 'socially', 'regularly', 'prefer-not-say'],
  drinking: ['never', 'socially', 'regularly', 'prefer-not-say'],
  exercise: ['rarely', 'sometimes', 'regularly', 'daily'],
  children: ['no-children', 'want-children', 'open-to-children', 'have-children', 'prefer-not-say'],
  diet: ['any', 'vegetarian', 'vegan', 'halal', 'pescatarian'],
};

export const REPORT_REASONS = [
  { value: 'fake-profile', label: 'Fake profile or catfishing' },
  { value: 'inappropriate-photos', label: 'Inappropriate photos' },
  { value: 'harassment', label: 'Harassment or abusive behaviour' },
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'scam', label: 'Financial scam or fraud' },
  { value: 'underage', label: 'Suspected underage user' },
  { value: 'other', label: 'Something else' },
];
export const REPORT_REASON_VALUES = REPORT_REASONS.map((item) => item.value);

export const COMMUNITY_CATEGORIES = [
  { value: 'faith', label: 'Faith & spirituality' },
  { value: 'career', label: 'Career & purpose' },
  { value: 'technology', label: 'Technology' },
  { value: 'entrepreneurship', label: 'Entrepreneurship' },
  { value: 'wellness', label: 'Wellness' },
  { value: 'culture', label: 'Culture & community' },
  { value: 'music', label: 'Music' },
  { value: 'food-dining', label: 'Food & dining' },
  { value: 'books', label: 'Books & ideas' },
  { value: 'travel', label: 'Travel' },
  { value: 'fitness', label: 'Fitness' },
  { value: 'arts-design', label: 'Arts & design' },
];
export const COMMUNITY_CATEGORY_VALUES = COMMUNITY_CATEGORIES.map((item) => item.value);

export const COMMUNITY_ROLES = [
  { value: 'owner', label: 'Owner' },
  { value: 'admin', label: 'Administrator' },
  { value: 'moderator', label: 'Moderator' },
  { value: 'member', label: 'Member' },
];
export const COMMUNITY_ROLE_VALUES = COMMUNITY_ROLES.map((item) => item.value);

export const COMMUNITY_VISIBILITIES = [
  { value: 'public', label: 'Public', description: 'Anyone can find and join this community.' },
  {
    value: 'private',
    label: 'Private',
    description: 'Anyone can find it, but members must be approved or invited before they can join.',
  },
];

export const COMMUNITY_STREAK_ACTIVITY_TYPES = [
  {
    value: 'check_in',
    label: 'Daily check-in',
    description: 'Members tap in once a day to say they are present.',
  },
  {
    value: 'discussion',
    label: 'Discussion activity',
    description: 'A text message in the community chat counts for the sender.',
  },
  {
    value: 'photo_challenge',
    label: 'Group photo challenge',
    description: 'A photo shared in the community chat completes the daily photo prompt.',
  },
  {
    value: 'group_challenge',
    label: 'Group challenge',
    description: 'Members mark the daily group challenge as complete from the streak panel.',
  },
  {
    value: 'appreciation',
    label: 'Appreciation',
    description: 'Members send one appreciation to another member each day.',
  },
];
export const COMMUNITY_STREAK_ACTIVITY_VALUES = COMMUNITY_STREAK_ACTIVITY_TYPES.map(
  (item) => item.value
);
export const COMMUNITY_STREAK_THRESHOLD_TYPES = [
  { value: 'percent', label: 'Percentage of active members' },
  { value: 'count', label: 'Minimum number of members' },
];
export const COMMUNITY_STREAK_MILESTONES = Object.freeze([3, 7, 14, 30, 60, 100, 180, 365]);

export const MEMBERSHIP_PLANS = {
  free: {
    key: 'free',
    name: 'MMK Free',
    priceNgn: 0,
    interval: null,
    tagline: 'A meaningful start',
    features: [
      'Curated daily matches',
      'Unlimited likes and passes',
      'Real-time messaging with matches',
      'Basic discovery filters',
      'Safety, blocking and reporting',
    ],
    superLikesPerDay: 1,
  },
  gold: {
    key: 'gold',
    name: 'MMK Gold',
    priceNgn: 7500,
    interval: 'month',
    tagline: 'For the intentional dater',
    features: [
      'Everything in Free',
      'Advanced discovery filters',
      '5 Super Likes every day',
      '1 profile boost each month',
      'Gold badge on your profile',
      'Priority in compatible discovery',
    ],
    superLikesPerDay: 5,
  },
  premium: {
    key: 'premium',
    name: 'MMK Premium',
    priceNgn: 15000,
    interval: 'month',
    tagline: 'The complete MMK experience',
    features: [
      'Everything in Gold',
      '10 Super Likes every day',
      '2 profile boosts each month',
      'See everyone who liked you first',
      'Premium badge and priority visibility',
      'Early access to new matchmaking tools',
    ],
    superLikesPerDay: 10,
  },
};

export const PLAN_KEYS = Object.keys(MEMBERSHIP_PLANS);
