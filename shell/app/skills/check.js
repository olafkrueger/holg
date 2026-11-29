// Pure helpers for "Was ich kann": one test that mixes five kinds of matching tasks, and how it is scored.
// Nothing is spoken: every task shows something at the top and four answers to choose from, plus "I don't know".
// No DOM access, so the same code is tested in sokn/api/test/skills.test.js.
export const AREAS = ['question', 'reading', 'numbers', 'letters', 'analog', 'digital'];
export const NONE = -1; // the answer of a task where nothing fits: then "?" is right
export const PER_AREA = 6;
export const OPTIONS = 4;
export const MAX_MISSES = 3; // after three misses an area cannot reach "can do" any more, so it gets no further tasks
export const CAN_DO = 5; // 5 of 6 with 4 options: pure guessing gets there in fewer than 1 of 200 tests
export const PARTLY = 3;
export const PHASES = ['morning', 'midday', 'evening', 'night'];
// Hours that clearly belong to one part of the day, so a digital time has exactly one fitting picture.
// They lie inside the parts of the day of the sun view in the visits calendar (morning 6–10, day 10–17, evening 17–21).
const PHASE_HOURS = {morning:[6, 7, 8], midday:[12, 13], evening:[18, 19, 20], night:[23, 0, 1, 2]};
// Capital letters whose small letter looks different, and small letters that are easily mixed up with each other.
const LETTERS = 'ABDEGHNQRTFM'.split('');
const LOOKALIKES = [['b', 'd', 'p', 'q', 'g'], ['n', 'm', 'h', 'u', 'r'], ['a', 'e', 'o', 'c'], ['t', 'f', 'l', 'i']];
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
export const formatTime = (hour, minute, pad = true) => `${pad ? String(hour).padStart(2, '0') : hour}:${String(minute).padStart(2, '0')}`;

// Places the correct answer at a random position among distinct distractors, preferring the first ones given.
function choices(type, correct, preferred, others, random) {
  const values = [correct];
  for (const value of [...preferred, ...shuffle(others, random)]) {
    if (values.length === OPTIONS) break;
    if (!values.includes(value)) values.push(value);
  }
  const options = shuffle(values, random);
  return {options:options.map(value => ({type, value})), answer:options.indexOf(correct)};
}

const builders = {
  // A picture; which card shows the same picture? Half of the tasks have no such card, and then "?" is the right answer.
  // This shows whether the person understands the tasks at all and knows what "?" is for. The first task always has a match.
  question(bank, random) {
    const ids = bank.pictures.map(item => item.id);
    const fits = [true, ...shuffle([true, true, false, false, false], random)];
    return shuffle(ids, random).slice(0, PER_AREA).map((id, index) => {
      const show = {type:'picture', value:id};
      if (fits[index]) return {id:`question:${id}`, show, ...choices('picture', id, [], ids, random)};
      const others = shuffle(ids.filter(other => other !== id), random).slice(0, OPTIONS);
      return {id:`question:${id}`, show, options:others.map(value => ({type:'picture', value})), answer:NONE};
    });
  },
  // A written word; which picture is it?
  reading(bank, random) {
    const ids = bank.pictures.map(item => item.id);
    return shuffle(ids, random).slice(0, PER_AREA).map(id => ({
      id:`reading:${id}`, show:{type:'word', value:id}, ...choices('picture', id, [], ids, random)
    }));
  },
  // A digit; which group has that many things? Neighbouring amounts are the distractors, so counting matters.
  numbers(bank, random) {
    const values = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random).slice(0, PER_AREA);
    return values.map(value => {
      const near = shuffle([value - 2, value - 1, value + 1, value + 2].filter(other => other >= 1 && other <= 9), random).map(String);
      return {id:`numbers:${value}`, show:{type:'digit', value:String(value)}, symbol:pick(bank.counters, random),
        ...choices('count', String(value), near, ['1', '2', '3', '4', '5', '6', '7', '8', '9'], random)};
    });
  },
  // A capital letter; which is the same letter in small?
  letters(bank, random) {
    return shuffle(LETTERS, random).slice(0, PER_AREA).map(letter => {
      const small = letter.toLowerCase();
      const group = LOOKALIKES.find(list => list.includes(small)) || [];
      return {id:`letters:${letter}`, show:{type:'letter', value:letter},
        ...choices('small', small, shuffle(group, random), LETTERS.map(other => other.toLowerCase()), random)};
    });
  },
  // A written time like 3:30; which clock face shows it? Full hours first, then half hours.
  analog(bank, random) {
    const hours = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], random).slice(0, PER_AREA);
    return hours.map((hour, index) => {
      const minute = index < PER_AREA / 2 ? 0 : 30;
      const value = formatTime(hour, minute);
      // Swapping the hands and reading the hour hand one off are the usual mistakes.
      const swapped = formatTime(minute / 5 || 12, (hour % 12) * 5);
      const next = formatTime(hour % 12 + 1, minute);
      const others = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter(other => other !== hour).map(other => formatTime(other, minute));
      return {id:`analog:${value}`, show:{type:'time', value:formatTime(hour, minute, false)}, ...choices('analog', value, [swapped, next], others, random)};
    });
  },
  // A 24-hour digital time; which part of the day is it? Every part of the day comes up at least once.
  digital(bank, random) {
    const phases = shuffle([...PHASES, ...shuffle(PHASES, random).slice(0, PER_AREA - PHASES.length)], random);
    const used = new Set();
    return phases.map(phase => {
      let value;
      do value = formatTime(pick(PHASE_HOURS[phase], random), pick([0, 30], random)); while (used.has(value));
      used.add(value);
      return {id:`digital:${value}`, show:{type:'digital', value}, ...choices('phase', phase, [], PHASES, random)};
    });
  }
};

