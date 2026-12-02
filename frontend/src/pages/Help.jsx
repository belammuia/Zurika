import { Link } from 'react-router-dom';

export default function Help() {
  return (
    <div className="page-wrap">
      <div className="panel">
        <div className="eyebrow">WORKSPACE</div>
        <h1 className="page-title">Help &amp; support</h1>
        <p className="page-subtitle">
          For support, contact your insurer through its published support
          channels.
        </p>
        <Link to="/" className="text-link">← Back to dashboard</Link>
      </div>
    </div>
  );
}
