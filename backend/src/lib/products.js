import { z } from 'zod';

export const MAX_IMAGES = 6;

// Fields shared by the admin and vendor product forms.
export const productExtras = {
  image: z.string().max(500).default(''), // main photo (same as images[0])
  images: z.array(z.string().min(1).max(500)).max(MAX_IMAGES, `Up to ${MAX_IMAGES} photos`).default([]),
  // Sizes the customer picks from: S / M / XL, 1 / 2 / 3, 250 g... price null = the product's own price.
  sizes: z
    .array(
      z.object({
        name: z.string().trim().min(1, 'Enter the size').max(20),
        price: z.number().min(0).max(100000).nullable().default(null),
        available: z.boolean().default(true),
      }),
    )
    .max(20)
    .refine((list) => new Set(list.map((s) => s.name.toLowerCase())).size === list.length, 'Each size can be added only once')
    .default([]),
};

// Keeps `image` (used by lists and older app versions) and `images` in step, whichever of the two was sent.
export const syncImages = (body, current = null) => {
  const { image, images } = body;
  if (images !== undefined) {
    const list = images.length || !image ? images : [image];
    return { ...body, images: list, image: list[0] || '' };
  }
  if (image === undefined || image === current?.image) return body;
  const rest = (current?.images || []).slice(1).filter((x) => x !== image);
  const list = (image ? [image, ...rest] : rest).slice(0, MAX_IMAGES);
  return { ...body, images: list, image: list[0] || '' };
};
