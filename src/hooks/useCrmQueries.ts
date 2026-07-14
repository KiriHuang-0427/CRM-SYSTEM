import type { SetStateAction } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/lib/api'
import type { Customer, PipelineStageSummary, Todo as TodoItem } from '@/lib/api'

const customerQueryKey = ['customers'] as const
const todoQueryKey = ['todos', 'all'] as const
const pipelineQueryKey = ['pipeline', 'summary'] as const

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
    reload: () => { void query.refetch() },
    setTodos: (action: SetStateAction<TodoItem[]>) => {
      queryClient.setQueryData<TodoItem[]>(todoQueryKey, current => applyState(current ?? [], action))
    },
  }
}

export function usePipeline() {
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
    reload: () => { void query.refetch() },
  }
}
