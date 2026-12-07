import { expect, it } from "vitest";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { signTicket, verifyTicket } from "./signature";

it("a generated ticket QR scans back to a verified booking code", async () => {
  const payload = await signTicket("s3cret", "TC-7K2M9QXA");
  const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
  const n = qr.modules.size,
    scale = 8,
    margin = 4,
    size = (n + margin * 2) * scale;
  const rgba = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!qr.modules.get(y, x)) continue;
      for (let dy = 0; dy < scale; dy++)
        for (let dx = 0; dx < scale; dx++) {
          const i = (((y + margin) * scale + dy) * size + (x + margin) * scale + dx) * 4;
          rgba[i] = rgba[i + 1] = rgba[i + 2] = 0;
        }
    }
  const decoded = jsQR(rgba, size, size);
  expect(decoded?.data).toBe(payload);
  expect(await verifyTicket("s3cret", decoded!.data)).toBe("TC-7K2M9QXA");
});
