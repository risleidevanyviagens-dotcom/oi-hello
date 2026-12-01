export const edits = [
  "Remover fundo",
  "Substituir fundo",
  "Melhorar iluminação",
  "Melhorar nitidez e qualidade",
  "Criar cenário profissional",
  "Criar cenário temático",
  "Criar banner promocional",
] as const;
export const styles = [
  "Fundo branco profissional",
  "Fundo neutro",
  "Delicado e romântico",
  "Minimalista",
  "Vintage",
  "Elegante e sofisticado",
  "Infantil",
  "Natal",
  "Páscoa",
  "Dia das Mães",
  "Cenário personalizado",
] as const;
export const formats = [
  { name: "Feed quadrado", width: 1080, height: 1080 },
  { name: "Feed vertical", width: 1080, height: 1350 },
  { name: "Stories e status do WhatsApp", width: 1080, height: 1920 },
] as const;
export type Edit = (typeof edits)[number];
export type Banner = { name: string; headline: string; price: string; terms: string; logo: string };
export type ImageRequest = {
  original: string;
  edit: Edit;
  style: string;
  description: string;
  width: number;
  height: number;
  variant: number;
};
export type ImageProvider = (request: ImageRequest) => Promise<string>;
export const preservationInstructions =
  "Edite a fotografia original, sem recriar o produto. Preserve integralmente formato, proporções, cores, estampas, textos, personalização, acabamentos e características físicas. Para fundo e cenário, segmente o produto e preserve seus pixels; altere apenas o exterior da máscara. Não invente elementos no produto. Retorne PNG com transparência para remoção de fundo. Não adicione texto promocional; ele será composto localmente.";
export function needsProvider(edit: Edit) {
  return edit === edits[0] || edit === edits[1] || edit === edits[4] || edit === edits[5];
}
export function contain(sw: number, sh: number, w: number, h: number) {
  if ([sw, sh, w, h].some((n) => !Number.isFinite(n) || n <= 0)) throw Error("Dimensões inválidas");
  const scale = Math.min(w / sw, h / sh);
  return {
    width: sw * scale,
    height: sh * scale,
    x: (w - sw * scale) / 2,
    y: (h - sh * scale) / 2,
  };
}
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(Error("Não foi possível abrir a imagem."));
    im.src = src;
  });
}
export async function readPhoto(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw Error("Escolha uma imagem JPG, PNG ou WebP de até 12 MB.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error("Não foi possível ler a foto."));
    reader.readAsDataURL(file);
  });
}
function wrap(ctx: CanvasRenderingContext2D, value: string, width: number) {
  const lines: string[] = [];
  for (const paragraph of value.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (!word) continue;
      for (const char of word) {
        if (ctx.measureText(char).width > width) throw Error("Texto muito largo.");
      }
      const next = line ? line + " " + word : word;
      if (ctx.measureText(next).width > width) {
        if (line) lines.push(line);
        line = "";
        for (const char of word) {
          if (ctx.measureText(line + char).width > width) {
            lines.push(line);
            line = "";
          }
          line += char;
        }
      } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}
export async function renderStudio(
  req: ImageRequest,
  banner: Banner,
  provider?: ImageProvider,
): Promise<string> {
  const external = needsProvider(req.edit);
  if (external && !provider) throw Error("Esta edição precisa de um serviço de IA conectado.");
  const src = external ? await provider!(req) : req.original;
  const im = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = req.width;
  canvas.height = req.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Editor indisponível.");
  const w = canvas.width,
    h = canvas.height;
  const isBanner = req.edit === edits[6];
  if (req.edit !== edits[0]) {
    ctx.fillStyle = isBanner ? (req.variant % 2 ? "#FFF7F1" : "#F5DFE5") : "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
  }
  let top = 0,
    bottom = h;
  if (isBanner) {
    const fields = [
      { text: banner.headline, size: 58 },
      { text: banner.name, size: 46 },
      { text: banner.price, size: 58 },
      { text: banner.terms, size: 30 },
    ];
    let y = 45;
    ctx.fillStyle = "#563944";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const f of fields) {
      if (!f.text.trim()) continue;
      ctx.font = "600 " + f.size + "px sans-serif";
      const lines = wrap(ctx, f.text, w - 100);
      for (const line of lines) {
        ctx.fillText(line, w / 2, y);
        y += f.size * 1.2;
      }
      y += 15;
    }
    top = y + 15;
    if (banner.logo) {
      const logo = await loadImage(banner.logo);
      const r = contain(logo.width, logo.height, 180, 100);
      ctx.drawImage(logo, (w - 180) / 2 + r.x, h - 125 + r.y, r.width, r.height);
      bottom = h - 145;
    } else bottom = h - 35;
    if (bottom - top < 200) throw Error("Reduza o texto do banner para manter espaço para a foto.");
  }
  const pad = isBanner ? 45 : 0;
  const r = contain(im.width, im.height, w - 2 * pad, bottom - top);
  ctx.imageSmoothingQuality = "high";
  if (req.edit === edits[2]) ctx.filter = "brightness(" + (req.variant % 2 ? 1.12 : 1.07) + ")";
  ctx.drawImage(im, pad + r.x, top + r.y, r.width, r.height);
  ctx.filter = "none";
  if (req.edit === edits[3]) {
    const data = ctx.getImageData(0, 0, w, h),
      original = new Uint8ClampedArray(data.data),
      strength = req.variant % 2 ? 0.12 : 0.07;
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        for (let c = 0; c < 3; c++)
          data.data[i + c] =
            original[i + c] +
            strength *
              (4 * original[i + c] -
                original[i + c - 4] -
                original[i + c + 4] -
                original[i + c - w * 4] -
                original[i + c + w * 4]);
      }
    ctx.putImageData(data, 0, 0);
  }
  return canvas.toDataURL("image/png");
}
