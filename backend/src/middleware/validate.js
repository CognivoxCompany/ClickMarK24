import { z } from 'zod';
import { badRequest } from '../lib/errors.js';

// validate({ body, query, params }) with zod schemas.
// Parsed values go to req.body, req.valid.query and req.valid.params
// (Express 5 makes req.query read-only, so parsed queries live on req.valid).
export const validate = (schemas) => (req, _res, next) => {
  req.valid = req.valid || {};
  for (const part of ['params', 'query', 'body']) {
    const schema = schemas[part];
    if (!schema) continue;
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      throw badRequest(
        'Invalid input',
        result.error.issues.map((i) => ({ field: [part, ...i.path].join('.'), message: i.message })),
      );
    }
    if (part === 'body') req.body = result.data;
    else req.valid[part] = result.data;
  }
  next();
};

// Shared field helpers.
export const phone10 = z
  .string()
  .transform((s) => s.replace(/\D/g, '').slice(-10))
  .refine((s) => /^\d{10}$/.test(s), 'Enter a 10-digit mobile number');

export const optionalEmail = z.union([z.literal(''), z.email()]).optional();

export const boolish = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => v === true || v === 'true');

export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(1000).default(50),
};

export const time24 = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24-hour)');

// One-line address for the admin panel: `line` if given, else "house, area".
export const addressLine = (a) => a.line || [a.house, a.area].filter(Boolean).join(', ');

// Address fields used by User.addresses and Order.address. Give either `line` or `house`.
export const addressInput = z
  .object({
    id: z.string().optional(),
    label: z.string().trim().max(40).default('Home'),
    name: z.string().trim().max(80).default(''),
    phone: z.string().trim().max(15).default(''),
    house: z.string().trim().max(200).default(''),
    area: z.string().trim().max(200).default(''),
    line: z.string().trim().max(300).default(''),
    city: z.string().trim().max(80).default(''),
    state: z.string().trim().max(80).default(''),
    pincode: z.string().trim().max(10).default(''),
    lat: z.number().min(-90).max(90).nullable().default(null),
    lng: z.number().min(-180).max(180).nullable().default(null),
    isDefault: z.boolean().default(false),
  })
  .refine((a) => addressLine(a).length >= 3, { message: 'Enter the house / street (or line) of the address', path: ['house'] })
  .transform((a) => ({ ...a, line: addressLine(a) }));

// Makes exactly one address the default (the marked one, else the first) and gives new ones an id.
export const normaliseAddresses = (list, newId) => {
  const def = Math.max(0, list.findIndex((a) => a.isDefault));
  return list.map(({ id, ...a }, i) => ({ _id: id || newId('a'), ...a, isDefault: i === def }));
};

// For PUT/PATCH edits: every field optional, and only the fields actually sent come back.
// (A plain schema.partial() would still fill in .default() values, so an edit that sends only the price
// would also reset the image, description and on/off switches.)
export const patchOf = (schema) => {
  const partial = schema.partial();
  return z.any().transform((input, ctx) => {
    const r = partial.safeParse(input ?? {});
    if (!r.success) {
      for (const issue of r.error.issues) ctx.addIssue({ ...issue });
      return z.NEVER;
    }
    const sent = new Set(Object.keys(input ?? {}));
    return Object.fromEntries(Object.entries(r.data).filter(([k]) => sent.has(k)));
  });
};

export const idParam = z.object({ id: z.string().min(1).max(64) });

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
