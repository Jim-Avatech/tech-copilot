import { addressParts } from "../crm/labels";

/** City, state, and ZIP stay on one line. The street can wrap on its own. */
export function AddressText({ address }: { address: { line1: string; line2: string; city: string; region: string; postalCode: string } }) {
  const { street, locality } = addressParts(address);
  return (
    <>
      {street}
      {street && locality ? ", " : ""}
      {locality ? <span className="whitespace-nowrap">{locality}</span> : null}
    </>
  );
}
