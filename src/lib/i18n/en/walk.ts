export const walk = {
  enter: "Walk the farm",
  enterHint: "Step inside. Look around, pick dates, sit in the majlis.",
  exit: "Leave the farm",
  loading: "Drawing the grove",
  failed: "Your browser can't draw the 3D farm. Everything else on this page works.",
  stylised: "Stylised 3D view. Not a survey of the real farm.",
  hint: {
    look: "Drag to look around",
    walkTouch: "Tap the sand to walk there",
    walkKeys: "Tap the sand, or use W A S D",
    pick: "Tap a bunch of dates to pick it",
  },
  sound: { on: "Turn sound on", off: "Turn sound off" },
  time: {
    label: "Time of day",
    dawn: "Dawn",
    day: "Midday",
    golden: "Golden hour",
    night: "Night",
  },
  stops: "Places on the farm",
  stations: {
    gate: {
      name: "Gate",
      title: "Welcome to {farm}",
      body: "A family grove in {village}. The palms stand eight metres apart, the way Liwa has always planted them.",
    },
    grove: {
      name: "Grove",
      title: "The grove",
      body: "The young palms along the path carry fruit you can reach. Tap a bunch to pick it.",
    },
    majlis: {
      name: "Majlis",
      title: "The majlis",
      body: "An areesh built from palm fronds. Guests are met here with coffee and dates before anything else.",
    },
    water: {
      name: "Water",
      title: "Water",
      body: "Every palm sits in its own basin. Water runs from the tank through narrow channels, one row at a time.",
    },
    mats: {
      name: "Drying mats",
      title: "Sorting and drying",
      body: "Dates are sorted by hand, dried on woven mats, then packed into the boxes you order.",
    },
    stall: {
      name: "Stall",
      title: "The stall",
      body: "Where it starts: a table, a few boxes, and a QR code that opens this page.",
    },
  },
  actions: {
    sit: "Sit down",
    stand: "Stand up",
    bookVisit: "Book a real visit",
    seeShop: "See what's for sale",
  },
  seated: "You're sitting in the majlis.",
  picked: {
    title: "You picked {variety}",
    fromPalm: "Palm no. {palm}",
    noProduct: "This variety isn't boxed for sale today.",
    soldOut: "Sold out for now.",
    add: "Add a box to the basket",
    added: "Added to the basket",
    keep: "Keep walking",
    viewBasket: "View basket",
  },
  basket: "Basket",
};

export type WalkDictionary = typeof walk;
