import createMollieClient, { PaymentMethod } from '@mollie/api-client';

import { MOLLIE_CONFIG } from '../../config/mollie.config';
import { EventReservationRepository } from '../../repositories/reservation/event-reservation.repository';
import { EventSettingsRepository } from '../../repositories/reservation/event-settings.repository';
import createError from '../../utils/http.error';
import EmailService from '../email/email.service';
import logger from '../../utils/logger';
import { EventSettingsService, getEventDateRules } from './event-settings.service';
import { getDayOfWeek, toDateKey } from './date-availability.util';

import type { EventReservationStatus, IEventReservation } from '../../models/reservation/event-reservation.model';

interface InitiateEventPaymentPayload {
  name: string;
  email: string;
  contactNumber: string;
  numberOfGuests: number;
  reservationDate: string;
  selectedEventKey?: 'primary' | 'secondary';
}

interface EventPaymentMetadata {
  type: 'event_reservation';
  selectedEventKey: 'primary' | 'secondary';
  eventTitle: string;
  name: string;
  email: string;
  contactNumber: string;
  numberOfGuests: number;
  reservationDate: string;
  amountPaid: number;
  currency: string;
  pricePerPerson: number;
}

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
};

let mollieClient: ReturnType<typeof createMollieClient> | null = null;

const getMollieClient = () => {
  if (!mollieClient) {
    if (!MOLLIE_CONFIG.apiKey) {
      throw createError(500, 'Mollie API key is not configured. Set MOLLIE_API_KEY in your .env file.');
    }
    mollieClient = createMollieClient({ apiKey: MOLLIE_CONFIG.apiKey });
  }
  return mollieClient;
};

const getEventWebhookUrl = (): string => {
  if (MOLLIE_CONFIG.webhookUrl.endsWith('/webhook')) {
    return MOLLIE_CONFIG.webhookUrl.replace(/\/webhook$/, '/events/webhook');
  }
  return `${MOLLIE_CONFIG.webhookUrl.replace(/\/$/, '')}/events/webhook`;
};

const generateConfirmationCode = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

