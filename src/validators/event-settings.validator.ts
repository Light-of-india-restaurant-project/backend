import { z } from 'zod';

const dayOfWeekEnum = z.enum(['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']);

const settingsUpdateSchema = z.object({
  titleEn: z.string().trim().min(1).max(200).optional(),
  titleNl: z.string().trim().min(1).max(200).optional(),
  subtitleEn: z.string().trim().min(1).max(200).optional(),
  subtitleNl: z.string().trim().min(1).max(200).optional(),
  descriptionEn: z.string().trim().min(1).max(3000).optional(),
  descriptionNl: z.string().trim().min(1).max(3000).optional(),
  secondaryEventEnabled: z.boolean().optional(),
  secondaryTitleEn: z.string().trim().max(200).optional(),
  secondaryTitleNl: z.string().trim().max(200).optional(),
  secondarySubtitleEn: z.string().trim().max(200).optional(),
  secondarySubtitleNl: z.string().trim().max(200).optional(),
  secondaryDescriptionEn: z.string().trim().max(3000).optional(),
  secondaryDescriptionNl: z.string().trim().max(3000).optional(),
  secondaryDateLabelEn: z.string().trim().max(120).optional(),
  secondaryDateLabelNl: z.string().trim().max(120).optional(),
  secondaryTimeEn: z.string().trim().max(120).optional(),
  secondaryTimeNl: z.string().trim().max(120).optional(),
  secondaryLocationEn: z.string().trim().max(220).optional(),
  secondaryLocationNl: z.string().trim().max(220).optional(),
  secondaryHost: z.string().trim().max(120).optional(),
  secondaryContactPhonePrimary: z.string().trim().max(30).optional(),
  secondaryContactPhoneSecondary: z.string().trim().max(30).optional(),
  secondaryContactEmail: z.string().trim().email().or(z.literal('')).optional(),
  secondaryPricePerPerson: z.number().min(0.01).max(10000).optional(),
  secondaryCurrency: z.string().trim().min(3).max(8).optional(),
  timeEn: z.string().trim().min(1).max(120).optional(),
  timeNl: z.string().trim().min(1).max(120).optional(),
  locationEn: z.string().trim().min(1).max(220).optional(),
  locationNl: z.string().trim().min(1).max(220).optional(),
  host: z.string().trim().min(1).max(120).optional(),
  contactPhonePrimary: z.string().trim().min(6).max(30).optional(),
  contactPhoneSecondary: z.string().trim().min(6).max(30).optional(),
  contactEmail: z.string().trim().email().optional(),
  pricePerPerson: z.number().min(0.01).max(10000).optional(),
  currency: z.string().trim().min(3).max(8).optional(),
  eventDay: dayOfWeekEnum.optional(),
  maxAdvanceDays: z.number().int().min(1).max(365).optional(),
  minGuestsPerReservation: z.number().int().min(1).max(20).optional(),
  maxGuestsPerReservation: z.number().int().min(1).max(100).optional(),
  skippedDates: z.array(z.string().or(z.date())).optional(),
  openDates: z.array(z.string().or(z.date())).optional(),
  restaurantClosedDates: z
    .array(
      z.object({
        date: z.string().or(z.date()),
        reason: z.string().trim().min(1).max(300),
      }),
    )
    .optional(),
  secondaryEventDay: dayOfWeekEnum.or(z.literal('none')).optional(),
  secondarySkippedDates: z.array(z.string().or(z.date())).optional(),
  secondaryOpenDates: z.array(z.string().or(z.date())).optional(),
  secondaryRestaurantClosedDates: z
    .array(
      z.object({
        date: z.string().or(z.date()),
        reason: z.string().trim().min(1).max(300),
      }),
    )
    .optional(),
  isActive: z.boolean().optional(),
});

const EventSettingsValidator = {
  settingsUpdateSchema,
};

export default EventSettingsValidator;
