import type { AIRequest, AIResponse } from "./ai-contract";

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
  mask?: string;
  aiBackground?: boolean;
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
  const external = needsProvider(req.edit) || !!req.aiBackground;
  if (external && !req.mask && !provider)
    throw Error("Esta edição precisa de um serviço de IA e uma máscara revisada.");
  if (external && !req.mask) throw Error("Envie uma máscara revisada do produto.");
  const src = external ? await maskedPhoto(req.original, req.mask!) : req.original;
  const im = await loadImage(src);
  const background =
    external && req.edit !== edits[0] && provider ? await loadImage(await provider(req)) : null;
  if (external && req.edit !== edits[0] && !background)
    throw Error("Esta edição precisa de um serviço de IA conectado.");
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
  if (background) ctx.drawImage(background, 0, 0, w, h);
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

/** White protects original pixels; black removes background. No generated product pixels are used. */
export function applyProductMask(original: Uint8ClampedArray, mask: Uint8ClampedArray) {
  if (!original.length || original.length !== mask.length || original.length % 4)
    throw Error("Máscara incompatível.");
  const output = new Uint8ClampedArray(original);
  let protectedPixels = 0;
  let removedPixels = 0;
  for (let i = 0; i < output.length; i += 4) {
    const keep = mask[i] === 255 && mask[i + 1] === 255 && mask[i + 2] === 255;
    const remove = mask[i] === 0 && mask[i + 1] === 0 && mask[i + 2] === 0;
    if (mask[i + 3] !== 255 || (!keep && !remove))
      throw Error("Use uma máscara opaca, somente em preto e branco.");
    if (keep) protectedPixels++;
    else {
      removedPixels++;
      output[i + 3] = 0;
    }
  }
  if (!protectedPixels || !removedPixels) throw Error("Máscara sem separação do produto e fundo.");
  return output;
}

export async function maskedPhoto(original: string, mask: string): Promise<string> {
  const [photo, stencil] = await Promise.all([loadImage(original), loadImage(mask)]);
  if (photo.width !== stencil.width || photo.height !== stencil.height)
    throw Error("A máscara deve ter as mesmas dimensões da foto.");
  if (photo.width * photo.height > 16000000) throw Error("Imagem muito grande para segmentação.");
  const canvas = document.createElement("canvas");
  canvas.width = photo.width;
  canvas.height = photo.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Editor indisponível.");
  ctx.drawImage(photo, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(stencil, 0, 0);
  const maskPixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  pixels.data.set(applyProductMask(pixels.data, maskPixels.data));
  ctx.putImageData(pixels, 0, 0);
  return canvas.toDataURL("image/png");
}

export function createStudioAIProvider(
  send: (data: AIRequest) => Promise<AIResponse>,
  resolveAsset: (id: string) => Promise<string>,
  productId: string,
  requestId: () => string = () => crypto.randomUUID(),
): ImageProvider {
  return async (req) => {
    if (!req.mask) throw Error("Envie uma máscara revisada do produto.");
    const operation = req.edit === edits[6] ? "image-banner" : "image-social";
    const brief = JSON.stringify({
      style: req.style,
      description: req.description,
      variant: req.variant,
      task: "Gere somente um fundo vazio, sem produtos, letras, preços ou logotipos.",
    });
    // Send a blank reference, never the original product, to the generative model.
    const canvas = document.createElement("canvas");
    canvas.width = req.width;
    canvas.height = req.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Editor indisponível.");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, req.width, req.height);
    const response = await send({
      operation,
      requestId: requestId(),
      productIds: productId ? [productId] : [],
      brief,
      image: canvas.toDataURL("image/png"),
      width: req.width,
      height: req.height,
    });
    if (response.status !== "ok") throw Error(response.message);
    if (response.result.kind !== "image") throw Error("Fundo inválido.");
    return resolveAsset(response.result.assetId);
  };
}

/** Conservative segmentation for uniform backgrounds connected to the image border. */
export function segmentUniformBackground(pixels: Uint8ClampedArray, w: number, h: number) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 2 ||
    h < 2 ||
    w * h > 16000000 ||
    pixels.length !== w * h * 4
  )
    throw Error("Dimensões inválidas.");
  const n = w * h;
  const corners = [0, w - 1, n - w, n - 1];
  const similar = (i: number) =>
    [0, 1, 2].every((c) => Math.abs(pixels[i * 4 + c] - pixels[c]) <= 18) &&
    pixels[i * 4 + 3] === pixels[3];
  if (!corners.every(similar)) throw Error("Fundo complexo: segmentação automática indisponível.");
  const visited = new Uint8Array(n);
  const queue = new Int32Array(n);
  let head = 0;
  let tail = 0;
  function add(i: number) {
    if (!visited[i] && similar(i)) {
      visited[i] = 1;
      queue[tail++] = i;
    }
  }
  for (let x = 0; x < w; x++) {
    add(x);
    add(n - w + x);
  }
  for (let y = 0; y < h; y++) {
    add(y * w);
    add(y * w + w - 1);
  }
  while (head < tail) {
    const i = queue[head++];
    if (i % w) add(i - 1);
    if (i % w < w - 1) add(i + 1);
    if (i >= w) add(i - w);
    if (i < n - w) add(i + w);
  }
  if (tail < n * 0.05 || tail > n * 0.95)
    throw Error("Não foi possível separar o produto com segurança.");
  const mask = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    mask.fill(visited[i] ? 0 : 255, i * 4, i * 4 + 3);
    mask[i * 4 + 3] = 255;
  }
  return mask;
}

export async function automaticMask(original: string) {
  const photo = await loadImage(original);
  if (photo.width * photo.height > 16000000) throw Error("Imagem muito grande.");
  const canvas = document.createElement("canvas");
  canvas.width = photo.width;
  canvas.height = photo.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Editor indisponível.");
  ctx.drawImage(photo, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  data.data.set(segmentUniformBackground(data.data, canvas.width, canvas.height));
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL("image/png");
}
