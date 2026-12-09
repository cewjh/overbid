export interface FallbackThemeItem {
  slug: string;
  title: {
    tr: string;
    en: string;
  };
  bgR2Key: string;
}

export const FALLBACK_THEMES: ReadonlyArray<FallbackThemeItem> = [
  {
    slug: "dream-room",
    title: { tr: "İkonik Lüks Çatı Katı", en: "Iconic Luxury Dream Loft" },
    bgR2Key: "themes/dream-room/bg.webp",
  },
  {
    slug: "pirate-ship",
    title: { tr: "Korsan Kalyonu Güvertesi", en: "Pirate Galleon Deck" },
    bgR2Key: "themes/pirate-ship/bg.webp",
  },
  {
    slug: "zombie-crew",
    title: { tr: "Zombi Sığınağı Ekibi", en: "Zombie Bunker Crew" },
    bgR2Key: "themes/zombie-crew/bg.webp",
  },
  {
    slug: "pizza-craft",
    title: {
      tr: "Usta İşi Pizza: Taş Fırın Atölyesi",
      en: "Pizza Craft: Stone Oven Atelier",
    },
    bgR2Key: "themes/pizza-craft/bg.webp",
  },
  {
    slug: "car-garage",
    title: { tr: "Özel Garaj", en: "Private Garage" },
    bgR2Key: "themes/car-garage/bg.webp",
  },
  {
    slug: "desert-island",
    title: {
      tr: "Issız Ada Hayatta Kalma",
      en: "Desert Island Survival",
    },
    bgR2Key: "themes/desert-island/bg.webp",
  },
  {
    slug: "breakfast-table",
    title: {
      tr: "Serpme Kahvaltı Sofrası",
      en: "Turkish Breakfast Feast",
    },
    bgR2Key: "themes/breakfast-table/bg.webp",
  },
  {
    slug: "lakeside-camp",
    title: {
      tr: "Gölde Kamp & Hayatta Kalma",
      en: "Lakeside Wilderness Camp",
    },
    bgR2Key: "themes/lakeside-camp/bg.webp",
  },
  {
    slug: "cigkofte-durum",
    title: {
      tr: "Efsane Çiğköfte Dürüm",
      en: "Legendary Cigkofte Wrap",
    },
    bgR2Key: "themes/cigkofte-durum/bg.webp",
  },
];
