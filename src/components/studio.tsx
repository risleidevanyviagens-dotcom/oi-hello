import { useEffect, useState } from "react";
import { getAIAsset, requestAI } from "../lib/ai-api";
import { automaticMask, createStudioAIProvider, maskedPhoto } from "../lib/studio";
import { AppNotice, AppConfirm } from "./app-confirm";
import type { Confirmation } from "./app-confirm";
import { edits, styles, formats, needsProvider, readPhoto, renderStudio } from "../lib/studio";
import type { Edit, Banner, ImageProvider } from "../lib/studio";
import { calculateOffer, offerMessage, brl } from "../lib/offers";
import type { OfferDraft } from "../lib/offers";
import type { MessageSeed } from "../lib/messages";
type Product = Record<string, string>;
type SavedOffer = { id: string; draft: OfferDraft };
type GalleryItem = { id: string; image: string; name: string; seed: MessageSeed; format: string };
const panel =
  "cv-rise space-y-4 rounded-[1.75rem] border border-[#F5DFE5] bg-white p-5 shadow-[0_18px_35px_-24px_rgba(137,90,104,0.45)] sm:p-6";
const input =
  "mt-1.5 w-full min-h-12 rounded-2xl border border-[#E4C7D0] bg-white px-4 py-3 text-base text-[#563944] outline-none transition placeholder:text-[#B08E99] focus:border-[#C68C9D] focus:ring-4 focus:ring-[#F5DFE5]";
const primary =
  "min-h-[52px] rounded-2xl bg-gradient-to-br from-[#A06B7C] to-[#895A68] px-5 py-3 text-base font-semibold text-white shadow-[0_14px_24px_-12px_rgba(137,90,104,0.8)] transition hover:brightness-[1.04] active:scale-[0.98] disabled:opacity-50";
const secondary =
  "min-h-12 rounded-2xl border border-[#C68C9D] bg-white px-4 py-3 text-base font-medium text-[#895A68] transition hover:bg-[#FDF3F6] active:scale-[0.98] disabled:opacity-50";
