// Bringing a teacher's work into their organisation, and back (Phase 1.58; design.md sections 3 to 5; SOT-2, B1, D2): the
// offer, "My work", the line in Personal, the news for colleagues, the lines of page 1, the answers to "Is it the same
// student?", the words, and the press whose answer is lost. The examples are the server's own.
// Area: space_moves
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import * as orgWords from '../src/areas/organizations/orgWords.js';
import * as spaceWords from '../src/areas/organizations/words.js';
import * as plansWords from '../src/areas/settings/plans/plansWords.js';
import * as voucherWords from '../src/areas/settings/plans/voucherWords.js';
import * as rules from '../src/areas/space_moves/moveRules.js';
import * as offerWords from '../src/areas/space_moves/offerWords.js';
import { canTakeBack, cardOf, classesIn, lineOf, offerOf, rowsOf } from '../src/areas/space_moves/places.js';
import * as words from '../src/areas/space_moves/words.js';

const examples = JSON.parse(await readFile(new URL('./fixtures/space_moves.json', import.meta.url), 'utf8'));
const checks = examples['POST /api/space-moves/check'];
const moves = examples['GET /api/space-moves'];
const { keyOf, pairsOf, startAnswers, answerOne, effectOf } = rules;
const copy = (value) => structuredClone(value);
const say = ({ strong, text }) => [strong, text].filter(Boolean).join(' ');
const linesOf = (check, answers = startAnswers(check)) => rules.linesOf(check, answers).map(say);
const answerOf = (answers, pair) => answers[keyOf(pair)].answer;

// ── Where the work is: the offer, the welcome card and "My work" ─────────────────────────────────

const plain = (text) => (text || '').replaceAll('\u00a0', ' '); // without the spaces that never break a line

test('the welcome card says where the work is, and offers the next step to whoever can take it', () => {
  const card = (answer, isAdmin) => {
    const { line, ...others } = cardOf(offerOf(answer), isAdmin);
    return line ? { line: plain(line), ...others } : others;
  };
  const member = moves['never brought, a member'];
  const admin = moves['never brought, the admin, no plan'];
  assert.deepEqual(card(member, false), {
    line: 'Your 10 classes are in Personal. Bring them here, with all their results.',
    buttons: ['bring', 'create'],
  });
  assert.deepEqual(card(member, true).buttons, ['bring', 'invite']);
  assert.deepEqual(card(admin, true), {
    line: 'Your 13 classes are in Personal. AI work is paused here until there’s a plan.',
    buttons: ['voucher', 'anyway'],
  });
  const noPlan = copy(member);
  noPlan.places[1].plan.active = false;
  assert.deepEqual(card(noPlan, false), {
    line: 'Your 10 classes are in Personal. AI work is paused here until there’s a plan. Ask Priya Sample to add one.',
    buttons: ['anyway', 'personal'],
    quiet: true, // no filled button: the next step isn't theirs
  });
  noPlan.places[1].plan.admins.push('Tom Example');
  assert.match(card(noPlan, false).line, /Ask Priya Sample or Tom Example to add one\.$/);
  noPlan.places[1].plan.admins.push('Ada Third');
  assert.match(card(noPlan, false).line, /Ask an admin to add one\.$/);

  const elsewhere = moves['in a new one, the work still in the old one'];
  assert.deepEqual(card(elsewhere, false), {
    line: 'Your work is still in Oak School. Take it back by 26 January, then bring it here.',
    buttons: ['takeBack', 'create'],
  });
  const both = copy(elsewhere);
  both.places[0].counts.quizzes = 2;
  assert.match(card(both, false).line, /^Your 2 quizzes are in Personal\./, 'Personal wins');

  for (const name of ['everything brought', 'nothing anywhere', 'an admin with news']) {
    assert.deepEqual(card(moves[name], true), { buttons: ['invite', 'create'] }, name);
    assert.deepEqual(card(moves[name], false), { buttons: ['create', 'shared'] }, name);
  }
});

