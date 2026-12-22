"use client";

import { useAuth } from "@/hooks/useAuth";
import { useQueries } from "@tanstack/react-query";
import { useGroups } from "@/lib/queries";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Plus,
  Users,
  ArrowRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LazyCreateGroupDialog, LazyJoinGroupDialog, LazySep24Modal } from "@/components/lazy-modals";
import { useMountOnFirstOpen } from "@/components/ui/lazy-overlay";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { GroupBudgetTracker } from "@/components/GroupBudgetTracker";
import { TreasuryBalanceWidget } from "@/components/treasury/TreasuryBalanceWidget";
import { AssetTicker } from "@/components/AssetTicker";
import type { AnchorSessionKind, Group, BalancesResponse, MemberBalance } from "@/lib/types";
import { GroupCardSkeleton, SkeletonBoundary } from "@/components/ui/skeleton";

function useDashboardBalances(groupIds: string[]) {
  return useQueries({
    queries: groupIds.map((id) => ({
      queryKey: ["balances", id],
      queryFn: () => api.getBalances(id),
      staleTime: 0,
    })),
  });
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data: groupsData, isLoading: groupsIsLoading, error: groupsError, refetch } = useGroups();
  const groupIds = (groupsData?.groups ?? []).map((g) => g.id);
  const useQueryResults = useDashboardBalances(groupIds);
  const balancesByGroup: Record<string, BalancesResponse['balances']> = {};
  groupIds.forEach((id, i) => {
    const result = useQueryResults[i];
    balancesByGroup[id] = (result?.data as BalancesResponse).balances ?? [];
  });

  const isBalancesLoading = useQueryResults.some((r) => r.isLoading);
  const balancesError = useQueryResults.some((r) => !!r.error);
  const groups = groupsData?.groups ?? [];

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  // SEP-24 on/off-ramp (#374) — opened from the fiat ramp card below.
  const [rampOpen, setRampOpen] = useState(false);
  const [rampKind, setRampKind] = useState<AnchorSessionKind>("deposit");
  // Code-split dialogs (#887): fetched on first open, not with the page.
  const mountCreate = useMountOnFirstOpen(createOpen);
  const mountJoin = useMountOnFirstOpen(joinOpen);
  const mountRamp = useMountOnFirstOpen(rampOpen);

  function openRamp(kind: AnchorSessionKind) {
    setRampKind(kind);
    setRampOpen(true);
  }

  return (
    <ErrorBoundary onReset={() => refetch()}>
<div className="space-y-6 max-w-full box-border overflow-x-hidden px-1 sm:px-0">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl uppercase tracking-tight">
              Dashboard
            </h1>
            <p className="text-sm text-ink/70">
              Welcome back, {user?.displayName ?? "Stellar User"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setJoinOpen(true)}>
              Join group
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> New group
            </Button>
          </div>
        </div>

        {/* Live XLM/USD and USDC/XLM rates, with last-known fallback (#904) */}
        <ErrorBoundary>
          <AssetTicker />
        </ErrorBoundary>

        {/* Treasury Mode balances & trustlines (#344) */}
        <ErrorBoundary>
          <TreasuryBalanceWidget />
        </ErrorBoundary>

        {/* SEP-24 fiat on/off-ramp (#374) */}
<Card className="border-3 border-ink bg-lime-pale p-4 sm:p-5 max-w-full box-border overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-ink bg-tangerine">
                <Banknote className="h-5 w-5" />
              </span>
              <div>
                <p className="font-display text-sm uppercase tracking-tight">
                  Fiat on/off-ramp
                </p>
                <p className="text-xs text-ink/60">
                  Fund your account with USDC or cash out to your bank through a
                  SEP-24 anchor.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => openRamp("deposit")}>
                <ArrowDownToLine className="h-4 w-4" /> Add money
              </Button>
              <Button variant="outline" onClick={() => openRamp("withdrawal")}>
                <ArrowUpFromLine className="h-4 w-4" /> Withdraw
              </Button>
            </div>
          </div>
        </Card>

        <ErrorBoundary>
          <SkeletonBoundary isPending={groupsIsLoading || isBalancesLoading} skeleton={<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{groups.map((g) => <GroupCardSkeleton key={g.id} />)}</div>}>
            {groupsError && (
              <div className="col-span-full rounded-2xl border-3 border-ink bg-flamingo-pale p-6">
                <p className="font-bold">Could not load groups</p>
                <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-2">
                  Retry
                </Button>
              </div>
            )}
            {balancesError && (
              <div className="col-span-full rounded-2xl border-3 border-ink bg-flamingo-pale p-6">
                <p className="font-bold">Could not load balances</p>
                <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-2">
                  Retry
                </Button>
              </div>
            )}
            {!groupsIsLoading && !isBalancesLoading && groups.length === 0 && (
              <Card className="col-span-full border-3 border-ink bg-cream p-8 text-center">
                <CardContent className="space-y-4">
                  <Users className="mx-auto h-12 w-12 text-ink/40" />
                  <h2 className="font-display text-lg uppercase">No groups yet</h2>
                  <p className="text-sm text-ink/60 max-w-sm mx-auto">
                    Create a circle to start splitting expenses or join an existing group with an invite code.
                  </p>
                  <div className="flex justify-center gap-2">
                    <Button onClick={() => setCreateOpen(true)}>Create group</Button>
                    <Button variant="outline" onClick={() => setJoinOpen(true)}>Join group</Button>
                  </div>
                </CardContent>
              </Card>
            )}
            {groups.map((group) => {
              const groupBalances = balancesByGroup[group.id] ?? [];
              return (
                <Card key={group.id} className="border-3 border-ink bg-paper transition-all hover:-translate-y-1">
                  <CardContent className="flex flex-col justify-between h-full p-5">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg uppercase tracking-tight truncate" title={group.name}>
                          {group.name}
                        </span>
                      </div>
                    {group.description && (
                      <p className="mt-1 text-xs text-ink/70 line-clamp-2">
                        {group.description}
                      </p>
                    )}
                    </div>
                    <div className="mt-6 flex items-center justify-between pt-4 border-t-2 border-ink/10">
                      <span className="text-xs font-mono text-ink/50">
                        {group.memberCount ?? 1} member{(group.memberCount ?? 1) === 1 ? "" : "s"}
                      </span>
                      <div className="flex items-center gap-2">
                        <Link href={`/groups/${group.id}`}>
                          <Button size="sm" variant="outline">
                            Open <ArrowRight className="h-3.5 w-3.5 ml-1" />
                          </Button>
                        </Link>
                        {groupBalances.length > 0 && (
                          <span className="text-xs font-bold text-ink">
                            {groupBalances.length} balance{groupBalances.length === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </SkeletonBoundary>
        </ErrorBoundary>

        {mountCreate && <LazyCreateGroupDialog open={createOpen} onClose={() => setCreateOpen(false)} />}
        {mountJoin && <LazyJoinGroupDialog open={joinOpen} onClose={() => setJoinOpen(false)} />}
        {mountRamp && (
          <LazySep24Modal
            open={rampOpen}
            defaultKind={rampKind}
            onClose={() => setRampOpen(false)}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
