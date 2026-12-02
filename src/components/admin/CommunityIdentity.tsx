"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { api } from "@/lib/api";
import { fr } from "@/i18n/fr";
import { useCommunity } from "@/components/community/CommunityContext";
import { CommunityLogo } from "@/components/community/CommunityLogo";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/shared/Toast";

export function CommunityIdentity() {
  const { community, updateCommunity } = useCommunity();
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const { showToast } = useToast();

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 1024 * 1024) {
      showToast(fr.settings.logoTooLarge);
      return;
    }
    setUploading(true);
    try {
      const { logoUpdatedAt } = await api.updateCommunityLogo(file);
      updateCommunity({ logoUpdatedAt });
      showToast(fr.settings.logoSaved);
    } catch (error) {
      showToast(error instanceof Error ? error.message : fr.state.error);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="community-identity">
      <CommunityLogo community={community} className="community-settings-logo" />
      <div>
        <strong>{fr.settings.logo}</strong>
        <p>{fr.settings.logoHint}</p>
        <input ref={fileInput} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void upload(event)} />
        <Button variant="secondary" disabled={uploading} onClick={() => fileInput.current?.click()}>
          {uploading ? fr.post.sending : fr.settings.changeLogo}
        </Button>
      </div>
    </div>
  );
}
