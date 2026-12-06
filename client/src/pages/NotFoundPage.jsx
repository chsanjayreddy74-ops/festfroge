import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui.jsx';
import { useTitle } from '../lib/hooks.js';

export default function NotFoundPage() {
  useTitle('Page not found');
  return (
    <EmptyState
      emoji="🧭"
      title="This page wandered off"
      action={
        <Link to="/events" className="btn-primary">
          Back to events
        </Link>
      }
    >
      The page you're looking for doesn't exist or has moved.
    </EmptyState>
  );
}
