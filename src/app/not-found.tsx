import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="sp sp-frame">
      <div className="sp-body">
        <div className="sp-soon">
          <div className="state-box">
            <h4>Page not found</h4>
            <p>The page you requested does not exist.</p>
            <Link href="/leads" className="btn-primary-desktop" style={{ marginTop: 12, display: 'inline-flex', textDecoration: 'none' }}>
              Back to Leads
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
