import sharp from 'sharp';

/**
 * C3 AGNOS Boot Logo Specs:
 * First Screen BMP: 1080x2160 24-bit uncompressed RGB BMP (Exact size: 6,998,454 bytes)
 * Splash Partition: Exact size: 34,226,176 bytes (BMP starting at offset 0x4000 / 16384)
 */
export const SPLASH_IMG_SIZE = 34226176;
export const BMP_EXACT_SIZE = 6998454;
export const BMP_OFFSET = 0x4000; // 16384 bytes

/**
 * Encodes raw RGB buffer into a 24-bit uncompressed BMP Buffer (Bottom-Up BGR)
 */

export function createBmp24Bit(rgbBuffer, width = 1080, height = 2160) {
  const bytesPerPixel = 3;
  const rowStride = width * bytesPerPixel; // 1080 * 3 = 3240 (already 4-byte aligned)
  const imageSize = rowStride * height; // 6,998,400
  const fileSize = 54 + imageSize; // 6,998,454

  const bmpBuffer = Buffer.alloc(fileSize);

  // BITMAPFILEHEADER (14 bytes)
  bmpBuffer.write('BM', 0); // bfType
  bmpBuffer.writeUInt32LE(fileSize, 2); // bfSize = 6,998,454
  bmpBuffer.writeUInt16LE(0, 6); // bfReserved1
  bmpBuffer.writeUInt16LE(0, 8); // bfReserved2
  bmpBuffer.writeUInt32LE(54, 10); // bfOffBits

  // BITMAPINFOHEADER (40 bytes)
  bmpBuffer.writeUInt32LE(40, 14); // biSize
  bmpBuffer.writeInt32LE(width, 18); // biWidth = 1080
  bmpBuffer.writeInt32LE(height, 22); // biHeight = 2160 (positive for bottom-up)
  bmpBuffer.writeUInt16LE(1, 26); // biPlanes
  bmpBuffer.writeUInt16LE(24, 28); // biBitCount = 24
  bmpBuffer.writeUInt32LE(0, 30); // biCompression = 0 (BI_RGB)
  bmpBuffer.writeUInt32LE(imageSize, 34); // biSizeImage
  bmpBuffer.writeInt32LE(2835, 38); // biXPelsPerMeter (~72 dpi)
  bmpBuffer.writeInt32LE(2835, 42); // biYPelsPerMeter (~72 dpi)
  bmpBuffer.writeUInt32LE(0, 46); // biClrUsed
  bmpBuffer.writeUInt32LE(0, 50); // biClrImportant

  // Pixel Data Conversion: Sharp gives Top-Down RGB, BMP needs Bottom-Up BGR
  let destOffset = 54;
  for (let y = height - 1; y >= 0; y--) {
    const srcRowStart = y * width * 3;
    for (let x = 0; x < width; x++) {
      const srcPixel = srcRowStart + x * 3;
      const r = rgbBuffer[srcPixel];
      const g = rgbBuffer[srcPixel + 1];
      const b = rgbBuffer[srcPixel + 2];

      // Write BGR
      bmpBuffer[destOffset++] = b;
      bmpBuffer[destOffset++] = g;
      bmpBuffer[destOffset++] = r;
    }
  }

  if (bmpBuffer.length !== BMP_EXACT_SIZE) {
    throw new Error(`BMP size mismatch! Expected ${BMP_EXACT_SIZE}, got ${bmpBuffer.length}`);
  }

  return bmpBuffer;
}

/**
 * Process input image file/buffer into 1080x2160 24-bit uncompressed BMP
 */
export async function processFirstScreen(inputBuffer, options = { fit: 'contain', background: '#000000' }) {
  // Resize & convert input to raw 1080x2160 RGB
  const rawRgb = await sharp(inputBuffer)
    .resize(1080, 2160, {
      fit: options.fit || 'contain',
      background: options.background || '#000000'
    })
    .removeAlpha()
    .raw()
    .toBuffer();

  const bmpBuffer = createBmp24Bit(rawRgb, 1080, 2160);
  return bmpBuffer;
}

/**
 * Combine 6,998,454 byte BMP into 34,226,176 byte splash_custom.img
 */
export function buildSplashCustomImg(bmpBuffer) {
  if (bmpBuffer.length !== BMP_EXACT_SIZE) {
    throw new Error(`Invalid BMP size: ${bmpBuffer.length}. Must be exactly ${BMP_EXACT_SIZE} bytes.`);
  }

  const splashBuffer = Buffer.alloc(SPLASH_IMG_SIZE, 0x00);

  // Standard Qualcomm C3 Android Splash Header (Magic "SPLASH!!" at 0x0000)
  splashBuffer.write('SPLASH!!', 0, 'ascii');
  splashBuffer.writeUInt32LE(1080, 8); // width
  splashBuffer.writeUInt32LE(2160, 12); // height
  splashBuffer.writeUInt32LE(BMP_OFFSET, 16); // offset 0x4000
  splashBuffer.writeUInt32LE(BMP_EXACT_SIZE, 20); // image size

  // Write BMP payload at offset 0x4000
  bmpBuffer.copy(splashBuffer, BMP_OFFSET, 0, BMP_EXACT_SIZE);

  if (splashBuffer.length !== SPLASH_IMG_SIZE) {
    throw new Error(`Invalid splash_custom.img size: ${splashBuffer.length}. Must be ${SPLASH_IMG_SIZE} bytes.`);
  }

  return splashBuffer;
}

/**
 * Process second screen background image into 1080x2160 bg.jpg
 */
export async function processSecondScreen(inputBuffer, options = { fit: 'cover', background: '#000000' }) {
  const jpegBuffer = await sharp(inputBuffer)
    .resize(1080, 2160, {
      fit: options.fit || 'cover',
      background: options.background || '#000000'
    })
    .jpeg({ quality: 95 })
    .toBuffer();

  return jpegBuffer;
}
