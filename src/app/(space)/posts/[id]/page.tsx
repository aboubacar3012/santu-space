import { Suspense } from "react";
import { PostDetail } from "@/components/posts/PostDetail";
import { SkeletonPost } from "@/components/shared/Skeleton";
import { Loader } from "@/components/shared/Loader";
import { fr } from "@/i18n/fr";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

async function PostRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PostDetail postId={id} />;
}

export default function PostPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="detail-page">
          <Link href="/" className="back-link">
            <ArrowLeft size={17} />
            {fr.actions.back}
          </Link>
          <Loader>
            <SkeletonPost detail />
          </Loader>
        </div>
      }
    >
      <PostRoute params={params} />
    </Suspense>
  );
}