const parsePaymentMetadata = (metadata: unknown): EventPaymentMetadata | null => {
  if (!metadata) return null;

  let parsed: unknown = metadata;
  if (typeof metadata === 'string') {
    try {
      parsed = JSON.parse(metadata);
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return null;
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.type !== 'event_reservation') {
    return null;
  }

  return {
    type: 'event_reservation',
    selectedEventKey: obj.selectedEventKey === 'secondary' ? 'secondary' : 'primary',
    eventTitle: String(obj.eventTitle || 'Featured Event'),
    name: String(obj.name || ''),
    email: String(obj.email || ''),
    contactNumber: String(obj.contactNumber || ''),
    numberOfGuests: Number(obj.numberOfGuests || 0),
    reservationDate: String(obj.reservationDate || ''),
    amountPaid: Number(obj.amountPaid || 0),
    currency: String(obj.currency || 'EUR'),
    pricePerPerson: Number(obj.pricePerPerson || 0),
  };
};

const validateEventDateAvailability = async (
  reservationDateInput: string,
  eventKey: 'primary' | 'secondary',
): Promise<void> => {
  const reservationDate = new Date(reservationDateInput);
  if (Number.isNaN(reservationDate.getTime())) {
    throw createError(400, 'Invalid reservation date');
  }

  reservationDate.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (reservationDate < today) {
    throw createError(400, 'Reservation date cannot be in the past');
  }

  const settings = await EventSettingsRepository.getOrCreate();
  if (!settings.isActive) {
    throw createError(400, 'Event reservations are currently disabled');
  }

  const maxDate = new Date(today);
  maxDate.setDate(maxDate.getDate() + settings.maxAdvanceDays);
  if (reservationDate > maxDate) {
    throw createError(400, `Reservations can only be made up to ${settings.maxAdvanceDays} days in advance`);
  }

  const reservationDateKey = toDateKey(reservationDate);
  const rules = getEventDateRules(settings, eventKey);
  const openDateSet = new Set(rules.openDates.map((date) => toDateKey(date)));
  const skippedDateSet = new Set(rules.skippedDates.map((date) => toDateKey(date)));
  const restaurantClosedMap = new Map(rules.restaurantClosedDates.map((item) => [toDateKey(item.date), item.reason]));

  const dayOfWeek = getDayOfWeek(reservationDate);
  const isWeeklyDate = dayOfWeek === rules.eventDay;
  const isOpenOverride = openDateSet.has(reservationDateKey);

  if (!isWeeklyDate && !isOpenOverride) {
    throw createError(400, 'Selected date is not available for this weekly event');
  }

  if (skippedDateSet.has(reservationDateKey)) {
    throw createError(400, 'This weekly event is skipped on the selected date');
  }

  const closedReason = restaurantClosedMap.get(reservationDateKey);
  if (closedReason) {
    throw createError(400, closedReason);
  }
};

const initiatePayment = async ({
  payload,
}: {
  payload: InitiateEventPaymentPayload;
}): Promise<{ paymentUrl: string; paymentId: string }> => {
  const settings = await EventSettingsRepository.getOrCreate();
  const selectedEventKey = payload.selectedEventKey === 'secondary' ? 'secondary' : 'primary';
  await validateEventDateAvailability(payload.reservationDate, selectedEventKey);

  if (payload.numberOfGuests < settings.minGuestsPerReservation) {
    throw createError(400, `Minimum ${settings.minGuestsPerReservation} guest(s) required`);
  }
  if (payload.numberOfGuests > settings.maxGuestsPerReservation) {
    throw createError(400, `Maximum ${settings.maxGuestsPerReservation} guests allowed per reservation`);
  }

  const eventTitle =
    selectedEventKey === 'secondary'
      ? settings.secondaryTitleEn || settings.titleEn
      : settings.titleEn;
  const selectedPricePerPerson =
    selectedEventKey === 'secondary' ? settings.secondaryPricePerPerson || settings.pricePerPerson : settings.pricePerPerson;
  const selectedCurrency = selectedEventKey === 'secondary' ? settings.secondaryCurrency || settings.currency : settings.currency;
  const amountPaid = Number((selectedPricePerPerson * payload.numberOfGuests).toFixed(2));

  const metadata: EventPaymentMetadata = {
    type: 'event_reservation',
    selectedEventKey,
    eventTitle,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    contactNumber: payload.contactNumber.trim(),
    numberOfGuests: payload.numberOfGuests,
    reservationDate: payload.reservationDate,
    amountPaid,
    currency: selectedCurrency,
    pricePerPerson: selectedPricePerPerson,
  };

  const payment = await getMollieClient().payments.create({
    amount: {
      currency: selectedCurrency,
      value: amountPaid.toFixed(2),
    },
    description: `Light of India - Event Reservation (${payload.numberOfGuests} guests)`,
    redirectUrl: `${MOLLIE_CONFIG.redirectUrl}/events/payment/success`,
    webhookUrl: getEventWebhookUrl(),
    metadata: JSON.stringify(metadata),
    method: [PaymentMethod.ideal, PaymentMethod.creditcard, PaymentMethod.bancontact, PaymentMethod.eps],
  });

  const paymentUrl = payment._links.checkout?.href;
  if (!paymentUrl) {
    throw createError(500, 'Failed to create event payment session');
  }

  await getMollieClient().payments.update(payment.id, {
    redirectUrl: `${MOLLIE_CONFIG.redirectUrl}/events/payment/success?paymentId=${payment.id}`,
  });

  return {
    paymentUrl,
    paymentId: payment.id,
  };
};

const createReservationFromPaidPayment = async (paymentId: string): Promise<IEventReservation | null> => {
  const existing = await EventReservationRepository.getByPaymentId({ paymentId });
  if (existing) {
    return existing;
  }

  const payment = await getMollieClient().payments.get(paymentId);
  if (payment.status !== 'paid') {
    return null;
  }

  const metadata = parsePaymentMetadata(payment.metadata);
  if (!metadata) {
    return null;
  }

  await validateEventDateAvailability(metadata.reservationDate, metadata.selectedEventKey);

  const settings = await EventSettingsRepository.getOrCreate();
  if (metadata.numberOfGuests < settings.minGuestsPerReservation || metadata.numberOfGuests > settings.maxGuestsPerReservation) {
    throw createError(400, 'Guest count is outside allowed range');
  }

  let confirmationCode = generateConfirmationCode();
  let existingCode = await EventReservationRepository.getByConfirmationCode({ confirmationCode });
  while (existingCode) {
    confirmationCode = generateConfirmationCode();
    existingCode = await EventReservationRepository.getByConfirmationCode({ confirmationCode });
  }

  const reservationDate = new Date(metadata.reservationDate);
  reservationDate.setHours(0, 0, 0, 0);

  const reservation = await EventReservationRepository.create({
    data: {
      eventKey: metadata.selectedEventKey,
      eventTitle: metadata.eventTitle,
      name: metadata.name,
      email: metadata.email,
      contactNumber: metadata.contactNumber,
      numberOfGuests: metadata.numberOfGuests,
      reservationDate,
      status: 'confirmed',
      paymentId,
      paymentStatus: payment.status,
      paymentMethod: payment.method?.toString(),
      amountPaid: metadata.amountPaid,
      currency: metadata.currency,
      confirmationCode,
    },
  });

  const formattedDate = reservationDate.toLocaleDateString('en-GB', DATE_OPTIONS);
  const createdAt = new Date().toLocaleString('en-GB');

  const emailPayload = {
    name: reservation.name,
    email: reservation.email,
    contactNumber: reservation.contactNumber,
    numberOfGuests: reservation.numberOfGuests,
    reservationDate: formattedDate,
    reservationId: String(reservation._id),
    amountPaid: reservation.amountPaid.toFixed(2),
    currency: reservation.currency,
    confirmationCode: reservation.confirmationCode,
    eventTitle: metadata.eventTitle || settings.titleEn,
  };

  EmailService.sendEventReservationConfirmationEmail(emailPayload).catch((error) => {
    logger.error('Failed to send event reservation confirmation email', error);
  });

  EmailService.sendEventReservationAdminNotification({
    ...emailPayload,
    createdAt,
    paymentId: reservation.paymentId,
  }).catch((error) => {
    logger.error('Failed to send event reservation admin notification email', error);
  });

  return reservation;
};

const handlePaymentWebhook = async (paymentId: string): Promise<void> => {
  try {
    await createReservationFromPaidPayment(paymentId);
  } catch (error) {
    logger.error('Failed to process event payment webhook', error);
  }
};

const getPaymentStatus = async (
  paymentId: string,
): Promise<{
  status: string;
  isPaid: boolean;
  reservation?: {
    reservationId: string;
    confirmationCode: string;
  };
}> => {
  let reservation = await EventReservationRepository.getByPaymentId({ paymentId });

  if (!reservation) {
    await createReservationFromPaidPayment(paymentId);
    reservation = await EventReservationRepository.getByPaymentId({ paymentId });
  }

  if (reservation) {
    return {
      status: reservation.paymentStatus,
      isPaid: reservation.paymentStatus === 'paid',
      reservation: {
        reservationId: String(reservation._id),
        confirmationCode: reservation.confirmationCode,
      },
    };
  }

  const payment = await getMollieClient().payments.get(paymentId);
  return {
    status: payment.status,
    isPaid: payment.status === 'paid',
  };
};

const getAll = async ({
  status,
  eventKey,
  startDate,
  endDate,
  skip,
  limit,
  search,
}: {
  status?: EventReservationStatus;
  eventKey?: 'primary' | 'secondary';
  startDate?: Date;
  endDate?: Date;
  skip?: number;
  limit?: number;
  search?: string;
}): Promise<{ reservations: IEventReservation[]; total: number }> => {
  const [reservations, total] = await Promise.all([
    EventReservationRepository.getAll({ options: { status, eventKey, startDate, endDate, skip, limit, search } }),
    EventReservationRepository.count({ options: { status, eventKey, startDate, endDate, search } }),
  ]);

  return { reservations, total };
};

const getById = async (id: string): Promise<IEventReservation> => {
  const reservation = await EventReservationRepository.getById({ id });
  if (!reservation) {
    throw createError(404, 'Event reservation not found');
  }
  return reservation;
};

const updateStatus = async (
  id: string,
  payload: { status: EventReservationStatus; cancellationReason?: string; adminNote?: string },
): Promise<IEventReservation> => {
  const reservation = await EventReservationRepository.getById({ id });
  if (!reservation) {
    throw createError(404, 'Event reservation not found');
  }

  const updated = await EventReservationRepository.update({
    id,
    data: {
      status: payload.status,
      cancellationReason: payload.cancellationReason,
      adminNote: payload.adminNote,
    },
  });

  if (!updated) {
    throw createError(500, 'Failed to update event reservation');
  }

  return updated;
};

const getPublicSettings = async (): Promise<IEventReservation['constructor'] | Record<string, unknown>> => {
  const settings = await EventSettingsRepository.getOrCreate();
  return {
    titleEn: settings.titleEn,
    titleNl: settings.titleNl,
    subtitleEn: settings.subtitleEn,
    subtitleNl: settings.subtitleNl,
    descriptionEn: settings.descriptionEn,
    descriptionNl: settings.descriptionNl,
    secondaryEventEnabled: settings.secondaryEventEnabled,
    secondaryTitleEn: settings.secondaryTitleEn,
    secondaryTitleNl: settings.secondaryTitleNl,
    secondarySubtitleEn: settings.secondarySubtitleEn,
    secondarySubtitleNl: settings.secondarySubtitleNl,
    secondaryDescriptionEn: settings.secondaryDescriptionEn,
    secondaryDescriptionNl: settings.secondaryDescriptionNl,
    secondaryDateLabelEn: settings.secondaryDateLabelEn,
    secondaryDateLabelNl: settings.secondaryDateLabelNl,
    secondaryTimeEn: settings.secondaryTimeEn,
    secondaryTimeNl: settings.secondaryTimeNl,
    secondaryLocationEn: settings.secondaryLocationEn,
    secondaryLocationNl: settings.secondaryLocationNl,
    secondaryHost: settings.secondaryHost,
    secondaryContactPhonePrimary: settings.secondaryContactPhonePrimary,
    secondaryContactPhoneSecondary: settings.secondaryContactPhoneSecondary,
    secondaryContactEmail: settings.secondaryContactEmail,
    secondaryPricePerPerson: settings.secondaryPricePerPerson,
    secondaryCurrency: settings.secondaryCurrency,
    timeEn: settings.timeEn,
    timeNl: settings.timeNl,
    locationEn: settings.locationEn,
    locationNl: settings.locationNl,
    host: settings.host,
    contactPhonePrimary: settings.contactPhonePrimary,
    contactPhoneSecondary: settings.contactPhoneSecondary,
    contactEmail: settings.contactEmail,
    pricePerPerson: settings.pricePerPerson,
    currency: settings.currency,
    isActive: settings.isActive,
    eventDay: settings.eventDay,
    maxAdvanceDays: settings.maxAdvanceDays,
  };
};

const getReservationConfirmation = async (id: string): Promise<IEventReservation> => {
  return getById(id);
};

export const EventReservationService = {
  initiatePayment,
  handlePaymentWebhook,
  getPaymentStatus,
  getAll,
  getById,
  updateStatus,
  getPublicSettings,
  getOpenDates: EventSettingsService.getOpenDates,
  getReservationConfirmation,
};
