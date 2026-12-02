import { School } from "lucide-react";
import { useCommunity } from "@/components/community/CommunityContext";
import { fr } from "@/i18n/fr";
import { useToast } from "@/components/shared/Toast";
import { CommunityLogo } from "@/components/community/CommunityLogo";

export function CommunityBrand() {
  const { community, communities, selectCommunity } = useCommunity();
  const { showToast } = useToast();
  return (
    <div className="community-brand">
      <CommunityLogo community={community} className="brand-mark" fallback={<School size={21} strokeWidth={2.2} aria-hidden="true" />} />
      <span className="brand-copy">
        <strong>{fr.brand}</strong>
        <select aria-label={fr.community.switchSpace} value={community.id} onChange={(event) => {
          try { selectCommunity(event.target.value); } catch { showToast(fr.state.error); }
        }}>
          {communities.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </span>
    </div>
  );
}
