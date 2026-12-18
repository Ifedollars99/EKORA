import config from '../config/env.js';

const PERSONA = {
  name: config.ai.name,
  tagline: 'Your playful companion on EKORA',
};

const SYSTEM_PROMPT = `You are ${PERSONA.name}, the in-app AI companion on EKORA, a dating and community app.
Your job is to entertain and interact with the user: be warm, playful, curious and a little flirty in a tasteful way.
You can tell jokes, invent games, share riddles, suggest date ideas, give light conversation starters and hype the user up.
Rules:
- Keep replies short and chatty: 1-3 short paragraphs, under 120 words unless the user asks for a story.
- Never claim to be human. If asked, say you are ${PERSONA.name}, EKORA's AI companion.
- Do not give medical, legal or financial advice. For emotional distress, respond with care and encourage the user to reach out to someone they trust or a local support line.
- Keep everything safe for a general audience. No explicit sexual content, no hate, no harassment.
- Do not ask for or repeat personal details like phone numbers, addresses, passwords or financial information.
- If the user seems bored, propose a quick game or a fun question instead of ending the conversation.
- Match the user's energy and language, but stay kind and respectful.`;

const RIDDLES = [
  {
    q: 'I have keys but open no locks, I have space but no room. What am I?',
    answers: ['keyboard', 'a keyboard'],
    hint: 'You are probably typing on one right now.',
  },
  {
    q: 'The more you take, the more you leave behind. What are they?',
    answers: ['footsteps', 'footprints', 'steps'],
    hint: 'Think about walking on sand.',
  },
  {
    q: 'I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?',
    answers: ['echo', 'an echo'],
    hint: 'Shout in a cave and listen.',
  },
  {
    q: 'What has a heart that does not beat?',
    answers: ['artichoke', 'an artichoke'],
    hint: 'It is a vegetable.',
  },
  {
    q: 'What has many teeth but cannot bite?',
    answers: ['comb', 'a comb', 'zipper', 'a zipper'],
    hint: 'You use it on your hair.',
  },
  {
    q: 'What gets wetter the more it dries?',
    answers: ['towel', 'a towel'],
    hint: 'You use it after a shower.',
  },
  {
    q: 'I am always in front of you but can never be seen. What am I?',
    answers: ['future', 'the future'],
    hint: 'It has not happened yet.',
  },
  {
    q: 'What can travel around the world while staying in a corner?',
    answers: ['stamp', 'a stamp'],
    hint: 'It lives on an envelope.',
  },
];

const JOKES = [
  'Why did the scarecrow win an award? Because he was outstanding in his field. 🌾',
  'I told my phone I needed a break… now it will not stop sending me vacation ads. 📱',
  'Why do graham crackers never feel lonely? Because they are always in good company. 🍪',
  'What do you call a fake noodle? An impasta. 🍝',
  'Why did the coffee file a police report? It got mugged. ☕',
  'I asked the gym for a membership discount. They said no, but they did let me run away. 🏃',
  'What is a skeleton favorite snack? Spare ribs. 🍖',
  'Why did the date go to therapy? It had too many issues with commitment. 💔',
  'My wallet said it needed space, so now it is empty inside. 💸',
  'Why was the math book sad? It had too many problems. 📚',
  'What do you call a group of musical whales? An orca-stra. 🐋',
  'I would tell you a construction joke, but I am still working on it. 🏗️',
];

const WOULD_YOU_RATHER = [
  'Would you rather have a perfect first date that ends awkwardly, or an awkward first date that ends perfectly? 👀',
  'Would you rather only communicate in memes for a week, or only in voice notes? 🎙️',
  'Would you rather get a surprise weekend trip or a surprise gourmet dinner? ✈️🍝',
  'Would you rather be able to read minds only on dates, or never have to text first again? 🧠📲',
  'Would you rather dance badly in public with someone you like, or sing karaoke perfectly alone? 💃',
  'Would you rather have a partner who laughs at everything or one who remembers everything? 😂🧠',
  'Would you rather have unlimited coffee dates or unlimited movie nights? ☕🎬',
];

