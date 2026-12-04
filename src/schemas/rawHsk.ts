import { z } from "zod";

export const RawTranscriptionsSchema = z.object({
  pinyin: z.string().min(1),
  numeric: z.string().min(1),
  wadegiles: z.string().min(1),
  bopomofo: z.string().min(1),
  romatzyh: z.string().min(1),
});

export const RawFormSchema = z.object({
  traditional: z.string().min(1),
  transcriptions: RawTranscriptionsSchema,
  meanings: z.array(z.string()),
  classifiers: z.array(z.string()),
});

/** An HSK 3.0 level, 1-7. Level 7 stands for the 7-9 band. */
export const RawHskLevelSchema = z.number().int().min(1).max(7);

/**
 * Every level a word is listed at, lowest first and without repeats.
 * Most words have one. A word taught in different senses at two levels has
 * both, such as [1, 5] for 好.
 */
export const RawHskLevelsSchema = z
  .array(RawHskLevelSchema)
  .min(1)
  .refine((levels) => levels.every((level, i) => i === 0 || level > (levels[i - 1] ?? 0)), {
    message: "levels must be in ascending order without repeats",
  });

export const RawHskEntrySchema = z.object({
  simplified: z.string().min(1),
  radical: z.string().min(1),
  level: RawHskLevelsSchema,
  frequency: z.number().int().nonnegative(),
  pos: z.array(z.string()),
  forms: z.array(RawFormSchema).min(1),
});

export const RawHskDatasetSchema = z.array(RawHskEntrySchema);

export type RawTranscriptions = z.infer<typeof RawTranscriptionsSchema>;
export type RawForm = z.infer<typeof RawFormSchema>;
export type RawHskEntry = z.infer<typeof RawHskEntrySchema>;
export type RawHskDataset = z.infer<typeof RawHskDatasetSchema>;
