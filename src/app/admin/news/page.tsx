
import { Suspense } from 'react';
import { PageTitle } from "@/components/common/PageTitle";
import { Newspaper, Loader2 } from "lucide-react";
import { NewsPageClient } from './NewsPageClient';

function NewsPageLoading() {
  return (
    <div className="space-y-6">
      <PageTitle title="Avisos institucionales" icon={Newspaper} />
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    </div>
  );
}

export default function NewsPage() {
  return (
    <Suspense fallback={<NewsPageLoading />}>
      <NewsPageClient />
    </Suspense>
  );
}