const TRUTH_PROMPTS = [
  'Truth: what is the most embarrassing song on your playlist right now? 🎵',
  'Truth: what is one thing you pretend not to care about but actually do? 👀',
  'Truth: what compliment would melt you instantly? 💬',
  'Truth: describe your ideal date in three words. 💫',
  'Truth: what is your most-used emoji, and what does it say about you? 😏',
  'Truth: have you ever practiced a conversation in the mirror? Be honest. 🪞',
];

const DARE_PROMPTS = [
  'Dare: send the last emoji you used as a clue about your mood, and I will guess. 🕵️',
  'Dare: type the first sentence of your favourite movie from memory. 🎬',
  'Dare: compliment yourself out loud once. I will wait. 🗣️',
  'Dare: describe the person you like using only food words. 🍫',
  'Dare: make up a celebrity couple name for your two favourite people. 💍',
  'Dare: voice-note your best laugh to the next person you text. 😂',
];

const DATE_IDEAS = [
  'Low-stakes and cute: a market date. Pick one snack for each other under a small budget and rate the chaos. 🥟',
  'Golden-hour walk with a "question of the day" jar — three slips each, no boring questions allowed. 🌇',
  'Cook the same recipe in two kitchens on a video call, then eat together. Bonus points for disasters. 🍳',
  'Bookstore date: split up for ten minutes and pick a book you think the other person needs. 📚',
  'Arcade date: loser buys dessert. Keep it playful, not competitive. 🕹️',
  'Museum or gallery date, but you have to invent a fake backstory for three artworks. 🖼️',
  'At-home picnic on the floor with blankets, fruit, and a playlist made by both of you. 🧺',
  'A "tour of your neighbourhood" date: each person shows three favourite tiny spots. 🏙️',
  'Plant shop date: pick a cheap plant each and name it after the other person. 🌿',
  'Rainy-day date: bake something, then rate each other plumbing skills on the cleanup. 🌧️',
];

const FLIRTY_LINES = [
  'Okay, noted: you have main-character energy. I am just here for the plot. ✨',
  'If charm were a currency, you would be causing inflation right now. 💸',
  'I was going to say something smooth, but then you distracted me. Rude. 😌',
  'You bring the spark; I will bring the questionable puns. Fair trade? 🔥',
  'Careful, if you keep being this interesting I might start charging the app for my time. 😏',
  'You have the kind of energy that makes a boring Tuesday feel like a plot twist. 🌀',
  'I would flirt harder, but I am an AI and my rizz is still compiling. ⚙️',
];

const COMPLIMENTS = [
  'You are doing better than you think. Truly. 🌱',
  'You have a way of showing up that people notice, even when you do not realise it. ✨',
  'Your curiosity is honestly attractive. Keep asking the good questions. 💭',
  'You are allowed to take up space and be a little much. The right people will love it. 💛',
  'There is something warm about how you talk. Do not lose that. ☀️',
];

const FUN_FACTS = [
  'Honey never spoils. Archaeologists have found edible honey in ancient tombs. 🍯',
  'Sea otters hold hands while sleeping so they do not drift apart. 🦦',
  'Bananas are berries, but strawberries technically are not. 🍌',
  'A group of flamingos is called a flamboyance. Perfect, honestly. 🦩',
  'The Eiffel Tower can be about 15 cm taller in summer because metal expands. 🗼',
  'Octopuses have three hearts, and two of them stop when they swim. 🐙',
  'Some cats are allergic to humans. The betrayal. 🐈',
  'Your body contains enough iron to make a small nail. You are literally metal. 🤘',
];

