import type { ReactNode } from "react";
import type { Community } from "@/types";

export function CommunityBanner({ community, className, children }: {
  community: Community;
  className: string;
  children?: ReactNode;
}) {
  return (
    <div className={className}>
      {community.bannerUpdatedAt ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="community-banner-image"
          src={`/api/communities/${encodeURIComponent(community.id)}/banner?v=${encodeURIComponent(community.bannerUpdatedAt)}`}
          alt=""
          loading="lazy"
          decoding="async"
        />
      ) : null}
      {children}
    </div>
  );
}
