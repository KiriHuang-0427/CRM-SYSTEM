import type { SetStateAction } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/lib/api'
import type { BattleOverview, Customer, OpportunityActivity, PipelineItem, PipelineStageSummary, Todo as TodoItem } from '@/lib/api'

const customerQueryKey = ['customers'] as const
const todoQueryKey = ['todos', 'all'] as const
const pipelineQueryKey = ['opportunities', 'summary'] as const
const battleOverviewQueryKey = ['dashboard', 'battle-overview'] as const

export const opportunityQueryKey = (id: number) => ['opportunity', id] as const
export const opportunityActivitiesQueryKey = (id: number) => ['opportunity', id, 'activities'] as const

export async function invalidateOpportunityQueries(queryClient: ReturnType<typeof useQueryClient>, id: number) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: opportunityQueryKey(id) }),
    queryClient.invalidateQueries({ queryKey: opportunityActivitiesQueryKey(id) }),
    queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
  ])
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : error ? String(error) : null
}

function applyState<T>(current: T, action: SetStateAction<T>) {
  return typeof action === 'function'
    ? (action as (prev: T) => T)(current)
    : action
}

export function useCustomers() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: customerQueryKey,
    queryFn: async () => {
      const res = await api.getCustomers()
      return res.data
    },
  })

  return {
    customers: query.data ?? [],
    loading: query.isLoading,
    error: errorMessage(query.error),
    reload: () => { void query.refetch() },
    setCustomers: (action: SetStateAction<Customer[]>) => {
      queryClient.setQueryData<Customer[]>(customerQueryKey, current => applyState(current ?? [], action))
    },
  }
}

export function useTodos() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: todoQueryKey,
    queryFn: async () => {
      const res = await api.getTodos({ status: 'all' })
      return res.data
    },
  })

  return {
    todos: query.data ?? [],
    loading: query.isLoading,
    error: errorMessage(query.error),
    reload: () => { void query.refetch() },
    setTodos: (action: SetStateAction<TodoItem[]>) => {
      queryClient.setQueryData<TodoItem[]>(todoQueryKey, current => applyState(current ?? [], action))
    },
  }
}

export function usePipeline() {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: pipelineQueryKey,
    queryFn: async () => {
      const res = await api.getPipelineSummary()
      return res.data
    },
  })

  return {
    stages: query.data ?? [] as PipelineStageSummary[],
    loading: query.isLoading,
    error: errorMessage(query.error),
    reload: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['opportunities'] }),
        queryClient.invalidateQueries({ queryKey: customerQueryKey }),
      ])
    },
  }
}

export function useBattleOverview() {
  const query = useQuery({
    queryKey: battleOverviewQueryKey,
    queryFn: async () => {
      const res = await api.getBattleOverview()
      return res.data
    },
  })

  return {
    overview: (query.data ?? null) as BattleOverview | null,
    loading: query.isLoading,
    error: errorMessage(query.error),
    reload: () => { void query.refetch() },
  }
}

export function useOpportunity(id: number | null) {
  const query = useQuery({
    queryKey: id === null ? ['opportunity', 'none'] : opportunityQueryKey(id),
    queryFn: async () => {
      const res = await api.getOpportunity(id as number)
      return res.data
    },
    enabled: id !== null,
  })

  return {
    opportunity: (query.data ?? null) as PipelineItem | null,
    loading: id !== null && query.isLoading,
    error: errorMessage(query.error),
    reload: () => { void query.refetch() },
  }
}

export function useOpportunityActivities(id: number | null) {
  const query = useQuery({
    queryKey: id === null ? ['opportunity', 'none', 'activities'] : opportunityActivitiesQueryKey(id),
    queryFn: async () => {
      const res = await api.getOpportunityActivities(id as number)
      return res.data
    },
    enabled: id !== null,
  })

  return {
    activities: (query.data ?? []) as OpportunityActivity[],
    loading: id !== null && query.isLoading,
    error: errorMessage(query.error),
    reload: () => { void query.refetch() },
  }
}
