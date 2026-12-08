import type { StaticImageData } from "next/image";
import type { PictureKey } from "@/lib/domain/pictures";
import craftJefeer from "@/assets/pictures/craft-jefeer.webp";
import craftMakabba from "@/assets/pictures/craft-makabba.webp";
import craftMat from "@/assets/pictures/craft-mat.webp";
import datesBuMaan from "@/assets/pictures/dates-bu-maan.webp";
import datesCarton from "@/assets/pictures/dates-carton.webp";
import datesDabbas from "@/assets/pictures/dates-dabbas.webp";
import datesFardh from "@/assets/pictures/dates-fardh.webp";
import datesKhalas from "@/assets/pictures/dates-khalas.webp";
import datesKhenaizi from "@/assets/pictures/dates-khenaizi.webp";
import datesLulu from "@/assets/pictures/dates-lulu.webp";
import datesMedjoolGift from "@/assets/pictures/dates-medjool-gift.webp";
import datesMixed from "@/assets/pictures/dates-mixed.webp";
import farmDrying from "@/assets/pictures/farm-drying.webp";
import farmGrove from "@/assets/pictures/farm-grove.webp";
import farmWeaving from "@/assets/pictures/farm-weaving.webp";
import honeyJar from "@/assets/pictures/honey-jar.webp";
import sweetMaamoul from "@/assets/pictures/sweet-maamoul.webp";
import syrupDibs from "@/assets/pictures/syrup-dibs.webp";

/** The picture library. Each file is an AI-made illustration, 1200 by 800. */
export const PICTURE_FILES: Record<PictureKey, StaticImageData> = {
  "dates-khalas": datesKhalas,
  "dates-dabbas": datesDabbas,
  "dates-lulu": datesLulu,
  "dates-fardh": datesFardh,
  "dates-khenaizi": datesKhenaizi,
  "dates-bu-maan": datesBuMaan,
  "dates-medjool-gift": datesMedjoolGift,
  "dates-carton": datesCarton,
  "dates-mixed": datesMixed,
  "syrup-dibs": syrupDibs,
  "honey-jar": honeyJar,
  "sweet-maamoul": sweetMaamoul,
  "craft-jefeer": craftJefeer,
  "craft-makabba": craftMakabba,
  "craft-mat": craftMat,
  "farm-grove": farmGrove,
  "farm-drying": farmDrying,
  "farm-weaving": farmWeaving,
};