test('the offer names classes, else assessments, else quizzes, and is there only in an organisation', () => {
  const counts = { classes: 0, students: 0, assessments: 0, quizzes: 0 };
  const withThese = (some) => {
    const one = copy(moves['never brought, a member']);
    one.places[0].counts = { ...counts, ...some };
    return offerOf(one);
  };
  const { inPersonal, withResults, withStudents } = offerWords.OFFER;
  assert.equal(inPersonal(withThese({ classes: 1, students: 20, quizzes: 9 })), 'Your class is in Personal');
  assert.equal(
    inPersonal(withThese({ students: 3, assessments: 3, quizzes: 9 })),
    'Your 3 assessments are in Personal'
  );
  assert.equal(inPersonal(withThese({ quizzes: 1 })), 'Your quiz is in Personal');
  assert.equal(withResults(withThese({ quizzes: 1 })), 'Bring it here, with all its results.');
  assert.equal(withStudents(withThese({ classes: 2 })), 'Bring them here, with their students, quizzes and results.');
  assert.equal(withThese({ students: 5 }), null);
  assert.equal(offerOf(undefined), null, 'not known, or the read failed');
  assert.equal(offerOf(moves['not in it any more']), null);
  assert.equal(offerOf(moves['the organisation was deleted']), null);

  assert.equal(offerOf(moves['never brought, a member']).first, true);
  assert.equal(
    offerOf(moves['brought in parts']).first,
    false,
    'the line in "Create a class" goes with the first bringing'
  );
});

test('"My work": the place where the work is comes first, and a button only where one can be used', () => {
  const said = (answer) =>
    rowsOf(answer).map(({ label, value, help, bring, back }) =>
      [plain(label), plain(value), plain(help), bring ? 'Bring my work' : back && (back.label ?? 'Take it back')].join(
        ' | '
      )
    );
  const rows = (name) => said(moves[name]);
  const TWO = '10 classes, 215 students, 1 assessment, 84 quizzes';
  assert.deepEqual(rows('never brought, a member'), [
    `Personal | ${TWO} | Only you can see it. | Bring my work`,
    'Oak School | Nothing yet |  | ',
  ]);
  assert.deepEqual(rows('everything brought'), [
    `Oak School | ${TWO} | Brought on 27 December. You can take it back until 26 January. | Take it back`,
    'Personal | Empty |  | ',
  ]);
  assert.deepEqual(rows('brought in parts'), [
    'Oak School | 7 classes, 154 students, 1 assessment, 62 quizzes |  | ',
    ' | 8A, 8B, 8C and 2 more | Brought on 27 December. You can take them back until 26 January. | Take them back',
    ' | 9A and 9B | Brought on 3 January. You can take them back until 2 February. | Take them back',
    'Personal | 3 classes, 61 students, 22 quizzes | Only you can see it. | Bring my work',
  ]);
  assert.match(rowsOf(moves['brought in parts'])[1].value, / 2\u00a0more$/, 'a number and its word never break apart');
  const part = (names, until) => {
    const answer = copy(moves['brought in parts']);
    Object.assign(answer.places[1].bringings[1], { class_names: names, take_back_until: until });
    return said(answer)[1];
  };
  const IT = 'Brought on 27 December. You can take it back until 26 January. | Take it back';
  assert.equal(part(['9A'], '2027-01-26'), ` | 9A | ${IT}`);
  assert.equal(part([], '2027-01-26'), ` | Work with no class | ${IT}`);
  assert.equal(part(['10A', '9B', '7C'], null), ' | 7C, 9B and 10A | Brought on 27 December. | ', 'after the 30 days');
  assert.deepEqual(rows('after the 30 days'), [
    'Oak School | 11 classes, 221 students, 1 assessment, 88 quizzes | Brought on 27 December. | ',
    'Personal | Empty |  | ',
  ]);
  assert.deepEqual(rows('not in it any more'), [
    `Oak School | ${TWO} | You’re no longer in Oak School. You can take it back until 26 January. | Take it back`,
    'Personal | Empty |  | ',
  ]);
  assert.deepEqual(rows('the organisation was deleted'), [
    'Oak School | 12 classes, 230 students, 1 assessment, 90 quizzes | Oak School was deleted. You can take your work back until 4 February. | Take it back',
    'Personal | Empty |  | ',
  ]);
  assert.deepEqual(rows('in a new one, the work still in the old one'), [
    `Oak School | ${TWO} | You’re no longer in Oak School. You can take it back until 26 January. | Take it back`,
    'Personal | Empty |  | ',
    'Elm College | Nothing yet |  | ',
  ]);
  assert.deepEqual(rows('nothing anywhere'), ['Personal | Empty |  | ', 'Oak School | Nothing yet |  | ']);

  // what a button takes back: everything from there, or one of several bringings
  const [, first] = rowsOf(moves['brought in parts']);
  assert.deepEqual([first.back.place.name, first.back.bringingId], ['Oak School', first.key]);
  const [gone] = rowsOf(moves['the organisation was deleted']);
  assert.deepEqual([gone.back.place.membership, gone.back.bringingId], ['deleted', undefined]);

  const left = copy(moves['not in it any more']); // they made something new in Personal, and are in no organisation
  left.places[0].counts.quizzes = 2;
  assert.equal(rowsOf(left)[1].bring, false);
  assert.equal(canTakeBack(left), true);
  assert.equal(canTakeBack(moves['after the 30 days']), false);
  assert.equal(canTakeBack(undefined), false);
});

