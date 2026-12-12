import SettingsClient from './SettingsClient';
import { ByosStorageCard } from '@/components/company-admin/ByosStorageCard';

export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <SettingsClient />
      <ByosStorageCard />
    </div>
  );
}
