export interface MotionPhotoDetection {
  isMotionPhoto: boolean;
  presentationTimestampUs: number;
  videoBytes: Uint8Array | null;
  videoMime: string;
  coverJpegBytes: Uint8Array;
}

/**
 * Finds the JPEG EOI marker (0xFF 0xD9) preceding an embedded MP4 (or at end of JPEG),
 * and parses XMP metadata for GCamera:MotionPhoto / Container:Directory / MicroVideoOffset.
 */
export function parseMotionPhoto(buffer: ArrayBuffer): MotionPhotoDetection {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8', { fatal: false });

  let isMotionFlag = false;
  let presentationTimestampUs = 0;
  let containerVideoLength = 0;
  let microVideoOffset = 0;
  let videoMime = 'video/mp4';

  // 1. Scan APP1 XMP segments before SOS (0xFFDA)
  if (bytes.length > 10 && bytes[0] === 0xff && bytes[1] === 0xd8) {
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

      if (marker === 0xe1 && segLen > 32) {
        const header = decoder.decode(bytes.slice(offset + 4, Math.min(segEnd, offset + 40)));
        if (header.includes('http://ns.adobe.com/xap/1.0/')) {
          const xmp = decoder.decode(bytes.slice(offset + 4, segEnd));

          if (
            /GCamera:MotionPhoto\s*=\s*["']1["']/i.test(xmp) ||
            /<GCamera:MotionPhoto>\s*1\s*<\/GCamera:MotionPhoto>/i.test(xmp) ||
            /GCamera:MicroVideo\s*=\s*["']1["']/i.test(xmp)
          ) {
            isMotionFlag = true;
          }

          const tsMatch =
            xmp.match(/GCamera:MotionPhotoPresentationTimestampUs\s*=\s*["'](-?\d+)["']/i) ||
            xmp.match(/<GCamera:MotionPhotoPresentationTimestampUs>\s*(-?\d+)\s*<\/GCamera:MotionPhotoPresentationTimestampUs>/i);
          if (tsMatch) {
            presentationTimestampUs = Math.max(0, parseInt(tsMatch[1], 10));
          }

          const mvOffsetMatch =
            xmp.match(/GCamera:MicroVideoOffset\s*=\s*["'](\d+)["']/i) ||
            xmp.match(/<GCamera:MicroVideoOffset>\s*(\d+)\s*<\/GCamera:MicroVideoOffset>/i);
          if (mvOffsetMatch) {
            microVideoOffset = parseInt(mvOffsetMatch[1], 10);
          }

          // Parse Container:Directory item with Semantic="MotionPhoto"
          const itemMatches = xmp.match(/<Container:Item[\s\S]*?(?:\/>|<\/Container:Item>)/gi);
          if (itemMatches) {
            for (const item of itemMatches) {
              if (/Semantic\s*=\s*["']MotionPhoto["']/i.test(item)) {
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

  // 2. Locate embedded MP4 ("ftyp" box) after JPEG EOI
  const expectedLength = containerVideoLength || microVideoOffset;
  let videoStart = -1;

  if (expectedLength > 100 && expectedLength < bytes.length - 100) {
    const candidateStart = bytes.length - expectedLength;
    if (
      candidateStart + 8 < bytes.length &&
      bytes[candidateStart + 4] === 0x66 && // f
      bytes[candidateStart + 5] === 0x74 && // t
      bytes[candidateStart + 6] === 0x79 && // y
      bytes[candidateStart + 7] === 0x70    // p
    ) {
      videoStart = candidateStart;
    }
  }

  // Fallback scan: look for 0xFF 0xD9 followed closely by MP4 'ftyp' or WebM EBML header (0x1A 0x45 0xDF 0xA3)
  if (videoStart === -1) {
    for (let i = 100; i < bytes.length - 12; i++) {
      if (
        bytes[i] === 0x66 &&
        bytes[i + 1] === 0x74 &&
        bytes[i + 2] === 0x79 &&
        bytes[i + 3] === 0x70 &&
        i >= 4 &&
        bytes[i - 4] === 0x00 &&
        bytes[i - 3] === 0x00
      ) {
        // Verify a JPEG EOI (0xFF 0xD9) exists right before or near i - 4
        if (i >= 6 && bytes[i - 6] === 0xff && bytes[i - 5] === 0xd9) {
          videoStart = i - 4;
          isMotionFlag = true;
          break;
        }
        // Or if XMP declared MotionPhoto, accept the ftyp box offset
        if (isMotionFlag && i > bytes.length * 0.15) {
          videoStart = i - 4;
          break;
        }
      }
    }
  }

  if (isMotionFlag && videoStart > 0 && videoStart < bytes.length - 64) {
    return {
      isMotionPhoto: true,
      presentationTimestampUs,
      videoBytes: bytes.slice(videoStart),
      videoMime,
      coverJpegBytes: bytes.slice(0, videoStart),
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

  // Strip any existing XMP APP1 from coverJpegBytes and insert new XMP APP1 after SOI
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

  // Ensure JPEG ends cleanly at 0xFF 0xD9 before appending video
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
