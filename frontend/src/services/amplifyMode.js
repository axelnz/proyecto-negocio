import { isDemo } from './demoMode';

const backendUrl = import.meta.env.VITE_AMPLIFY_BACKEND_URL;
const publishableKey = import.meta.env.VITE_AMPLIFY_BACKEND_PUBLISHABLE_KEY;

export const usesAmplify = !isDemo && Boolean(backendUrl && publishableKey);
export const savesOrders = isDemo || usesAmplify;

let client;

export function amplifyClient() {
  client ??= import('@aws-amplifygen3/backend-client-js')
    .then(({ createClient }) => createClient(backendUrl, publishableKey))
    .catch(error => {
      client = undefined;
      throw error;
    });
  return client;
}