// ── The window ───────────────────────────────────────────────────────────────────────────────────

const KEEPS =
  'Marks, comments, results and files stay as they are. Open homework goes on, with the same links and numbers.';
const NOBODY = 'Nobody there can open or change your work, or read your chats.';
const UNTIL = 'You can take it all back until 26\u00a0January. After that it stays in Oak School, even if you leave.';
const ADMINS =
  'Admins of Oak School will see class names, students’ names and overall grades, and how each quiz and assessment went.';

test('who leaves reads until when what they brought can go back, and so does the admin who removes somebody', () => {
  const { leaveLine, removeLine } = orgWords.CONFIRM;
  const stays =
    'You lose access straight away, and any live quiz you’re running here ends now. Your work stays in Oak School.';
  assert.equal(
    plain(leaveLine('Oak School', '2027-01-26')),
    `${stays} What you brought, you can take back until 26 January.`
  );
  assert.equal(leaveLine('Oak School', undefined), stays, 'nothing brought, the days are over, or no answer yet');
  assert.match(
    plain(removeLine('Oak School', '2027-01-26')),
    /What they brought, they can take back until 26 January\.$/
  );
  assert.match(removeLine('Oak School', undefined), /Their work stays in Oak School\.$/);
});

test('the line in Personal says where the work is: the way there until the first new class, the way back while there is one', () => {
  const oak = moves['everything brought'].places[1].id;
  const there = { text: 'Your work is in Oak School now.', button: 'Switch to Oak School', to: oak };
  const [, place] = moves['not in it any more'].places;
  const back = { text: 'Your work is in Oak School. You can take it back until 26 January.', place };
  const personalHas = (answer, counts) => {
    const next = copy(answer);
    Object.assign(next.places[0].counts, counts);
    return next;
  };
  const is = (answer, line) => {
    const says = lineOf(answer);
    assert.deepEqual(says && { ...says, text: plain(says.text) }, line);
  };

  for (const name of ['everything brought', 'after the 30 days']) {
    is(moves[name], there);
    is(personalHas(moves[name], { quizzes: 1 }), { ...there, text: 'Your classes are in Oak School now.' });
    is(personalHas(moves[name], { classes: 1 }), null);
  }
  const some = personalHas(moves['everything brought'], { quizzes: 1 });
  some.places[1].counts.classes = 1;
  is(some, { ...there, text: 'Your class is in Oak School now.' });
  some.places[1].counts.classes = 0; // only work with no class was brought
  is(some, there);
  const madeThere = copy(moves['everything brought']); // nothing was ever brought: their first classes are there
  madeThere.places[1].bringings = [];
  is(madeThere, there);
  is(personalHas(madeThere, { quizzes: 1 }), null);

  is(moves['not in it any more'], back);
  is(personalHas(moves['not in it any more'], { classes: 1 }), back);
  assert.equal(lineOf(moves['the organisation was deleted']).place.membership, 'deleted');
  assert.equal(lineOf(moves['in a new one, the work still in the old one']).place.name, 'Oak School');
  const over = copy(moves['not in it any more']);
  over.places[1].take_back_until = null;
  for (const answer of [over, moves['never brought, a member'], moves['nothing anywhere'], undefined]) is(answer, null);
});

