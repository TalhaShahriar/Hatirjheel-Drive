export type Lang = 'bn' | 'en';

const DICT: Record<Lang, Record<string, string>> = {
  bn: {
    title: 'হাতিরঝিল ড্রাইভ',
    subtitle: 'Hatirjheel Drive',
    play: 'খেলুন',
    settings: 'সেটিংস',
    credits: 'কৃতজ্ঞতা',
    resume: 'চালিয়ে যান',
    restartLap: 'ল্যাপ রিস্টার্ট',
    resetCar: 'গাড়ি রিসেট',
    quitTitle: 'শিরোনামে ফিরুন',
    quality: 'গ্রাফিক্স মান',
    renderScale: 'রেন্ডার স্কেল',
    wetness: 'রাস্তার ভেজা ভাব',
    masterVol: 'মাস্টার ভলিউম',
    sfxVol: 'সাউন্ড এফেক্ট',
    ambVol: 'পরিবেশের শব্দ',
    language: 'ভাষা',
    resetDefaults: 'ডিফল্ট রিসেট',
    back: 'ফিরুন',
    carColor: 'গাড়ির রঙ',
    newBest: 'নতুন সেরা সময়!',
    wrongWay: 'ভুল পথ',
    lap: 'ল্যাপ',
    best: 'সেরা',
  },
  en: {
    title: 'হাতিরঝিল ড্রাইভ',
    subtitle: 'Hatirjheel Drive',
    play: 'Play',
    settings: 'Settings',
    credits: 'Credits',
    resume: 'Resume',
    restartLap: 'Restart Lap',
    resetCar: 'Reset Car',
    quitTitle: 'Quit to Title',
    quality: 'Quality Preset',
    renderScale: 'Render Scale',
    wetness: 'Road Wetness',
    masterVol: 'Master Volume',
    sfxVol: 'SFX Volume',
    ambVol: 'Ambience Volume',
    language: 'Language',
    resetDefaults: 'Reset to Defaults',
    back: 'Back',
    carColor: 'Car Color',
    newBest: 'New best lap!',
    wrongWay: 'Wrong way',
    lap: 'Lap',
    best: 'Best',
  },
};

let currentLang: Lang =
  typeof navigator !== 'undefined' && navigator.language?.startsWith('bn') ? 'bn' : 'en';

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang;
}

export function t(key: string): string {
  return DICT[currentLang][key] ?? DICT.en[key] ?? key;
}
