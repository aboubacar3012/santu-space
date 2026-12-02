import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  GraduationCap,
  MessageCircle,
  MessagesSquare,
  School,
  Smartphone,
  Sparkles,
  Users,
  UsersRound,
} from "lucide-react";
import { fr } from "@/i18n/fr";
import { ContactForm } from "./ContactForm";
import "./landing.css";

export const metadata: Metadata = {
  title: fr.landing.metadataTitle,
  description: fr.landing.metadataDescription,
};

const benefits = [
  { icon: MessagesSquare, title: fr.landing.communityTitle, description: fr.landing.communityText },
  { icon: UsersRound, title: fr.landing.membershipTitle, description: fr.landing.membershipText },
  { icon: Smartphone, title: fr.landing.mobileTitle, description: fr.landing.mobileText },
];

const steps = [
  { title: fr.landing.stepOneTitle, description: fr.landing.stepOneText },
  { title: fr.landing.stepTwoTitle, description: fr.landing.stepTwoText },
  { title: fr.landing.stepThreeTitle, description: fr.landing.stepThreeText },
];

export default function DiscoverPage() {
  return (
    <div className="landing-page">
      <a className="landing-skipLink" href="#contenu">{fr.landing.skip}</a>
      <header className="landing-header">
        <div className="landing-headerInner">
          <a className="landing-logo" href="#haut" aria-label={fr.brand}>
            <span className="landing-logoMark"><School size={20} aria-hidden="true" /></span>
            <span>Santu<span className="landing-logoSpace"> Space</span></span>
          </a>
          <div className="landing-headerActions">
            <Link href="/auth" className="landing-login">{fr.landing.signIn}</Link>
            <a className="landing-headerCta" href="#contact">{fr.landing.cta}<ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
        </div>
      </header>

      <main id="contenu">
        <section className="landing-hero" id="haut">
          <div className="landing-heroContent">
            <div className="landing-heroCopy">
              <p className="landing-kicker"><span />{fr.landing.heroKicker}</p>
              <h1>{fr.landing.heroTitle}</h1>
              <p className="landing-heroText">{fr.landing.heroText}</p>
              <div className="landing-heroActions">
                <a className="landing-primaryButton" href="#contact">{fr.landing.cta}<ArrowUpRight size={19} aria-hidden="true" /></a>
                <a className="landing-textButton" href="#plateforme">{fr.landing.heroSecondary}<ArrowDown size={17} aria-hidden="true" /></a>
              </div>
              <p className="landing-heroNote"><Sparkles size={16} aria-hidden="true" />{fr.landing.heroNote}</p>
            </div>
            <div className="landing-heroVisual" role="img" aria-label={fr.landing.illustrationLabel}>
              <div className="landing-visualHalo" />
              <div className="landing-preview">
                <div className="landing-previewTop">
                  <span className="landing-previewMark"><School size={17} /></span>
                  <strong>{fr.landing.previewSpace}</strong>
                  <span className="landing-previewDots"><i /><i /><i /></span>
                </div>
                <div className="landing-previewTabs">
                  <span>{fr.landing.previewCommunity}</span><span>{fr.landing.previewMembers}</span><span>{fr.landing.previewAbout}</span>
                </div>
                <div className="landing-previewBanner">
                  <div className="landing-previewOrbits"><i /><i /></div>
                  <small>{fr.landing.previewCategory}</small>
                  <strong>{fr.landing.previewTitle}</strong>
                  <span>{fr.landing.previewText}</span>
                </div>
                <div className="landing-previewPost">
                  <span className="landing-previewAvatar"><Users size={20} /></span>
                  <span><strong>{fr.landing.previewPost}</strong><small>{fr.landing.previewPostText}</small></span>
                  <span className="landing-previewArrow"><ArrowUpRight size={17} /></span>
                </div>
                <div className="landing-previewLines"><i /><i /></div>
              </div>
              <div className="landing-floatingBadge"><span><Check size={15} /></span>{fr.landing.previewBadge}</div>
            </div>
          </div>
        </section>

        <section className="landing-features" id="plateforme">
          <div className="landing-sectionHeading">
            <div><p className="landing-kicker"><span />{fr.landing.introKicker}</p><h2>{fr.landing.introTitle}</h2></div>
            <p>{fr.landing.introText}</p>
          </div>
          <div className="landing-benefitGrid">
            {benefits.map(({ icon: Icon, title, description }, index) => (
              <article className="landing-benefit" key={title}>
                <div className="landing-benefitTop"><span><Icon size={22} aria-hidden="true" /></span><small>0{index + 1}</small></div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-visionSection" id="vision">
          <div className="landing-visionCopy">
            <p className="landing-kicker"><span />{fr.landing.visionKicker}</p>
            <h2>{fr.landing.visionTitle}</h2>
            <p>{fr.landing.visionText}</p>
            <p className="landing-visionNotice">{fr.landing.visionNotice}</p>
          </div>
          <div className="landing-visionCards">
            <article><span><GraduationCap size={23} aria-hidden="true" /></span><div><h3>{fr.landing.classroomTitle}</h3><p>{fr.landing.classroomText}</p></div><ArrowUpRight size={18} aria-hidden="true" /></article>
            <article><span><MessageCircle size={23} aria-hidden="true" /></span><div><h3>{fr.landing.messagingTitle}</h3><p>{fr.landing.messagingText}</p></div><ArrowUpRight size={18} aria-hidden="true" /></article>
          </div>
        </section>

        <section className="landing-process" id="etapes">
          <div className="landing-sectionHeading">
            <div><p className="landing-kicker"><span />{fr.landing.processKicker}</p><h2>{fr.landing.processTitle}</h2></div>
            <a className="landing-textButton" href="#contact">{fr.landing.cta}<ArrowRight size={17} aria-hidden="true" /></a>
          </div>
          <div className="landing-steps">
            {steps.map((step, index) => (
              <article key={step.title}>
                <span className="landing-stepNumber">0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-contactSection" id="contact">
          <div className="landing-contactCopy">
            <p className="landing-kicker"><span />{fr.landing.contactKicker}</p>
            <h2>{fr.landing.contactTitle}</h2>
            <p>{fr.landing.contactText}</p>
            <div className="landing-contactHint"><BookOpen size={19} aria-hidden="true" /><p>{fr.landing.contactHint}</p></div>
          </div>
          <ContactForm />
        </section>
      </main>
      <footer className="landing-footer">
        <div><a className="landing-logo" href="#haut"><span className="landing-logoMark"><School size={20} aria-hidden="true" /></span><span>{fr.brand}</span></a><p>{fr.landing.footerText}</p></div>
        <div className="landing-footerLinks"><a href="#plateforme">{fr.landing.featuresNav}</a><a href="#contact">{fr.landing.footerContact}</a><Link href="/auth">{fr.landing.signIn}</Link></div>
      </footer>
    </div>
  );
}
