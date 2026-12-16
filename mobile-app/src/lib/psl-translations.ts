import type { PslLanguage } from "../types/api";

const URDU_BY_LABEL: Record<string, string> = {
  congratulations: "مبارک ہو",
  excuse_me: "معاف کیجیے",
  good_bye: "خدا حافظ",
  good_morning: "صبح بخیر",
  hello: "سلام",
  how_are_you: "آپ کیسے ہیں؟",
  how_can_i_help_you: "میں آپ کی کیسے مدد کروں؟",
  yes: "جی ہاں",
  thank_you: "شکریہ",
  welcome: "خوش آمدید",
  doesnt_matter: "کوئی بات نہیں",
  dont_touch: "ہاتھ مت لگائیں",
  have_a_nice_day: "آپ کا دن اچھا گزرے",
  have_you_eaten: "کیا آپ نے کھانا کھایا؟",
  how_do_you_feel: "آپ کیسا محسوس کر رہے ہیں؟",
  how_long: "کتنی دیر؟",
  i_am_learning_sign_language: "میں اشاروں کی زبان سیکھ رہا ہوں",
  lets_go_to_a_restaurant: "چلیں کسی ریستوران چلتے ہیں",
  see_you_later: "پھر ملیں گے",
  what: "کیا؟",
};

function englishLabel(word: string): string {
  return word.replace(/_/g, " ");
}

export function signLabel(word: string, language: PslLanguage = "English"): string {
  if (language === "Urdu") return URDU_BY_LABEL[word.toLowerCase()] ?? englishLabel(word);
  return englishLabel(word);
}

export function speechLangFor(language: PslLanguage): string {
  return language === "Urdu" ? "ur-PK" : "en-US";
}