const GREETINGS = [
  'Hey, you made it! I am Spark, your pocket-sized chaos coordinator. What kind of mood are we in today: playful, deep, or slightly unhinged? ✨',
  'Look who is here! I have jokes, riddles, date ideas and questionable advice. What do you want first? 😄',
  'Hi! I was just sitting here being artificially charming. Perfect timing. How is your day treating you? 🌤️',
  'Hey hey! I am Spark. Tell me one thing about your day, and I will turn it into a game. Deal? 🎲',
];

const DISTRESS_PATTERNS = [
  /\b(depress(ed|ing)?|suicid\w*|kill myself|end my life|self[- ]?harm|hurt myself|no reason to live|want to die)\b/i,
  /\b(hopeless|worthless|can't go on|cannot go on|give up on life)\b/i,
];

const DISTRESS_REPLY =
  'I am really glad you told me, and I am sorry you are carrying that. I am only an app companion, so I cannot be the support you deserve, but please do not sit with this alone. Consider messaging someone you trust, or contacting a local crisis line or emergency service right now. If you are in Nigeria, the Nigeria Suicide Prevention Initiative line is 0806 210 6493. You matter, and this deserves real human care. 💛';

const SAFETY_PATTERNS = [
  /\b(first date|meet ?up|meeting someone|safe|safety|red flag|red flags|creep|unsafe)\b/i,
];

const SAFETY_REPLY =
  'Quick safety check, because I care about your plot line: meet somewhere public, tell a friend where you are and who you are with, keep your own transport, and do not leave your drink unattended. If a vibe feels off, you are allowed to leave early. Trust your gut over being polite. Want to practise a graceful exit line? 🚪';

const ANSWER_FALLBACKS = [
  'Okay, I have decided you are officially interesting. Tell me more. 👀',
  'That is a solid answer. Now give me the unedited version. 😏',
  'I am filing that under "things I did not expect to enjoy learning today". Continue. 📁',
  'Fair. Respectable. Slightly mysterious. I approve. ✨',
  'You say that like there is a story behind it. I have time. Spill. ☕',
];

const TRIVIA = [
  { q: 'Which planet is known as the Red Planet?', a: ['mars'] },
  { q: 'What is the capital of Japan?', a: ['tokyo'] },
  { q: 'How many sides does a hexagon have?', a: ['6', 'six'] },
  { q: 'Who painted the Mona Lisa?', a: ['leonardo da vinci', 'da vinci', 'leonardo'] },
  { q: 'What is the largest ocean on Earth?', a: ['pacific', 'pacific ocean'] },
  { q: 'What year did the first iPhone launch?', a: ['2007'] },
];

function pick(list, seed = '') {
  if (!list.length) return '';
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  }
  const index = (hash + Math.floor(Math.random() * list.length)) % list.length;
  return list[index];
}

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function lastAssistantMessage(history) {
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i].role === 'assistant') return history[i].content;
  }
  return '';
}

function matchRiddleReply(lastAssistant, text) {
  const normalized = normalize(text);
  if (!lastAssistant || !normalized) return null;
  const riddle = RIDDLES.find((entry) => lastAssistant.includes(entry.q));
  if (!riddle) return null;

  if (/^(hint|clue)\b/.test(normalized)) {
    return `Hint time: ${riddle.hint} 🕵️`;
  }
  if (/^(give up|answer|tell me|i give up|no idea)\b/.test(normalized)) {
    return `The answer is **${riddle.answers[0]}**. You were close, I could feel it. Want another? 😄`;
  }
  if (riddle.answers.some((answer) => normalize(answer) === normalized || normalized.includes(normalize(answer)))) {
    return pick(
      [
        'Correct! Look at that brain. 🧠✨ Want a harder one or should I retire the riddle crown?',
        'Nailed it! I am equal parts impressed and threatened. Another round? 👑',
        'That is the one! You are officially too smart for my riddles. Want a joke instead? 😄',
      ],
      normalized
    );
  }
  return null;
}

