export interface MotionPhotoDetection {
  isMotionPhoto: boolean;
  presentationTimestampUs: number;
  videoBytes: Uint8Array | null;
  videoMime: string;
  coverJpegBytes: Uint8Array;
}

const VALID_VIDEO_BRANDS = new Set([
  'isom',
  'iso2',
  'iso3',
  'iso4',
  'iso5',
  'iso6',
  'mp41',
  'mp42',
  'mp71',
  'mmp4',
  'avc1',
  'av01',
  'M4V ',
  'M4VH',
  'M4VP',
  'qt  ',
  '3gp4',
  '3gp5',
  '3gp6',
  '3gp7',
  '3g2a',
  '3g2b',
  '3g2c',
  'dash',
  'f4v ',
]);

function readUint32BE(bytes: Uint8Array, pos: number): number {
  if (pos < 0 || pos + 4 > bytes.length) return 0;
  return (
    ((bytes[pos] << 24) >>> 0) |
    (bytes[pos + 1] << 16) |
    (bytes[pos + 2] << 8) |
    bytes[pos + 3]
  );
}

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  if (start < 0 || start + len > bytes.length) return '';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += String.fromCharCode(bytes[start + i]);
  }
  return out;
}

/**
 * Checks whether `offset` starts a valid MP4/MOV video stream with an `ftyp` box
 * using a known video major/compatible brand.
 */
function isValidMp4VideoStart(bytes: Uint8Array, offset: number): boolean {
  if (offset < 0 || offset + 16 > bytes.length) return false;
  const boxSize = readUint32BE(bytes, offset);
  if (boxSize < 16 || boxSize > 128 || offset + boxSize > bytes.length) return false;
  if (readAscii(bytes, offset + 4, 4) !== 'ftyp') return false;

  const majorBrand = readAscii(bytes, offset + 8, 4);
  if (VALID_VIDEO_BRANDS.has(majorBrand)) return true;

  // Check compatible brands inside the ftyp box
  for (let p = offset + 16; p + 4 <= offset + boxSize; p += 4) {
    const compat = readAscii(bytes, p, 4);
    if (VALID_VIDEO_BRANDS.has(compat)) return true;
  }
  return false;
}

/**
 * Walks top-level MP4 boxes starting at `start` to trim OEM trailing footers
 * (such as Huawei `LIVE_...` or Samsung `SEFT` directory) so video decoders play cleanly.
 */
function findMp4End(bytes: Uint8Array, start: number): number {
  let pos = start;
  let seenMoovOrMdat = false;
  const KNOWN_BOXES = new Set([
    'ftyp',
    'moov',
    'mdat',
    'free',
    'skip',
    'wide',
    'uuid',
    'meta',
    'udta',
    'moof',
    'mfra',
    'pdin',
    'styp',
    'sidx',
    'prft',
  ]);

  while (pos + 8 <= bytes.length) {
    const size32 = readUint32BE(bytes, pos);
    const boxType = readAscii(bytes, pos + 4, 4);
    if (!KNOWN_BOXES.has(boxType)) break;

    let boxSize = size32;
    if (size32 === 1) {
      // 64-bit extended size
      if (pos + 16 > bytes.length) break;
      const hi = readUint32BE(bytes, pos + 8);
      const lo = readUint32BE(bytes, pos + 12);
      if (hi > 0) break; // >4GB impossible for motion photo
      boxSize = lo;
    } else if (size32 === 0) {
      pos = bytes.length;
      if (boxType === 'moov' || boxType === 'mdat') seenMoovOrMdat = true;
      break;
    }

    if (boxSize < 8 || pos + boxSize > bytes.length) break;
    if (boxType === 'moov' || boxType === 'mdat') seenMoovOrMdat = true;
    pos += boxSize;
  }

  // Only trim if we parsed a complete valid sequence containing moov/mdat
  if (seenMoovOrMdat && pos > start + 256) {
    return pos;
  }
  return bytes.length;
}

/**
 * Checks whether bytes contain an ASCII signature sequence in range [from, to).
 */
