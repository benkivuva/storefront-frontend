import { asApiError } from '~/utils/problem'

const messages: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email or password is incorrect.',
  EMAIL_TAKEN: 'An account with that email already exists.',
  PASSWORD_TOO_SHORT: 'Use at least 8 characters for your password.',
  PASSWORD_TOO_LONG: 'Use 128 characters or fewer for your password.',
  PASSWORD_TOO_COMMON: 'That password is too common. Choose a stronger one.',
  INVALID_EMAIL: 'Enter a valid email address.',
  INVALID_PHONE: 'Enter a valid phone number in international format.',
  INVALID_NAME: 'Enter a valid name.',
  TOKEN_EXPIRED: 'Your session expired. Please sign in again.',
  TOKEN_REUSED: 'For your security, please sign in again.',
  UNAUTHORIZED: 'Please sign in to continue.',
  RATE_LIMITED: 'Too many requests. Please wait a moment.',
  IDEMPOTENCY_KEY_REQUIRED: 'The request was missing a security key. Please try again.',
  MISSING_IDEMPOTENCY_KEY: 'The request was missing a security key. Please try again.',
  IDEMPOTENCY_MISMATCH: 'That request changed. Please review and try again.',
  REQUEST_IN_PROGRESS: 'That request is still processing. Please wait.',
  EMPTY_CART: 'Your cart is empty.',
  PRICE_CHANGED: 'Prices changed. Please review your cart.',
  INSUFFICIENT_STOCK: 'One or more items are out of stock.',
  QUANTITY_LIMIT_EXCEEDED: 'The maximum quantity for an item is 100.',
  ORDER_EXPIRED: 'The payment window expired. Please start again.',
  ORDER_NOT_PAYABLE: 'This order can no longer be paid.',
  ORDER_NOT_CANCELLABLE: 'This order can no longer be cancelled.',
  PAYMENT_METHOD_UNAVAILABLE: 'That payment method is unavailable.',
  PROVIDER_UNAVAILABLE: 'Payments are temporarily unavailable. Please retry.',
  PROVIDER_REJECTED: 'The payment was declined.',
  INVALID_PAYMENT_REDIRECT: 'The payment provider returned an unsafe link. Please try again or contact support.',
  ADDRESS_LIMIT: 'You have reached the maximum number of saved addresses.',
  NOT_FOUND: 'We could not find that item.',
  INVALID_ID: 'That link is not valid.',
  NETWORK: 'We could not reach the server. Check your connection and try again.',
  INTERNAL: 'Something went wrong. Please try again.',
}

export function useProblem() {
  function message(error: unknown): string {
    const apiError = asApiError(error)

    if (!apiError) {
      return messages.INTERNAL as string
    }

    if (apiError.code === 'RATE_LIMITED' && apiError.retryAfterSeconds) {
      const unit = apiError.retryAfterSeconds === 1 ? 'second' : 'seconds'
      return `Too many requests. Try again in ${apiError.retryAfterSeconds} ${unit}.`
    }

    return messages[apiError.code] ?? (messages.INTERNAL as string)
  }

  function supportId(error: unknown): string | undefined {
    return asApiError(error)?.requestId
  }

  function retryable(error: unknown): boolean {
    const apiError = asApiError(error)
    if (!apiError) return false
    if (apiError.code === 'PROVIDER_REJECTED') return false
    return apiError.status === 429 || apiError.status >= 500
  }

  return { message, supportId, retryable }
}
