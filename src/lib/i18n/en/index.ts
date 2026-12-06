import { common } from "./common";
import { concierge } from "./concierge";
import { home } from "./home";
import { ops } from "./ops";
import { shop } from "./shop";
import { voice } from "./voice";
import { walk } from "./walk";

export const en = {
  common,
  concierge,
  home,
  ops,
  shop,
  voice,
  walk,
};

export type Dictionary = typeof en;
