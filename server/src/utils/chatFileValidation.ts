import fs from 'fs/promises';
import path from 'path';

const PDF_MAGIC = Buffer.from('%PDF-', 'ascii');
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const ZIP_EMPTY_MAGIC = Buffer.from([0x50, 0x4b, 0x05, 0x06]);

export const sanitizeOriginalFilename = (rawName?: string): string => {
  const cleaned = (rawName || '')
    .replace(/[\r\n\t\x00-\x1f\x7f]/g, '')
    .replace(/[/\\]+/g, '_')
    .replace(/"/g, '')
    .trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'attachment';
  }

  return cleaned.slice(0, 200);
};

export const validateChatFileSignature = async (
  filePath: string,
  originalName: string
): Promise<boolean> => {
  const ext = path.extname(originalName || '').toLowerCase();
  const buffer = await fs.readFile(filePath);

  if (buffer.length === 0 && ext !== '.txt') {
    return false;
  }

  switch (ext) {
    case '.pdf':
      return buffer.length >= PDF_MAGIC.length && buffer.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC);

    case '.png':
      return buffer.length >= PNG_MAGIC.length && buffer.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC);

    case '.jpg':
    case '.jpeg':
      return buffer.length >= JPEG_MAGIC.length && buffer.subarray(0, JPEG_MAGIC.length).equals(JPEG_MAGIC);

    case '.zip':
      return (
        (buffer.length >= ZIP_MAGIC.length && buffer.subarray(0, ZIP_MAGIC.length).equals(ZIP_MAGIC)) ||
        (buffer.length >= ZIP_EMPTY_MAGIC.length &&
          buffer.subarray(0, ZIP_EMPTY_MAGIC.length).equals(ZIP_EMPTY_MAGIC))
      );

    case '.docx':
    case '.pptx': {
      const isZip =
        buffer.length >= ZIP_MAGIC.length && buffer.subarray(0, ZIP_MAGIC.length).equals(ZIP_MAGIC);
      if (!isZip) return false;
      // OOXML archives contain [Content_Types].xml and either word/ or ppt/ entries
      const hasContentTypes = buffer.includes(Buffer.from('[Content_Types].xml', 'ascii'));
      const requiredFolder = ext === '.docx' ? Buffer.from('word/', 'ascii') : Buffer.from('ppt/', 'ascii');
      return hasContentTypes && buffer.includes(requiredFolder);
    }

    case '.txt': {
      if (buffer.includes(0x00)) return false;
      try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
        for (let i = 0; i < text.length; i++) {
          const code = text.charCodeAt(i);
          if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) {
            return false;
          }
        }
        return true;
      } catch {
        return false;
      }
    }

    default:
      return false;
  }
};
