// Creates an admin, or makes an existing user one.
// Run from backend/: npm run create-admin
// Needs ADMIN_EMAIL, and for a new account ADMIN_PHONE and ADMIN_PASSWORD (12+ characters).
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function main() {
  const { ADMIN_EMAIL: email, ADMIN_PHONE: phone, ADMIN_PASSWORD: password, MONGODB_URI } = process.env;
  if (!email) throw new Error('Set ADMIN_EMAIL.');
  await mongoose.connect(MONGODB_URI || 'mongodb://localhost:27017/driveguardian');

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    await User.updateOne({ _id: existing._id }, { role: 'admin' });
    console.log(`${email} is now an admin.`);
    return;
  }
  if (!phone || !password || password.length < 12) {
    throw new Error('Set ADMIN_PHONE, and ADMIN_PASSWORD with 12 characters or more.');
  }
  await User.create({ name: 'Admin', email, phone, password, role: 'admin' });
  console.log(`Created admin ${email}.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
