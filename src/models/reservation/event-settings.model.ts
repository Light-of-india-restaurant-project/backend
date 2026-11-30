import { Schema, model } from 'mongoose';

import type { Document } from 'mongoose';
import type { DayOfWeek, IRestaurantClosedDate } from './restaurant-settings.model';

export interface IEventSettings extends Document {
  titleEn: string;
  titleNl: string;
  subtitleEn: string;
  subtitleNl: string;
  descriptionEn: string;
  descriptionNl: string;
  secondaryEventEnabled: boolean;
  secondaryTitleEn: string;
  secondaryTitleNl: string;
  secondarySubtitleEn: string;
  secondarySubtitleNl: string;
  secondaryDescriptionEn: string;
  secondaryDescriptionNl: string;
  secondaryDateLabelEn: string;
  secondaryDateLabelNl: string;
  secondaryTimeEn: string;
  secondaryTimeNl: string;
  secondaryLocationEn: string;
  secondaryLocationNl: string;
  secondaryHost: string;
  secondaryContactPhonePrimary: string;
  secondaryContactPhoneSecondary: string;
  secondaryContactEmail: string;
  secondaryPricePerPerson: number;
  secondaryCurrency: string;
  timeEn: string;
  timeNl: string;
  locationEn: string;
  locationNl: string;
  host: string;
  contactPhonePrimary: string;
  contactPhoneSecondary: string;
  contactEmail: string;
  pricePerPerson: number;
  currency: string;
  eventDay: DayOfWeek;
  maxAdvanceDays: number;
  minGuestsPerReservation: number;
  maxGuestsPerReservation: number;
  skippedDates: Date[];
  openDates: Date[];
  restaurantClosedDates: IRestaurantClosedDate[];
  secondaryEventDay?: DayOfWeek | 'none';
  secondarySkippedDates?: Date[];
  secondaryOpenDates?: Date[];
  secondaryRestaurantClosedDates?: IRestaurantClosedDate[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const restaurantClosedDateSchema = new Schema<IRestaurantClosedDate>(
  {
    date: {
      type: Date,
      required: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
  },
  { _id: false },
);

const eventSettingsSchema = new Schema<IEventSettings>(
  {
    titleEn: { type: String, required: true, trim: true, maxlength: 200 },
    titleNl: { type: String, required: true, trim: true, maxlength: 200 },
    subtitleEn: { type: String, required: true, trim: true, maxlength: 200 },
    subtitleNl: { type: String, required: true, trim: true, maxlength: 200 },
    descriptionEn: { type: String, required: true, trim: true, maxlength: 3000 },
    descriptionNl: { type: String, required: true, trim: true, maxlength: 3000 },
    secondaryEventEnabled: { type: Boolean, required: true, default: false },
    secondaryTitleEn: { type: String, trim: true, maxlength: 200, default: '' },
    secondaryTitleNl: { type: String, trim: true, maxlength: 200, default: '' },
    secondarySubtitleEn: { type: String, trim: true, maxlength: 200, default: '' },
    secondarySubtitleNl: { type: String, trim: true, maxlength: 200, default: '' },
    secondaryDescriptionEn: { type: String, trim: true, maxlength: 3000, default: '' },
    secondaryDescriptionNl: { type: String, trim: true, maxlength: 3000, default: '' },
    secondaryDateLabelEn: { type: String, trim: true, maxlength: 120, default: '' },
    secondaryDateLabelNl: { type: String, trim: true, maxlength: 120, default: '' },
    secondaryTimeEn: { type: String, trim: true, maxlength: 120, default: '' },
    secondaryTimeNl: { type: String, trim: true, maxlength: 120, default: '' },
    secondaryLocationEn: { type: String, trim: true, maxlength: 220, default: '' },
    secondaryLocationNl: { type: String, trim: true, maxlength: 220, default: '' },
    secondaryHost: { type: String, trim: true, maxlength: 120, default: '' },
    secondaryContactPhonePrimary: { type: String, trim: true, maxlength: 30, default: '' },
    secondaryContactPhoneSecondary: { type: String, trim: true, maxlength: 30, default: '' },
    secondaryContactEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      match: [/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email format'],
    },
    secondaryPricePerPerson: { type: Number, min: 0.01, max: 10000, default: 32.5 },
    secondaryCurrency: { type: String, trim: true, default: 'EUR', uppercase: true, maxlength: 8 },
    timeEn: { type: String, required: true, trim: true, maxlength: 120 },
    timeNl: { type: String, required: true, trim: true, maxlength: 120 },
    locationEn: { type: String, required: true, trim: true, maxlength: 220 },
    locationNl: { type: String, required: true, trim: true, maxlength: 220 },
    host: { type: String, required: true, trim: true, maxlength: 120 },
    contactPhonePrimary: { type: String, required: true, trim: true, maxlength: 30 },
    contactPhoneSecondary: { type: String, required: true, trim: true, maxlength: 30 },
    contactEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    pricePerPerson: { type: Number, required: true, min: 0.01, max: 10000, default: 32.5 },
    currency: { type: String, required: true, trim: true, default: 'EUR', uppercase: true, maxlength: 8 },
    eventDay: {
      type: String,
      enum: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
      required: true,
      default: 'sunday',
    },
    maxAdvanceDays: { type: Number, required: true, min: 1, max: 365, default: 90 },
    minGuestsPerReservation: { type: Number, required: true, min: 1, max: 20, default: 1 },
    maxGuestsPerReservation: { type: Number, required: true, min: 1, max: 100, default: 20 },
    skippedDates: { type: [Date], default: [] },
    openDates: { type: [Date], default: [] },
    restaurantClosedDates: { type: [restaurantClosedDateSchema], default: [] },
    // No defaults: undefined means "not yet split from primary" and triggers a one-time backfill.
    secondaryEventDay: {
      type: String,
      enum: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'none'],
    },
    secondarySkippedDates: { type: [Date], default: undefined },
    secondaryOpenDates: { type: [Date], default: undefined },
    secondaryRestaurantClosedDates: { type: [restaurantClosedDateSchema], default: undefined },
    isActive: { type: Boolean, required: true, default: true },
  },
  { timestamps: true },
);

eventSettingsSchema.index({}, { unique: true });

export const EventSettingsModel = model<IEventSettings>('EventSettings', eventSettingsSchema);
