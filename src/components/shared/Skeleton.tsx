export function SkeletonPost({ detail = false }: { detail?: boolean }) {
  return (
    <div className={`card skeleton-card skeleton-post${detail ? " skeleton-post-detail" : ""}`} aria-hidden="true">
      <div className="skeleton-row">
        <i className="skeleton-avatar" />
        <span>
          <i className="skeleton-line short" />
          <i className="skeleton-line tiny" />
        </span>
        <i className="skeleton-category" />
      </div>
      <div className="post-content">
        <i className="skeleton-line title" />
        <i className="skeleton-line" />
        <i className="skeleton-line medium" />
        {detail ? <i className="skeleton-line" /> : null}
      </div>
      <div className="post-footer skeleton-actions">
        <i />
        <i />
      </div>
    </div>
  );
}

export function SkeletonMember() {
  return (
    <div className="card skeleton-card skeleton-member" aria-hidden="true">
      <i className="skeleton-avatar" />
      <i className="skeleton-line medium" />
      <i className="skeleton-line short" />
    </div>
  );
}

export function SkeletonMemberRow() {
  return (
    <li className="member-row skeleton-member-row" aria-hidden="true">
      <i className="skeleton-avatar" />
      <span>
        <i className="skeleton-line medium" />
        <i className="skeleton-line short" />
      </span>
    </li>
  );
}

export function SkeletonSidebar() {
  return (
    <div className="card skeleton-card skeleton-sidebar" aria-hidden="true">
      <i className="skeleton-banner" />
      <i className="skeleton-line title" />
      <i className="skeleton-line" />
      <i className="skeleton-line medium" />
    </div>
  );
}
