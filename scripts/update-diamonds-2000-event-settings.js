/**
 * One-time updater for DIAMONDS 2000 event settings content.
 * Run with: node scripts/update-diamonds-2000-event-settings.js
 */

const mongoose = require('mongoose');
require('dotenv').config();

if (!process.env.DB_URI) {
  console.error('DB_URI is not set in environment.');
  process.exit(1);
}

const MONGODB_URI = process.env.DB_URI.replace('/light-of-india?', '/my-app-development?');

const diamondsDescription =
  'Diamonds 2000 was founded in April 2000 under the leadership of Hans Jagbandhan. It is the successor to the formerly well-known and successful musical group, The Indian Diamonds. Over the years, Diamonds 2000 has grown into one of the most renowned local and international musical groups, establishing itself as a prominent name in the Hindustani entertainment scene.';

const diamondsDescriptionNl =
  'Diamonds 2000 werd opgericht in april 2000 onder leiding van Hans Jagbandhan. De groep is de opvolger van de voorheen bekende en succesvolle muziekgroep The Indian Diamonds. Door de jaren heen is Diamonds 2000 uitgegroeid tot een van de meest gerenommeerde lokale en internationale muziekgroepen binnen de Hindustaanse entertainmentwereld.';

async function run() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('Connected successfully.');

    const collection = mongoose.connection.db.collection('eventsettings');

    const existing = await collection.findOne({});
    const locationEn = existing?.locationEn || 'Kortekade 1, Kralingen, Rotterdam';
    const locationNl = existing?.locationNl || locationEn;
    const host = existing?.host || 'Gastheer Zafar';
    const timeEn = existing?.timeEn || 'Buffet 18:00 - 20:30 | Restaurant 16:00 - 22:00';
    const timeNl = existing?.timeNl || 'Buffet 18:00 - 20:30 | Restaurant 16:00 - 22:00';
    const contactPhonePrimary = existing?.contactPhonePrimary || '06-38970292';
    const contactPhoneSecondary = existing?.contactPhoneSecondary || '010-3072299';
    const contactEmail = existing?.contactEmail || 'zafar@lightofindia.nl';

    const update = {
      secondaryEventEnabled: true,
      secondaryTitleEn: 'DIAMONDS 2000',
      secondaryTitleNl: 'DIAMONDS 2000',
      secondarySubtitleEn: 'Diamonds 2000',
      secondarySubtitleNl: 'Diamonds 2000',
      secondaryDescriptionEn: diamondsDescription,
      secondaryDescriptionNl: diamondsDescriptionNl,
      secondaryDateLabelEn: 'Event Date: 29 November',
      secondaryDateLabelNl: 'Evenementdatum: 29 november',
      secondaryTimeEn: timeEn,
      secondaryTimeNl: timeNl,
      secondaryLocationEn: locationEn,
      secondaryLocationNl: locationNl,
      secondaryHost: host,
      secondaryContactPhonePrimary: contactPhonePrimary,
      secondaryContactPhoneSecondary: contactPhoneSecondary,
      secondaryContactEmail: contactEmail,
      updatedAt: new Date(),
    };

    const result = await collection.updateOne({}, { $set: update }, { upsert: true });

    console.log('Update complete.');
    console.log('matchedCount:', result.matchedCount);
    console.log('modifiedCount:', result.modifiedCount);
    console.log('upsertedId:', result.upsertedId || null);
  } catch (error) {
    console.error('Failed to update DIAMONDS 2000 event settings:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    console.log('Connection closed.');
  }
}

run();