test('the plan page knows where the classes are, until Personal has one again', () => {
  for (const name of ['everything brought', 'after the 30 days']) assert.equal(classesIn(moves[name]), 'Oak School');
  const more = copy(moves['everything brought']);
  more.places[0].counts.quizzes = 2;
  assert.equal(classesIn(more), 'Oak School');
  more.places[0].counts.classes = 1;
  for (const answer of [more, moves['never brought, a member'], moves['not in it any more'], undefined])
    assert.equal(classesIn(answer), '');
});

test('the organisation’s page says what colleagues did, a sentence for each kind of news', () => {
  const lines = (news) => news.map((each) => plain(`${each.teacher}${offerWords.NEWS[each.kind](each)}`));
  assert.deepEqual(lines(moves['an admin with news'].news), [
    'Casey Dale brought 10 classes on 28 December.',
    'Casey Dale took 10 classes back on 2 January.',
    'Casey Dale teaches 97 of your students, too. You can both correct their names and numbers.',
    'Casey Dale stopped sharing 3 quizzes on 2 January.',
  ]);
  assert.deepEqual(lines(moves['an admin with news'].news.map((each) => ({ ...each, count: 1 }))), [
    'Casey Dale brought 1 class on 28 December.',
    'Casey Dale took 1 class back on 2 January.',
    'Casey Dale teaches 1 of your students, too. You can both correct their name and number.',
    'Casey Dale stopped sharing 1 quiz on 2 January.',
  ]);
});

test('page 1 says what comes, and no line that isn’t so', () => {
  const check = checks['a member, one question'];
  assert.deepEqual(linesOf(check), [
    KEEPS,
    '4 of your students are already there and won’t appear twice. Their other teachers can correct the name and number, too.',
    '1 more student may already be there. You decide on the next page.',
    ADMINS,
    NOBODY,
    UNTIL,
  ]);
  assert.deepEqual(linesOf(checks['the first admin, no plan, a waiting Quick']), [KEEPS, NOBODY, UNTIL]);
  assert.deepEqual(linesOf(checks['five of ten classes, one name twice']), [
    words.LINES.keeps, // no open homework
    '2 of your students are already there and won’t appear twice. Their other teachers can correct the name and number, too.',
    'You already have an 8A there, so this one becomes 8A (2).',
    'The other 5 classes and work with no class stay in Personal. You can bring them later.',
    ADMINS,
    NOBODY,
    UNTIL,
  ]);

  const alone = copy(check); // nobody else teaches them there, and nobody is there without a question
  alone.already_there.forEach((pair) => (pair.there.teachers = []));
  assert.equal(linesOf(alone)[1], '4 of your students are already there and won’t appear twice.');
  alone.already_there = [];
  assert.equal(linesOf(alone)[1], '1 student may already be there. You decide on the next page.');
});

