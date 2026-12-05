import { z } from "zod";

/** A level as the syllabus prints it: 1, 7-9, or with later uses in brackets, 1(4) and 1(2)(4). */
const LEVEL_LABEL = /^([1-6]|7-9)(\(([2-6]|7-9)\))*$/;

/** A whole number written as text, such as a CSV cell. */
const WholeNumber = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number);

/**
 * One row of a dataset/hsk*.csv file: one entry of the HSK syllabus.
 * The keys are the column names of the files. Every cell arrives as text;
 * the numbers are converted here.
 */
export const DatasetRowSchema = z.strictObject({
  index: WholeNumber,
  index_level: WholeNumber,
  level: z.string().regex(LEVEL_LABEL),
  simplified: z.string().min(1),
  traditional: z.string().min(1),
  pinyin: z.string().min(1),
  pos_en: z.string(),
  pos_zh: z.string(),
  meaning: z.string().min(1),
  radical: z.string().min(1),
  /** Empty when the frequency source has no entry for the word. */
  frequency_zipf: z
    .string()
    .regex(/^(\d\.\d\d)?$/)
    .transform((value) => (value === "" ? null : Number(value))),
  pinyin_numeric: z.string().min(1),
  wade_giles: z.string().min(1),
  bopomofo: z.string().min(1),
  gwoyeu_romatzyh: z.string().min(1),
  classifiers_noun: z.string(),
  classifiers_verb: z.string(),
});

export const DatasetSchema = z.array(DatasetRowSchema);

export type DatasetRow = z.infer<typeof DatasetRowSchema>;
export type Dataset = z.infer<typeof DatasetSchema>;

/**
 * The level a syllabus label counts under, as a number: "3" and "3(5)" are
 * level 3, and "7-9" is level 7, which stands for the 7-9 band.
 */
export function levelNumber(label: string): number {
  return Number.parseInt(label, 10);
}
