// Pure helpers for "Was ich kann": building short rounds of questions and scoring them.
// No DOM access, so the same code is tested in sokn/api/test/skills.test.js.
export const AREAS = ['pictures', 'numbers', 'letters', 'reading', 'clock', 'digital'];
export const QUESTIONS_PER_ROUND = 4;
export const OPTIONS_PER_QUESTION = 3;
export const STOP_AFTER_MISSES = 2; // a round ends early after this many misses in a row, so it never drags on
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWZ'.split(''); // Q, X and Y left out: rare and easily misheard
const LANGUAGES = ['de', 'en'];

export function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}
const pick = (list, random) => list[Math.floor(random() * list.length)];
const between = (low, high, random) => low + Math.floor(random() * (high - low + 1));
export const formatTime = (hour, minute) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

// Places the correct answer at a random position among distinct distractors.
function choices(type, correct, distractors, random) {
  const values = [correct];
  for (const value of shuffle(distractors, random)) {
    if (values.length === OPTIONS_PER_QUESTION) break;
    if (!values.includes(value)) values.push(value);
  }
  const options = shuffle(values, random);
  return {options:options.map(value => ({type, value})), answer:options.indexOf(correct)};
}

function unique(count, make, random) {
  const seen = new Set();
  const result = [];
  for (let tries = 0; result.length < count && tries < 500; tries++) {
    const value = make(result.length, random);
    if (!seen.has(value)) { seen.add(value); result.push(value); }
  }
  return result;
}

function numberDistractors(value, random) {
  if (value < 10) return Array.from({length:9}, (_, index) => String(index + 1)).filter(other => other !== String(value));
  const reversed = Number(String(value).split('').reverse().join(''));
  const others = unique(6, () => between(11, 99, random), random).filter(other => other !== value).map(String);
  return [String(reversed), ...others]; // the reversed number comes first, because it is the common mix-up
}

function timeDistractors(hour, minute, {low, high}, random) {
  const special = [];
  if (minute === 30) special.push(formatTime(hour === 12 && high === 12 ? 1 : hour + 1, 0)); // "halb vier" is often read as four o'clock
  if (hour > 12) special.push(formatTime(hour - 12, minute));
  const others = unique(6, () => between(low, high, random), random).filter(other => other !== hour).map(other => formatTime(other, minute));
  return [...special, ...others];
}

const builders = {
  pictures(bank, random) {
    return shuffle(bank.pictures, random).slice(0, QUESTIONS_PER_ROUND).map(item => ({
      id:`pictures:${item.id}`, kind:'pick', target:item.id, show:null,
      ...choices('picture', item.id, bank.pictures.map(other => other.id), random)
    }));
  },
  numbers(bank, random) {
    const small = unique(2, () => between(1, 9, random), random);
    // Two-digit numbers have two different digits, so the reversed number is a real alternative.
    const large = unique(2, () => { const tens = between(1, 9, random); return tens * 10 + pick([1, 2, 3, 4, 5, 6, 7, 8, 9].filter(ones => ones !== tens), random); }, random);
    return [...small, ...large].map(value => ({
      id:`numbers:${value}`, kind:'pick', target:String(value), show:null,
      ...choices('digit', String(value), numberDistractors(value, random), random)
    }));
  },
  letters(bank, random) {
    return shuffle(LETTERS, random).slice(0, QUESTIONS_PER_ROUND).map(letter => ({
      id:`letters:${letter}`, kind:'pick', target:letter, show:null,
      ...choices('letter', letter, LETTERS, random)
    }));
  },
  // Alternates "which picture fits this word?" with "does this word fit this picture?". The word is never spoken.
  reading(bank, random) {
    const items = shuffle(bank.pictures, random).slice(0, QUESTIONS_PER_ROUND);
    return items.map((item, index) => {
      if (index % 2 === 0) return {
        id:`reading:${item.id}`, kind:'pick', target:item.id, show:{type:'word', value:item.id},
        ...choices('picture', item.id, bank.pictures.map(other => other.id), random)
      };
      const fits = random() < 0.5;
      const word = fits ? item.id : pick(bank.pictures.filter(other => other.id !== item.id), random).id;
      return {
        id:`reading:${item.id}/${word}`, kind:'match', target:item.id, show:{type:'pair', value:item.id, word},
        options:[{type:'yes', value:'yes'}, {type:'no', value:'no'}], answer:fits ? 0 : 1
      };
    });
  },
  clock(bank, random) {
    return roundOfTimes('clock', 'analog', {low:1, high:12}, random);
  },
  digital(bank, random) {
    return roundOfTimes('digital', 'digital', {low:6, high:21}, random);
  }
};