test('a part of Personal: what comes, its button, what stays, and what the server is asked for', () => {
  const [group, nine, ten] = checks['a member, one question'].class_groups;
  const rest = { quizzes: 1, assessments: 2, drafts: 1 };
  // the chosen groups, and the work with no class (null: there's none)
  const say = (groups, noClass) => {
    const check = {
      class_groups: [group, nine, ten].map((one, i) => ({ ...one, chosen: groups.includes(i) })),
      no_class: noClass === null ? null : { ...rest, chosen: noClass },
    };
    const part = rules.chosenOf(check);
    const { class_ids: ids, no_class: also } = rules.toBring(check);
    const said = part.everything ? [] : ['what', 'button', 'stays'].map((key) => words.PART[key](part));
    return [...said, ids?.length ?? ids, also].join(' | ');
  };
  assert.equal(say([0, 1, 2], true), ' | true', 'everything');
  assert.equal(say([0, 1, 2], null), ' | true');
  const LATER = 'stay in Personal. You can bring them later.';
  const AND = 'and work with no class';
  assert.equal(say([0], true), `5 classes ${AND} | Bring 5 classes | The other 2 classes ${LATER} | 5 | true`);
  assert.equal(say([1], true), `1 class ${AND} | Bring 1 class | The other 6 classes ${LATER} | 1 | true`);
  const ONE = 'stays in Personal. You can bring it later.';
  assert.equal(say([0, 1], null), `6 of your 7 classes | Bring 6 classes | The other class ${ONE} | 6 | false`);
  assert.equal(
    say([0, 1], false),
    `6 of your 7 classes | Bring 6 classes | The other class ${AND} ${LATER} | 6 | false`
  );
  assert.equal(
    say([1], false),
    `1 of your 7 classes | Bring 1 class | The other 6 classes ${AND} ${LATER} | 1 | false`
  );
  assert.equal(say([1], null), `1 of your 7 classes | Bring 1 class | The other 6 classes ${LATER} | 1 | false`);
  assert.equal(say([0, 1, 2], false), `Your 7 classes | Bring 7 classes | Work with no class ${ONE} | 7 | false`);
  assert.equal(say([], true), `Work with no class | Bring it | Your 7 classes ${LATER} | 0 | true`);
  assert.equal(words.PART.what({ n: 1, of: 1 }), 'Your class');
  assert.equal(words.PART.stays({ n: 0, of: 1 }), `Your class ${ONE}`);
  assert.equal(words.CHOOSE.work(rest), '2 assessments, 1 quiz and 1 draft');
  assert.equal(words.CHOOSE.count(1, 1), '1 of 1 class');
  assert.equal(words.MOVE.bring.partDone('Oak School', 1), 'Done. 1 class is in Oak School now.');
  assert.equal(words.MOVE.bring.partDone('Oak School', 0), 'Done. It’s in Oak School now.');
});

test('a student’s classes stand in the order people count, 8B before 10A', () => {
  const there = { classes: ['10A', '8B'], teachers: ['Priya Sample'] };
  assert.equal(words.THERE.yours(there.classes), 'Yours: 8B, 10A');
  assert.equal(words.THERE.there(there), 'There: your 8B, your 10A, Priya Sample');
  assert.equal(words.withWhom(there), 'in your 8B, 10A, with Priya Sample');
  const nowhere = { classes: [], teachers: [] };
  assert.deepEqual(
    [words.THERE.yours([]), words.THERE.there(nowhere), words.withWhom(nowhere)],
    ['Yours: in no class now', 'There: in no class now', 'in no class now']
  );
});

