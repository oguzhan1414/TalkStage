import { L } from './build';
import type { Loc } from './types';

/**
 * The written unit-end scenes: the last step of each unit ("Mivo ile: …", `sceneId` in the unit file).
 * Mivo is the learner's friend and talks WITH them, in English, as himself (docs/mivo_karakter.md). The coach Atlas
 * gives the notes; Mivo never corrects out loud. Goals come from what the unit taught; the server marks a goal once
 * the learner's own English does it (backend app/api/routes/freechat_session.py).
 *
 * For the model (English): `facts` = what Mivo may share about himself here, `ending` = the story moment that closes
 * the call, goal `check` = what counts, goal `nudge` = how Mivo can open a natural chance.
 * For the learner: `intro`, `situation`, goal `label` and `hint`.
 * A scene that is not here falls back to the old free rehearsal.
 */
export type UnitSceneGoal = { id: string; label: Loc; hint: string; check: string; nudge: string };

export type UnitScene = {
  partner: string;
  partnerRole: Loc;
  /** The card's short story of the scene ("what happens"). */
  intro: Loc;
  /** Where and when (shown on the card, context for Mivo). */
  situation: Loc;
  /** Mivo's first line, in English, said directly to the learner. */
  firstLine: string;
  /** What Mivo may share about himself in this scene (English, for the model). */
  facts: string;
  /** The story moment that ends the call (English, for the model). */
  ending: string;
  goals: UnitSceneGoal[];
  /** Rough length shown on the card. */
  minutes: string;
};

const g = (id: string, label: Loc, hint: string, check: string, nudge: string): UnitSceneGoal => ({ id, label, hint, check, nudge });
const FRIEND = L('arkadaşın', 'your friend');

