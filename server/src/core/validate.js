import { AppError } from './errors.js'

// validate(schema) | validate(schema, 'query') | validate(schema, 'params')
// Dữ liệu đã kiểm tra nằm ở req.valid.body / req.valid.query / req.valid.params.
// (Express 5: req.query chỉ đọc nên không ghi đè — luôn lấy từ req.valid.)
export const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    const result = schema.safeParse(req[source])
    if (!result.success) {
      const errors = {}
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_'
        errors[key] = [...(errors[key] ?? []), issue.message]
      }
      return next(new AppError(400, 'Dữ liệu không hợp lệ', errors, 'VALIDATION_ERROR'))
    }
    req.valid = { ...req.valid, [source]: result.data }
    next()
  }