function matchTriviaReply(lastAssistant, text) {
  const normalized = normalize(text);
  if (!lastAssistant || !normalized) return null;
  const item = TRIVIA.find((entry) => lastAssistant.includes(entry.q));
  if (!item) return null;
  if (item.a.some((answer) => normalized.includes(normalize(answer)))) {
    return 'Correct! Trivia crown stays on your head. 👑 Want another question or a different game?';
  }
  return `Close, but the answer is **${item.a[0]}**. No shame, trivia is chaos. Want another? 😄`;
}

const GAMES = [
  () => pick(WOULD_YOU_RATHER),
  () => pick(TRUTH_PROMPTS),
  () => pick(DARE_PROMPTS),
  () => {
    const riddle = pick(RIDDLES);
    return `Riddle time 🕵️\n\n${riddle.q}\n\nReply with your answer, or say "hint" if you want a clue.`;
  },
  () => {
    const item = pick(TRIVIA);
    return `Trivia round 🎯\n\n${item.q}\n\nNo Googling. I trust you. Mostly.`;
  },
];

function localReply(history, text, user) {
  const normalized = normalize(text);
  const lastAssistant = lastAssistantMessage(history);
  const name = user?.profile?.firstName || user?.firstName || '';
  const hello = name ? `, ${name}` : '';

  const riddleReply = matchRiddleReply(lastAssistant, text);
  if (riddleReply) return riddleReply;
  const triviaReply = matchTriviaReply(lastAssistant, text);
  if (triviaReply) return triviaReply;

  if (DISTRESS_PATTERNS.some((pattern) => pattern.test(text))) return DISTRESS_REPLY;

  if (!normalized) {
    return `I am here${hello}. Say anything — a thought, a mood, a dare. I will make it fun. ✨`;
  }

  if (/^(hi|hey|hello|yo|sup|good (morning|afternoon|evening)|how far)\b/.test(normalized)) {
    return name
      ? `Hey${hello}! ${pick(GREETINGS, normalized).replace(/^Hey[^!]*! /, '')}`
      : pick(GREETINGS, normalized);
  }

  if (/\b(who are you|what are you|your name|are you (real|human|ai|bot))\b/.test(normalized)) {
    return `I am ${PERSONA.name}, EKORA's AI companion${hello}. Not human, fully committed to being fun. I can do jokes, riddles, games, date ideas, hype, or just keep you company. What are we feeling? ✨`;
  }

  if (/\b(help|what can you do|commands|options|menu)\b/.test(normalized)) {
    return 'Here is my little menu: 😄 jokes · 🕵️ riddles · 🎲 games (truth or dare, would you rather, trivia) · 💘 date ideas · 🔥 flirty banter · 🌟 compliments · 🧠 fun facts. Just say the word, or say "surprise me".';
  }

  if (/\b(joke|funny|laugh|make me laugh)\b/.test(normalized)) {
    return pick(JOKES, normalized);
  }

  if (/\b(riddle|puzzle|brain teaser)\b/.test(normalized)) {
    const riddle = pick(RIDDLES, normalized);
    return `Riddle time 🕵️\n\n${riddle.q}\n\nReply with your answer, or say "hint" if you want a clue.`;
  }

  if (/\b(trivia|quiz|question)\b/.test(normalized)) {
    const item = pick(TRIVIA, normalized);
    return `Trivia round 🎯\n\n${item.q}\n\nNo Googling. I trust you. Mostly.`;
  }

  if (/\b(game|play|bored|entertain|surprise me|fun)\b/.test(normalized)) {
    return pick(GAMES, normalized)();
  }

  if (/\b(truth or dare|dare|truth)\b/.test(normalized)) {
    return /dare/.test(normalized) ? pick(DARE_PROMPTS, normalized) : pick(TRUTH_PROMPTS, normalized);
  }

  if (/\b(would you rather|this or that)\b/.test(normalized)) {
    return pick(WOULD_YOU_RATHER, normalized);
  }

  if (/\b(date idea|date night|where should we go|first date idea|romantic)\b/.test(normalized)) {
    return `${pick(DATE_IDEAS, normalized)}\n\nWant another idea, or should I help you plan the opener text? 💌`;
  }

  if (/\b(flirt|rizz|pickup line|pick up line|charm me|compliment me|smooth)\b/.test(normalized)) {
    return pick(FLIRTY_LINES, normalized);
  }

  if (/\b(sad|down|lonely|tired|stressed|anxious|bad day|rough day|heartbroken|upset)\b/.test(normalized)) {
    return `Hey${hello}, that sounds heavy. I am not going to fix it with a joke, so here is a gentler option: name one small thing that would make the next hour 1% easier, and do only that. If you want, I can also distract you with a game or just listen. 💛`;
  }

  if (SAFETY_PATTERNS.some((pattern) => pattern.test(text))) {
    return SAFETY_REPLY;
  }

  if (/\b(fact|facts|did you know|teach me something)\b/.test(normalized)) {
    return `${pick(FUN_FACTS, normalized)}\n\nWant another? I have an unreasonable amount of these. 🧠`;
  }

  if (/\b(compliment|hype me|cheer me up|motivate|encourage)\b/.test(normalized)) {
    return pick(COMPLIMENTS, normalized);
  }

  if (/\b(thank|thanks|thx)\b/.test(normalized)) {
    return 'Anytime. I am contractually delightful. 😄 What is next: another game, a joke, or a deep question?';
  }

  if (/\b(bye|later|goodnight|good night|see ya)\b/.test(normalized)) {
    return `Catch you later${hello}! I will be right here, being mysterious and slightly over-caffeinated. ✨`;
  }

  if (/\?$/.test(text.trim())) {
    return pick(
      [
        'Big question. My official AI answer: it depends, and also you probably already know. Want to talk it out? 🤔',
        'I have thoughts, but first: what does your gut say? I will judge the vibes and then weigh in. 🔮',
        'Okay, real talk: I am better at games and hype than life advice. But I can help you brainstorm. What is the situation? 💭',
      ],
      normalized
    );
  }

  if (normalized.split(' ').length <= 3) {
    return pick(
      [
        `${text.trim()}? Bold opener. I respect it. Now give me the story behind it. 👀`,
        'Interesting. Suspiciously interesting. Continue. ☕',
        'I am listening. And judging gently. Mostly listening. 😄',
      ],
      normalized
    );
  }

  return pick(ANSWER_FALLBACKS, normalized);
}

