// Single source of truth for allowed values (used by models, validation and the /api/meta endpoint)
module.exports = {
  TYPES: ['lost', 'found'],
  CATEGORIES: [
    'Electronics', 'Books & Stationery', 'ID & Cards', 'Keys', 'Clothing & Accessories',
    'Bags', 'Wallets & Money', 'Sports Equipment', 'Other'
  ],
  LOCATIONS: [
    'Main Library', 'Academic Block A', 'Academic Block B', 'Computer Lab Complex',
    'Cafeteria / Food Court', 'Hostel Area', 'Sports Ground', 'Auditorium',
    'Admin Block', 'Parking Area', 'Main Gate / Bus Stop', 'Other'
  ],
  STATUSES: ['open', 'resolved', 'archived'],
  CLAIM_STATUSES: ['pending', 'approved', 'rejected']
};
