import { checkPhoto, decodeBase64, MAX_PHOTO_BYTES, photoPath } from '../TicketPhoto';

const base64 = (bytes: number[]) => btoa(String.fromCharCode(...bytes));
const text = (value: string) => [...value].map((c) => c.charCodeAt(0));

const jpeg = base64([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
const png = base64([0x89, ...text('PNG'), 13, 10, 26, 10, 0, 0, 0, 13]);
const webp = base64([...text('RIFF'), 0, 0, 0, 0, ...text('WEBP')]);
const heic = base64([0, 0, 0, 24, ...text('ftypheic')]);

describe('checkPhoto', () => {
  it('tells the kind of picture from its contents, not from what it was called', () => {
    for (const [data, mimeType, extension] of [
      [jpeg, 'image/jpeg', 'jpg'],
      [png, 'image/png', 'png'],
      [webp, 'image/webp', 'webp'],
      [heic, 'image/heic', 'heic'],
    ]) {
      expect(checkPhoto({ uri: 'file:///x.png', base64: data })).toEqual({
        ok: true,
        photo: { uri: 'file:///x.png', base64: data, mimeType, extension },
      });
    }
  });

  it('refuses a file that is not a supported picture', () => {
    const pdf = base64(text('%PDF-1.7 hello'));
    expect(checkPhoto({ uri: 'x', base64: pdf })).toEqual({
      ok: false,
      error: 'Choose a picture (JPEG, PNG, WebP or HEIC).',
    });
  });

  it('refuses an empty pick', () => {
    expect(checkPhoto({ uri: 'x' }).ok).toBe(false);
    expect(checkPhoto({ uri: 'x', base64: '' }).ok).toBe(false);
  });

  it('refuses a picture over 5 MB, and accepts one right at the limit', () => {
    // A JPEG header followed by zeros, written straight in base64 (building 5 MB of bytes first is slow).
    const picture = (size: number) => {
      const rest = size - 3;
      const tail = ['', 'AA==', 'AAA='][rest % 3];
      return `/9j/${'AAAA'.repeat(Math.floor(rest / 3))}${tail}`;
    };
    expect(checkPhoto({ uri: 'x', base64: picture(MAX_PHOTO_BYTES) }).ok).toBe(true);
    const tooBig = checkPhoto({ uri: 'x', base64: picture(MAX_PHOTO_BYTES + 1) });
    expect(!tooBig.ok && tooBig.error).toMatch(/over 5 MB/);
  });
});

describe('photo storage', () => {
  it('turns base64 back into the same bytes', () => {
    expect([...decodeBase64(base64([0, 1, 127, 128, 255]))]).toEqual([0, 1, 127, 128, 255]);
  });

  it('files a photo under its trip and ticket, the way the storage rules expect', () => {
    expect(photoPath('trip', 'ticket', 'abc', 'jpg')).toBe('trip/ticket/abc.jpg');
  });
});
