import { L } from './build';
import type { Loc } from './types';

/**
 * The written unit-end scenes: the last step of each unit ("Mivo ile: …", `sceneId` in the unit file).
 * Mivo opens straight with the scene (no lesson recap): `situation` + the other person's `firstLine`.
 * Goals come from what the unit taught; the server marks a goal once the learner's own English does it
 * (backend app/api/routes/freechat_session.py, build_unit_scene_prompt / unit_analysis_rules).
 *
 * `check` is for the model (English, what counts); `label` and `hint` are what the learner sees.
 * A scene that is not here falls back to the old free rehearsal.
 */
export type UnitSceneGoal = { id: string; label: Loc; hint: string; check: string };

export type UnitScene = {
  /** The other person (the story cast: Maya, Leo, Rosa, Tom, Mr Patel, Ana). */
  partner: string;
  partnerRole: Loc;
  /** The card's short story of the scene ("what happens"). */
  intro: Loc;
  /** Mivo's first sentence before the other person's line (the learner's language). */
  situation: Loc;
  /** The other person's first line, in English. */
  firstLine: string;
  goals: UnitSceneGoal[];
  /** Rough length shown on the card. */
  minutes: string;
};

const g = (id: string, label: Loc, hint: string, check: string): UnitSceneGoal => ({ id, label, hint, check });

