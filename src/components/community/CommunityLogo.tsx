import Image from "next/image";
import type { ReactNode } from "react";
import type { Community } from "@/types";

export function CommunityLogo({ community, className, fallback }: {
  community: Community;
  className: string;
  fallback?: ReactNode;
}) {
  return (
    <span className={`${className} community-logo`}>
      {community.logoUpdatedAt ? (
        <Image
          src={`/api/communities/${encodeURIComponent(community.id)}/logo?v=${encodeURIComponent(community.logoUpdatedAt)}`}
          alt=""
          width={128}
          height={128}
          unoptimized
        />
      ) : fallback ?? community.shortName}
    </span>
  );
}
