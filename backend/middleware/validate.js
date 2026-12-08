// Request validation. The schema comments call for Zod at the app layer
// (not installed yet). This works with any schema that has Zod's
// `safeParse(value) -> { success, data, error }` method, so it needs no
// changes once Zod is added.

/**
 * Returns middleware that validates part of the request against a schema.
 * - `source` is which part to check: 'body', 'params', or 'query'.
 * - On success, replace `req[source]` with the parsed (typed/cleaned) value.
 * - On failure, respond 400 with the validation errors.
 *
 * Usage: router.post('/', validate(createPostSchema), createPost)
 */
function validate(schema, source = 'body') {
  if (!['body', 'params', 'query'].includes(source)) {
    throw new Error(`validate: unknown source '${source}'`);
  }

  return (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      return res.status(400).json({
        error: 'Validation failed',
        // Zod puts the list of problems on error.issues
        details: result.error?.issues ?? [],
      });
    }

    if (source === 'query') {
      // Express 5 defines req.query as a getter, so a plain assignment throws;
      // shadow it on this request instead
      Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true, enumerable: true });
    } else {
      req[source] = result.data;
    }
    next();
  };
}

export { validate };