test('page 1 of the way back: what goes along and what stays, which shares end, whom colleagues keep', () => {
  const check = checks['the way back'];
  const KEEPS_ALL = KEEPS.replace('as they are.', 'as they are, with everything added since.');
  assert.deepEqual(linesOf(check), [
    KEEPS_ALL,
    '9D goes with them: it did “Fractions” with\u00a08A.',
    '1 class and 3 quizzes you made in Oak School stay there.',
    '3 quizzes stop being shared: “Fractions”, “Forces” and “The heart”. Colleagues keep the copies they’ve made.',
    'Colleagues keep the 97 students you both teach, with their own marks.',
  ]);
  const deleted = rules.linesOf(check, startAnswers(check), true).map(say);
  assert.deepEqual(deleted, [KEEPS_ALL], 'after a deletion everything goes, and nobody is left to share with');
  const more = copy(check);
  more.goes_along.unshift({ class_name: '10A', title: 'Forces', with_class: '8B' }); // as plain text sorts them
  more.shares_ending.push(...Array(9).fill('Light'));
  more.shared_students = 1;
  more.stays = { classes: 2, students: 40, assessments: 1, quizzes: 5 };
  assert.deepEqual(linesOf(more).slice(1), [
    '9D and 10A go with them: they did some of these quizzes or assessments.',
    '2 classes, 1 assessment and 5 quizzes you made in Oak School stay there.',
    '12 quizzes stop being shared: “Fractions”, “Forces”, “The heart” and 9\u00a0more. Colleagues keep the copies they’ve made.',
    'Colleagues keep the student you both teach, with their own marks.',
  ]);
  const only = copy(check); // a quiz that no class had done before is done by a new one
  only.goes_along[0].with_class = null;
  assert.equal(linesOf(only)[1], '9D goes with them: it did “Fractions”.');
  const stays = (what) =>
    linesOf({ ...check, stays: { classes: 0, students: 0, assessments: 0, quizzes: 0, ...what } })[2];
  assert.equal(stays({ classes: 1, students: 28 }), '1 class you made in Oak School stays there.');
  assert.equal(stays({ quizzes: 6 }), '6 quizzes you made in Oak School stay there.');
  const nothing = { goes_along: [], stays: null, shared_students: 0 };
  const alone = { ...check, ...nothing, open_homework: 0, shares_ending: ['Light'] };
  assert.deepEqual(linesOf(alone), [
    words.LINES.keepsAll,
    '1 quiz stops being shared: “Light”. Colleagues keep the copies they’ve made.',
  ]);
  // Personal can have the same number by now, so the same questions can come (D7)
  const asked = { ...alone, shares_ending: [], questions: checks['a member, one question'].questions };
  assert.equal(linesOf(asked)[1], '1 student may already be there. You decide on the next page.');

  const what = (days, deleted) => {
    const bringings = days.map((day) => ({ brought_on: day }));
    return plain(words.MOVE.take_back.what('Oak School', rules.broughtOn({ bringings }, deleted)));
  };
  assert.equal(what(['2026-12-27']), 'Everything you brought on 27 December');
  const [third, second, first] = ['2027-01-09', '2027-01-03', '2026-12-27']; // the newest first, as the server says them
  assert.equal(what([second, first, first]), 'Everything you brought on 27 December and 3 January');
  assert.equal(what([third, second, first]), 'Everything you brought since 27 December');
  assert.equal(what([first], true), 'Everything of yours in Oak School', 'after a deletion also what was made there');
  const { partDone } = words.MOVE.take_back;
  assert.equal(partDone('Oak School', 5), 'Done. 5 classes are in Personal again.');
  assert.equal(partDone('Oak School', 0), 'Done. It’s in Personal again.');
});

test('"Show them": who is a different student isn’t counted, and all can be undone', () => {
  const check = checks['a member, one question'];
  const [first, second] = check.already_there;
  let answers = answerOne(pairsOf(check), startAnswers(check), first, 'different');
  assert.match(linesOf(check, answers)[1], /^3 of your students are/);
  assert.equal(effectOf(pairsOf(check), answers, first).text, 'Yours shows as 1040-2. The old number still works.');
  answers = answerOne(pairsOf(check), answers, first, 'same');
  assert.match(linesOf(check, answers)[1], /^4 of your students are/);

  const one = { ...check, already_there: [second] };
  const none = answerOne(pairsOf(one), startAnswers(one), second, 'different');
  assert.equal(linesOf(one, none)[1], 'You said 1 student there is different from yours.');
});

