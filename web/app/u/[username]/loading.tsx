export default function Loading() {
  return (
    <div className="profile-container">
      <div className="profile-header">
        <div className="skeleton skeleton-avatar" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="skeleton" style={{ width: 180, height: 22 }} />
          <div className="skeleton" style={{ width: 280, height: 14 }} />
        </div>
      </div>
      <div className="skeleton skeleton-frame" />
    </div>
  )
}
