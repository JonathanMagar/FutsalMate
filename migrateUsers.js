const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: 'https://futsalmate-d709c.firebaseio.com'
});

const db = admin.firestore();
const auth = admin.auth();
const FieldValue = admin.firestore.FieldValue;

// Configuration
const BATCH_SIZE = 300;
const DRY_RUN = false; // Set to false to execute real migration
const DAYS_TO_INITIALIZE = 30; // Initialize availability for next 30 days

// Utility functions
function generateTimeSlots() {
  const slots = {};
  for (let hour = 7; hour <= 19; hour++) {
    const timeSlot = hour.toString().padStart(2, '0') + ':00';
    slots[timeSlot] = 1; // 1 = available, 0 = booked
  }
  return slots;
}

function formatDate(date) {
  return date.toISOString().split('T')[0]; // YYYY-MM-DD
}

function getDateRange(days) {
  const dates = [];
  const today = new Date();
  for (let i = 0; i < days; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    dates.push(formatDate(date));
  }
  return dates;
}

async function migrateBookingSystem() {
  try {
    console.log('🚀 Starting FutsalMate Booking System migration...');
    if (DRY_RUN) console.warn('⚠️ DRY RUN MODE - No changes will be written');

    let processedCount = 0;
    let createdCount = 0;
    let updatedCount = 0;
    let skipCount = 0;
    let errorCount = 0;

    // Step 1: Get all admin users who own futsals
    console.log('\n📋 Step 1: Getting all futsal admins...');
    const adminQuery = await db.collection('admins').get();
    const futsalAdmins = [];
    
    adminQuery.forEach(doc => {
      futsalAdmins.push({
        uid: doc.id,
        ...doc.data()
      });
    });

    console.log(`Found ${futsalAdmins.length} futsal admins`);

    // Step 2: Create/Update FutsalSettings for each admin
    console.log('\n⚙️ Step 2: Setting up futsal settings...');
    for (const admin of futsalAdmins) {
      try {
        processedCount++;
        const settingsRef = db.collection('futsalSettings').doc(admin.uid);
        const settingsDoc = await settingsRef.get();

        // Skip if settings already exist and are up to date
        if (settingsDoc.exists && settingsDoc.data().migratedVersion === 2) {
          console.log(`Skipping settings for ${admin.futsalName} (already migrated)`);
          skipCount++;
          continue;
        }

        const settingsData = {
          futsalId: admin.uid,
          futsalName: admin.futsalName,
          operatingHours: {
            start: "07:00",
            end: "20:00"
          },
          pricePerHour: 1000, // Default price - can be customized
          timeSlotDuration: 60, // 1 hour slots
          autoConfirmBookings: true,
          advanceBookingDays: 7,
          cancellationPolicy: "Cancellation allowed up to 2 hours before booking time",
          isActive: true,
          migratedVersion: 2,
          createdAt: settingsDoc.exists ? settingsDoc.data().createdAt || FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp()
        };

        if (!DRY_RUN) {
          if (settingsDoc.exists) {
            await settingsRef.update(settingsData);
            updatedCount++;
            console.log(`✏️ Updated settings for ${admin.futsalName}`);
          } else {
            await settingsRef.set(settingsData);
            createdCount++;
            console.log(`✅ Created settings for ${admin.futsalName}`);
          }
        }
      } catch (error) {
        console.error(`❌ Error processing settings for ${admin.futsalName}:`, error);
        errorCount++;
      }
    }

    // Step 3: Initialize availability for all futsals
    console.log('\n📅 Step 3: Initializing availability schedules...');
    const dateRange = getDateRange(DAYS_TO_INITIALIZE);
    
    for (const admin of futsalAdmins) {
      try {
        console.log(`Setting up availability for ${admin.futsalName}...`);
        const batch = db.batch();
        let batchCount = 0;

        for (const date of dateRange) {
          const availabilityId = `${admin.uid}_${date}`;
          const availabilityRef = db.collection('availability').doc(availabilityId);
          
          // Check if availability already exists
          const existingDoc = await availabilityRef.get();
          if (existingDoc.exists && existingDoc.data().migratedVersion === 2) {
            continue; // Skip if already migrated
          }

          const availabilityData = {
            futsalId: admin.uid,
            futsalName: admin.futsalName,
            date: date,
            timeSlots: generateTimeSlots(),
            migratedVersion: 2,
            createdAt: existingDoc.exists ? existingDoc.data().createdAt || FieldValue.serverTimestamp() : FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp()
          };

          if (!DRY_RUN) {
            if (existingDoc.exists) {
              batch.update(availabilityRef, availabilityData);
            } else {
              batch.set(availabilityRef, availabilityData);
            }
            batchCount++;

            // Commit batch every 450 operations (Firestore limit is 500)
            if (batchCount >= 450) {
              await batch.commit();
              console.log(`  ✅ Committed batch of ${batchCount} availability records`);
              batchCount = 0;
            }
          }
        }

        // Commit remaining operations
        if (!DRY_RUN && batchCount > 0) {
          await batch.commit();
          console.log(`  ✅ Final commit of ${batchCount} availability records`);
        }

        console.log(`✅ Availability initialized for ${admin.futsalName} (${DAYS_TO_INITIALIZE} days)`);
      } catch (error) {
        console.error(`❌ Error initializing availability for ${admin.futsalName}:`, error);
        errorCount++;
      }
    }

    // Step 4: Migrate existing bookings to new structure
    console.log('\n📖 Step 4: Migrating existing bookings...');
    const existingBookings = await db.collection('bookings').get();
    
    if (!existingBookings.empty) {
      const bookingBatch = db.batch();
      let bookingBatchCount = 0;

      for (const bookingDoc of existingBookings.docs) {
        try {
          const existingData = bookingDoc.data();
          
          // Skip if already migrated
          if (existingData.migratedVersion === 2) {
            skipCount++;
            continue;
          }

          const updatedBookingData = {
            ...existingData,
            // Add new fields with defaults if they don't exist
            customerEmail: existingData.customerEmail || '',
            paymentStatus: existingData.paymentStatus || 'pending',
            createdBy: existingData.createdBy || 'admin',
            migratedVersion: 2,
            updatedAt: FieldValue.serverTimestamp()
          };

          if (!DRY_RUN) {
            bookingBatch.update(bookingDoc.ref, updatedBookingData);
            bookingBatchCount++;
            updatedCount++;

            if (bookingBatchCount >= 450) {
              await bookingBatch.commit();
              console.log(`  ✅ Updated batch of ${bookingBatchCount} bookings`);
              bookingBatchCount = 0;
            }
          }

          // Update corresponding availability slot to mark as booked
          if (existingData.status === 'confirmed' && existingData.futsalId && existingData.bookingDate && existingData.timeSlot) {
            const availabilityId = `${existingData.futsalId}_${existingData.bookingDate}`;
            const availabilityRef = db.collection('availability').doc(availabilityId);
            
            if (!DRY_RUN) {
              try {
                await availabilityRef.update({
                  [`timeSlots.${existingData.timeSlot}`]: 0, // Mark as booked
                  updatedAt: FieldValue.serverTimestamp()
                });
              } catch (availError) {
                console.warn(`⚠️ Could not update availability for booking ${bookingDoc.id}: ${availError.message}`);
              }
            }
          }

          console.log(`✏️ Migrated booking ${bookingDoc.id}`);
        } catch (error) {
          console.error(`❌ Error migrating booking ${bookingDoc.id}:`, error);
          errorCount++;
        }
      }

      // Commit remaining booking updates
      if (!DRY_RUN && bookingBatchCount > 0) {
        await bookingBatch.commit();
        console.log(`  ✅ Final booking batch committed (${bookingBatchCount} records)`);
      }

      console.log(`✅ Migrated ${existingBookings.size} existing bookings`);
    } else {
      console.log('📝 No existing bookings found to migrate');
    }

    // Step 5: Generate index configuration and trigger index creation
    console.log('\n🔍 Step 5: Setting up database indexes...');
    
    if (!DRY_RUN) {
      await generateIndexConfig();
      await triggerIndexCreation();
    }
    
    console.log('\n📋 Manual Index Creation Guide:');
    console.log('1. Go to Firebase Console > Firestore Database > Indexes');
    console.log('2. Create these composite indexes:');
    console.log('   📖 bookings: futsalId (↗️) + bookingDate (↗️) + status (↗️)');
    console.log('   📖 bookings: futsalId (↗️) + status (↗️) + timeSlot (↗️)');
    console.log('   📅 availability: futsalId (↗️) + date (↗️)');
    console.log('\n💡 Or use the generated firestore.indexes.json file with Firebase CLI');

    // Final summary
    console.log('\n🎉 Migration complete!');
    console.log(`📊 Total processed: ${processedCount}`);
    console.log(`✅ Total created: ${createdCount}`);
    console.log(`✏️ Total updated: ${updatedCount}`);
    console.log(`⏭️ Total skipped: ${skipCount}`);
    console.log(`❌ Total errors: ${errorCount}`);

    if (DRY_RUN) {
      console.warn('\n⚠️ NOTE: This was a DRY RUN. Set DRY_RUN=false to execute real migration.');
    } else {
      console.log('\n✅ Migration executed successfully!');
      console.log('\nNext steps:');
      console.log('1. Create the suggested database indexes in Firebase Console');
      console.log('2. Test the booking system with the new structure');
      console.log('3. Update your React components to use the new Firebase utility functions');
    }

  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Helper function to generate Firestore index configuration
async function generateIndexConfig() {
  const fs = require('fs');
  
  const indexConfig = {
    indexes: [
      {
        collectionGroup: "bookings",
        queryScope: "COLLECTION",
        fields: [
          { fieldPath: "futsalId", order: "ASCENDING" },
          { fieldPath: "bookingDate", order: "ASCENDING" },
          { fieldPath: "status", order: "ASCENDING" }
        ]
      },
      {
        collectionGroup: "bookings", 
        queryScope: "COLLECTION",
        fields: [
          { fieldPath: "futsalId", order: "ASCENDING" },
          { fieldPath: "status", order: "ASCENDING" },
          { fieldPath: "timeSlot", order: "ASCENDING" }
        ]
      },
      {
        collectionGroup: "availability",
        queryScope: "COLLECTION", 
        fields: [
          { fieldPath: "futsalId", order: "ASCENDING" },
          { fieldPath: "date", order: "ASCENDING" }
        ]
      },
      {
        collectionGroup: "bookings",
        queryScope: "COLLECTION",
        fields: [
          { fieldPath: "futsalId", order: "ASCENDING" },
          { fieldPath: "bookingDate", order: "ASCENDING" },
          { fieldPath: "timeSlot", order: "ASCENDING" }
        ]
      }
    ],
    fieldOverrides: []
  };

  try {
    fs.writeFileSync('./firestore.indexes.json', JSON.stringify(indexConfig, null, 2));
    console.log('✅ Generated firestore.indexes.json - Use with: firebase deploy --only firestore:indexes');
  } catch (error) {
    console.warn('⚠️ Could not write index config file:', error.message);
  }
}

// Helper function to trigger index creation by making the queries
async function triggerIndexCreation() {
  console.log('🔄 Triggering automatic index creation by executing queries...');
  
  try {
    // Get a sample futsal to test with
    const adminQuery = await db.collection('admins').limit(1).get();
    if (adminQuery.empty) {
      console.log('⚠️ No futsal admins found to test index creation');
      return;
    }
    
    const sampleFutsalId = adminQuery.docs[0].id;
    const today = formatDate(new Date());
    
    // Query 1: This will trigger the futsalId + bookingDate + status index
    try {
      await db.collection('bookings')
        .where('futsalId', '==', sampleFutsalId)
        .where('bookingDate', '==', today)
        .where('status', '==', 'confirmed')
        .limit(1)
        .get();
      console.log('✅ Triggered index: bookings (futsalId + bookingDate + status)');
    } catch (error) {
      if (error.code === 9) { // FAILED_PRECONDITION - missing index
        console.log('🔗 Index creation link generated for: bookings (futsalId + bookingDate + status)');
        console.log(`   Link: ${error.message.match(/https:\/\/[^\s]+/)?.[0] || 'Check Firebase Console'}`);
      }
    }

    // Query 2: This will trigger the futsalId + status + timeSlot index  
    try {
      await db.collection('bookings')
        .where('futsalId', '==', sampleFutsalId)
        .where('status', '==', 'confirmed')
        .orderBy('timeSlot')
        .limit(1)
        .get();
      console.log('✅ Triggered index: bookings (futsalId + status + timeSlot)');
    } catch (error) {
      if (error.code === 9) {
        console.log('🔗 Index creation link generated for: bookings (futsalId + status + timeSlot)');
        console.log(`   Link: ${error.message.match(/https:\/\/[^\s]+/)?.[0] || 'Check Firebase Console'}`);
      }
    }

    // Query 3: This will trigger the futsalId + date index
    try {
      await db.collection('availability')
        .where('futsalId', '==', sampleFutsalId)
        .where('date', '==', today)
        .limit(1)
        .get();
      console.log('✅ Triggered index: availability (futsalId + date)');
    } catch (error) {
      if (error.code === 9) {
        console.log('🔗 Index creation link generated for: availability (futsalId + date)');
        console.log(`   Link: ${error.message.match(/https:\/\/[^\s]+/)?.[0] || 'Check Firebase Console'}`);
      }
    }

    console.log('\n💡 If you see index creation links above, click them to automatically create the indexes!');
    
  } catch (error) {
    console.warn('⚠️ Error triggering index creation:', error.message);
  }
}
async function testMigration() {
  try {
    console.log('🧪 Testing migration results...');
    
    // Test 1: Check if settings exist
    const settingsSnapshot = await db.collection('futsalSettings').limit(5).get();
    console.log(`✅ FutsalSettings: ${settingsSnapshot.size} records found`);
    
    // Test 2: Check if availability exists
    const availabilitySnapshot = await db.collection('availability').limit(5).get();
    console.log(`✅ Availability: ${availabilitySnapshot.size} records found`);
    
    // Test 3: Check migrated bookings
    const bookingsSnapshot = await db.collection('bookings')
      .where('migratedVersion', '==', 2)
      .limit(5)
      .get();
    console.log(`✅ Migrated bookings: ${bookingsSnapshot.size} records found`);
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run migration
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--test')) {
    testMigration();
  } else {
    migrateBookingSystem();
  }
}