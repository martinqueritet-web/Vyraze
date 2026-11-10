// Décode un HDRI .exr (paquet @pmndrs/assets, CC0, Poly Haven) en flottants bruts : largeur, hauteur, RGBA float32
import fs from 'fs';
import { EXRLoader } from '../../node_modules/three/examples/jsm/loaders/EXRLoader.js';
import { FloatType } from '../../node_modules/three/build/three.module.js';
const [src, out] = process.argv.slice(2);
const txt = fs.readFileSync(src, 'utf8'); const b64 = txt.match(/base64,([A-Za-z0-9+/=]+)/)[1];
const buf = Buffer.from(b64, 'base64'); const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
const L = new EXRLoader(); L.setDataType(FloatType); const r = L.parse(ab);
const hdr = Buffer.alloc(8); hdr.writeUInt32LE(r.width, 0); hdr.writeUInt32LE(r.height, 4);
fs.writeFileSync(out, Buffer.concat([hdr, Buffer.from(r.data.buffer, r.data.byteOffset, r.data.byteLength)]));
console.log(src, r.width, r.height, r.data.length / (r.width * r.height));
