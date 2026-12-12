export type QuestionType =
  | 'photo_mcq'
  | 'swipe_yesno'
  | 'finish_line'
  | 'chat_blank'
  | 'multi_basket'
  | 'slider_scale';

export interface QuizOption {
  id: string;
  label: string;
  points: number;
  reaction?: string;
}

export interface SliderZone {
  min: number;
  max: number;
  label: string;
  points: number;
  reaction: string;
}

export interface QuizQuestion {
  id: number;
  type: QuestionType;
  tag?: string;
  prompt: string;
  image?: string;
  chatIncoming?: string;
  chatOutgoingPrefix?: string;
  promptPrefix?: string;
  maxSelect?: number;
  sliderZones?: SliderZone[];
  options?: QuizOption[];
  yesOption?: QuizOption;
  noOption?: QuizOption;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    type: 'photo_mcq',
    prompt: 'Что это за артефакт?',
    image: 'assets/bag_of_bags.webp',
    options: [
      {
        id: '1a',
        label: 'Пакет с пакетами — запас дома',
        points: 5,
        reaction: 'База. Без этого даже ипотеку не дают',
      },
      {
        id: '1b',
        label: 'Современное искусство',
        points: 3,
        reaction: 'Инсталляция «Экономия 9 рублей на кассе»',
      },
      {
        id: '1c',
        label: 'Подушка для дневного сна',
        points: 1,
        reaction: 'Смело, но шея утром напомнит о себе',
      },
      {
        id: '1d',
        label: 'Беру новый на кассе',
        points: 0,
        reaction: 'Мы заметили шикарную жизнь богача',
      },
    ],
  },
  {
    id: 2,
    type: 'swipe_yesno',
    tag: 'СВАЙП ДА / НЕТ',
    prompt: 'На плите есть «любимая» конфорка, а остальные три стоят просто для красоты?',
    yesOption: {
      id: '2y',
      label: 'ДА, БЛИЖНЯЯ ПРАВАЯ НАВСЕГДА',
      points: 5,
      reaction: 'Левая дальняя вообще только для кастрюль раз в год',
    },
    noOption: {
      id: '2n',
      label: 'НЕТ, ВСЕ ОДИНАКОВЫЕ',
      points: 1,
      reaction: 'Либо у тебя индукция, либо ты там почти не готовишь',
    },
  },
  {
    id: 3,
    type: 'finish_line',
    tag: 'ПРОДОЛЖИ НА АВТОМАТЕ',
    prompt: 'Закончи фразу так, как она сама звучит в голове:',
    promptPrefix: 'Надень шапку, а то...',
    options: [
      {
        id: '3a',
        label: '...я уже сам(а) надеваю, вообще-то холодно',
        points: 5,
        reaction: 'Высшая стадия просветления',
      },
      {
        id: '3b',
        label: '...уши продует',
        points: 4,
        reaction: 'Классика, проверенная тремя поколениями',
      },
      {
        id: '3c',
        label: '...менингит подхватишь',
        points: 3,
        reaction: 'Голос двора звучит уверенно',
      },
      {
        id: '3d',
        label: '...вайб и причёску собьёшь',
        points: 0,
        reaction: 'Молодость прощает сквозняки!',
      },
    ],
  },
  {
    id: 4,
    type: 'photo_mcq',
    prompt: 'Что лежит внутри этой синей банки?',
    image: 'assets/cookie_tin.webp',
    options: [
      {
        id: '4a',
        label: 'Нитки, иголки и загадочная булавка',
        points: 5,
        reaction: 'Единственно верный состав по ГОСТу',
      },
      {
        id: '4b',
        label: 'Зарядки «на всякий случай»',
        points: 4,
        reaction: 'И два провода micro-USB неизвестно от чего',
      },
      {
        id: '4c',
        label: 'Чеки и гарантия на тостер (2019)',
        points: 4,
        reaction: 'А вдруг пригодится — не выбрасывать же!',
      },
      {
        id: '4d',
        label: 'Сливочное печенье, конечно!',
        points: 0,
        reaction: 'Какая трогательная наивность...',
      },
    ],
  },
  {
    id: 5,
    type: 'chat_blank',
    tag: 'ДОПОЛНИ ПЕРЕПИСКУ',
    prompt: 'Выбери честную концовку ответа в чате:',
    chatIncoming: 'Погнали в пятницу в 22:30?',
    chatOutgoingPrefix: 'В 22:30?! Я уже ',
    options: [
      { id: '5a', label: 'собираюсь выходить', points: 0 },
      { id: '5b', label: 'вижу третий сон', points: 5 },
      { id: '5c', label: 'пью ромашковый чай', points: 4 },
      { id: '5d', label: 'думаю, когда вставать', points: 3 },
    ],
  },
  {
    id: 6,
    type: 'swipe_yesno',
    tag: 'СВАЙП ДА / НЕТ',
    prompt: 'Радовался новой сковородке или пылесосу искреннее, чем подаркам в детстве?',
    yesOption: {
      id: '6y',
      label: 'ДА, И НЕ ЖАЛЕЮ',
      points: 5,
      reaction: 'Антипригарное покрытие реально делает людей счастливыми',
    },
    noOption: {
      id: '6n',
      label: 'НЕТ, ЭТО ЖЕСТЬ',
      points: 0,
      reaction: 'Подожди пару сезонов — сам удивишься',
    },
  },
  {
    id: 7,
    type: 'photo_mcq',
    prompt: 'Подарили губку с жёстким слоем. Первая мысль?',
    image: 'assets/dish_sponge.webp',
    options: [
      {
        id: '7a',
        label: 'Ого, вот это вещь, отмоет всё!',
        points: 5,
        reaction: 'Настоящая ценительница / ценитель уюта',
      },
      {
        id: '7b',
        label: 'Ещё бы микрофибру в комплект',
        points: 4,
        reaction: 'Профессиональный подход к кухне',
      },
      {
        id: '7c',
        label: 'Красивая — пока полежит в шкафу',
        points: 3,
        reaction: 'Праздничная губка «для гостей»',
      },
      {
        id: '7d',
        label: 'Спасибо… но зачем мне губка?',
        points: 1,
        reaction: 'Поймёшь на первом пригоревшем сотейнике',
      },
    ],
  },
  {
    id: 8,
    type: 'multi_basket',
    tag: 'ВЫБЕРИ ДО 2 ВЕЩЕЙ',
    prompt: 'Зашёл чисто за хлебом. Что оказалось в корзине?',
    maxSelect: 2,
    options: [
      { id: '8a', label: 'Порошок по жёлтому ценнику', points: 3 },
      { id: '8b', label: 'Мармеладные червячки себе', points: 1 },
      { id: '8c', label: 'Свеча «для домашнего уюта»', points: 3 },
      { id: '8d', label: 'Что-то «пусть дома будет»', points: 3 },
    ],
  },
  {
    id: 9,
    type: 'slider_scale',
    tag: 'ПОЛЗУНОК 0–100',
    prompt: 'Твой идеальный выходной — где он на шкале дзена?',
    sliderZones: [
      {
        min: 0,
        max: 30,
        label: 'Гулять до утра, спать когда-нибудь потом',
        points: 1,
        reaction: 'Батарейка заряжена на максимум!',
      },
      {
        min: 35,
        max: 70,
        label: 'Кофе, прогулка и уверенно домой до девяти',
        points: 3,
        reaction: 'Золотой баланс между тусовкой и пледом',
      },
      {
        min: 75,
        max: 100,
        label: 'Тишина, чистое постельное и никому не отвечать',
        points: 5,
        reaction: 'Абсолютный тариф «Не беспокоить»',
      },
    ],
  },
  {
    id: 10,
    type: 'photo_mcq',
    prompt: 'Когда на кассе просят подтвердить 18+, ты...',
    options: [
      {
        id: '10a',
        label: 'Спокоен — всё уже давно в телефоне',
        points: 4,
        reaction: 'Никакой паники у ленты',
      },
      {
        id: '10b',
        label: 'Расцветаешь: «О, ещё молодо выгляжу!»',
        points: 5,
        reaction: 'Лучший комплимент за неделю',
      },
      {
        id: '10c',
        label: 'Три минуты роешься на дне рюкзака',
        points: 3,
        reaction: 'Очередь сзади нервно вздыхает',
      },
      {
        id: '10d',
        label: 'Удивляюсь — мне реально недавно 18!',
        points: 1,
        reaction: 'Поздравляем со свежим порогом!',
      },
    ],
  },
];
