import QRCode from "qrcode";

/** QR berisi kode unit, sehingga tetap berlaku walau alamat situs berubah. */
export function Qr({ value, className }: { value: string; className?: string }) {
  const { size, data } = QRCode.create(value, { errorCorrectionLevel: "M" }).modules;
  let path = "";
  data.forEach((on, i) => { if (on) path += `M${i % size} ${Math.floor(i / size)}h1v1h-1z`; });
  return (
    <svg viewBox={`-2 -2 ${size + 4} ${size + 4}`} className={className} role="img" aria-label={`QR ${value}`} shapeRendering="crispEdges">
      <path d={`M-2 -2h${size + 4}v${size + 4}h-${size + 4}z`} fill="#fff" /><path d={path} fill="#000" />
    </svg>
  );
}
