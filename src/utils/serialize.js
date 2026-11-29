// Converts Mongoose documents / lean objects into clean API responses (never exposes image binaries or passwords)
const idOf = (v) => (v && v._id ? String(v._id) : v ? String(v) : null);

function serializeItem(i) {
  const o = i && typeof i.toObject === 'function' ? i.toObject() : i;
  return {
    id: String(o._id),
    title: o.title,
    type: o.type,
    category: o.category,
    description: o.description,
    location: o.location,
    date: o.date,
    status: o.status,
    hasImage: !!o.hasImage,
    imageUrl: o.hasImage ? `/api/items/${o._id}/image?v=${new Date(o.updatedAt || o.createdAt).getTime()}` : null,
    reporterId: idOf(o.reporter),
    reporterName: o.reporter && o.reporter.name ? o.reporter.name : undefined,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt
  };
}

function serializeUser(u) {
  const o = u && typeof u.toObject === 'function' ? u.toObject() : u;
  return { id: String(o._id), name: o.name, email: o.email, studentId: o.studentId || '', role: o.role, createdAt: o.createdAt };
}

function serializeClaim(c) {
  const o = c && typeof c.toObject === 'function' ? c.toObject() : c;
  const item = o.item && o.item.title ? serializeItem(o.item) : { id: idOf(o.item) };
  const claimant = o.claimant && o.claimant.name
    ? { id: idOf(o.claimant), name: o.claimant.name, email: o.claimant.email, studentId: o.claimant.studentId || '' }
    : { id: idOf(o.claimant) };
  return {
    id: String(o._id), item, claimant,
    message: o.message, contact: o.contact || '', status: o.status,
    reviewNote: o.reviewNote || '', reviewedAt: o.reviewedAt || null, createdAt: o.createdAt
  };
}

module.exports = { serializeItem, serializeUser, serializeClaim };
