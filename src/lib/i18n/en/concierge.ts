export const concierge = {
  open: "Ask the host",
  close: "Close",
  title: "Mudheef",
  subtitle: "The farm's host",
  honest: "An AI agent. It reads this farm's shop and suggests; it cannot order for you or change anything.",
  hello: "Welcome to {farm}. Ask me about the dates, a gift, or coming to visit.",
  placeholder: "Ask about this farm",
  send: "Send",
  thinking: "Mudheef is looking at the shop",
  suggestions: ["What should I bring as a gift?", "Which dates are soft and sweet?", "Can we visit this weekend?"],
  offline: "The host agent is offline right now. You can still order from the shop or ask for a visit below.",
  errors: {
    rate: "That is a lot of questions at once. Give it a minute.",
    generic: "The host could not answer just now. Please try again.",
  },
  basket: {
    title: "Suggested basket",
    add: "Add all to basket",
    added: "In your basket",
    view: "See basket",
    gone: "No longer available",
  },
  visit: {
    title: "Suggested visit",
    line: "{day} · {slot} · {n} people",
    use: "Use this in the visit form",
  },
};

export type ConciergeDictionary = typeof concierge;