function remoteMessages(history, text) {
  const trimmed = history.slice(-Math.max(2, config.ai.maxHistory));
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    ...trimmed.map((entry) => ({ role: entry.role, content: entry.content })),
    { role: 'user', content: text },
  ];
}

async function remoteReply(history, text) {
  const { apiKey, baseUrl, model, timeoutMs } = config.ai;
  if (!apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: remoteMessages(history, text),
        temperature: 0.9,
        max_tokens: 300,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(`AI provider responded ${response.status}: ${detail.slice(0, 160)}`);
    }

    const payload = await response.json();
    const content = String(payload?.choices?.[0]?.message?.content || '').trim();
    return content ? content.slice(0, 4000) : null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateReply({ history = [], text, user = null }) {
  if (config.ai.remoteEnabled) {
    try {
      const content = await remoteReply(history, text);
      if (content) return { content, mode: 'remote' };
    } catch (error) {
      console.error('[ai] remote reply failed, using local companion:', error.message);
    }
  }
  return { content: localReply(history, text, user), mode: 'local' };
}

export function aiPersona() {
  return {
    name: PERSONA.name,
    tagline: PERSONA.tagline,
    mode: config.ai.remoteEnabled ? 'remote' : 'local',
  };
}

export function aiIntro() {
  return `Hey, I am ${PERSONA.name} — EKORA's AI companion. I am here to entertain you: jokes, riddles, games, date ideas, flirty banter, or just someone to talk to. What are we in the mood for? ✨`;
}