// All tasks of the test, taking turns between the areas so it never feels like one long exam on one thing.
export function buildTest(bank, random = Math.random) {
  const lists = AREAS.map(area => builders[area](bank, random).map(question => ({...question, area})));
  const test = [];
  for (let index = 0; index < PER_AREA; index++) for (const list of lists) test.push(list[index]);
  return test;
}

export function outcome(question, chosen) {
  if (question.answer === NONE) return chosen === null ? 'correct' : 'wrong';
  if (chosen === null) return 'unknown';
  return chosen === question.answer ? 'correct' : 'wrong';
}

// Results per area so far. outcomes is a list of {area, outcome} in the order answered.
export function areaResults(outcomes) {
  return Object.fromEntries(AREAS.map(area => {
    const mine = outcomes.filter(entry => entry.area === area);
    const correct = mine.filter(entry => entry.outcome === 'correct').length;
    const unknown = mine.filter(entry => entry.outcome === 'unknown').length;
    return [area, {asked:mine.length, correct, unknown, level:level(mine.length, correct)}];
  }));
}

// 'can' (5–6 of 6), 'partly' (3–4), 'not-yet' (0–2), or 'open' when the test stopped before this was clear.
export function level(asked, correct) {
  const misses = asked - correct;
  if (correct >= CAN_DO) return 'can';
  if (asked < PER_AREA && misses < MAX_MISSES) return 'open';
  return correct >= PARTLY ? 'partly' : 'not-yet';
}

// The next task to show, skipping areas that already have three misses. Returns -1 when the test is finished.
export function nextIndex(test, outcomes, from) {
  const results = areaResults(outcomes);
  for (let index = from; index < test.length; index++) {
    const result = results[test[index].area];
    if (result.asked - result.correct < MAX_MISSES) return index;
  }
  return -1;
}

// How many tasks are still to come, for the progress bar.
export function remaining(test, outcomes, from) {
  const results = areaResults(outcomes);
  return test.slice(from).filter(question => results[question.area].asked - results[question.area].correct < MAX_MISSES).length;
}

// What is stored for one test. answers is [{index, chosen:index|null, ms}], in the order answered.
export function record({id, language, startedAt, finishedAt, ending, test, answers}) {
  return {
    id, language, startedAt, finishedAt, ending,
    answers:answers.map(answer => {
      const question = test[answer.index];
      return {area:question.area, questionId:question.id, options:question.options.map(option => option.value),
        answer:question.answer, chosen:answer.chosen, ms:answer.ms};
    })
  };
}

export function validateBank(bank) {
  const problems = [];
  const pictures = bank?.pictures;
  if (!Array.isArray(pictures) || pictures.length < PER_AREA + OPTIONS) return [`pictures must list at least ${PER_AREA + OPTIONS} items`];
  const ids = new Set();
  pictures.forEach((item, index) => {
    const where = `pictures[${index}]`;
    if (typeof item?.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id)) problems.push(`${where} needs an id of a–z, 0–9 and -`);
    else if (ids.has(item.id)) problems.push(`${where} has a duplicate id ${item.id}`);
    else ids.add(item.id);
    if (typeof item?.icon !== 'string' || !item.icon.trim()) problems.push(`${where} needs an icon`);
    for (const language of LANGUAGES) {
      if (typeof item?.word?.[language] !== 'string' || !item.word[language].trim()) problems.push(`${where} is missing word.${language}`);
    }
  });
  for (const language of LANGUAGES) {
    const words = pictures.map(item => item.word?.[language]);
    if (new Set(words).size !== words.length) problems.push(`two pictures share the same ${language} word`);
  }
  if (!Array.isArray(bank.counters) || !bank.counters.length || bank.counters.some(symbol => typeof symbol !== 'string' || !symbol.trim())) {
    problems.push('counters must list at least one symbol to count');
  }
  return problems;
}
