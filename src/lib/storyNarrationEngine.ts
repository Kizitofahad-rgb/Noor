import type { ProphetStory } from './storiesData';
import { spatial3DSound, type SoundscapeType } from './spatialAudio3d';

function normalizeSpokenName(story: ProphetStory): string {
  const raw = story.name.trim();
  if (/^(Prophet|Maryam|Luqman|Ashab)/i.test(raw)) {
    return raw;
  }
  return `Prophet ${raw}`;
}

function cleanPeriodJoin(items: string[]): string {
  return items
    .map((s) => s.trim().replace(/\.+$/, ''))
    .filter(Boolean)
    .join('. ');
}

/**
 * Transforms authentic Quranic and classical prophetic chronicles into an immersive 4-act spoken screenplay
 * with zero duplicate section repetition across all 20 stories.
 */
export function generateAdventuristicScript(story: ProphetStory): {
  opening: string;
  epicChronicle: string;
  climacticMoment: string;
  wisdomLegacy: string;
} {
  const displayName = normalizeSpokenName(story);
  const era = story.eraAndLocation || 'ancient lands of faith';

  const climacticMap: Record<string, string> = {
    adam:
      'Breathed into life from the varied clays of the earth, the angels bowed in awe at the breadth of his sacred knowledge. When he stumbled, he did not flee in pride—he bowed his forehead in humble tears: "Our Lord, we have wronged ourselves." And from that tear of repentance, humanity found its eternal pathway home.',
    idris:
      'Before ink or woven linen existed, Idris lifted the reed pen in quiet devotion, teaching humanity to measure the stars, preserve sacred wisdom, and walk with modesty. Praised in Surah Maryam as a Siddiq and a Prophet, Allah raised him to a sublime station—where, centuries later during the Night Journey of Al-Isra wal-Mi’raj, he greeted the Final Messenger in the fourth heaven with brotherly peace.',
    nuh:
      'Miles from any ocean, beneath a scorching sun and relentless mockery from proud nobles, his hammer struck against colossal timber. Then the gates of heaven opened. Torrents from above met surging springs from the deep abyss—yet upon the towering waves, the Ark glided safely under the watchful eye of Allah.',
    hud:
      'Boasting behind the towering pillars of Iram, the mighty people of Ad mocked every call to humility. When a dense dark cloud rolled across the horizon, they celebrated—until Hud warned that it carried a freezing gale. For seven nights and eight relentless days the roaring wind swept over their fortresses, while Hud and the faithful walked out untouched.',
    saleh:
      'Before the eyes of Thamud, the solid sandstone mountain cleaved open and a majestic she-camel emerged as a living covenant of sacred trust. When nine conspirators broke that trust in the darkness of night, Saleh warned them for three quiet days—and at the fourth dawn, a single mighty cry silenced their stone palaces forever.',
    ibrahim:
      'Cast into a roaring inferno by the tyrant Nimrod, Ibrahim whispered with quiet certainty: "Allah is sufficient for us, and He is the best Disposer of affairs." In an instant, the blazing furnace cooled into a garden of peace. Fire obeys its Creator before it can touch the friend of God.',
    ismail:
      'Left in the parched valley of Bakkah as an infant, his tiny heel struck the dry earth and the blessed spring of Zamzam burst forth. Years later, facing the supreme vision of sacrifice, young Ismail answered without hesitation: "O my father, do as you are commanded—you will find me among the steadfast." And heaven sent down a noble ransom.',
    yusuf:
      'From the cold silence of a desert well, through years of unjust imprisonment in Egypt, Yusuf never traded his integrity for comfort. When providence raised him to govern the royal storehouses and his trembling brothers stood before him, he pardoned them with breathtaking grace: "No blame will there be upon you today. May Allah forgive you."',
    ayyub:
      'Wealth, family, and health vanished—yet Ayyub’s tongue never uttered a word of complaint for eighteen years of trial. Turning in quiet courtesy, he prayed: "Adversity has touched me, and You are the Most Merciful of the merciful." Allah commanded him to strike the earth—and a cool healing spring restored his body and doubled every blessing.',
    shuaib:
      'In the bustling caravan markets of Madyan, where merchants enriched themselves through rigged weights and hidden fraud, Shu’ayb stood alone with fearless eloquence: "I only intend reform to the best of my ability, and my success comes only through Allah." When they rejected justice, a mighty tremor settled the valley.',
    musa:
      'Trapped between Pharaoh’s thundering war chariots behind and the churning Red Sea ahead, his people cried out in despair. Standing calm upon the shore, Musa declared: "No! Indeed, with me is my Lord; He will guide me." He struck the waters with his staff—and the sea cleaved into two towering crystalline walls.',
    dawud:
      'Facing the towering armored champion Jalut with only faith and a shepherd’s sling, young Dawud brought tyranny crashing to the dust. As king, Allah softened solid iron in his bare hands and caused the very mountains and birds to echo back his Psalms of praise at dawn and dusk.',
    sulayman:
      'Hearing the whisper of a tiny ant cautioning its colony to step aside, the mightiest monarch on earth smiled in humility and thanked Allah. Through the hoopoe messenger and a palace floor of crystal over flowing water, even Queen Bilqis recognized that true sovereignty belongs to the Lord of all worlds.',
    yunus:
      'Cast into a storm-lashed sea and swallowed whole by a great whale, Yunus found himself wrapped in three layers of darkness—the night, the deep ocean, and the creature’s belly. From that abyss rose a cry of pure sincerity: "There is no deity except You, glory be to You; indeed I was among the wrongdoers"—and mercy carried him safely to shore.',
    zakariyya:
      'Watching fresh fruit appear out of season inside Maryam’s sanctuary, aging Zakariyya felt hope kindle inside his bones. Whispering a secret prayer in the stillness of the mihrab, the angels answered with glad tidings of a pure, wise son named Yahya—born to herald the truth with unwavering courage.',
    isa:
      'Born without a father to pure Maryam, speaking while still cradled in infancy to defend his mother’s honor, Isa walked gently among the weary—healing the blind and breathing life into clay by Allah’s leave. When enemies plotted against him, Allah raised him in honor to the heavens.',
    muhammad:
      'In the quiet solitude of Mount Hira, the Archangel Jibril embraced him with the first thunderous word of revelation: "Iqra—Read in the name of your Lord!" Through thirteen years of persecution, the migration to Madinah, and the universal Farewell Sermon at Arafat, his mercy reshaped human history forever.',
    maryam:
      'Alone in the pain of labor beneath a solitary date palm, Maryam cried out in exhaustion—only to hear a tender call assuring her of a fresh stream at her feet: "Shake toward you the trunk of the palm tree; it will drop fresh ripe dates upon you." Heaven honored her sincerity by naming an entire chapter of the Quran after her.',
    luqman:
      'Though humble in earthly status, Allah crowned Luqman with luminous wisdom. Sitting beside his son, he spoke of a mustard seed hidden inside stone, inside the heavens, or deep in the earth—teaching that not a single good deed escapes Allah’s sight, and that true nobility walks softly upon the earth.',
    'ashab-al-kahf':
      'Refusing to bow to royal idols, a band of faithful youths fled into a mountain cavern with their loyal dog resting at the threshold. Allah veiled them in peaceful slumber while the sun gently curved past their cave—preserving them across three centuries until they awoke in an age of faith.',
  };

  const climacticMoment =
    climacticMap[story.id] ||
    story.narrativeSections
      .map((sec) => `${sec.title}: ${sec.content[sec.content.length - 1] || sec.content[0] || ''}`)
      .join(' ');

  const opening = `Settle in and journey back across ${era}. This is the authentic chronicle of ${displayName}, known as ${story.meaning}—preserved in the Noble Quran and classical scholarship.`;

  const sectionsChronicle = story.narrativeSections
    .slice(0, 3)
    .map((s) => `${s.title}. ${s.content.slice(0, 2).join(' ')}`)
    .join(' ');

  const primaryEvidence = story.quranEvidence[0];
  const primaryLessons = cleanPeriodJoin(story.teachingsAndLessons.slice(0, 2));
  const wisdomLegacy = `The enduring legacy of ${displayName}: ${primaryLessons}.${
    primaryEvidence
      ? ` As preserved in ${primaryEvidence.citation}: "${primaryEvidence.translation}"`
      : ''
  } Carry this light into your day.`;

  return {
    opening,
    epicChronicle: sectionsChronicle,
    climacticMoment,
    wisdomLegacy,
  };
}

export function getFullAdventuristicNarration(story: ProphetStory): string {
  const parts = generateAdventuristicScript(story);
  return `${parts.opening} ... ${parts.epicChronicle} ... ${parts.climacticMoment} ... ${parts.wisdomLegacy}`;
}

export { spatial3DSound, type SoundscapeType };

export const ambientSoundscape = {
  start: (preset?: SoundscapeType) => spatial3DSound.start(preset),
  stop: () => spatial3DSound.stop(),
  setVolume: (v: number) => spatial3DSound.setVolume(v),
  setPreset: (p: SoundscapeType) => spatial3DSound.setPreset(p),
  set3DSpatial: (enabled: boolean) => spatial3DSound.set3DSpatial(enabled),
  getIsPlaying: () => spatial3DSound.getIsPlaying(),
};