test('a button for all leaves what was answered by hand, and names that aren’t clear enough', () => {
  const check = checks['many questions'];
  const pairs = pairsOf(check);
  const [omar, ali, grace, sofia, yusuf] = check.questions;
  let answers = startAnswers(check);
  assert.deepEqual(rules.openOnes(check, answers), [omar, ali], 'an earlier answer isn’t open');
  assert.equal(answers[keyOf(grace)].byHand, true);

  assert.equal(rules.nextOpen(check, answers, undefined), keyOf(omar));
  assert.equal(rules.nextOpen(check, answers, keyOf(omar)), keyOf(ali), 'on from the one that is marked');
  assert.equal(rules.nextOpen(check, answers, keyOf(ali)), keyOf(omar), 'and round again');

  const numbers = [omar, ali, grace];
  answers = answerOne(pairs, answers, omar, 'same');
  assert.deepEqual(rules.restOf(pairs, answers, numbers, 'different'), [ali]);
  answers = rules.answerRest(pairs, answers, [ali], 'different');
  assert.deepEqual(
    numbers.map((pair) => answerOf(answers, pair)),
    ['same', 'different', 'different']
  );
  assert.deepEqual(rules.restOf(pairs, answers, numbers, 'different'), [], 'nothing left for the button');

  assert.deepEqual(rules.restOf(pairs, answers, [sofia, yusuf], 'same'), [sofia], 'one word isn’t enough');
  assert.deepEqual(rules.toSend(answers).at(-1), {
    student_id: yusuf.student_id,
    there_id: yusuf.there.id,
    same: false,
  });
  assert.equal(rules.toSend(startAnswers(check)).length, pairs.length - 2, 'an open question isn’t sent');
});

test('each of the organisation’s students can be taken once, and the last press counts', () => {
  const check = copy(checks['many questions']);
  const [omar, , , sofia] = check.questions;
  const twin = { ...copy(sofia), student_id: 'another', name: 'Sofia Costa', number: '1300' }; // two of mine, one there
  const second = { ...copy(sofia), there: { ...sofia.there, id: 'second' } }; // one of mine, the name twice there
  const open = { ...copy(omar), student_id: sofia.student_id, there: { ...omar.there, id: 'third' } }; // her number, too
  check.questions.push(twin, second, open);
  const pairs = pairsOf(check);
  let answers = answerOne(pairs, startAnswers(check), sofia, 'same');
  assert.equal(answerOf(answers, open), 'different', 'who she is is settled, so nobody asks about her any more');
  assert.equal(answerOf(rules.answerRest(pairs, startAnswers(check), [sofia], 'same'), open), 'different');
  assert.equal(effectOf(pairs, answers, sofia).text, 'One student. Both numbers work.');
  assert.deepEqual(rules.restOf(pairs, answers, [sofia, twin, second], 'same'), [], 'the button takes nobody twice');

  answers = answerOne(pairs, answers, twin, 'same');
  assert.equal(answerOf(answers, sofia), 'different');
  assert.equal(effectOf(pairs, answers, sofia).text, 'That student is Sofia Costa, 1300, now.');

  answers = answerOne(pairs, answers, second, 'same');
  assert.equal(answerOf(answers, twin), 'same', 'another student there');
  answers = answerOne(pairs, answers, sofia, 'same');
  assert.deepEqual(
    [twin, second].map((pair) => answerOf(answers, pair)),
    ['different', 'different']
  );
  assert.equal(effectOf(pairs, answers, second).text, 'They stay two students.');

  answers = answerOne(pairs, answers, omar, 'same');
  assert.deepEqual(effectOf(pairs, answers, omar), {
    text: 'Your Omar Aziz will be called Ivan Petrov. Your marks stay.',
    warn: true,
  });
});

test('a question that came up at the press stands on top, and only once', () => {
  const check = checks['a member, one question'];
  const daniel = { ...check.already_there[0], match: 'number', answer: null };
  const next = rules.withQuestions(check, [daniel]);
  assert.deepEqual(next.questions, [daniel, ...check.questions]);
  assert.equal(next.already_there.length, check.already_there.length - 1);
});