export const UNIT_SCENES: Record<string, UnitScene> = {
  'vs-a1-first-day': {
    partner: 'Maya',
    partnerRole: L('kurs arkadaşı', 'classmate'),
    intro: L('Kursun ilk günü. Yanına Maya oturuyor. Bu ünitede öğrendiklerinle onunla tanışacaksın.', 'First day of the course. Maya sits next to you. Meet her with what this unit taught you.'),
    situation: L('Kursun ilk günü, yanına Maya oturdu.', 'It is the first day of the course and Maya sits next to you.'),
    firstLine: "Hi! I'm Maya. Are you a new student?",
    goals: [
      g('intro', L('Kendini tanıt', 'Introduce yourself'), "I'm… / I am…", 'The learner says who they are or something about themselves with "I am" or "I\'m", e.g. "I am a student".'),
      g('from', L('Nereli olduğunu söyle', 'Say where you are from'), "I'm from…", 'The learner says which country or city they are from.'),
      g('negative', L('Bir şeyin olumsuzunu söyle', 'Say something is not true'), "I'm not… / She isn't…", 'The learner uses a correct negative of be: "I\'m not", "I am not", "isn\'t", "is not", "aren\'t" or "are not".'),
      g('question', L("Maya'ya bir soru sor", 'Ask Maya a question'), 'Are you…?', 'The learner asks Maya a question with be, e.g. "Are you from London?" or "Is the teacher nice?".'),
    ],
    minutes: '3-4',
  },
  'vs-a1-gift-shop': {
    partner: 'Leo',
    partnerRole: L('dükkân çalışanı', 'shop assistant'),
    intro: L('Bir hediyelik eşya dükkânındasın. Leo sana yardım etmek istiyor. Eşyaları adıyla, rengiyle söyleyip sorular soracaksın.', 'You are in a gift shop. Leo wants to help you. You will name things and their colours and ask about them.'),
    situation: L('Bir hediyelik eşya dükkânına girdin, tezgâhta Leo var.', 'You walk into a gift shop and Leo is at the counter.'),
    firstLine: 'Hello! Can I help you?',
    goals: [
      g('article', L('Bir eşyayı a / an ile söyle', 'Name a thing with a / an'), 'a cup / an umbrella', 'The learner names one thing with a correct "a" or "an", e.g. "a postcard", "an umbrella".'),
      g('this-that', L('this / that ile bir şey göster', 'Point at something with this / that'), 'this cup / those pens', 'The learner uses "this", "that", "these" or "those" correctly with a noun.'),
      g('plural', L('Çoğul bir şey iste', 'Ask for more than one'), 'two postcards', 'The learner uses a correct plural noun, e.g. "two postcards", "three pens".'),
      g('question', L('What ya da Where ile soru sor', 'Ask with What or Where'), 'What is this? / Where is…?', 'The learner asks a question starting with "What" or "Where".'),
    ],
    minutes: '3-4',
  },
  'vs-a1-lost-property': {
    partner: 'Mr Patel',
    partnerRole: L('kayıp eşya görevlisi', 'lost property officer'),
    intro: L('Çantanı kaybettin ve kayıp eşya bürosundasın. Mr Patel çantanın kime ait olduğunu ve içinde ne olduğunu soracak.', 'You lost your bag and you are at the lost property office. Mr Patel will ask whose it is and what is in it.'),
    situation: L('Çantanı kaybettin, kayıp eşya bürosundasın. Görevli Mr Patel.', 'You lost your bag and you are at the lost property office. The officer is Mr Patel.'),
    firstLine: 'Good morning. How can I help you?',
    goals: [
      g('my', L('my / your ile sahiplik söyle', 'Say whose it is with my / your'), 'my bag / your desk', 'The learner uses "my" or "your" correctly with a noun.'),
      g('his-her', L('his / her ile başkasından bahset', 'Talk about someone with his / her'), 'her phone / his camera', 'The learner uses "his" or "her" correctly with a noun.'),
      g('have', L('have / has ile neyin olduğunu söyle', 'Say what you have with have / has'), 'It has a… / I have a…', 'The learner uses "have" or "has" correctly, e.g. "It has a red ring", "I have a camera".'),
      g('whose', L("'s ile birinin eşyasını söyle", "Use 's for someone's thing"), "my sister's camera", "The learner uses possessive 's correctly, e.g. \"my brother's phone\", or asks \"Whose…?\"."),
    ],
    minutes: '3-4',
  },
  'vs-a1-neighbour-chat': {
    partner: 'Rosa',
    partnerRole: L('yeni komşun', 'your new neighbour'),
    intro: L('Apartmana yeni taşındın, merdivende komşun Rosa ile karşılaştın. Günlük hayatınızı konuşacaksınız.', 'You just moved in and meet your neighbour Rosa on the stairs. You will talk about your everyday lives.'),
    situation: L('Yeni evine taşındın, merdivende komşun Rosa ile karşılaştın.', 'You just moved in and meet your neighbour Rosa on the stairs.'),
    firstLine: 'Oh, hello! Do you live here now?',
    goals: [
      g('routine', L('Kendi gününden bir şey söyle', 'Say something about your day'), 'I work… / I live…', 'The learner says something they do regularly with present simple, e.g. "I work in a bank".'),
      g('third', L('Başka biri için -s ile söyle', 'Say it about someone else with -s'), 'My brother plays…', 'The learner uses he/she/it with a correct -s verb, e.g. "My sister lives in Ankara".'),
      g('negative', L("don't / doesn't ile olumsuz söyle", "Say a negative with don't / doesn't"), "I don't drive.", 'The learner uses "don\'t", "do not", "doesn\'t" or "does not" correctly.'),
      g('question', L("Rosa'ya Do you…? ile soru sor", 'Ask Rosa with Do you…?'), 'Do you work here?', 'The learner asks a question with "Do" or "Does".'),
    ],
    minutes: '3-4',
  },
  'vs-a1-gym-signup': {
    partner: 'Tom',
    partnerRole: L('spor salonu görevlisi', 'gym receptionist'),
    intro: L('Spor salonuna kaydolmak istiyorsun. Tom hangi gün ve saatte geleceğini, ne sıklıkla spor yaptığını soracak.', 'You want to join the gym. Tom will ask which days and times you come and how often you do sport.'),
    situation: L('Spor salonuna kaydolmaya geldin, resepsiyonda Tom var.', 'You come to join the gym and Tom is at the desk.'),
    firstLine: 'Hi there! Do you want to join the gym?',
    goals: [
      g('time', L('Bir saat söyle (at)', 'Say a time with at'), 'at seven o\'clock', 'The learner says a time with "at", e.g. "at 7", "at six thirty".'),
      g('day', L('Bir gün ya da zaman söyle (on / in)', 'Say a day or part of day (on / in)'), 'on Monday / in the morning', 'The learner uses "on" with a day or "in" with the morning/afternoon/evening correctly.'),
      g('frequency', L('Ne sıklıkla yaptığını söyle', 'Say how often'), 'I usually… / I never…', 'The learner uses always, usually, often, sometimes or never in a correct sentence.'),
      g('question', L('Tom\'a What time…? ile soru sor', 'Ask Tom with What time…?'), 'What time do you open?', 'The learner asks a question with "What time" or "When".'),
    ],
    minutes: '3-4',
  },
  'vs-a1-city-directions': {
    partner: 'Ana',
    partnerRole: L('şehirde bir yerli', 'a local in the city'),
    intro: L('Yeni bir şehirde yolunu kaybettin. Ana sana yardım etmek istiyor. Yeri sorup tarifi anlayacaksın.', 'You are lost in a new city. Ana wants to help. You will ask about places and follow the directions.'),
    situation: L('Yeni bir şehirde yolunu kaybettin, haritana bakarken Ana yanına geldi.', 'You are lost in a new city; while you look at your map, Ana comes over.'),
    firstLine: 'Hi! You look lost. Can I help?',
    goals: [
      g('is-there', L('Is there…? ile bir yer sor', 'Ask about a place with Is there…?'), 'Is there a café near here?', 'The learner asks "Is there…?" or "Are there…?".'),
      g('there-is', L('there is / there are ile söyle', 'Say it with there is / there are'), 'There is a bank on…', 'The learner uses "there is" or "there are" in a statement.'),
      g('place', L('Bir yerin konumunu söyle', 'Say where something is'), 'next to / behind / on', 'The learner uses in, on, under, next to, behind or near correctly about a place.'),
      g('adjective', L('Sıfat + isim kullan', 'Use adjective + noun'), 'a big park / a small street', 'The learner puts an adjective before a noun correctly, e.g. "a big bridge".'),
    ],
    minutes: '3-4',
  },
  'vs-a1-party-hobbies': {
    partner: 'Leo',
    partnerRole: L('partideki arkadaş', 'friend at the party'),
    intro: L("Bir arkadaş partisindesin. Leo ile neleri sevdiğinizi ve şu an partide neler olduğunu konuşacaksınız.", "You are at a friend's party. You and Leo will talk about what you like and what is happening at the party now."),
    situation: L('Bir arkadaşının partisindesin, müzik çalıyor, Leo yanına geldi.', "You are at a friend's party, music is playing and Leo comes over."),
    firstLine: 'Hey! Great party, right? What do you like doing at the weekend?',
    goals: [
      g('like', L('Sevdiğin bir şeyi söyle', 'Say what you like'), 'I like dancing / I love films', 'The learner uses "like" or "love" with a noun or an -ing verb.'),
      g('object', L('me / him / her / them kullan', 'Use me / him / her / them'), 'I like her. / Call me!', 'The learner uses an object pronoun (me, him, her, us, them) correctly.'),
      g('now', L('Şu an ne olduğunu söyle', 'Say what is happening now'), 'Tom is dancing now.', 'The learner uses present continuous (am/is/are + -ing) correctly.'),
      g('question', L("Leo'ya şimdiki zamanla soru sor", 'Ask Leo in the present continuous'), 'Are you having fun?', 'The learner asks a present continuous question, e.g. "What are you drinking?".'),
    ],
    minutes: '3-4',
  },
  'vs-a1-grocery': {
    partner: 'Mr Patel',
    partnerRole: L('market sahibi', 'shop owner'),
    intro: L('Akşam yemeği için markettesin. Mr Patel ne istediğini ve ne kadar istediğini soracak.', 'You are at the shop to buy food for dinner. Mr Patel will ask what you want and how much.'),
    situation: L('Akşam yemeği için alışverişe çıktın, mahalle marketinde Mr Patel var.', 'You go shopping for dinner and Mr Patel is in the corner shop.'),
    firstLine: 'Good evening! What can I get you today?',
    goals: [
      g('can-i', L('Can I…? ya da Could you…? ile iste', 'Ask with Can I…? or Could you…?'), 'Can I have some bread?', 'The learner asks politely with "Can I", "Could I" or "Could you".'),
      g('some-any', L('some / any kullan', 'Use some / any'), 'some tomatoes / any milk', 'The learner uses "some" or "any" correctly.'),
      g('how-much', L('How much / How many ile sor', 'Ask How much / How many'), 'How much is it?', 'The learner asks a question with "How much" or "How many".'),
      g('can', L("can / can't ile bir şey söyle", "Say something with can / can't"), "I can't carry it.", 'The learner uses "can" or "can\'t" in a statement.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-weekend-chat': {
    partner: 'Maya',
    partnerRole: L('kurs arkadaşı', 'classmate'),
    intro: L('Pazartesi sabahı kursta Maya ile karşılaştın. Hafta sonu neler yaptığınızı anlatacaksınız.', 'It is Monday morning at the course and you meet Maya. You will tell each other about your weekend.'),
    situation: L('Pazartesi sabahı, kursta Maya ile karşılaştın.', 'It is Monday morning and you meet Maya at the course.'),
    firstLine: 'Good morning! How was your weekend?',
    goals: [
      g('was', L('was / were ile anlat', 'Tell it with was / were'), 'It was great. / We were tired.', 'The learner uses "was" or "were" correctly.'),
      g('regular', L('-ed ile geçmiş zaman kullan', 'Use a past -ed verb'), 'I visited… / I stayed…', 'The learner uses a regular past verb with -ed correctly.'),
      g('irregular', L('Düzensiz bir geçmiş fiil kullan', 'Use an irregular past verb'), 'I went… / I saw…', 'The learner uses an irregular past verb correctly, e.g. went, saw, bought, met.'),
      g('question', L("Maya'ya Did you…? ile soru sor", 'Ask Maya with Did you…?'), 'Did you go out?', 'The learner asks a past question with "Did".'),
    ],
    minutes: '3-4',
  },
};

export function unitSceneFor(sceneId: string | undefined): UnitScene | undefined {
  return sceneId ? UNIT_SCENES[sceneId] : undefined;
}
