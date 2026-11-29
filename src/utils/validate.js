const { HttpError } = require('./errors');
const { TYPES, CATEGORIES, LOCATIONS } = require('../config/constants');

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_IMAGE_BYTES = 1_500_000;

function validateRegister(body) {
  const errors = {};
  const name = str(body.name);
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const studentId = str(body.studentId);
  if (name.length < 2 || name.length > 60) errors.name = 'Name must be 2-60 characters.';
  if (!EMAIL_RE.test(email) || email.length > 100) errors.email = 'Enter a valid email address.';
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = 'Password must be at least 8 characters and contain a letter and a number.';
  }
  if (studentId.length > 30) errors.studentId = 'Student ID is too long.';
  if (Object.keys(errors).length) throw new HttpError(400, 'Validation failed', errors);
  return { name, email, password, studentId };
}

// partial=true is used for updates (only validates fields that are present)
function validateItem(body, { partial = false } = {}) {
  const errors = {};
  const out = {};
  const has = (k) => body[k] !== undefined;

  if (!partial || has('title')) {
    const v = str(body.title);
    if (v.length < 3 || v.length > 100) errors.title = 'Item name must be 3-100 characters.';
    else out.title = v;
  }
  if (!partial || has('type')) {
    if (!TYPES.includes(body.type)) errors.type = 'Type must be "lost" or "found".';
    else out.type = body.type;
  }
  if (!partial || has('category')) {
    if (!CATEGORIES.includes(body.category)) errors.category = 'Choose a valid category.';
    else out.category = body.category;
  }
  if (!partial || has('location')) {
    if (!LOCATIONS.includes(body.location)) errors.location = 'Choose a valid campus location.';
    else out.location = body.location;
  }
  if (!partial || has('description')) {
    const v = str(body.description);
    if (v.length < 10 || v.length > 1000) errors.description = 'Description must be 10-1000 characters.';
    else out.description = v;
  }
  if (!partial || has('date')) {
    const d = new Date(typeof body.date === 'string' ? body.date : '');
    if (Number.isNaN(d.getTime())) errors.date = 'Enter a valid date.';
    else if (d.getTime() > Date.now() + 24 * 3600 * 1000) errors.date = 'Date cannot be in the future.';
    else out.date = d;
  }
  if (body.image !== undefined && body.image !== null && body.image !== '') {
    const s = typeof body.image === 'string' ? body.image : '';
    const m = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(s);
    if (!m) errors.image = 'Image must be a JPG, PNG or WebP file.';
    else {
      const buf = Buffer.from(s.slice(m[0].length), 'base64');
      if (!buf.length) errors.image = 'Image data is empty.';
      else if (buf.length > MAX_IMAGE_BYTES) errors.image = 'Image is too large (max 1.5 MB after compression).';
      else { out.imageData = buf; out.imageType = m[1]; out.hasImage = true; }
    }
  }
  if (Object.keys(errors).length) throw new HttpError(400, 'Validation failed', errors);
  return out;
}

function validateClaim(body) {
  const errors = {};
  const message = str(body.message);
  const contact = str(body.contact);
  if (message.length < 10 || message.length > 500) errors.message = 'Explain why this is yours / how you found it (10-500 characters).';
  if (contact.length > 60) errors.contact = 'Contact details are too long (max 60 characters).';
  if (Object.keys(errors).length) throw new HttpError(400, 'Validation failed', errors);
  return { message, contact };
}

module.exports = { str, validateRegister, validateItem, validateClaim };
