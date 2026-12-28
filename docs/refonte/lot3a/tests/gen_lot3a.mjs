import sharp from 'file:///E:/site%20de%20la%20radio-admin/node_modules/sharp/dist/index.mjs';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,statSync} from 'node:fs';
import {join} from 'node:path';

const DIR = 'C:/Users/NICK-TECH/AppData/Local/Temp/opencode/lot3a';
mkdirSync(DIR, {recursive: true});
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {stdio: 'inherit'});

// 1) GPS + EXIF orientation 6 JPEG: stored landscape 1200x675 (left red, right blue) -> displayed portrait 675x1200 (top red, bottom blue)
{
  const W = 1200, H = 675, raw = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    if (x < W / 2) { raw[i] = 230; raw[i + 1] = 20; raw[i + 2] = 20; }
    else { raw[i] = 20; raw[i + 1] = 20; raw[i + 2] = 230; }
  }
  const base = await sharp(raw, {raw: {width: W, height: H, channels: 3}}).jpeg({quality: 92}).toBuffer();
  const withExif = await sharp(base)
    .withExif({
      IFD0: {Make: 'TestCam', Model: 'GPS-9000', Software: 'SpySoft 3.2', DateTime: '2026:12:28 10:11:12', Artist: 'Secret Photographer'},
      IFD2: {DateTimeOriginal: '2026:12:28 10:11:12', UserComment: 'GPS 3.8667N 11.5167E'},
      IFD3: {GPSLatitudeRef: 'N', GPSLatitude: '3/1 52/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '11/1 31/1 0/1'},
    })
    .withMetadata({orientation: 6})
    .jpeg({quality: 92})
    .toBuffer();
  writeFileSync(join(DIR, 'gps_orient6.jpg'), withExif);
  const m = await sharp(withExif).metadata();
  const txt = withExif.toString('latin1');
  console.log('gps_orient6.jpg', withExif.length, 'orientation', m.orientation, 'w/h', m.width, m.height, 'exif', !!m.exif,
    'hasGPS', txt.includes('GPSLatitude') || txt.includes('TestCam'), 'hasMake', txt.includes('TestCam'), 'hasSoft', txt.includes('SpySoft'));
}

// 2) Wide-gamut P3 JPEG
{
  const solid = await sharp({create: {width: 900, height: 600, channels: 3, background: {r: 255, g: 0, b: 0}}}).jpeg({quality: 95}).toBuffer();
  const p3 = await sharp(solid).withIccProfile('p3').jpeg({quality: 92}).toBuffer();
  writeFileSync(join(DIR, 'wide_p3.jpg'), p3);
  const m = await sharp(p3).metadata();
  console.log('wide_p3.jpg', p3.length, 'icc', !!m.icc, 'space', m.space);
}

// 3) Transparent PNG 600x400 (<=800 => thumbnail reuses main)
{
  const W = 600, H = 400, raw = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    raw[i] = 120; raw[i + 1] = 200; raw[i + 2] = 60;
    raw[i + 3] = x < W / 2 ? 128 : 255;
  }
  const png = await sharp(raw, {raw: {width: W, height: H, channels: 4}}).png().toBuffer();
  writeFileSync(join(DIR, 'alpha.png'), png);
  console.log('alpha.png', png.length);
}

// 4) Large image (>800) for thumbnail generation: 1600x900 PNG
{
  const png = await sharp({create: {width: 1600, height: 900, channels: 3, background: {r: 40, g: 120, b: 200}}}).png().toBuffer();
  writeFileSync(join(DIR, 'large.png'), png);
  console.log('large.png', png.length);
}

// 5) Corrupted / unsupported
writeFileSync(join(DIR, 'corrupt.jpg'), Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('not a real jpeg at all'.repeat(20))]));
writeFileSync(join(DIR, 'corrupt.mp4'), Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.from('garbage'.repeat(50))]));
writeFileSync(join(DIR, 'notes.txt'), 'hello');
writeFileSync(join(DIR, 'big.bin'), Buffer.alloc(3 * 1024 * 1024, 7));

// 6) Compatible MP4 (H.264 + AAC, no rotation) with metadata
ff(['-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
  '-t', '2', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
  '-metadata', 'title=Secret Title', '-metadata', 'artist=Secret Artist', '-metadata', 'comment=Secret Comment GPS 3.8667N 11.5167E',
  '-metadata', 'location=+3.8667+11.5167/', '-metadata', 'creation_time=2020-01-02T03:04:05Z', '-movflags', '+faststart', join(DIR, 'compat.mp4')]);
console.log('compat.mp4', statSync(join(DIR, 'compat.mp4')).size);

// 7) Non-compatible video: WebM VP9/Opus with metadata (transcode path) 2560x1440? Use 2560x1440 VP9 1s + opus (tests downscale too)
ff(['-f', 'lavfi', '-i', 'testsrc2=size=2560x1440:rate=15', '-f', 'lavfi', '-i', 'sine=frequency=330:sample_rate=48000',
  '-t', '1.5', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '1M', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '96k',
  '-metadata', 'title=Secret WebM', '-metadata', 'artist=Secret Artist', '-metadata', 'comment=location +3.8667+11.5167', join(DIR, 'webm1440.webm')]);
console.log('webm1440.webm', statSync(join(DIR, 'webm1440.webm')).size);

// 8) Rotated MP4 (display matrix 90): portrait display 720x1280 from stored 1280x720 h264/aac
try {
  ff(['-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=550:sample_rate=44100',
    '-t', '1.2', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k',
    '-metadata:s:v:0', 'rotate=90', '-metadata', 'title=Secret Rotated', join(DIR, 'rotated.mp4')]);
  console.log('rotated.mp4', statSync(join(DIR, 'rotated.mp4')).size);
} catch (e) { console.log('rotated.mp4 generation failed', String(e).slice(0, 200)); }

// 9) Compatible MP3 with ID3 tags
ff(['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '2', '-c:a', 'libmp3lame', '-b:a', '128k',
  '-metadata', 'title=Secret Song', '-metadata', 'artist=Secret Artist', '-metadata', 'album=Secret Album', '-metadata', 'date=2020',
  '-metadata', 'comment=GPS 3.8667N 11.5167E', '-id3v2_version', '3', join(DIR, 'tagged.mp3')]);
console.log('tagged.mp3', statSync(join(DIR, 'tagged.mp3')).size);

// 10) WAV with INFO metadata (transcode path)
ff(['-f', 'lavfi', '-i', 'sine=frequency=300:sample_rate=44100', '-t', '1.5', '-c:a', 'pcm_s16le',
  '-metadata', 'title=Secret Wav', '-metadata', 'artist=Secret Artist', '-metadata', 'comment=GPS 3.8667N 11.5167E', join(DIR, 'tagged.wav')]);
console.log('tagged.wav', statSync(join(DIR, 'tagged.wav')).size);

// 11) M4A AAC copy candidate with metadata
ff(['-f', 'lavfi', '-i', 'sine=frequency=390:sample_rate=44100', '-t', '1.5', '-c:a', 'aac', '-b:a', '128k',
  '-metadata', 'title=Secret M4A', '-metadata', 'artist=Secret Artist', '-metadata', 'comment=GPS 3.8667N 11.5167E', '-movflags', '+faststart', join(DIR, 'tagged.m4a')]);
console.log('tagged.m4a', statSync(join(DIR, 'tagged.m4a')).size);
