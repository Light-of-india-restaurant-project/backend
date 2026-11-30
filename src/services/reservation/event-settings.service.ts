import { EventSettingsRepository } from '../../repositories/reservation/event-settings.repository';
import { getDayOfWeek, toDateKey } from './date-availability.util';

import type { IEventSettings } from '../../models/reservation/event-settings.model';
import type { IRestaurantClosedDate } from '../../models/reservation/restaurant-settings.model';

const normalizeDateKey = (date: Date | string): string => {
  return toDateKey(date);
};

const normalizeDateArray = (dates: Array<Date | string> | undefined): Date[] | undefined => {
  if (!dates) {
    return undefined;
  }

  return Array.from(new Set(dates.map((date) => normalizeDateKey(date)))).map((key) => new Date(`${key}T12:00:00`));
};

const normalizeRestaurantClosedDates = (
  restaurantClosedDates: Array<{ date: Date | string; reason: string }> | undefined,
): IRestaurantClosedDate[] | undefined => {
  if (!restaurantClosedDates) {
    return undefined;
  }

  const map = new Map<string, IRestaurantClosedDate>();
  for (const item of restaurantClosedDates) {
    const key = normalizeDateKey(item.date);
    map.set(key, {
      date: new Date(`${key}T12:00:00`),
      reason: item.reason.trim(),
    } as IRestaurantClosedDate);
  }

  return Array.from(map.values());
};

const get = async (): Promise<IEventSettings> => {
  return EventSettingsRepository.getOrCreate();
};

export type EventKey = 'primary' | 'secondary';

export const getEventDateRules = (settings: IEventSettings, eventKey: EventKey) => {
  if (eventKey === 'secondary') {
    return {
      eventDay: settings.secondaryEventDay ?? settings.eventDay,
      skippedDates: settings.secondarySkippedDates ?? settings.skippedDates,
      openDates: settings.secondaryOpenDates ?? settings.openDates,
      restaurantClosedDates: settings.secondaryRestaurantClosedDates ?? settings.restaurantClosedDates,
    };
  }

  return {
    eventDay: settings.eventDay,
    skippedDates: settings.skippedDates,
    openDates: settings.openDates,
    restaurantClosedDates: settings.restaurantClosedDates,
  };
};

const update = async ({ payload }: { payload: Partial<IEventSettings> }): Promise<IEventSettings> => {
  const normalizedSkippedDates = normalizeDateArray(payload.skippedDates as unknown as Array<Date | string> | undefined);
  const normalizedOpenDates = normalizeDateArray(payload.openDates as unknown as Array<Date | string> | undefined);
  const normalizedRestaurantClosedDates = normalizeRestaurantClosedDates(
    payload.restaurantClosedDates as unknown as Array<{ date: Date | string; reason: string }> | undefined,
  );
  const normalizedSecondarySkippedDates = normalizeDateArray(
    payload.secondarySkippedDates as unknown as Array<Date | string> | undefined,
  );
  const normalizedSecondaryOpenDates = normalizeDateArray(
    payload.secondaryOpenDates as unknown as Array<Date | string> | undefined,
  );
  const normalizedSecondaryRestaurantClosedDates = normalizeRestaurantClosedDates(
    payload.secondaryRestaurantClosedDates as unknown as Array<{ date: Date | string; reason: string }> | undefined,
  );

  // Ensure the one-time secondary backfill has run before a partial update lands.
  await EventSettingsRepository.getOrCreate();

  const nextPayload: Partial<IEventSettings> = {
    ...payload,
  };

  if (normalizedSkippedDates !== undefined) {
    nextPayload.skippedDates = normalizedSkippedDates;
  }

  if (normalizedOpenDates !== undefined) {
    nextPayload.openDates = normalizedOpenDates;
  }

  if (normalizedRestaurantClosedDates !== undefined) {
    nextPayload.restaurantClosedDates = normalizedRestaurantClosedDates;
  }

  if (normalizedSecondarySkippedDates !== undefined) {
    nextPayload.secondarySkippedDates = normalizedSecondarySkippedDates;
  }

  if (normalizedSecondaryOpenDates !== undefined) {
    nextPayload.secondaryOpenDates = normalizedSecondaryOpenDates;
  }

  if (normalizedSecondaryRestaurantClosedDates !== undefined) {
    nextPayload.secondaryRestaurantClosedDates = normalizedSecondaryRestaurantClosedDates;
  }

  const updated = await EventSettingsRepository.update({ data: nextPayload });
  if (!updated) {
    return EventSettingsRepository.getOrCreate();
  }

  return updated;
};

const getOpenDates = async (
  eventKey: EventKey = 'primary',
): Promise<
  Array<{
    date: Date;
    dayName: string;
    isOpen: boolean;
    closureReason: string | null;
  }>
> => {
  const settings = await EventSettingsRepository.getOrCreate();
  const rules = getEventDateRules(settings, eventKey);

  const skippedDateSet = new Set(rules.skippedDates.map((date) => normalizeDateKey(date)));
  const openDateSet = new Set(rules.openDates.map((date) => normalizeDateKey(date)));
  const restaurantClosedMap = new Map<string, string>();

  for (const item of rules.restaurantClosedDates) {
    restaurantClosedMap.set(normalizeDateKey(item.date), item.reason);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const result: Array<{
    date: Date;
    dayName: string;
    isOpen: boolean;
    closureReason: string | null;
  }> = [];

  for (let i = 0; i < settings.maxAdvanceDays; i += 1) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);

    const dateKey = normalizeDateKey(date);
    const dayName = getDayOfWeek(date);
    const isWeeklyEventDay = dayName === rules.eventDay;
    const isOpenOverride = openDateSet.has(dateKey);

    if (!isWeeklyEventDay && !isOpenOverride) {
      continue;
    }

    const isSkipped = skippedDateSet.has(dateKey);
    const restaurantClosedReason = restaurantClosedMap.get(dateKey) || null;
    const isOpen = settings.isActive && !isSkipped && !restaurantClosedReason;

    result.push({
      date,
      dayName,
      isOpen,
      closureReason: !settings.isActive
        ? 'Event reservations are currently disabled.'
        : restaurantClosedReason || (isSkipped ? 'This weekly event is skipped on this date.' : null),
    });
  }

  return result;
};

export const EventSettingsService = {
  get,
  update,
  getOpenDates,
};
