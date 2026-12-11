const { createRequire } = require("module");
const req = createRequire("/home/abinercosta/servicos/linktree-empresas-nfc/nfc-link-tree/package.json");
const sharp = req("sharp"), QRCode = req("qrcode"), crypto = require("crypto");
const S = "/tmp/claude-1000/s/267103327510/scratchpad";
const BASE = "http://192.168.0.134:3100";
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const cod = () => Array.from({ length: 6 }, () => ALFA[crypto.randomInt(ALFA.length)]).join("");
const DPI = 300, MM = DPI / 25.4;                 // px por mm na saída
const W = Math.round(100 * MM), H = Math.round(150 * MM);
const ESC = W / 1024;                              // modelo: 1024 px = 100 mm
const QUADROS = [{ rotulo: "Google", cx: 288, cy: 892 }, { rotulo: "Instagram", cx: 736, cy: 892 }];
const FUNDO = Math.round(32.8 * MM), LADO_QR = Math.round(31.1 * MM);

// Logo central do modelo: recorte com o preto do QR de exemplo trocado por branco.
async function logo(cx, cy, ladoSrc, ladoDst) {
  const { data, info } = await sharp(`${S}/gimg-000.png`)
    .extract({ left: cx - ladoSrc / 2, top: cy - ladoSrc / 2, width: ladoSrc, height: ladoSrc })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 3) if (data[i] < 60 && data[i + 1] < 60 && data[i + 2] < 60) data[i] = data[i + 1] = data[i + 2] = 255;
  return sharp(data, { raw: info }).resize(ladoDst, ladoDst, { kernel: "lanczos3" }).png().toBuffer();
}

(async () => {
  const codigos = QUADROS.map(() => cod());
  const camadas = [];
  for (const [i, q] of QUADROS.entries()) {
    const url = `${BASE}/p/${codigos[i]}`;
    const qr = await sharp(await QRCode.toBuffer(url, { errorCorrectionLevel: "H", margin: 0, width: 1200 }))
      .resize(LADO_QR, LADO_QR, { kernel: "nearest" }).png().toBuffer();
    const cx = Math.round(q.cx * ESC), cy = Math.round(q.cy * ESC);
    camadas.push({ input: { create: { width: FUNDO, height: FUNDO, channels: 3, background: "#ffffff" } }, left: cx - FUNDO / 2 | 0, top: cy - FUNDO / 2 | 0 });
    camadas.push({ input: qr, left: cx - (LADO_QR >> 1), top: cy - (LADO_QR >> 1) });
    const ladoLogo = Math.round(LADO_QR * 0.26);
    camadas.push({ input: await logo(q.cx, q.cy, 112, ladoLogo), left: cx - (ladoLogo >> 1), top: cy - (ladoLogo >> 1) });
    console.log(q.rotulo, codigos[i], url);
  }
  await sharp(`${S}/gimg-000.png`).resize(W, H, { kernel: "lanczos3" }).composite(camadas)
    .withMetadata({ density: DPI }).png().toFile(`${S}/placa-teste.png`);
  require("fs").writeFileSync(`${S}/codigos-teste.json`, JSON.stringify(QUADROS.map((q, i) => ({ rotulo: q.rotulo, codigo: codigos[i] }))));
  console.log("ok", W, H);
})();