function indexOfAscii(bytes: Uint8Array, needle: string, from = 0, to = bytes.length): number {
  const nLen = needle.length;
  const max = Math.min(bytes.length, to) - nLen;
  const c0 = needle.charCodeAt(0);
  for (let i = Math.max(0, from); i <= max; i++) {
    if (bytes[i] !== c0) continue;
    let matched = true;
    for (let j = 1; j < nLen; j++) {
      if (bytes[i + j] !== needle.charCodeAt(j)) {
        matched = false;
        break;
      }
    }
    if (matched) return i;
  }
  return -1;
}

/**
 * Universal Motion Photo / Live Photo detector supporting:
 * - Google Pixel / Android MotionPhoto v1/v2 & MicroVideo (GCamera XMP, Container:Directory)
 * - Samsung Motion Photo (`MotionPhoto_Data` marker, SEFT/SEFH footer)
 * - Huawei / Honor Moving Picture (`LIVE_` footer / XMP / appended MP4)
 * - Xiaomi / Redmi / POCO (`MicroVideo`, `MiCamera`, appended MP4)
 * - OPPO / Realme / OnePlus (`OLivePhoto` / `Oplus` XMP / appended MP4)
 * - vivo / iQOO (`VImage` / `livephoto` / appended MP4)
 * - iPhone Live Photo (when wrapped in MotionPhoto JPEG / Google Photos export)
 * - Universal fallback scanner for ANY brand appending a valid MP4/MOV/WebM after JPEG EOI
 */
