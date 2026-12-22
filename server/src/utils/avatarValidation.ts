const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/i;

export const validateAvatarInput = (
  raw: unknown
): { ok: true; value: string } | { ok: false; message: string } => {
  if (typeof raw !== 'string') {
    return { ok: true, value: '' };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: '' };
  }

  if (trimmed.startsWith('data:')) {
    const match = trimmed.match(DATA_IMAGE_REGEX);
    if (!match) {
      return {
        ok: false,
        message: 'Uploaded avatar must be a PNG, JPG, WEBP, or GIF image.',
      };
    }

    const base64Clean = match[2].replace(/\s+/g, '');
    const decodedBytes = Buffer.from(base64Clean, 'base64').length;
    if (decodedBytes > MAX_AVATAR_BYTES) {
      return {
        ok: false,
        message: 'Avatar image cannot exceed 2 MB.',
      };
    }

    return {
      ok: true,
      value: `data:image/${match[1].toLowerCase()};base64,${base64Clean}`,
    };
  }

  if (trimmed.length > 500) {
    return { ok: false, message: 'Avatar URL cannot exceed 500 characters.' };
  }

  if (trimmed.startsWith('/')) {
    return { ok: true, value: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { ok: true, value: trimmed };
    }
  } catch {
    // Fall through to error
  }

  return {
    ok: false,
    message: 'Avatar must be an uploaded image (max 2 MB) or a valid image URL.',
  };
};
