import { EventSettingsModel } from '../../models/reservation/event-settings.model';

import type { IEventSettings } from '../../models/reservation/event-settings.model';
import type { RepositoryOptions } from '../repository.types';

const defaultEventSettings = {
  titleEn: 'Dinner Night with Ustad Faiyaz Hussain',
  titleNl: 'Dinner Night met Ustad Faiyaz Hussain',
  subtitleEn: 'Geet, Ghazal & Bollywood Songs',
  subtitleNl: 'Geet, Ghazal & Bollywood Songs',
  descriptionEn:
    'An elegant live-music dinner evening inspired by our featured event poster. Enjoy an authentic Indian buffet and a vibrant stage performance in a refined setting.',
  descriptionNl:
    'Een elegante live-muziek dineravond, geinspireerd op onze eventposter. Geniet van een authentiek Indiaas buffet en een levendige podiumshow in een verfijnde setting.',
  secondaryEventEnabled: true,
  secondaryTitleEn: 'DIAMONDS 2000',
  secondaryTitleNl: 'DIAMONDS 2000',
  secondarySubtitleEn: 'Diamonds 2000',
  secondarySubtitleNl: 'Diamonds 2000',
  secondaryDescriptionEn:
    'Diamonds 2000 was founded in April 2000 under the leadership of Hans Jagbandhan. It is the successor to the formerly well-known and successful musical group, The Indian Diamonds. Over the years, Diamonds 2000 has grown into one of the most renowned local and international musical groups, establishing itself as a prominent name in the Hindustani entertainment scene.',
  secondaryDescriptionNl:
    'Diamonds 2000 werd opgericht in april 2000 onder leiding van Hans Jagbandhan. De groep is de opvolger van de voorheen bekende en succesvolle muziekgroep The Indian Diamonds. Door de jaren heen is Diamonds 2000 uitgegroeid tot een van de meest gerenommeerde lokale en internationale muziekgroepen binnen de Hindustaanse entertainmentwereld.',
  secondaryDateLabelEn: 'Event Date: 29 November',
  secondaryDateLabelNl: 'Evenementdatum: 29 november',
  secondaryTimeEn: 'Buffet 18:00 - 20:30 | Restaurant 16:00 - 22:00',
  secondaryTimeNl: 'Buffet 18:00 - 20:30 | Restaurant 16:00 - 22:00',
  secondaryLocationEn: 'Kortekade 1, Kralingen, Rotterdam',
  secondaryLocationNl: 'Kortekade 1, Kralingen, Rotterdam',
  secondaryHost: 'Gastheer Zafar',
  secondaryContactPhonePrimary: '06-38970292',
  secondaryContactPhoneSecondary: '010-3072299',
  secondaryContactEmail: 'zafar@lightofindia.nl',
  secondaryPricePerPerson: 32.5,
  secondaryCurrency: 'EUR',
  timeEn: 'Buffet 18:00 - 20:30 | Restaurant 16:00 - 22:00',
  timeNl: 'Buffet 18:00 - 20:30 | Restaurant 16:00 - 22:00',
  locationEn: 'Kortekade 1, Kralingen, Rotterdam',
  locationNl: 'Kortekade 1, Kralingen, Rotterdam',
  host: 'Gastheer Zafar',
  contactPhonePrimary: '06-38970292',
  contactPhoneSecondary: '010-3072299',
  contactEmail: 'zafar@lightofindia.nl',
  pricePerPerson: 32.5,
  currency: 'EUR',
  eventDay: 'sunday',
  maxAdvanceDays: 90,
  minGuestsPerReservation: 1,
  maxGuestsPerReservation: 20,
  skippedDates: [],
  openDates: [],
  restaurantClosedDates: [],
  isActive: true,
} as const;

const get = async ({ options }: { options?: RepositoryOptions } = {}): Promise<IEventSettings | null> => {
  return EventSettingsModel.findOne({}, undefined, { session: options?.session });
};

const getOrCreate = async ({ options }: { options?: RepositoryOptions } = {}): Promise<IEventSettings> => {
  let settings = await get({ options });

  if (!settings) {
    const created = await EventSettingsModel.create(
      [defaultEventSettings],
      options?.session ? { session: options.session } : undefined,
    );
    settings = created[0];
  }

  if (settings.secondaryEventDay === undefined) {
    // Second event used to share the primary date rules; copy them once so existing availability is preserved.
    const backfilled = await EventSettingsModel.findOneAndUpdate(
      { _id: settings._id, secondaryEventDay: { $exists: false } },
      {
        secondaryEventDay: settings.eventDay,
        secondarySkippedDates: settings.skippedDates,
        secondaryOpenDates: settings.openDates,
        secondaryRestaurantClosedDates: settings.restaurantClosedDates,
      },
      { new: true, session: options?.session },
    );
    settings = backfilled || (await get({ options })) || settings;
  }

  return settings;
};

const update = async ({
  data,
  options,
}: {
  data: Partial<IEventSettings>;
  options?: RepositoryOptions;
}): Promise<IEventSettings | null> => {
  return EventSettingsModel.findOneAndUpdate({}, data, {
    new: true,
    upsert: true,
    session: options?.session,
  });
};

export const EventSettingsRepository = {
  get,
  getOrCreate,
  update,
};
