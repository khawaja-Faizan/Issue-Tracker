import { postRequest } from '../attachments/request.js';
import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import { api, messageOf } from '../api.js';

/** Mutate only the URL-scoped board; refetch authoritative cards instead of guessing a drop result. */
export function useBoardActions(companyId) {
  const queryClient = useQueryClient();
  const lock = useRef(false);
  const mutation = useMutation({
    mutationFn: async ({ ticketId, action, values }) => {
      const base = `/companies/${companyId}/tickets`;
      return ticketId
        ? api.patch(`${base}/${ticketId}/${action}`, values)
        : postRequest(base, values);
    },
    onSuccess: async (_response, variables) => {
      const keys = [
        ['board', companyId],
        ['companies'],
        ['tickets'],
        ['recent'],
        ['dashboard'],
      ];
      if (variables.ticketId) keys.push(['ticket', variables.ticketId]);
      await Promise.all(
        keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      message.success(variables.success);
    },
    onError: (error) => message.error(messageOf(error)),
    onSettled: () => {
      lock.current = false;
    },
  });
  const submit = async (input) => {
    if (lock.current) return false;
    lock.current = true;
    try {
      await mutation.mutateAsync(input);
      return true;
    } catch {
      return false;
    }
  };
  return {
    submit,
    pending: mutation.isPending,
    error: mutation.error,
    reset: mutation.reset,
  };
}
