import { badRequest } from '../lib/errors.js';
import { saveImage } from '../lib/upload.js';
import { SupportMessage } from '../models/SupportMessage.js';

export const MAX_TEXT = 2000;
const SHOWN = 300; // newest messages of a conversation

export const conversation = async (customerId) => (await SupportMessage.find({ customerId }).sort({ createdAt: -1, _id: -1 }).limit(SHOWN)).reverse();

// A message from a request: JSON { text }, or multipart with "text" and / or the picture in "image".
export const sendMessage = async (req, customerId, from) => {
  const text = String(req.body?.text ?? '').trim();
  if (!text && !req.file) throw badRequest('Write a message');
  if (text.length > MAX_TEXT) throw badRequest(`A message can have at most ${MAX_TEXT} characters`);
  const image = req.file ? await saveImage(req.file, 'support', req) : '';
  return SupportMessage.create({ customerId, from, text, image });
};

// `reader` has the chat open: everything the other side wrote is read.
export const markRead = (customerId, reader) =>
  SupportMessage.updateMany({ customerId, from: reader === 'admin' ? 'customer' : 'admin', read: false }, { $set: { read: true } });
