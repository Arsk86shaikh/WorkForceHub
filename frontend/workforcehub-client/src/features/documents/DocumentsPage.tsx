import { useState } from 'react';
import { Lock, Search } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/StateViews';

export function DocumentsPage() {
  const [search, setSearch] = useState('');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Documents"
        description="Metadata registry for private construction blueprints, permits, and inspection reports."
        actions={
          <Badge variant="navy">
            <Lock className="h-3 w-3" />
            Private Storage Bucket
          </Badge>
        }
      />

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#64748B]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents by name, project code, or type..."
            className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pr-3 pl-9 text-sm text-[#172B4D] outline-none focus:border-[#0D9488] focus:bg-white"
          />
        </div>
      </Card>

      <EmptyState
        title="No uploaded documents yet"
        description={
          search.trim()
            ? 'No documents match your filter criteria.'
            : 'Private Supabase Storage document uploads will appear here once Phase 6 file registry endpoints are enabled.'
        }
      />
    </div>
  );
}
