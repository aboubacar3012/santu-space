import { fr } from "@/i18n/fr";

export type LandingContact = {
  name: string;
  email: string;
  phone: string;
  project: string;
};

export function buildLandingContactEmail(input: LandingContact) {
  const body = [
    fr.landing.mailGreeting,
    "",
    fr.landing.mailIntro,
    "",
    `${fr.landing.name} : ${input.name.trim()}`,
    `${fr.landing.email} : ${input.email.trim()}`,
    `${fr.landing.phone} : ${input.phone.trim()}`,
    "",
    `${fr.landing.mailProject} :`,
    input.project.trim(),
    "",
    fr.landing.mailClosing,
  ].join("\r\n");
  return {
    body,
    href: `mailto:${fr.landing.mailRecipient}?subject=${encodeURIComponent(fr.landing.mailSubject)}&body=${encodeURIComponent(body)}`,
  };
}
