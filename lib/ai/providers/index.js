import {gemini} from './gemini.js';

// One registration per provider. A future local LLM uses the same contract,
// with a fixed server-configured URL and its own transport adapter.
// Do not auto-fallback: switching providers may change cost and data destination.
export const AI_PROVIDERS = {gemini};
export function providerConfig(){
  const name=process.env.BROCH_AI_PROVIDER||'gemini';
  const adapter=Object.hasOwn(AI_PROVIDERS,name)?AI_PROVIDERS[name]:undefined;
  const enabled=process.env.BROCH_AI_ENABLED!=='false';
  const ready=!!(enabled&&adapter&&typeof adapter.configured==='function'&&typeof adapter.generate==='function'&&adapter.configured());
  return {name,adapter,enabled,ready};
}
