"use client";

import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import { useCommunity } from "@/components/community/CommunityContext";
import { CommunityBanner } from "@/components/community/CommunityBanner";
import { SecureUpload } from "@/components/shared/SecureUpload";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/shared/Toast";

export function CommunityBannerField() {
  const { community, updateCommunity } = useCommunity();
  const { showToast } = useToast();

  async function save(file: { key: string }) {
    try {
      const { bannerUpdatedAt } = await api.updateCommunityBanner(file.key);
      updateCommunity({ bannerUpdatedAt });
      showToast(fr.settings.bannerSaved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    }
  }

  async function remove() {
    try {
      await api.removeCommunityBanner();
      updateCommunity({ bannerUpdatedAt: null });
      showToast(fr.settings.bannerRemoved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    }
  }

  return (
    <div className="community-banner-field">
      <span className="field-label">{fr.settings.banner}</span>
      <CommunityBanner community={community} className="banner-uploader">
        <span>{community.bannerLabel}</span>
      </CommunityBanner>
      <small>{fr.settings.bannerHint}</small>
      <div className="profile-avatar-actions">
        <SecureUpload kind="community-banner" label={fr.settings.changeBanner} onUploaded={save} />
        {community.bannerUpdatedAt ? <Button variant="ghost" onClick={() => void remove()}>{fr.settings.removeBanner}</Button> : null}
      </div>
    </div>
  );
}
