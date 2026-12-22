// Validation and review wording for the optional "withdraw to another address"
// destination, which maps to the contract's `withdraw_to` entry point.

import { truncateAddress } from "@/lib/format";
import { isValidStellarAddress } from "@/lib/validation";

/**
 * Why `input` cannot be used as a withdrawal destination, or null when it is
 * empty (the destination is optional) or acceptable. The contract rejects its
 * own address as a destination, so that is refused here before signing.
 */
export function withdrawDestinationError(input: string, streamContractId: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (!isValidStellarAddress(value)) {
    return "Destination must be a valid Stellar address (G... or C...).";
  }
  if (value === streamContractId) {
    return "Destination cannot be the stream contract address.";
  }
  return null;
}

/** The sentence shown before signing, naming where the tokens will go. */
export function withdrawReviewText(amountLabel: string, destination: string): string {
  return `You are withdrawing ${amountLabel} to ${truncateAddress(destination.trim())}.`;
}