// The first two questions are on the full hour, the last two on the half hour.
function roundOfTimes(area, type, range, random) {
  const hours = unique(QUESTIONS_PER_ROUND, () => between(range.low, range.high, random), random);
  return hours.map((hour, index) => {
    const minute = index < 2 ? 0 : 30;
    const value = formatTime(hour, minute);
    return {id:`${area}:${value}`, kind:'pick', target:value, show:null,
      ...choices(type, value, timeDistractors(hour, minute, range, random), random)};
  });
}

export function buildRound(bank, area, random = Math.random) {
  if (!builders[area]) throw new Error(`Unknown area ${area}`);
  return builders[area](bank, random).map(question => ({...question, area}));
}

// How a time is said aloud. On the clock face it is a 12-hour time, on a digital clock a 24-hour time.
export function sayTime(value, language, type) {
  const [hour, minute] = value.split(':').map(Number);
  if (type === 'analog') {
    if (language === 'de') return minute ? `halb ${hour % 12 + 1}` : `${hour} Uhr`;
    return minute ? `half past ${hour}` : `${hour} o'clock`;
  }
  if (language === 'de') return minute ? `${hour} Uhr ${minute}` : `${hour} Uhr`;
  const twelve = hour % 12 || 12;
  const part = hour < 12 ? 'in the morning' : hour < 18 ? 'in the afternoon' : 'in the evening';
  return `${minute ? `${twelve}:${String(minute).padStart(2, '0')}` : `${twelve} o'clock`} ${part}`;
}

export function outcome(question, chosen) {
  if (chosen === null) return 'unknown';
  return chosen === question.answer ? 'correct' : 'wrong';
}

export function shouldStop(outcomes) {
  if (outcomes.length >= QUESTIONS_PER_ROUND) return true;
  const last = outcomes.slice(-STOP_AFTER_MISSES);
  return last.length === STOP_AFTER_MISSES && last.every(result => result !== 'correct');
}

export function summarise(outcomes) {
  return {
    asked:outcomes.length,
    correct:outcomes.filter(result => result === 'correct').length,
    unknown:outcomes.filter(result => result === 'unknown').length,
    endedEarly:outcomes.length < QUESTIONS_PER_ROUND
  };
}

// What is stored for one finished round. Answers are [{chosen:index|null, ms}], in the order asked.
export function record({id, area, language, startedAt, finishedAt, questions, answers}) {
  return {
    id, area, language, startedAt, finishedAt,
    answers:answers.map((answer, index) => {
      const question = questions[index];
      return {questionId:question.id, kind:question.kind, options:question.options.map(option => option.value),
        answer:question.answer, chosen:answer.chosen, ms:answer.ms};
    })
  };
}

export function validateBank(bank) {
  const problems = [];
  const pictures = bank?.pictures;
  if (!Array.isArray(pictures) || pictures.length < QUESTIONS_PER_ROUND + OPTIONS_PER_QUESTION) {
    return [`pictures must list at least ${QUESTIONS_PER_ROUND + OPTIONS_PER_QUESTION} items`];
  }
  const ids = new Set();
  pictures.forEach((item, index) => {
    const where = `pictures[${index}]`;
    if (typeof item?.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id)) problems.push(`${where} needs an id of a–z, 0–9 and -`);
    else if (ids.has(item.id)) problems.push(`${where} has a duplicate id ${item.id}`);
    else ids.add(item.id);
    if (typeof item?.icon !== 'string' || !item.icon.trim()) problems.push(`${where} needs an icon`);
    for (const field of ['word', 'say']) for (const language of LANGUAGES) {
      if (typeof item?.[field]?.[language] !== 'string' || !item[field][language].trim()) problems.push(`${where} is missing ${field}.${language}`);
    }
  });
  for (const language of LANGUAGES) {
    const words = pictures.map(item => item.word?.[language]);
    if (new Set(words).size !== words.length) problems.push(`two pictures share the same ${language} word`);
  }
  return problems;
}
