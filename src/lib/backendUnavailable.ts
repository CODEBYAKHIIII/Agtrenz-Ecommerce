import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

const BACKEND_UNAVAILABLE = new Error(
  'This UI-only build has no backend configured. This action is unavailable.',
);

type AuthListener = (event: string, session: any) => void;

export type { RealtimeChannel };

type QueryResult = {
  data: any;
  error: any;
  count: any;
};

type QueryResultSingle = {
  data: any;
  error: any;
};

type QueryBuilder = PromiseLike<QueryResult> & {
  select(...args: any[]): QueryBuilder;
  insert(...args: any[]): QueryBuilder;
  upsert(...args: any[]): QueryBuilder;
  update(...args: any[]): QueryBuilder;
  delete(...args: any[]): QueryBuilder;
  eq(...args: any[]): QueryBuilder;
  neq(...args: any[]): QueryBuilder;
  gt(...args: any[]): QueryBuilder;
  gte(...args: any[]): QueryBuilder;
  lt(...args: any[]): QueryBuilder;
  lte(...args: any[]): QueryBuilder;
  like(...args: any[]): QueryBuilder;
  ilike(...args: any[]): QueryBuilder;
  is(...args: any[]): QueryBuilder;
  in(...args: any[]): QueryBuilder;
  contains(...args: any[]): QueryBuilder;
  containedBy(...args: any[]): QueryBuilder;
  range(...args: any[]): QueryBuilder;
  order(...args: any[]): QueryBuilder;
  limit(...args: any[]): QueryBuilder;
  filter(...args: any[]): QueryBuilder;
  match(...args: any[]): QueryBuilder;
  not(...args: any[]): QueryBuilder;
  or(...args: any[]): QueryBuilder;
  single(): PromiseLike<QueryResultSingle>;
  maybeSingle(): PromiseLike<QueryResultSingle>;
};

const queryUnavailable = async (): Promise<QueryResult> => ({
  data: null,
  error: BACKEND_UNAVAILABLE,
  count: null,
});

const singleUnavailable = async (): Promise<QueryResultSingle> => ({
  data: null,
  error: BACKEND_UNAVAILABLE,
});

const writeUnavailable = async (): Promise<{ data: any; error: Error }> => ({
  data: null,
  error: BACKEND_UNAVAILABLE,
});

type DisabledRealtimeChannel = { unsubscribe: () => void };

type ChannelBuilder = {
  on(
    event: string,
    filter: any,
    callback: (payload: { new: any }) => void,
  ): ChannelBuilder;
  subscribe(): DisabledRealtimeChannel;
};

function queryBuilder(): QueryBuilder {
  const builder: Record<string, unknown> = {};
  const chain = () => builder;

  for (const method of [
    'select',
    'insert',
    'upsert',
    'update',
    'delete',
    'eq',
    'neq',
    'gt',
    'gte',
    'lt',
    'lte',
    'like',
    'ilike',
    'is',
    'in',
    'contains',
    'containedBy',
    'range',
    'order',
    'limit',
    'single',
    'maybeSingle',
    'filter',
    'match',
    'not',
    'or',
  ]) {
    builder[method] = chain;
  }
  builder.single = () => singleUnavailable();
  builder.maybeSingle = () => singleUnavailable();
  builder.then = (resolve: (value: QueryResult) => unknown, rejectResult?: (reason: Error) => unknown) =>
    queryUnavailable().then(resolve, rejectResult);
  return builder as unknown as QueryBuilder;
}

const backendImplementation = {
  from: (_table: string) => queryBuilder(),
  rpc: (..._args: any[]) => queryUnavailable(),
  channel: (_name: string): ChannelBuilder => ({
    on: () => backendImplementation.channel(''),
    subscribe: () => ({ unsubscribe: () => undefined }),
  }),
  removeChannel: () => Promise.resolve('ok'),
  auth: {
    onAuthStateChange: (listener: AuthListener) => {
      listener('INITIAL_SESSION', null);
      return { data: { subscription: { unsubscribe: () => undefined } } };
    },
    getUser: async (): Promise<{ data: { user: any }; error: null }> => ({ data: { user: null }, error: null }),
    getSession: async (): Promise<{ data: { session: any }; error: null }> => ({ data: { session: null }, error: null }),
    signOut: async () => ({ error: null }),
    signInWithPassword: (..._args: any[]) => writeUnavailable(),
    signUp: (..._args: any[]) => writeUnavailable(),
    resetPasswordForEmail: (..._args: any[]) => writeUnavailable(),
    verifyOtp: (..._args: any[]) => writeUnavailable(),
    updateUser: (..._args: any[]) => writeUnavailable(),
    resend: (..._args: any[]) => writeUnavailable(),
    refreshSession: (..._args: any[]) => writeUnavailable(),
  },
  storage: {
    from: (_bucket: string) => ({
      upload: (..._args: any[]) => writeUnavailable(),
      download: (..._args: any[]) => writeUnavailable(),
      remove: (..._args: any[]) => writeUnavailable(),
      list: (..._args: any[]) => writeUnavailable(),
      createSignedUrl: (..._args: any[]) => writeUnavailable(),
      getPublicUrl: () => ({ data: { publicUrl: '' } }),
    }),
    listBuckets: (..._args: any[]) => writeUnavailable(),
  },
  functions: { invoke: (..._args: any[]) => writeUnavailable() },
};

export const backend = backendImplementation as unknown as SupabaseClient;

export { BACKEND_UNAVAILABLE };
