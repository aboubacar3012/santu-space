"use client";

import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import { useCommunity } from "@/components/community/CommunityContext";
import { CommunityLogo } from "@/components/community/CommunityLogo";
import { SecureUpload } from "@/components/shared/SecureUpload";
import { useToast } from "@/components/shared/Toast";

export function CommunityIdentity() {
  const { community, updateCommunity } = useCommunity();
  const { showToast } = useToast();

  async function save(file: { key: string }) {
    try {
      const { logoUpdatedAt } = await api.updateCommunityLogo(file.key);
      updateCommunity({ logoUpdatedAt });
      showToast(fr.settings.logoSaved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    }
  }

  return (
    <div className="community-identity">
      <CommunityLogo community={community} className="community-settings-logo" />
      <div>
        <strong>{fr.settings.logo}</strong>
        <p>{fr.settings.logoHint}</p>
        <SecureUpload kind="community-logo" label={fr.settings.changeLogo} onUploaded={save} />
      </div>
    </div>
  );
}