export const UNIT_SCENES: Record<string, UnitScene> = {
  'vs-a1-first-day': {
    partner: 'Mivo',
    partnerRole: L('kursun konuşma arkadaşı', 'the course conversation buddy'),
    intro: L('Kursun ilk günü. Kursun konuşma arkadaşı Mivo yanına oturuyor. Onunla tanış: kendini anlat, onu da tanı.', "First day of the course. Mivo, the course's conversation buddy, sits next to you. Meet him: tell him about you and get to know him."),
    situation: L('Dil kursunun ilk günü, ders başlamadan önce.', 'The first day at the language school, before the lesson.'),
    firstLine: "Hi! I'm Mivo. Is this seat free?",
    facts:
      'You are 22. You are the volunteer conversation buddy at this language school on Mondays. You are not from Bristol: you lived in five cities because your mum is an interpreter. In the evenings you work at a small radio station. Maya, a new student from Spain, is also in the class today. You are happy and a little nervous because you do not know the new students yet.',
    ending: 'Ana walks into the classroom to make a short announcement and the lesson is about to start. You say you are glad to meet them and ask to see them next Monday.',
    goals: [
      g('intro', L('Kendini tanıt', 'Introduce yourself'), "I'm… / I am…", 'says who they are with "I am" or "I\'m" (their name, or that they are a new student).', 'Ask their name, or whether they are new here.'),
      g('from', L('Nereli olduğunu söyle', 'Say where you are from'), "I'm from…", 'says which country or city they are from.', 'Say you are not from Bristol either, then ask where they are from.'),
      g('negative', L('Bir şeyin olumsuzunu söyle', 'Say something is not true'), "I'm not… / It isn't…", 'uses a correct negative of be ("I\'m not", "is not", "isn\'t", "aren\'t").', 'Make one friendly wrong guess about them, e.g. "Are you a teacher?", so they can say "No, I\'m not."'),
      g('question', L("Mivo'ya bir soru sor", 'Ask Mivo a question'), 'Are you…? / Is…?', 'asks you a question with be, e.g. "Are you a student?" or "Is Maya new?".', 'Share something small about yourself and pause, so they can ask you back.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-gift-shop': {
    partner: 'Mivo',
    partnerRole: FRIEND,
    intro: L("Mivo'nun annesinin doğum günü yaklaşıyor ve Mivo kararsız. Hediyelik eşya dükkânında birlikte ona bir hediye seçin.", "Mivo's mum's birthday is coming and he can't decide. Choose a present for her together in the gift shop."),
    situation: L('Bristol merkezde küçük bir hediyelik eşya dükkânı.', 'A small gift shop in the centre of Bristol.'),
    firstLine: "Help! It's my mum's birthday on Friday. What can I buy?",
    facts:
      "Your mum lives in Lisbon now. She loves tea, books and the colour blue. In the shop you can see cups, postcards, umbrellas, pens, bags, a big blue teapot and small red notebooks. You have about twenty pounds. You are bad at choosing presents.",
    ending: 'The shop assistant says the shop is closing in five minutes. You pick the present they liked, thank them, and say your mum will love it.',
    goals: [
      g('article', L('Bir eşyayı a / an ile söyle', 'Name a thing with a / an'), 'a cup / an umbrella', 'names one thing with a correct "a" or "an", e.g. "a cup", "an umbrella".', 'Ask what one thing they would buy for their own mum.'),
      g('this-that', L('this / that ile bir şey göster', 'Point at something with this / that'), 'this cup / those pens', 'uses "this", "that", "these" or "those" correctly with a noun.', 'Pick something up and ask "What about this?", or point far away.'),
      g('plural', L('Çoğul bir şey söyle', 'Talk about more than one'), 'two postcards / books', 'uses a correct plural noun, e.g. "two postcards", "books".', 'Ask how many postcards or notebooks you should buy.'),
      g('question', L('What ya da Where ile soru sor', 'Ask with What or Where'), 'What is this? / Where is…?', 'asks a question starting with "What" or "Where".', 'Look confused at a strange object, so they can ask what it is.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-lost-property': {
    partner: 'Mivo',
    partnerRole: FRIEND,
    intro: L('Mivo altın rengi kulaklığını otobüste unuttu. Kayıp eşya bürosunda raflara bakıp eşyaları birlikte tarif edin.', 'Mivo left his gold headphones on the bus. Look at the shelves in the lost property office together and describe the things.'),
    situation: L('Otobüs şirketinin kayıp eşya bürosu.', "The bus company's lost property office."),
    firstLine: 'Oh no. My headphones! I think they are on the bus.',
    facts:
      "Your headphones are gold and big. They were a present from your mum. On the lost property shelf there are a black bag, a red umbrella, a blue hat, a woman's green coat, a child's yellow ball and a pair of gold headphones (yours). You are worried and a bit dramatic about it.",
    ending: 'You finally find your gold headphones on the shelf, hug them, and thank the learner for helping. The office is closing.',
    goals: [
      g('my', L('my / your ile sahiplik söyle', 'Say whose it is with my / your'), 'my bag / your headphones', 'uses "my" or "your" correctly with a noun.', 'Hold up something and ask "Is this your umbrella?"'),
      g('his-her', L('his / her ile başkasından bahset', 'Talk about someone with his / her'), 'her coat / his hat', 'uses "his" or "her" correctly with a noun.', "Point at the woman's coat or the child's ball and wonder whose it is."),
      g('have', L('have / has ile neyin olduğunu söyle', 'Say what you have with have / has'), 'I have… / It has…', 'uses "have" or "has" correctly.', 'Ask if they have headphones too, or what their bag has inside.'),
      g('whose', L("'s ile birinin eşyasını söyle", "Use 's for someone's thing"), "Mivo's headphones / Whose…?", "uses possessive 's correctly, e.g. \"Mivo's headphones\", or asks \"Whose…?\".", 'Look at the shelf full of things and say you do not know who they belong to.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-neighbour-chat': {
    partner: 'Mivo',
    partnerRole: FRIEND,
    intro: L('Mivo seni kendi sokağında gezdiriyor. Günlerinizi karşılaştırın: kim ne zaman kalkar, ne yapar?', 'Mivo shows you his street. Compare your days: who gets up when, who does what?'),
    situation: L("Mivo'nun sokağı, Rosa'nın kafesinin yakını, sabah.", "Mivo's street near Rosa's café, in the morning."),
    firstLine: 'This is my street! I live here, near Rosa\'s café.',
    facts:
      'You get up late, at ten, because you work at the radio in the evenings. You buy coffee at Rosa\'s café every day. Rosa gets up at six. Mr Patel, your old neighbour, walks in the park every morning. You do not cook, and you do not drive.',
    ending: 'Mr Patel waves from across the street and calls you over to help him with a box. You say you have to go and that you will see them on Monday.',
    goals: [
      g('routine', L('Kendi gününden bir şey söyle', 'Say something about your day'), 'I get up… / I work…', 'says something they do regularly with present simple, e.g. "I get up at seven".', 'Say when you get up, then ask about their morning.'),
      g('third', L('Başka biri için -s ile söyle', 'Say it about someone else with -s'), 'My sister works… / He lives…', 'uses he/she/it with a correct -s verb, e.g. "My sister lives in Ankara".', 'Ask about someone in their family or a friend.'),
      g('negative', L("don't / doesn't ile olumsuz söyle", "Say a negative with don't / doesn't"), "I don't drive.", 'uses "don\'t", "do not", "doesn\'t" or "does not" correctly.', 'Tell them you do not cook or drive, then ask if they do.'),
      g('question', L("Mivo'ya Do you…? ile soru sor", 'Ask Mivo with Do you…?'), 'Do you work…? / Does Rosa…?', 'asks a question with "Do" or "Does".', 'Mention your radio job briefly and pause, so they can ask about it.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-gym-signup': {
    partner: 'Mivo',
    partnerRole: FRIEND,
    intro: L('Mivo spora başlamak istiyor ama yalnız gitmek istemiyor. Birlikte spor salonuna kaydolun; günleri ve saatleri ayarlayın.', "Mivo wants to start the gym but doesn't want to go alone. Sign up together and agree on the days and times."),
    situation: L('Spor salonunun girişi, kayıt masasının önü.', 'The gym entrance, at the sign-up desk.'),
    firstLine: 'Okay, I really want to start the gym. Do you want to come with me?',
    facts:
      'You never do sport, and you sometimes play football with Leo. You work at the radio on Tuesday and Wednesday evenings. You are free on Monday and Thursday after seven, and on Saturday mornings. The gym opens at six in the morning and closes at ten at night. You usually sleep late on Sundays.',
    ending: 'The receptionist calls you both to sign the form. You say see you on the day and time you agreed, and promise not to be late.',
    goals: [
      g('time', L('Bir saat söyle (at)', 'Say a time with at'), "at seven o'clock", 'says a time with "at", e.g. "at seven", "at six thirty".', 'Ask what time is good for them.'),
      g('day', L('Bir gün ya da gün bölümü söyle', 'Say a day or part of the day'), 'on Monday / in the morning', 'uses "on" with a day or "in" with the morning/afternoon/evening correctly.', 'Ask which day or part of the day they prefer.'),
      g('frequency', L('Ne sıklıkla yaptığını söyle', 'Say how often'), 'I usually… / I never…', 'uses always, usually, often, sometimes or never in a correct sentence.', 'Admit you never do sport, then ask how often they do.'),
      g('question', L('What time ya da When ile soru sor', 'Ask with What time or When'), 'What time do you…?', 'asks a question with "What time" or "When".', 'Say you have work some evenings and pause, so they can ask when.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-city-directions': {
    partner: 'Mivo',
    partnerRole: FRIEND,
    intro: L("Mivo'nun telefonu kapandı ve yeni bir semtte kayboldunuz. Senin haritana göre kafe parkın yanında, köprünün arkasında; bankadan sola dönülüyor. Mivo'ya yolu sen göster.", "Mivo's phone died and you're lost in a new area. On your map the café is next to the park, behind the bridge; you turn left at the bank. Guide Mivo there."),
    situation: L("Bristol'da yeni bir semt, akşamüstü.", 'A new part of Bristol, late afternoon.'),
    firstLine: 'Uh-oh. My phone is dead. Where are we?',
    facts:
      'You want to go to the Blue Moon café to meet Leo. You can see a big bank, a small shop, a bus stop and a bridge. You cannot see the park yet. The learner has the map, not you. You are hungry and a bit dramatic.',
    ending: 'You see the Blue Moon café sign and Leo waving at the window. You tell the learner they are a great guide.',
    goals: [
      g('is-there', L('Is there…? ile bir yer sor', 'Ask about a place with Is there…?'), 'Is there a bank near here?', 'asks "Is there…?" or "Are there…?".', 'Say you cannot see much from where you stand, so they can ask what is around.'),
      g('there-is', L('there is / there are ile söyle', 'Say it with there is / there are'), 'There is a park…', 'uses "there is" or "there are" in a statement.', 'Ask what they can see on the map.'),
      g('place', L('Bir yerin konumunu söyle', 'Say where something is'), 'next to / behind / near', 'uses in, on, under, next to, behind or near correctly about a place.', 'Ask where exactly the café is.'),
      g('imperative', L('Yol tarifi ver', 'Give a direction'), 'Turn left. / Go straight.', 'gives a direction with an imperative, e.g. "Turn left", "Go straight".', 'Stop at the corner and ask which way to go.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-party-hobbies': {
    partner: 'Mivo',
    partnerRole: FRIEND,
    intro: L("Leo'nun evinde parti var. Mivo'yla neleri sevdiğinizi ve şu an partide kimin ne yaptığını konuşun.", "There's a party at Leo's. Talk with Mivo about what you like and what everyone is doing at the party right now."),
    situation: L("Leo'nun evinde akşam partisi, müzik çalıyor.", "An evening party at Leo's place, music playing."),
    firstLine: "Wow, Leo's party is so loud! Do you know these people?",
    facts:
      'Right now Leo is playing the guitar, Maya is dancing, Tom is eating a very big piece of cake and Rosa is talking on the phone. You love dancing but you are very bad at it. You like old music and pizza. You do not like loud parties very much, but you love Leo.',
    ending: 'Leo starts a new song and asks everybody to dance. You pull the learner to the dance floor, laughing.',
    goals: [
      g('like', L('Sevdiğin bir şeyi söyle', 'Say what you like'), 'I like dancing / I love pizza', 'uses "like" or "love" with a noun or an -ing verb.', 'Say what you love, then ask what they like doing at parties.'),
      g('object', L('me / him / her / them kullan', 'Use me / him / her / them'), 'I know her. / Ask him!', 'uses an object pronoun (me, him, her, us, them) correctly.', 'Point at Maya or Leo and ask if they know them.'),
      g('now', L('Şu an ne olduğunu söyle', 'Say what is happening now'), 'Tom is eating cake.', 'uses present continuous (am/is/are + -ing) correctly.', 'Say you cannot see Rosa or Tom and ask what they are doing.'),
      g('question', L("Mivo'ya şimdiki zamanla soru sor", 'Ask Mivo in the present continuous'), 'What are you drinking?', 'asks a present continuous question, e.g. "Are you having fun?".', 'Hold your drink and smile without saying what it is, so they can ask.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-grocery': {
    partner: 'Mivo',
    partnerRole: FRIEND,
    intro: L('Mivo bu akşam ikiniz için yemek yapmak istiyor ama yemek yapmayı bilmiyor. Markette birlikte alışveriş listesini halledin.', "Mivo wants to cook dinner for you both tonight but he can't cook. Do the shopping list together at the shop."),
    situation: L('Mahalle marketi, akşam.', 'The corner shop, in the evening.'),
    firstLine: "I want to cook dinner tonight. But… I can't cook. Can you help me?",
    facts:
      'You want to make pasta with tomato sauce. At home you have some pasta and salt, but no tomatoes, no cheese and no bread. You have ten pounds. Last time you cooked, you burned the rice. You can make tea and toast, nothing more.',
    ending: 'You get to the checkout with everything. You pay, say dinner is at eight at your place, and promise not to burn it.',
    goals: [
      g('can-i', L('Can I…? ya da Could you…? ile iste', 'Ask with Can I…? or Could you…?'), 'Could you get the cheese?', 'asks politely with "Can I", "Could I", "Can you" or "Could you".', 'Say your hands are full of shopping.'),
      g('some-any', L('some / any kullan', 'Use some / any'), 'some tomatoes / any bread', 'uses "some" or "any" correctly.', 'Ask if they think you need tomatoes or bread.'),
      g('how-much', L('How much / How many ile sor', 'Ask How much / How many'), 'How many tomatoes?', 'asks a question with "How much" or "How many".', 'Pick up a box of tomatoes and say you are not sure about the price.'),
      g('can', L("can / can't ile bir şey söyle", "Say something with can / can't"), "I can cook pasta.", 'uses "can" or "can\'t" in a statement.', 'Tell them you can only make tea and toast, then ask what they can cook.'),
    ],
    minutes: '3-4',
  },
  'vs-a1-weekend-chat': {
    partner: 'Mivo',
    partnerRole: FRIEND,
    intro: L('Pazartesi sabahı, kursta Mivo ile buluştun. Hafta sonu neler yaptığınızı anlatın.', 'Monday morning at the course, you meet Mivo. Tell each other about your weekend.'),
    situation: L('Pazartesi sabahı, kursun koridoru.', 'Monday morning, in the school corridor.'),
    firstLine: 'Hey, good morning! How was your weekend?',
    facts:
      'On Saturday you went to the coast with friends from the radio. You recorded the sound of the sea for your podcast. It was very windy and cold, and you lost your hat in the wind. On Sunday you stayed at home and watched a film. You are a bit tired.',
    ending: 'The bell rings and the lesson starts. You say you are really glad you met the learner, and see them after class.',
    goals: [
      g('was', L('was / were ile anlat', 'Tell it with was / were'), 'It was great. / We were tired.', 'uses "was" or "were" correctly.', 'Ask how their weekend was, or how the weather was.'),
      g('regular', L('-ed ile geçmiş zaman kullan', 'Use a past -ed verb'), 'I visited… / I stayed…', 'uses a regular past verb with -ed correctly.', 'Say you stayed at home on Sunday and ask about theirs.'),
      g('irregular', L('Düzensiz bir geçmiş fiil kullan', 'Use an irregular past verb'), 'I went… / I saw…', 'uses an irregular past verb correctly, e.g. went, saw, bought, met.', 'Tell them you went to the coast, then ask where they went.'),
      g('question', L("Mivo'ya Did you…? ile soru sor", 'Ask Mivo with Did you…?'), 'Did you have fun?', 'asks a past question with "Did".', 'Mention your hat story but stop halfway, so they can ask what happened.'),
    ],
    minutes: '3-4',
  },
};

export function unitSceneFor(sceneId: string | undefined): UnitScene | undefined {
  return sceneId ? UNIT_SCENES[sceneId] : undefined;
}
