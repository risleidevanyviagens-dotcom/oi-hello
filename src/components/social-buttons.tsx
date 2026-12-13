import { lovable } from "@/integrations/lovable/index";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
const google = (
  <svg
    aria-hidden="true"
    width="18"
    height="18"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
  >
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);
const base =
  "flex min-h-[52px] w-full items-center justify-center gap-[10px] rounded-2xl px-4 py-3 text-base font-medium transition active:scale-[0.98]";
export function SocialButtons({ onError }: { onError: (m: string) => void }) {
  async function go(provider: "google" | "lovable") {
    const r = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (r.error) onError("Não foi possível entrar. Tente novamente.");
    else if (!r.redirected) window.location.assign("/");
  }
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => void go("google")}
        className={base + " border border-[#DADCE0] bg-white text-[#1F1F1F] hover:bg-[#F8F9FA]"}
      >
        {google}Continuar com Google
      </button>
      <button
        type="button"
        onClick={() => void go("lovable")}
        className={base + " border border-[#E4C7D0] bg-white text-[#895A68] hover:bg-[#FDF3F6]"}
      >
        <LovableMark className="size-[18px]" />
        Continuar com Lovable
      </button>
    </div>
  );
}
