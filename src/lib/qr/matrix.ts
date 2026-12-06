import QRCode from "qrcode";

/** The QR code for a link, as rows of dark (true) and light (false) modules. */
export function qrMatrix(text: string): boolean[][] {
  const code = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = code.modules.size;
  const rows: boolean[][] = [];
  for (let row = 0; row < size; row += 1) {
    const cells: boolean[] = [];
    for (let column = 0; column < size; column += 1) cells.push(Boolean(code.modules.get(row, column)));
    rows.push(cells);
  }
  return rows;
}
