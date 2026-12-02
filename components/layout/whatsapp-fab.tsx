import { MessageCircleIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

/** Floating WhatsApp button — desktop/tablet only (mobile has it in the bottom nav). */
export async function WhatsAppFab({ waLink }: { waLink: string }) {
  const t = await getTranslations("Nav");

  return (
    <a
      href={waLink}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("chatOnWhatsApp")}
      title={t("chatOnWhatsApp")}
      className="fixed right-6 bottom-6 z-40 hidden size-14 items-center justify-center rounded-full bg-whatsapp text-whatsapp-ink shadow-lg transition-transform hover:scale-105 md:flex"
    >
      <MessageCircleIcon aria-hidden className="size-7" />
    </a>
  );
}
