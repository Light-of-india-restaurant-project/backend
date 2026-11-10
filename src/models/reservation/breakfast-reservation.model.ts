import { Schema, model } from 'mongoose';

import type { Document } from 'mongoose';

export const BREAKFAST_RESERVATION_STATUS = ['pending', 'accepted', 'rejected', 'cancelled'] as const;
export type BreakfastReservationStatus = (typeof BREAKFAST_RESERVATION_STATUS)[number];

export interface IBreakfastReservation extends Document {
  name: string;
  email: string;
  contactNumber: string;
  numberOfGuests: number;
  reservationDate: Date;
  status: BreakfastReservationStatus;
  paymentMode: 'online' | 'offline';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'cancelled' | 'pending_offline';
  paymentId?: string;
  paymentMethod?: string;
  amountPaid: number;
  currency: string;
  confirmationCode: string;
  rejectionReason?: string;
  cancellationReason?: string;
  adminNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const breakfastReservationSchema = new Schema<IBreakfastReservation>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    contactNumber: {
      type: String,
      required: true,
      trim: true,
      minlength: 8,
      maxlength: 20,
    },
    numberOfGuests: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
    },
    reservationDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: BREAKFAST_RESERVATION_STATUS,
      default: 'pending',
    },
    paymentMode: {
      type: String,
      enum: ['online', 'offline'],
      default: 'offline',
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'cancelled', 'pending_offline'],
      default: 'pending_offline',
      required: true,
    },
    paymentId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    paymentMethod: {
      type: String,
      trim: true,
      maxlength: 40,
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'EUR',
      maxlength: 8,
    },
    confirmationCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      unique: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    adminNote: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

breakfastReservationSchema.index({ reservationDate: 1 });
breakfastReservationSchema.index({ status: 1 });
breakfastReservationSchema.index({ email: 1 });
breakfastReservationSchema.index({ createdAt: -1 });
breakfastReservationSchema.index({ paymentId: 1 });
breakfastReservationSchema.index({ confirmationCode: 1 });

export const BreakfastReservationModel = model<IBreakfastReservation>('BreakfastReservation', breakfastReservationSchema);

export default BreakfastReservationModel;
