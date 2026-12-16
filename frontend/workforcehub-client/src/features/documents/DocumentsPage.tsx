import { useState } from 'react';
import { FileText, Lock, Search } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState } from '../../components/ui/StateViews';
import { SAMPLE_DOCUMENTS } from '../../data/workforceSampleData';

export function DocumentsPage() {
  const [search, setSearch] = useState('');

  const filtered = SAMPLE_DOCUMENTS.filter(
    (d) =>
      !search.trim() ||
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.projectCode.toLowerCase().includes(search.toLowerCase()) ||
      d.category.toLowerCase().includes(search.toLowerCase()),
  );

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

      {filtered.length === 0 ? (
        <EmptyState
          title="No documents found"
          description="Try clearing your document search filter."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader
            title="Project Document Registry"
            description="Files are authorized server-side before generating short-lived signed URLs"
          />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                <tr>
                  <th className="px-5 py-3">Document Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Project</th>
                  <th className="px-4 py-3">Uploaded By</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 font-medium text-[#172B4D]">
                        <FileText className="h-4 w-4 shrink-0 text-[#142D4E]" />
                        <span>{doc.name}</span>
                      </div>
                      <div className="pl-6 text-[11px] text-[#64748B]">{doc.bucket}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="neutral">{doc.category}</Badge>
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-xs font-semibold text-[#0D9488]">
                      {doc.projectCode}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#172B4D]">{doc.uploadedBy}</td>
                    <td className="tabular-nums px-4 py-3.5 text-xs text-[#64748B]">
                      {doc.updatedAt}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-right text-xs text-[#64748B]">
                      {doc.size}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