const empty: Banner = { name: "", headline: "", price: "", terms: "", logo: "" };
const galleryKey = "criarte-vendas-v1-gallery";
function read<T>(key: string): T[] {
  const data = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(data)) throw Error("Dados inválidos");
  return data;
}
function download(src: string, name: string) {
  const a = document.createElement("a");
  a.href = src;
  a.download = (name || "criarte-divulgacao").replace(/[^\p{L}\p{N}_-]+/gu, "-") + ".png";
  a.click();
}
export function Studio({
  provider,
  onMessage,
  initialProduct,
  campaign,
}: {
  campaign?: { name: string; date: string };
  initialProduct?: string;
  provider?: ImageProvider;
  onMessage: (seed: MessageSeed) => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [offers, setOffers] = useState<SavedOffer[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [productId, setProductId] = useState("");
  const [offerId, setOfferId] = useState("");
  const [original, setOriginal] = useState("");
  const [mask, setMask] = useState("");
  const [maskPreview, setMaskPreview] = useState("");
  const [maskApproved, setMaskApproved] = useState(false);
  const [aiBackground, setAiBackground] = useState(false);
  const [result, setResult] = useState("");
  const [edit, setEdit] = useState<Edit>(edits[2]);
  const [style, setStyle] = useState<string>(styles[0]);
  const [description, setDescription] = useState("");
  const [format, setFormat] = useState(0);
  const [banner, setBanner] = useState<Banner>(empty);
  const [variant, setVariant] = useState(0);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [pending, setPending] = useState<Confirmation | null>(null);
  useEffect(() => {
    try {
      const ps = read<Product>("criarte-vendas-v1-products");
      setProducts(ps);
      const p = ps.find((x) => x.id === initialProduct);
      if (p) {
        setProductId(p.id);
        setOriginal(p.photo || "");
        setBanner({
          ...empty,
          headline: campaign?.name || "",
          name: p.name,
          price: p.price ? brl(Number(p.price)) : "",
          terms: p.deadline ? "Prazo: " + p.deadline : "",
        });
      }
      if (campaign) {
        setEdit(edits[6]);
        if (!p) setBanner({ ...empty, headline: campaign.name });
      }
      setOffers(read<SavedOffer>("criarte-vendas-v1-offers"));
      setGallery(read<GalleryItem>(galleryKey));
      setReady(true);
    } catch {
      fail("Não foi possível carregar os dados locais.");
    }
  }, [campaign, initialProduct]);
  function fail(message: string) {
    setError(true);
    setNotice(message);
  }
  function success(message: string) {
    setError(false);
    setNotice(message);
  }
  function reset() {
    setResult("");
    setVariant(0);
    setNotice("");
  }
  function chooseProduct(id: string) {
    const p = products.find((x) => x.id === id);
    setMask("");
    setMaskApproved(false);
    setMaskPreview("");
    setProductId(id);
    setOfferId("");
    setOriginal(p?.photo || "");
    setBanner({
      ...empty,
      name: p?.name || "",
      price: p?.price && Number.isFinite(Number(p.price)) ? brl(Number(p.price)) : "",
      terms: p?.deadline ? "Prazo: " + p.deadline : "",
    });
    reset();
  }
  function chooseOffer(id: string) {
    const o = offers.find((x) => x.id === id);
    if (!o) {
      setOfferId("");
      reset();
      return;
    }
    const r = calculateOffer(o.draft);
    if (!r) {
      fail("Revise a oferta antes de divulgar.");
      return;
    }
    const p = products.find((x) => x.id === o.draft.main.id);
    setMask("");
    setMaskApproved(false);
    setMaskPreview("");
    setOfferId(id);
    setProductId(o.draft.main.id);
    setOriginal(o.draft.main.photo || p?.photo || "");
    setBanner({
      ...empty,
      name: o.draft.main.name,
      headline: "Oferta especial",
      price: brl(r.promo),
      terms: [
        o.draft.type === "Combo de produtos" ? o.draft.extra.qty + " × " + o.draft.extra.name : "",
        o.draft.type === "Compre mais e pague menos"
          ? "Leve " + o.draft.main.qty + ", pague " + o.draft.payQty
          : "",
        o.draft.type === "Compre e ganhe um brinde"
          ? "Brinde: " + o.draft.extra.qty + " × " + o.draft.extra.name
          : "",
        o.draft.available ? "Disponíveis: " + o.draft.available : "",
        o.draft.deadline ? "Até " + o.draft.deadline.split("-").reverse().join("/") : "",
        o.draft.conditions,
      ]
        .filter(Boolean)
        .join("\n"),
    });
    reset();
  }
  async function upload(file: File | undefined, logo = false) {
    if (!file) return;
    setBusy(true);
    try {
      const src = await readPhoto(file);
      if (logo) setBanner((b) => ({ ...b, logo: src }));
      else {
        setOriginal(src);
        setMask("");
        setMaskApproved(false);
        setMaskPreview("");
      }
      reset();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Não foi possível abrir a foto.");
    } finally {
      setBusy(false);
    }
  }
  async function generate(another = false) {
    if (!original || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const next = another ? variant + 1 : variant;
      const f = formats[format];
      const image = await renderStudio(
        {
          original,
          edit,
          style,
          description,
          width: f.width,
          height: f.height,
          variant: next,
          mask,
          aiBackground: edit === edits[6] && aiBackground,
        },
        banner,
        provider ??
          createStudioAIProvider(
            (data) => requestAI({ data }),
            async (assetId) => {
              const { url } = await getAIAsset({ data: { assetId } });
              if (!url) throw Error("Não foi possível acessar o fundo.");
              const response = await fetch(url);
              if (!response.ok) throw Error("Não foi possível carregar o fundo.");
              const blob = await response.blob();
              return new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = () => reject(Error("Não foi possível ler o fundo."));
                reader.readAsDataURL(blob);
              });
            },
            productId,
          ),
      );
      setResult(image);
      setVariant(next);
      success("Imagem editada com sucesso!");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Não foi possível editar a imagem.");
    } finally {
      setBusy(false);
    }
  }
  function seed(): MessageSeed {
    const o = offers.find((x) => x.id === offerId);
    const r = o ? calculateOffer(o.draft) : null;
    const p = products.find((x) => x.id === productId);
    return {
      type: o ? "Divulgação de promoção" : "Divulgação de produto",
      productId,
      offerId,
      product: banner.name || p?.name || "",
      benefits: p?.description || "",
      terms:
        o && r ? offerMessage(o.draft, r) : [banner.price, banner.terms].filter(Boolean).join("\n"),
      extra: banner.headline,
    };
  }
  function persist(next: GalleryItem[]) {
    try {
      localStorage.setItem(galleryKey, JSON.stringify(next));
      setGallery(next);
      return true;
    } catch {
      fail("Não foi possível salvar a imagem. O armazenamento local pode estar cheio.");
      return false;
    }
  }
  function save() {
    if (!result || !ready) return;
    if (
      persist([
        {
          id: crypto.randomUUID(),
          image: result,
          name: banner.name || "Imagem de divulgação",
          seed: seed(),
          format: formats[format].name,
        },
        ...gallery,
      ])
    )
      success("Imagem salva na galeria!");
  }
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <AppNotice
        message={
          provider
            ? "Serviço de edição conectado."
            : "Edição local disponível. Fundos com IA dependem de autorização e máscara revisada."
        }
      />
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          1. Escolha a fotografia
        </h2>
        <fieldset disabled={busy} className="space-y-3">
          <label className="block text-sm">
            Produto cadastrado
            <select
              className={input}
              value={productId}
              onChange={(e) => chooseProduct(e.target.value)}
            >
              <option value="">Foto da galeria</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Oferta cadastrada (opcional)
            <select className={input} value={offerId} onChange={(e) => chooseOffer(e.target.value)}>
              <option value="">Nenhuma oferta</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.draft.main.name} — {o.draft.type}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            {original ? "Substituir fotografia" : "Enviar foto da galeria"}
            <input
              className={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {original && (
            <img
              src={original}
              alt="Fotografia original"
              className="max-h-72 w-full rounded-xl object-contain"
            />
          )}
        </fieldset>
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">2. Escolha a edição</h2>
        <fieldset disabled={busy} className="space-y-3">
          <label className="block text-sm">
            Ferramenta
            <select
              className={input}
              value={edit}
              onChange={(e) => {
                setEdit(e.target.value as Edit);
                reset();
              }}
            >
              {edits.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          {edit === edits[6] && (
            <label className="flex min-h-12 items-center gap-3 text-base">
              <input
                type="checkbox"
                className="h-6 w-6 shrink-0 accent-[#895A68]"
                checked={aiBackground}
                onChange={(e) => {
                  setAiBackground(e.target.checked);
                  reset();
                }}
              />
              Usar fundo personalizado com IA
            </label>
          )}
          {(needsProvider(edit) || (edit === edits[6] && aiBackground)) && (
            <>
              <label className="block text-sm">
                Estilo do cenário
                <select
                  className={input}
                  value={style}
                  onChange={(e) => {
                    setStyle(e.target.value);
                    reset();
                  }}
                >
                  {styles.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Descreva o cenário desejado
                <textarea
                  className={input}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    reset();
                  }}
                  placeholder="Ex.: mesa clara, luz suave e flores delicadas"
                />
              </label>
              <button
                className={secondary}
                disabled={!original || busy}
                onClick={async () => {
                  setBusy(true);
                  setMaskApproved(false);
                  setMask("");
                  setMaskPreview("");
                  try {
                    const next = await automaticMask(original);
                    setMaskPreview(await maskedPhoto(original, next));
                    setMask(next);
                    reset();
                  } catch (cause) {
                    fail(cause instanceof Error ? cause.message : "Segmentação indisponível.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Detectar produto automaticamente
              </button>
              <label className="block text-sm">
                Máscara revisada (PNG preto e branco, mesmas dimensões da foto)
                <input
                  className={input}
                  type="file"
                  accept="image/png"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setBusy(true);
                    try {
                      setMaskApproved(false);
                      setMask("");
                      setMaskPreview("");
                      const next = await readPhoto(file);
                      setMaskPreview(await maskedPhoto(original, next));
                      setMask(next);
                      reset();
                    } catch (cause) {
                      fail(cause instanceof Error ? cause.message : "Máscara inválida.");
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              </label>
              {mask && (
                <img src={mask} alt="Máscara do produto" className="max-h-48 object-contain" />
              )}
              {maskPreview && (
                <label className="block text-sm">
                  <img
                    src={maskPreview}
                    alt="Prévia do recorte"
                    className="max-h-72 object-contain"
                  />
                  <input
                    type="checkbox"
                    className="h-6 w-6 shrink-0 accent-[#895A68]"
                    checked={maskApproved}
                    onChange={(e) => setMaskApproved(e.target.checked)}
                  />
                  Confirmo que todo o produto está preservado.
                </label>
              )}
              <p className="text-xs">
                A detecção local funciona em fundos uniformes. Confira toda a silhueta antes de
                aprovar. Fundos complexos podem exigir outra foto ou máscara.
              </p>
            </>
          )}
          <label className="block text-sm">
            Formato de divulgação
            <select
              className={input}
              value={format}
              onChange={(e) => {
                setFormat(Number(e.target.value));
                reset();
              }}
            >
              {formats.map((f, i) => (
                <option key={f.name} value={i}>
                  {f.name} — {f.width} × {f.height} px
                </option>
              ))}
            </select>
          </label>
          {edit === edits[6] && (
            <div className="space-y-3">
              {(
                [
                  ["name", "Nome do produto"],
                  ["headline", "Chamada promocional"],
                  ["price", "Preço"],
                  ["terms", "Condições da oferta"],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className="block text-sm">
                  {label} (opcional)
                  <textarea
                    rows={k === "terms" ? 3 : 1}
                    className={input}
                    value={banner[k]}
                    onChange={(e) => {
                      setBanner((b) => ({ ...b, [k]: e.target.value }));
                      reset();
                    }}
                  />
                </label>
              ))}
              <label className="block text-sm">
                Logotipo (opcional)
                <input
                  className={input}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    void upload(e.target.files?.[0], true);
                    e.target.value = "";
                  }}
                />
              </label>
              {banner.logo && (
                <div>
                  <img src={banner.logo} alt="Logotipo" className="h-16 object-contain" />
                  <button
                    className={secondary}
                    onClick={() => {
                      setBanner((b) => ({ ...b, logo: "" }));
                      reset();
                    }}
                  >
                    Remover logotipo
                  </button>
                </div>
              )}
            </div>
          )}
        </fieldset>
        <p className="text-xs">
          A edição local mantém a fotografia original, sem recortes ou deformações. Iluminação e
          nitidez aplicam ajustes suaves aos pixels.
        </p>
        <button
          className={primary}
          disabled={
            busy ||
            !original ||
            ((needsProvider(edit) || (edit === edits[6] && aiBackground)) &&
              (!mask || !maskApproved))
          }
          onClick={() => generate()}
        >
          {busy ? "Processando…" : "Editar imagem"}
        </button>
        <AppNotice message={notice} error={error} />
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">
          3. Compare e divulgue
        </h2>
        {result ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-sm">Original</p>
                <img src={original} alt="Original" className="w-full rounded-xl object-contain" />
              </div>
              <div>
                <p className="text-sm">
                  Editada — {formats[format].width} × {formats[format].height} px
                </p>
                <img
                  src={result}
                  alt="Resultado da edição"
                  className="w-full rounded-xl object-contain"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className={secondary} disabled={busy} onClick={() => generate(true)}>
                Gerar outra versão
              </button>
              <button
                className={primary}
                disabled={busy}
                onClick={() => download(result, banner.name)}
              >
                Baixar imagem
              </button>
              <button className={secondary} disabled={busy || !ready} onClick={save}>
                Salvar na galeria
              </button>
              <button className={secondary} disabled={busy} onClick={() => onMessage(seed())}>
                Criar mensagem de divulgação
              </button>
            </div>
          </>
        ) : (
          <p className="text-sm">A imagem editada aparecerá aqui após o processamento.</p>
        )}
      </section>
      <section className={panel}>
        <h2 className="text-xl font-semibold tracking-tight text-[#563944]">4. Minha galeria</h2>
        <p className="text-xs">Imagens salvas neste navegador.</p>
        {!gallery.length && (
          <p className="text-sm">
            Você ainda não salvou nenhuma imagem. Edite uma foto acima e toque em “Salvar na
            galeria” para vê-la aqui.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {gallery.map((g) => (
            <article
              key={g.id}
              className="space-y-2 rounded-2xl border border-[#F5DFE5] bg-[#FDF8FA] p-4"
            >
              <img src={g.image} alt={g.name} className="h-48 w-full object-contain" />
              <p className="font-medium">{g.name}</p>
              <p className="text-xs">{g.format}</p>
              <div className="flex flex-wrap gap-2">
                <button className={secondary} onClick={() => download(g.image, g.name)}>
                  Baixar
                </button>
                <button className={secondary} onClick={() => onMessage(g.seed)}>
                  Criar mensagem
                </button>
                <button
                  className={secondary}
                  onClick={() =>
                    setPending({
                      title: "Excluir imagem?",
                      message: "A imagem será removida da galeria.",
                      action: () => {
                        if (persist(gallery.filter((x) => x.id !== g.id)))
                          success("Imagem excluída.");
                      },
                    })
                  }
                >
                  Excluir
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      <AppConfirm pending={pending} onClose={() => setPending(null)} />
    </div>
  );
}
