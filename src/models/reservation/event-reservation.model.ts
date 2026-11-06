import { Schema, model } from 'mongoose';

import type { Document } from 'mongoose';

export const EVENT_RESERVATION_STATUS = ['confirmed', 'cancelled'] as const;
export type EventReservationStatus = (typeof EVENT_RESERVATION_STATUS)[number];
export const EVENT_KEYS = ['primary', 'secondary'] as const;
export type EventKey = (typeof EVENT_KEYS)[number];

export interface IEventReservation extends Document {
  eventKey: EventKey;
  eventTitle: string;
  name: string;
  email: string;
  contactNumber: string;
  numberOfGuests: number;
  reservationDate: Date;
  status: EventReservationStatus;
  paymentId: string;
  paymentStatus: string;
  paymentMethod?: string;
  amountPaid: number;
  currency: string;
  confirmationCode: string;
  cancellationReason?: string;
  adminNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const eventReservationSchema = new Schema<IEventReservation>(
  {
    eventKey: { type: String, enum: EVENT_KEYS, required: true, default: 'primary' },
    eventTitle: { type: String, required: true, trim: true, maxlength: 200, default: 'Featured Event' },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    contactNumber: { type: String, required: true, trim: true, minlength: 8, maxlength: 20 },
    numberOfGuests: { type: Number, required: true, min: 1, max: 100 },
    reservationDate: { type: Date, required: true },
    status: { type: String, enum: EVENT_RESERVATION_STATUS, default: 'confirmed' },
    paymentId: { type: String, required: true, trim: true, unique: true },
    paymentStatus: { type: String, required: true, trim: true, default: 'paid' },
    paymentMethod: { type: String, trim: true, maxlength: 40 },
    amountPaid: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, trim: true, uppercase: true, default: 'EUR', maxlength: 8 },
    confirmationCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    cancellationReason: { type: String, trim: true, maxlength: 500 },
    adminNote: { type: String, trim: true, maxlength: 1000 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

eventReservationSchema.index({ reservationDate: 1 });
eventReservationSchema.index({ status: 1 });
eventReservationSchema.index({ eventKey: 1 });
eventReservationSchema.index({ email: 1 });
eventReservationSchema.index({ createdAt: -1 });

export const EventReservationModel = model<IEventReservation>('EventReservation', eventReservationSchema);
