import { redirect } from 'next/navigation';

/** Staff is the page for the team. This keeps old /team links working. */
export default function TeamPage() {
  redirect('/staff');
}
