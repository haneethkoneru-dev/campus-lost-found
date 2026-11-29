// Seeds the database with an admin, demo students, 13 sample items and a few claims.
// Usage:  npm run seed          (skips if data already exists)
//         npm run seed:reset    (DELETES existing users/items/claims, then re-seeds)
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
const Item = require('./models/Item');
const Claim = require('./models/Claim');

const daysAgo = (n) => new Date(Date.now() - n * 86400000);

const SAMPLE_ITEMS = [
  { who: 0, type: 'lost',  title: 'Black Laptop Bag with Dell Charger', category: 'Bags', location: 'Main Library', ago: 2,
    description: 'Black Wildcraft laptop bag containing a Dell charger and a blue notebook. Left on a table on the second floor near the window.' },
  { who: 1, type: 'found', title: 'Blue Milton Water Bottle', category: 'Other', location: 'Cafeteria / Food Court', ago: 1,
    description: 'Blue steel Milton bottle (1 litre) with a small scratch near the cap. Found on the counter near the juice stall.' },
  { who: 2, type: 'lost',  title: 'Samsung Galaxy Buds Case', category: 'Electronics', location: 'Academic Block A', ago: 3,
    description: 'White Samsung Galaxy Buds case with a green silicone cover. Lost after the afternoon lecture in Room A-204.' },
  { who: 0, type: 'found', title: 'Sai University Student ID Card', category: 'ID & Cards', location: 'Main Gate / Bus Stop', ago: 4,
    description: 'Student ID card found near the bus stop. Name partially visible. Please claim with your roll number as proof.' },
  { who: 1, type: 'lost',  title: 'Bunch of Keys with Red Keychain', category: 'Keys', location: 'Hostel Area', ago: 5,
    description: 'Three keys on a red keychain with a small football charm. Probably dropped between Hostel Block B and the mess.' },
  { who: 2, type: 'found', title: 'Brown Leather Wallet', category: 'Wallets & Money', location: 'Computer Lab Complex', ago: 2,
    description: 'Brown leather wallet found near the printers in Lab 3. Contains some cash and a few cards. Will hand over after verification.' },
  { who: 0, type: 'lost',  title: 'Engineering Mathematics Textbook', category: 'Books & Stationery', location: 'Academic Block B', ago: 6,
    description: 'B.S. Grewal Higher Engineering Mathematics with my name written inside the front cover and many sticky notes.' },
  { who: 1, type: 'found', title: 'Grey Hoodie', category: 'Clothing & Accessories', location: 'Sports Ground', ago: 7,
    description: 'Grey zip-up hoodie, size M, left on the bleachers after the evening football practice.' },
  { who: 2, type: 'lost',  title: 'Casio fx-991EX Scientific Calculator', category: 'Electronics', location: 'Academic Block A', ago: 8,
    description: 'Casio fx-991EX calculator with initials "R.K." scratched on the back. Lost during the mid-semester exam.' },
  { who: 0, type: 'found', title: 'Black Folding Umbrella', category: 'Other', location: 'Auditorium', ago: 9,
    description: 'Black folding umbrella with a wooden handle, found under a seat after the cultural event.' },
  { who: 1, type: 'lost',  title: 'Prescription Spectacles in Black Case', category: 'Clothing & Accessories', location: 'Main Library', ago: 10,
    description: 'Black-framed prescription spectacles in a hard black case. Urgently needed - lost near the reading hall.' },
  { who: 2, type: 'found', title: 'Silver Wrist Watch', category: 'Clothing & Accessories', location: 'Admin Block', ago: 11,
    description: 'Silver analog wrist watch with a metal strap, found outside the accounts office. Please describe the dial to claim.' },
  { who: 1, type: 'found', title: 'Black Laptop Bag', category: 'Bags', location: 'Main Library', ago: 1,
    description: 'Black laptop bag found at the Main Library help desk. Contains a charger. Kept at the desk for the owner.' }
];

async function seed() {
  await connectDB();
  const reset = process.argv.includes('--reset');
  if (reset) {
    await Promise.all([Claim.deleteMany({}), Item.deleteMany({}), User.deleteMany({})]);
    console.log('Existing data removed.');
  } else if ((await Item.countDocuments()) > 0) {
    console.log('Items already exist - nothing seeded. Use "npm run seed:reset" to start fresh.');
    return;
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@saiuniversity.edu').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';
  const hash = (p) => bcrypt.hash(p, 10);

  await User.findOneAndUpdate(
    { email: adminEmail },
    { name: 'Portal Admin', email: adminEmail, password: await hash(adminPassword), role: 'admin' },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const demoPassword = await hash('Student@123');
  const students = [];
  for (const [name, email, studentId] of [
    ['Aarav Sharma', 'aarav@sai.edu', 'SAI2026001'],
    ['Priya Reddy', 'priya@sai.edu', 'SAI2026002'],
    ['Rohan Kumar', 'rohan@sai.edu', 'SAI2026003']
  ]) {
    students.push(await User.findOneAndUpdate(
      { email }, { name, email, studentId, password: demoPassword, role: 'user' }, { upsert: true, new: true, setDefaultsOnInsert: true }
    ));
  }

  const items = await Item.insertMany(SAMPLE_ITEMS.map((s) => ({
    title: s.title, type: s.type, category: s.category, location: s.location, description: s.description,
    date: daysAgo(s.ago), status: 'open', reporter: students[s.who]._id,
    createdAt: daysAgo(s.ago), updatedAt: daysAgo(s.ago)
  })));

  // Sample claims: Priya claims Aarav's found ID card (pending), Rohan claims Priya's keys... (pending)
  await Claim.create([
    { item: items[3]._id, claimant: students[1]._id, message: 'This is my ID card. Roll number SAI2026002, I lost it near the bus stop on Monday.', contact: 'priya@sai.edu', status: 'pending' },
    { item: items[7]._id, claimant: students[2]._id, message: 'The grey hoodie is mine - it has a small ink mark on the left sleeve and size M tag.', contact: '9876500000', status: 'pending' }
  ]);

  console.log(`Seeded: 1 admin, ${students.length} students, ${items.length} items, 2 claims.`);
  console.log(`Admin login : ${adminEmail} / ${adminPassword}`);
  console.log('Student login: aarav@sai.edu / Student@123  (also priya@sai.edu, rohan@sai.edu)');
}

seed()
  .catch((err) => { console.error('Seed failed:', err.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
