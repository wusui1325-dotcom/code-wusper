import { MediaStudio } from '../components/MediaStudioModal';

export function MediaPage() {
  return (
    <main style={{ maxWidth: 960, margin: '36px auto', padding: '0 20px 80px' }}>
      <div className="card" style={{ padding: 28 }}>
        <MediaStudio embedded />
      </div>
    </main>
  );
}
