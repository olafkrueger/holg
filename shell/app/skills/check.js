// Pure helpers for "Was ich kann": one test that mixes six kinds of matching tasks, and how it is scored.
// Nothing is spoken: every task shows something at the top and four answers to choose from, plus "I don't know".
// No DOM access, so the same code is tested in sokn/api/test/skills.test.js.
export const AREAS = ['pictures', 'reading', 'numbers', 'letters', 'analog', 'digital', 'cursive'];
// Handwriting: Vereinfachte Ausgangsschrift (West) and Schulausgangsschrift (GDR), the joined scripts taught from the
// 1970s, and Grundschrift, which looks like how many adults write today. All three are mixed, because which one
// a person knows depends on where and when they went to school.
export const SCRIPTS = ['va', 'sas', 'grund'];
export const PER_AREA = 6;
export const OPTIONS = 4;
export const MAX_MISSES = 3; // after three misses an area cannot reach "can do" any more, so it gets no further tasks
export const CAN_DO = 5; // 5 of 6 with 4 options: pure guessing gets there in fewer than 1 of 200 tests
export const PARTLY = 3;
// The sun is up from 6 to 18 o'clock in the sun pictures, as in the sun view of the visits calendar.
export const isNight = hour => hour < 6 || hour > 18;
// Around midnight the moon stands at the very edge of the picture and would be cut off, so these hours are not used.
export const SUN_HOURS = [...Array(24).keys()].filter(hour => ![23, 0, 1, 2].includes(hour));
export const MIN_HOURS_APART = 4; // sun pictures closer together than this are hard to tell apart
const hoursApart = (a, b) => Math.min(Math.abs(a - b), 24 - Math.abs(a - b));
// Target hours for the six digital clock tasks: spread over the whole day.
const DAY_PARTS = [[6, 7, 8, 9], [10, 11, 12], [13, 14, 15, 16], [17, 18], [19, 20, 21, 22], [3, 4, 5]];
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
// Pictures that belong together, in either direction (items.json lists each pair at least once).
const relatedTo = (bank, id) => bank.pictures.filter(item => item.id === id || item.related?.includes(id)).flatMap(item => item.id === id ? item.related || [] : [item.id]);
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
  // A picture; which card shows the same picture? A fifth card, always last, says "none": in half of the tasks no
  // picture is the same, and then that card is right. This shows whether the person understands the tasks at all,
  // before anything needs reading or counting. The first task always has a match.
  pictures(bank, random) {
    const ids = bank.pictures.map(item => item.id);
    const fits = [true, ...shuffle([true, true, false, false, false], random)];
    const none = {type:'none', value:'none'};
    return shuffle(ids, random).slice(0, PER_AREA).map((id, index) => {
      const show = {type:'picture', value:id};
      if (fits[index]) {
        const {options, answer} = choices('picture', id, [], ids, random);
        return {id:`pictures:${id}`, show, options:[...options, none], answer};
      }
      // Nothing that belongs with the picture either (a bed and the moon), so "none" is clearly right.
      const unrelated = ids.filter(other => other !== id && !relatedTo(bank, id).includes(other));
      const others = shuffle(unrelated, random).slice(0, OPTIONS);
      return {id:`pictures:${id}`, show, options:[...others.map(value => ({type:'picture', value})), none], answer:OPTIONS};
    });
  },
  // A written word; which picture is it? Half of the words are in capitals (HUND), half as usually written (Hund).
  reading(bank, random, words) {
    const ids = bank.pictures.map(item => item.id);
    const cases = shuffle(['upper', 'upper', 'upper', 'normal', 'normal', 'normal'], random);
    return words.map((id, index) => ({
      id:`reading:${id}`, show:{type:'word', value:id, case:cases[index]}, ...choices('picture', id, [], ids, random)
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
  // The same words as in reading, now in handwriting, two in each school script. Comparing both shows whether
  // handwriting in particular is hard. The script is part of the task id, so the results show which one it was.
  cursive(bank, random, words) {
    const ids = bank.pictures.map(item => item.id);
    const scripts = shuffle(SCRIPTS.flatMap(script => [script, script]), random);
    // Each word comes up in handwriting three rounds (about twenty tasks) away from its printed form, so it is read
    // again rather than remembered.
    return words.map((_, index) => words[(index + PER_AREA / 2) % PER_AREA]).map((id, index) => ({
      id:`cursive:${id}:${scripts[index]}`, show:{type:'word', value:id, case:'normal', script:scripts[index]}, ...choices('picture', id, [], ids, random)
    }));
  },
  // A letter; which is the same letter in the other case? Half of the tasks go from capital to small (G → g),
  // half from small to capital (g → G). Letters that are easily mixed up are among the answers.
  letters(bank, random) {
    const toSmall = shuffle([true, true, true, false, false, false], random);
    return shuffle(LETTERS, random).slice(0, PER_AREA).map((letter, index) => {
      const small = letter.toLowerCase();
      const group = LOOKALIKES.find(list => list.includes(small)) || [];
      const convert = value => toSmall[index] ? value.toLowerCase() : value.toUpperCase();
      return {id:`letters:${toSmall[index] ? letter : small}`, show:{type:'letter', value:toSmall[index] ? letter : small},
        ...choices('letter', convert(letter), shuffle(group, random).map(convert), LETTERS.map(convert), random)};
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
  // A 24-hour digital time; which sun picture shows that time of day? The four times are at least four hours apart,
  // and at most one of them is at night, so every picture looks clearly different.
  digital(bank, random) {
    return shuffle(DAY_PARTS, random).map(hours => {
      const hour = pick(hours, random);
      let picked;
      // Picking at random can run into a corner where no fourth time fits; then it simply starts again.
      do {
        picked = [hour];
        for (const other of shuffle(SUN_HOURS, random)) {
          if (picked.length === OPTIONS) break;
          if (picked.every(time => hoursApart(time, other) >= MIN_HOURS_APART) &&
              !(isNight(other) && picked.some(isNight))) picked.push(other);
        }
      } while (picked.length < OPTIONS);
      const value = formatTime(hour, 0);
      return {id:`digital:${value}`, show:{type:'digital', value}, ...choices('sun', value, picked.slice(1).map(other => formatTime(other, 0)), [], random)};
    });
  }
};

// All tasks of the test, taking turns between the areas so it never feels like one long exam on one thing.
export function buildTest(bank, random = Math.random) {
  const words = shuffle(bank.pictures.map(item => item.id), random).slice(0, PER_AREA); // shared by reading and cursive
  const lists = AREAS.map(area => builders[area](bank, random, words).map(question => ({...question, area})));
  const test = [];
  for (let index = 0; index < PER_AREA; index++) for (const list of lists) test.push(list[index]);
  return test;
}

export function outcome(question, chosen) {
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
  pictures.forEach((item, index) => {
    if (item?.related !== undefined && (!Array.isArray(item.related) || item.related.some(other => !ids.has(other) || other === item.id))) {
      problems.push(`pictures[${index}].related must list other picture ids`);
    }
  });
  if (!Array.isArray(bank.counters) || !bank.counters.length || bank.counters.some(symbol => typeof symbol !== 'string' || !symbol.trim())) {
    problems.push('counters must list at least one symbol to count');
  }
  return problems;
}
