import { setWebPushExternalId } from './oneSignalWeb';

export async function syncOneSignalExternalId(userId: string | null): Promise<void> {
  await Promise.allSettled([setWebPushExternalId(userId)]);
}