test('the words say "student", with curly quotes', () => {
  const all = [];
  const collect = (value) => {
    if (typeof value === 'string') all.push(value);
    else if (typeof value === 'function') {
      for (const args of [
        [1, 1],
        [3, 3],
        [['Priya Sample']],
        ['Oak School', 1],
        [{ name: '8A', classes: [], teachers: [], count: 2, on: '2026-12-28' }],
      ])
        try {
          collect(value(...args));
        } catch {
          /* these words want something else */
        }
    } else Object.values(value ?? {}).forEach(collect);
  };
  collect({ ...words, ...offerWords });
  assert.ok(all.length > 100);
  assert.deepEqual(
    all.filter((text) => /pupil|child|['"]/i.test(text)),
    []
  );
  // and so do the organisation's pages and the plan pages beside them
  all.length = 0;
  collect({ ...orgWords, ...spaceWords, ...plansWords, ...voucherWords });
  assert.ok(all.length > 300, `${all.length} words`);
  assert.deepEqual(
    all.filter((text) => /pupil/i.test(text)),
    []
  );
});

// ── The press ────────────────────────────────────────────────────────────────────────────────────

const standIns = {
  api: `const call = (method) => (...args) => globalThis.__api(method, ...args);
export default { get: call('get'), post: call('post') };`,
  queryCache: `export const cacheFamilies = { all: ['classes'] };
export const invalidateTeacher = async (families) => globalThis.__forgotten.push(...families);`,
  serverWatch:
    'export const nextTry = async () => {}; export const looksDown = (error) => error.response?.status === 502;',
};
const bundle = await build({
  entryPoints: ['src/services/spaceMovesService.js'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^\.\/(api|queryCache|serverWatch)$/ }, (args) => ({
          path: args.path.slice(2),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const service = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);
const receipt = examples['POST /api/space-moves'].everything;
const request = { direction: 'bring', request_id: receipt.request_id };
const everyList = ['classes', 'drafts'];

// Answers the calls one after the other: a value, or an error that is thrown.
function answering(...answers) {
  const calls = [];
  globalThis.__forgotten = [];
  globalThis.__api = async (method, url) => {
    calls.push(`${method} ${url}`);
    const answer = answers.shift();
    if (answer instanceof Error) throw answer;
    return { data: answer };
  };
  return calls;
}
const failed = (response) => Object.assign(new Error('failed'), { response });

test("until when each teacher can take their work back, by their id, for the admin's window", async () => {
  const calls = answering([{ user_id: 'u-ana', take_back_until: '2027-01-26' }]);
  assert.deepEqual(await service.getLastDays('oak'), { 'u-ana': '2027-01-26' });
  assert.deepEqual(calls, ['get /api/space-moves/last-days']);
});

test('a press gives its receipt, and every stored list is old', async () => {
  answering(receipt);
  assert.deepEqual(await service.moveWork(request, assert.fail), receipt);
  assert.deepEqual(globalThis.__forgotten, everyList);
});

test('a refusal comes back as it is, and nothing is old', async () => {
  const refusal = failed({ status: 409, data: { code: 'TRY_AGAIN' } });
  const calls = answering(refusal);
  await assert.rejects(service.moveWork(request, assert.fail), refusal);
  assert.deepEqual([calls.length, globalThis.__forgotten.length], [1, 0]);
});

test('when the answer is lost, the server is asked until it says whether this press worked', async () => {
  let told = 0;
  const calls = answering(failed(), failed(), failed({ status: 502 }), { last_move: receipt });
  assert.deepEqual(await service.moveWork(request, () => (told += 1)), receipt);
  assert.equal(told, 1);
  assert.deepEqual(calls, ['post /api/space-moves', ...Array(3).fill('get /api/space-moves')]);
  assert.deepEqual(globalThis.__forgotten, everyList);

  answering(failed(), { last_move: { ...receipt, request_id: 'an earlier press' } });
  await assert.rejects(
    service.moveWork(request, () => {}),
    { lost: true }
  );
  assert.equal(globalThis.__forgotten.length, 0);
});