export function parseMotionPhoto(buffer: ArrayBuffer): MotionPhotoDetection {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8', { fatal: false });

  let isMotionFlag = false;
  let presentationTimestampUs = 0;
  let containerVideoLength = 0;
  let microVideoOffset = 0;
  let videoMime = 'video/mp4';
  let videoStart = -1;
  let videoEnd = bytes.length;
  let coverEnd = bytes.length;

  // 1. Parse APP1 XMP segments before SOS (0xFFDA)
  const isJpeg = bytes.length > 10 && bytes[0] === 0xff && bytes[1] === 0xd8;
  if (isJpeg) {
    let offset = 2;
    while (offset + 4 <= bytes.length) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
      const segEnd = offset + 2 + segLen;
      if (segLen < 2 || segEnd > bytes.length) break;

      if (marker === 0xe1 && segLen > 24) {
        const header = decoder.decode(bytes.slice(offset + 4, Math.min(segEnd, offset + 64)));
        if (
          header.includes('http://ns.adobe.com/xap/1.0/') ||
          header.includes('http://ns.adobe.com/xmp/extension/')
        ) {
          const xmp = decoder.decode(bytes.slice(offset + 4, segEnd));

          if (
            /GCamera:MotionPhoto\s*=\s*["']1["']/i.test(xmp) ||
            /<GCamera:MotionPhoto>\s*1\s*<\/GCamera:MotionPhoto>/i.test(xmp) ||
            /GCamera:MicroVideo\s*=\s*["']1["']/i.test(xmp) ||
            /MiCamera:MicroVideo\s*=\s*["']1["']/i.test(xmp) ||
            /OpCamera:MotionPhoto\s*=\s*["']1["']/i.test(xmp) ||
            /OLivePhoto/i.test(xmp) ||
            /MotionPhoto\s*=\s*["']1["']/i.test(xmp) ||
            /MicroVideo\s*=\s*["']1["']/i.test(xmp) ||
            /HwCamera:MotionPhoto/i.test(xmp) ||
            /vivo:LivePhoto/i.test(xmp)
          ) {
            isMotionFlag = true;
          }

          const tsMatch =
            xmp.match(/MotionPhotoPresentationTimestampUs\s*=\s*["'](-?\d+)["']/i) ||
            xmp.match(/<[^>]*MotionPhotoPresentationTimestampUs>\s*(-?\d+)\s*</i) ||
            xmp.match(/MicroVideoPresentationTimestampUs\s*=\s*["'](-?\d+)["']/i);
          if (tsMatch) {
            presentationTimestampUs = Math.max(0, parseInt(tsMatch[1], 10));
          }

          const mvOffsetMatch =
            xmp.match(/(?:GCamera|MiCamera|OpCamera):MicroVideoOffset\s*=\s*["'](\d+)["']/i) ||
            xmp.match(/<[^>]*(?:MicroVideoOffset|MotionPhotoOffset)>\s*(\d+)\s*</i) ||
            xmp.match(/MicroVideoOffset\s*=\s*["'](\d+)["']/i);
          if (mvOffsetMatch) {
            microVideoOffset = parseInt(mvOffsetMatch[1], 10);
          }

          // Parse Container:Directory items (Google, Xiaomi, OPPO, Realme, OnePlus, vivo, Samsung v2)
          const itemMatches = xmp.match(/<(?:Container:)?Item[\s\S]*?(?:\/>|<\/(?:Container:)?Item>)/gi);
          if (itemMatches) {
            for (const item of itemMatches) {
              const isMotionSemantic =
                /Semantic\s*=\s*["'](?:MotionPhoto|GainMapVideo|Video)["']/i.test(item) ||
                /Mime\s*=\s*["']video\//i.test(item);
              if (isMotionSemantic) {
                const lenM = item.match(/Length\s*=\s*["'](\d+)["']/i);
                const mimeM = item.match(/Mime\s*=\s*["']([^"']+)["']/i);
                if (lenM) containerVideoLength = parseInt(lenM[1], 10);
                if (mimeM) videoMime = mimeM[1];
                isMotionFlag = true;
              }
            }
          }
        }
      }
      offset = segEnd;
    }
  }

  // 2. Method A: Exact offset from XMP Container:Directory or MicroVideoOffset
  const expectedLength = containerVideoLength || microVideoOffset;
  if (expectedLength > 256 && expectedLength < bytes.length - 100) {
    const candidate = bytes.length - expectedLength;
    if (isValidMp4VideoStart(bytes, candidate)) {
      videoStart = candidate;
      videoEnd = findMp4End(bytes, videoStart);
      coverEnd = videoStart;
      isMotionFlag = true;
    } else {
      // Sometimes OEM includes a small padding or header before ftyp
      for (let d = -32; d <= 64; d += 1) {
        const c = candidate + d;
        if (c > 100 && c < bytes.length - 256 && isValidMp4VideoStart(bytes, c)) {
          videoStart = c;
          videoEnd = findMp4End(bytes, videoStart);
          coverEnd = videoStart;
          isMotionFlag = true;
          break;
        }
      }
    }
  }

  // 3. Method B: Samsung `MotionPhoto_Data` marker
  if (videoStart === -1) {
    const samsungMarker = 'MotionPhoto_Data';
    const mIdx = indexOfAscii(bytes, samsungMarker, Math.floor(bytes.length * 0.05));
    if (mIdx !== -1) {
      const searchStart = mIdx + samsungMarker.length;
      const searchEnd = Math.min(bytes.length - 16, searchStart + 128);
      for (let i = searchStart; i < searchEnd; i++) {
        if (bytes[i] === 0x66 && bytes[i + 1] === 0x74 && bytes[i + 2] === 0x79 && bytes[i + 3] === 0x70) {
          const boxStart = i - 4;
          if (isValidMp4VideoStart(bytes, boxStart)) {
            videoStart = boxStart;
            videoEnd = findMp4End(bytes, videoStart);
            coverEnd = mIdx;
            isMotionFlag = true;
            break;
          }
        }
      }
    }
  }

  // 4. Method C: Huawei / Honor `LIVE_` footer marker (last 64 bytes of file)
  if (videoStart === -1 && bytes.length > 512) {
    const tailStart = Math.max(0, bytes.length - 64);
    const liveIdx = indexOfAscii(bytes, 'LIVE_', tailStart);
    if (liveIdx !== -1) {
      const tailStr = readAscii(bytes, liveIdx, Math.min(32, bytes.length - liveIdx));
      const numMatch = tailStr.match(/LIVE_(\d+)/);
      if (numMatch) {
        const len = parseInt(numMatch[1], 10);
        const cand = bytes.length - len;
        for (let d = -64; d <= 64; d++) {
          const c = cand + d;
          if (c > 100 && c < bytes.length - 256 && isValidMp4VideoStart(bytes, c)) {
            videoStart = c;
            videoEnd = findMp4End(bytes, videoStart);
            coverEnd = c;
            isMotionFlag = true;
            break;
          }
        }
      }
    }
  }

  // 5. Method D: Universal `ftyp` MP4/MOV video scanner (catches Xiaomi, Redmi, POCO,
  //    Huawei, Honor, Samsung, OPPO, Realme, OnePlus, vivo, iQOO, and any other brand!)
  if (videoStart === -1 && bytes.length > 1024) {
    const minScan = Math.max(128, Math.floor(bytes.length * 0.04));
    for (let i = minScan; i < bytes.length - 256; i++) {
      // Fast byte check for 'ftyp'
      if (
        bytes[i] === 0x66 &&
        bytes[i + 1] === 0x74 &&
        bytes[i + 2] === 0x79 &&
        bytes[i + 3] === 0x70
      ) {
        const boxStart = i - 4;
        if (!isValidMp4VideoStart(bytes, boxStart)) continue;
        // Verify candidate actually has video boxes (`moov` or `mdat`)
        const end = findMp4End(bytes, boxStart);
        if (end - boxStart < 1024) continue;
        const hasMoov = indexOfAscii(bytes, 'moov', boxStart, end) !== -1;
        const hasMdat = indexOfAscii(bytes, 'mdat', boxStart, end) !== -1;
        if (!hasMoov && !hasMdat) continue;

        videoStart = boxStart;
        videoEnd = end;
        // Trim any OEM wrapper tag between JPEG EOI (0xFF 0xD9) and videoStart
        const eoiScanStart = Math.max(128, boxStart - 256);
        let foundEoi = -1;
        for (let k = boxStart - 2; k >= eoiScanStart; k--) {
          if (bytes[k] === 0xff && bytes[k + 1] === 0xd9) {
            foundEoi = k + 2;
            break;
          }
        }
        coverEnd = foundEoi > 0 ? foundEoi : boxStart;
        isMotionFlag = true;
        break;
      }
    }
  }

  // 6. Method E: Embedded WebM (EBML header 0x1A 0x45 0xDF 0xA3) right after JPEG EOI
  if (videoStart === -1 && isJpeg && bytes.length > 1024) {
    const minScan = Math.max(128, Math.floor(bytes.length * 0.1));
    for (let i = minScan; i < bytes.length - 256; i++) {
      if (
        bytes[i] === 0xff &&
        bytes[i + 1] === 0xd9 &&
        bytes[i + 2] === 0x1a &&
        bytes[i + 3] === 0x45 &&
        bytes[i + 4] === 0xdf &&
        bytes[i + 5] === 0xa3
      ) {
        videoStart = i + 2;
        videoEnd = bytes.length;
        coverEnd = i + 2;
        videoMime = 'video/webm';
        isMotionFlag = true;
        break;
      }
    }
  }

  if (isMotionFlag && videoStart > 0 && videoEnd > videoStart + 512) {
    const extractedCover = bytes.slice(0, Math.min(coverEnd, videoStart));
    // Ensure JPEG ends with EOI marker so browsers always decode cover cleanly
    let finalCover = extractedCover;
    if (
      isJpeg &&
      finalCover.length >= 2 &&
      (finalCover[finalCover.length - 2] !== 0xff || finalCover[finalCover.length - 1] !== 0xd9)
    ) {
      let lastEoi = -1;
      for (let k = finalCover.length - 2; k >= Math.max(2, finalCover.length - 512); k--) {
        if (finalCover[k] === 0xff && finalCover[k + 1] === 0xd9) {
          lastEoi = k + 2;
          break;
        }
      }
      if (lastEoi > 0) {
        finalCover = finalCover.slice(0, lastEoi);
      }
    }

    return {
      isMotionPhoto: true,
      presentationTimestampUs,
      videoBytes: bytes.slice(videoStart, videoEnd),
      videoMime,
      coverJpegBytes: finalCover,
    };
  }

  return {
    isMotionPhoto: false,
    presentationTimestampUs: 0,
    videoBytes: null,
    videoMime: 'video/mp4',
    coverJpegBytes: bytes,
  };
}

/**
 * Builds valid Motion Photo XMP APP1 segment and concatenates:
 * [SOI] + [APP1 XMP] + [remaining JPEG segments + image up to 0xFFD9] + [videoBytes]
 */
export function buildMotionPhotoJpeg(
  coverJpegBytes: Uint8Array,
  videoBytes: Uint8Array,
  presentationTimestampUs: number,
  videoMime = 'video/mp4'
): Uint8Array {
  const videoLength = videoBytes.length;
  const tsUs = Math.max(0, Math.round(presentationTimestampUs));

  const xmpXml = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 5.1.0-jc003">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:GCamera="http://ns.google.com/photos/1.0/camera/"
      xmlns:Container="http://ns.google.com/photos/1.0/container/"
      xmlns:Item="http://ns.google.com/photos/1.0/container/item/"
      GCamera:MotionPhoto="1"
      GCamera:MotionPhotoVersion="1"
      GCamera:MotionPhotoPresentationTimestampUs="${tsUs}"
      GCamera:MicroVideo="1"
      GCamera:MicroVideoVersion="1"
      GCamera:MicroVideoOffset="${videoLength}"
      GCamera:MicroVideoPresentationTimestampUs="${tsUs}">
      <Container:Directory>
        <rdf:Seq>
          <rdf:li rdf:parseType="Resource">
            <Container:Item
              Item:Mime="image/jpeg"
              Item:Semantic="Primary"
              Item:Length="0"
              Item:Padding="0"/>
          </rdf:li>
          <rdf:li rdf:parseType="Resource">
            <Container:Item
              Item:Mime="${videoMime}"
              Item:Semantic="MotionPhoto"
              Item:Length="${videoLength}"/>
          </rdf:li>
        </rdf:Seq>
      </Container:Directory>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

  const xmpPrefix = new TextEncoder().encode('http://ns.adobe.com/xap/1.0/\0');
  const xmpBody = new TextEncoder().encode(xmpXml);
  const segLen = 2 + xmpPrefix.length + xmpBody.length;
  const xmpSegment = new Uint8Array(2 + segLen);
  xmpSegment[0] = 0xff;
  xmpSegment[1] = 0xe1;
  xmpSegment[2] = (segLen >> 8) & 0xff;
  xmpSegment[3] = segLen & 0xff;
  xmpSegment.set(xmpPrefix, 4);
  xmpSegment.set(xmpBody, 4 + xmpPrefix.length);

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const parts: Uint8Array[] = [coverJpegBytes.slice(0, 2), xmpSegment];
  let offset = 2;

  while (offset + 4 <= coverJpegBytes.length) {
    if (coverJpegBytes[offset] !== 0xff) {
      parts.push(coverJpegBytes.slice(offset));
      break;
    }
    const marker = coverJpegBytes[offset + 1];
    if (marker === 0xda) {
      parts.push(coverJpegBytes.slice(offset));
      break;
    }
    const sLen = (coverJpegBytes[offset + 2] << 8) | coverJpegBytes[offset + 3];
    const end = offset + 2 + sLen;
    if (end > coverJpegBytes.length) {
      parts.push(coverJpegBytes.slice(offset));
      break;
    }
    let skipOldXmp = false;
    if (marker === 0xe1 && sLen > 32) {
      const hdr = decoder.decode(coverJpegBytes.slice(offset + 4, Math.min(end, offset + 40)));
      if (hdr.includes('http://ns.adobe.com/xap/1.0/')) {
        skipOldXmp = true;
      }
    }
    if (!skipOldXmp) {
      parts.push(coverJpegBytes.slice(offset, end));
    }
    offset = end;
  }

  parts.push(videoBytes);

  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const combined = new Uint8Array(total);
  let cursor = 0;
  for (const p of parts) {
    combined.set(p, cursor);
    cursor += p.length;
  }
  return combined;
}
