export const common = {
  brand: {
    name: "Mahsool",
    nameOther: "محصول",
    tagline: "The AI agent behind every Liwa family farm.",
  },
  nav: {
    farms: "Farms",
    how: "How it works",
    agents: "Agents",
    host: "Host",
    cart: "Cart",
    switchLanguage: "العربية",
    menu: "Menu",
    close: "Close",
    skip: "Skip to content",
  },
  actions: {
    back: "Back",
    next: "Next",
    cancel: "Cancel",
    confirm: "Confirm",
    save: "Save",
    send: "Send",
    retry: "Try again",
    learnMore: "Learn more",
    viewAll: "View all",
    loading: "Loading",
  },
  demo: {
    chip: "Demo farm",
    long: "Demo data. Our first pilot farms from Liwa will replace it.",
  },
  pictures: {
    alt: "Illustration",
    note: "Pictures are illustrations made with AI. They are not photos of these farms or of their goods.",
    farmPhoto: "Farm photo",
    photoAlt: "Photo from the farm",
    noteMixed:
      "Pictures marked \u201cFarm photo\u201d were taken by the farm itself. The others are illustrations made with AI, not photos of these farms or of their goods.",
  },
  footer: {
    line: "Built in the UAE for the family farms of Al Dhafra.",
    hackathon: "Tatweer Hackathon, Edition 2 · Community track",
    team: "Team Last Commit",
    privacy: "We only keep your details if you say yes.",
    openSource: "Open source on GitHub",
  },
  units: {
    kg: "kg",
    box: "box",
    boxes: "boxes",
    each: "each",
  },
  errors: {
    generic: "Something went wrong. Please try again.",
    notFoundTitle: "This page is not on the map.",
    notFoundBody: "The link may be old, or the farm may have moved.",
    goHome: "Back to the start",
  },
};

export type CommonDictionary = typeof common;
