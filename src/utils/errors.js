class HttpError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors; // optional field-level errors: { fieldName: 'message' }
  }
}
module.exports = { HttpError };
