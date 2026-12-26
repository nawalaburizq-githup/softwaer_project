/** Lets route handlers be async: rejected promises go to the centralized error handler. */
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
