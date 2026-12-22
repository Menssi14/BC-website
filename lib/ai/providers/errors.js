// Provider-neutral failure contract; never return upstream secrets or raw error bodies.
export class ProviderError extends Error {constructor(message,status,code,retryable=false,retryAfter=0){super(message);Object.assign(this,{status,code,retryable,retryAfter});}}
