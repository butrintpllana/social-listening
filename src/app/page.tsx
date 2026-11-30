"use client";

import { useEffect, useState } from "react";
import TopBar from "@/components/TopBar";
import SearchForm from "@/components/SearchForm";
import LeadTabs from "@/components/LeadTabs";
import LeadToolbar from "@/components/LeadToolbar";
import FilterSidebar from "@/components/FilterSidebar";
import LeadCard from "@/components/LeadCard";
import { api } from "@/lib/api";
import { DEFAULT_FILTERS, filterLeads, type FilterGroup, type Filters } from "@/lib/filterLeads";
import type { LeadItem, View } from "@/lib/leads";

type LeadsResponse = { leads: LeadItem[]; counts: Record<View, number> };

const EMPTY_MESSAGES: Record<View, string> = {
  review: "Nothing to review. Run a search above.",
  approved: "No approved messages yet.",
  contacted: "No one has been marked as contacted yet.",
  rejected: "No rejected leads.",
  do_not_contact: "No sensitive posts. Posts about loss or crisis appear here and are never contacted.",
  filtered: "Nothing filtered out yet.",
};

export default function Home() {
  const [view, setView] = useState<View>("review");
  const [data, setData] = useState<LeadsResponse | null>(null);
  // When the list was loaded (ms). Ages and the 7D / 1M filter are measured from this moment.
  // It's set in the fetch callback, which only runs in the browser, never during the server prerender.
  const [loadedAt, setLoadedAt] = useState(0);
  const [error, setError] = useState("");
  // Changing this number makes the effect below run again = "reload".
  const [reloadKey, setReloadKey] = useState(0);
  // Client-side filters. They only change what is shown, never what is loaded.
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);

  const reload = () => setReloadKey((k) => k + 1);

  // Change some filter fields and keep the rest, e.g. updateFilters({ sort: "oldest" }).
  const updateFilters = (changes: Partial<Filters>) => setFilters((f) => ({ ...f, ...changes }));

  // Checkbox clicked: add the value to the hidden list, or take it out again.
  function toggleHidden(group: FilterGroup, value: string) {
    setFilters((f) => {
      const list = f.hidden[group];
      const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
      return { ...f, hidden: { ...f.hidden, [group]: next } };
    });
  }

  // Load the leads whenever the tab changes or something asks for a reload.
  useEffect(() => {
    // If the user switches tabs quickly, ignore answers for the old tab.
    let cancelled = false;

    api<LeadsResponse>(`/api/leads?view=${view}`)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setLoadedAt(Date.now());
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });

    // Cleanup: React runs this before the effect runs again.
    return () => {
      cancelled = true;
    };
  }, [view, reloadKey]);

  const loaded = data?.leads ?? [];
  const visible = filterLeads(loaded, filters, loadedAt);
  const infoOnly = view === "do_not_contact" || view === "filtered";

  return (
    <div className="flex flex-1 flex-col bg-[#f5f6f8] font-sans text-sm text-zinc-900">
      <TopBar range={filters.range} onRangeChange={(range) => updateFilters({ range })} />

      <main className="mx-auto w-full max-w-[1200px] space-y-6 px-6 py-6">
        <SearchForm onDone={reload} />

        {/* Two columns from "lg" (1024px) up. Below that, one column with the filters on top. */}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <section className="space-y-4">
            <LeadTabs view={view} counts={data?.counts ?? null} onChange={setView} />

            <LeadToolbar
              keyword={filters.keyword}
              onKeywordChange={(keyword) => updateFilters({ keyword })}
              shown={visible.length}
              total={loaded.length}
              sort={filters.sort}
              onSortChange={(sort) => updateFilters({ sort })}
            />

            {error && <p className="text-red-600">{error}</p>}

            {data === null && !error && <EmptyState>Loading…</EmptyState>}

            {data !== null && loaded.length === 0 && <EmptyState>{EMPTY_MESSAGES[view]}</EmptyState>}

            {loaded.length > 0 && visible.length === 0 && (
              <EmptyState>
                No leads match your filters.{" "}
                <button type="button" onClick={() => setFilters(DEFAULT_FILTERS)} className="text-blue-600 hover:underline">
                  Reset filters
                </button>
              </EmptyState>
            )}

            <div className="space-y-3">
              {visible.map((lead) => (
                // The key includes updatedAt, so a card starts fresh (e.g. with the
                // new draft text) when the lead changes in the database.
                <LeadCard
                  key={`${lead.id}-${lead.updatedAt}`}
                  lead={lead}
                  infoOnly={infoOnly}
                  now={loadedAt}
                  onChanged={reload}
                />
              ))}
            </div>
          </section>

          {/* order-first: on small screens the filters come before the list. sticky: stays visible while scrolling. */}
          <div className="order-first lg:sticky lg:top-6 lg:order-none">
            <FilterSidebar
              hidden={filters.hidden}
              onToggle={toggleHidden}
              onReset={() => setFilters(DEFAULT_FILTERS)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-zinc-300 bg-white py-12 text-center text-zinc-500">
      {children}
    </p>
  );
}
