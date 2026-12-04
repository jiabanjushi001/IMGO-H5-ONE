// Also used in the uni-app H5 client. Keep file-based fallbacks usable.
const imgoMedia = (() => {
  const MB = 1024 * 1024;
  let convertingVideo = false;

  function letterAvatar(name) {
    let letter = Array.from(String(name || '').trim())[0] || '?';
    const code = letter.codePointAt(0);
    if (code < 32 || (code >= 0xd800 && code <= 0xdfff) || code === 0xfffe || code === 0xffff) letter = '?';
    letter = letter.replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[char]);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">' +
      '<rect width="120" height="120" rx="24" fill="#5378d5"/>' +
      '<text x="60" y="78" text-anchor="middle" fill="white" font-family="sans-serif" font-size="60">' + letter + '</text></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  function defaultAvatar(value) {
    if (typeof value !== 'string') return value;
    const match = /^(?:(?:https?:)?\/\/[^/?#]+)?\/?avatar\/([^/?#]+)\/120\/\d+$/i.exec(value);
    if (!match) return value;
    try {
      const name = decodeURIComponent(match[1]);
      return /^group-/i.test(name) ? value : letterAvatar(name);
    } catch (_) {
      return value;
    }
  }

  function thumbnail(value, preset) {
    if (preset === 'avatar') value = defaultAvatar(value);
    if (typeof value !== 'string') return value;
    const direct = /^(?:https?:)?\/\/[^/]+\/(?:storage\/(?:image|cover|avatar)|imgo-migrated\/images)\//i.test(value);
    const local = /^\/?storage\/(?:image|cover|avatar)\//i.test(value);
    if ((!direct && !local) || !/\.(?:jpe?g|png|webp)$/i.test(value.split(/[?#]/, 1)[0])) return value;
    if (/[?&](?:thumb|x-oss-signature|x-oss-process)=/i.test(value)) return value;
    const width = preset === 'avatar' ? 128 : 640;
    const parameter = direct ? 'x-oss-process=' + encodeURIComponent(`image/resize,m_lfit,w_${width},h_${width},limit_1`) : 'thumb=' + preset;
    const hashAt = value.indexOf('#');
    const address = hashAt < 0 ? value : value.slice(0, hashAt);
    return address + (address.includes('?') ? '&' : '?') + parameter + (hashAt < 0 ? '' : value.slice(hashAt));
  }

  function videoPoster(value, videoUrl) {
    if (typeof value !== 'string' || !value || value === videoUrl) return '';
    if (/^data:image\/(?:jpeg|png|webp|gif);/i.test(value)) return value;
    if (!/\.(?:jpe?g|png|webp|gif|avif)$/i.test(value.split(/[?#]/, 1)[0])) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:\/\//i.test(value)) return '';
    return thumbnail(value, 'chat');
  }

  function original(value) {
    return String(value || '').replace(/([?&])(?:thumb=(?:avatar|chat)|x-oss-process=[^&#]+)(&|(?=#)|$)/, (_, before, after) => before === '?' && after ? '?' : after);
  }

  function applyResponse(data, path) {
    if (!data || typeof data !== 'object') return;
    const videoLibrary = /\/enterprise\/callvideo\/index(?:[?#]|$)/i.test(path || '');
    for (const row of Array.isArray(data) ? data : [data]) {
      if (!row || typeof row !== 'object') continue;
      for (const item of [row, row.fromUser, row.userInfo, row.contactInfo]) {
        const media = item && item.ossMedia;
        if (!media) continue;
        for (const key of ['avatar', 'content', 'preview', 'download', 'extUrl']) {
          if (typeof media[key] === 'string' && /^https:\/\//i.test(media[key])) item[key] = media[key];
        }
        // Upload callers use the original url to save the file reference.
        if (videoLibrary && typeof media.url === 'string' && /^https:\/\//i.test(media.url)) item.url = media.url;
        if (typeof media.poster === 'string' && /^https:\/\//i.test(media.poster)) {
          item.extends = { ...item.extends, poster: media.poster };
        }
      }
    }
  }

  async function downloadPublic(value, name) {
    if (!value) return;
    const address = new URL(value, window.location.href);
    if (address.origin === window.location.origin) {
      window.location.assign(address.href);
      return;
    }
    let blobURL;
    try {
      const response = await fetch(address.href, { credentials: 'omit' });
      if (!response.ok) throw Error('下载失败');
      blobURL = URL.createObjectURL(await response.blob());
    } catch (_) {
      // OSS may allow anonymous navigation while restricting cross-origin fetch.
    }
    const link = document.createElement('a');
    link.href = blobURL || address.href;
    link.download = name || 'file';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    try { link.click(); } finally { link.remove(); }
    if (blobURL) setTimeout(() => URL.revokeObjectURL(blobURL), 30_000);
  }

  async function normalizeImage(file) {
    if (typeof File === 'undefined' || !(file instanceof Blob) || typeof file.name !== 'string') return file;
    let bytes;
    try { bytes = new Uint8Array(await file.slice(0, 14).arrayBuffer()); }
    catch (_) { return file; }

    const matches = (offset, signature) => signature.every((byte, index) => bytes[offset + index] === byte);
    let mime, extensions;
    if (matches(0, [0xff, 0xd8, 0xff])) {
      mime = 'image/jpeg';
      extensions = ['jpg', 'jpeg'];
    } else if (matches(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
      mime = 'image/png';
      extensions = ['png'];
    } else if (matches(0, [0x47, 0x49, 0x46, 0x38]) && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) {
      mime = 'image/gif';
      extensions = ['gif'];
    } else if (matches(0, [0x52, 0x49, 0x46, 0x46]) && matches(8, [0x57, 0x45, 0x42, 0x50])) {
      mime = 'image/webp';
      extensions = ['webp'];
    } else if (matches(0, [0x42, 0x4d]) && bytes.length === 14) {
      mime = 'image/bmp';
      extensions = ['bmp'];
    } else {
      return file;
    }

    const suffix = /\.([^.]+)$/.exec(file.name);
    const name = suffix && extensions.includes(suffix[1].toLowerCase())
      ? file.name
      : (suffix ? file.name.slice(0, suffix.index) : file.name) + '.' + extensions[0];
    if (name === file.name && file.type === mime) return file;
    return new File([file], name, { type: mime, lastModified: file.lastModified });
  }

  async function stillPNG(file) {
    const header = new DataView(await file.slice(0, 65536).arrayBuffer());
    for (let offset = 8; offset + 8 <= header.byteLength;) {
      const length = header.getUint32(offset);
      const type = header.getUint32(offset + 4);
      if (type === 0x6163544c) return false; // acTL
      if (type === 0x49444154) return true;  // IDAT
      offset += 12 + length;
    }
    return false;
  }

  async function compressImage(file, kind) {
    const avatar = kind === 'avatar';
    if (file.size < (avatar ? 24 : 256) * 1024 || file.size > 50 * MB || !/^image\/(jpeg|png)$/.test(file.type)) return file;
    if (file.type === 'image/png' && !await stillPNG(file)) return file;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
      if (img.naturalWidth * img.naturalHeight > 40_000_000) return file;
      const scale = Math.min(1, (avatar ? 256 : 1600) / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx || !canvas.toBlob) return file;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let mime = file.type;
      if (mime === 'image/png') {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let opaque = true;
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] !== 255) { opaque = false; break; }
        if (opaque) mime = 'image/jpeg';
      }
      const quality = avatar ? 0.82 : file.type === 'image/png' ? 0.9 : 0.8;
      let result = await new Promise(resolve => canvas.toBlob(resolve, mime, quality));
      // PNG quality is fixed. If re-encoding a transparent PNG barely saves
      // space, shrink it a little while keeping its transparency and format.
      if (!avatar && mime === 'image/png' && (!result || result.size >= file.size * 0.9) && Math.max(canvas.width, canvas.height) > 320) {
        canvas.width = Math.max(1, Math.round(canvas.width * 0.8));
        canvas.height = Math.max(1, Math.round(canvas.height * 0.8));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        result = await new Promise(resolve => canvas.toBlob(resolve, mime));
      }
      const name = mime === file.type ? file.name : file.name.replace(/\.[^.]+$/, '') + '.jpg';
      return result && result.type === mime && result.size < file.size * 0.9
        ? new File([result], name, { type: result.type }) : file;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function compressVideo(file, loadCodecs) {
    if (convertingVideo || file.size < 4 * MB || file.size > 150 * MB || typeof VideoEncoder === 'undefined' ||
        typeof VideoDecoder === 'undefined' || typeof loadCodecs !== 'function') return file;
    convertingVideo = true;
    let input, timer;
    try {
      const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } = await loadCodecs();
      input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack();
      const duration = await input.getDurationFromMetadata();
      if (!track || !duration || duration > 180.1 || file.size * 8 / duration < 1900000) return file;
      const width = await track.getDisplayWidth();
      const height = await track.getDisplayHeight();
      if (!width || !height) return file;
      const scale = Math.min(1, 1280 / Math.max(width, height), 720 / Math.min(width, height));
      const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
      const conversion = await Conversion.init({
        input, output, showWarnings: false,
        video: { codec: 'avc', width: Math.max(2, Math.floor(width * scale / 2) * 2), height: Math.max(2, Math.floor(height * scale / 2) * 2), fit: 'contain', bitrate: 1450000, forceTranscode: true },
        audio: { codec: 'aac' }
      });
      if (!conversion.isValid || conversion.discardedTracks.length) return file;
      const conversionTimeout = Math.min(60_000, Math.max(12_000, Math.ceil(duration * 500)));
      timer = setTimeout(() => { conversion.cancel().catch(() => {}); }, conversionTimeout);
      await conversion.execute();
      const result = output.target.buffer;
      return result && result.byteLength < file.size * 0.85
        ? new File([result], file.name.replace(/\.[^.]+$/, '') + '.mp4', { type: 'video/mp4' }) : file;
    } finally {
      clearTimeout(timer);
      if (input) input.dispose();
      convertingVideo = false;
    }
  }

  async function prepare(file, kind, loadCodecs) {
    if (typeof document === 'undefined' || typeof File === 'undefined' || !(file instanceof File)) return file;
    try {
      if (kind === 'video') return await compressVideo(file, loadCodecs);
      if (kind === 'image' || kind === 'avatar') return await compressImage(file, kind);
    } catch (_) {
      // Keep the original available when decoding, encoding or optimization fails.
    }
    return file;
  }

  return { prepare, normalizeImage, thumbnail, videoPoster, original, letterAvatar, defaultAvatar, applyResponse, downloadPublic };
})();
