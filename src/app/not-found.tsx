import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="state-page">
      <div className="state-box">
        <h1>Page not found</h1>
        <p>Nothing exists at this address. It may have been typed wrong or removed.</p>
        <Link href="/dashboard" className="btn-primary-desktop">
          Go to Dashboard
        </Link>
      </div>
    </section>
  );
}
